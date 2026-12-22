// Outgoing email. Two providers, chosen in Platform → Settings → Email:
//   - 'brevo': Brevo transactional API (HTTPS, api-key) — recommended on a VPS where port 25/587 may be blocked
//   - 'smtp':  any SMTP server via nodemailer (default when provider is not set)
import nodemailer from 'nodemailer';
import { getSetting } from './settingsService.js';
import { getPlatformSetting, companyState } from './saasService.js';

export function emailConfigured(cfg) {
  if (!cfg) return false;
  if (cfg.provider === 'brevo') return !!(cfg.apiKey && cfg.from);
  return !!(cfg.host && cfg.port && cfg.from);
}

const BREVO_URL = 'https://api.brevo.com/v3';
async function brevo(cfg, path, init = {}) {
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(BREVO_URL + path, { ...init, signal: ctl.signal, headers: { 'api-key': cfg.apiKey, accept: 'application/json', 'content-type': 'application/json', ...(init.headers || {}) } });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.message || body.code || `Brevo HTTP ${r.status}`);
    return body;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Brevo did not answer within 20s');
    if (e.message === 'fetch failed') throw new Error(`Cannot reach api.brevo.com from the server (${e.cause?.code || e.cause?.message || 'network'})`);
    throw e;
  } finally { clearTimeout(tm); }
}
async function sendViaBrevo(cfg, { to, subject, text, html }) {
  const list = (Array.isArray(to) ? to : String(to).split(',')).map((e) => ({ email: e.trim() })).filter((x) => x.email);
  const body = { sender: { email: cfg.from, name: cfg.fromName || undefined }, to: list, subject, textContent: text || undefined, htmlContent: html || undefined };
  if (!body.htmlContent && !body.textContent) body.textContent = ' ';
  const r = await brevo(cfg, '/smtp/email', { method: 'POST', body: JSON.stringify(body) });
  return r.messageId;
}

function transporter(cfg) {
  return nodemailer.createTransport({
    host: cfg.host, port: Number(cfg.port), secure: Number(cfg.port) === 465 || cfg.secure === true,
    auth: cfg.user ? { user: cfg.user, pass: cfg.password } : undefined,
    connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 20000,
  });
}

/** Sends one email. Returns { ok, messageId?, error? } — never throws. */
export async function effectiveEmailConfig(companyId) {
  const p = await getPlatformSetting('email');
  if (emailConfigured(p) || !companyId) return { ...p, managedByPlatform: true };
  const st = await companyState(companyId);
  if (st.saas) return { ...p, managedByPlatform: true };
  return getSetting(companyId, 'email'); // legacy fallback
}

/** companyId null → platform mail (signup/onboarding). */
export async function sendEmail(companyId, { to, subject, text, html }) {
  const cfg = await effectiveEmailConfig(companyId);
  if (!emailConfigured(cfg)) return { ok: false, error: 'EMAIL_NOT_CONFIGURED' };
  try {
    if (cfg.provider === 'brevo') return { ok: true, messageId: await sendViaBrevo(cfg, { to, subject, text, html }) };
    const info = await transporter(cfg).sendMail({ from: cfg.fromName ? `"${cfg.fromName}" <${cfg.from}>` : cfg.from, to, subject, text, html });
    return { ok: true, messageId: info.messageId };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

export async function verifyEmail(cfg) {
  if (!emailConfigured(cfg)) return { ok: false, error: 'EMAIL_NOT_CONFIGURED' };
  try {
    if (cfg.provider === 'brevo') {
      const acc = await brevo(cfg, '/account'); // validates the key
      const from = String(cfg.from).toLowerCase(); const domain = from.split('@')[1] || '';
      const [senders, domains] = await Promise.all([brevo(cfg, '/senders').catch(() => null), brevo(cfg, '/senders/domains').catch(() => null)]);
      const known = senders?.senders?.find((x) => x.email?.toLowerCase() === from);
      const authDomain = domains?.domains?.find((d) => d.domain_name?.toLowerCase() === domain && (d.authenticated || d.verified)); // an authenticated domain covers every address on it
      if (senders && !known && domains && !authDomain) return { ok: false, error: `Sender ${cfg.from} is not verified in Brevo: confirm it under Senders, or authenticate the domain ${domain}` };
      if (known && known.active === false && !authDomain) return { ok: false, error: `Sender ${cfg.from} exists in Brevo but is not confirmed yet` };
      return { ok: true, account: acc.email, plan: acc.plan?.[0]?.type, credits: acc.plan?.[0]?.credits };
    }
    await transporter(cfg).verify(); return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
}
