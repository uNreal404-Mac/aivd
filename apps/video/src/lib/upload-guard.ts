import { and, count, eq, gte } from "drizzle-orm";

import { db, mediaAssets } from "@/db";
import { ApiError } from "@/lib/api/error";
import { canGenerateInPreview } from "@/lib/internal-test-account";
import { createRateLimiter } from "@/lib/rate-limit";

/**
 * Every upload and Agent request runs a paid DeepSeek moderation call, so
 * these routes are guarded before any file is read:
 *
 * 1. Closed while generation is closed: an upload is only useful as input to a
 *    generation, so with generation off nobody can run up the moderation bill.
 * 2. A short burst limit per account (per Worker isolate, best-effort).
 * 3. A daily cap per account, counted from media_assets in D1, which holds
 *    across isolates and restarts.
 */
export const UPLOADS_PER_MINUTE = 20;
export const UPLOADS_PER_DAY = 200;
const DAY_SECONDS = 24 * 60 * 60;

const burstLimiter = createRateLimiter({ limit: UPLOADS_PER_MINUTE, windowMs: 60_000 });

type GuardUser = { id: string; isAdmin?: boolean | null; isSuperAccount?: boolean | null };

/** Refuse with 503 while generation is closed for this account. */
export function assertGenerationOpen(user: GuardUser): void {
  if (!canGenerateInPreview(user)) {
    throw new ApiError("Uploads open together with video generation. No credits were used.", 503, {
      code: "GENERATION_DISABLED",
    });
  }
}

/** Generation open, burst limit, then the daily cap. Throws ApiError. */
export async function assertUploadAllowed(user: GuardUser, now: Date = new Date()): Promise<void> {
  assertGenerationOpen(user);
  const burst = burstLimiter.check(user.id);
  if (!burst.allowed) {
    throw new ApiError("Too many uploads. Please wait a moment.", 429, {
      code: "UPLOAD_RATE_LIMITED",
      retryAfterSeconds: burst.retryAfterSeconds,
    });
  }
  const since = new Date(now.getTime() - DAY_SECONDS * 1000);
  const [row] = await db
    .select({ total: count() })
    .from(mediaAssets)
    .where(and(eq(mediaAssets.userId, user.id), gte(mediaAssets.createdAt, since)));
  if ((row?.total ?? 0) >= UPLOADS_PER_DAY) {
    throw new ApiError("Daily upload limit reached. Please try again tomorrow.", 429, {
      code: "UPLOAD_DAILY_LIMIT",
    });
  }
}

/** For tests only. */
export function resetUploadBurstLimiter(): void {
  burstLimiter.reset();
}
