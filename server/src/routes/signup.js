// SaaS self-signup: creates a company (free trial) with its first Super Admin and signs them in.
import { Router } from 'express';
import { z } from 'zod';
import { sql, eq } from 'drizzle-orm';
import rateLimit from 'express-rate-limit';
import { db, schema } from '../db/index.js';
import { wrap, validationFailed, AppError } from '../lib/errors.js';
import { signToken } from '../middleware/auth.js';
import { provisionCompany } from '../db/seed.js';
import { normalizeMobile } from '../lib/mobile.js';
import { getPlatformSetting, startSubscription, listPlans } from '../services/saasService.js';
import { sendLifecycleEmail } from '../services/saasEmails.js';

const router = Router();
const limiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, message: { error: { code: 'RATE_LIMITED', message: 'Too many sign-ups from this device, try later' } } });

const schemaBody = z.object({
  adminName: z.string().min(2).max(200), email: z.string().email(), password: z.string().min(8).max(200),
  mobile: z.string().min(6).max(30).optional().nullable(), language: z.enum(['ar', 'en']).optional().default('ar'),
  companyName: z.string().max(200).optional().nullable(),        // optional: defaults to "<name> Car Wash"
  code: z.string().regex(/^[A-Za-z0-9]{3,20}$/).optional().nullable(), // optional: generated when missing
  acceptTerms: z.boolean().optional().default(true),
});

// Short, readable, unique company code: CW + 5 digits (what staff/owner links carry)
async function generateCode() {
  for (let i = 0; i < 20; i++) {
    const code = 'CW' + String(Math.floor(10000 + Math.random() * 90000));
    if (!(await db.query.companies.findFirst({ where: sql`upper(${schema.companies.code}) = ${code}` }))) return code;
  }
  return 'CW' + Date.now().toString().slice(-7);
}

// Landing page data: platform branding, public plans, SMS prices
router.get('/landing', wrap(async (_req, res) => {
  const platform = await getPlatformSetting('platform');
  const plans = await listPlans({ publicOnly: true });
  const { priceTiers } = await import('../services/saasService.js');
  res.json({
    platform: { name: platform.name, nameAr: platform.nameAr, supportEmail: platform.supportEmail, supportPhone: platform.supportPhone, supportWhatsapp: platform.supportWhatsapp, signupEnabled: platform.signupEnabled !== false, trialDays: platform.trialDays, trialSms: platform.trialSms, currency: platform.currency || 'EGP', terms: platform.terms, termsAr: platform.termsAr },
    plans: plans.map((p) => ({ id: p.id, name: p.name, nameAr: p.nameAr, description: p.description, descriptionAr: p.descriptionAr, priceMonthly: Number(p.priceMonthly), priceYearly: p.priceYearly == null ? null : Number(p.priceYearly), maxCompounds: p.maxCompounds, maxVehicles: p.maxVehicles, maxAdmins: p.maxAdmins, maxStaff: p.maxStaff, smsMonthly: p.smsMonthly })),
    tiers: (await priceTiers()).map((t) => ({ minQty: t.minQty, maxQty: t.maxQty, unitPrice: Number(t.unitPrice) })),
  });
}));

// Is the code free? (live validation in the form)
router.get('/code-available', wrap(async (req, res) => {
  const code = String(req.query.code || '').toUpperCase();
  if (!/^[A-Z0-9]{3,20}$/.test(code)) return res.json({ available: false, reason: 'format' });
  const taken = await db.query.companies.findFirst({ where: sql`upper(${schema.companies.code}) = ${code}` });
  res.json({ available: !taken });
}));

router.post('/', limiter, wrap(async (req, res) => {
  const body = schemaBody.parse(req.body);
  const platform = await getPlatformSetting('platform');
  if (platform.signupEnabled === false) throw new AppError(403, 'SIGNUP_DISABLED', 'Sign-up is currently closed');
  const code = body.code ? body.code.toUpperCase() : await generateCode();
  if (body.code && await db.query.companies.findFirst({ where: sql`upper(${schema.companies.code}) = ${code}` })) throw validationFailed('This company code is already taken', { field: 'code' });
  const companyName = (body.companyName || '').trim() || (body.language === 'ar' ? `${body.adminName.trim()} لغسيل السيارات` : `${body.adminName.trim()} Car Wash`);
  if (await db.query.users.findFirst({ where: eq(schema.users.email, body.email.toLowerCase()) })) throw validationFailed('An account with this email already exists', { field: 'email' });
  const { company, admin } = await provisionCompany({
    name: companyName, nameAr: null, code, language: body.language,
    adminName: body.adminName, adminEmail: body.email, adminPassword: body.password, adminMobile: body.mobile ? normalizeMobile(body.mobile) : null,
  }, 'company.signup');
  // Free trial on the trial plan (platform setting) or the first public plan
  const plans = await listPlans({ publicOnly: true });
  const trialPlan = plans.find((p) => p.id === platform.trialPlanId) || plans[0] || null;
  await startSubscription(company.id, { planId: trialPlan?.id, trial: true, userId: admin.id });
  sendLifecycleEmail(company.id, 'welcome').catch(() => {});
  await db.insert(schema.auditLogs).values({ companyId: company.id, userId: admin.id, actorType: 'user', action: 'auth.signup', entityType: 'company', entityId: company.id, ip: req.ip });
  const user = await db.query.users.findFirst({ where: eq(schema.users.id, admin.id), with: { role: true, staffCompounds: true } });
  res.status(201).json({
    token: signToken(user),
    user: { id: user.id, name: user.name, email: user.email, userType: user.userType, isPlatformAdmin: !!user.isPlatformAdmin, role: user.role.name, permissions: user.role.permissions, compoundIds: [] },
    company: { id: company.id, code: company.code, name: company.name, nameAr: company.nameAr, currency: company.currency, language: company.language, timezone: company.timezone, dateFormat: company.dateFormat },
  });
}));

export default router;
