import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const subscriptionPlans = ["FREE", "PRO", "BUSINESS"] as const;
const clusterStatuses = [
  "PENDING",
  "CREATING",
  "INITING",
  "RUNNING",
  "STOPPED",
  "DELETED",
] as const;
const creditTransTypes = [
  "NEW_USER",
  "ORDER_PAY",
  "SUBSCRIPTION",
  "VIDEO_CONSUME",
  "REFUND",
  "EXPIRED",
  "SYSTEM_ADJUST",
] as const;
const creditPackageStatuses = ["ACTIVE", "DEPLETED", "EXPIRED"] as const;
const videoStatuses = [
  "PENDING",
  "GENERATING",
  "UPLOADING",
  "COMPLETED",
  "FAILED",
] as const;

const timestamp = (name: string) => integer(name, { mode: "timestamp" });
const boolean = (name: string) => integer(name, { mode: "boolean" });
const uuid = (name: string) =>
  text(name)
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

export const customers = sqliteTable(
  "Customer",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    authUserId: text("authUserId").notNull(),
    name: text("name"),
    plan: text("plan", { enum: subscriptionPlans }),
    stripeCustomerId: text("stripeCustomerId").unique(),
    stripeSubscriptionId: text("stripeSubscriptionId").unique(),
    stripePriceId: text("stripePriceId"),
    stripeCurrentPeriodEnd: timestamp("stripeCurrentPeriodEnd"),
    createdAt: timestamp("createdAt").default(sql`(unixepoch())`).notNull(),
    updatedAt: timestamp("updatedAt").default(sql`(unixepoch())`).notNull(),
  },
  (table) => [index("Customer_authUserId_idx").on(table.authUserId)]
);

export const users = sqliteTable(
  "user",
  {
    id: uuid("id"),
    name: text("name"),
    email: text("email").notNull().unique(),
    emailVerified: boolean("emailVerified").default(false).notNull(),
    image: text("image"),
    createdAt: timestamp("createdAt").default(sql`(unixepoch())`).notNull(),
    updatedAt: timestamp("updatedAt").default(sql`(unixepoch())`).notNull(),
    registrationCountry: text("registrationCountry"),
    isAdmin: boolean("isAdmin").default(false).notNull(),
    isSuperAccount: boolean("isSuperAccount").default(false).notNull(),
    /** Stable invite code (same value share links put in ?ref=). */
    referralCode: text("referral_code"),
    /** Inviter user id, set once at sign-up from the first-touch attribution cookie. */
    referredByUserId: text("referred_by_user_id"),
    /** Signup request IP, used to refuse self-referral by the same network. */
    referralSignupIp: text("referral_signup_ip"),
    /** Browser analytics id at signup, used to refuse self-referral by device. */
    referralSignupAnonymousId: text("referral_signup_anonymous_id"),
  },
  (table) => [
    uniqueIndex("user_referral_code_unique").on(table.referralCode),
    index("user_referred_by_user_id_idx").on(table.referredByUserId),
  ]
);

/**
 * One row per invitee who earned the referral bonus (first paid purchase).
 * Unique on invitee so a second purchase cannot pay out again.
 */
export const referralRewards = sqliteTable(
  "referral_rewards",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    inviteeUserId: text("invitee_user_id").notNull(),
    inviterUserId: text("inviter_user_id").notNull(),
    orderNo: text("order_no").notNull(),
    creditsEach: integer("credits_each").notNull(),
    createdAt: timestamp("created_at").default(sql`(unixepoch())`).notNull(),
  },
  (table) => [
    uniqueIndex("referral_rewards_invitee_unique").on(table.inviteeUserId),
    uniqueIndex("referral_rewards_order_unique").on(table.orderNo),
    index("referral_rewards_inviter_idx").on(table.inviterUserId),
  ]
);

/** First-party product events. Business outcomes remain in their source tables. */
export const analyticsEvents = sqliteTable("analytics_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  eventName: text("event_name").notNull(),
  anonymousId: text("anonymous_id"),
  userId: text("user_id"),
  eventKey: text("event_key").unique(),
  properties: text("properties").default("{}").notNull(),
  occurredAt: timestamp("occurred_at").default(sql`(unixepoch())`).notNull(),
}, (table) => [
  index("analytics_events_name_time_idx").on(table.eventName, table.occurredAt),
  index("analytics_events_user_time_idx").on(table.userId, table.occurredAt),
  index("analytics_events_anonymous_time_idx").on(table.anonymousId, table.occurredAt),
]);

/** "Tell me when it launches" sign-ups from pre-launch model pages. Email is stored lower-cased; one row per email and model. */
export const modelLaunchSignups = sqliteTable("model_launch_signups", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull(),
  modelSlug: text("model_slug").notNull(),
  locale: text("locale"),
  userId: text("user_id"),
  anonymousId: text("anonymous_id"),
  createdAt: timestamp("created_at").default(sql`(unixepoch())`).notNull(),
  /** Set by whatever sends the launch email, once it has been sent. */
  notifiedAt: timestamp("notified_at"),
}, (table) => [
  uniqueIndex("model_launch_signups_email_model_unique").on(table.email, table.modelSlug),
  index("model_launch_signups_model_idx").on(table.modelSlug, table.createdAt),
]);

export const creemSubscriptions = sqliteTable(
  "creem_subscriptions",
  {
    id: uuid("id"),
    userId: text("user_id").notNull(),
    productId: text("product_id").notNull(),
    subscriptionId: text("subscription_id").notNull().unique(),
    status: text("status").notNull(),
    currentPeriodEnd: timestamp("current_period_end"),
    createdAt: timestamp("created_at").default(sql`(unixepoch())`).notNull(),
    updatedAt: timestamp("updated_at").default(sql`(unixepoch())`).notNull(),
  },
  (table) => [index("creem_subscriptions_user_id_idx").on(table.userId)]
);

export const sessions = sqliteTable(
  "session",
  {
    id: uuid("id"),
    userId: text("userId").notNull(),
    token: text("token").notNull().unique(),
    expiresAt: timestamp("expiresAt").notNull(),
    ipAddress: text("ipAddress"),
    userAgent: text("userAgent"),
    createdAt: timestamp("createdAt").default(sql`(unixepoch())`).notNull(),
    updatedAt: timestamp("updatedAt").default(sql`(unixepoch())`).notNull(),
  },
  (table) => [index("session_user_id_idx").on(table.userId)]
);

export const accounts = sqliteTable(
  "account",
  {
    id: uuid("id"),
    userId: text("userId").notNull(),
    accountId: text("accountId").notNull(),
    providerId: text("providerId").notNull(),
    accessToken: text("accessToken"),
    refreshToken: text("refreshToken"),
    accessTokenExpiresAt: timestamp("accessTokenExpiresAt"),
    refreshTokenExpiresAt: timestamp("refreshTokenExpiresAt"),
    scope: text("scope"),
    idToken: text("idToken"),
    password: text("password"),
    createdAt: timestamp("createdAt").default(sql`(unixepoch())`).notNull(),
    updatedAt: timestamp("updatedAt").default(sql`(unixepoch())`).notNull(),
  },
  (table) => [
    index("account_user_id_idx").on(table.userId),
    uniqueIndex("account_provider_account_id_idx").on(
      table.providerId,
      table.accountId
    ),
  ]
);

export const verifications = sqliteTable("verification", {
  id: uuid("id"),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  createdAt: timestamp("createdAt").default(sql`(unixepoch())`).notNull(),
  updatedAt: timestamp("updatedAt").default(sql`(unixepoch())`).notNull(),
});

export const k8sClusterConfigs = sqliteTable(
  "K8sClusterConfig",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    location: text("location").notNull(),
    authUserId: text("authUserId").notNull(),
    plan: text("plan", { enum: subscriptionPlans }).default("FREE"),
    network: text("network"),
    createdAt: timestamp("createdAt").default(sql`(unixepoch())`).notNull(),
    updatedAt: timestamp("updatedAt").default(sql`(unixepoch())`).notNull(),
    status: text("status", { enum: clusterStatuses }).default("PENDING"),
    delete: boolean("delete").default(false),
  },
  (table) => [
    index("K8sClusterConfig_authUserId_idx").on(table.authUserId),
  ]
);

export const creditPackages = sqliteTable(
  "credit_packages",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: text("user_id").notNull(),
    initialCredits: integer("initial_credits").notNull(),
    remainingCredits: integer("remaining_credits").notNull(),
    frozenCredits: integer("frozen_credits").default(0).notNull(),
    transType: text("trans_type", { enum: creditTransTypes }).notNull(),
    orderNo: text("order_no"),
    status: text("status", { enum: creditPackageStatuses })
      .default("ACTIVE")
      .notNull(),
    expiredAt: timestamp("expired_at"),
    createdAt: timestamp("created_at").default(sql`(unixepoch())`).notNull(),
    updatedAt: timestamp("updated_at").default(sql`(unixepoch())`).notNull(),
  },
  (table) => [
    index("credit_packages_user_id_status_idx").on(
      table.userId,
      table.status
    ),
    index("credit_packages_user_id_expired_at_idx").on(
      table.userId,
      table.expiredAt
    ),
    uniqueIndex("credit_packages_order_no_unique").on(table.orderNo),
    check(
      "credit_packages_remaining_nonnegative",
      sql`${table.remainingCredits} >= 0`
    ),
    check(
      "credit_packages_frozen_nonnegative",
      sql`${table.frozenCredits} >= 0`
    ),
  ]
);

export const creditHolds = sqliteTable(
  "credit_holds",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: text("user_id").notNull(),
    videoUuid: text("video_uuid").notNull().unique(),
    credits: integer("credits").notNull(),
    status: text("status").default("HOLDING").notNull(),
    packageAllocation: text("package_allocation", { mode: "json" })
      .$type<Array<{ packageId: number; credits: number }>>()
      .notNull(),
    packageId: integer("package_id"),
    createdAt: timestamp("created_at").default(sql`(unixepoch())`).notNull(),
    settledAt: timestamp("settled_at"),
  },
  (table) => [
    index("credit_holds_user_id_idx").on(table.userId),
    index("credit_holds_status_idx").on(table.status),
    index("credit_holds_package_id_idx").on(table.packageId),
  ]
);

export const creditTransactions = sqliteTable(
  "credit_transactions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    transNo: text("trans_no").notNull().unique(),
    userId: text("user_id").notNull(),
    transType: text("trans_type", { enum: creditTransTypes }).notNull(),
    credits: integer("credits").notNull(),
    balanceAfter: integer("balance_after").notNull(),
    packageId: integer("package_id"),
    videoUuid: text("video_uuid"),
    orderNo: text("order_no"),
    holdId: integer("hold_id"),
    remark: text("remark"),
    createdAt: timestamp("created_at").default(sql`(unixepoch())`).notNull(),
  },
  (table) => [
    index("credit_transactions_user_id_idx").on(table.userId),
    index("credit_transactions_trans_type_idx").on(table.transType),
    index("credit_transactions_created_at_idx").on(table.createdAt),
    uniqueIndex("credit_transactions_order_no_unique").on(table.orderNo),
    uniqueIndex("credit_transactions_hold_id_unique").on(table.holdId),
  ]
);

export const stripeWebhookEvents = sqliteTable(
  "stripe_webhook_events",
  {
    eventId: text("event_id").primaryKey(),
    type: text("type").notNull(),
    livemode: boolean("livemode").default(false).notNull(),
    result: text("result"),
    createdAt: timestamp("created_at").default(sql`(unixepoch())`).notNull(),
  },
  (table) => [index("stripe_webhook_events_type_idx").on(table.type)]
);

/**
 * Yearly plans are paid up front but their credits are released one month at
 * a time. One row per paid yearly order (`order_no` is the order of the first
 * month's credit package); the cron trigger grants the later months as they
 * fall due, and a refund or dispute stops the rest.
 */
export const creditInstallments = sqliteTable(
  "credit_installments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    orderNo: text("order_no").notNull(),
    userId: text("user_id").notNull(),
    productId: text("product_id").notNull(),
    creditsPerMonth: integer("credits_per_month").notNull(),
    monthsTotal: integer("months_total").notNull(),
    monthsGranted: integer("months_granted").notNull(),
    startedAt: timestamp("started_at").notNull(),
    cancelledAt: timestamp("cancelled_at"),
    createdAt: timestamp("created_at").default(sql`(unixepoch())`).notNull(),
  },
  (table) => [
    uniqueIndex("credit_installments_order_no_unique").on(table.orderNo),
    index("credit_installments_open_idx").on(table.cancelledAt, table.monthsGranted),
  ]
);

export const videos = sqliteTable(
  "videos",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    uuid: text("uuid").notNull().unique(),
    userId: text("user_id").notNull(),
    prompt: text("prompt").notNull(),
    model: text("model").notNull(),
    /** What the row holds: a video, an image set or an audio clip. */
    mediaType: text("media_type", { enum: ["video", "image", "audio"] })
      .default("video")
      .notNull(),
    parameters: text("parameters", { mode: "json" })
      .$type<Record<string, unknown> | null>(),
    idempotencyKey: text("idempotency_key"),
    status: text("status", { enum: videoStatuses })
      .default("PENDING")
      .notNull(),
    provider: text("provider"),
    externalTaskId: text("external_task_id"),
    errorMessage: text("error_message"),
    startImageUrl: text("start_image_url"),
    originalVideoUrl: text("original_video_url"),
    videoUrl: text("video_url"),
    thumbnailUrl: text("thumbnail_url"),
    duration: integer("duration"),
    resolution: text("resolution"),
    aspectRatio: text("aspect_ratio"),
    fileSize: integer("file_size"),
    creditsUsed: integer("credits_used").default(0).notNull(),
    createdAt: timestamp("created_at").default(sql`(unixepoch())`).notNull(),
    updatedAt: timestamp("updated_at").default(sql`(unixepoch())`).notNull(),
    completedAt: timestamp("completed_at"),
    generationTime: integer("generation_time"),
    isDeleted: boolean("is_deleted").default(false).notNull(),
    deletionToken: text("deletion_token"),
    visibility: text("visibility").default("private").notNull(),
    publishedAt: timestamp("published_at"),
    galleryTitle: text("gallery_title"),
    galleryDescription: text("gallery_description"),
    publicPrompt: text("public_prompt"),
    promptProtected: boolean("prompt_protected").default(false).notNull(),
    assetsReusable: boolean("assets_reusable").default(false).notNull(),
    /** Set by an admin: a public creation whose /v/<uuid> page may be indexed and listed in the sitemap. */
    featuredAt: timestamp("featured_at"),
  },
  (table) => [
    index("videos_user_id_idx").on(table.userId),
    index("videos_status_idx").on(table.status),
    index("videos_created_at_idx").on(table.createdAt),
    index("videos_visibility_published_idx").on(
      table.visibility,
      table.publishedAt
    ),
    uniqueIndex("videos_user_id_idempotency_key_unique").on(
      table.userId,
      table.idempotencyKey
    ),
  ]
);

/** Images uploaded to the reusable reference picker. The object remains private in R2. */
export const mediaAssets = sqliteTable("media_assets", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  key: text("storage_key").notNull().unique(),
  name: text("name").notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(),
  createdAt: timestamp("created_at").default(sql`(unixepoch())`).notNull(),
}, (table) => [index("media_assets_user_created_idx").on(table.userId, table.createdAt)]);

/** User-owned node canvases. Media stays in R2; this stores only graph metadata. */
export const creativeWorkflows = sqliteTable("creative_workflows", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  graph: text("graph", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp("created_at").default(sql`(unixepoch())`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`(unixepoch())`).notNull(),
}, (table) => [index("creative_workflows_user_updated_idx").on(table.userId, table.updatedAt)]);

/** One score per account and published video; never exposed in public API rows. */
export const videoRatings = sqliteTable(
  "video_ratings",
  {
    videoUuid: text("video_uuid").notNull(),
    userId: text("user_id").notNull(),
    score: integer("score").notNull(),
    createdAt: timestamp("created_at").default(sql`(unixepoch())`).notNull(),
    updatedAt: timestamp("updated_at").default(sql`(unixepoch())`).notNull(),
  },
  (table) => [
    uniqueIndex("video_ratings_video_user_unique").on(table.videoUuid, table.userId),
    index("video_ratings_video_uuid_idx").on(table.videoUuid),
  ]
);

/** SEO blog posts published via the authenticated /api/v1/blog/posts endpoint. */
export const blogPosts = sqliteTable(
  "blog_posts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    slug: text("slug").notNull(),
    locale: text("locale").notNull().default("en"),
    title: text("title").notNull(),
    seoTitle: text("seo_title"),
    description: text("description").notNull(),
    bodyMarkdown: text("body_markdown").notNull(),
    tags: text("tags", { mode: "json" }).$type<string[]>().default([]).notNull(),
    primaryKeyword: text("primary_keyword"),
    status: text("status", { enum: ["draft", "published"] })
      .default("draft")
      .notNull(),
    publishedAt: timestamp("published_at"),
    updatedAt: timestamp("updated_at").default(sql`(unixepoch())`).notNull(),
    createdAt: timestamp("created_at").default(sql`(unixepoch())`).notNull(),
  },
  (table) => [
    uniqueIndex("blog_posts_slug_unique").on(table.slug),
    index("blog_posts_status_published_idx").on(table.status, table.publishedAt),
    index("blog_posts_locale_status_idx").on(table.locale, table.status),
  ]
);

export type Customer = typeof customers.$inferSelect;
export type BetterAuthUser = typeof users.$inferSelect;
export type CreditPackage = typeof creditPackages.$inferSelect;
export type CreditHold = typeof creditHolds.$inferSelect;
export type CreditTransaction = typeof creditTransactions.$inferSelect;
export type StripeWebhookEvent = typeof stripeWebhookEvents.$inferSelect;
export type Video = typeof videos.$inferSelect;
export type BlogPost = typeof blogPosts.$inferSelect;

export const SubscriptionPlan = {
  FREE: "FREE",
  PRO: "PRO",
  BUSINESS: "BUSINESS",
} as const;
export type SubscriptionPlan =
  (typeof SubscriptionPlan)[keyof typeof SubscriptionPlan];

export const CreditTransType = {
  NEW_USER: "NEW_USER",
  ORDER_PAY: "ORDER_PAY",
  SUBSCRIPTION: "SUBSCRIPTION",
  VIDEO_CONSUME: "VIDEO_CONSUME",
  REFUND: "REFUND",
  EXPIRED: "EXPIRED",
  SYSTEM_ADJUST: "SYSTEM_ADJUST",
} as const;
export type CreditTransType =
  (typeof CreditTransType)[keyof typeof CreditTransType];

export const CreditPackageStatus = {
  ACTIVE: "ACTIVE",
  DEPLETED: "DEPLETED",
  EXPIRED: "EXPIRED",
} as const;
export type CreditPackageStatus =
  (typeof CreditPackageStatus)[keyof typeof CreditPackageStatus];

export const VideoStatus = {
  PENDING: "PENDING",
  GENERATING: "GENERATING",
  UPLOADING: "UPLOADING",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
} as const;
export type VideoStatus = (typeof VideoStatus)[keyof typeof VideoStatus];

