// Centralised SMS: template rendering, provider adapters, delivery log. Nothing is ever "simulated":
// when no provider is configured the message is logged with status not_configured and NOT marked sent.
import { and, eq, desc, sql } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import { getSetting } from './settingsService.js';
import { getPlatformSetting, companyState, segmentsOf, chargeSms, refundSms } from './saasService.js';
import { normalizeMobile } from '../lib/mobile.js';

const { smsTemplates, smsLogs, companies } = schema;

export function renderTemplate(body, vars) {
  return body.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : ''));
}

export async function getTemplate(companyId, key, lang) {
  const row = await db.query.smsTemplates.findFirst({ where: and(eq(smsTemplates.companyId, companyId), eq(smsTemplates.key, key), eq(smsTemplates.lang, lang), eq(smsTemplates.isActive, true)) })
    || await db.query.smsTemplates.findFirst({ where: and(eq(smsTemplates.companyId, companyId), eq(smsTemplates.key, key), eq(smsTemplates.isActive, true)) });
  return row;
}

// ───────────── Provider adapters ─────────────
// SMS Misr v2 HTTP API. Response JSON: { code: "1901", SMSID, Cost } – 1901 = success.
const SMSMISR_CODES = {
  1901: 'Success', 1902: 'Invalid request', 1903: 'Invalid username or password', 1904: 'Invalid sender', 1905: 'Invalid mobile number',
  1906: 'Insufficient credit', 1907: 'Server under updating', 1908: 'Invalid date & time format for DelayUntil', 1909: 'Invalid message', 1910: 'Invalid language', 1911: 'Text is too long', 1912: 'Invalid environment',
};
// SMS Misr OTP API: the verification text itself is a template pre-approved in the SMS Misr portal (Templates → OTP),
// identified by a token; we only send the code. Needed because the plain SMS gateway rejects free-text OTP messages.
const SMSMISR_OTP_CODES = {
  4901: 'Success', 4903: 'Invalid username or password', 4904: 'Invalid sender', 4905: 'Invalid mobile number', 4906: 'Insufficient credit',
  4907: 'Server under updating', 4908: 'Invalid OTP', 4909: 'Invalid template token', 4912: 'Invalid environment',
};
async function sendOtpViaSmsMisr(cfg, { to, code }) {
  const base = (cfg.otpApiUrl || 'https://smsmisr.com/api/OTP/').replace(/\/?$/, '/');
  const params = new URLSearchParams({ environment: cfg.environment === 'test' ? '2' : '1', username: cfg.username, password: cfg.password, sender: cfg.senderId, mobile: to.replace(/^\+/, ''), template: cfg.otpTemplate, otp: String(code) });
  const res = await fetch(`${base}?${params.toString()}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: params.toString(), signal: AbortSignal.timeout(15000) });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = { raw: text }; }
  const rc = String(json.code ?? json.Code ?? '');
  const ok = rc === '4901' || rc === '1901';
  return { ok, providerId: json.SMSID || json.smsid || null, response: { httpStatus: res.status, ...json, codeMeaning: SMSMISR_OTP_CODES[rc] || SMSMISR_CODES[rc] || undefined, via: 'smsmisr-otp', template: cfg.otpTemplate } };
}

async function sendViaSmsMisr(cfg, { to, body, lang }) {
  const base = (cfg.apiUrl || 'https://smsmisr.com/api/SMS/').replace(/\/?$/, '/');
  // 1 English, 2 Arabic, 3 Unicode – decided from the actual text, not the UI language
  const hasArabic = /[\u0600-\u06FF]/.test(body);
  const nonAscii = /[^\x00-\x7F]/.test(body);
  const language = hasArabic ? '2' : nonAscii ? '3' : '1';
  // Plain-English messages must be strictly GSM-safe: normalise typographic punctuation that gateways reject
  const msg = language === '1' ? body.replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\u2026/g, '...') : body;
  const params = new URLSearchParams({ environment: cfg.environment === 'test' ? '2' : '1', username: cfg.username, password: cfg.password, sender: cfg.senderId, mobile: to.replace(/^\+/, ''), language, message: msg });
  const res = await fetch(`${base}?${params.toString()}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: params.toString(), signal: AbortSignal.timeout(15000) });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = { raw: text }; }
  const code = String(json.code ?? json.Code ?? '');
  const ok = code === '1901';
  return { ok, providerId: json.SMSID || json.smsid || null, response: { httpStatus: res.status, ...json, codeMeaning: SMSMISR_CODES[code] || undefined, language, sentText: msg.slice(0, 80) } };
}

// Generic JSON webhook adapter: POST { to, message, sender } with Bearer token – lets any other gateway be wired without code changes.
async function sendViaGeneric(cfg, { to, body }) {
  const res = await fetch(cfg.apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` }, body: JSON.stringify({ to, message: body, sender: cfg.senderId }), signal: AbortSignal.timeout(15000) });
  const text = await res.text(); let json; try { json = JSON.parse(text); } catch { json = { raw: text }; }
  return { ok: res.ok, providerId: json.id || json.messageId || null, response: { httpStatus: res.status, ...json } };
}

/** SaaS companies send through the platform's provider when it is configured; otherwise (self-hosted) their own settings. */
export async function effectiveSmsConfig(companyId) {
  const p = await getPlatformSetting('sms');
  if (isConfigured(p)) return { ...p, managedByPlatform: true };
  const st = await companyState(companyId);
  if (st.saas) return { ...p, managedByPlatform: true };
  return getSetting(companyId, 'sms'); // legacy self-hosted install that never set platform providers
}

export function isConfigured(cfg) {
  if (cfg.provider === 'smsmisr') return !!(cfg.username && cfg.password && cfg.senderId);
  if (cfg.provider === 'generic') return !!(cfg.apiUrl && cfg.apiKey);
  return false;
}

/**
 * Send one SMS. Returns the sms_logs row. `templateKey` + `vars` renders a template; or pass `body` directly.
 */
export async function sendSms(companyId, { to, templateKey, vars = {}, body, lang, ownerId = null }) {
  const cfg = await effectiveSmsConfig(companyId);
  const language = lang || cfg.defaultLang || 'ar';
  let text = body;
  if (!text && templateKey) {
    const tpl = await getTemplate(companyId, templateKey, language);
    if (!tpl) throw new Error(`SMS template "${templateKey}" not found`);
    text = renderTemplate(tpl.body, vars);
  }
  const mobile = normalizeMobile(to);
  const segments = segmentsOf(text);
  const [log] = await db.insert(smsLogs).values({ companyId, toMobile: mobile, ownerId, templateKey: templateKey || null, body: text, status: 'queued', segments }).returning();

  // Demo / training owners never receive real messages (sample data, or owners the admin marked "no SMS")
  const blocked = await db.execute(sql`SELECT 1 FROM owners WHERE company_id = ${companyId} AND (is_demo = true OR sms_blocked = true) AND (${ownerId ? sql`id = ${ownerId} OR ` : sql``} mobile = ${mobile}) LIMIT 1`).then((r) => (r.rows || r).length > 0);
  if (blocked) { const [row] = await db.update(smsLogs).set({ status: 'skipped_demo', providerResponse: { reason: 'Training/demo owner – no SMS sent' } }).where(eq(smsLogs.id, log.id)).returning(); return row; }

  if (!isConfigured(cfg)) {
    const [row] = await db.update(smsLogs).set({ status: 'not_configured', providerResponse: { reason: 'SMS provider not configured in Settings → SMS' } }).where(eq(smsLogs.id, log.id)).returning();
    return row;
  }
  const useOtpApi = !!(templateKey === 'otp' && cfg.provider === 'smsmisr' && cfg.otpTemplate && vars?.Code);
  // SaaS wallet: reserve the credits first (plan credits, then purchased); refunded if the provider rejects the message
  const charge = await chargeSms(companyId, segments, { refId: log.id, note: templateKey || 'sms' });
  if (!charge.ok) {
    const [row] = await db.update(smsLogs).set({ status: 'no_credit', providerResponse: { reason: 'No SMS credits left – buy a bundle from Billing', needed: segments, balance: charge.wallet?.total ?? 0 } }).where(eq(smsLogs.id, log.id)).returning();
    return row;
  }
  try {
    const result = useOtpApi ? await sendOtpViaSmsMisr(cfg, { to: mobile, code: vars.Code })
      : cfg.provider === 'smsmisr' ? await sendViaSmsMisr(cfg, { to: mobile, body: text, lang: language }) : await sendViaGeneric(cfg, { to: mobile, body: text });
    if (!result.ok && charge.charged) await refundSms(companyId, charge.charged, { refId: log.id });
    const [row] = await db.update(smsLogs).set({ status: result.ok ? 'sent' : 'failed', charged: result.ok ? charge.charged : 0, sentAt: result.ok ? new Date() : null, providerResponse: { ...result.response, providerId: result.providerId } }).where(eq(smsLogs.id, log.id)).returning();
    return row;
  } catch (e) {
    if (charge.charged) await refundSms(companyId, charge.charged, { refId: log.id });
    const [row] = await db.update(smsLogs).set({ status: 'failed', charged: 0, providerResponse: { error: e.message, ...(useOtpApi ? { via: 'smsmisr-otp' } : {}) } }).where(eq(smsLogs.id, log.id)).returning();
    return row;
  }
}

export async function listSmsLogs(companyId, { status, limit = 50, offset = 0, search } = {}) {
  const where = and(eq(smsLogs.companyId, companyId), status ? eq(smsLogs.status, status) : undefined, search ? sql`(${smsLogs.toMobile} ILIKE ${'%' + search + '%'} OR ${smsLogs.body} ILIKE ${'%' + search + '%'})` : undefined);
  return db.select().from(smsLogs).where(where).orderBy(desc(smsLogs.createdAt)).limit(limit).offset(offset);
}

export async function companyName(companyId) {
  const c = await db.query.companies.findFirst({ where: eq(companies.id, companyId) });
  return c;
}
