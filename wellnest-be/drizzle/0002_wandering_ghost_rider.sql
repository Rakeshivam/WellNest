CREATE TABLE "hospital_pilot_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"hospital_name" text NOT NULL,
	"pathway" text NOT NULL,
	"safety_lead_name" text NOT NULL,
	"safety_lead_work_email" text NOT NULL,
	"status" text DEFAULT 'NEW' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "response_text" text;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "responded_by" uuid;--> statement-breakpoint
ALTER TABLE "document_assets" ADD COLUMN "title" text DEFAULT 'Discharge Summary Document' NOT NULL;--> statement-breakpoint
ALTER TABLE "document_assets" ADD COLUMN "mime_type" text DEFAULT 'application/pdf' NOT NULL;--> statement-breakpoint
ALTER TABLE "document_assets" ADD COLUMN "content_text" text;