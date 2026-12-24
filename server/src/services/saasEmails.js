// Lifecycle emails for SaaS companies: welcome, trial ending in 3 days, trial ended. Each kind is sent once per company.
import { eq, and, sql } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import { sendEmail } from './emailService.js';
import { getPlatformSetting } from './saasService.js';
import { portalBaseUrl } from './renewalLinkService.js';

const { saasEmails, users, companies, companySubscriptions } = schema;

const wrap = (title, bodyHtml, lang, platformName) => `<div dir="${lang === 'ar' ? 'rtl' : 'ltr'}" style="font-family:Arial,sans-serif;font-size:15px;color:#0f172a;line-height:1.7;max-width:560px">
  <h2 style="color:#0f2443;margin:0 0 12px">${title}</h2>${bodyHtml}<p style="font-size:13px;color:#64748b;margin-top:24px">${platformName}</p></div>`;
const btn = (href, label) => `<p style="margin:20px 0"><a href="${href}" style="background:#0f2443;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:bold;display:inline-block">${label}</a></p>`;

const TEMPLATES = {
  welcome: (c, { name, days, loginUrl, staffUrl, joinUrl }) => c.language === 'ar'
    ? { subject: `مرحباً بك في ${name} — تجربتك المجانية بدأت`, html: `<p>أهلاً ${c.adminName}،</p><p>تم إنشاء حساب <b>${c.name}</b> وتجربتك المجانية لمدة ${days} يوماً بدأت الآن. كل الميزات مفتوحة.</p><p>أول خطوات مقترحة:</p><ol><li>أضف الكمبوند والوحدات والسيارات (أو شارك رابط التسجيل الذاتي مع الملاك).</li><li>أنشئ باقات الغسيل وأسعارها.</li><li>أضف العمال وشارك معهم رابط تطبيق العمال.</li></ol>${btn(loginUrl, 'الدخول إلى لوحة التحكم')}<p style="font-size:13px;color:#64748b">رابط تطبيق العمال: <a href="${staffUrl}">${staffUrl}</a><br>رابط التسجيل الذاتي للملاك: <a href="${joinUrl}">${joinUrl}</a><br>كود شركتك: <b>${c.code}</b></p>` }
    : { subject: `Welcome to ${name} — your free trial has started`, html: `<p>Hello ${c.adminName},</p><p><b>${c.name}</b> is set up and your ${days}-day free trial starts now. Every feature is unlocked.</p><p>Suggested first steps:</p><ol><li>Add your compound, units and cars (or share the self-registration link with owners).</li><li>Create your washing plans and prices.</li><li>Add washers and share the staff app link with them.</li></ol>${btn(loginUrl, 'Open the dashboard')}<p style="font-size:13px;color:#64748b">Staff app link: <a href="${staffUrl}">${staffUrl}</a><br>Owner self-registration: <a href="${joinUrl}">${joinUrl}</a><br>Your company code: <b>${c.code}</b></p>` },
  trial_ending: (c, { name, days, billingUrl }) => c.language === 'ar'
    ? { subject: `${name} — تنتهي تجربتك المجانية خلال ${days} أيام`, html: `<p>أهلاً ${c.adminName}،</p><p>تنتهي التجربة المجانية لحساب <b>${c.name}</b> خلال ${days} أيام. اختر باقة الآن حتى لا يتوقف العمل — بياناتك محفوظة في كل الأحوال.</p>${btn(billingUrl, 'اختيار باقة')}` }
    : { subject: `${name} — your free trial ends in ${days} days`, html: `<p>Hello ${c.adminName},</p><p>The free trial for <b>${c.name}</b> ends in ${days} days. Choose a plan now so nothing stops — your data is kept either way.</p>${btn(billingUrl, 'Choose a plan')}` },
  trial_ended: (c, { name, billingUrl }) => c.language === 'ar'
    ? { subject: `${name} — انتهت تجربتك المجانية`, html: `<p>أهلاً ${c.adminName}،</p><p>انتهت التجربة المجانية لحساب <b>${c.name}</b>. الحساب الآن للقراءة فقط، وكل بياناتك محفوظة. اختر باقة لاستئناف العمل فوراً.</p>${btn(billingUrl, 'اختيار باقة')}` }
    : { subject: `${name} — your free trial has ended`, html: `<p>Hello ${c.adminName},</p><p>The free trial for <b>${c.name}</b> has ended. The account is now read-only and all your data is kept. Choose a plan to resume immediately.</p>${btn(billingUrl, 'Choose a plan')}` },
};

async function ctx(companyId) {
  const company = await db.query.companies.findFirst({ where: eq(companies.id, companyId) });
  const admin = await db.query.users.findFirst({ where: and(eq(users.companyId, companyId), eq(users.userType, 'admin')), orderBy: (u, { asc }) => [asc(u.createdAt)] });
  const platform = await getPlatformSetting('platform');
  const base = await portalBaseUrl(companyId);
  return { c: { ...company, adminName: admin?.name || '', adminEmail: admin?.email }, platform, name: (company.language === 'ar' && platform.nameAr) || platform.name, loginUrl: `${base}/login`, staffUrl: `${base}/s/${company.code}`, joinUrl: `${base}/p/join/${company.code}`, billingUrl: `${base}/billing`, days: platform.trialDays };
}

/** Send one lifecycle email, once. Never throws. */
export async function sendLifecycleEmail(companyId, kind, extra = {}) {
  try {
    const exists = await db.query.saasEmails.findFirst({ where: and(eq(saasEmails.companyId, companyId), eq(saasEmails.kind, kind)) });
    if (exists) return { skipped: true };
    const x = await ctx(companyId);
    if (!x.c.adminEmail) return { skipped: true };
    const { subject, html } = TEMPLATES[kind](x.c, { ...x, ...extra });
    const r = await sendEmail(null, { to: x.c.adminEmail, subject, html: wrap(subject, html, x.c.language, x.name), text: html.replace(/<[^>]+>/g, '') });
    await db.insert(saasEmails).values({ companyId, kind, ok: r.ok, error: r.ok ? null : r.error }).onConflictDoNothing();
    return r;
  } catch (e) { console.error('lifecycle email failed', kind, e.message); return { ok: false, error: e.message }; }
}

/** Daily: trial ending in ≤3 days → reminder; trial ended → notice. */
export async function runTrialEmails() {
  const soon = await db.execute(sql`SELECT company_id, trial_ends_at FROM company_subscriptions WHERE status = 'trial' AND trial_ends_at BETWEEN now() AND now() + interval '3 days'`).then((r) => r.rows || r);
  for (const row of soon) await sendLifecycleEmail(row.company_id, 'trial_ending', { days: Math.max(1, Math.ceil((new Date(row.trial_ends_at) - Date.now()) / 86400000)) });
  const ended = await db.execute(sql`SELECT company_id FROM company_subscriptions WHERE status = 'trial' AND trial_ends_at < now()`).then((r) => r.rows || r);
  for (const row of ended) {
    const r = await sendLifecycleEmail(row.company_id, 'trial_ended');
    if (!r?.skipped) await db.insert(schema.companyEvents).values({ companyId: row.company_id, type: 'trial_expired' }).catch(() => {});
  }
}
