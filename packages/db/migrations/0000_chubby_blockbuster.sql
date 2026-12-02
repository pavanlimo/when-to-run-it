CREATE TABLE `appliances` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`power_kw` real NOT NULL,
	`duration_mins` integer NOT NULL,
	`earliest_time` text NOT NULL,
	`latest_time` text NOT NULL,
	`must_finish_by` text,
	`same_circuit` integer DEFAULT false NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	CONSTRAINT "appliances_positive_power" CHECK("appliances"."power_kw" > 0),
	CONSTRAINT "appliances_duration_half_hour" CHECK("appliances"."duration_mins" > 0 AND "appliances"."duration_mins" % 30 = 0),
	CONSTRAINT "appliances_ordered_window" CHECK("appliances"."earliest_time" < "appliances"."latest_time")
);
--> statement-breakpoint
CREATE TABLE `plan_slots` (
	`plan_id` text NOT NULL,
	`appliance_id` text NOT NULL,
	`start_interval` integer NOT NULL,
	`end_interval` integer NOT NULL,
	`cost_cents` integer NOT NULL,
	`saving_cents` integer NOT NULL,
	`reason` text NOT NULL,
	PRIMARY KEY(`plan_id`, `appliance_id`),
	FOREIGN KEY (`plan_id`) REFERENCES `plans`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`appliance_id`) REFERENCES `appliances`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "plan_slots_interval_range" CHECK("plan_slots"."start_interval" >= 0
    AND "plan_slots"."start_interval" < "plan_slots"."end_interval" AND "plan_slots"."end_interval" <= 50)
);
--> statement-breakpoint
CREATE TABLE `plans` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`generated_at` text NOT NULL,
	`stale` integer NOT NULL,
	`engine_version` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `price_points` (
	`date` text NOT NULL,
	`interval_index` integer NOT NULL,
	`price_cents_per_kwh` integer NOT NULL,
	`source` text NOT NULL,
	`fetched_at` text NOT NULL,
	PRIMARY KEY(`date`, `interval_index`),
	CONSTRAINT "price_points_interval_range" CHECK("price_points"."interval_index" BETWEEN 0 AND 49)
);
--> statement-breakpoint
CREATE TABLE `runs` (
	`id` text PRIMARY KEY NOT NULL,
	`appliance_id` text NOT NULL,
	`planned_start` text NOT NULL,
	`actual_start` text,
	`actual_end` text,
	`status` text NOT NULL,
	`actual_cost_cents` integer,
	FOREIGN KEY (`appliance_id`) REFERENCES `appliances`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "runs_status_and_actuals" CHECK(
    ("runs"."status" = 'done' AND "runs"."actual_start" IS NOT NULL
      AND "runs"."actual_end" IS NOT NULL AND "runs"."actual_cost_cents" IS NOT NULL)
    OR ("runs"."status" = 'missed' AND "runs"."actual_start" IS NULL
      AND "runs"."actual_end" IS NULL AND "runs"."actual_cost_cents" IS NULL))
);
--> statement-breakpoint
CREATE TABLE `weather_points` (
	`date` text NOT NULL,
	`interval_index` integer NOT NULL,
	`temp_c` real NOT NULL,
	`irradiance_w_m2` real NOT NULL,
	`source` text NOT NULL,
	`fetched_at` text NOT NULL,
	PRIMARY KEY(`date`, `interval_index`),
	CONSTRAINT "weather_points_interval_range" CHECK("weather_points"."interval_index" BETWEEN 0 AND 49)
);
