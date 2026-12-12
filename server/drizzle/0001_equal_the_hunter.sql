CREATE TABLE "problem_reports" (
	"id" text PRIMARY KEY NOT NULL,
	"received" bigint NOT NULL,
	"kind" text NOT NULL,
	"body" jsonb NOT NULL
);
--> statement-breakpoint
CREATE INDEX "problem_reports_received" ON "problem_reports" USING btree ("received");