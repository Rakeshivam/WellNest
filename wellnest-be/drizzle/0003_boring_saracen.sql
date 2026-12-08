ALTER TABLE "care_episodes" ADD COLUMN "assigned_staff_id" uuid;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "priority" text DEFAULT 'NORMAL' NOT NULL;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "assigned_team_id" uuid;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "assigned_staff_id" uuid;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "internal_notes" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "care_episodes" ADD CONSTRAINT "care_episodes_assigned_staff_id_staff_users_id_fk" FOREIGN KEY ("assigned_staff_id") REFERENCES "public"."staff_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_assigned_team_id_care_teams_id_fk" FOREIGN KEY ("assigned_team_id") REFERENCES "public"."care_teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_assigned_staff_id_staff_users_id_fk" FOREIGN KEY ("assigned_staff_id") REFERENCES "public"."staff_users"("id") ON DELETE no action ON UPDATE no action;