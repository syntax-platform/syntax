-- Comes after 0013_database_v2 (feat/database-v2): the migrator skips anything older than the last one a database ran.
ALTER TABLE "ai_connections" ADD COLUMN "removed_note_until" timestamp with time zone;
