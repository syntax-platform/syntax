-- Database v2: parent users table, normalized per-user learner tables, foreign keys, and timestamptz columns.
-- Losslessly migrates makers and learner_progress and converts all bigint epoch-ms columns to timestamptz.

CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"display_name" text,
	"public_id" text,
	"role" text DEFAULT 'learner' NOT NULL,
	"official" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "users_public_id" ON "users" USING btree ("public_id");
--> statement-breakpoint
-- 1. Migrate makers into users first so display_name, public_id, and official are preserved.
INSERT INTO "users" ("id", "display_name", "public_id", "role", "official", "created_at", "updated_at")
SELECT "user_id", "display_name", "public_id", 'learner', "official", now(), now()
FROM "makers"
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
-- 2. Backfill every distinct user id across all user-scoped tables before adding foreign keys.
INSERT INTO "users" ("id")
SELECT DISTINCT user_id FROM (
	SELECT "owner_id" AS user_id FROM "courses"
	UNION
	SELECT "published_by" AS user_id FROM "releases"
	UNION
	SELECT "user_id" AS user_id FROM "runs"
	UNION
	SELECT "user_id" AS user_id FROM "course_members"
	UNION
	SELECT "user_id" AS user_id FROM "ai_connections"
	UNION
	SELECT "user_id" AS user_id FROM "learner_progress"
	UNION
	SELECT "actor_id" AS user_id FROM "course_changes"
	UNION
	SELECT "actor_id" AS user_id FROM "course_notes"
) all_users
WHERE user_id IS NOT NULL AND user_id <> ''
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
-- 3. Create normalized per-user learner tables.
CREATE TABLE "user_preferences" (
	"user_id" text PRIMARY KEY NOT NULL,
	"theme" text,
	"sound_on" boolean,
	"home_layout" jsonb,
	"logo_click_target" text,
	"show_sema" boolean,
	"sema_shape" text,
	"sema_tail" text,
	"sema_expression" text,
	"first_lesson_day" date,
	"prefs_updated_at" timestamp with time zone,
	"progress_updated_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_library" (
	"user_id" text NOT NULL,
	"course_id" text NOT NULL,
	"source" text DEFAULT 'official' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	"removed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_library_user_id_course_id_pk" PRIMARY KEY("user_id","course_id")
);
--> statement-breakpoint
CREATE TABLE "course_progress" (
	"user_id" text NOT NULL,
	"course_id" text NOT NULL,
	"last_opened_lesson_id" text,
	"last_opened_at" timestamp with time zone,
	"last_played_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "course_progress_user_id_course_id_pk" PRIMARY KEY("user_id","course_id")
);
--> statement-breakpoint
CREATE TABLE "lesson_progress" (
	"user_id" text NOT NULL,
	"course_id" text NOT NULL,
	"lesson_id" text NOT NULL,
	"status" text DEFAULT 'in_progress' NOT NULL,
	"completed_at" timestamp with time zone,
	"last_opened_at" timestamp with time zone,
	"last_played_at" timestamp with time zone,
	"draft" jsonb,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lesson_progress_user_id_course_id_lesson_id_pk" PRIMARY KEY("user_id","course_id","lesson_id")
);
--> statement-breakpoint
CREATE TABLE "lesson_activity" (
	"user_id" text NOT NULL,
	"course_id" text NOT NULL,
	"lesson_id" text NOT NULL,
	"local_day" date NOT NULL,
	"finished_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lesson_activity_user_id_course_id_lesson_id_local_day_pk" PRIMARY KEY("user_id","course_id","lesson_id","local_day")
);
--> statement-breakpoint
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_library" ADD CONSTRAINT "user_library_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_progress" ADD CONSTRAINT "course_progress_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_activity" ADD CONSTRAINT "lesson_activity_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "user_library_user_active" ON "user_library" USING btree ("user_id","removed_at","position");--> statement-breakpoint
CREATE INDEX "course_progress_user_played" ON "course_progress" USING btree ("user_id","last_played_at");--> statement-breakpoint
CREATE INDEX "lesson_progress_user_course" ON "lesson_progress" USING btree ("user_id","course_id");--> statement-breakpoint
CREATE INDEX "lesson_activity_user_day" ON "lesson_activity" USING btree ("user_id","local_day");
--> statement-breakpoint
-- 4. Losslessly decompose learner_progress into the normalized per-user tables.
INSERT INTO "user_preferences" (
	"user_id",
	"theme",
	"sound_on",
	"home_layout",
	"logo_click_target",
	"show_sema",
	"sema_shape",
	"sema_tail",
	"sema_expression",
	"first_lesson_day",
	"prefs_updated_at",
	"progress_updated_at",
	"updated_at"
)
SELECT
	lp."user_id",
	CASE WHEN lp."preferences"->>'theme' IN ('system', 'light', 'dark') THEN lp."preferences"->>'theme' END,
	CASE WHEN jsonb_typeof(lp."preferences"->'soundOn') = 'boolean' THEN (lp."preferences"->>'soundOn')::boolean END,
	CASE WHEN jsonb_typeof(lp."preferences"->'homeLayout') = 'object' THEN lp."preferences"->'homeLayout' END,
	CASE WHEN lp."preferences"->'prefs'->>'logoClickTarget' IN ('home', 'library') THEN lp."preferences"->'prefs'->>'logoClickTarget' END,
	CASE WHEN jsonb_typeof(lp."preferences"->'prefs'->'showSema') = 'boolean' THEN (lp."preferences"->'prefs'->>'showSema')::boolean END,
	CASE WHEN jsonb_typeof(lp."preferences"->'prefs'->'semaShape') = 'string' THEN lp."preferences"->'prefs'->>'semaShape' END,
	CASE WHEN jsonb_typeof(lp."preferences"->'prefs'->'semaTail') = 'string' THEN lp."preferences"->'prefs'->>'semaTail' END,
	CASE WHEN jsonb_typeof(lp."preferences"->'prefs'->'semaExpression') = 'string' THEN lp."preferences"->'prefs'->>'semaExpression' END,
	CASE WHEN lp."first_lesson_day" ~ '^\d{4}-\d{2}-\d{2}$' THEN lp."first_lesson_day"::date END,
	CASE WHEN jsonb_typeof(lp."preferences"->'updatedAt') = 'number'
		THEN to_timestamp((((lp."preferences"->>'updatedAt')::bigint) / 1000)::double precision) + ((((lp."preferences"->>'updatedAt')::bigint) % 1000) * interval '1 millisecond')
	END,
	to_timestamp((lp."updated_at" / 1000)::double precision) + ((lp."updated_at" % 1000) * interval '1 millisecond'),
	to_timestamp((lp."updated_at" / 1000)::double precision) + ((lp."updated_at" % 1000) * interval '1 millisecond')
FROM "learner_progress" lp
ON CONFLICT ("user_id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "user_library" ("user_id", "course_id", "source", "position", "added_at", "removed_at", "updated_at")
SELECT
	lp."user_id",
	lib.course_id,
	'official',
	(lib.ord - 1)::integer,
	to_timestamp((lp."updated_at" / 1000)::double precision) + ((lp."updated_at" % 1000) * interval '1 millisecond'),
	NULL,
	to_timestamp((lp."updated_at" / 1000)::double precision) + ((lp."updated_at" % 1000) * interval '1 millisecond')
FROM "learner_progress" lp
CROSS JOIN LATERAL jsonb_array_elements_text(
	CASE WHEN jsonb_typeof(lp."library") = 'array' THEN lp."library" ELSE '[]'::jsonb END
) WITH ORDINALITY AS lib(course_id, ord)
WHERE lib.course_id IS NOT NULL AND lib.course_id <> ''
ON CONFLICT ("user_id", "course_id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "course_progress" ("user_id", "course_id", "last_opened_lesson_id", "last_opened_at", "last_played_at", "finished_at", "updated_at")
SELECT
	lp."user_id",
	entry.key,
	CASE WHEN jsonb_typeof(entry.value->'lastOpenedLessonId') = 'string' AND entry.value->>'lastOpenedLessonId' <> '' THEN entry.value->>'lastOpenedLessonId' END,
	CASE WHEN jsonb_typeof(entry.value->'lastOpenedAt') = 'number'
		THEN to_timestamp((((entry.value->>'lastOpenedAt')::bigint) / 1000)::double precision) + ((((entry.value->>'lastOpenedAt')::bigint) % 1000) * interval '1 millisecond')
	END,
	CASE WHEN jsonb_typeof(entry.value->'lastPlayedAt') = 'number'
		THEN to_timestamp((((entry.value->>'lastPlayedAt')::bigint) / 1000)::double precision) + ((((entry.value->>'lastPlayedAt')::bigint) % 1000) * interval '1 millisecond')
	END,
	CASE WHEN jsonb_typeof(entry.value->'finishedAt') = 'number'
		THEN to_timestamp((((entry.value->>'finishedAt')::bigint) / 1000)::double precision) + ((((entry.value->>'finishedAt')::bigint) % 1000) * interval '1 millisecond')
	END,
	to_timestamp((lp."updated_at" / 1000)::double precision) + ((lp."updated_at" % 1000) * interval '1 millisecond')
FROM "learner_progress" lp
CROSS JOIN LATERAL jsonb_each(
	CASE WHEN jsonb_typeof(lp."progress") = 'object' THEN lp."progress" ELSE '{}'::jsonb END
) AS entry(key, value)
WHERE entry.key <> '' AND jsonb_typeof(entry.value) = 'object'
ON CONFLICT ("user_id", "course_id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "lesson_progress" ("user_id", "course_id", "lesson_id", "status", "completed_at", "last_opened_at", "last_played_at", "updated_at")
SELECT
	lp."user_id",
	entry.key,
	lesson.lesson_id,
	'completed',
	COALESCE(
		CASE WHEN jsonb_typeof(entry.value->'finishedAt') = 'number'
			THEN to_timestamp((((entry.value->>'finishedAt')::bigint) / 1000)::double precision) + ((((entry.value->>'finishedAt')::bigint) % 1000) * interval '1 millisecond')
		END,
		CASE WHEN jsonb_typeof(entry.value->'lastPlayedAt') = 'number'
			THEN to_timestamp((((entry.value->>'lastPlayedAt')::bigint) / 1000)::double precision) + ((((entry.value->>'lastPlayedAt')::bigint) % 1000) * interval '1 millisecond')
		END,
		to_timestamp((lp."updated_at" / 1000)::double precision) + ((lp."updated_at" % 1000) * interval '1 millisecond')
	),
	CASE WHEN entry.value->>'lastOpenedLessonId' = lesson.lesson_id AND jsonb_typeof(entry.value->'lastOpenedAt') = 'number'
		THEN to_timestamp((((entry.value->>'lastOpenedAt')::bigint) / 1000)::double precision) + ((((entry.value->>'lastOpenedAt')::bigint) % 1000) * interval '1 millisecond')
	END,
	CASE WHEN entry.value->>'lastOpenedLessonId' = lesson.lesson_id AND jsonb_typeof(entry.value->'lastPlayedAt') = 'number'
		THEN to_timestamp((((entry.value->>'lastPlayedAt')::bigint) / 1000)::double precision) + ((((entry.value->>'lastPlayedAt')::bigint) % 1000) * interval '1 millisecond')
	END,
	to_timestamp((lp."updated_at" / 1000)::double precision) + ((lp."updated_at" % 1000) * interval '1 millisecond')
FROM "learner_progress" lp
CROSS JOIN LATERAL jsonb_each(
	CASE WHEN jsonb_typeof(lp."progress") = 'object' THEN lp."progress" ELSE '{}'::jsonb END
) AS entry(key, value)
CROSS JOIN LATERAL jsonb_array_elements_text(
	CASE WHEN jsonb_typeof(entry.value->'completedLessonIds') = 'array' THEN entry.value->'completedLessonIds' ELSE '[]'::jsonb END
) AS lesson(lesson_id)
WHERE entry.key <> '' AND lesson.lesson_id IS NOT NULL AND lesson.lesson_id <> ''
ON CONFLICT ("user_id", "course_id", "lesson_id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "lesson_progress" ("user_id", "course_id", "lesson_id", "status", "last_opened_at", "last_played_at", "updated_at")
SELECT
	lp."user_id",
	entry.key,
	entry.value->>'lastOpenedLessonId',
	'in_progress',
	CASE WHEN jsonb_typeof(entry.value->'lastOpenedAt') = 'number'
		THEN to_timestamp((((entry.value->>'lastOpenedAt')::bigint) / 1000)::double precision) + ((((entry.value->>'lastOpenedAt')::bigint) % 1000) * interval '1 millisecond')
	END,
	CASE WHEN jsonb_typeof(entry.value->'lastPlayedAt') = 'number'
		THEN to_timestamp((((entry.value->>'lastPlayedAt')::bigint) / 1000)::double precision) + ((((entry.value->>'lastPlayedAt')::bigint) % 1000) * interval '1 millisecond')
	END,
	to_timestamp((lp."updated_at" / 1000)::double precision) + ((lp."updated_at" % 1000) * interval '1 millisecond')
FROM "learner_progress" lp
CROSS JOIN LATERAL jsonb_each(
	CASE WHEN jsonb_typeof(lp."progress") = 'object' THEN lp."progress" ELSE '{}'::jsonb END
) AS entry(key, value)
WHERE entry.key <> ''
	AND jsonb_typeof(entry.value) = 'object'
	AND jsonb_typeof(entry.value->'lastOpenedLessonId') = 'string'
	AND entry.value->>'lastOpenedLessonId' <> ''
ON CONFLICT ("user_id", "course_id", "lesson_id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "lesson_activity" ("user_id", "course_id", "lesson_id", "local_day", "finished_at")
SELECT
	lp."user_id",
	act->>'courseId',
	act->>'lessonId',
	(act->>'localDay')::date,
	to_timestamp((lp."updated_at" / 1000)::double precision) + ((lp."updated_at" % 1000) * interval '1 millisecond')
FROM "learner_progress" lp
CROSS JOIN LATERAL jsonb_array_elements(
	CASE WHEN jsonb_typeof(lp."activity") = 'array' THEN lp."activity" ELSE '[]'::jsonb END
) AS act
WHERE jsonb_typeof(act) = 'object'
	AND jsonb_typeof(act->'courseId') = 'string' AND act->>'courseId' <> ''
	AND jsonb_typeof(act->'lessonId') = 'string' AND act->>'lessonId' <> ''
	AND jsonb_typeof(act->'localDay') = 'string' AND (act->>'localDay') ~ '^\d{4}-\d{2}-\d{2}$'
ON CONFLICT ("user_id", "course_id", "lesson_id", "local_day") DO NOTHING;
--> statement-breakpoint
-- 5. Allow NULL on ON DELETE SET NULL actor/publisher references and normalize empty strings.
ALTER TABLE "releases" ALTER COLUMN "published_by" DROP NOT NULL;--> statement-breakpoint
UPDATE "releases" SET "published_by" = NULL WHERE "published_by" = '';--> statement-breakpoint
ALTER TABLE "course_changes" ALTER COLUMN "actor_id" DROP NOT NULL;--> statement-breakpoint
UPDATE "course_changes" SET "actor_id" = NULL WHERE "actor_id" = '';--> statement-breakpoint
ALTER TABLE "course_notes" ALTER COLUMN "actor_id" DROP NOT NULL;--> statement-breakpoint
UPDATE "course_notes" SET "actor_id" = NULL WHERE "actor_id" = '';
--> statement-breakpoint
-- 6. Convert all bigint epoch-ms timestamp columns to native Postgres timestamptz losslessly.
ALTER TABLE "courses"
	ALTER COLUMN "removed_at" TYPE timestamp with time zone USING CASE WHEN "removed_at" IS NULL THEN NULL ELSE to_timestamp(("removed_at" / 1000)::double precision) + (("removed_at" % 1000) * interval '1 millisecond') END,
	ALTER COLUMN "created_at" TYPE timestamp with time zone USING to_timestamp(("created_at" / 1000)::double precision) + (("created_at" % 1000) * interval '1 millisecond'),
	ALTER COLUMN "updated_at" TYPE timestamp with time zone USING to_timestamp(("updated_at" / 1000)::double precision) + (("updated_at" % 1000) * interval '1 millisecond');
--> statement-breakpoint
ALTER TABLE "releases"
	ALTER COLUMN "published_at" TYPE timestamp with time zone USING to_timestamp(("published_at" / 1000)::double precision) + (("published_at" % 1000) * interval '1 millisecond');
--> statement-breakpoint
ALTER TABLE "course_changes"
	ALTER COLUMN "created_at" TYPE timestamp with time zone USING to_timestamp(("created_at" / 1000)::double precision) + (("created_at" % 1000) * interval '1 millisecond');
--> statement-breakpoint
ALTER TABLE "runs"
	ALTER COLUMN "started_at" TYPE timestamp with time zone USING to_timestamp(("started_at" / 1000)::double precision) + (("started_at" % 1000) * interval '1 millisecond'),
	ALTER COLUMN "updated_at" TYPE timestamp with time zone USING CASE WHEN "updated_at" IS NULL THEN NULL ELSE to_timestamp(("updated_at" / 1000)::double precision) + (("updated_at" % 1000) * interval '1 millisecond') END,
	ALTER COLUMN "ended_at" TYPE timestamp with time zone USING CASE WHEN "ended_at" IS NULL THEN NULL ELSE to_timestamp(("ended_at" / 1000)::double precision) + (("ended_at" % 1000) * interval '1 millisecond') END;
--> statement-breakpoint
ALTER TABLE "course_members"
	ALTER COLUMN "added_at" TYPE timestamp with time zone USING to_timestamp(("added_at" / 1000)::double precision) + (("added_at" % 1000) * interval '1 millisecond');
--> statement-breakpoint
ALTER TABLE "oauth_clients"
	ALTER COLUMN "created_at" TYPE timestamp with time zone USING to_timestamp(("created_at" / 1000)::double precision) + (("created_at" % 1000) * interval '1 millisecond');
--> statement-breakpoint
ALTER TABLE "ai_connections"
	ALTER COLUMN "created_at" TYPE timestamp with time zone USING to_timestamp(("created_at" / 1000)::double precision) + (("created_at" % 1000) * interval '1 millisecond'),
	ALTER COLUMN "last_used_at" TYPE timestamp with time zone USING CASE WHEN "last_used_at" IS NULL THEN NULL ELSE to_timestamp(("last_used_at" / 1000)::double precision) + (("last_used_at" % 1000) * interval '1 millisecond') END,
	ALTER COLUMN "last_ai_call_at" TYPE timestamp with time zone USING CASE WHEN "last_ai_call_at" IS NULL THEN NULL ELSE to_timestamp(("last_ai_call_at" / 1000)::double precision) + (("last_ai_call_at" % 1000) * interval '1 millisecond') END,
	ALTER COLUMN "revoked_at" TYPE timestamp with time zone USING CASE WHEN "revoked_at" IS NULL THEN NULL ELSE to_timestamp(("revoked_at" / 1000)::double precision) + (("revoked_at" % 1000) * interval '1 millisecond') END;
--> statement-breakpoint
ALTER TABLE "oauth_tokens"
	ALTER COLUMN "expires_at" TYPE timestamp with time zone USING to_timestamp(("expires_at" / 1000)::double precision) + (("expires_at" % 1000) * interval '1 millisecond');
--> statement-breakpoint
ALTER TABLE "problem_reports"
	ALTER COLUMN "received" TYPE timestamp with time zone USING to_timestamp(("received" / 1000)::double precision) + (("received" % 1000) * interval '1 millisecond');
--> statement-breakpoint
ALTER TABLE "course_notes"
	ALTER COLUMN "created_at" TYPE timestamp with time zone USING to_timestamp(("created_at" / 1000)::double precision) + (("created_at" % 1000) * interval '1 millisecond');
--> statement-breakpoint
-- 7. Add real foreign keys referencing users(id).
ALTER TABLE "courses" ADD CONSTRAINT "courses_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "releases" ADD CONSTRAINT "releases_published_by_users_id_fk" FOREIGN KEY ("published_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_changes" ADD CONSTRAINT "course_changes_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "runs" ADD CONSTRAINT "runs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_members" ADD CONSTRAINT "course_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_connections" ADD CONSTRAINT "ai_connections_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_notes" ADD CONSTRAINT "course_notes_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
-- 8. Drop replaced tables.
DROP TABLE "makers";--> statement-breakpoint
DROP TABLE "learner_progress";
