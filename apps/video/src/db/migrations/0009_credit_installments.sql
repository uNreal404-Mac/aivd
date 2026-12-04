CREATE TABLE `credit_installments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`order_no` text NOT NULL,
	`user_id` text NOT NULL,
	`product_id` text NOT NULL,
	`credits_per_month` integer NOT NULL,
	`months_total` integer NOT NULL,
	`months_granted` integer NOT NULL,
	`started_at` integer NOT NULL,
	`cancelled_at` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `credit_installments_order_no_unique` ON `credit_installments` (`order_no`);--> statement-breakpoint
CREATE INDEX `credit_installments_open_idx` ON `credit_installments` (`cancelled_at`,`months_granted`);