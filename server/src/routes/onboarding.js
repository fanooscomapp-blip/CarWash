// "Getting started" for a new company: setup stages in the same order as the Help guide, each with a percentage made of
// small checks derived from the data (so it needs no training to follow), plus the public links and a dismiss flag.
import { Router } from 'express';
import { sql, eq } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import { wrap } from '../lib/errors.js';
import { getSetting, setSetting } from '../services/settingsService.js';
import { portalBaseUrl } from '../services/renewalLinkService.js';
import { companyState, getWallet } from '../services/saasService.js';
import { isConfigured } from '../services/smsService.js';

const router = Router();
const rows = (r) => r.rows || r;

router.get('/', wrap(async (req, res) => {
  const cid = req.companyId;
  const [c] = rows(await db.execute(sql`SELECT
    (SELECT count(*)::int FROM compounds WHERE company_id = ${cid} AND status = 'active') AS compounds,
    (SELECT count(*)::int FROM units WHERE company_id = ${cid}) AS units,
    (SELECT count(*)::int FROM subscription_plans WHERE company_id = ${cid} AND is_active) AS plans,
    (SELECT count(*)::int FROM users WHERE company_id = ${cid} AND user_type = 'staff' AND is_active) AS staff,
    (SELECT count(*)::int FROM users WHERE company_id = ${cid} AND user_type = 'staff' AND is_active AND pin_hash IS NOT NULL) AS staff_pin,
    (SELECT count(DISTINCT user_id)::int FROM staff_schedule ss JOIN users u ON u.id = ss.user_id WHERE u.company_id = ${cid}) AS staff_sched,
    (SELECT count(*)::int FROM owners WHERE company_id = ${cid}) AS owners,
    (SELECT count(*)::int FROM vehicles WHERE company_id = ${cid} AND status = 'active') AS vehicles,
    (SELECT count(*)::int FROM subscriptions WHERE company_id = ${cid} AND status <> 'cancelled') AS subscriptions,
    (SELECT count(*)::int FROM payments WHERE company_id = ${cid} AND status = 'approved') AS payments_ok,
    (SELECT count(*)::int FROM washing_tasks WHERE company_id = ${cid}) AS tasks,
    (SELECT count(*)::int FROM washing_operations WHERE company_id = ${cid}) AS washes,
    (SELECT count(*)::int FROM sms_logs WHERE company_id = ${cid} AND status = 'sent') AS sms_sent`));
  const company = await db.query.companies.findFirst({ where: eq(schema.companies.id, cid) });
  const [portal, payment, ob, smsCfg, st] = await Promise.all([getSetting(cid, 'portal'), getSetting(cid, 'payment'), getSetting(cid, 'onboarding'), getSetting(cid, 'sms'), companyState(cid)]);
  const wallet = st.saas ? await getWallet(cid) : null;
  const smsReady = st.saas ? (wallet?.total || 0) > 0 : isConfigured(smsCfg);
  const base = await portalBaseUrl(cid);
  // Each stage: ordered checks; progress = done checks / all checks
  const stages = [
    { key: 'company', to: '/settings', checks: [['contact', !!portal.contactPhone], ['whatsapp', !!portal.contactWhatsapp], ['instapay', !!(payment.instapayAddress || payment.instapayLink)]] },
    { key: 'compound', to: '/compounds', checks: [['compound', c.compounds > 0], ['units', c.units > 0]] },
    { key: 'plan', to: '/plans', checks: [['plan', c.plans > 0]] },
    { key: 'staff', to: '/staff', checks: [['staff', c.staff > 0], ['pin', c.staff_pin > 0], ['schedule', c.staff_sched > 0]] },
    { key: 'owners', to: '/register', checks: [['owner', c.owners > 0], ['vehicle', c.vehicles > 0]] },
    { key: 'subscription', to: '/subscriptions', checks: [['subscription', c.subscriptions > 0], ['payment', c.payments_ok > 0]] },
    { key: 'operations', to: '/operations', checks: [['tasks', c.tasks > 0], ['wash', c.washes > 0]] },
    { key: 'sms', to: st.saas ? '/billing' : '/settings', checks: [['ready', smsReady], ['sent', c.sms_sent > 0]] },
  ].map((s) => { const done = s.checks.filter(([, ok]) => ok).length; return { ...s, checks: s.checks.map(([k, ok]) => ({ key: k, ok })), done, total: s.checks.length, pct: Math.round((done / s.checks.length) * 100) }; });
  const overall = Math.round(stages.reduce((a, s) => a + s.pct, 0) / stages.length);
  res.json({ stages, overall, dismissed: !!ob?.dismissed, code: company.code,
    links: { staff: `${base}/s/${company.code}`, join: `${base}/p/join/${company.code}`, portal: `${base}/p/login?co=${company.code}` } });
}));

router.post('/dismiss', wrap(async (req, res) => { await setSetting(req.companyId, 'onboarding', { dismissed: !!req.body?.dismissed }); res.json({ ok: true }); }));

export default router;
