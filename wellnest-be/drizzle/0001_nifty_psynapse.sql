CREATE TABLE "otp_challenges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"identifier" text NOT NULL,
	"channel" text NOT NULL,
	"purpose" text DEFAULT 'AUTH' NOT NULL,
	"code_hash" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"max_attempts" integer DEFAULT 5 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subject_id" uuid NOT NULL,
	"subject_kind" text NOT NULL,
	"facility_id" uuid,
	"token_family_id" uuid NOT NULL,
	"refresh_token_hash" text NOT NULL,
	"device_label" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"full_name" text NOT NULL,
	"email" text,
	"phone" text,
	"status" text DEFAULT 'ACTIVE' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_phone_unique" UNIQUE("phone")
);
--> statement-breakpoint
CREATE TABLE "personal_routine_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"dose_or_detail" text,
	"meal_timing" text DEFAULT 'ANYTIME' NOT NULL,
	"source_origin" text DEFAULT 'SELF_ENTERED' NOT NULL,
	"reminder_times" jsonb NOT NULL,
	"days_of_week" jsonb NOT NULL,
	"timezone" text DEFAULT 'Asia/Kolkata' NOT NULL,
	"hide_details_on_lock_screen" boolean DEFAULT true NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "personal_routine_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"item_id" uuid NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"scheduled_for" timestamp with time zone NOT NULL,
	"status" text NOT NULL,
	"acted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "caregiver_grants" ALTER COLUMN "patient_link_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "caregiver_grants" ALTER COLUMN "caregiver_user_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "consent_records" ALTER COLUMN "facility_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "staff_users" ADD COLUMN "email" text;--> statement-breakpoint
ALTER TABLE "staff_users" ADD COLUMN "password_hash" text;--> statement-breakpoint
ALTER TABLE "staff_users" ADD COLUMN "mfa_secret" text;--> statement-breakpoint
ALTER TABLE "caregiver_grants" ADD COLUMN "facility_id" uuid;--> statement-breakpoint
ALTER TABLE "caregiver_grants" ADD COLUMN "owner_user_id" uuid;--> statement-breakpoint
ALTER TABLE "caregiver_grants" ADD COLUMN "caregiver_name" text NOT NULL;--> statement-breakpoint
ALTER TABLE "caregiver_grants" ADD COLUMN "caregiver_contact" text NOT NULL;--> statement-breakpoint
ALTER TABLE "invitation_tokens" ADD COLUMN "verification_hash" text NOT NULL;--> statement-breakpoint
ALTER TABLE "invitation_tokens" ADD COLUMN "pathway" text DEFAULT 'Adult Care Transition' NOT NULL;--> statement-breakpoint
ALTER TABLE "patient_links" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "personal_routine_items" ADD CONSTRAINT "personal_routine_items_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_routine_logs" ADD CONSTRAINT "personal_routine_logs_item_id_personal_routine_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."personal_routine_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_routine_logs" ADD CONSTRAINT "personal_routine_logs_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "caregiver_grants" ADD CONSTRAINT "caregiver_grants_facility_id_facilities_id_fk" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "caregiver_grants" ADD CONSTRAINT "caregiver_grants_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_links" ADD CONSTRAINT "patient_links_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;