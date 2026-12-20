CREATE TABLE `traffic_dedup` (
	`tag` text PRIMARY KEY NOT NULL,
	`expires_kst` text
);
--> statement-breakpoint
CREATE INDEX `traffic_expiry` ON `traffic_dedup` (`expires_kst`);--> statement-breakpoint
CREATE TABLE `traffic_summary` (
	`period` text PRIMARY KEY NOT NULL,
	`pageviews` integer NOT NULL,
	`unique_ips` integer NOT NULL,
	`ip_unavailable_views` integer NOT NULL,
	`first_day_kst` text NOT NULL,
	`last_day_kst` text NOT NULL
);
