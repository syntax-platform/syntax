-- In a lesson, where the question stands: left of the picture, on top of it, or right of it. Empty until somebody chooses.
-- "question_left" stays until no server reads it: the one that is replaced still runs while this one starts.
ALTER TABLE "user_preferences" ADD COLUMN "question_side" text;--> statement-breakpoint
UPDATE "user_preferences" SET "question_side" = CASE WHEN "question_left" THEN 'left' ELSE 'top' END WHERE "question_left" IS NOT NULL;
