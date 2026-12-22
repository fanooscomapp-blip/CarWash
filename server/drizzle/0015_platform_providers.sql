-- SMS / SMTP providers live only at platform level from now on. Seed them from the platform admin's company
-- (or the first company) when the platform rows do not exist yet, so nothing stops working on upgrade.
INSERT INTO platform_settings (key, value)
SELECT 'sms', s.value FROM settings s
WHERE s.key = 'sms' AND s.company_id = COALESCE(
  (SELECT company_id FROM users WHERE is_platform_admin = true ORDER BY created_at LIMIT 1),
  (SELECT id FROM companies ORDER BY created_at LIMIT 1))
ON CONFLICT (key) DO NOTHING;
INSERT INTO platform_settings (key, value)
SELECT 'email', s.value FROM settings s
WHERE s.key = 'email' AND s.company_id = COALESCE(
  (SELECT company_id FROM users WHERE is_platform_admin = true ORDER BY created_at LIMIT 1),
  (SELECT id FROM companies ORDER BY created_at LIMIT 1))
ON CONFLICT (key) DO NOTHING;
