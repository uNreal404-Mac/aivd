import { NextRequest } from "next/server";

import { requireAuth } from "@/lib/api/auth";
import { readGenerationReplay } from "@/lib/api/generation-replay";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const key = request.nextUrl.searchParams.get("key");
    if (!key || key.length > 200) return apiError("Invalid request key", 400);
    const job = await readGenerationReplay(user.id, key);
    return apiSuccess({ videoUuid: job?.videoUuid ?? null }, 200, { "Cache-Control": "no-store" });
  } catch (error) {
    return handleApiError(error);
  }
}
