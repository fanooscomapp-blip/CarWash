ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email_verified_at" timestamptz;
UPDATE "users" SET "email_verified_at" = now() WHERE "email_verified_at" IS NULL; -- existing accounts are trusted
CREATE TABLE IF NOT EXISTS "email_verifications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "token_hash" text NOT NULL,
  "expires_at" timestamptz NOT NULL,
  "used_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "email_verifications_user_idx" ON "email_verifications" ("user_id");
CREATE INDEX IF NOT EXISTS "email_verifications_hash_idx" ON "email_verifications" ("token_hash");
