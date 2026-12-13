CREATE TABLE "makers" (
	"user_id" text PRIMARY KEY NOT NULL,
	"display_name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "releases" (
	"doc_type" text NOT NULL,
	"doc_id" text NOT NULL,
	"number" integer NOT NULL,
	"version" integer NOT NULL,
	"document" jsonb NOT NULL,
	"note" text,
	"published_at" bigint NOT NULL,
	"published_by" text NOT NULL,
	CONSTRAINT "releases_doc_type_doc_id_number_pk" PRIMARY KEY("doc_type","doc_id","number")
);
--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "listed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "releases_by_maker" ON "releases" USING btree ("published_by","published_at");
--> statement-breakpoint
-- Older copies have no publication date. Keep the saved time and the actual
-- published version, even if the draft has since moved on.
INSERT INTO releases (doc_type, doc_id, number, version, document, published_at, published_by)
SELECT 'course', id, 1, published_version, published_document, updated_at, owner_id
FROM courses WHERE published_document IS NOT NULL AND published_version IS NOT NULL;
--> statement-breakpoint
UPDATE courses SET listed = true WHERE published_document IS NOT NULL AND published_version IS NOT NULL;
