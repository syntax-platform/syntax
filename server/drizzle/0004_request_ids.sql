ALTER TABLE "course_changes" ADD COLUMN "request_id" text;--> statement-breakpoint
ALTER TABLE "course_changes" ADD COLUMN "result_document" jsonb;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "request_id" text;--> statement-breakpoint
CREATE UNIQUE INDEX "changes_request" ON "course_changes" USING btree ("course_id","request_id");--> statement-breakpoint
CREATE UNIQUE INDEX "courses_request" ON "courses" USING btree ("owner_id","request_id");