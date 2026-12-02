CREATE TABLE `provider_attempts` (
	`date` text NOT NULL,
	`kind` text NOT NULL,
	`complete` integer NOT NULL,
	`stale` integer NOT NULL,
	PRIMARY KEY(`date`, `kind`)
);
--> statement-breakpoint
ALTER TABLE `appliances` ADD `deleted_at` text;--> statement-breakpoint
CREATE TABLE `new_plan_slots` (
  `plan_id` text NOT NULL REFERENCES `plans`(`id`),
  `appliance_id` text NOT NULL REFERENCES `appliances`(`id`),
  `start_interval` integer NOT NULL,
  `start_instant` text NOT NULL,
  `end_interval` integer NOT NULL,
  `cost_cents` integer NOT NULL,
  `saving_cents` integer NOT NULL,
  `reason` text NOT NULL,
  PRIMARY KEY (`plan_id`, `appliance_id`),
  CONSTRAINT `plan_slots_interval_range` CHECK (`start_interval` >= 0 AND `start_interval` < `end_interval` AND `end_interval` <= 50)
);
--> statement-breakpoint
INSERT INTO `new_plan_slots`
SELECT s.plan_id, s.appliance_id, s.start_interval, b.start_instant, s.end_interval, s.cost_cents, s.saving_cents, s.reason
FROM `plan_slots` s LEFT JOIN `slot_start_backfill` b USING (plan_id, appliance_id);
--> statement-breakpoint
DROP TABLE `plan_slots`;
--> statement-breakpoint
ALTER TABLE `new_plan_slots` RENAME TO `plan_slots`;
--> statement-breakpoint
DROP TABLE `slot_start_backfill`;--> statement-breakpoint
CREATE INDEX `plan_slots_appliance_start` ON `plan_slots` (`appliance_id`,`start_instant`);--> statement-breakpoint
CREATE UNIQUE INDEX `runs_appliance_planned_start` ON `runs` (`appliance_id`,`planned_start`);