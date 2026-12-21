-- The way back from 0013_database_v2.sql to the schema of 0012, for a server older than Database v2.
-- Never run by itself: docs/running/railway.md says when and how. Run it whole, with the server stopped.
-- Progress saved since the migration comes along. Kept only in v2, so lost: removed Library entries and account roles.
BEGIN;
CREATE FUNCTION pg_temp.ms(v timestamp with time zone) RETURNS bigint LANGUAGE sql STABLE AS $$ SELECT round(extract(epoch FROM v) * 1000)::bigint $$;

CREATE TABLE "makers" (
	"user_id" text PRIMARY KEY NOT NULL,
	"display_name" text NOT NULL,
	"official" boolean DEFAULT false NOT NULL,
	"public_id" text
);
INSERT INTO "makers" SELECT "id", "display_name", "official", "public_id" FROM "users" WHERE "display_name" IS NOT NULL;
CREATE UNIQUE INDEX "makers_public_id" ON "makers" USING btree ("public_id");

DROP TABLE IF EXISTS "learner_progress_v1";
CREATE TABLE "learner_progress" (
	"user_id" text PRIMARY KEY NOT NULL,
	"progress" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"activity" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"library" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"first_lesson_day" text,
	"updated_at" bigint NOT NULL,
	"preferences" jsonb DEFAULT '{}'::jsonb NOT NULL
);
INSERT INTO "learner_progress" ("user_id", "progress", "activity", "library", "first_lesson_day", "updated_at", "preferences")
SELECT
	p."user_id",
	coalesce((
		SELECT jsonb_object_agg(c."course_id", jsonb_build_object(
			'completedLessonIds', coalesce((
				SELECT jsonb_agg(l."lesson_id" ORDER BY l."completed_at", l."lesson_id") FROM "lesson_progress" l
				WHERE l."user_id" = c."user_id" AND l."course_id" = c."course_id" AND l."status" = 'completed'
			), '[]'::jsonb),
			'lastOpenedLessonId', c."last_opened_lesson_id",
			'lastOpenedAt', pg_temp.ms(c."last_opened_at"),
			'lastPlayedAt', pg_temp.ms(c."last_played_at"),
			'finishedAt', pg_temp.ms(c."finished_at")
		)) FROM "course_progress" c WHERE c."user_id" = p."user_id"
	), '{}'::jsonb),
	coalesce((
		SELECT jsonb_agg(jsonb_build_object('courseId', a."course_id", 'lessonId', a."lesson_id", 'localDay', a."local_day"::text) ORDER BY a."local_day", a."course_id", a."lesson_id")
		FROM "lesson_activity" a WHERE a."user_id" = p."user_id"
	), '[]'::jsonb),
	coalesce((
		SELECT jsonb_agg(b."course_id" ORDER BY b."position", b."added_at") FROM "user_library" b WHERE b."user_id" = p."user_id" AND b."removed_at" IS NULL
	), '[]'::jsonb),
	p."first_lesson_day"::text,
	pg_temp.ms(coalesce(p."progress_updated_at", p."updated_at")),
	jsonb_strip_nulls(jsonb_build_object(
		'theme', p."theme",
		'soundOn', p."sound_on",
		'prefs', nullif(jsonb_strip_nulls(jsonb_build_object(
			'logoClickTarget', p."logo_click_target", 'showSema', p."show_sema", 'semaShape', p."sema_shape", 'semaTail', p."sema_tail", 'semaExpression', p."sema_expression"
		)), '{}'::jsonb),
		'updatedAt', pg_temp.ms(p."prefs_updated_at")
	)) || CASE WHEN p."home_layout" IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('homeLayout', p."home_layout") END
FROM "user_preferences" p;

ALTER TABLE "courses" DROP CONSTRAINT "courses_owner_id_users_id_fk";
ALTER TABLE "releases" DROP CONSTRAINT "releases_published_by_users_id_fk";
ALTER TABLE "course_changes" DROP CONSTRAINT "course_changes_actor_id_users_id_fk";
ALTER TABLE "runs" DROP CONSTRAINT "runs_user_id_users_id_fk";
ALTER TABLE "course_members" DROP CONSTRAINT "course_members_user_id_users_id_fk";
ALTER TABLE "ai_connections" DROP CONSTRAINT "ai_connections_user_id_users_id_fk";
ALTER TABLE "course_notes" DROP CONSTRAINT "course_notes_actor_id_users_id_fk";
DROP TABLE "lesson_activity", "lesson_progress", "course_progress", "user_library", "user_preferences", "users";
DROP INDEX IF EXISTS "runs_course_started";

UPDATE "releases" SET "published_by" = '' WHERE "published_by" IS NULL;
UPDATE "course_changes" SET "actor_id" = '' WHERE "actor_id" IS NULL;
UPDATE "course_notes" SET "actor_id" = '' WHERE "actor_id" IS NULL;
ALTER TABLE "releases" ALTER COLUMN "published_by" SET NOT NULL, ALTER COLUMN "published_at" TYPE bigint USING pg_temp.ms("published_at");
ALTER TABLE "course_changes" ALTER COLUMN "actor_id" SET NOT NULL, ALTER COLUMN "created_at" TYPE bigint USING pg_temp.ms("created_at");
ALTER TABLE "course_notes" ALTER COLUMN "actor_id" SET NOT NULL, ALTER COLUMN "created_at" TYPE bigint USING pg_temp.ms("created_at");
ALTER TABLE "courses"
	ALTER COLUMN "removed_at" TYPE bigint USING pg_temp.ms("removed_at"),
	ALTER COLUMN "created_at" TYPE bigint USING pg_temp.ms("created_at"),
	ALTER COLUMN "updated_at" TYPE bigint USING pg_temp.ms("updated_at");
ALTER TABLE "runs"
	ALTER COLUMN "started_at" TYPE bigint USING pg_temp.ms("started_at"),
	ALTER COLUMN "updated_at" TYPE bigint USING pg_temp.ms("updated_at"),
	ALTER COLUMN "ended_at" TYPE bigint USING pg_temp.ms("ended_at");
ALTER TABLE "course_members" ALTER COLUMN "added_at" TYPE bigint USING pg_temp.ms("added_at");
ALTER TABLE "oauth_clients" ALTER COLUMN "created_at" TYPE bigint USING pg_temp.ms("created_at");
ALTER TABLE "ai_connections"
	ALTER COLUMN "created_at" TYPE bigint USING pg_temp.ms("created_at"),
	ALTER COLUMN "last_used_at" TYPE bigint USING pg_temp.ms("last_used_at"),
	ALTER COLUMN "last_ai_call_at" TYPE bigint USING pg_temp.ms("last_ai_call_at"),
	ALTER COLUMN "revoked_at" TYPE bigint USING pg_temp.ms("revoked_at");
ALTER TABLE "oauth_tokens" ALTER COLUMN "expires_at" TYPE bigint USING pg_temp.ms("expires_at");
ALTER TABLE "problem_reports" ALTER COLUMN "received" TYPE bigint USING pg_temp.ms("received");
DROP FUNCTION pg_temp.ms(timestamp with time zone);
DELETE FROM drizzle.__drizzle_migrations WHERE "created_at" >= 1797895200000;
COMMIT;
