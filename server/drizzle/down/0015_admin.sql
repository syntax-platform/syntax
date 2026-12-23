-- The way back from 0015_admin.sql. It drops the record of admin actions and every ban, so copy them first if they
-- matter: \copy admin_actions to 'admin_actions.csv' csv header
BEGIN;
DROP TABLE "admin_requests";
DROP TABLE "admin_actions";
DROP FUNCTION "admin_actions_are_kept"();
DROP TABLE "user_days";
DROP INDEX "users_created", "users_last_seen", "courses_created", "courses_updated", "releases_course", "releases_published", "runs_started", "ai_connections_client", "oauth_tokens_expires", "user_library_course", "lesson_activity_finished", "lesson_activity_course";
ALTER TABLE "users" DROP CONSTRAINT "users_role_known", DROP COLUMN "banned_until", DROP COLUMN "ban_reason", DROP COLUMN "last_seen_at";
ALTER TABLE "courses" DROP CONSTRAINT "courses_link_access_known", DROP COLUMN "taken_down_at", DROP COLUMN "taken_down_reason", DROP COLUMN "name";
ALTER TABLE "releases" DROP CONSTRAINT "releases_doc_id_courses_id_fk", DROP COLUMN "reviewed_at", DROP COLUMN "name", DROP COLUMN "description", DROP COLUMN "subject", DROP COLUMN "colour", DROP COLUMN "picture", DROP COLUMN "lessons", DROP COLUMN "pages";
ALTER TABLE "problem_reports" DROP COLUMN "done_at";
-- The server before this one knows only one kind of connection: an admin's would become an ordinary one, so it ends.
UPDATE "ai_connections" SET "revoked_at" = now() WHERE "scope" = 'admin' AND "revoked_at" IS NULL;
ALTER TABLE "ai_connections" DROP COLUMN "scope", DROP COLUMN "channel";
ALTER TABLE "course_changes" DROP CONSTRAINT "changes_kind_known", DROP CONSTRAINT "changes_actor_known";
ALTER TABLE "runs" DROP CONSTRAINT "runs_status_known";
ALTER TABLE "course_members" DROP CONSTRAINT "course_members_role_known";
ALTER TABLE "oauth_tokens" DROP CONSTRAINT "oauth_tokens_kind_known";
ALTER TABLE "user_library" DROP CONSTRAINT "user_library_source_known";
ALTER TABLE "lesson_progress" DROP CONSTRAINT "lesson_progress_status_known";
DELETE FROM drizzle.__drizzle_migrations WHERE "created_at" >= 1797985200000;
COMMIT;
