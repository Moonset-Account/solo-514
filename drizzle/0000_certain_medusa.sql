CREATE TABLE `audit_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`action` text NOT NULL,
	`resource_type` text NOT NULL,
	`resource_id` text,
	`user_id` text,
	`ip_address` text,
	`old_value` text,
	`new_value` text,
	`created_at` integer DEFAULT CURRENT_TIMESTAMP,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `delivery_receipts` (
	`id` text PRIMARY KEY NOT NULL,
	`notification_id` text NOT NULL,
	`status` text NOT NULL,
	`provider_response` text,
	`received_at` integer DEFAULT CURRENT_TIMESTAMP,
	`metadata` text,
	FOREIGN KEY (`notification_id`) REFERENCES `notification_logs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `elders` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`gender` text NOT NULL,
	`birth_date` integer,
	`id_card` text,
	`room_number` text,
	`bed_number` text,
	`health_status` text,
	`emergency_contact` text,
	`emergency_phone` text,
	`status` text DEFAULT 'active',
	`notes` text,
	`created_at` integer DEFAULT CURRENT_TIMESTAMP,
	`updated_at` integer DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE `family_members` (
	`id` text PRIMARY KEY NOT NULL,
	`elder_id` text NOT NULL,
	`name` text NOT NULL,
	`relation` text NOT NULL,
	`phone` text NOT NULL,
	`email` text,
	`is_primary_contact` integer DEFAULT false,
	`notification_preference` text DEFAULT 'sms',
	`created_at` integer DEFAULT CURRENT_TIMESTAMP,
	`updated_at` integer DEFAULT CURRENT_TIMESTAMP,
	FOREIGN KEY (`elder_id`) REFERENCES `elders`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `follow_up_plans` (
	`id` text PRIMARY KEY NOT NULL,
	`elder_id` text NOT NULL,
	`template_id` text,
	`plan_type` text NOT NULL,
	`frequency` text NOT NULL,
	`start_date` integer NOT NULL,
	`end_date` integer,
	`next_run_time` integer NOT NULL,
	`status` text DEFAULT 'active',
	`created_by` text,
	`created_at` integer DEFAULT CURRENT_TIMESTAMP,
	`updated_at` integer DEFAULT CURRENT_TIMESTAMP,
	FOREIGN KEY (`elder_id`) REFERENCES `elders`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`template_id`) REFERENCES `notification_templates`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `frequency_policies` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`channel` text NOT NULL,
	`max_per_hour` integer,
	`max_per_day` integer DEFAULT 10,
	`max_per_week` integer,
	`is_active` integer DEFAULT true,
	`created_by` text,
	`created_at` integer DEFAULT CURRENT_TIMESTAMP,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `notification_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`idempotency_key` text,
	`template_id` text,
	`appointment_id` text,
	`elder_id` text,
	`family_member_id` text,
	`channel` text NOT NULL,
	`recipient` text NOT NULL,
	`subject` text,
	`content` text NOT NULL,
	`rendered_content` text,
	`status` text DEFAULT 'pending',
	`scheduled_at` integer,
	`sent_at` integer,
	`retry_count` integer DEFAULT 0,
	`max_retries` integer DEFAULT 3,
	`error_message` text,
	`created_by` text,
	`created_at` integer DEFAULT CURRENT_TIMESTAMP,
	`updated_at` integer DEFAULT CURRENT_TIMESTAMP,
	FOREIGN KEY (`template_id`) REFERENCES `notification_templates`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`appointment_id`) REFERENCES `visit_appointments`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`elder_id`) REFERENCES `elders`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`family_member_id`) REFERENCES `family_members`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `notification_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`channel` text NOT NULL,
	`version` integer DEFAULT 1,
	`subject` text,
	`content` text NOT NULL,
	`variables` text,
	`is_active` integer DEFAULT true,
	`created_by` text,
	`created_at` integer DEFAULT CURRENT_TIMESTAMP,
	`updated_at` integer DEFAULT CURRENT_TIMESTAMP,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `retry_queue` (
	`id` text PRIMARY KEY NOT NULL,
	`notification_id` text NOT NULL,
	`scheduled_at` integer NOT NULL,
	`retry_number` integer DEFAULT 1,
	`status` text DEFAULT 'pending',
	`processed_at` integer,
	`created_at` integer DEFAULT CURRENT_TIMESTAMP,
	FOREIGN KEY (`notification_id`) REFERENCES `notification_logs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `silence_rules` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`family_member_id` text,
	`elder_id` text,
	`start_time` text NOT NULL,
	`end_time` text NOT NULL,
	`days_of_week` text,
	`is_active` integer DEFAULT true,
	`created_by` text,
	`created_at` integer DEFAULT CURRENT_TIMESTAMP,
	FOREIGN KEY (`family_member_id`) REFERENCES `family_members`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`elder_id`) REFERENCES `elders`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `time_windows` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`day_of_week` integer NOT NULL,
	`start_time` text NOT NULL,
	`end_time` text NOT NULL,
	`max_visitors` integer DEFAULT 10,
	`is_active` integer DEFAULT true,
	`created_at` integer DEFAULT CURRENT_TIMESTAMP,
	`updated_at` integer DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`password` text NOT NULL,
	`role` text NOT NULL,
	`name` text NOT NULL,
	`phone` text,
	`email` text,
	`created_at` integer DEFAULT CURRENT_TIMESTAMP,
	`updated_at` integer DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE `visit_appointments` (
	`id` text PRIMARY KEY NOT NULL,
	`elder_id` text NOT NULL,
	`family_member_id` text NOT NULL,
	`planned_date` integer NOT NULL,
	`start_time` text NOT NULL,
	`end_time` text NOT NULL,
	`visitor_count` integer DEFAULT 1,
	`visit_type` text DEFAULT 'in_person',
	`status` text DEFAULT 'pending',
	`check_in_time` integer,
	`check_out_time` integer,
	`notes` text,
	`created_by` text,
	`created_at` integer DEFAULT CURRENT_TIMESTAMP,
	`updated_at` integer DEFAULT CURRENT_TIMESTAMP,
	FOREIGN KEY (`elder_id`) REFERENCES `elders`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`family_member_id`) REFERENCES `family_members`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `audit_user_idx` ON `audit_logs` (`user_id`);--> statement-breakpoint
CREATE INDEX `audit_action_idx` ON `audit_logs` (`action`);--> statement-breakpoint
CREATE UNIQUE INDEX `elders_id_card_unique` ON `elders` (`id_card`);--> statement-breakpoint
CREATE UNIQUE INDEX `notification_logs_idempotency_key_unique` ON `notification_logs` (`idempotency_key`);--> statement-breakpoint
CREATE INDEX `idempotency_idx` ON `notification_logs` (`idempotency_key`);--> statement-breakpoint
CREATE INDEX `notification_status_idx` ON `notification_logs` (`status`);--> statement-breakpoint
CREATE INDEX `template_type_idx` ON `notification_templates` (`type`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_unique` ON `users` (`username`);--> statement-breakpoint
CREATE INDEX `appointment_elder_idx` ON `visit_appointments` (`elder_id`);--> statement-breakpoint
CREATE INDEX `appointment_date_idx` ON `visit_appointments` (`planned_date`);