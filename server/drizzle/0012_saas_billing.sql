-- SaaS: platform settings, plans with numeric limits, per-company subscription, SMS wallet/ledger, slab pricing, orders
CREATE TABLE IF NOT EXISTS "platform_settings" (
  "key" varchar(80) PRIMARY KEY,
  "value" jsonb NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "saas_plans" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" varchar(100) NOT NULL,
  "name_ar" varchar(100),
  "description" text,
  "description_ar" text,
  "price_monthly" numeric(12,2) DEFAULT 0 NOT NULL,
  "price_yearly" numeric(12,2),
  "max_compounds" integer,
  "max_vehicles" integer,
  "max_admins" integer,
  "max_staff" integer,
  "sms_monthly" integer DEFAULT 0 NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "is_public" boolean DEFAULT true NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "company_subscriptions" (
  "company_id" uuid PRIMARY KEY REFERENCES "companies"("id") ON DELETE CASCADE,
  "plan_id" uuid REFERENCES "saas_plans"("id"),
  "status" varchar(20) DEFAULT 'trial' NOT NULL,
  "billing_cycle" varchar(10) DEFAULT 'monthly' NOT NULL,
  "trial_ends_at" timestamptz,
  "current_period_start" timestamptz,
  "current_period_end" timestamptz,
  "note" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "sms_wallets" (
  "company_id" uuid PRIMARY KEY REFERENCES "companies"("id") ON DELETE CASCADE,
  "plan_balance" integer DEFAULT 0 NOT NULL,
  "plan_reset_at" date,
  "purchased_balance" integer DEFAULT 0 NOT NULL,
  "low_alert_at" timestamptz,
  "empty_alert_at" timestamptz,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "sms_ledger" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "company_id" uuid NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
  "kind" varchar(20) NOT NULL,
  "amount" integer NOT NULL,
  "plan_after" integer NOT NULL,
  "purchased_after" integer NOT NULL,
  "ref_type" varchar(30),
  "ref_id" uuid,
  "note" text,
  "user_id" uuid,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "sms_ledger_company_idx" ON "sms_ledger" ("company_id", "created_at");
CREATE TABLE IF NOT EXISTS "sms_price_tiers" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "min_qty" integer NOT NULL,
  "max_qty" integer,
  "unit_price" numeric(10,3) NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "billing_orders" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "company_id" uuid NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
  "order_code" varchar(30) NOT NULL,
  "type" varchar(10) NOT NULL,
  "plan_id" uuid REFERENCES "saas_plans"("id"),
  "billing_cycle" varchar(10),
  "sms_qty" integer,
  "unit_price" numeric(10,3),
  "amount" numeric(12,2) NOT NULL,
  "currency" varchar(10) DEFAULT 'EGP' NOT NULL,
  "status" varchar(20) DEFAULT 'pending' NOT NULL,
  "receipt_path" text,
  "reference" varchar(120),
  "note" text,
  "created_by" uuid,
  "reviewed_by" uuid,
  "reviewed_at" timestamptz,
  "review_note" text,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "billing_orders_company_idx" ON "billing_orders" ("company_id", "created_at");
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "is_platform_admin" boolean DEFAULT false NOT NULL;
ALTER TABLE "sms_logs" ADD COLUMN IF NOT EXISTS "segments" integer;
ALTER TABLE "sms_logs" ADD COLUMN IF NOT EXISTS "charged" integer;
