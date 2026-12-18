CREATE TABLE IF NOT EXISTS "saas_emails" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "company_id" uuid NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
  "kind" varchar(40) NOT NULL,
  "sent_at" timestamptz DEFAULT now() NOT NULL,
  "ok" boolean DEFAULT true NOT NULL,
  "error" text
);
CREATE UNIQUE INDEX IF NOT EXISTS "saas_emails_once" ON "saas_emails" ("company_id", "kind");
