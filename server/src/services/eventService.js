// Company activity log for the platform operator: who signed up from where, did they verify, when do they log in,
// and the "first time" milestones that show whether a trial account is actually being used.
// Country/city come from a local GeoIP database (no external calls); device from the User-Agent.
import geoip from 'geoip-lite';
import { UAParser } from 'ua-parser-js';
import { sql, eq, and, desc } from 'drizzle-orm';
import { db, schema } from '../db/index.js';

export const EVENT_TYPES = [
  'signup', 'email_verified', 'verification_resent', 'login', 'login_failed', 'password_reset_requested', 'password_reset',
  'first_compound', 'first_plan', 'first_staff', 'first_owner', 'first_subscription', 'first_wash', 'first_sms',
  'trial_started', 'trial_extended', 'trial_expired', 'subscription_activated', 'subscription_status', 'subscription_removed',
  'credits_added', 'order_submitted', 'order_approved', 'order_rejected', 'impersonated',
];

// audit action → first-time milestone (recorded once per company)
const FIRSTS = { 'compound.create': 'first_compound', 'plan.create': 'first_plan', 'staff.create': 'first_staff', 'owner.create': 'first_owner', 'registration.approve': 'first_owner', 'subscription.create': 'first_subscription', 'wash.complete': 'first_wash', 'wash.manual_record': 'first_wash', 'sms.send': 'first_sms' };

export function clientInfo(req, extra = {}) {
  const ip = (req?.ip || '').replace(/^::ffff:/, '');
  const geo = ip && !/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$)/.test(ip) ? geoip.lookup(ip) : null;
  const uaStr = req?.headers?.['user-agent'] || '';
  const ua = uaStr ? UAParser(uaStr) : null;
  const device = ua && (ua.browser?.name || ua.os?.name) ? [ua.browser?.name, ua.browser?.version?.split('.')[0], ua.os?.name && 'on', ua.os?.name, ua.os?.version, ua.device?.type ? `(${ua.device.type})` : ''].filter(Boolean).join(' ') : (uaStr ? uaStr.slice(0, 60) : null);
  const lang = String(req?.headers?.['accept-language'] || '').split(',')[0] || null;
  return { ip: ip || null, country: geo?.country || null, city: geo?.city || null, userAgent: uaStr.slice(0, 300) || null, device, lang, tz: extra.tz || req?.body?.tz || null };
}

export async function recordEvent(req, companyId, type, meta = null, { userId, tz, tx = db } = {}) {
  if (!companyId) return;
  try {
    const info = clientInfo(req, { tz });
    await tx.insert(schema.companyEvents).values({ companyId, userId: userId ?? req?.user?.id ?? null, type, ...info, meta });
  } catch (e) { console.warn('[events] failed', type, e.message); }
}

// Called from the audit helper: turn the first occurrence of key actions into milestones.
export async function milestoneFromAudit(req, companyId, action) {
  const type = FIRSTS[action];
  if (!type || !companyId) return;
  try {
    const exists = await db.query.companyEvents.findFirst({ where: and(eq(schema.companyEvents.companyId, companyId), eq(schema.companyEvents.type, type)) });
    if (!exists) await recordEvent(req, companyId, type, { action });
  } catch { /* best effort */ }
}

export async function listEvents(companyId, { limit = 300 } = {}) {
  return db.query.companyEvents.findMany({ where: eq(schema.companyEvents.companyId, companyId), orderBy: [desc(schema.companyEvents.at)], limit });
}

// Touch users.last_seen_at at most once per 5 minutes per user (called from the auth middleware).
const seen = new Map();
export function touchLastSeen(userId) {
  const now = Date.now(); const last = seen.get(userId) || 0;
  if (now - last < 5 * 60 * 1000) return;
  seen.set(userId, now);
  db.update(schema.users).set({ lastSeenAt: new Date() }).where(eq(schema.users.id, userId)).catch(() => {});
  if (seen.size > 5000) seen.clear();
}

export const rows = (r) => r.rows || r;
export const summarySql = (cid) => sql`
  (SELECT at FROM company_events e WHERE e.company_id = ${cid} AND e.type = 'email_verified' ORDER BY at LIMIT 1) AS email_verified_at,
  (SELECT count(*)::int FROM company_events e WHERE e.company_id = ${cid} AND e.type = 'login') AS logins,
  (SELECT max(last_seen_at) FROM users x WHERE x.company_id = ${cid}) AS last_seen_at`;
