// Feishu 多维表格 (Bitable) helper for the 「aivd 实时数据」 table.
//
// Every Feishu card the bots post also lands as a row in 「动态流水」, and every card
// gets an 「打开数据表」 button at the bottom. scripts/feishu-table-sync.mjs fills the
// other sheets (每日数据 / 用户 / 生成记录) from the site's D1 database.
//
// Needs a Feishu self-built app (企业自建应用) with the 多维表格 permission, added to the
// table as a 文档应用 with edit rights. Env (credentials only from env, never logged):
//   FEISHU_APP_ID, FEISHU_APP_SECRET   the app
//   FEISHU_BITABLE_URL                 the table's link, e.g. https://xxx.feishu.cn/base/<app_token>
// Any of them missing: nothing is written and cards get no button.
//
// Privacy: rows hold GitHub usernames and short user ids (#3fa9c2) only, as the cards do.

const API = "https://open.feishu.cn/open-apis";
export const FIELD = { text: 1, number: 2, datetime: 5, checkbox: 7, url: 15 };
export const DASHBOARD_BUTTON = "打开数据表";

/** app_token from a /base/<token> link; null for anything else (a wiki link needs the base's own link). */
export function parseBitableUrl(value) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  try {
    const url = new URL(text);
    const match = url.pathname.match(/\/base\/([A-Za-z0-9]+)/);
    return match ? { appToken: match[1], url: `${url.origin}${url.pathname}` } : null;
  } catch {
    return null;
  }
}

export function bitableConfig(env = process.env) {
  const appId = env.FEISHU_APP_ID?.trim();
  const appSecret = env.FEISHU_APP_SECRET?.trim();
  const link = env.FEISHU_BITABLE_URL?.trim();
  if (!appId || !appSecret || !link) return null;
  const parsed = parseBitableUrl(link);
  if (!parsed) return { error: "FEISHU_BITABLE_URL 不是多维表格链接（要 …/base/… 开头的那种，知识库里的表请用「复制原表链接」）" };
  return { appId, appSecret, appToken: parsed.appToken, url: link };
}

/** The table link alone (for the card button); shown only when the table is fully configured. */
export function dashboardUrl(env = process.env) {
  const config = bitableConfig(env);
  return config && !config.error ? config.url : "";
}

/** Adds an 「打开数据表」 button at the bottom of an interactive card. Other payloads pass through. */
export function withDashboardButton(payload, url) {
  const elements = payload?.card?.elements;
  if (!url || payload?.msg_type !== "interactive" || !Array.isArray(elements)) return payload;
  const exists = JSON.stringify(elements).includes(DASHBOARD_BUTTON);
  if (exists) return payload;
  const button = { tag: "button", text: { tag: "plain_text", content: DASHBOARD_BUTTON }, type: "default", url };
  return { ...payload, card: { ...payload.card, elements: [...elements, { tag: "action", actions: [button] }] } };
}

const stripMd = (text) =>
  String(text ?? "")
    .replace(/<font[^>]*>|<\/font>/g, "")
    .replace(/\*\*/g, "")
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, "$1")
    .trim();

/** Card → plain text: header, then every text block and note, in order. */
export function cardToText(payload) {
  const card = payload?.card;
  if (!card) return { title: "", text: String(payload?.content?.text ?? ""), links: [] };
  const parts = [];
  const links = [];
  const walk = (node) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(walk);
    if (node.tag === "button") {
      if (node.url && node.text?.content !== DASHBOARD_BUTTON) links.push({ text: node.text?.content || "链接", url: node.url });
      return;
    }
    if ((node.tag === "lark_md" || node.tag === "plain_text" || node.tag === "markdown") && typeof node.content === "string") {
      parts.push(stripMd(node.content));
      return;
    }
    if (node.text) walk(node.text);
    if (node.fields) walk(node.fields.map((f) => f.text));
    if (node.elements) walk(node.elements);
    if (node.actions) walk(node.actions);
  };
  walk(card.elements);
  return { title: card.header?.title?.content || "", text: parts.filter(Boolean).join("\n"), links };
}

/** What kind of card this is, for filtering the 动态流水 sheet. */
export function cardCategory(title) {
  const rules = [
    [/kie|sandbase|消耗|用量|余额/i, "上游用量"],
    [/SEO|GEO|爬虫/i, "SEO / GEO"],
    [/预览站/, "预览站上线"],
    [/仓库/, "仓库更新"],
    [/待审核|PR/i, "新的改动"],
    [/问题|报告|需求/, "问题 / 需求"],
    [/报错/, "用户报错"],
    [/日报|后台数据/, "后台日报"],
    [/验收|部署/, "部署 / 验收"],
  ];
  return rules.find(([re]) => re.test(title))?.[1] || "其他";
}

export const EVENT_TABLE = {
  name: "动态流水",
  fields: [
    ["标题", FIELD.text],
    ["时间", FIELD.datetime],
    ["分类", FIELD.text],
    ["内容", FIELD.text],
    ["链接", FIELD.url],
  ],
};

export function eventRow(payload, at = Date.now()) {
  const { title, text, links } = cardToText(payload);
  const row = {
    标题: title || text.split("\n")[0].slice(0, 60) || "通知",
    时间: at,
    分类: cardCategory(title),
    内容: text.slice(0, 4000),
  };
  if (links[0]) row.链接 = { text: links[0].text, link: links[0].url };
  return row;
}

/** Minimal Feishu Open API client for one Bitable app. */
export function makeBitable(config, fetchImpl = fetch) {
  let token;
  const call = async (method, pathname, body) => {
    if (!token) {
      const res = await fetchImpl(`${API}/auth/v3/tenant_access_token/internal`, {
        method: "POST",
        headers: { "content-type": "application/json; charset=utf-8" },
        body: JSON.stringify({ app_id: config.appId, app_secret: config.appSecret }),
      });
      const data = await res.json().catch(() => null);
      if (!data || data.code !== 0 || !data.tenant_access_token) {
        throw new Error(`飞书应用换 token 失败：code=${data?.code ?? res.status} ${data?.msg ?? ""}（检查 FEISHU_APP_ID / FEISHU_APP_SECRET）`);
      }
      token = data.tenant_access_token;
    }
    const res = await fetchImpl(`${API}/bitable/v1/apps/${config.appToken}${pathname}`, {
      method,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json; charset=utf-8" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    if (!data || data.code !== 0) {
      const hint = data?.code === 91403 || data?.code === 1254302 ? "（应用没有这张表的编辑权限：表格右上角「…」→「添加文档应用」）" : "";
      throw new Error(`飞书多维表格 ${method} ${pathname.split("?")[0]} 失败：code=${data?.code ?? res.status} ${data?.msg ?? ""}${hint}`);
    }
    return data.data ?? {};
  };

  let tables;
  const ensured = new Map();
  async function listPages(pathname, each) {
    let pageToken = "";
    do {
      const data = await call("GET", `${pathname}?page_size=100${pageToken ? `&page_token=${pageToken}` : ""}`);
      (data.items ?? []).forEach(each);
      pageToken = data.has_more ? data.page_token : "";
    } while (pageToken);
  }

  /** The table's id; creates the table, or any of its missing columns, the first time. */
  async function ensureTable(spec) {
    if (ensured.has(spec.name)) return ensured.get(spec.name);
    if (!tables) {
      tables = new Map();
      await listPages("/tables", (t) => tables.set(t.name, t.table_id));
    }
    let id = tables.get(spec.name);
    if (!id && spec.legacy && tables.has(spec.legacy)) {
      // An older sheet of the same data under its previous name: rename it instead of starting over.
      id = tables.get(spec.legacy);
      await call("PATCH", `/tables/${id}`, { name: spec.name });
      tables.delete(spec.legacy);
      tables.set(spec.name, id);
    }
    if (id) {
      const have = new Set();
      await listPages(`/tables/${id}/fields`, (f) => have.add(f.field_name));
      for (const [field_name, type] of spec.fields) {
        if (!have.has(field_name)) await call("POST", `/tables/${id}/fields`, { field_name, type });
      }
    } else {
      try {
        const data = await call("POST", "/tables", {
          table: { name: spec.name, default_view_name: "全部", fields: spec.fields.map(([field_name, type]) => ({ field_name, type })) },
        });
        id = data.table_id;
      } catch (error) {
        // Someone else (another run, or a person) made a sheet with this name since we listed them: use theirs.
        if (!/TableNameDuplicated|1254013/.test(String(error?.message))) throw error;
        tables = new Map();
        await listPages("/tables", (t) => tables.set(t.name.trim(), t.table_id));
        id = tables.get(spec.name);
        if (!id) throw error;
        const have = new Set();
        await listPages(`/tables/${id}/fields`, (f) => have.add(f.field_name));
        for (const [field_name, type] of spec.fields) {
          if (!have.has(field_name)) await call("POST", `/tables/${id}/fields`, { field_name, type });
        }
      }
      tables.set(spec.name, id);
    }
    ensured.set(spec.name, id);
    return id;
  }

  /** All rows of a table as { recordId, fields }, text fields flattened to strings. */
  async function allRecords(tableId, fieldNames) {
    const out = [];
    let pageToken = "";
    do {
      const data = await call("POST", `/tables/${tableId}/records/search?page_size=500${pageToken ? `&page_token=${pageToken}` : ""}`, { field_names: fieldNames });
      for (const item of data.items ?? []) out.push({ recordId: item.record_id, fields: flattenFields(item.fields) });
      pageToken = data.has_more ? data.page_token : "";
    } while (pageToken);
    return out;
  }

  /** The newest value of a datetime field (ms), or null for an empty table. */
  async function latest(tableId, field) {
    const data = await call("POST", `/tables/${tableId}/records/search?page_size=1`, { field_names: [field], sort: [{ field_name: field, desc: true }] });
    const value = data.items?.[0]?.fields?.[field];
    return typeof value === "number" ? value : null;
  }

  /** Rows whose text field `key` equals one of `values`. */
  async function findBy(tableId, key, values) {
    const found = new Map();
    for (let i = 0; i < values.length; i += 50) {
      const chunk = values.slice(i, i + 50);
      const data = await call("POST", `/tables/${tableId}/records/search?page_size=500`, {
        field_names: [key],
        filter: { conjunction: "or", conditions: chunk.map((v) => ({ field_name: key, operator: "is", value: [String(v)] })) },
      });
      for (const item of data.items ?? []) found.set(flattenFields(item.fields)[key], item.record_id);
    }
    return found;
  }

  async function create(tableId, rows) {
    for (let i = 0; i < rows.length; i += 500) {
      await call("POST", `/tables/${tableId}/records/batch_create`, { records: rows.slice(i, i + 500).map((fields) => ({ fields })) });
    }
  }

  async function update(tableId, rows) {
    for (let i = 0; i < rows.length; i += 500) {
      await call("POST", `/tables/${tableId}/records/batch_update`, {
        records: rows.slice(i, i + 500).map(({ recordId, fields }) => ({ record_id: recordId, fields })),
      });
    }
  }

  return { call, ensureTable, allRecords, latest, findBy, create, update };
}

/** Search returns text as [{ text }] segments and urls as { link }; turn them back into plain values. */
export function flattenFields(fields = {}) {
  const out = {};
  for (const [name, value] of Object.entries(fields)) {
    if (Array.isArray(value)) out[name] = value.map((v) => (typeof v === "object" ? v?.text ?? "" : v)).join("");
    else if (value && typeof value === "object" && "link" in value) out[name] = value.link;
    else out[name] = value;
  }
  return out;
}

/** Appends one 动态流水 row for a card that was just posted. Never throws: a table problem must not stop a card. */
export async function logCardToTable(payload, { env = process.env, fetchImpl = fetch, at = Date.now() } = {}) {
  const config = bitableConfig(env);
  if (!config) return { skipped: true };
  if (config.error) {
    console.log(`::warning title=飞书数据表::${config.error}`);
    return { skipped: true, reason: config.error };
  }
  try {
    const table = makeBitable(config, fetchImpl);
    const id = await table.ensureTable(EVENT_TABLE);
    await table.create(id, [eventRow(payload, at)]);
    return { skipped: false };
  } catch (error) {
    console.log(`::warning title=飞书数据表::写入动态流水失败：${error?.message || error}`);
    return { skipped: true, reason: String(error?.message || error) };
  }
}
