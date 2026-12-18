// "Getting started" checklist for a new company: which setup steps are done (derived from data), the public links,
// and a per-company dismiss flag. Shown on the dashboard until everything is done or the admin hides it.
import { Router } from 'express';
import { sql, eq } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import { wrap } from '../lib/errors.js';
import { getSetting, setSetting } from '../services/settingsService.js';
import { portalBaseUrl } from '../services/renewalLinkService.js';

const router = Router();
const rows = (r) => r.rows || r;

router.get('/', wrap(async (req, res) => {
  const cid = req.companyId;
  const [c] = rows(await db.execute(sql`SELECT
    (SELECT count(*)::int FROM compounds WHERE company_id = ${cid} AND status = 'active') AS compounds,
    (SELECT count(*)::int FROM subscription_plans WHERE company_id = ${cid} AND is_active) AS plans,
    (SELECT count(*)::int FROM users WHERE company_id = ${cid} AND user_type = 'staff' AND is_active) AS staff,
    (SELECT count(*)::int FROM users WHERE company_id = ${cid} AND user_type = 'staff' AND is_active AND pin_hash IS NOT NULL) AS staff_with_pin,
    (SELECT count(*)::int FROM vehicles WHERE company_id = ${cid} AND status = 'active') AS vehicles,
    (SELECT count(*)::int FROM subscriptions WHERE company_id = ${cid} AND status <> 'cancelled') AS subscriptions,
    (SELECT count(*)::int FROM washing_operations WHERE company_id = ${cid}) AS washes`));
  const company = await db.query.companies.findFirst({ where: eq(schema.companies.id, cid) });
  const portal = await getSetting(cid, 'portal');
  const payment = await getSetting(cid, 'payment');
  const ob = await getSetting(cid, 'onboarding');
  const base = await portalBaseUrl(cid);
  const steps = [
    { key: 'company', done: !!(portal.contactPhone || portal.contactWhatsapp), to: '/settings' },
    { key: 'payment', done: !!(payment.instapayAddress || payment.instapayLink), to: '/settings' },
    { key: 'compound', done: c.compounds > 0, to: '/compounds', count: c.compounds },
    { key: 'plan', done: c.plans > 0, to: '/plans', count: c.plans },
    { key: 'staff', done: c.staff_with_pin > 0, to: '/staff', count: c.staff },
    { key: 'vehicle', done: c.vehicles > 0, to: '/register', count: c.vehicles },
    { key: 'subscription', done: c.subscriptions > 0, to: '/subscriptions', count: c.subscriptions },
    { key: 'wash', done: c.washes > 0, to: '/operations', count: c.washes },
  ];
  res.json({ steps, done: steps.filter((s) => s.done).length, total: steps.length, dismissed: !!ob?.dismissed, code: company.code,
    links: { staff: `${base}/s/${company.code}`, join: `${base}/p/join/${company.code}`, portal: `${base}/p/login?co=${company.code}` } });
}));

router.post('/dismiss', wrap(async (req, res) => { await setSetting(req.companyId, 'onboarding', { dismissed: !!req.body?.dismissed }); res.json({ ok: true }); }));

export default router;
