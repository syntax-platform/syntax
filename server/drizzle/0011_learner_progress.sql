CREATE TABLE "learner_progress" (
	"user_id" text PRIMARY KEY NOT NULL,
	"progress" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"activity" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"library" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"first_lesson_day" text,
	"updated_at" bigint NOT NULL
);
