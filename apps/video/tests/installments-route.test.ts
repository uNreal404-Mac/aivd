import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { grantDue } = vi.hoisted(() => ({
  grantDue: vi.fn(async () => [{ orderNo: "stripe_cs_1", granted: [2] }]),
}));
vi.mock("@/payment/installments", () => ({ grantDueInstallments: grantDue }));

import { POST } from "@/app/api/payments/installments/route";

const call = (authorization?: string) =>
  POST(new NextRequest("https://aivd.test/api/payments/installments", {
    method: "POST",
    headers: authorization ? { authorization } : {},
  }));

describe("POST /api/payments/installments", () => {
  const previous = process.env.RECONCILE_SECRET;
  beforeEach(() => { grantDue.mockClear(); });
  afterEach(() => {
    if (previous === undefined) Reflect.deleteProperty(process.env, "RECONCILE_SECRET");
    else process.env.RECONCILE_SECRET = previous;
  });

  it("is off until a secret is configured", async () => {
    Reflect.deleteProperty(process.env, "RECONCILE_SECRET");
    expect((await call("Bearer anything")).status).toBe(503);
    expect(grantDue).not.toHaveBeenCalled();
  });

  it("refuses a missing or wrong token", async () => {
    process.env.RECONCILE_SECRET = "s3cret-value";
    expect((await call()).status).toBe(401);
    expect((await call("Bearer wrong-value")).status).toBe(401);
    expect(grantDue).not.toHaveBeenCalled();
  });

  it("releases due months with the right token", async () => {
    process.env.RECONCILE_SECRET = "s3cret-value";
    const response = await call("Bearer s3cret-value");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ success: true, orders: 1 });
  });

  it("answers 500 when an order failed, so the cron log shows it", async () => {
    process.env.RECONCILE_SECRET = "s3cret-value";
    grantDue.mockResolvedValueOnce([{ orderNo: "stripe_cs_2", granted: [], error: "unknown_product" }] as never);
    expect((await call("Bearer s3cret-value")).status).toBe(500);
  });
});
