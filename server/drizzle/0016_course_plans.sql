-- What an AI planned to teach before it wrote it. A plan has the id its course will have, so it can stand before the course does.
CREATE TABLE "course_plans" (
	"course_id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"plan" jsonb NOT NULL,
	"asked" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "course_plans" ADD CONSTRAINT "course_plans_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "course_plans_owner" ON "course_plans" USING btree ("owner_id");
