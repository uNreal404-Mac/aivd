CREATE TABLE `model_launch_signups` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`email` text NOT NULL,
	`model_slug` text NOT NULL,
	`locale` text,
	`user_id` text,
	`anonymous_id` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`notified_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `model_launch_signups_email_model_unique` ON `model_launch_signups` (`email`,`model_slug`);--> statement-breakpoint
CREATE INDEX `model_launch_signups_model_idx` ON `model_launch_signups` (`model_slug`,`created_at`);