CREATE TABLE `body_checkins` (
	`id` text PRIMARY KEY NOT NULL,
	`client_id` text NOT NULL,
	`log_date` text NOT NULL,
	`weight_kg` real NOT NULL,
	`waist_cm` real,
	`energy_score` integer,
	`sleep_hours` real,
	`notes` text,
	FOREIGN KEY (`client_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "body_checkins_energy_score_check" CHECK("body_checkins"."energy_score" IS NULL OR ("body_checkins"."energy_score" BETWEEN 1 AND 5))
);
--> statement-breakpoint
CREATE INDEX `idx_body_checkins_client_date` ON `body_checkins` (`client_id`,"log_date" DESC);--> statement-breakpoint
CREATE TABLE `client_profiles` (
	`user_id` text PRIMARY KEY NOT NULL,
	`gender` text NOT NULL,
	`age` integer NOT NULL,
	`height_cm` real NOT NULL,
	`weight_kg` real NOT NULL,
	`goal` text NOT NULL,
	`experience_level` text NOT NULL,
	`days_per_week` integer NOT NULL,
	`session_minutes` integer NOT NULL,
	`equipment` text NOT NULL,
	`tracking_mode` text DEFAULT 'simple' NOT NULL,
	`priority_muscles_json` text DEFAULT '[]' NOT NULL,
	`health_conditions_json` text DEFAULT '[]' NOT NULL,
	`injury_flags_json` text DEFAULT '[]' NOT NULL,
	`medical_disclaimer_accepted` integer DEFAULT 0 NOT NULL,
	`medical_safety_mode` text DEFAULT 'standard' NOT NULL,
	`diet_type` text NOT NULL,
	`kitchen_setup` text NOT NULL,
	`meals_per_day` integer DEFAULT 4 NOT NULL,
	`budget_tier` text DEFAULT 'moderate' NOT NULL,
	`bmr_kcal` integer NOT NULL,
	`tdee_kcal` integer NOT NULL,
	`target_calories` integer NOT NULL,
	`target_protein_g` integer NOT NULL,
	`target_carbs_g` integer NOT NULL,
	`target_fats_g` integer NOT NULL,
	`target_fiber_g` integer DEFAULT 28 NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "client_profiles_gender_check" CHECK("client_profiles"."gender" IN ('male', 'female', 'other')),
	CONSTRAINT "client_profiles_age_check" CHECK("client_profiles"."age" BETWEEN 14 AND 85),
	CONSTRAINT "client_profiles_goal_check" CHECK("client_profiles"."goal" IN ('fat_loss', 'hypertrophy', 'recomp', 'powerlifting_sbd', 'general_strength')),
	CONSTRAINT "client_profiles_experience_check" CHECK("client_profiles"."experience_level" IN ('beginner', 'intermediate', 'advanced')),
	CONSTRAINT "client_profiles_days_per_week_check" CHECK("client_profiles"."days_per_week" BETWEEN 3 AND 6),
	CONSTRAINT "client_profiles_session_minutes_check" CHECK("client_profiles"."session_minutes" IN (40, 60, 80)),
	CONSTRAINT "client_profiles_equipment_check" CHECK("client_profiles"."equipment" IN ('full_commercial_gym', 'basic_free_weights', 'home_dumbbells')),
	CONSTRAINT "client_profiles_tracking_mode_check" CHECK("client_profiles"."tracking_mode" IN ('simple', 'pro_fractional')),
	CONSTRAINT "client_profiles_safety_mode_check" CHECK("client_profiles"."medical_safety_mode" IN ('standard', 'modified_recovery', 'restricted_general')),
	CONSTRAINT "client_profiles_diet_type_check" CHECK("client_profiles"."diet_type" IN ('veg', 'eggetarian', 'non_veg')),
	CONSTRAINT "client_profiles_kitchen_setup_check" CHECK("client_profiles"."kitchen_setup" IN ('home_food', 'bachelor_no_fridge', 'hostel_mess')),
	CONSTRAINT "client_profiles_meals_per_day_check" CHECK("client_profiles"."meals_per_day" IN (3, 4)),
	CONSTRAINT "client_profiles_budget_tier_check" CHECK("client_profiles"."budget_tier" IN ('budget', 'moderate', 'flexible'))
);
--> statement-breakpoint
CREATE TABLE `coach_clients` (
	`id` text PRIMARY KEY NOT NULL,
	`coach_id` text NOT NULL,
	`client_id` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`requested_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`coach_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`client_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "coach_clients_status_check" CHECK("coach_clients"."status" IN ('pending', 'active', 'rejected', 'removed'))
);
--> statement-breakpoint
CREATE INDEX `idx_coach_clients_coach` ON `coach_clients` (`coach_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_coach_clients_client` ON `coach_clients` (`client_id`,`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `coach_clients_coach_client_unique` ON `coach_clients` (`coach_id`,`client_id`);--> statement-breakpoint
CREATE TABLE `diet_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`client_id` text NOT NULL,
	`log_date` text NOT NULL,
	`meal_slot` text NOT NULL,
	`status` text NOT NULL,
	`selected_label` text NOT NULL,
	`calories_kcal` integer NOT NULL,
	`protein_g` integer NOT NULL,
	`carbs_g` integer DEFAULT 0 NOT NULL,
	`fats_g` integer DEFAULT 0 NOT NULL,
	`nudge_message` text,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`client_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "diet_logs_status_check" CHECK("diet_logs"."status" IN ('eaten', 'swapped', 'skipped', 'extra'))
);
--> statement-breakpoint
CREATE INDEX `idx_diet_logs_client_date` ON `diet_logs` (`client_id`,"log_date" DESC);--> statement-breakpoint
CREATE TABLE `diet_plans` (
	`id` text PRIMARY KEY NOT NULL,
	`client_id` text NOT NULL,
	`created_by` text NOT NULL,
	`is_active` integer DEFAULT 1 NOT NULL,
	`approval_status` text DEFAULT 'auto_active' NOT NULL,
	`meals_json` text NOT NULL,
	`low_gi_mode` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`client_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "diet_plans_approval_status_check" CHECK("diet_plans"."approval_status" IN ('auto_active', 'draft_pending_coach', 'coach_approved'))
);
--> statement-breakpoint
CREATE INDEX `idx_diet_plans_active` ON `diet_plans` (`client_id`,`is_active`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`phone_whatsapp` text,
	`role` text NOT NULL,
	`coach_code` text,
	`tier` text DEFAULT 'free' NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	CONSTRAINT "users_role_check" CHECK("users"."role" IN ('client', 'coach')),
	CONSTRAINT "users_tier_check" CHECK("users"."tier" IN ('free', 'pro_solo', 'coach_free', 'coach_pro', 'coach_studio'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_coach_code_unique` ON `users` (`coach_code`);--> statement-breakpoint
CREATE INDEX `idx_users_coach_code` ON `users` (`coach_code`);--> statement-breakpoint
CREATE TABLE `workout_plans` (
	`id` text PRIMARY KEY NOT NULL,
	`client_id` text NOT NULL,
	`created_by` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`is_active` integer DEFAULT 1 NOT NULL,
	`approval_status` text DEFAULT 'auto_active' NOT NULL,
	`split_name` text NOT NULL,
	`current_week` integer DEFAULT 1 NOT NULL,
	`is_deload_week` integer DEFAULT 0 NOT NULL,
	`plan_json` text NOT NULL,
	`coaching_notes` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`client_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "workout_plans_approval_status_check" CHECK("workout_plans"."approval_status" IN ('auto_active', 'draft_pending_coach', 'coach_approved'))
);
--> statement-breakpoint
CREATE INDEX `idx_workout_plans_active` ON `workout_plans` (`client_id`,`is_active`);--> statement-breakpoint
CREATE TABLE `workout_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`client_id` text NOT NULL,
	`plan_id` text,
	`log_date` text NOT NULL,
	`day_index` integer NOT NULL,
	`is_low_energy_mode` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'in_progress' NOT NULL,
	`duration_minutes` integer,
	`session_notes` text,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`client_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`plan_id`) REFERENCES `workout_plans`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "workout_sessions_status_check" CHECK("workout_sessions"."status" IN ('in_progress', 'completed', 'skipped'))
);
--> statement-breakpoint
CREATE INDEX `idx_workout_sessions_client_date` ON `workout_sessions` (`client_id`,"log_date" DESC);--> statement-breakpoint
CREATE TABLE `workout_set_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`client_id` text NOT NULL,
	`exercise_id` text NOT NULL,
	`method_used` text DEFAULT 'straight' NOT NULL,
	`set_number` integer NOT NULL,
	`weight_kg` real,
	`reps` integer,
	`rpe` real,
	`estimated_1rm` real,
	`is_completed` integer DEFAULT 1 NOT NULL,
	`logged_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `workout_sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`client_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "workout_set_logs_rpe_check" CHECK("workout_set_logs"."rpe" IS NULL OR ("workout_set_logs"."rpe" >= 5.0 AND "workout_set_logs"."rpe" <= 10.0))
);
--> statement-breakpoint
CREATE INDEX `idx_set_logs_client_exercise` ON `workout_set_logs` (`client_id`,`exercise_id`,"logged_at" DESC);