// E-mails to the platform operator about the sign-up funnel: a new company signed up, a company verified its e-mail.
// Sent to platform.notifyEmail (falls back to supportEmail). Never throws.
import { eq } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import { sendEmail } from './emailService.js';
import { getPlatformSetting } from './saasService.js';
import { platformBase } from '../lib/seo.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const fmt = (d) => new Date(d).toLocaleString('en-GB', { timeZone: 'Africa/Cairo', hour12: false }) + ' (Cairo)';
const row = (k, v) => `<tr><td style="padding:6px 10px;color:#64748b;white-space:nowrap">${k}</td><td style="padding:6px 10px;font-weight:600">${esc(v) || '—'}</td></tr>`;

export async function notifyOps(kind, { companyId, userId, info = {}, source, attribution = {} }) {
  try {
    const platform = await getPlatformSetting('platform');
    const to = platform.notifyEmail || platform.supportEmail;
    if (!to) return { skipped: true };
    const company = await db.query.companies.findFirst({ where: eq(schema.companies.id, companyId) });
    const user = userId ? await db.query.users.findFirst({ where: eq(schema.users.id, userId) }) : null;
    if (!company) return { skipped: true };
    const link = `${platformBase()}/platform?tab=companies&company=${company.id}`;
    const ev = await db.query.companyEvents.findFirst({ where: (e, { and, eq: eqq }) => and(eqq(e.companyId, companyId), eqq(e.type, 'signup')) });
    const signupAt = ev?.at || company.createdAt;
    const where = [info.city, info.country || company.signupCountry].filter(Boolean).join(', ');
    let subject, intro;
    if (kind === 'signup') { subject = `🆕 تسجيل جديد: ${company.name} (${company.code})`; intro = 'شركة جديدة سجّلت في المنصة الآن.'; }
    else { subject = `✅ فعّل بريده: ${company.name} (${company.code})`; intro = `الحساب فعّل بريده الإلكتروني بعد ${Math.round((Date.now() - new Date(signupAt)) / 60000)} دقيقة من التسجيل.`; }
    const html = `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;color:#0f172a;line-height:1.7;max-width:600px">
      <h2 style="color:#0f2443;margin:0 0 8px">${subject}</h2><p>${intro}</p>
      <table style="border-collapse:collapse;background:#f8fafc;border-radius:10px;width:100%">
        ${row('الشركة', `${company.name} · ${company.code}`)}${row('الاسم', user?.name)}${row('البريد', user?.email)}${row('الموبايل', user?.mobile)}
        ${row('وقت التسجيل', fmt(signupAt))}${kind === 'email_verified' ? row('وقت التفعيل', fmt(new Date())) : ''}
        ${row('الدولة / المدينة', where)}${row('IP', info.ip)}${row('الجهاز', info.device)}${row('لغة المتصفح / المنطقة الزمنية', [info.lang, info.tz].filter(Boolean).join(' · '))}
        ${row('المصدر', source || company.signupSource)}${attribution.utm_campaign ? row('الحملة', attribution.utm_campaign) : ''}${attribution.referrer ? row('Referrer', attribution.referrer) : ''}
      </table>
      <p style="margin:20px 0"><a href="${link}" style="background:#0f2443;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:bold;display:inline-block">فتح الشركة في لوحة المنصة</a></p>
      <p style="font-size:13px;color:#64748b">${platform.name || 'TalentLink Service'} · إشعار تلقائي</p></div>`;
    return await sendEmail(null, { to, subject, html, text: html.replace(/<[^>]+>/g, ' ') });
  } catch (e) { console.error('[opsNotify]', kind, e.message); return { ok: false, error: e.message }; }
}
