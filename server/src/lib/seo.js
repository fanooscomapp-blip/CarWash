// SEO layer for the single-page client: the built index.html is served with per-language <title>/description/Open Graph,
// hreflang alternates, a canonical on the platform domain, noindex on private app routes, JSON-LD on the landing page,
// plus /robots.txt and /sitemap.xml. The React app itself stays unchanged — Google renders it fine, but these tags are
// read before rendering and decide how the pages appear in search results and link previews.
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

const PUBLIC_ROUTES = ['/', '/signup', '/terms', '/help'];
const LANGS = ['ar', 'en'];
const PRIVATE_PREFIXES = ['/dashboard', '/platform', '/settings', '/billing', '/compounds', '/owners', '/vehicles', '/subscriptions', '/payments', '/staff', '/reports', '/wash', '/audit', '/users', '/registration', '/register', '/plans', '/login', '/forgot', '/reset-password', '/verify-email', '/p/', '/p', '/s/', '/s', '/r/'];

const META = {
  en: {
    '/': { title: 'TalentLink Service — compound car-wash subscriptions, run from one simple system', desc: 'Owners subscribe and renew from their phone, washers get their daily route in a simple app, and you see every car, payment and wash in one dashboard. 14-day free trial, no credit card.' },
    '/signup': { title: 'Start your free trial — TalentLink Service', desc: 'Create your account in a minute: name, mobile, e-mail. Every feature free for 14 days, no credit card.' },
    '/terms': { title: 'Terms of service — TalentLink Service', desc: 'Terms of use of the TalentLink Service platform.' },
    '/help': { title: 'Help center — TalentLink Service', desc: 'How to set up compounds, plans, washers and owners, and how the owner portal, staff app and SMS work.' },
  },
  ar: {
    '/': { title: 'تالنت لينك سيرفس — نظام إدارة اشتراكات غسيل السيارات في الكمبوندات', desc: 'الساكن يشترك ويجدّد من موبايله، العامل يشوف عربيات اليوم في تطبيق بسيط، وأنت تتابع كل عربية ودفعة وغسلة من شاشة واحدة. تجربة مجانية 14 يوم بدون بطاقة.' },
    '/signup': { title: 'ابدأ تجربتك المجانية — تالنت لينك سيرفس', desc: 'أنشئ حسابك في دقيقة: الاسم والموبايل والبريد. كل المميزات مجاناً 14 يوم بدون بطاقة ائتمان.' },
    '/terms': { title: 'شروط الاستخدام — تالنت لينك سيرفس', desc: 'شروط استخدام منصة تالنت لينك سيرفس.' },
    '/help': { title: 'مركز المساعدة — تالنت لينك سيرفس', desc: 'كيف تضيف الكمبوندات والباقات والعمّال والملاك، وكيف تعمل بوابة المالك وتطبيق العامل ورسائل SMS.' },
  },
};

let cachedHtml = null; let cachedMtime = 0;
function template() {
  const file = path.join(config.publicDir, 'index.html');
  const m = fs.statSync(file).mtimeMs;
  if (!cachedHtml || m !== cachedMtime) { cachedHtml = fs.readFileSync(file, 'utf8'); cachedMtime = m; }
  return cachedHtml;
}

export function platformBase() {
  const d = process.env.PLATFORM_DOMAIN || '';
  return d ? `https://${d}` : (config.publicUrl || '').replace(/\/$/, '');
}

function pickLang(req) {
  const q = String(req.query.lang || '').toLowerCase();
  if (LANGS.includes(q)) return q;
  const al = String(req.headers['accept-language'] || '').toLowerCase();
  return al.startsWith('ar') ? 'ar' : 'en';
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

export function renderIndex(req, res) {
  const lang = pickLang(req);
  const p = req.path.replace(/\/+$/, '') || '/';
  const isPublic = PUBLIC_ROUTES.includes(p);
  const isPrivate = !isPublic || PRIVATE_PREFIXES.some((x) => p === x || p.startsWith(x.endsWith('/') ? x : x + '/'));
  const m = (META[lang][p] || META[lang]['/']);
  const base = platformBase();
  const url = (l) => `${base}${p === '/' ? '/' : p}?lang=${l}`;
  const tags = [
    `<title>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.desc)}" />`,
    `<meta property="og:title" content="${esc(m.title)}" />`,
    `<meta property="og:description" content="${esc(m.desc)}" />`,
    `<meta property="og:locale" content="${lang === 'ar' ? 'ar_EG' : 'en_US'}" />`,
    `<meta property="og:url" content="${esc(url(lang))}" />`,
  ];
  if (isPrivate) tags.push('<meta name="robots" content="noindex, nofollow" />');
  else {
    tags.push(`<link rel="canonical" href="${esc(url(lang))}" />`);
    for (const l of LANGS) tags.push(`<link rel="alternate" hreflang="${l}" href="${esc(url(l))}" />`);
    tags.push(`<link rel="alternate" hreflang="x-default" href="${esc(base + (p === '/' ? '/' : p))}" />`);
    if (p === '/') {
      const ld = { '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'TalentLink Service', applicationCategory: 'BusinessApplication', operatingSystem: 'Web', url: base, image: `${base}/og-image.png`, description: m.desc, inLanguage: LANGS, offers: { '@type': 'Offer', price: '0', priceCurrency: 'EGP', description: lang === 'ar' ? 'تجربة مجانية 14 يوم' : '14-day free trial' } };
      tags.push(`<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`);
    }
  }
  let html = template();
  // strip the static fallbacks that the build ships, then inject ours right after <meta charset>
  html = html.replace(/<title>[\s\S]*?<\/title>\s*/i, '').replace(/<meta name="description"[^>]*>\s*/i, '')
    .replace(/<meta property="og:(title|description|url)"[^>]*>\s*/gi, '')
    .replace(/<html lang="[^"]*" dir="[^"]*">/, `<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">`)
    .replace(/(<meta charset="[^"]*"\s*\/?>)/i, `$1\n    ${tags.join('\n    ')}`);
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Vary', 'Accept-Language');
  res.type('html').send(html);
}

export function robotsTxt(_req, res) {
  const base = platformBase();
  res.type('text/plain').send(['User-agent: *', 'Allow: /', 'Disallow: /api/', ...PRIVATE_PREFIXES.filter((x) => !x.endsWith('/')).map((x) => `Disallow: ${x}`), '', `Sitemap: ${base}/sitemap.xml`, ''].join('\n'));
}

export function sitemapXml(_req, res) {
  const base = platformBase(); const today = new Date().toISOString().slice(0, 10);
  const urls = [];
  for (const p of PUBLIC_ROUTES) for (const l of LANGS) {
    const loc = `${base}${p === '/' ? '/' : p}?lang=${l}`;
    const alts = LANGS.map((a) => `<xhtml:link rel="alternate" hreflang="${a}" href="${esc(`${base}${p === '/' ? '/' : p}?lang=${a}`)}"/>`).join('');
    urls.push(`<url><loc>${esc(loc)}</loc>${alts}<lastmod>${today}</lastmod><changefreq>${p === '/' ? 'weekly' : 'monthly'}</changefreq><priority>${p === '/' ? '1.0' : '0.7'}</priority></url>`);
  }
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`);
}
