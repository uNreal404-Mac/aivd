import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

import { grantDueInstallments } from "@/payment/installments";

export const dynamic = "force-dynamic";

function authorized(request: NextRequest): boolean {
  const secret = process.env.RECONCILE_SECRET?.trim();
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  if (!secret || !token) return false;
  const expected = Buffer.from(secret);
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/**
 * POST /api/payments/installments
 * Called by the Worker's cron trigger (see custom-worker.ts) with
 * `Authorization: Bearer <RECONCILE_SECRET>`. Releases the monthly credits of
 * yearly plans that have fallen due.
 */
export async function POST(request: NextRequest) {
  if (!process.env.RECONCILE_SECRET?.trim()) {
    return NextResponse.json({ error: "installments_not_configured" }, { status: 503 });
  }
  if (!authorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const results = await grantDueInstallments();
    const failed = results.filter((r) => r.error);
    return NextResponse.json(
      { success: failed.length === 0, orders: results.length, results },
      { status: failed.length === 0 ? 200 : 500 },
    );
  } catch (error) {
    console.error("[installments] run failed:", error);
    return NextResponse.json({ error: "installments_failed" }, { status: 500 });
  }
}
