ALTER TABLE `user` ADD `referral_code` text;--> statement-breakpoint
ALTER TABLE `user` ADD `referred_by_user_id` text;--> statement-breakpoint
ALTER TABLE `user` ADD `referral_signup_ip` text;--> statement-breakpoint
ALTER TABLE `user` ADD `referral_signup_anonymous_id` text;--> statement-breakpoint
CREATE UNIQUE INDEX `user_referral_code_unique` ON `user` (`referral_code`);--> statement-breakpoint
CREATE INDEX `user_referred_by_user_id_idx` ON `user` (`referred_by_user_id`);--> statement-breakpoint
CREATE TABLE `referral_rewards` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`invitee_user_id` text NOT NULL,
	`inviter_user_id` text NOT NULL,
	`order_no` text NOT NULL,
	`credits_each` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `referral_rewards_invitee_unique` ON `referral_rewards` (`invitee_user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `referral_rewards_order_unique` ON `referral_rewards` (`order_no`);--> statement-breakpoint
CREATE INDEX `referral_rewards_inviter_idx` ON `referral_rewards` (`inviter_user_id`);
