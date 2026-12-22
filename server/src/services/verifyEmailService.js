// Sign-up email verification: a link valid 24h; the account is blocked (403 EMAIL_UNVERIFIED) until it is clicked.
// Only enforced when the platform has outgoing email configured — otherwise sign-ups are verified immediately.
import crypto from 'node:crypto';
import { and, eq, isNull, gt, desc } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import { sendEmail, emailConfigured } from './emailService.js';
import { getPlatformSetting } from './saasService.js';
import { portalBaseUrl } from './renewalLinkService.js';

const { users, emailVerifications, companies } = schema;
const hash = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');

export async function verificationRequired() { return emailConfigured(await getPlatformSetting('email')); }

/** True when this user may use the app: verified, not an admin, self-hosted company, or verification not enforced. */
export async function isEffectivelyVerified(user) {
  if (!user || user.emailVerifiedAt || user.emailVerified === true) return true;
  if (user.userType !== 'admin') return true;
  const { companyState } = await import('./saasService.js');
  const st = await companyState(user.companyId);
  if (!st.saas) return true;
  return !(await verificationRequired());
}

export async function sendVerification(userId) {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user || user.emailVerifiedAt) return { ok: true, skipped: true };
  const recent = await db.query.emailVerifications.findFirst({ where: and(eq(emailVerifications.userId, userId), gt(emailVerifications.createdAt, new Date(Date.now() - 60 * 1000))) });
  if (recent) return { ok: false, error: 'COOLDOWN' };
  const token = crypto.randomBytes(32).toString('base64url');
  await db.insert(emailVerifications).values({ userId, tokenHash: hash(token), expiresAt: new Date(Date.now() + 24 * 3600 * 1000) });
  const company = await db.query.companies.findFirst({ where: eq(companies.id, user.companyId) });
  const platform = await getPlatformSetting('platform');
  const lang = company?.language || 'ar';
  const name = (lang === 'ar' && platform.nameAr) || platform.name;
  const link = `${await portalBaseUrl(user.companyId)}/verify-email/${token}`;
  const subject = lang === 'ar' ? `${name} — أكّد بريدك الإلكتروني` : `${name} — confirm your email`;
  const body = lang === 'ar'
    ? `<p>أهلاً ${user.name}،</p><p>اضغط الزر لتأكيد بريدك وتفعيل حساب <b>${company?.name}</b>. الرابط صالح 24 ساعة.</p>`
    : `<p>Hello ${user.name},</p><p>Click the button to confirm your email and activate <b>${company?.name}</b>. The link is valid for 24 hours.</p>`;
  const btn = lang === 'ar' ? 'تأكيد البريد' : 'Confirm email';
  const html = `<div dir="${lang === 'ar' ? 'rtl' : 'ltr'}" style="font-family:Arial,sans-serif;font-size:15px;color:#0f172a;line-height:1.7;max-width:560px">${body}<p style="margin:20px 0"><a href="${link}" style="background:#0f2443;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:bold;display:inline-block">${btn}</a></p><p style="font-size:13px;color:#64748b"><a href="${link}">${link}</a></p><p style="font-size:13px;color:#64748b">${name}</p></div>`;
  return sendEmail(null, { to: user.email, subject, html, text: `${btn}: ${link}` });
}

export async function confirmVerification(token) {
  if (!token || token.length < 20) return null;
  const row = await db.query.emailVerifications.findFirst({ where: and(eq(emailVerifications.tokenHash, hash(token)), isNull(emailVerifications.usedAt)), orderBy: [desc(emailVerifications.createdAt)] });
  if (!row || row.expiresAt < new Date()) return null;
  await db.update(emailVerifications).set({ usedAt: new Date() }).where(eq(emailVerifications.id, row.id));
  const [user] = await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, row.userId)).returning();
  return user;
}
