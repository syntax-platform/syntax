CREATE TABLE "runs" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"connection_id" text,
	"ai_name" text,
	"job" text,
	"status" text NOT NULL,
	"line" text,
	"started_at" bigint NOT NULL,
	"ended_at" bigint
);
--> statement-breakpoint
ALTER TABLE "course_changes" ADD COLUMN "connection_id" text;--> statement-breakpoint
ALTER TABLE "course_changes" ADD COLUMN "undone_versions" integer[];--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "removed_at" bigint;--> statement-breakpoint
CREATE INDEX "changes_run" ON "course_changes" USING btree ("run_id");

--> statement-breakpoint
-- Previously the same id could name independent jobs. Include creates with
-- no course_runs row. Never guess which connection made a historical edit.
CREATE TEMP TABLE old_jobs ON COMMIT DROP AS
WITH jobs AS (
  SELECT course_id, id, actor_id, status, summary, started_at, ended_at FROM course_runs
  UNION ALL
  SELECT c.course_id, c.run_id, c.actor_id, 'ended', NULL, min(c.created_at), max(c.created_at)
  FROM course_changes c WHERE c.run_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM course_runs r WHERE r.course_id = c.course_id AND r.id = c.run_id AND r.actor_id = c.actor_id
  ) GROUP BY c.course_id, c.run_id, c.actor_id
)
SELECT *, CASE WHEN count(*) OVER (PARTITION BY id) = 1 THEN id ELSE gen_random_uuid()::text END AS new_id
FROM jobs;
--> statement-breakpoint
INSERT INTO runs (id, user_id, status, line, started_at, ended_at)
SELECT new_id, actor_id, status, summary, started_at, ended_at FROM old_jobs;
--> statement-breakpoint
UPDATE course_changes c SET run_id = j.new_id FROM old_jobs j
WHERE c.course_id = j.course_id AND c.run_id = j.id AND c.actor_id = j.actor_id AND j.new_id <> j.id;
--> statement-breakpoint
DROP TABLE course_runs;
