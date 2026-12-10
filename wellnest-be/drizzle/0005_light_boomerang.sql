CREATE TABLE "integration_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"facility_id" uuid NOT NULL,
	"source_system" text NOT NULL,
	"delivery_id" text NOT NULL,
	"event_type" text NOT NULL,
	"external_patient_ref" text,
	"encounter_ref" text,
	"episode_id" uuid,
	"plan_version_id" uuid,
	"status" text DEFAULT 'PROCESSED' NOT NULL,
	"payload_digest" text NOT NULL,
	"summary" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "integration_events" ADD CONSTRAINT "integration_events_facility_id_facilities_id_fk" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "integration_events_facility_delivery_uq" ON "integration_events" USING btree ("facility_id","source_system","delivery_id");