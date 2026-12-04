import { postPendingAnnouncements } from "./announce.mjs";
import { ACK_TTL_SECONDS, ackKey, ackTextFor } from "./ack.mjs";
import {
  AUTO_EVENT_TTL_SECONDS,
  AUTO_LLM_UNSURE_REPLY,
  autoEventKey,
  buildAutoAnswer,
  classifyQuestion,
  isLlmAutoAnswerEnabled,
  llmAutoAnswer,
} from "./auto-answer.mjs";
import { parseCommand } from "./commands.mjs";
import { botConfig } from "./config.mjs";
import { hasProcessed, markProcessed } from "./dedupe.mjs";
import { decodeFeishuRequest, mentionsBot, messageContext, selectForwardMessage, selectMessageEvent, validateVerificationToken } from "./events.mjs";
import { forwardToGrok, GROK_FORWARD_CHAT_ID, retryPendingForwards } from "./forward.mjs";
import { buildWebhookPayload, postGrokWebhook } from "./grok-webhook.mjs";
import { fetchHealthSummary, HEALTH_URL } from "./health.mjs";
import { addReaction, getBotOpenId, getTenantAccessToken, getUserName, replyPostToMessage, replyToMessage } from "./feishu-api.mjs";
import { fetchProgressSummary } from "./progress.mjs";
import { replyWithOptionalLlm } from "./llm.mjs";
import { handleFeishuRequest, handleGithubWebhook } from "./requests.mjs";

const SITE_URL = botConfig.siteUrl;
const EVENT_TYPE = "im.message.receive_v1";
const CALLBACK_BUDGET_MS = 2500;
const GITHUB_WEBHOOK_BUDGET_MS = 8000;
const MAX_CALLBACK_BODY_BYTES = 1024 * 1024;
const HEALTH_TIMEOUT_MS = 700;
const HEALTH_REPLY_RESERVE_MS = 700;

function deadlineError() {
  const error = new Error("Feishu callback deadline exceeded");
  error.status = 503;
  return error;
}

function runBeforeDeadline(operation, deadlineAt, monotonicNow, onTimeout) {
  const remainingMs = deadlineAt - monotonicNow();
  if (remainingMs <= 0) return Promise.reject(deadlineError());

  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      onTimeout?.();
      reject(deadlineError());
    }, remainingMs);
  });

  return Promise.race([Promise.resolve().then(operation), timeout]).finally(() => clearTimeout(timer));
}

async function readRequestBody(request, deadlineAt, monotonicNow) {
  if (!request.body) return new Uint8Array();

  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await runBeforeDeadline(
        () => reader.read(),
        deadlineAt,
        monotonicNow,
        () => { void reader.cancel().catch(() => {}); },
      );
      if (done) break;
      const chunk = value instanceof Uint8Array ? value : new Uint8Array(value);
      totalBytes += chunk.byteLength;
      if (totalBytes > MAX_CALLBACK_BODY_BYTES) {
        const error = new Error("Feishu callback body is too large");
        error.status = 413;
        throw error;
      }
      chunks.push(chunk);
    }
  } catch (error) {
    void reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

function createDeadlineFetch(fetchImpl, deadlineAt, monotonicNow) {
  return async (input, init = {}) => {
    const controller = new AbortController();
    const upstreamSignal = init.signal;
    const relayAbort = () => controller.abort(upstreamSignal?.reason);
    if (upstreamSignal?.aborted) relayAbort();
    else upstreamSignal?.addEventListener("abort", relayAbort, { once: true });

    try {
      return await runBeforeDeadline(async () => {
        const response = await fetchImpl(input, { ...init, signal: controller.signal });
        const body = await response.arrayBuffer();
        return new Response(body.byteLength ? body : null, {
          status: response.status,
          statusText: response.statusText,
          headers: response.headers,
        });
      }, deadlineAt, monotonicNow, () => controller.abort());
    } catch (error) {
      controller.abort();
      throw error;
    } finally {
      upstreamSignal?.removeEventListener("abort", relayAbort);
    }
  };
}

function createDeadlineKv(kv, deadlineAt, monotonicNow) {
  return {
    get(...args) {
      return runBeforeDeadline(() => kv.get(...args), deadlineAt, monotonicNow);
    },
    put(...args) {
      return runBeforeDeadline(() => kv.put(...args), deadlineAt, monotonicNow);
    },
    delete(...args) {
      return runBeforeDeadline(() => kv.delete(...args), deadlineAt, monotonicNow);
    },
  };
}

function textResponse(text, status) {
  return new Response(text, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
}

function challengeResponse(challenge) {
  return new Response(JSON.stringify({ challenge }), {
    status: 200,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function hasMessageIdentity(payload) {
  const eventId = payload?.header?.event_id;
  const message = payload?.event?.message;
  return typeof eventId === "string" && eventId.length > 0
    && typeof message?.message_id === "string" && message.message_id.length > 0;
}

function eligibleGroupShape(payload) {
  const messageType = payload?.event?.message?.message_type;
  return payload?.event?.sender?.sender_type === "user"
    && (messageType === "text" || messageType === "post")
    && hasMessageIdentity(payload);
}

const AT_TAG_PATTERN = /"tag"\s*:\s*"at"/u;

function hasMentionEvidence(message) {
  if (Array.isArray(message?.mentions) && message.mentions.length > 0) return true;
  return typeof message?.content === "string" && AT_TAG_PATTERN.test(message.content);
}

async function sendForwardAck({ selected, token, senderType, mentionOpenId, mentionsMe, kv, fetchImpl, forwardOk, autoAnswer = null }) {
  if (senderType !== "user") return;
  // The caller resolves `mentionsMe` once, so an @ of another user never reaches here.
  if (!mentionsMe) return;

  const marker = ackKey(selected.messageId);
  if (await kv.get(marker)) return;

  await kv.put(marker, "1", { expirationTtl: ACK_TTL_SECONDS });
  if (typeof autoAnswer === "string" && autoAnswer) {
    // Auto answers are posted as an @ of the asker and stay unsigned; the fixed
    // acknowledgement path below is untouched.
    await replyPostToMessage({
      token,
      messageId: selected.messageId,
      text: autoAnswer,
      mentionOpenId,
      fetchImpl,
    });
    return;
  }
  const text = ackTextFor(forwardOk);
  await replyToMessage({
    token,
    messageId: selected.messageId,
    text,
    // Mentioning the sender turns the fixed acknowledgement into an @-reply; the post
    // branch of replyToMessage never appends a signature. The signature override keeps
    // the text fallback (invalid/absent open_id) free of a second signature block too.
    mentionOpenIds: [mentionOpenId],
    config: { ...botConfig, signature: text },
    fetchImpl,
  });
}

// The LLM path only runs behind an explicit switch; otherwise the keyword classifier
// answers, and a miss leaves the message to a human (the plain acknowledgement).
async function resolveAutoAnswer({ env, kv, forwarded, fetchImpl, now }) {
  if (isLlmAutoAnswerEnabled(env)) {
    const result = await llmAutoAnswer({ env, kv, text: forwarded.text, fetchImpl, now });
    if (typeof result?.answer === "string" && result.answer) return { answer: result.answer };
    // "unsure" still tells the asker that a human will follow up, but it is not an answer.
    if (result?.fallback === "unsure") return { ackText: AUTO_LLM_UNSURE_REPLY };
    return null;
  }
  const intent = classifyQuestion(forwarded.text);
  if (!intent) return null;
  return { answer: await buildAutoAnswer({ intent, kv, fetchImpl, healthUrl: HEALTH_URL }) };
}

async function commandReply({
  command,
  selected,
  context,
  kv,
  env,
  fetchImpl,
  now,
  deadlineAt,
  monotonicNow,
}) {
  if (command === "url") return SITE_URL;
  if (command === "health") {
    const remainingHealthMs = deadlineAt - monotonicNow() - HEALTH_REPLY_RESERVE_MS;
    const healthTimeoutMs = Math.max(1, Math.min(HEALTH_TIMEOUT_MS, remainingHealthMs));
    return fetchHealthSummary({ fetchImpl, timeoutMs: healthTimeoutMs });
  }
  if (command === "progress") {
    return fetchProgressSummary({ kv, token: env.GITHUB_TOKEN, fetchImpl, now });
  }
  if (command === "request") {
    return handleFeishuRequest({ kv, env, selected, context, fetchImpl });
  }
  return replyWithOptionalLlm({
    kv,
    env,
    chatId: context?.chatId,
    userText: selected?.text,
    fetchImpl,
    now,
  });
}

async function handleGithubRequest(request, env, { fetchImpl, now, monotonicNow }) {
  if (typeof env?.GITHUB_WEBHOOK_SECRET !== "string" || !env.GITHUB_WEBHOOK_SECRET) {
    return textResponse("GitHub webhook is not configured", 503);
  }
  if (!env.BOT_KV) return textResponse("Storage is not configured", 503);
  const deadlineAt = monotonicNow() + GITHUB_WEBHOOK_BUDGET_MS;
  try {
    const rawBody = await readRequestBody(request, deadlineAt, monotonicNow);
    const result = await handleGithubWebhook({
      rawBody,
      headers: request.headers,
      kv: createDeadlineKv(env.BOT_KV, deadlineAt, monotonicNow),
      env,
      fetchImpl: createDeadlineFetch(fetchImpl, deadlineAt, monotonicNow),
      now,
    });
    return textResponse(result.body ?? "ok", result.status ?? 200);
  } catch (error) {
    return textResponse("GitHub webhook rejected", error?.status ?? 500);
  }
}

export function createWorker({
  fetchImpl = globalThis.fetch,
  now = Date.now,
  callbackBudgetMs = CALLBACK_BUDGET_MS,
  monotonicNow = () => performance.now(),
  sleep,
} = {}) {
  return {
    async fetch(request, env, ctx) {
      const url = new URL(request.url);
      if (url.pathname === "/github/webhook") {
        if (request.method !== "POST") return textResponse("Not found", 404);
        return handleGithubRequest(request, env, { fetchImpl, now, monotonicNow });
      }
      if (url.pathname !== "/feishu/events" || request.method !== "POST") return textResponse("Not found", 404);
      if (typeof env?.FEISHU_VERIFICATION_TOKEN !== "string" || !env.FEISHU_VERIFICATION_TOKEN) {
        return textResponse("Webhook is not configured", 503);
      }
      const receivedAt = now();
      const requestBudgetMs = Number.isFinite(callbackBudgetMs) && callbackBudgetMs > 0
        ? Math.min(CALLBACK_BUDGET_MS, callbackBudgetMs)
        : CALLBACK_BUDGET_MS;
      const deadlineAt = monotonicNow() + requestBudgetMs;
      const boundedFetch = createDeadlineFetch(fetchImpl, deadlineAt, monotonicNow);
      const deferWork = typeof ctx?.waitUntil === "function";

      let payload;
      try {
        const rawBody = await readRequestBody(request, deadlineAt, monotonicNow);
        payload = await decodeFeishuRequest({ rawBody, headers: request.headers, encryptKey: env.FEISHU_ENCRYPT_KEY ?? "" });
      } catch (error) {
        return textResponse("Invalid Feishu callback", error?.status ?? 400);
      }

      if (payload?.type === "url_verification") {
        if (!validateVerificationToken(payload, env.FEISHU_VERIFICATION_TOKEN)) return textResponse("Unauthorized", 401);
        if (typeof payload.challenge !== "string") return textResponse("Invalid challenge", 400);
        return challengeResponse(payload.challenge);
      }
      if (!validateVerificationToken(payload, env.FEISHU_VERIFICATION_TOKEN)) return textResponse("Unauthorized", 401);
      if (payload?.header?.event_type !== EVENT_TYPE) return textResponse("ok", 200);

      if (!env.BOT_KV) return textResponse("Storage is not configured", 503);

      const processMessage = async () => {
        // Background work may exceed Feishu's ~2.5s ack budget (LLM timeout stays 9s).
        const workDeadlineAt = deferWork ? monotonicNow() + 60_000 : deadlineAt;
        const workFetch = deferWork ? fetchImpl : boundedFetch;
        const kv = deferWork ? env.BOT_KV : createDeadlineKv(env.BOT_KV, deadlineAt, monotonicNow);

        let token = null;
        let selected = null;
        const message = payload?.event?.message;
        const chatType = message?.chat_type;

        if (chatType === "group" && message?.chat_id === GROK_FORWARD_CHAT_ID) {
          // The forwarding chat is mirror-only: it never gets a Feishu reply, and every accepted
          // message is emailed to Grok whether or not it mentions the bot.
          const forwarded = selectForwardMessage(payload, GROK_FORWARD_CHAT_ID);
          if (!forwarded) return;

          // Feishu may redeliver the same event; handle each event id once. The marker is
          // cleared again when the forward fails so a redelivery can still retry the email.
          const eventKey = autoEventKey(forwarded.eventId);
          if (await kv.get(eventKey)) {
            console.log(`[feishu-auto] message_id=${forwarded.messageId} event_id=${forwarded.eventId} skipped duplicate`);
            return;
          }
          await kv.put(eventKey, "1", { expirationTtl: AUTO_EVENT_TTL_SECONDS });
          if (await hasProcessed(kv, forwarded.eventId, forwarded.messageId)) return;

          const context = messageContext(payload);
          const mentioned = hasMentionEvidence(message);

          // Only a mention of the bot itself earns a reaction, an auto answer or an ack;
          // an @ of another user must stay a plain, silent forward. The identity lookup is
          // resolved once here and reused by every downstream step.
          let mentionsMe = false;
          if (mentioned) {
            try {
              if (!token) {
                token = await getTenantAccessToken({
                  kv,
                  appId: env.FEISHU_APP_ID,
                  appSecret: env.FEISHU_APP_SECRET,
                  fetchImpl: workFetch,
                  now,
                });
              }
              const botOpenId = await getBotOpenId({ kv, token, fetchImpl: workFetch, now, env });
              mentionsMe = context.senderOpenId !== botOpenId && mentionsBot(message, botOpenId);
            } catch (error) {
              // A failed identity lookup must never block the forward; it only means we
              // cannot prove the bot was mentioned.
              console.log(`[feishu-mention] message_id=${forwarded.messageId} failed error=${error?.message ?? error}`);
              mentionsMe = false;
            }
          }

          let senderName = context.senderName;
          if (!senderName && context.senderOpenId) {
            try {
              if (!token) {
                token = await getTenantAccessToken({
                  kv,
                  appId: env.FEISHU_APP_ID,
                  appSecret: env.FEISHU_APP_SECRET,
                  fetchImpl: workFetch,
                  now,
                });
              }
              senderName = await getUserName({
                kv,
                token,
                openId: context.senderOpenId,
                fetchImpl: workFetch,
              });
            } catch {
              senderName = "";
            }
          }
          const forwardContext = { ...context, senderName: senderName || "" };

          // The asker sees a reaction as soon as the bot picks the message up; it is best
          // effort and never blocks the forward or the acknowledgement.
          if (mentionsMe) {
            try {
              await addReaction({ token, messageId: forwarded.messageId, fetchImpl: workFetch });
            } catch (error) {
              console.log(`[feishu-reaction] message_id=${forwarded.messageId} failed error=${error?.message ?? error}`);
            }
          }

          let autoAnswer = null;
          let autoAck = null;
          if (mentionsMe) {
            try {
              const resolved = await resolveAutoAnswer({
                env,
                kv,
                forwarded,
                fetchImpl: workFetch,
                now,
              });
              if (typeof resolved?.answer === "string" && resolved.answer) {
                // A real answer is both mirrored in the email and posted to the asker.
                autoAnswer = resolved.answer;
                autoAck = resolved.answer;
              } else if (typeof resolved?.ackText === "string" && resolved.ackText) {
                // The unsure case only acknowledges, so the email stays a normal forward.
                autoAck = resolved.ackText;
              }
            } catch (error) {
              // A failed auto answer must never block the forward or the fixed ack.
              console.log(`[feishu-auto] message_id=${forwarded.messageId} failed error=${error?.message ?? error}`);
            }
          }

          // The webhook is a mirror of the email forward: start it alongside the forward so
          // neither waits on the other, and let it never change the forward/ack outcome.
          // Only a message that mentions the bot itself is mirrored.
          const webhookWork = mentionsMe
            ? postGrokWebhook({
              env,
              payload: buildWebhookPayload({ selected: forwarded, context: forwardContext, mentionedBot: true }),
              fetchImpl: workFetch,
              ...(sleep ? { sleep } : {}),
            }).catch(() => {
              console.log(`[grok-webhook] message_id=${forwarded.messageId} status=error`);
            })
            : null;

          const result = await forwardToGrok({
            env,
            kv,
            payload,
            selected: forwarded,
            context: forwardContext,
            fetchImpl: workFetch,
            receivedAt,
            ...(sleep ? { sleep } : {}),
            ...(autoAnswer ? { subjectPrefix: "[auto]", extraLines: [`auto_answer: ${autoAnswer}`] } : {}),
          });

          if (webhookWork) {
            // Never await the webhook before the 200 when the runtime lets us defer work.
            if (deferWork) ctx.waitUntil(webhookWork);
            else await webhookWork;
          }
          // The @bot acknowledgement must still go out when forwarding fails; only a
          // successful forward marks the message processed. In production the request is
          // acked with 200 first (ctx.waitUntil), so a failed forward is NOT redelivered
          // by Feishu; we only avoid marking it processed. A non-deferred call returns 503.
          const ackWork = sendForwardAck({
            selected: forwarded,
            token,
            senderType: payload?.event?.sender?.sender_type,
            mentionOpenId: context?.senderOpenId,
            mentionsMe,
            kv,
            fetchImpl: workFetch,
            forwardOk: result.ok,
            autoAnswer: autoAck,
          }).catch((error) => {
            console.log(`[feishu-ack] message_id=${forwarded.messageId} failed error=${error?.message ?? error}`);
          });
          if (deferWork) ctx.waitUntil(ackWork);
          else await ackWork;

          if (!result.ok) {
            // Drop the event marker so a redelivery can retry the email instead of being
            // skipped as a duplicate.
            try {
              await kv.delete(eventKey);
            } catch {
              // Clearing is best effort.
            }
            throw new Error("forward_failed");
          }
          await markProcessed(kv, forwarded.eventId, forwarded.messageId);
          return;
        }

        if (chatType === "p2p") {
          selected = selectMessageEvent(payload, "");
        } else if (chatType === "group") {
          if (!eligibleGroupShape(payload)) return;
          token = await getTenantAccessToken({
            kv,
            appId: env.FEISHU_APP_ID,
            appSecret: env.FEISHU_APP_SECRET,
            fetchImpl: workFetch,
            now,
          });
          const botOpenId = await getBotOpenId({ kv, token, fetchImpl: workFetch, now, env });
          selected = selectMessageEvent(payload, botOpenId);
        } else {
          return;
        }

        if (!selected) return;
        if (await hasProcessed(kv, selected.eventId, selected.messageId)) return;
        if (!token) {
          token = await getTenantAccessToken({
            kv,
            appId: env.FEISHU_APP_ID,
            appSecret: env.FEISHU_APP_SECRET,
            fetchImpl: workFetch,
            now,
          });
        }

        const command = parseCommand(selected.text);
        const context = messageContext(payload);
        const text = await commandReply({
          command,
          selected,
          context,
          kv,
          env,
          fetchImpl: workFetch,
          now,
          deadlineAt: workDeadlineAt,
          monotonicNow,
        });
        await replyToMessage({
          token,
          messageId: selected.messageId,
          text,
          fetchImpl: workFetch,
        });
        await markProcessed(kv, selected.eventId, selected.messageId);
      };

      if (deferWork) {
        ctx.waitUntil(processMessage().catch(() => {}));
        return textResponse("ok", 200);
      }

      try {
        await processMessage();
        return textResponse("ok", 200);
      } catch {
        return textResponse("Temporary Feishu bot failure", 503);
      }
    },
  };
}

const worker = createWorker();
export const fetch = worker.fetch;

export default {
  fetch: worker.fetch,
  async scheduled(event, env, ctx) {
    // Cron runs outside the Feishu callback budget, so it uses the real fetch.
    const work = (async () => {
      try {
        const result = await retryPendingForwards({ env, kv: env.BOT_KV, fetchImpl: globalThis.fetch });
        console.log(
          `[feishu-forward-cron] scanned=${result.scanned} sent=${result.sent}`
          + ` failed=${result.failed} skipped=${result.skipped}`,
        );
      } catch (error) {
        console.log(`[feishu-forward-cron] run failed error=${error?.message ?? error}`);
      }
      // Group announcements: labelled issues that were not posted yet (see src/announce.mjs).
      try {
        const result = await postPendingAnnouncements({ env, kv: env.BOT_KV, fetchImpl: globalThis.fetch });
        console.log(
          `[feishu-announce-cron] sent=${result.sent.length} failed=${result.failed.length}`
          + (result.skipped ? ` skipped=${result.skipped}` : ""),
        );
        if (result.errors?.length) console.log(`[feishu-announce-cron] errors=${result.errors.join(" | ")}`
        );
      } catch (error) {
        console.log(`[feishu-announce-cron] run failed error=${error?.message ?? error}`);
      }
    })();
    if (typeof ctx?.waitUntil === "function") ctx.waitUntil(work);
    await work;
  },
};
