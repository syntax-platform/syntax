ALTER TABLE "learner_progress" ADD COLUMN "preferences" jsonb DEFAULT '{}'::jsonb NOT NULL;
