-- The sound of each sentence a lesson says (voice.ts). One is made again when it is gone, so nothing is lost with it.
CREATE TABLE "sounds" (
	"id" text PRIMARY KEY NOT NULL,
	"audio" "bytea" NOT NULL,
	"words" jsonb NOT NULL,
	"mouth" text NOT NULL,
	"asked_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "sounds_asked_at" ON "sounds" USING btree ("asked_at");
