import { db, users } from "@/db";
import { eq } from "drizzle-orm";

/** Super accounts can use the preview generator when the general switch is off. */
export function canGenerateInPreview(user: { isAdmin?: boolean | null; isSuperAccount?: boolean | null }): boolean {
  return process.env.VIDEO_GENERATION_ENABLED === "true" ||
    (process.env.NEXT_PUBLIC_IS_PREVIEW === "true" && user.isSuperAccount === true);
}

/** Always read privileges from the database before waiving a generation charge. */
export async function isFreeGenerationAccount(userId: string, kind: "image" | "video" | "audio"): Promise<boolean> {
  const [user] = await db.select({ isAdmin: users.isAdmin, isSuperAccount: users.isSuperAccount })
    .from(users).where(eq(users.id, userId)).limit(1);
  if (!user?.isSuperAccount) return false;
  return kind !== "audio" || (process.env.NEXT_PUBLIC_IS_PREVIEW === "true" && user.isAdmin === true);
}
