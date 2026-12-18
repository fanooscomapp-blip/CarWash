ALTER TABLE "companies" ADD COLUMN IF NOT EXISTS "code" varchar(20);
-- derive a short code from the name for existing companies (letters/digits only, max 12), suffix on clash
DO $$
DECLARE r RECORD; base text; cand text; n int;
BEGIN
  FOR r IN SELECT id, name FROM companies WHERE code IS NULL ORDER BY created_at LOOP
    base := upper(regexp_replace(r.name, '[^A-Za-z0-9]', '', 'g'));
    IF base = '' THEN base := 'CO'; END IF;
    base := left(base, 12); cand := base; n := 1;
    WHILE EXISTS (SELECT 1 FROM companies WHERE code = cand) LOOP n := n + 1; cand := left(base, 10) || n; END LOOP;
    UPDATE companies SET code = cand WHERE id = r.id;
  END LOOP;
END $$;
ALTER TABLE "companies" ALTER COLUMN "code" SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "companies_code_uq" ON "companies" (upper("code"));
