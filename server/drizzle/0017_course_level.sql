-- Who a published course is for, read from its document like its subject, so a list of courses can say it.
ALTER TABLE "releases" ADD COLUMN "level" text GENERATED ALWAYS AS ("document" ->> 'level') STORED;
