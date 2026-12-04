import { and, desc, eq, isNotNull, lt, sql } from "drizzle-orm";

import { db } from "@/db";
import { users, videos, videoRatings } from "@/db/schema";
import { ApiError } from "@/lib/api/error";
import {
  buildTemplate,
  canPublish,
  isMissingGallerySchemaError,
  resolvePublishFields,
  toGalleryItem,
} from "@/lib/gallery";
import { getAvailableModels } from "@/config/credits";
import { signMediaRef } from "@/lib/storage";

/** Publish payload, derived from the pure schema helper so the two stay in sync. */
type PublishInput = Parameters<typeof resolvePublishFields>[0]["input"];
type GalleryItem = ReturnType<typeof toGalleryItem>;
type GalleryTemplate = ReturnType<typeof buildTemplate>;
type PublishDenialCode = Extract<
  ReturnType<typeof canPublish>,
  { ok: false }
>["code"];

const DEFAULT_LIMIT = 20;
/** Signed URL lifetime behind the stable media redirects (seconds). */
const MEDIA_REDIRECT_TTL = 3600;
const MAX_LIMIT = 24;

const MISSING_SCHEMA_WARNING =
  "[gallery] schema not migrated (0003_gallery.sql); returning empty list";

/** Row shape returned by the public gallery join before signing. */
type GalleryPageRow = {
  video: typeof videos.$inferSelect;
  authorName: string | null;
};

let warnedMissingSchema = false;

/** Emit the missing-migration warning at most once per process. */
function warnMissingGallerySchema(): void {
  if (warnedMissingSchema) return;
  warnedMissingSchema = true;
  console.warn(MISSING_SCHEMA_WARNING);
}

/** Map a `canPublish` denial code onto the matching API error. */
function publishError(code: PublishDenialCode): ApiError {
  switch (code) {
    case "NOT_FOUND":
      return new ApiError("Video not found", 404);
    case "FORBIDDEN":
      return new ApiError("You do not own this video", 403);
    case "NOT_COMPLETED":
      return new ApiError("Only completed videos can be published", 409);
    case "ALREADY_PUBLISHED":
      return new ApiError("Video is already in the gallery", 409);
  }
}

/** Accept either raw model ids or model objects when reading the catalog. */
function toModelId(model: { id: string } | string): string {
  return typeof model === "string" ? model : model.id;
}

export interface GalleryListResult {
  items: GalleryItem[];
  nextCursor: string | null;
}

export class GalleryService {
  /** Average scores of publicly listed videos, with no voter identities exposed. */
  async listPopular(limit = DEFAULT_LIMIT): Promise<GalleryListResult> {
    const safeLimit = Math.min(Math.max(1, Math.floor(limit)), MAX_LIMIT);
    const average = sql<number>`coalesce(avg(${videoRatings.score}), 0)`;
    const count = sql<number>`count(${videoRatings.userId})`;
    const rows = await db
      .select({ video: videos, authorName: users.name, ratingAverage: average, ratingCount: count })
      .from(videos)
      .innerJoin(users, eq(users.id, videos.userId))
      .leftJoin(videoRatings, eq(videoRatings.videoUuid, videos.uuid))
      .where(and(eq(videos.visibility, "public"), eq(videos.isDeleted, false), eq(videos.status, "COMPLETED"), eq(videos.mediaType, "video")))
      .groupBy(videos.id, users.name)
      .orderBy(desc(average), desc(count), desc(videos.publishedAt))
      .limit(safeLimit);

    return {
      items: rows.map((row) => ({
        ...this.signItem(toGalleryItem({ ...row.video, authorName: row.authorName })),
        ratingAverage: Number(row.ratingAverage),
        ratingCount: Number(row.ratingCount),
      })),
      nextCursor: null,
    };
  }

  /** Upsert one authenticated user's score for a public video. */
  async ratePublic(userId: string, uuid: string, score: number) {
    if (!Number.isInteger(score) || score < 1 || score > 5) {
      throw new ApiError("Rating must be an integer from 1 to 5", 400);
    }
    const [video] = await db.select({ userId: videos.userId }).from(videos)
      .where(and(eq(videos.uuid, uuid), eq(videos.visibility, "public"), eq(videos.isDeleted, false), eq(videos.status, "COMPLETED"), eq(videos.mediaType, "video"))).limit(1);
    if (!video) throw new ApiError("Gallery item not found", 404);
    if (video.userId === userId) throw new ApiError("You cannot rate your own video", 403);

    await db.insert(videoRatings).values({ videoUuid: uuid, userId, score })
      .onConflictDoUpdate({ target: [videoRatings.videoUuid, videoRatings.userId], set: { score, updatedAt: new Date() } });
    return this.getRating(uuid);
  }

  async getRating(uuid: string) {
    const [row] = await db.select({ average: sql<number>`coalesce(avg(${videoRatings.score}), 0)`, count: sql<number>`count(*)` })
      .from(videoRatings).where(eq(videoRatings.videoUuid, uuid));
    return { ratingAverage: Number(row?.average ?? 0), ratingCount: Number(row?.count ?? 0) };
  }

  /**
   * Publish a completed, owned, private video to the public gallery.
   * The write is a single conditional UPDATE so concurrent publishes are
   * duplicate-safe; when it matches nothing we re-read to classify the failure.
   */
  async publish(userId: string, uuid: string, input: PublishInput) {
    const [video] = await db
      .select()
      .from(videos)
      .where(eq(videos.uuid, uuid))
      .limit(1);

    const check = canPublish(video ?? null, userId);
    if (!check.ok || !video) {
      throw publishError(check.ok ? "NOT_FOUND" : check.code);
    }

    const [author] = await db
      .select({ isSuperAccount: users.isSuperAccount })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (input.protectPrompt && !author?.isSuperAccount) {
      throw new ApiError(
        "Protected prompts require a Super Account",
        403
      );
    }

    const fields = resolvePublishFields({
      isSuperAccount: Boolean(author?.isSuperAccount),
      originalPrompt: video.prompt,
      input,
    });

    const [updated] = await db
      .update(videos)
      .set({
        visibility: "public",
        publishedAt: new Date(),
        galleryTitle: fields.galleryTitle,
        galleryDescription: fields.galleryDescription,
        publicPrompt: fields.publicPrompt,
        promptProtected: fields.promptProtected,
        assetsReusable: fields.assetsReusable,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(videos.uuid, uuid),
          eq(videos.userId, userId),
          eq(videos.visibility, "private"),
          eq(videos.status, "COMPLETED"),
          eq(videos.isDeleted, false)
        )
      )
      .returning();

    if (!updated) {
      // Lost a race against a concurrent publish; re-read to map the outcome.
      const [current] = await db
        .select()
        .from(videos)
        .where(eq(videos.uuid, uuid))
        .limit(1);
      const recheck = canPublish(current ?? null, userId);
      throw publishError(recheck.ok ? "ALREADY_PUBLISHED" : recheck.code);
    }

    return updated;
  }

  /** Update the public metadata of an already-published work. Super Account only. */
  async updatePublication(userId: string, uuid: string, input: PublishInput) {
    const [video] = await db
      .select()
      .from(videos)
      .where(eq(videos.uuid, uuid))
      .limit(1);

    if (!video || video.isDeleted) {
      throw new ApiError("Video not found", 404);
    }
    if (video.userId !== userId) {
      throw new ApiError("You do not own this video", 403);
    }
    if (video.visibility !== "public") {
      throw new ApiError("Video is not published", 409);
    }
    if (video.status !== "COMPLETED" || !video.videoUrl) {
      throw new ApiError("Only completed videos can be published", 409);
    }

    const [author] = await db
      .select({ isSuperAccount: users.isSuperAccount })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!author?.isSuperAccount) {
      throw new ApiError(
        "Only Super Accounts can edit published prompt settings",
        403
      );
    }

    const fields = resolvePublishFields({
      isSuperAccount: true,
      originalPrompt: video.prompt,
      input,
    });

    const [updated] = await db
      .update(videos)
      .set({
        galleryTitle: fields.galleryTitle,
        galleryDescription: fields.galleryDescription,
        publicPrompt: fields.publicPrompt,
        promptProtected: fields.promptProtected,
        assetsReusable: fields.assetsReusable,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(videos.uuid, uuid),
          eq(videos.userId, userId),
          eq(videos.visibility, "public"),
          eq(videos.status, "COMPLETED"),
          eq(videos.isDeleted, false)
        )
      )
      .returning();

    if (!updated) {
      throw new ApiError("Video is no longer published", 409);
    }

    return updated;
  }

  /** Remove a video from the gallery. Owner only. */
  async unpublish(userId: string, uuid: string) {
    const [updated] = await db
      .update(videos)
      // Taking a work out of the gallery also takes it out of search.
      .set({ visibility: "private", featuredAt: null, updatedAt: new Date() })
      .where(
        and(
          eq(videos.uuid, uuid),
          eq(videos.userId, userId),
          eq(videos.isDeleted, false)
        )
      )
      .returning();

    if (!updated) {
      throw new ApiError("Video not found", 404);
    }

    return updated;
  }

  /** Cursor-paginated list of public, completed, non-deleted works. */
  async listPublic(params: {
    limit?: number;
    cursor?: string | null;
  }): Promise<GalleryListResult> {
    const requested = params.limit;
    const limit = Number.isFinite(requested)
      ? Math.min(Math.max(1, Math.floor(requested as number)), MAX_LIMIT)
      : DEFAULT_LIMIT;

    const conditions = [
      eq(videos.visibility, "public"),
      eq(videos.isDeleted, false),
      eq(videos.status, "COMPLETED"),
    ];

    if (params.cursor) {
      const cursorDate = new Date(params.cursor);
      if (!Number.isNaN(cursorDate.getTime())) {
        conditions.push(lt(videos.publishedAt, cursorDate));
      }
    }

    let rows: GalleryPageRow[];
    try {
      rows = await db
        .select({ video: videos, authorName: users.name })
        .from(videos)
        .innerJoin(users, eq(users.id, videos.userId))
        .where(and(...conditions))
        .orderBy(desc(videos.publishedAt))
        .limit(limit + 1);
    } catch (error) {
      if (isMissingGallerySchemaError(error)) {
        warnMissingGallerySchema();
        return { items: [], nextCursor: null };
      }
      throw error;
    }

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;

    const items = page.map((row) =>
      this.signItem(
        toGalleryItem({ ...row.video, authorName: row.authorName })
      )
    );

    const last = page[page.length - 1];
    const nextCursor =
      hasMore && last?.video.publishedAt
        ? last.video.publishedAt.toISOString()
        : null;

    return { items, nextCursor };
  }

  /** Fetch a single public work, or throw 404 when it is not public. */
  async getPublic(uuid: string): Promise<GalleryItem> {
    try {
      const [row] = await db
        .select({ video: videos, authorName: users.name })
        .from(videos)
        .innerJoin(users, eq(users.id, videos.userId))
        .where(
          and(
            eq(videos.uuid, uuid),
            eq(videos.visibility, "public"),
            eq(videos.isDeleted, false),
            eq(videos.status, "COMPLETED")
          )
        )
        .limit(1);

      if (!row) {
        throw new ApiError("Gallery item not found", 404);
      }

      return this.signItem(
        toGalleryItem({ ...row.video, authorName: row.authorName })
      );
    } catch (error) {
      if (isMissingGallerySchemaError(error)) {
        throw new ApiError("Gallery item not found", 404);
      }
      throw error;
    }
  }

  /**
   * Admin: feature or unfeature a public work. Only a featured work's /v page
   * may be indexed and listed in the sitemap. A private work cannot be
   * featured, so a feature never makes anything public on its own.
   */
  async setFeatured(uuid: string, featured: boolean): Promise<boolean> {
    const [updated] = await db
      .update(videos)
      .set({ featuredAt: featured ? new Date() : null, updatedAt: new Date() })
      .where(
        and(
          eq(videos.uuid, uuid),
          eq(videos.visibility, "public"),
          eq(videos.isDeleted, false),
          eq(videos.status, "COMPLETED")
        )
      )
      .returning({ uuid: videos.uuid });
    return Boolean(updated);
  }

  /** Featured public works for the sitemap: uuid and last change only. */
  async listFeatured(limit = 1000): Promise<{ uuid: string; updatedAt: Date }[]> {
    try {
      return await db
        .select({ uuid: videos.uuid, updatedAt: videos.updatedAt })
        .from(videos)
        .where(
          and(
            eq(videos.visibility, "public"),
            eq(videos.isDeleted, false),
            eq(videos.status, "COMPLETED"),
            isNotNull(videos.featuredAt)
          )
        )
        .orderBy(desc(videos.featuredAt))
        .limit(limit);
    } catch (error) {
      if (isMissingGallerySchemaError(error)) return [];
      throw error;
    }
  }

  /**
   * Freshly signed media URL of a public work, for the stable /v/<uuid>/video
   * and /poster redirects. Null when the work is not public or has no media.
   */
  async getPublicMediaUrl(uuid: string, kind: "video" | "poster"): Promise<string | null> {
    const [row] = await db
      .select({ videoUrl: videos.videoUrl, thumbnailUrl: videos.thumbnailUrl, mediaType: videos.mediaType })
      .from(videos)
      .where(
        and(
          eq(videos.uuid, uuid),
          eq(videos.visibility, "public"),
          eq(videos.isDeleted, false),
          eq(videos.status, "COMPLETED")
        )
      )
      .limit(1);
    if (!row) return null;
    // An image creation is its own poster; it has no video.
    const ref = kind === "video"
      ? (row.mediaType === "image" ? null : row.videoUrl)
      : (row.thumbnailUrl ?? (row.mediaType === "image" ? row.videoUrl : null));
    return signMediaRef(ref, MEDIA_REDIRECT_TTL);
  }

  /** Build the "Use Template" prefill payload for a public work. */
  async getTemplate(uuid: string): Promise<GalleryTemplate> {
    try {
      const item = await this.getPublic(uuid);
      const models = await getAvailableModels();

      return buildTemplate(item, models.map(toModelId));
    } catch (error) {
      if (isMissingGallerySchemaError(error)) {
        throw new ApiError("Gallery item not found", 404);
      }
      throw error;
    }
  }

  /**
   * Replace stored media keys with short-lived presigned URLs.
   * `?? original` keeps the field's declared type unchanged.
   */
  private signItem(item: GalleryItem): GalleryItem {
    return {
      ...item,
      videoUrl: signMediaRef(item.videoUrl) ?? item.videoUrl,
      thumbnailUrl: signMediaRef(item.thumbnailUrl) ?? item.thumbnailUrl,
      startImageUrl: signMediaRef(item.startImageUrl) ?? item.startImageUrl,
    };
  }
}

export const galleryService = new GalleryService();
