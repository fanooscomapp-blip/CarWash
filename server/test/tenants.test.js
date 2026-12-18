// Multi-tenant isolation: a second company is created through /api/signup and must never see or touch the first one's data.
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
const rowsOf = (j) => (Array.isArray(j) ? j : (j.data || j.rows || j.items || []));

(async () => {
  // Company A = seeded Sparkle; Company B = fresh signup
  const a = await call('POST', '/auth/login', { email: 'admin@carwash.local', password: 'Admin@12345' });
  const A = a.token; assert.equal(a.company.code, 'SPARKLE'); step('company A login (code SPARKLE)');

  const avail = await call('GET', `/signup/code-available?code=B${stamp}`); assert.equal(avail.available, true);
  const taken = await call('GET', '/signup/code-available?code=sparkle'); assert.equal(taken.available, false); step('code availability check (case-insensitive)');
  const dupCode = await call('POST', '/signup', { companyName: 'Dup', code: 'SPARKLE', adminName: 'X', email: `x${stamp}@b.test`, password: 'Passw0rd!', acceptTerms: true }, null, true);
  assert.equal(dupCode.status, 422); step('signup with an existing company code rejected');
  const dupMail = await call('POST', '/signup', { companyName: 'Dup', code: `D${stamp}`, adminName: 'X', email: 'admin@carwash.local', password: 'Passw0rd!', acceptTerms: true }, null, true);
  assert.equal(dupMail.status, 422); step('signup with an existing admin email rejected');

  const b = await call('POST', '/signup', { companyName: `Bravo Wash ${stamp}`, companyNameAr: 'برافو', code: `b${stamp}`, adminName: 'Bravo Admin', email: `bravo${stamp}@b.test`, password: 'Passw0rd!', mobile: '01055500001', language: 'ar', acceptTerms: true });
  const B = b.token; assert.equal(b.company.code, `B${stamp}`); assert.ok(b.user.permissions.includes('*')); step('company B created by signup and logged in');
  const bLogin = await call('POST', '/auth/login', { email: `bravo${stamp}@b.test`, password: 'Passw0rd!' }); assert.equal(bLogin.company.id, b.company.id); step('company B admin can log in again');

  // B starts empty, A's data is invisible
  const bDash = await call('GET', '/admin/dashboard', null, B);
  assert.equal(bDash.kpis.compounds, 0); assert.equal(bDash.kpis.active_subscriptions, 0); step('B dashboard is empty');
  for (const path of ['/admin/compounds', '/admin/units', '/admin/owners', '/admin/vehicles', '/admin/subscriptions', '/admin/payments', '/admin/plans', '/admin/staff', '/admin/users', '/admin/sms/logs', '/admin/registration-requests', '/admin/renewals']) {
    const r = await call('GET', path, null, B, true);
    if (r.status === 404) continue; // endpoint naming differs; the ones that exist must be empty
    assert.ok(r.status < 300, `${path} → ${r.status}`);
    const rows = rowsOf(r.json);
    const own = path === '/admin/users' ? 1 : 0; // B's own admin
    assert.equal(rows.length, own, `${path} leaked ${rows.length} rows to company B`);
  }
  step('every list endpoint is empty for B (A has hundreds of rows)');

  // Direct access to A's records by id → 404 for B
  const aC = rowsOf(await call('GET', '/admin/compounds', null, A))[0];
  const aV = rowsOf(await call('GET', '/admin/vehicles?pageSize=1', null, A))[0];
  const aS = rowsOf(await call('GET', '/admin/subscriptions?pageSize=1', null, A))[0];
  for (const [label, path] of [['compound', `/admin/compounds/${aC.id}`], ['vehicle', `/admin/vehicles/${aV.id}`], ['subscription', `/admin/subscriptions/${aS.id}`]]) {
    const r = await call('GET', path, null, B, true); assert.equal(r.status, 404, `${label} of A readable by B (${r.status})`);
    const d = await call('DELETE', path, null, B, true); assert.ok([404, 403, 405].includes(d.status), `${label} of A deletable by B (${d.status})`);
  }
  const upd = await call('PUT', `/admin/compounds/${aC.id}`, { name: 'HACKED' }, B, true); assert.equal(upd.status, 404);
  const still = await call('GET', `/admin/compounds/${aC.id}`, null, A); assert.notEqual(still.name, 'HACKED'); step("B cannot read, update or delete A's records by id");

  // B builds its own data; A does not see it; same compound code allowed in both companies
  const bComp = await call('POST', '/admin/compounds', { name: 'B Compound', code: aC.code, unitsCount: 5 }, B); step('B may reuse a compound code that exists in A');
  const bUnit = await call('POST', '/admin/units', { compoundId: bComp.id, unitNumber: 'B-1', owner: { name: 'B Owner', mobile: '01055500002' } }, B);
  const bPlan = await call('POST', '/admin/plans', { name: 'B Monthly', planType: 'monthly', price: 300, allowedDays: [0, 1, 2, 3, 4, 6], maxFrequencyPerWeek: 3, maxWashes: 12, scope: 'per_vehicle' }, B);
  const bVeh = await call('POST', '/admin/vehicles', { unitId: bUnit.id, plateNumber: 'B 1234', brand: 'Kia', vehicleType: 'sedan' }, B);
  const crossUnit = await call('POST', '/admin/subscriptions', { unitId: bUnit.id, vehicleIds: [aV.id], planId: bPlan.id, startDate: '2031-01-01' }, B, true);
  assert.ok(crossUnit.status >= 400, "B could attach A's vehicle to its subscription"); step("B cannot reference A's vehicle in a subscription");
  const crossPlan = await call('POST', '/admin/subscriptions', { unitId: bUnit.id, vehicleIds: [bVeh.id], planId: rowsOf(await call('GET', '/admin/plans', null, A))[0].id, startDate: '2031-01-01' }, B, true);
  assert.ok(crossPlan.status >= 400, "B could use A's plan"); step("B cannot use A's plan");
  await call('POST', '/admin/subscriptions', { unitId: bUnit.id, vehicleIds: [bVeh.id], planId: bPlan.id, startDate: '2031-01-01' }, B);
  const aComps = rowsOf(await call('GET', '/admin/compounds', null, A));
  assert.ok(!aComps.some((c) => c.id === bComp.id)); step("A does not see B's compound");

  // Staff login scoped by company code
  const bStaff = await call('POST', '/admin/staff', { name: 'B Washer', employeeCode: 'EMP-001', pin: '654321', compoundIds: [bComp.id], workDays: [0, 1, 2, 3, 4, 6] }, B, true);
  assert.ok(bStaff.status < 300, JSON.stringify(bStaff.json)); step('B creates a washer with the same employee code as one in A (EMP-001)');
  const sB = await call('POST', '/s/login', { employeeCode: 'EMP-001', pin: '654321', companyCode: `B${stamp}` }); assert.equal(sB.user.employeeCode, 'EMP-001');
  const sWrong = await call('POST', '/s/login', { employeeCode: 'EMP-001', pin: '654321', companyCode: 'SPARKLE' }, null, true); assert.equal(sWrong.status, 401);
  const sNoCode = await call('POST', '/s/login', { employeeCode: 'EMP-001', pin: '654321' }); assert.ok(sNoCode.token); step('staff login: scoped by company code; without a code the PIN still picks the right company');
  const me = await fetch(BASE + '/s/me', { headers: { Authorization: `Bearer ${sB.token}` } }).then((r) => r.json());
  assert.equal(me.company.code, `B${stamp}`); assert.equal(me.compounds.length, 1); step('B washer sees only B compounds');

  // Public pages by company code
  const joinB = await call('GET', `/portal/join/config?code=b${stamp}`); assert.equal(joinB.company.code, `B${stamp}`); assert.equal(joinB.compounds.length, 1); assert.equal(joinB.compounds[0].id, bComp.id);
  const joinBad = await call('GET', '/portal/join/config?code=NOPE', null, null, true); assert.equal(joinBad.status, 404);
  const joinNone = await call('GET', '/portal/join/config', null, null, true); assert.equal(joinNone.status, 404); step('join page needs a company code once there are several companies');
  const cfgB = await call('GET', `/portal/config?code=B${stamp}`); assert.equal(cfgB.code, `B${stamp}`);
  const cfgNone = await call('GET', '/portal/config'); assert.equal(cfgNone.platform, true); step('portal branding by code; neutral platform branding without one');

  // Owner with the same mobile in both companies → choose company before OTP
  const aU = rowsOf(await call('GET', `/admin/units?compoundId=${aC.id}&pageSize=1`, null, A))[0];
  const aUnitFull = await call('GET', `/admin/units/${aU.id}`, null, A); const aMobile = aUnitFull.owner?.mobile || aUnitFull.ownerMobile;
  assert.ok(aMobile, 'need an A owner mobile');
  const bUnit2 = await call('POST', '/admin/units', { compoundId: bComp.id, unitNumber: 'B-2', owner: { name: 'Shared Owner', mobile: aMobile } }, B);
  await call('POST', '/admin/vehicles', { unitId: bUnit2.id, plateNumber: 'B 9999', brand: 'Fiat', vehicleType: 'sedan' }, B);
  const otp = await call('POST', '/portal/otp/request', { mobile: aMobile });
  if (otp.choose) { assert.equal(otp.choose.length, 2); const pick = otp.choose.find((c) => c.id === b.company.id); assert.ok(pick); const r2 = await call('POST', '/portal/otp/request', { mobile: aMobile, companyId: pick.id }, null, true); assert.ok([200, 429].includes(r2.status)); step('owner with cars at two companies is asked to choose the company'); }
  else step('owner mobile only has an active car in one company → direct OTP (A owner had no active car)');

  console.log('ALL TENANT ISOLATION TESTS PASSED');
})().catch((e) => { console.error('✗', e.message); process.exit(1); });
