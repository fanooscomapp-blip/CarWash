/**
 * SaaS layer: platform settings, plans with numeric limits, per-company subscription state (trial → active → past_due →
 * suspended), usage counters and the SMS credit wallet (monthly plan credits + purchased credits, slab-priced bundles).
 *
 * Companies WITHOUT a company_subscriptions row are "self-hosted": unlimited, no wallet, SMS via their own provider
 * settings. That keeps classic installs working untouched; SaaS sign-ups always get a row.
 */
import { and, eq, sql, asc, desc } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import { AppError } from '../lib/errors.js';
import { notifyAdmins } from './notificationService.js';

const { platformSettings, saasPlans, companySubscriptions, smsWallets, smsLedger, smsPriceTiers, companies, users, compounds, vehicles } = schema;
const rows = (r) => r.rows || r;

// ───────────────────────── Platform settings ─────────────────────────
export const PLATFORM_DEFAULTS = {
  platform: {
    name: 'TalentLink Service', nameAr: 'تالنت لينك سيرفس', baseUrl: '', supportEmail: '', supportPhone: '', supportWhatsapp: '',
    signupEnabled: true, trialDays: 14, trialPlanId: null, trialSms: 30, currency: 'EGP',
    graceDays: 7,          // past_due → suspended after this many days
    turnstileSiteKey: '', turnstileSecret: '', // optional Cloudflare Turnstile on the sign-up form
    fbPixelId: '4150775848560040', // Meta (Facebook) Pixel, loaded on the public marketing pages only
    notifyEmail: '', // operator inbox for sign-up / verification notifications (falls back to supportEmail)
    lowSmsPercent: 20,     // low-balance alert threshold (% of monthly plan credits, min 10 credits)
    payment: { method: 'instapay', instapayAddress: '', instapayName: '', instapayLink: '', instructions: '', instructionsAr: '' },
    terms: '', termsAr: '', privacy: '', privacyAr: '',
  },
  // When configured, every SaaS company's SMS/email go through the platform's provider (tenants never see provider settings)
  sms: { provider: 'none', username: '', password: '', senderId: '', environment: 'live', apiUrl: '', apiKey: '', defaultLang: 'ar', otpTemplate: '', otpApiUrl: '', configured: false },
  email: { provider: 'smtp', apiKey: '', host: '', port: 587, secure: false, user: '', password: '', from: '', fromName: '', configured: false },
};

export async function getPlatformSetting(key) {
  const row = await db.query.platformSettings.findFirst({ where: eq(platformSettings.key, key) });
  const def = PLATFORM_DEFAULTS[key] || {};
  return row ? { ...def, ...row.value } : def;
}
export async function setPlatformSetting(key, value) {
  const merged = { ...(await getPlatformSetting(key)), ...value };
  await db.insert(platformSettings).values({ key, value: merged }).onConflictDoUpdate({ target: platformSettings.key, set: { value: merged, updatedAt: new Date() } });
  return merged;
}

// ───────────────────────── Subscription state ─────────────────────────
export const LIMIT_KEYS = { compounds: 'maxCompounds', vehicles: 'maxVehicles', admins: 'maxAdmins', staff: 'maxStaff' };

export async function usageOf(companyId) {
  const [u] = rows(await db.execute(sql`SELECT
      (SELECT count(*)::int FROM compounds WHERE company_id = ${companyId} AND status = 'active') AS compounds,
      (SELECT count(*)::int FROM vehicles WHERE company_id = ${companyId} AND status = 'active') AS vehicles,
      (SELECT count(*)::int FROM users WHERE company_id = ${companyId} AND user_type = 'admin' AND is_active = true) AS admins,
      (SELECT count(*)::int FROM users WHERE company_id = ${companyId} AND user_type = 'staff' AND is_active = true) AS staff`));
  return u;
}

/** Effective state for a company: { saas:false } for self-hosted; otherwise plan, subscription, derived status, usage. */
export async function companyState(companyId) {
  const sub = await db.query.companySubscriptions.findFirst({ where: eq(companySubscriptions.companyId, companyId), with: { plan: true } });
  if (!sub) return { saas: false, status: 'unlimited', readOnly: false, plan: null, subscription: null, usage: await usageOf(companyId), limits: {} };
  const platform = await getPlatformSetting('platform');
  const now = new Date();
  let status = sub.status;
  let daysLeft = null;
  if (status === 'trial') {
    daysLeft = sub.trialEndsAt ? Math.ceil((sub.trialEndsAt - now) / 86400000) : null;
    if (daysLeft !== null && daysLeft < 0) status = 'trial_expired';
  } else if (status === 'active' && sub.currentPeriodEnd && sub.currentPeriodEnd < now) {
    status = 'past_due';
    daysLeft = -Math.ceil((now - sub.currentPeriodEnd) / 86400000);
    if (now - sub.currentPeriodEnd > (platform.graceDays || 7) * 86400000) status = 'suspended';
  } else if (status === 'active' && sub.currentPeriodEnd) {
    daysLeft = Math.ceil((sub.currentPeriodEnd - now) / 86400000);
  }
  const readOnly = ['trial_expired', 'suspended', 'cancelled'].includes(status);
  const plan = sub.plan;
  const limits = plan ? { compounds: plan.maxCompounds, vehicles: plan.maxVehicles, admins: plan.maxAdmins, staff: plan.maxStaff, smsMonthly: plan.smsMonthly } : {};
  return { saas: true, status, readOnly, daysLeft, plan, subscription: sub, usage: await usageOf(companyId), limits, graceDays: platform.graceDays || 7 };
}

/** Throws 402 LIMIT_REACHED when adding `adding` more of `resource` would exceed the plan. Self-hosted companies: no-op. */
export async function assertLimit(companyId, resource, adding = 1) {
  const st = await companyState(companyId);
  if (!st.saas) return st;
  if (st.readOnly) throw new AppError(402, 'SUBSCRIPTION_INACTIVE', 'Your subscription is not active. Renew it from Billing to continue.', { status: st.status });
  const limit = st.limits[resource];
  if (limit == null) return st;
  const current = st.usage[resource] || 0;
  if (current + adding > limit) {
    throw new AppError(402, 'LIMIT_REACHED', `Your plan allows ${limit} ${resource}. Upgrade your plan to add more.`, { resource, limit, current, plan: st.plan?.name });
  }
  return st;
}

/** Writes are refused while the subscription is inactive (read-only mode). */
export async function assertWritable(companyId) {
  const st = await companyState(companyId);
  if (st.saas && st.readOnly) throw new AppError(402, 'SUBSCRIPTION_INACTIVE', 'Your subscription is not active. Renew it from Billing to continue.', { status: st.status });
  return st;
}

/** Start a company on a plan (trial by default). Creates the wallet with the plan's monthly credits (+ trial bonus). */
export async function startSubscription(companyId, { planId, trial = true, trialDays, cycle = 'monthly', note, userId } = {}, tx = db) {
  const platform = await getPlatformSetting('platform');
  const plan = planId ? await tx.query.saasPlans.findFirst({ where: eq(saasPlans.id, planId) }) : null;
  const now = new Date();
  const days = trialDays ?? platform.trialDays ?? 14;
  const values = trial
    ? { companyId, planId: plan?.id || null, status: 'trial', billingCycle: cycle, trialEndsAt: new Date(now.getTime() + days * 86400000), currentPeriodStart: now, currentPeriodEnd: null, note: note || null }
    : { companyId, planId: plan?.id || null, status: 'active', billingCycle: cycle, trialEndsAt: null, currentPeriodStart: now, currentPeriodEnd: addMonths(now, cycle === 'yearly' ? 12 : 1), note: note || null };
  await tx.insert(companySubscriptions).values(values).onConflictDoUpdate({ target: companySubscriptions.companyId, set: { ...values, updatedAt: now } });
  const monthly = plan?.smsMonthly || 0;
  const bonus = trial ? (platform.trialSms || 0) : 0;
  await tx.insert(smsWallets).values({ companyId, planBalance: monthly, planResetAt: nextResetDate(now), purchasedBalance: bonus })
    .onConflictDoUpdate({ target: smsWallets.companyId, set: { planBalance: monthly, planResetAt: nextResetDate(now), updatedAt: now } });
  const w = await tx.query.smsWallets.findFirst({ where: eq(smsWallets.companyId, companyId) });
  if (monthly) await tx.insert(smsLedger).values({ companyId, kind: 'plan_grant', amount: monthly, planAfter: w.planBalance, purchasedAfter: w.purchasedBalance, note: `Plan credits (${plan.name})`, userId: userId || null });
  if (bonus) await tx.insert(smsLedger).values({ companyId, kind: 'adjust', amount: bonus, planAfter: w.planBalance, purchasedAfter: w.purchasedBalance, note: 'Free trial SMS', userId: userId || null });
  return tx.query.companySubscriptions.findFirst({ where: eq(companySubscriptions.companyId, companyId), with: { plan: true } });
}

/** Activate / renew a paid period (after an approved plan order or manually by the platform admin). */
export async function activatePeriod(companyId, { planId, cycle = 'monthly', from, userId, note } = {}, tx = db) {
  const sub = await tx.query.companySubscriptions.findFirst({ where: eq(companySubscriptions.companyId, companyId) });
  const now = new Date();
  // Renewals extend from the current period end when it is still in the future (paying early never loses days)
  const base = from || (sub?.status === 'active' && sub.currentPeriodEnd && sub.currentPeriodEnd > now ? sub.currentPeriodEnd : now);
  const end = addMonths(base, cycle === 'yearly' ? 12 : 1);
  const newPlanId = planId || sub?.planId || null;
  const planChanged = sub && newPlanId !== sub.planId;
  const values = { companyId, planId: newPlanId, status: 'active', billingCycle: cycle, trialEndsAt: null, currentPeriodStart: sub?.currentPeriodStart && sub.status === 'active' && !planChanged ? sub.currentPeriodStart : now, currentPeriodEnd: end, note: note ?? sub?.note ?? null, updatedAt: now };
  await tx.insert(companySubscriptions).values(values).onConflictDoUpdate({ target: companySubscriptions.companyId, set: values });
  // Plan change (or first activation) grants the new plan's monthly credits now
  if (planChanged || !sub || sub.status !== 'active') {
    const plan = newPlanId ? await tx.query.saasPlans.findFirst({ where: eq(saasPlans.id, newPlanId) }) : null;
    await grantPlanCredits(companyId, plan, { userId, tx });
  }
  return tx.query.companySubscriptions.findFirst({ where: eq(companySubscriptions.companyId, companyId), with: { plan: true } });
}

export async function setSubscriptionStatus(companyId, status, { userId, note, trialEndsAt, currentPeriodEnd } = {}) {
  const set = { status, updatedAt: new Date() };
  if (note !== undefined) set.note = note;
  if (trialEndsAt !== undefined) set.trialEndsAt = trialEndsAt;
  if (currentPeriodEnd !== undefined) set.currentPeriodEnd = currentPeriodEnd;
  await db.update(companySubscriptions).set(set).where(eq(companySubscriptions.companyId, companyId));
  return db.query.companySubscriptions.findFirst({ where: eq(companySubscriptions.companyId, companyId), with: { plan: true } });
}

// ───────────────────────── SMS wallet ─────────────────────────
/** SMS parts a text needs: GSM-7 alphabet → 160 (153 per part when concatenated); anything else (Arabic) → UCS-2 70/67. */
export function segmentsOf(text) {
  const s = String(text || '');
  if (!s.length) return 1;
  // eslint-disable-next-line no-control-regex
  const gsm = /^[\x00-\x7F£¥èéùìòÇØøÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ¤¡ÄÖÑÜ§¿äöñüà€]*$/.test(s);
  if (gsm) { const ext = (s.match(/[\^{}\\[~\]|€]/g) || []).length; const len = s.length + ext; return len <= 160 ? 1 : Math.ceil(len / 153); }
  return s.length <= 70 ? 1 : Math.ceil(s.length / 67);
}

function nextResetDate(from) { const d = new Date(from); d.setMonth(d.getMonth() + 1); return d.toISOString().slice(0, 10); }
function addMonths(from, n) { const d = new Date(from); d.setMonth(d.getMonth() + n); return d; }

async function grantPlanCredits(companyId, plan, { userId, tx = db } = {}) {
  const monthly = plan?.smsMonthly || 0;
  const now = new Date();
  await tx.insert(smsWallets).values({ companyId, planBalance: monthly, planResetAt: nextResetDate(now), purchasedBalance: 0 })
    .onConflictDoUpdate({ target: smsWallets.companyId, set: { planBalance: monthly, planResetAt: nextResetDate(now), lowAlertAt: null, emptyAlertAt: null, updatedAt: now } });
  const w = await tx.query.smsWallets.findFirst({ where: eq(smsWallets.companyId, companyId) });
  await tx.insert(smsLedger).values({ companyId, kind: 'plan_grant', amount: monthly, planAfter: w.planBalance, purchasedAfter: w.purchasedBalance, note: plan ? `Plan credits (${plan.name})` : 'Plan credits', userId: userId || null });
  return w;
}

/** Wallet with the monthly reset applied (plan credits do not roll over). Null for self-hosted companies. */
export async function getWallet(companyId) {
  let w = await db.query.smsWallets.findFirst({ where: eq(smsWallets.companyId, companyId) });
  if (!w) return null;
  const today = new Date().toISOString().slice(0, 10);
  if (w.planResetAt && w.planResetAt <= today) {
    const sub = await db.query.companySubscriptions.findFirst({ where: eq(companySubscriptions.companyId, companyId), with: { plan: true } });
    const monthly = sub?.status === 'active' || sub?.status === 'trial' ? (sub.plan?.smsMonthly || 0) : 0;
    let next = w.planResetAt; while (next <= today) next = nextResetDate(next); // catch up if several months passed
    await db.update(smsWallets).set({ planBalance: monthly, planResetAt: next, lowAlertAt: null, emptyAlertAt: null, updatedAt: new Date() }).where(eq(smsWallets.companyId, companyId));
    w = await db.query.smsWallets.findFirst({ where: eq(smsWallets.companyId, companyId) });
    await db.insert(smsLedger).values({ companyId, kind: 'plan_grant', amount: monthly, planAfter: w.planBalance, purchasedAfter: w.purchasedBalance, note: 'Monthly plan credits' });
  }
  return { ...w, total: w.planBalance + w.purchasedBalance };
}

/** Reserve `n` credits for a message. Returns { ok, charged } — plan credits first, then purchased. */
export async function chargeSms(companyId, n, { refId, note } = {}) {
  const w = await getWallet(companyId);
  if (!w) return { ok: true, charged: 0, wallet: null }; // self-hosted: no wallet
  if (w.total < n) { await alertEmpty(companyId, w); return { ok: false, charged: 0, wallet: w }; }
  const fromPlan = Math.min(w.planBalance, n); const fromPurchased = n - fromPlan;
  const [after] = await db.update(smsWallets).set({ planBalance: sql`plan_balance - ${fromPlan}`, purchasedBalance: sql`purchased_balance - ${fromPurchased}`, updatedAt: new Date() })
    .where(and(eq(smsWallets.companyId, companyId), sql`plan_balance + purchased_balance >= ${n}`)).returning();
  if (!after) return { ok: false, charged: 0, wallet: w }; // raced to zero
  await db.insert(smsLedger).values({ companyId, kind: 'consume', amount: -n, planAfter: after.planBalance, purchasedAfter: after.purchasedBalance, refType: 'sms_log', refId: refId || null, note: note || null });
  await maybeAlertLow(companyId, after);
  return { ok: true, charged: n, wallet: after };
}

export async function refundSms(companyId, n, { refId, note } = {}) {
  if (!n) return;
  const [after] = await db.update(smsWallets).set({ purchasedBalance: sql`purchased_balance + ${n}`, updatedAt: new Date() }).where(eq(smsWallets.companyId, companyId)).returning();
  if (after) await db.insert(smsLedger).values({ companyId, kind: 'refund', amount: n, planAfter: after.planBalance, purchasedAfter: after.purchasedBalance, refType: 'sms_log', refId: refId || null, note: note || 'Provider rejected the message' });
}

/** Add purchased credits (approved order) or a manual adjustment (may be negative). */
export async function addCredits(companyId, n, { kind = 'purchase', refType, refId, note, userId } = {}, tx = db) {
  if (n >= 0) {
    await tx.insert(smsWallets).values({ companyId, planBalance: 0, purchasedBalance: n }).onConflictDoUpdate({ target: smsWallets.companyId, set: { purchasedBalance: sql`sms_wallets.purchased_balance + ${n}`, lowAlertAt: null, emptyAlertAt: null, updatedAt: new Date() } });
  } else {
    // Correction: take from purchased credits first, then from this month's plan credits; never below zero
    const cur = await tx.query.smsWallets.findFirst({ where: eq(smsWallets.companyId, companyId) });
    if (!cur) return null;
    const take = Math.min(-n, cur.purchasedBalance + cur.planBalance);
    const fromPurchased = Math.min(cur.purchasedBalance, take); const fromPlan = take - fromPurchased;
    n = -take;
    await tx.update(smsWallets).set({ purchasedBalance: cur.purchasedBalance - fromPurchased, planBalance: cur.planBalance - fromPlan, updatedAt: new Date() }).where(eq(smsWallets.companyId, companyId));
  }
  const w = await tx.query.smsWallets.findFirst({ where: eq(smsWallets.companyId, companyId) });
  await tx.insert(smsLedger).values({ companyId, kind, amount: n, planAfter: w.planBalance, purchasedAfter: w.purchasedBalance, refType: refType || null, refId: refId || null, note: note || null, userId: userId || null });
  return w;
}

async function maybeAlertLow(companyId, w) {
  const sub = await db.query.companySubscriptions.findFirst({ where: eq(companySubscriptions.companyId, companyId), with: { plan: true } });
  const platform = await getPlatformSetting('platform');
  const monthly = sub?.plan?.smsMonthly || 0;
  const threshold = Math.max(10, Math.round((monthly * (platform.lowSmsPercent || 20)) / 100));
  const total = w.planBalance + w.purchasedBalance;
  if (total > 0 && total <= threshold && !w.lowAlertAt) {
    await db.update(smsWallets).set({ lowAlertAt: new Date() }).where(eq(smsWallets.companyId, companyId));
    await notifyAdmins(companyId, { type: 'sms.low_balance', title: `SMS credits running low: ${total} left`, body: 'Buy an SMS bundle from Billing so reminders and login codes keep going out.', entityType: 'billing' });
  }
}
async function alertEmpty(companyId, w) {
  if (w.emptyAlertAt && Date.now() - new Date(w.emptyAlertAt).getTime() < 86400000) return; // once a day
  await db.update(smsWallets).set({ emptyAlertAt: new Date() }).where(eq(smsWallets.companyId, companyId));
  await notifyAdmins(companyId, { type: 'sms.no_credit', title: 'SMS not sent: no credits left', body: 'Messages are being skipped. Buy an SMS bundle from Billing.', entityType: 'billing' });
}

// ───────────────────────── Slab pricing ─────────────────────────
export async function priceTiers() {
  return db.select().from(smsPriceTiers).orderBy(asc(smsPriceTiers.minQty));
}
/** Option (a): the tier that contains the quantity prices the whole order. */
export async function quoteSms(qty) {
  const tiers = await priceTiers();
  const tier = tiers.find((t) => qty >= t.minQty && (t.maxQty == null || qty <= t.maxQty));
  if (!tier) return { qty, unitPrice: null, amount: null, tier: null, tiers };
  const unit = Number(tier.unitPrice);
  return { qty, unitPrice: unit, amount: Math.round(qty * unit * 100) / 100, tier, tiers };
}

// ───────────────────────── Sweeps (called by automation) ─────────────────────────
/** Mark expired paid periods past grace as suspended, and expired trials as trial_expired (status stays 'trial' – derived). */
export async function sweepSubscriptions() {
  const platform = await getPlatformSetting('platform');
  const r = rows(await db.execute(sql`UPDATE company_subscriptions SET status = 'suspended', updated_at = now()
    WHERE status IN ('active','past_due') AND current_period_end IS NOT NULL AND current_period_end < now() - (${platform.graceDays || 7} || ' days')::interval RETURNING company_id`));
  for (const x of r) await db.insert(schema.companyEvents).values({ companyId: x.company_id, type: 'subscription_status', meta: { status: 'suspended', auto: true } }).catch(() => {});
  const p = rows(await db.execute(sql`UPDATE company_subscriptions SET status = 'past_due', updated_at = now()
    WHERE status = 'active' AND current_period_end IS NOT NULL AND current_period_end < now() RETURNING company_id`));
  return { suspended: r.length, pastDue: p.length };
}

export async function listPlans({ publicOnly = false, activeOnly = true } = {}) {
  return db.query.saasPlans.findMany({ where: and(activeOnly ? eq(saasPlans.isActive, true) : undefined, publicOnly ? eq(saasPlans.isPublic, true) : undefined), orderBy: [asc(saasPlans.sortOrder), asc(saasPlans.priceMonthly)] });
}

export { addMonths, nextResetDate, desc, companies, users, compounds, vehicles };
