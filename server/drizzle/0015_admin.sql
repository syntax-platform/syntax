-- Running Syntax: bans, admins, take-downs, reviews and a record of who did what, and a database that checks itself.
-- Everything is added, so the server before this one keeps working while the new one starts. The way back is
-- drizzle/down/0015_admin.sql.

ALTER TABLE "users" ADD COLUMN "banned_until" timestamp with time zone, ADD COLUMN "ban_reason" text, ADD COLUMN "last_seen_at" timestamp with time zone;
--> statement-breakpoint
-- Accounts from before 0013 had no public id. The same rule as publicMakerId (users.ts).
UPDATE "users" SET "public_id" = left(translate(encode(sha256(convert_to("id", 'UTF8')), 'base64'), '+/', '-_'), 16) WHERE "public_id" IS NULL;
--> statement-breakpoint
CREATE TABLE "user_days" (
	"user_id" text NOT NULL REFERENCES "users"("id") ON DELETE cascade,
	"day" date NOT NULL,
	CONSTRAINT "user_days_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
-- The days known from what people did, so the numbers do not start from nothing.
INSERT INTO "user_days" ("user_id", "day")
SELECT "user_id", ("finished_at" AT TIME ZONE 'UTC')::date FROM "lesson_activity"
UNION SELECT "user_id", ("started_at" AT TIME ZONE 'UTC')::date FROM "runs"
UNION SELECT "actor_id", ("created_at" AT TIME ZONE 'UTC')::date FROM "course_changes" WHERE "actor_id" IS NOT NULL;
--> statement-breakpoint
UPDATE "users" SET "last_seen_at" = seen."day" FROM (SELECT "user_id", max("day") AS "day" FROM "user_days" GROUP BY "user_id") seen WHERE seen."user_id" = "users"."id";
--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "taken_down_at" timestamp with time zone, ADD COLUMN "taken_down_reason" text, ADD COLUMN "name" text GENERATED ALWAYS AS ("document" ->> 'name') STORED;
--> statement-breakpoint
ALTER TABLE "releases" ADD COLUMN "reviewed_at" timestamp with time zone,
	ADD COLUMN "name" text GENERATED ALWAYS AS ("document" ->> 'name') STORED,
	ADD COLUMN "description" text GENERATED ALWAYS AS ("document" ->> 'description') STORED,
	ADD COLUMN "subject" text GENERATED ALWAYS AS (nullif(btrim("document" ->> 'subject'), '')) STORED,
	ADD COLUMN "colour" text GENERATED ALWAYS AS ("document" ->> 'colour') STORED,
	ADD COLUMN "picture" text GENERATED ALWAYS AS ("document" ->> 'picture') STORED,
	ADD COLUMN "lessons" integer GENERATED ALWAYS AS (jsonb_array_length(jsonb_path_query_array("document", '$.lessons[*]'))) STORED,
	ADD COLUMN "pages" integer GENERATED ALWAYS AS (jsonb_array_length(jsonb_path_query_array("document", '$.lessons[*].pages[*]'))) STORED;
--> statement-breakpoint
ALTER TABLE "problem_reports" ADD COLUMN "done_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "ai_connections" ADD COLUMN "scope" text DEFAULT 'courses' NOT NULL, ADD COLUMN "channel" text DEFAULT 'stable' NOT NULL;
--> statement-breakpoint
CREATE TABLE "admin_actions" (
	"id" text PRIMARY KEY NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"admin_id" text NOT NULL,
	"connection_id" text,
	"ai_name" text,
	"action" text NOT NULL,
	"target_kind" text NOT NULL,
	"target_id" text NOT NULL,
	"target_name" text,
	"reason" text,
	"back" jsonb,
	"undoes" text REFERENCES "admin_actions"("id")
);
--> statement-breakpoint
CREATE FUNCTION "admin_actions_are_kept"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	RAISE EXCEPTION 'The record of admin actions is only ever added to.';
END $$;
--> statement-breakpoint
CREATE TRIGGER "admin_actions_kept" BEFORE UPDATE OR DELETE OR TRUNCATE ON "admin_actions" FOR EACH STATEMENT EXECUTE FUNCTION "admin_actions_are_kept"();
--> statement-breakpoint
CREATE TABLE "admin_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"asked_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"admin_id" text NOT NULL REFERENCES "users"("id") ON DELETE cascade,
	"connection_id" text NOT NULL,
	"ai_name" text NOT NULL,
	"action" text NOT NULL,
	"input" jsonb NOT NULL,
	"target_name" text,
	"decided_at" timestamp with time zone,
	"agreed" boolean
);
--> statement-breakpoint
-- NOT VALID: new rows are checked, and one odd old row never stops the server from starting.
ALTER TABLE "users" ADD CONSTRAINT "users_role_known" CHECK ("role" in ('learner', 'admin')) NOT VALID;
--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_link_access_known" CHECK ("link_access" in ('none', 'viewer', 'commenter', 'editor')) NOT VALID;
--> statement-breakpoint
ALTER TABLE "releases" ADD CONSTRAINT "releases_doc_id_courses_id_fk" FOREIGN KEY ("doc_id") REFERENCES "courses"("id") ON DELETE cascade NOT VALID;
--> statement-breakpoint
ALTER TABLE "course_changes" ADD CONSTRAINT "changes_kind_known" CHECK ("kind" in ('create', 'edit', 'undo', 'redo', 'remove')) NOT VALID, ADD CONSTRAINT "changes_actor_known" CHECK ("actor_kind" in ('person', 'ai', 'cli')) NOT VALID;
--> statement-breakpoint
ALTER TABLE "runs" ADD CONSTRAINT "runs_status_known" CHECK ("status" in ('working', 'finished', 'stopped')) NOT VALID;
--> statement-breakpoint
ALTER TABLE "course_members" ADD CONSTRAINT "course_members_role_known" CHECK ("role" in ('viewer', 'commenter', 'editor')) NOT VALID;
--> statement-breakpoint
ALTER TABLE "ai_connections" ADD CONSTRAINT "ai_connections_scope_known" CHECK ("scope" in ('courses', 'admin')), ADD CONSTRAINT "ai_connections_channel_known" CHECK ("channel" in ('stable', 'beta'));
--> statement-breakpoint
ALTER TABLE "oauth_tokens" ADD CONSTRAINT "oauth_tokens_kind_known" CHECK ("kind" in ('code', 'access', 'refresh')) NOT VALID;
--> statement-breakpoint
ALTER TABLE "user_library" ADD CONSTRAINT "user_library_source_known" CHECK ("source" in ('official', 'community', 'authored', 'file')) NOT VALID;
--> statement-breakpoint
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_status_known" CHECK ("status" in ('completed', 'in_progress')) NOT VALID;
--> statement-breakpoint
ALTER TABLE "admin_actions" ADD CONSTRAINT "admin_actions_target_known" CHECK ("target_kind" in ('person', 'course', 'report'));
--> statement-breakpoint
CREATE INDEX "users_created" ON "users" ("created_at");
--> statement-breakpoint
CREATE INDEX "users_last_seen" ON "users" ("last_seen_at");
--> statement-breakpoint
CREATE INDEX "user_days_day" ON "user_days" ("day");
--> statement-breakpoint
CREATE INDEX "courses_created" ON "courses" ("created_at");
--> statement-breakpoint
CREATE INDEX "courses_updated" ON "courses" ("updated_at");
--> statement-breakpoint
CREATE INDEX "releases_course" ON "releases" ("doc_id","number");
--> statement-breakpoint
CREATE INDEX "releases_published" ON "releases" ("published_at");
--> statement-breakpoint
CREATE INDEX "runs_started" ON "runs" ("started_at");
--> statement-breakpoint
CREATE INDEX "ai_connections_client" ON "ai_connections" ("client_id");
--> statement-breakpoint
CREATE INDEX "oauth_tokens_expires" ON "oauth_tokens" ("expires_at");
--> statement-breakpoint
CREATE INDEX "user_library_course" ON "user_library" ("course_id");
--> statement-breakpoint
CREATE INDEX "lesson_activity_finished" ON "lesson_activity" ("finished_at");
--> statement-breakpoint
CREATE INDEX "lesson_activity_course" ON "lesson_activity" ("course_id","finished_at");
--> statement-breakpoint
CREATE INDEX "admin_actions_at" ON "admin_actions" ("at");
--> statement-breakpoint
CREATE INDEX "admin_actions_target" ON "admin_actions" ("target_kind","target_id","at");
--> statement-breakpoint
CREATE INDEX "admin_actions_connection" ON "admin_actions" ("connection_id","at");
--> statement-breakpoint
CREATE UNIQUE INDEX "admin_actions_undoes" ON "admin_actions" ("undoes");
--> statement-breakpoint
CREATE INDEX "admin_requests_waiting" ON "admin_requests" ("decided_at","expires_at");
