"use client";

import { useState, type FormEvent } from "react";
import { Bell, Check } from "lucide-react";

const STORAGE_KEY = "aivd_analytics_id";

function anonymousId(): string | undefined {
  try {
    const id = window.localStorage.getItem(STORAGE_KEY);
    return id && /^[a-f0-9-]{36}$/.test(id) ? id : undefined;
  } catch {
    return undefined;
  }
}

/** "Email me at launch" box for a pre-launch model page. The server records the notify_signup event. */
export function NotifyForm({ slug, name, locale }: { slug: string; name: string; locale: string }) {
  const zh = locale.toLowerCase().startsWith("zh");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "invalid" | "error">("idle");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "sending") return;
    const website = (new FormData(event.currentTarget).get("website") as string) || undefined;
    setStatus("sending");
    try {
      const response = await fetch("/api/v1/model-notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, slug, locale: zh ? "zh" : "en", anonymousId: anonymousId(), website }),
      });
      setStatus(response.ok ? "done" : response.status === 400 ? "invalid" : "error");
      // D1 gets notify_signup from the server; GA4 (when the tag is on the page) gets it here.
      if (response.ok) (window as { gtag?: (...args: unknown[]) => void }).gtag?.("event", "notify_signup", { model: slug, source: "model_preindex" });
    } catch {
      setStatus("error");
    }
  };

  if (status === "done") {
    return (
      <output className="ml-pre-done">
        <Check aria-hidden="true" />
        {zh ? `已登记。${name} 上线时我们会发邮件给你。` : `You're on the list. We'll email you when ${name} goes live.`}
      </output>
    );
  }

  return (
    <form className="ml-prompt ml-pre-form" onSubmit={submit} noValidate>
      <label htmlFor="ml-notify-email" className="sr-only">
        {zh ? "邮箱" : "Email"}
      </label>
      <input
        id="ml-notify-email"
        name="email"
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={(event) => {
          setEmail(event.target.value);
          if (status !== "sending") setStatus("idle");
        }}
        placeholder={zh ? "你的邮箱" : "you@example.com"}
        aria-invalid={status === "invalid"}
        aria-describedby="ml-notify-msg"
      />
      {/* Honeypot: hidden from people, filled by bots. */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="ml-pre-trap" />
      <button type="submit" disabled={status === "sending"}>
        <Bell aria-hidden="true" />
        {status === "sending" ? (zh ? "提交中…" : "Sending…") : zh ? "上线通知我" : "Notify me at launch"}
      </button>
      <span id="ml-notify-msg" className="ml-pre-msg" role="alert">
        {status === "invalid"
          ? zh ? "请输入有效的邮箱。" : "Please enter a valid email address."
          : status === "error"
            ? zh ? "提交失败，请稍后再试。" : "Something went wrong. Please try again."
            : ""}
      </span>
    </form>
  );
}
