CREATE TABLE IF NOT EXISTS company_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  type text NOT NULL,
  at timestamptz NOT NULL DEFAULT now(),
  ip text, country text, city text,
  user_agent text, device text, lang text, tz text,
  meta jsonb
);
CREATE INDEX IF NOT EXISTS company_events_company_at ON company_events (company_id, at DESC);
CREATE INDEX IF NOT EXISTS company_events_type ON company_events (company_id, type);
ALTER TABLE companies ADD COLUMN IF NOT EXISTS signup_country text;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS signup_source text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;
-- Backfill for companies that signed up before this log existed: signup + e-mail verification from existing tables
INSERT INTO company_events (company_id, user_id, type, at, ip, meta)
SELECT a.company_id, a.user_id, 'signup', a.created_at, a.ip, jsonb_build_object('backfilled', true)
FROM audit_logs a WHERE a.action = 'auth.signup'
  AND NOT EXISTS (SELECT 1 FROM company_events e WHERE e.company_id = a.company_id AND e.type = 'signup');
INSERT INTO company_events (company_id, user_id, type, at, meta)
SELECT u.company_id, u.id, 'email_verified', u.email_verified_at, jsonb_build_object('backfilled', true)
FROM users u JOIN company_subscriptions cs ON cs.company_id = u.company_id
WHERE u.email_verified_at IS NOT NULL AND u.user_type = 'admin'
  AND NOT EXISTS (SELECT 1 FROM company_events e WHERE e.company_id = u.company_id AND e.type = 'email_verified');
INSERT INTO company_events (company_id, user_id, type, at, ip, meta)
SELECT a.company_id, a.user_id, 'login', a.created_at, a.ip, jsonb_build_object('backfilled', true)
FROM audit_logs a JOIN company_subscriptions cs ON cs.company_id = a.company_id WHERE a.action = 'auth.login';
