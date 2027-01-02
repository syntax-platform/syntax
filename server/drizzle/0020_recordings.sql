-- The sound of each sentence of a course, made by the server itself (voice.ts). It goes with the course.
CREATE TABLE "recordings" (
	"course_id" text NOT NULL,
	"id" text NOT NULL,
	"audio" "bytea" NOT NULL,
	"words" jsonb NOT NULL,
	"mouth" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "recordings_course_id_id_pk" PRIMARY KEY("course_id","id")
);
--> statement-breakpoint
ALTER TABLE "recordings" ADD CONSTRAINT "recordings_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "recordings_id" ON "recordings" USING btree ("id");
