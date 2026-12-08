ALTER TABLE `client_profiles` ADD `allergy_flags_json` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `client_profiles` ADD `jain_diet` integer DEFAULT 0 NOT NULL;