CREATE TABLE `analytics_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`event_name` text NOT NULL,
	`anonymous_id` text,
	`user_id` text,
	`event_key` text,
	`properties` text DEFAULT '{}' NOT NULL,
	`occurred_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `analytics_events_event_key_unique` ON `analytics_events` (`event_key`);--> statement-breakpoint
CREATE INDEX `analytics_events_name_time_idx` ON `analytics_events` (`event_name`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `analytics_events_user_time_idx` ON `analytics_events` (`user_id`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `analytics_events_anonymous_time_idx` ON `analytics_events` (`anonymous_id`,`occurred_at`);