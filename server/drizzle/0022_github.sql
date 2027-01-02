-- Whose account a name on GitHub belongs to. Empty for everybody who does not help to make Syntax.
ALTER TABLE "users" ADD COLUMN "github" text;--> statement-breakpoint
CREATE UNIQUE INDEX "users_github" ON "users" (lower("github"));
