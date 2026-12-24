// Tenant side of SaaS billing: current plan & usage, SMS wallet, price quote, orders (plan renewal / SMS bundle) paid by
// InstaPay with a receipt and reviewed by the platform admin.
import { recordEvent } from '../services/eventService.js';
import { Router } from 'express';
import { z } from 'zod';
import { and, eq, desc } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import { wrap, validationFailed, notFound, AppError } from '../lib/errors.js';
import { requirePermission } from '../middleware/auth.js';
import { audit } from '../lib/audit.js';
import { makeUploader, storageKey } from '../lib/uploads.js';
import { storeUpload, sendStored } from '../lib/storage.js';
import { companyState, getWallet, quoteSms, listPlans, getPlatformSetting, priceTiers } from '../services/saasService.js';

const router = Router();
const { billingOrders, smsLedger, saasPlans } = schema;
const receiptUpload = makeUploader('receipts', { maxMb: 10, allowPdf: true });
const orderCode = () => 'BO-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();

// Light state for the app shell (banner + nav): no permission needed beyond being an admin user
router.get('/state', wrap(async (req, res) => {
  const st = await companyState(req.companyId);
  const wallet = st.saas ? await getWallet(req.companyId) : null;
  const platform = st.saas ? await getPlatformSetting('platform') : {};
  res.json({ platform: { supportEmail: platform.supportEmail, supportPhone: platform.supportPhone, supportWhatsapp: platform.supportWhatsapp }, saas: st.saas, status: st.status, readOnly: st.readOnly, daysLeft: st.daysLeft, plan: st.plan ? { id: st.plan.id, name: st.plan.name, nameAr: st.plan.nameAr } : null, limits: st.limits, usage: st.usage, sms: wallet ? { total: wallet.total, plan: wallet.planBalance, purchased: wallet.purchased_balance ?? wallet.purchasedBalance } : null, isPlatformAdmin: !!req.user.isPlatformAdmin });
}));

// Everything the Billing page needs
router.get('/', requirePermission('settings.manage'), wrap(async (req, res) => {
  const state = await companyState(req.companyId);
  const [wallet, plans, platform, tiers, orders, ledger] = await Promise.all([
    getWallet(req.companyId), listPlans({ publicOnly: true }), getPlatformSetting('platform'), priceTiers(),
    db.query.billingOrders.findMany({ where: eq(billingOrders.companyId, req.companyId), with: { plan: true }, orderBy: [desc(billingOrders.createdAt)], limit: 50 }),
    db.query.smsLedger.findMany({ where: eq(smsLedger.companyId, req.companyId), orderBy: [desc(smsLedger.createdAt)], limit: 30 }),
  ]);
  res.json({
    ...state, wallet, plans, tiers,
    payment: platform.payment, currency: platform.currency || 'EGP',
    platform: { name: platform.name, nameAr: platform.nameAr, supportEmail: platform.supportEmail, supportPhone: platform.supportPhone, supportWhatsapp: platform.supportWhatsapp },
    orders, ledger,
  });
}));

router.get('/sms-quote', requirePermission('settings.manage'), wrap(async (req, res) => {
  const qty = Number(req.query.qty || 0);
  if (!Number.isInteger(qty) || qty < 1) throw validationFailed('Quantity must be a whole number');
  res.json(await quoteSms(qty));
}));

// Place an order: plan (new period / upgrade) or sms bundle. Receipt required (InstaPay screenshot) unless amount is 0.
const orderSchema = z.object({
  type: z.enum(['plan', 'sms']),
  planId: z.string().uuid().optional(), billingCycle: z.enum(['monthly', 'yearly']).optional(),
  smsQty: z.coerce.number().int().min(1).max(1000000).optional(),
  reference: z.string().max(120).optional(), note: z.string().max(500).optional(),
});
router.post('/orders', requirePermission('settings.manage'), receiptUpload.single('receipt'), wrap(async (req, res) => {
  const body = orderSchema.parse(req.body);
  const state = await companyState(req.companyId);
  if (!state.saas) throw new AppError(400, 'NOT_SAAS', 'Billing is not enabled for this company');
  const pending = await db.query.billingOrders.findFirst({ where: and(eq(billingOrders.companyId, req.companyId), eq(billingOrders.status, 'pending'), eq(billingOrders.type, body.type)) });
  if (pending) throw new AppError(409, 'ORDER_PENDING', 'You already have an order of this type waiting for review');
  const platform = await getPlatformSetting('platform');
  let amount, unitPrice = null, plan = null;
  if (body.type === 'plan') {
    if (!body.planId) throw validationFailed('Choose a plan');
    plan = await db.query.saasPlans.findFirst({ where: and(eq(saasPlans.id, body.planId), eq(saasPlans.isActive, true)) });
    if (!plan) throw notFound('Plan');
    const cycle = body.billingCycle || 'monthly';
    amount = cycle === 'yearly' ? Number(plan.priceYearly ?? Number(plan.priceMonthly) * 12) : Number(plan.priceMonthly);
    body.billingCycle = cycle;
  } else {
    if (!body.smsQty) throw validationFailed('Choose a quantity');
    const q = await quoteSms(body.smsQty);
    if (q.amount == null) throw validationFailed('No price is defined for this quantity – contact support');
    amount = q.amount; unitPrice = q.unitPrice;
  }
  if (amount > 0 && !req.file) throw validationFailed('Attach the transfer receipt');
  const receiptPath = req.file ? await storeUpload(req.file.path, storageKey('billing', req.file), req.file.mimetype) : null;
  const [row] = await db.insert(billingOrders).values({
    companyId: req.companyId, orderCode: orderCode(), type: body.type, planId: plan?.id || null, billingCycle: body.billingCycle || null,
    smsQty: body.smsQty || null, unitPrice, amount: String(amount), currency: platform.currency || 'EGP', status: 'pending',
    receiptPath, reference: body.reference || null, note: body.note || null, createdBy: req.user.id,
  }).returning();
  recordEvent(req, req.companyId, 'order_submitted', { type: row.type, amount: row.amount });
  await audit(req, { action: 'billing.order_create', entityType: 'billing_order', entityId: row.id, after: row });
  res.status(201).json(row);
}));

router.get('/orders/:id/receipt', requirePermission('settings.manage'), wrap(async (req, res) => {
  const row = await db.query.billingOrders.findFirst({ where: and(eq(billingOrders.id, req.params.id), eq(billingOrders.companyId, req.companyId)) });
  if (!row?.receiptPath) throw notFound('Receipt');
  await sendStored(res, row.receiptPath, row.receiptPath.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
}));

router.post('/orders/:id/cancel', requirePermission('settings.manage'), wrap(async (req, res) => {
  const [row] = await db.update(billingOrders).set({ status: 'cancelled' }).where(and(eq(billingOrders.id, req.params.id), eq(billingOrders.companyId, req.companyId), eq(billingOrders.status, 'pending'))).returning();
  if (!row) throw notFound('Order');
  await audit(req, { action: 'billing.order_cancel', entityType: 'billing_order', entityId: row.id });
  res.json(row);
}));

export default router;
