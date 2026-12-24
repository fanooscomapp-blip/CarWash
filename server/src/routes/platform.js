// Platform operator ("super admin" of the SaaS): companies, plans, SMS pricing, orders, platform settings, impersonation.
// Access: users with is_platform_admin = true (set with deploy/make-platform-admin.sh).
import { listEvents, recordEvent, summarySql } from '../services/eventService.js';
import { Router } from 'express';
import { z } from 'zod';
import { and, eq, desc, sql, asc } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import { wrap, validationFailed, notFound, forbidden, conflict } from '../lib/errors.js';
import { signToken } from '../middleware/auth.js';
import { sendStored } from '../lib/storage.js';
import { maskSecrets } from '../services/settingsService.js';
import { isConfigured as smsConfigured, sendSms } from '../services/smsService.js';
import { emailConfigured, verifyEmail, sendEmail } from '../services/emailService.js';
import { companyState, usageOf, getWallet, listPlans, getPlatformSetting, setPlatformSetting, PLATFORM_DEFAULTS, priceTiers, startSubscription, activatePeriod, setSubscriptionStatus, addCredits, quoteSms } from '../services/saasService.js';

const router = Router();
const { companies, users, saasPlans, companySubscriptions, smsPriceTiers, billingOrders, smsLedger, smsWallets, auditLogs } = schema;
const rows = (r) => r.rows || r;

export const requirePlatformAdmin = (req, _res, next) => (req.user?.isPlatformAdmin ? next() : next(forbidden('Platform admin only')));
router.use(requirePlatformAdmin);

const plog = (req, action, entityType, entityId, after) => db.insert(auditLogs).values({ companyId: req.companyId, userId: req.user.id, actorType: 'user', action: `platform.${action}`, entityType, entityId: entityId || null, after: after || null, ip: req.ip });

// ───────────────────────── Overview ─────────────────────────
router.get('/overview', wrap(async (_req, res) => {
  const [k] = rows(await db.execute(sql`SELECT
    (SELECT count(*)::int FROM companies) AS companies,
    (SELECT count(*)::int FROM company_subscriptions WHERE status = 'trial' AND (trial_ends_at IS NULL OR trial_ends_at >= now())) AS trials,
    (SELECT count(*)::int FROM company_subscriptions WHERE status = 'trial' AND trial_ends_at < now()) AS trials_expired,
    (SELECT count(*)::int FROM company_subscriptions WHERE status = 'active') AS active,
    (SELECT count(*)::int FROM company_subscriptions WHERE status IN ('past_due','suspended')) AS overdue,
    (SELECT count(*)::int FROM billing_orders WHERE status = 'pending') AS pending_orders,
    (SELECT coalesce(sum(CASE WHEN cs.billing_cycle = 'yearly' THEN p.price_yearly / 12 ELSE p.price_monthly END), 0)::numeric(12,2) FROM company_subscriptions cs JOIN saas_plans p ON p.id = cs.plan_id WHERE cs.status = 'active') AS mrr,
    (SELECT count(*)::int FROM sms_logs WHERE created_at > now() - interval '30 days' AND status = 'sent') AS sms_30d,
    (SELECT coalesce(sum(amount),0)::numeric(12,2) FROM billing_orders WHERE status = 'approved' AND reviewed_at > now() - interval '30 days') AS revenue_30d`));
  const recent = rows(await db.execute(sql`SELECT c.id, c.name, c.code, c.created_at, cs.status, cs.trial_ends_at FROM companies c LEFT JOIN company_subscriptions cs ON cs.company_id = c.id ORDER BY c.created_at DESC LIMIT 8`));
  res.json({ kpis: k, recent });
}));

// ───────────────────────── Companies ─────────────────────────
router.get('/companies', wrap(async (req, res) => {
  const { search, status } = req.query;
  const list = rows(await db.execute(sql`SELECT c.id, c.name, c.name_ar, c.code, c.created_at, cs.status, cs.trial_ends_at, cs.current_period_end, cs.billing_cycle, p.name AS plan_name, p.id AS plan_id,
      w.plan_balance, w.purchased_balance,
      (SELECT count(*)::int FROM compounds x WHERE x.company_id = c.id AND x.status = 'active') AS compounds,
      (SELECT count(*)::int FROM vehicles x WHERE x.company_id = c.id AND x.status = 'active') AS vehicles,
      (SELECT count(*)::int FROM users x WHERE x.company_id = c.id AND x.user_type = 'admin' AND x.is_active) AS admins,
      (SELECT count(*)::int FROM users x WHERE x.company_id = c.id AND x.user_type = 'staff' AND x.is_active) AS staff,
      (SELECT email FROM users x WHERE x.company_id = c.id AND x.user_type = 'admin' ORDER BY x.created_at LIMIT 1) AS owner_email,
      (SELECT max(last_login_at) FROM users x WHERE x.company_id = c.id) AS last_login_at,
      (SELECT max(last_seen_at) FROM users x WHERE x.company_id = c.id) AS last_seen_at,
      (SELECT min(email_verified_at) FROM users x WHERE x.company_id = c.id AND x.user_type = 'admin') AS email_verified_at,
      (SELECT count(*)::int FROM company_events e WHERE e.company_id = c.id AND e.type = 'login') AS logins,
      (SELECT count(*)::int FROM company_events e WHERE e.company_id = c.id AND e.type LIKE 'first_%') AS milestones,
      c.signup_country, c.signup_source,
      (SELECT count(*)::int FROM sms_logs x WHERE x.company_id = c.id AND x.created_at > now() - interval '30 days' AND x.status = 'sent') AS sms_30d
    FROM companies c LEFT JOIN company_subscriptions cs ON cs.company_id = c.id LEFT JOIN saas_plans p ON p.id = cs.plan_id LEFT JOIN sms_wallets w ON w.company_id = c.id
    WHERE (${search ? sql`c.name ILIKE ${'%' + search + '%'} OR c.code ILIKE ${'%' + search + '%'}` : sql`true`})
      AND (${status ? (status === 'self_hosted' ? sql`cs.company_id IS NULL` : sql`cs.status = ${status}`) : sql`true`})
    ORDER BY c.created_at DESC`));
  res.json(list);
}));

router.get('/companies/:id', wrap(async (req, res) => {
  const company = await db.query.companies.findFirst({ where: eq(companies.id, req.params.id) });
  if (!company) throw notFound('Company');
  const state = await companyState(company.id);
  const [wallet, admins, orders, ledger] = await Promise.all([
    getWallet(company.id),
    db.select({ id: users.id, name: users.name, email: users.email, mobile: users.mobile, isActive: users.isActive, lastLoginAt: users.lastLoginAt, lastSeenAt: users.lastSeenAt, emailVerifiedAt: users.emailVerifiedAt }).from(users).where(and(eq(users.companyId, company.id), eq(users.userType, 'admin'))),
    db.query.billingOrders.findMany({ where: eq(billingOrders.companyId, company.id), with: { plan: true }, orderBy: [desc(billingOrders.createdAt)], limit: 30 }),
    db.query.smsLedger.findMany({ where: eq(smsLedger.companyId, company.id), orderBy: [desc(smsLedger.createdAt)], limit: 30 }),
  ]);
  const events = await listEvents(company.id);
  res.json({ company, ...state, wallet, admins, orders, ledger, events });
}));

router.get('/companies/:id/events', wrap(async (req, res) => res.json(await listEvents(req.params.id, { limit: Math.min(1000, Number(req.query.limit) || 300) }))));

// CSV of the companies list (same filters)
router.get('/companies.csv', wrap(async (req, res) => {
  const list = rows(await db.execute(sql`SELECT c.name, c.code, c.created_at, c.signup_country, c.signup_source, cs.status, cs.trial_ends_at, p.name AS plan,
      (SELECT email FROM users x WHERE x.company_id = c.id AND x.user_type = 'admin' ORDER BY x.created_at LIMIT 1) AS owner_email,
      (SELECT mobile FROM users x WHERE x.company_id = c.id AND x.user_type = 'admin' ORDER BY x.created_at LIMIT 1) AS owner_mobile,
      (SELECT min(email_verified_at) FROM users x WHERE x.company_id = c.id AND x.user_type = 'admin') AS email_verified_at,
      (SELECT max(last_seen_at) FROM users x WHERE x.company_id = c.id) AS last_seen_at,
      (SELECT count(*)::int FROM company_events e WHERE e.company_id = c.id AND e.type = 'login') AS logins,
      (SELECT count(*)::int FROM compounds x WHERE x.company_id = c.id AND x.status = 'active') AS compounds,
      (SELECT count(*)::int FROM vehicles x WHERE x.company_id = c.id AND x.status = 'active') AS vehicles
    FROM companies c LEFT JOIN company_subscriptions cs ON cs.company_id = c.id LEFT JOIN saas_plans p ON p.id = cs.plan_id ORDER BY c.created_at DESC`));
  const cols = ['name', 'code', 'created_at', 'signup_country', 'signup_source', 'status', 'trial_ends_at', 'plan', 'owner_email', 'owner_mobile', 'email_verified_at', 'last_seen_at', 'logins', 'compounds', 'vehicles'];
  const esc = (v) => { const s = v == null ? '' : (v instanceof Date ? v.toISOString() : String(v)); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  res.setHeader('Content-Disposition', `attachment; filename="companies-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.type('text/csv').send('\ufeff' + [cols.join(','), ...list.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n'));
}));

// Put a company on a plan: trial, or an active paid period (manual activation / renewal), or change status
const subSchema = z.object({
  action: z.enum(['start_trial', 'activate', 'set_status', 'extend_trial', 'set_period_end', 'remove']),
  planId: z.string().uuid().optional().nullable(), cycle: z.enum(['monthly', 'yearly']).optional(),
  status: z.enum(['trial', 'active', 'past_due', 'suspended', 'cancelled']).optional(),
  days: z.coerce.number().int().min(1).max(3650).optional(), date: z.string().datetime().optional(), note: z.string().max(500).optional(),
});
router.put('/companies/:id/subscription', wrap(async (req, res) => {
  const body = subSchema.parse(req.body);
  const company = await db.query.companies.findFirst({ where: eq(companies.id, req.params.id) });
  if (!company) throw notFound('Company');
  let result;
  if (body.action === 'start_trial') result = await startSubscription(company.id, { planId: body.planId || null, trial: true, trialDays: body.days, note: body.note, userId: req.user.id });
  else if (body.action === 'activate') result = await activatePeriod(company.id, { planId: body.planId || undefined, cycle: body.cycle || 'monthly', userId: req.user.id, note: body.note });
  else if (body.action === 'set_status') { if (!body.status) throw validationFailed('status required'); result = await setSubscriptionStatus(company.id, body.status, { note: body.note }); }
  else if (body.action === 'extend_trial') {
    const sub = await db.query.companySubscriptions.findFirst({ where: eq(companySubscriptions.companyId, company.id) });
    if (!sub) throw notFound('Subscription');
    const base = sub.trialEndsAt && sub.trialEndsAt > new Date() ? sub.trialEndsAt : new Date();
    result = await setSubscriptionStatus(company.id, 'trial', { trialEndsAt: new Date(base.getTime() + (body.days || 7) * 86400000), note: body.note });
  } else if (body.action === 'set_period_end') { if (!body.date) throw validationFailed('date required'); result = await setSubscriptionStatus(company.id, 'active', { currentPeriodEnd: new Date(body.date), note: body.note }); }
  else if (body.action === 'remove') { await db.delete(companySubscriptions).where(eq(companySubscriptions.companyId, company.id)); result = null; } // back to self-hosted / unlimited
  if (body.planId !== undefined && body.action !== 'start_trial' && body.action !== 'activate' && body.action !== 'remove') await db.update(companySubscriptions).set({ planId: body.planId }).where(eq(companySubscriptions.companyId, company.id));
  await plog(req, 'subscription', 'company', company.id, body);
  recordEvent(req, company.id, body.action === 'start_trial' ? 'trial_started' : body.action === 'activate' ? 'subscription_activated' : body.action === 'extend_trial' ? 'trial_extended' : body.action === 'remove' ? 'subscription_removed' : 'subscription_status', { ...body, by: req.user.email || req.user.id });
  res.json({ subscription: result, state: await companyState(company.id) });
}));

// SMS credits: add (positive) or correct (negative)
router.post('/companies/:id/credits', wrap(async (req, res) => {
  const { amount, note } = z.object({ amount: z.coerce.number().int().min(-1000000).max(1000000), note: z.string().max(300).optional() }).parse(req.body);
  if (!amount) throw validationFailed('Amount cannot be zero');
  const w = await addCredits(req.params.id, amount, { kind: 'adjust', note: note || 'Manual adjustment by platform', userId: req.user.id });
  await plog(req, 'credits', 'company', req.params.id, { amount, note });
  recordEvent(req, req.params.id, 'credits_added', req.body);
  res.json(w);
}));

// Support access: a token for the company's first Super Admin (audited on both sides)
router.post('/companies/:id/impersonate', wrap(async (req, res) => {
  const u = await db.query.users.findFirst({ where: and(eq(users.companyId, req.params.id), eq(users.userType, 'admin'), eq(users.isActive, true)), with: { role: true }, orderBy: [asc(users.createdAt)] });
  if (!u) throw notFound('Admin user');
  await plog(req, 'impersonate', 'company', req.params.id, { asUser: u.email });
  recordEvent(req, req.params.id, 'impersonated', { asUser: u.email, by: req.user.email || req.user.id });
  await db.insert(auditLogs).values({ companyId: u.companyId, userId: u.id, actorType: 'system', action: 'platform.support_access', entityType: 'user', entityId: u.id, after: { by: req.user.email } });
  res.json({ token: signToken(u), user: { id: u.id, name: u.name, email: u.email } });
}));

// ───────────────────────── Plans ─────────────────────────
const planSchema = z.object({
  name: z.string().min(1).max(100), nameAr: z.string().max(100).optional().nullable(), description: z.string().max(1000).optional().nullable(), descriptionAr: z.string().max(1000).optional().nullable(),
  priceMonthly: z.coerce.number().min(0), priceYearly: z.coerce.number().min(0).optional().nullable(),
  maxCompounds: z.coerce.number().int().min(0).optional().nullable(), maxVehicles: z.coerce.number().int().min(0).optional().nullable(),
  maxAdmins: z.coerce.number().int().min(0).optional().nullable(), maxStaff: z.coerce.number().int().min(0).optional().nullable(),
  smsMonthly: z.coerce.number().int().min(0).default(0), isActive: z.boolean().optional(), isPublic: z.boolean().optional(), sortOrder: z.coerce.number().int().optional(),
});
const nullIfZeroUnlimited = (b) => ({ ...b, priceMonthly: String(b.priceMonthly), priceYearly: b.priceYearly == null ? null : String(b.priceYearly) });
router.get('/plans', wrap(async (_req, res) => {
  const list = await listPlans({ activeOnly: false });
  const counts = rows(await db.execute(sql`SELECT plan_id, count(*)::int AS n FROM company_subscriptions GROUP BY plan_id`));
  res.json(list.map((p) => ({ ...p, companies: counts.find((c) => c.plan_id === p.id)?.n || 0 })));
}));
router.post('/plans', wrap(async (req, res) => {
  const [row] = await db.insert(saasPlans).values(nullIfZeroUnlimited(planSchema.parse(req.body))).returning();
  await plog(req, 'plan_create', 'saas_plan', row.id, row); res.status(201).json(row);
}));
router.put('/plans/:id', wrap(async (req, res) => {
  const [row] = await db.update(saasPlans).set({ ...nullIfZeroUnlimited(planSchema.partial().parse(req.body)), updatedAt: new Date() }).where(eq(saasPlans.id, req.params.id)).returning();
  if (!row) throw notFound('Plan');
  await plog(req, 'plan_update', 'saas_plan', row.id, row); res.json(row);
}));
router.delete('/plans/:id', wrap(async (req, res) => {
  const inUse = await db.query.companySubscriptions.findFirst({ where: eq(companySubscriptions.planId, req.params.id) });
  if (inUse) throw conflict('Plan is used by companies – deactivate it instead');
  await db.delete(saasPlans).where(eq(saasPlans.id, req.params.id));
  await plog(req, 'plan_delete', 'saas_plan', req.params.id); res.json({ ok: true });
}));

// ───────────────────────── SMS price tiers (slab pricing) ─────────────────────────
router.get('/sms-tiers', wrap(async (_req, res) => res.json(await priceTiers())));
router.put('/sms-tiers', wrap(async (req, res) => {
  const tiers = z.array(z.object({ minQty: z.coerce.number().int().min(1), maxQty: z.coerce.number().int().min(1).optional().nullable(), unitPrice: z.coerce.number().min(0) })).parse(req.body);
  const sorted = [...tiers].sort((a, b) => a.minQty - b.minQty);
  for (let i = 0; i < sorted.length; i++) {
    const t = sorted[i];
    if (t.maxQty != null && t.maxQty < t.minQty) throw validationFailed(`Tier ${i + 1}: "to" must be ≥ "from"`);
    if (i > 0 && (sorted[i - 1].maxQty == null || t.minQty <= sorted[i - 1].maxQty)) throw validationFailed(`Tier ${i + 1} overlaps the previous one`);
  }
  await db.transaction(async (t) => { await t.delete(smsPriceTiers); if (sorted.length) await t.insert(smsPriceTiers).values(sorted.map((x) => ({ minQty: x.minQty, maxQty: x.maxQty ?? null, unitPrice: String(x.unitPrice) }))); });
  await plog(req, 'sms_tiers', 'sms_price_tiers', null, sorted);
  res.json(await priceTiers());
}));
router.get('/sms-quote', wrap(async (req, res) => res.json(await quoteSms(Number(req.query.qty || 0)))));

// ───────────────────────── Orders ─────────────────────────
router.get('/orders', wrap(async (req, res) => {
  const { status } = req.query;
  const list = await db.query.billingOrders.findMany({ where: status ? eq(billingOrders.status, status) : undefined, with: { plan: true, company: true }, orderBy: [desc(billingOrders.createdAt)], limit: 200 });
  res.json(list);
}));
router.get('/orders/:id/receipt', wrap(async (req, res) => {
  const row = await db.query.billingOrders.findFirst({ where: eq(billingOrders.id, req.params.id) });
  if (!row?.receiptPath) throw notFound('Receipt');
  await sendStored(res, row.receiptPath, row.receiptPath.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
}));
router.post('/orders/:id/approve', wrap(async (req, res) => {
  const { note } = z.object({ note: z.string().max(300).optional() }).parse(req.body || {});
  const result = await db.transaction(async (t) => {
    const [o] = rows(await t.execute(sql`SELECT * FROM billing_orders WHERE id = ${req.params.id} FOR UPDATE`));
    if (!o) throw notFound('Order');
    if (o.status !== 'pending') throw conflict(`Order already ${o.status}`);
    if (o.type === 'plan') await activatePeriod(o.company_id, { planId: o.plan_id, cycle: o.billing_cycle || 'monthly', userId: req.user.id }, t);
    else await addCredits(o.company_id, o.sms_qty, { kind: 'purchase', refType: 'billing_order', refId: o.id, note: `SMS bundle ${o.sms_qty} (${o.order_code})`, userId: req.user.id }, t);
    const [row] = await t.update(billingOrders).set({ status: 'approved', reviewedBy: req.user.id, reviewedAt: new Date(), reviewNote: note || null }).where(eq(billingOrders.id, o.id)).returning();
    return row;
  });
  await plog(req, 'order_approve', 'billing_order', result.id, { companyId: result.companyId, type: result.type, amount: result.amount });
  recordEvent(req, result.companyId, 'order_approved', { type: result.type, amount: result.amount });
  await db.insert(schema.notifications).values({ companyId: result.companyId, type: 'billing.order_approved', title: result.type === 'plan' ? 'Your plan payment was approved' : `${result.smsQty} SMS credits were added`, body: null, entityType: 'billing', entityId: result.id, targetUserId: null });
  res.json(result);
}));
router.post('/orders/:id/reject', wrap(async (req, res) => {
  const { note } = z.object({ note: z.string().min(1).max(300) }).parse(req.body);
  const [row] = await db.update(billingOrders).set({ status: 'rejected', reviewedBy: req.user.id, reviewedAt: new Date(), reviewNote: note }).where(and(eq(billingOrders.id, req.params.id), eq(billingOrders.status, 'pending'))).returning();
  if (!row) throw notFound('Pending order');
  await plog(req, 'order_reject', 'billing_order', row.id, { note });
  recordEvent(req, row.companyId, 'order_rejected', { note });
  await db.insert(schema.notifications).values({ companyId: row.companyId, type: 'billing.order_rejected', title: 'Your payment could not be confirmed', body: note, entityType: 'billing', entityId: row.id, targetUserId: null });
  res.json(row);
}));

// ───────────────────────── Platform settings ─────────────────────────
// Secrets are never echoed back to the browser; the UI shows a mask and sends it back unchanged when untouched.
const MASK = '••••••••';
const SECRET_FIELDS = [['sms', 'password'], ['sms', 'apiKey'], ['email', 'password'], ['email', 'apiKey'], ['platform', 'turnstileSecret']];
router.get('/settings', wrap(async (_req, res) => {
  const out = {};
  for (const k of Object.keys(PLATFORM_DEFAULTS)) out[k] = await getPlatformSetting(k);
  for (const [k, f] of SECRET_FIELDS) if (out[k]?.[f]) out[k][f] = MASK;
  res.json(out);
}));
router.put('/settings/:key', wrap(async (req, res) => {
  const key = req.params.key;
  if (!PLATFORM_DEFAULTS[key]) throw notFound('Setting');
  const before = await getPlatformSetting(key);
  const value = { ...req.body };
  for (const [k, f] of SECRET_FIELDS) if (k === key && typeof value[f] === 'string' && value[f].startsWith('••••')) value[f] = before[f]; // mask echoed back → keep stored secret
  if (key === 'sms') value.configured = smsConfigured({ ...before, ...value });
  if (key === 'email') value.configured = emailConfigured({ ...before, ...value });
  const saved = await setPlatformSetting(key, value);
  await plog(req, 'settings', 'platform_settings', null, { key });
  const out = { ...saved }; for (const [k, f] of SECRET_FIELDS) if (k === key && out[f]) out[f] = MASK;
  res.json(out);
}));
router.post('/settings/email/test', wrap(async (req, res) => {
  const { to } = z.object({ to: z.string().email() }).parse(req.body);
  const cfg = await getPlatformSetting('email');
  const v = await verifyEmail(cfg); if (!v.ok) return res.json(v);
  res.json(await sendEmail(null, { to, subject: 'Platform email test', text: 'Platform SMTP works.' }));
}));
router.post('/settings/sms/test', wrap(async (req, res) => {
  const { mobile } = z.object({ mobile: z.string().min(6) }).parse(req.body);
  // sent on behalf of the platform admin's own company so it is logged somewhere sensible
  res.json(await sendSms(req.companyId, { to: mobile, body: 'Platform SMS test / اختبار رسائل المنصة' }));
}));

export default router;
