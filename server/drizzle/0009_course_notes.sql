CREATE TABLE "course_notes" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL,
	"kind" text NOT NULL,
	"actor_kind" text NOT NULL,
	"actor_id" text NOT NULL,
	"connection_id" text,
	"run_id" text,
	"version" integer NOT NULL,
	"text" text,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "course_notes" ADD CONSTRAINT "course_notes_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "course_notes_course" ON "course_notes" USING btree ("course_id","created_at");--> statement-breakpoint
CREATE INDEX "course_notes_run" ON "course_notes" USING btree ("run_id");