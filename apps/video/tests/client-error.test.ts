import { describe, expect, it } from "vitest";

import { ASSET_RECOVERY_SCRIPT, isAssetLoadError, sanitizeClientError } from "@/lib/client-error";

describe("client error reports", () => {
  it("keeps known fields and cuts them to length", () => {
    const report = sanitizeClientError({ kind: "boundary", where: "route", message: "x".repeat(2000), extra: "no", digest: 42 });
    expect(report).toEqual({ kind: "boundary", where: "route", message: "x".repeat(500) });
  });

  it("rejects anything that is not a report", () => {
    expect(sanitizeClientError(null)).toBeNull();
    expect(sanitizeClientError("boundary")).toBeNull();
    expect(sanitizeClientError({ kind: "other", where: "route" })).toBeNull();
  });

  it("tells a failed build file from a bug in the page", () => {
    expect(isAssetLoadError({ name: "ChunkLoadError", message: "Failed to load chunk /_next/static/chunks/a.js" })).toBe(true);
    expect(isAssetLoadError({ name: "TypeError", message: "Failed to fetch dynamically imported module: https://aivd.ai/_next/static/chunks/a.js" })).toBe(true);
    expect(isAssetLoadError({ name: "TypeError", message: "Cannot read properties of undefined (reading 'tier')" })).toBe(false);
    expect(isAssetLoadError(null)).toBe(false);
  });

  it("ships a recovery script that parses", () => {
    expect(() => new Function(ASSET_RECOVERY_SCRIPT)).not.toThrow();
    expect(ASSET_RECOVERY_SCRIPT).not.toContain("</script");
  });
});
