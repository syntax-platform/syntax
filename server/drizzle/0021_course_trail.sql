-- How an AI made a course (trail.ts): what it was asked, its plan, every try at a lesson and every refusal.
CREATE TABLE "course_trail" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"course_id" text,
	"owner_id" text NOT NULL,
	"connection_id" text,
	"ai" text,
	"guidance" text,
	"entry" jsonb NOT NULL,
	"size" integer NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "course_trail" ADD CONSTRAINT "course_trail_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "course_trail_course" ON "course_trail" USING btree ("course_id","id");
--> statement-breakpoint
CREATE INDEX "course_trail_connection" ON "course_trail" USING btree ("connection_id");
--> statement-breakpoint
CREATE INDEX "course_trail_owner" ON "course_trail" USING btree ("owner_id");
