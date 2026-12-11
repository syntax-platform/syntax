CREATE TABLE "course_changes" (
	"canvas_id" text NOT NULL,
	"version" integer NOT NULL,
	"actor" jsonb NOT NULL,
	"ops" jsonb NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "courses" (
	"canvas_id" text PRIMARY KEY NOT NULL,
	"document" jsonb NOT NULL,
	"version" integer NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "course_changes_canvas_version" ON "course_changes" USING btree ("canvas_id","version");