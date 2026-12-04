"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

import { getAdminPrincipal } from "@/lib/admin/session";
import { isCreationId } from "@/lib/public-creation";
import { galleryService } from "@/services/gallery";

/**
 * Feature or unfeature a public creation. Featured works' /v/<uuid> pages
 * become indexable and are listed in /sitemap-creations.xml. Only works their
 * author already published can be featured.
 */
export async function setCreationFeatured(formData: FormData): Promise<void> {
  if (!await getAdminPrincipal(await headers())) throw new Error("Unauthorized");
  const uuid = String(formData.get("uuid") ?? "");
  if (!isCreationId(uuid)) throw new Error("Invalid creation id");
  await galleryService.setFeatured(uuid, formData.get("featured") === "1");
  revalidatePath("/[locale]/admin/creations", "page");
}
