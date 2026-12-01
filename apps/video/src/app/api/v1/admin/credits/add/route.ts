/**
 * ============================================
 * Admin API - 添加积分（仅用于测试）
 * ============================================
 *
 * POST /api/v1/admin/credits/add
 *
 * 请求体:
 * {
 *   "userId": "user-id",      // 可选，默认为当前用户
 *   "credits": 100,           // 积分数量
 *   "expiryDays": 365,        // 可选，过期天数（默认365）
 *   "remark": "测试充值"       // 可选，备注
 * }
 *
 * 注意：
 * - 仅用于开发/测试环境
 * - 生产环境应禁用此接口
 * - 需要 ADMIN 权限
 */

import { ApiError } from "@/lib/api/error";
import { assertAdminOrigin, getAdminPrincipal } from "@/lib/admin/session";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { creditService } from "@/services/credit";
import { CreditTransType } from "@/db/schema";

export async function POST(request: Request) {
  try {
    if (!await getAdminPrincipal(request.headers)) throw new ApiError("Unauthorized", 401);
    if (!assertAdminOrigin(request)) throw new ApiError("Invalid request origin", 403);

    const body = await request.json();
    const { userId, credits, expiryDays, remark } = body;

    // 验证必填字段
    if (!Number.isSafeInteger(credits) || credits <= 0 || credits > 100_000) {
      return apiSuccess({ error: "Invalid credits value" }, 400);
    }

    if (typeof userId !== "string" || !userId.trim()) return apiSuccess({ error: "userId is required" }, 400);
    const targetUserId = userId;

    // 添加积分
    const result = await creditService.recharge({
      userId: targetUserId,
      credits,
      orderNo: `ADMIN_${Date.now()}`,
      transType: CreditTransType.SYSTEM_ADJUST,
      expiryDays: expiryDays || 365,
      remark: remark || `Admin added ${credits} credits`,
    });

    return apiSuccess({
      packageId: result.packageId,
      userId: targetUserId,
      credits,
      message: `Successfully added ${credits} credits to user ${targetUserId}`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
