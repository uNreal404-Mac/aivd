import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import Stripe from "stripe";

export const stripeSections = [
  { id: "payments", label: "付款" },
  { id: "refunds", label: "退款" },
  { id: "customers", label: "客户" },
  { id: "subscriptions", label: "订阅" },
  { id: "invoices", label: "账单" },
  { id: "disputes", label: "争议" },
  { id: "payouts", label: "结算" },
  { id: "balance", label: "余额流水" },
] as const;

export type StripeSection = (typeof stripeSections)[number]["id"];
export type StripeRow = { id: string; cells: string[]; url: string };
export type StripePage = { columns: string[]; rows: StripeRow[]; nextCursor: string | null };

const zeroDecimal = new Set(["BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA", "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF"]);
const threeDecimal = new Set(["BHD", "JOD", "KWD", "OMR", "TND"]);

function money(amount: number | null | undefined, currency: string | null | undefined): string {
  if (amount == null || !currency) return "—";
  const code = currency.toUpperCase();
  const divisor = zeroDecimal.has(code) ? 1 : threeDecimal.has(code) ? 1000 : 100;
  return `${new Intl.NumberFormat("zh-CN", { maximumFractionDigits: divisor === 1 ? 0 : divisor === 1000 ? 3 : 2, minimumFractionDigits: divisor === 1 ? 0 : divisor === 1000 ? 3 : 2 }).format(amount / divisor)} ${code}`;
}

function date(unix: number | null | undefined): string {
  return unix ? new Date(unix * 1000).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false }) : "—";
}

function stripeAdminUrl(section: StripeSection, id: string): string {
  const paths: Record<StripeSection, string> = {
    payments: "payments", refunds: "refunds", customers: "customers", subscriptions: "subscriptions",
    invoices: "invoices", disputes: "disputes", payouts: "payouts", balance: "balance/overview",
  };
  return section === "balance" ? "https://dashboard.stripe.com/balance/overview" : `https://dashboard.stripe.com/${paths[section]}/${encodeURIComponent(id)}`;
}

function customerName(value: string | Stripe.Customer | Stripe.DeletedCustomer | null): string {
  if (!value) return "—";
  if (typeof value === "string") return value;
  if (value.deleted) return value.id;
  return value.email || value.name || value.id;
}

function key(): string | null {
  try {
    const binding = (getCloudflareContext().env as CloudflareEnv & { STRIPE_ADMIN_READ_KEY?: string }).STRIPE_ADMIN_READ_KEY;
    if (binding) return binding;
  } catch {
    // Local development can provide the same server-only environment variable.
  }
  return process.env.STRIPE_ADMIN_READ_KEY || null;
}

export function stripeAdminConfigured(): boolean {
  return Boolean(key());
}

export async function getStripeAdminPage(section: StripeSection, cursor?: string): Promise<StripePage> {
  const secret = key();
  if (!secret) throw new Error("Stripe 管理密钥未配置");
  const stripe = new Stripe(secret, {
    apiVersion: "2023-10-16",
    httpClient: Stripe.createFetchHttpClient(),
    maxNetworkRetries: 0,
    timeout: 10_000,
  });
  const options = { limit: 25, ...(cursor ? { starting_after: cursor } : {}) };
  let columns: string[];
  let rows: StripeRow[];
  let hasMore: boolean;

  switch (section) {
    case "payments": {
      const result = await stripe.paymentIntents.list({ ...options, expand: ["data.customer"] });
      columns = ["付款编号", "客户", "金额", "状态", "创建时间"];
      rows = result.data.map(item => ({ id: item.id, cells: [item.id, customerName(item.customer), money(item.amount_received || item.amount, item.currency), item.status, date(item.created)], url: stripeAdminUrl(section, item.id) }));
      hasMore = result.has_more;
      break;
    }
    case "refunds": {
      const result = await stripe.refunds.list(options);
      columns = ["退款编号", "付款编号", "金额", "状态", "创建时间"];
      rows = result.data.map(item => ({ id: item.id, cells: [item.id, typeof item.payment_intent === "string" ? item.payment_intent : item.payment_intent?.id || (typeof item.charge === "string" ? item.charge : item.charge?.id) || "—", money(item.amount, item.currency), item.status || "—", date(item.created)], url: stripeAdminUrl(section, item.id) }));
      hasMore = result.has_more;
      break;
    }
    case "customers": {
      const result = await stripe.customers.list(options);
      columns = ["客户编号", "姓名", "邮箱", "创建时间"];
      rows = result.data.map(item => ({ id: item.id, cells: [item.id, item.name || "—", item.email || "—", date(item.created)], url: stripeAdminUrl(section, item.id) }));
      hasMore = result.has_more;
      break;
    }
    case "subscriptions": {
      const result = await stripe.subscriptions.list({ ...options, status: "all", expand: ["data.customer"] });
      columns = ["订阅编号", "客户", "状态", "当前周期结束", "创建时间"];
      rows = result.data.map(item => ({ id: item.id, cells: [item.id, customerName(item.customer), item.status, date(item.current_period_end), date(item.created)], url: stripeAdminUrl(section, item.id) }));
      hasMore = result.has_more;
      break;
    }
    case "invoices": {
      const result = await stripe.invoices.list({ ...options, expand: ["data.customer"] });
      columns = ["账单编号", "客户", "应付", "已付", "状态", "创建时间"];
      rows = result.data.map(item => ({ id: item.id, cells: [item.number || item.id, customerName(item.customer), money(item.amount_due, item.currency), money(item.amount_paid, item.currency), item.status || "—", date(item.created)], url: stripeAdminUrl(section, item.id) }));
      hasMore = result.has_more;
      break;
    }
    case "disputes": {
      const result = await stripe.disputes.list(options);
      columns = ["争议编号", "交易编号", "金额", "原因", "状态", "创建时间"];
      rows = result.data.map(item => ({ id: item.id, cells: [item.id, typeof item.charge === "string" ? item.charge : item.charge?.id || "—", money(item.amount, item.currency), item.reason, item.status, date(item.created)], url: stripeAdminUrl(section, item.id) }));
      hasMore = result.has_more;
      break;
    }
    case "payouts": {
      const result = await stripe.payouts.list(options);
      columns = ["结算编号", "金额", "状态", "预计到账", "创建时间"];
      rows = result.data.map(item => ({ id: item.id, cells: [item.id, money(item.amount, item.currency), item.status, date(item.arrival_date), date(item.created)], url: stripeAdminUrl(section, item.id) }));
      hasMore = result.has_more;
      break;
    }
    case "balance": {
      const result = await stripe.balanceTransactions.list(options);
      columns = ["流水编号", "类型", "交易额", "手续费", "净额", "状态", "创建时间"];
      rows = result.data.map(item => ({ id: item.id, cells: [item.id, item.reporting_category || item.type, money(item.amount, item.currency), money(item.fee, item.currency), money(item.net, item.currency), item.status, date(item.created)], url: stripeAdminUrl(section, item.id) }));
      hasMore = result.has_more;
      break;
    }
  }
  return { columns, rows, nextCursor: hasMore ? rows.at(-1)?.id || null : null };
}
