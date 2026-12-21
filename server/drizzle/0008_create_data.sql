ALTER TABLE "makers" ADD COLUMN "public_id" text;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "course_id" text;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "lesson_id" text;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "page_id" text;--> statement-breakpoint
ALTER TABLE "runs" ADD COLUMN "updated_at" bigint;--> statement-breakpoint
CREATE INDEX "courses_owner_listed" ON "courses" USING btree ("owner_id","listed","removed_at");--> statement-breakpoint
CREATE UNIQUE INDEX "makers_public_id" ON "makers" USING btree ("public_id");--> statement-breakpoint
CREATE INDEX "runs_connection_status" ON "runs" USING btree ("connection_id","status");--> statement-breakpoint
CREATE INDEX "runs_user_started" ON "runs" USING btree ("user_id","started_at");--> statement-breakpoint
UPDATE "runs" SET "status" = 'working' WHERE "status" = 'running';--> statement-breakpoint
UPDATE "runs" SET "status" = 'finished' WHERE "status" = 'ended';--> statement-breakpoint
UPDATE "runs" SET "updated_at" = COALESCE("ended_at", "started_at") WHERE "updated_at" IS NULL;
