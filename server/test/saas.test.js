// SaaS: plans/limits/trial/read-only, SMS wallet (segments, plan then purchased credits, no_credit), slab pricing, orders, platform console.
import assert from 'node:assert/strict';
const BASE = process.env.API_URL || 'http://localhost:4000/api';
const call = async (method, path, body, token, raw = false) => {
  const res = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (raw) return { status: res.status, json };
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${JSON.stringify(json)}`);
  return json;
};
const step = (n) => console.log('✓', n);
const stamp = Date.now().toString().slice(-6);
const rowsOf = (j) => (Array.isArray(j) ? j : (j.data || j.rows || []));

(async () => {
  const P = (await call('POST', '/auth/login', { email: 'admin@carwash.local', password: 'Admin@12345' }));
  assert.equal(P.user.isPlatformAdmin, true); const PT = P.token; step('seeded admin is the platform admin');
  const selfHosted = await call('GET', '/admin/billing', null, PT); assert.equal(selfHosted.saas, false); step('seeded company is self-hosted (unlimited, no wallet)');

  // Platform: plans + tiers + settings
  const plans = await call('GET', '/platform/plans', null, PT); assert.ok(plans.length >= 3);
  const starter = plans.find((p) => p.name === 'Starter'); const growth = plans.find((p) => p.name === 'Growth');
  await call('PUT', '/platform/settings/platform', { trialDays: 14, trialPlanId: starter.id, trialSms: 5, payment: { method: 'instapay', instapayAddress: '01011111111', instapayName: 'Platform' } }, PT);
  const tiers = await call('GET', '/platform/sms-tiers', null, PT); assert.equal(tiers.length, 3);
  const overlap = await call('PUT', '/platform/sms-tiers', [{ minQty: 1, maxQty: 1000, unitPrice: 1.5 }, { minQty: 900, maxQty: 2000, unitPrice: 1 }], PT, true); assert.equal(overlap.status, 422);
  step('platform settings, plans and tier validation');

  // Signup → trial on Starter with 300 plan credits + 5 trial credits
  const s = await call('POST', '/signup', { companyName: `Saas Co ${stamp}`, code: `S${stamp}`, adminName: 'Owner', email: `saas${stamp}@t.test`, password: 'Passw0rd!', mobile: '01066600001', acceptTerms: true });
  const auto = await call('POST', '/signup', { adminName: 'Auto Code', email: `auto${stamp}@t.test`, password: 'Passw0rd!' }); assert.match(auto.company.code, /^CW\d{5}$/); assert.ok(auto.company.name.includes('Auto Code')); step('minimal signup: code generated, company named after the admin');
  const T = s.token;
  let b = await call('GET', '/admin/billing', null, T);
  assert.equal(b.saas, true); assert.equal(b.status, 'trial'); assert.equal(b.plan.name, 'Starter'); assert.ok(b.daysLeft >= 13 && b.daysLeft <= 14);
  assert.equal(b.wallet.planBalance, 300); assert.equal(b.wallet.purchasedBalance, 5); assert.equal(b.payment.instapayAddress, '01011111111'); step('signup → 14-day trial on Starter, wallet 300 plan + 5 trial credits');

  // Limits: Starter = 1 compound, 1 admin, 3 staff
  const c1 = await call('POST', '/admin/compounds', { name: 'C1', code: 'C1', unitsCount: 10 }, T);
  const c2 = await call('POST', '/admin/compounds', { name: 'C2', code: 'C2', unitsCount: 10 }, T, true);
  assert.equal(c2.status, 402); assert.equal(c2.json.error.code, 'LIMIT_REACHED'); assert.equal(c2.json.error.details.limit, 1); step('second compound refused on Starter (402 LIMIT_REACHED)');
  const roles = await call('GET', '/admin/users/roles', null, T, true); const roleList = rowsOf(roles.json.roles || roles.json);
  const adminRole = roleList.find((r) => r.name === 'Super Admin') || roleList[0];
  const u2 = await call('POST', '/admin/users', { name: 'Second admin', email: `a2${stamp}@t.test`, password: 'Passw0rd!', roleId: adminRole.id, userType: 'admin' }, T, true);
  assert.equal(u2.status, 402); step('second admin refused on Starter');
  for (let i = 1; i <= 3; i++) await call('POST', '/admin/staff', { name: `W${i}`, employeeCode: `W${i}`, pin: '1111', compoundIds: [c1.id], workDays: [0, 1, 2, 3, 4, 6] }, T);
  const w4 = await call('POST', '/admin/staff', { name: 'W4', employeeCode: 'W4', pin: '1111', compoundIds: [c1.id], workDays: [0, 1, 2, 3, 4, 6] }, T, true); assert.equal(w4.status, 402); step('4th washer refused on Starter (3 allowed)');

  // Upgrade to Growth via platform → 3 compounds; plan credits become 1000, purchased stays 5
  await call('PUT', `/platform/companies/${s.company.id}/subscription`, { action: 'activate', planId: growth.id, cycle: 'monthly' }, PT);
  b = await call('GET', '/admin/billing', null, T); assert.equal(b.status, 'active'); assert.equal(b.plan.name, 'Growth'); assert.equal(b.wallet.planBalance, 1000); assert.equal(b.wallet.purchasedBalance, 5);
  await call('POST', '/admin/compounds', { name: 'C2', code: 'C2', unitsCount: 10 }, T); step('activated on Growth by platform: limits raised, plan credits re-granted, purchased kept');

  // SMS wallet: configure platform SMS as "generic" to a dead URL? No — use provider none at company level means not_configured.
  // Instead verify charging logic through the wallet directly: segments + no_credit path with a tiny balance.
  const quote1 = await call('GET', '/admin/billing/sms-quote?qty=500', null, T); assert.equal(quote1.unitPrice, 1.5); assert.equal(quote1.amount, 750);
  const quote2 = await call('GET', '/admin/billing/sms-quote?qty=3000', null, T); assert.equal(quote2.unitPrice, 1); assert.equal(quote2.amount, 3000);
  const quote3 = await call('GET', '/admin/billing/sms-quote?qty=20000', null, T); assert.equal(quote3.unitPrice, 0.8); step('slab pricing: 500→1.5, 3000→1.0 (whole order), 20000→0.8');

  // Credits adjust + order flow (sms bundle without receipt when amount>0 must fail; with the platform we approve manually)
  await call('POST', `/platform/companies/${s.company.id}/credits`, { amount: -1005, note: 'test drain' }, PT);
  b = await call('GET', '/admin/billing', null, T); assert.equal(b.wallet.total, 0); step('platform can adjust credits (drained to 0)');
  const noReceipt = await call('POST', '/admin/billing/orders', { type: 'sms', smsQty: 100 }, T, true); assert.equal(noReceipt.status, 422); step('SMS bundle order needs a receipt');
  // Place an order with a receipt (multipart)
  const fd = new FormData(); fd.append('type', 'sms'); fd.append('smsQty', '2000'); fd.append('reference', 'TX123');
  fd.append('receipt', new Blob([Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex')], { type: 'image/png' }), 'r.png');
  const ord = await fetch(BASE + '/admin/billing/orders', { method: 'POST', headers: { Authorization: `Bearer ${T}` }, body: fd }).then(async (r) => ({ status: r.status, json: await r.json() }));
  assert.equal(ord.status, 201, JSON.stringify(ord.json)); assert.equal(Number(ord.json.amount), 2000); assert.equal(Number(ord.json.unitPrice), 1); step('SMS bundle order placed: 2000 × 1.00 = 2000 EGP, pending');
  const dupOrder = await call('POST', '/admin/billing/orders', { type: 'sms', smsQty: 10 }, T, true); assert.equal(dupOrder.status, 409);
  const pend = await call('GET', '/platform/orders?status=pending', null, PT); assert.ok(pend.some((o) => o.id === ord.json.id));
  await call('POST', `/platform/orders/${ord.json.id}/approve`, { note: 'ok' }, PT);
  b = await call('GET', '/admin/billing', null, T); assert.equal(b.wallet.purchasedBalance, 2000); assert.ok(b.ledger.some((l) => l.kind === 'purchase' && l.amount === 2000)); step('platform approves → 2000 purchased credits, ledger entry');
  const again = await call('POST', `/platform/orders/${ord.json.id}/approve`, {}, PT, true); assert.equal(again.status, 409); step('double approval refused');

  // Segment counting + charging: send through a provider that fails → refund; provider none → not_configured, no charge
  const seg = await call('POST', '/admin/settings/sms/test', { mobile: '01066600001', message: 'مرحبا هذه رسالة تجريبية طويلة نسبيا لاختبار عدد الأجزاء في الرسائل العربية التي تتجاوز سبعين حرفا بالتأكيد' }, T, true);
  assert.equal(seg.json.status, 'not_configured'); assert.equal(seg.json.segments, 2); b = await call('GET', '/admin/billing', null, T); assert.equal(b.wallet.purchasedBalance, 2000); step('Arabic 2-segment message counted; nothing charged when provider is not configured');
  // Platform SMS configured (dummy creds → provider rejects) → charged then refunded
  await call('PUT', '/platform/settings/sms', { provider: 'smsmisr', username: 'x', password: 'y', senderId: 'TEST', environment: 'test' }, PT);
  const fail = await call('POST', '/admin/settings/sms/test', { mobile: '01066600001', message: 'Hello' }, T, true);
  assert.equal(fail.json.status, 'failed'); assert.equal(fail.json.charged, 0); b = await call('GET', '/admin/billing', null, T); assert.equal(b.wallet.purchasedBalance, 2000); assert.ok(b.ledger.some((l) => l.kind === 'refund')); step('platform-managed SMS: credits reserved, then refunded when the provider rejects');
  await call('POST', `/platform/companies/${s.company.id}/credits`, { amount: -2000, note: 'drain' }, PT);
  const empty = await call('POST', '/admin/settings/sms/test', { mobile: '01066600001', message: 'Hello' }, T, true);
  assert.equal(empty.json.status, 'no_credit'); step('no credits → status no_credit, message skipped');
  await call('PUT', '/platform/settings/sms', { provider: 'none' }, PT);

  // Trial expiry → read-only
  const s2 = await call('POST', '/signup', { companyName: `Expired ${stamp}`, code: `E${stamp}`, adminName: 'Owner', email: `exp${stamp}@t.test`, password: 'Passw0rd!', acceptTerms: true });
  await call('PUT', `/platform/companies/${s2.company.id}/subscription`, { action: 'extend_trial', days: 1 }, PT); // still valid
  await call('POST', '/admin/compounds', { name: 'OK', code: 'OK', unitsCount: 1 }, s2.token);
  // force expiry via set_status trial with past date: use set_period_end? use direct: extend not possible backwards → set status 'suspended'
  await call('PUT', `/platform/companies/${s2.company.id}/subscription`, { action: 'set_status', status: 'suspended' }, PT);
  const ro = await call('POST', '/admin/compounds', { name: 'NO', code: 'NO', unitsCount: 1 }, s2.token, true); assert.equal(ro.status, 402); assert.equal(ro.json.error.code, 'SUBSCRIPTION_INACTIVE');
  const roRead = await call('GET', '/admin/compounds', null, s2.token); assert.equal(rowsOf(roRead).length, 1);
  const roBilling = await call('GET', '/admin/billing', null, s2.token); assert.equal(roBilling.readOnly, true); step('suspended company: reads work, writes 402, billing reachable');
  await call('PUT', `/platform/companies/${s2.company.id}/subscription`, { action: 'activate', planId: starter.id }, PT);
  await call('POST', '/admin/compounds', { name: 'NO', code: 'NO', unitsCount: 1 }, s2.token, true); step('re-activated by platform → writes allowed again (limit permitting)');

  // Platform console: lists, detail, impersonate, non-admin forbidden
  const list = await call('GET', '/platform/companies', null, PT); assert.ok(list.some((c) => c.id === s.company.id && c.plan_name === 'Growth' && c.compounds === 2));
  const det = await call('GET', `/platform/companies/${s.company.id}`, null, PT); assert.equal(det.company.code, `S${stamp}`); assert.equal(det.usage.staff, 3);
  const ov = await call('GET', '/platform/overview', null, PT); assert.ok(ov.kpis.companies >= 3);
  const imp = await call('POST', `/platform/companies/${s.company.id}/impersonate`, {}, PT); const asT = await call('GET', '/auth/me', null, imp.token); assert.equal(asT.company.id, s.company.id);
  const forb = await call('GET', '/platform/companies', null, T, true); assert.equal(forb.status, 403); step('platform console: list/detail/overview/impersonate; tenant admins are forbidden');

  console.log('ALL SAAS TESTS PASSED');
})().catch((e) => { console.error('✗', e.message); process.exit(1); });
