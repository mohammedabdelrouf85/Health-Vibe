'use strict';
/** Specialty services (#923-#999): scores, safety rules, imports, wallet, prescriptions, offline vault, payments. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '../app/modules/expansion');
const core = require(path.join(dir, 'expansion-core.js'));
const imp = require(path.join(dir, 'expansion-import.js'));
const tools = require(path.join(dir, 'care-tools.js'));
const vault = require(path.join(dir, 'offline-vault.js'));
const { createStore, memoryBackend } = require(path.join(dir, 'expansion-store.js'));
const pay = require('../backend/payment-gateway-service');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const mod = id => core.getModule(id);
const codes = (id, f) => mod(id).draft(f).redFlags.map(x => x.code);
const value = (id, f, en) => mod(id).draft(f).metrics.find(m => m.en === en).value;

test('risk equations match the published CVrisk package results', () => {
  const b = { age: 55, totalChol: 213, hdl: 50, sbp: 140, treated: false, smoker: false, diabetes: false };
  assert.equal(core.framinghamOffice({ sex: 'male', age: 55, bmi: 30, sbp: 140, treated: false, smoker: false, diabetes: false }), 16.75);
  assert.equal(core.pooledCohort({ ...b, sex: 'female' }), 2.76);
  assert.equal(core.pooledCohort({ ...b, sex: 'male' }), 7.01);
});
test('risk is not calculated outside the ages it was made for, or with a missing answer', () => {
  const f = { sex: 'male', age: 29, bmi: 30, sbp: 140, treated: false, smoker: false, diabetes: false };
  assert.equal(core.framinghamOffice(f), null);
  assert.equal(core.framinghamOffice({ ...f, age: 75 }), null);
  assert.equal(core.framinghamOffice({ ...f, age: 50, smoker: null }), null);
  assert.equal(core.pooledCohort({ sex: 'male', age: 39, totalChol: 200, hdl: 50, sbp: 120, treated: false, smoker: false, diabetes: false }), null);
});
test('every module: nothing known gives no level, and a danger sign makes it urgent', () => {
  core.MODULES.filter(m => m.group === 'clinical').forEach(m => {
    const d = m.draft({});
    assert.equal(d.tier, null, m.info.id);
    assert.equal(d.insufficientData, true, m.info.id);
    ['chestPain', 'severeBreathless', 'fainting'].forEach(k => assert.equal(m.draft({ [k]: 'yes' }).tier, 'urgent', `${m.info.id} ${k}`));
    assert.equal(m.assess({}).requiresDoctorApproval, true);
  });
});
test('each module keeps its own danger signs', () => {
  const cases = [['cardio-risk', { sbp: 180 }, 'SEVERE_BP'], ['cardio-risk', { neuroSymptoms: 'yes' }, 'NEURO_SYMPTOMS'], ['metabolic', { fastingGlucose: 300 }, 'VERY_HIGH_GLUCOSE'],
    ['lipid', { triglycerides: 600, abdominalPain: 'yes' }, 'PANCREATITIS_RISK'], ['lipid', { triglycerides: 500 }, 'VERY_HIGH_TRIGLYCERIDES'], ['clot-risk', { haemoptysis: 'yes' }, 'HAEMOPTYSIS'],
    ['clot-risk', { dvtSigns: 'yes' }, 'POSSIBLE_DVT'], ['inr', { bleeding: 'yes' }, 'BLEEDING'], ['inr', { headInjury: 'yes' }, 'HEAD_INJURY'], ['inr', { inr: 4.6 }, 'INR_OVER_4_5'],
    ['ild', { spo2Rest: 89 }, 'LOW_OXYGEN_REST'], ['ild', { spo2Walk: 87 }, 'LOW_OXYGEN_WALK'], ['spirometry', { pef: 200, bestPef: 450 }, 'PEF_RED_ZONE'], ['home-vitals', { spo2Rest: 88 }, 'LOW_OXYGEN_REST'],
    ['home-vitals', { heartRate: 135 }, 'HEART_RATE'], ['home-vitals', { dbp: 120 }, 'SEVERE_BP'], ['ct-review', { haemoptysis: 'yes' }, 'HAEMOPTYSIS'], ['travel-care', { spo2Rest: 85 }, 'LOW_OXYGEN_REST'], ['insurance', { cardExpiry: '2020-01-01' }, 'CARD_EXPIRED']];
  cases.forEach(([id, f, code]) => assert.ok(codes(id, f).includes(code), `${id} ${code}`));
  assert.ok(!codes('inr', { inr: 4.5 }).includes('INR_OVER_4_5'));
});
test('an answer that is not known never lowers a result', () => {
  assert.equal(mod('ild').draft({ fvcPct: 90 }).tier, null);
  assert.equal(core.metabolicSyndrome({ waistCm: null, sex: null, triglycerides: null, lipidMed: null, hdl: null, sbp: null, dbp: null, bpMed: null, fastingGlucose: null, diabetesMed: null }).present, null);
  assert.equal(core.stopBang({ snoring: null, tired: null, apnoea: null, bpMed: null, sbp: null, bmi: null, age: null, neckCm: null, sex: null }).band, null);
});
test('scores against hand-worked cases', () => {
  assert.equal(core.friedewaldLdl(200, 50, 150), 120);
  assert.equal(core.friedewaldLdl(200, 50, 400), null);
  assert.deepEqual(core.gapIndex({ sex: 'male', age: 70, fvcPct: 45, dlcoPct: 30, dlcoCannot: null }), { score: 7, stage: 'III' });
  assert.deepEqual(core.gapIndex({ sex: 'female', age: 55, fvcPct: 80, dlcoPct: 60, dlcoCannot: null }), { score: 0, stage: 'I' });
  assert.equal(core.restingEnergy({ sex: 'male', age: 40, heightCm: 175, weightKg: 80 }), 1699);
  assert.equal(core.metabolicSyndrome({ sex: 'male', waistCm: 100, triglycerides: 160, lipidMed: false, hdl: 35, sbp: 120, dbp: 80, bpMed: false, fastingGlucose: 90, diabetesMed: false }).met, 3);
  const clot = mod('clot-risk'), f = clot.readFeatures({ activeCancer: 'yes', calfSwelling: 'yes', wholeLegSwollen: 'yes', hrOver100: 'yes', dvtSigns: 'yes', age: 62 });
  assert.equal(clot.scores(f).dvt.score, 3);
  assert.equal(clot.scores(f, { otherDiagnosis: 'yes' }).dvt.score, 1);
  assert.equal(clot.scores(f).pe.score, 5.5);
  assert.equal(core.caprini({ age: 62, activeCancer: true, previousVte: true }).score, 7);
});
test('FVC fall is judged within a year and INR against the doctor\'s own range', () => {
  const f = { fvcPct: 70, prevFvcPct: 76, fvcDate: '2026-06-01', prevFvcDate: '2025-12-01', worseSymptoms: 'no' };
  assert.equal(mod('ild').draft(f).tier, 'high');
  assert.equal(mod('ild').draft({ ...f, prevFvcDate: '2023-12-01' }).tier, 'normal');
  assert.equal(mod('inr').draft({ inr: 2.5, targetLow: 2, targetHigh: 3 }).tier, 'normal');
  assert.equal(mod('inr').draft({ inr: 1.7, targetLow: 2, targetHigh: 3 }).tier, 'high');
  assert.equal(mod('inr').draft({ inr: 1.7 }).tier, null);
});
test('CT: no automatic reading without a fully documented model', () => {
  assert.equal(core.ctModelStatus(null).usable, false);
  assert.equal(core.ctModelStatus({ name: 'x', version: '1' }).usable, false);
  assert.match(value('ct-review', {}, 'Automatic reading model'), /Not available/);
});
test('form input: ranges, options, dates', () => {
  const r = core.readFields(mod('lipid').fields, { totalChol: '9999', hdl: 'abc', triglycerides: '120', sex: 'x', testDate: '2026-13-45' });
  ['totalChol', 'hdl', 'sex', 'testDate', 'age'].forEach(k => { assert.equal(r.values[k], null); assert.ok(r.errors.some(e => e.k === k), k); });
  assert.equal(r.values.triglycerides, 120);
});

const obs = (code, v, unit, extra = {}) => ({ resourceType: 'Observation', status: 'final', subject: { reference: 'Patient/1' }, effectiveDateTime: '2026-05-01T08:00:00Z', code: { coding: [{ system: 'http://loinc.org', code }] }, valueQuantity: { value: v, code: unit }, ...extra });
test('FHIR: reads known codes, converts units, skips unsafe results', () => {
  const r = imp.parseFhir({ resourceType: 'Bundle', entry: [obs('2093-3', 5.2, 'mmol/L'), obs('2085-9', 50, 'mg/dL', { status: 'preliminary' }), obs('6301-6', 2.4, '{INR}'), obs('2571-8', 150, undefined),
    obs('2089-1', 100, 'mg/dL', { valueQuantity: { value: 100, code: 'mg/dL', comparator: '<' } })].map(resource => ({ resource })) });
  const by = imp.latest(r.readings);
  assert.equal(Math.round(by.totalChol.value), 201);
  assert.equal(by.inr.value, 2.4);
  assert.deepEqual(Object.keys(by).sort(), ['inr', 'totalChol']);
  assert.equal(r.skipped, 3);
  assert.throws(() => imp.parseFhir([obs('6301-6', 2, '1'), obs('6301-6', 2, '1', { subject: { reference: 'Patient/2' } })]), /MULTIPLE_PATIENTS/);
});
test('HL7 v2: only final numeric results with a date', () => {
  const msg = ['MSH|^~\\&|LAB|H|HV|HV|20260501||ORU^R01|1|P|2.5', 'PID|1||77', 'OBR|1|||L^Lipids|||20260501080000',
    'OBX|1|NM|2085-9^HDL^LN||48|mg/dL|||||F', 'OBX|2|NM|2571-8^TG^LN||150|mg/dL|||||P', 'OBX|3|NM|999^X^L||1|mg/dL|||||F'].join('\r');
  const r = imp.parseHl7(msg);
  assert.deepEqual(r.readings.map(x => [x.field, x.value, x.date]), [['hdl', 48, '2026-05-01']]);
  assert.equal(r.skipped, 2);
  assert.throws(() => imp.parseHl7('PID|1'), /NOT_HL7/);
});
test('Apple Health: newest value, and a file cut in pieces reads the same', async () => {
  const rec = (t, v, u, d) => `<Record type="HKQuantityTypeIdentifier${t}" sourceName="Watch" unit="${u}" startDate="${d} 08:00:00 +0200" value="${v}"/>`;
  const xml = `<HealthData>${rec('OxygenSaturation', '0.97', '%', '2026-05-02')}${rec('OxygenSaturation', '0.91', '%', '2026-05-01')}${rec('RestingHeartRate', '64', 'count/min', '2026-05-02')}</HealthData>`;
  const r = await imp.readFile({ name: 'export.xml', size: Buffer.byteLength(xml), slice: (a, b) => ({ arrayBuffer: async () => { const x = Buffer.from(xml).subarray(a, b); return x.buffer.slice(x.byteOffset, x.byteOffset + x.length); } }) });
  const by = imp.latest(r.readings);
  assert.equal(by.spo2Rest.value, 97);
  assert.equal(by.heartRate.value, 64);
});
test('spirometry curve and Bluetooth numbers', () => {
  const csv = Array.from({ length: 701 }, (_, i) => { const t = i / 100; return `${t},${(4 * (1 - Math.exp(-t / 0.5))).toFixed(4)}`; }).join('\n');
  const s = imp.parseSpirometryCsv(csv);
  assert.ok(Math.abs(s.fvc - 4) < 0.02 && Math.abs(s.fev1 - 3.46) < 0.03, JSON.stringify([s.fev1, s.fvc]));
  assert.throws(() => imp.parseSpirometryCsv('0,0\n1,2'), /TOO_SHORT/);
  assert.equal(imp.sfloat(98), 98);
  assert.equal(imp.sfloat(0xF3D4), 98);
  assert.equal(imp.sfloat(0x07ff), null);
  const v = new DataView(new Uint8Array([0, 97, 0, 72, 0]).buffer);
  assert.deepEqual(imp.parseOximeter(v), { spo2Rest: 97, heartRate: 72 });
  assert.equal(imp.parseHeartRate(new DataView(new Uint8Array([0, 66]).buffer)).heartRate, 66);
});

test('wallet: whole piastres, reversals, and no invented commission', () => {
  assert.equal(tools.toMinor('250.5'), 25050);
  ['0', '-5', '1.234', 'abc', ''].forEach(v => assert.equal(tools.toMinor(v), null, v));
  const e = [{ kind: 'income', amountMinor: 50000 }, { kind: 'income', amountMinor: 20000 }, { kind: 'reversal', amountMinor: 20000 }, { kind: 'payout', amountMinor: 10000 }];
  assert.deepEqual(tools.walletSummary(e, null), { collected: 50000, paidOut: 10000, rate: null, commission: null, net: null });
  assert.equal(tools.walletSummary(e, { commissionPercent: 10 }).net, 45000);
  assert.equal(tools.nextPayout(null), null);
  assert.equal(tools.nextPayout({ payoutDay: 5 }, new Date(2026, 11, 24)), '2027-01-05');
});
test('prescription checks and fingerprint', async () => {
  const item = { name: 'A 5 mg', dose: '1', frequency: 'daily', duration: '7 days' };
  assert.deepEqual(tools.validatePrescription({ licenceNo: '12345', items: [item, {}], notControlled: true }).errors, []);
  assert.deepEqual(tools.validatePrescription({ licenceNo: '', items: [{ name: 'A' }], notControlled: false }).errors, ['LICENCE', 'INCOMPLETE', 'CONTROLLED']);
  const rx = { patientId: 'p', patientName: 'P', doctorId: 'd', doctorName: 'D', licenceNo: '1', recordId: 'r', issuedOn: '2026-01-01', items: [item] };
  const h = await tools.prescriptionHash(rx);
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.notEqual(h, await tools.prescriptionHash({ ...rx, items: [{ ...item, dose: '2' }] }));
});
test('offline reports are encrypted, need the PIN, and are removed after ten wrong tries', async () => {
  const data = new Map();
  vault._storage = { getItem: k => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) };
  ['12345', '111111', '123456', 'abcdef'].forEach(p => assert.equal(vault.validPin(p), false, p));
  await vault.saveReports([{ title: 'SECRET-TITLE' }], '482917');
  assert.ok(![...data.values()].join().includes('SECRET-TITLE'));
  await assert.rejects(vault.openReports('482918'), /WRONG_PIN/);
  assert.equal((await vault.openReports('482917')).reports[0].title, 'SECRET-TITLE');
  for (let i = 0; i < 9; i += 1) await assert.rejects(vault.openReports('000001'), /WRONG_PIN/);
  await assert.rejects(vault.openReports('000001'), /REPORTS_REMOVED/);
  assert.equal(vault.status(), null);
  assert.throws(() => vault.saveCard({}), /EMPTY_CARD/);
});
test('storage: modules stay closed for real accounts until this version is signed off', async () => {
  const s = createStore(memoryBackend(), { uid: 'admin', name: 'A' }, false), m = mod('lipid');
  assert.equal(s.isOpen(m, await s.signoffs()), false);
  assert.equal(s.isOpen(mod('insurance'), {}), true);
  await s.sign(m, { specialist: 'X', licence: '1', signedOn: '2026-01-01' });
  await s.sign(mod('inr'), { specialist: 'X', licence: '1', signedOn: '2026-01-01' });
  assert.equal(s.isOpen(m, await s.signoffs()), true);
  assert.equal(s.isOpen(m, { lipid: { version: '0.9.0' } }), false);
  await s.unsign(m);
  assert.equal(s.isOpen(m, await s.signoffs()), false);
});
test('the patient\'s request holds answers only, never a draft score', async () => {
  const s = createStore(memoryBackend(), { uid: 'p', name: 'P' }, true), m = mod('lipid');
  await s.submit(m, m.validate({ totalChol: '200' }).values, false, { id: 'd', name: 'D' });
  const [r] = await s.myRecords();
  assert.equal(r.review, null);
  assert.ok(!JSON.stringify(r).match(/metrics|tier|redFlags/));
});

function fakeDb(seed) {
  const docs = new Map(Object.entries(seed));
  const ref = p => ({ path: p, get: async () => ({ exists: docs.has(p), data: () => docs.get(p) }) });
  const write = { update: (r, d) => docs.set(r.path, { ...docs.get(r.path), ...d }), set: (r, d) => docs.set(r.path, d), get: r => r.get() };
  return { docs, collection: c => ({ doc: id => ref(`${c}/${id}`), add: async d => { docs.set(`${c}/new1`, d); return { id: 'new1' }; } }), runTransaction: fn => fn(write) };
}
const ENV = { PAYMOB_SECRET_KEY: 's', PAYMOB_PUBLIC_KEY: 'p', PAYMOB_HMAC_SECRET: 'h', PAYMOB_INTEGRATION_CARD: '11' };
const seed = () => ({ 'users/d': { role: 'doctor', verifiedDoctor: true, doctorApplicationStatus: 'approved' }, 'users/p': { role: 'patient' }, 'expansion_records/r': { doctorId: 'd', patientId: 'p' } });
test('payments stay off without keys', async () => {
  const g = pay.createPaymentGateway({ db: fakeDb({}), env: {} });
  assert.deepEqual(g.status(), { enabled: false, methods: [] });
  await assert.rejects(g.createRequest({ uid: 'd' }, {}), e => e.statusCode === 503);
});
test('payments: the doctor sets the price, the patient cannot change it, a signed callback records it once', async () => {
  const db = fakeDb(seed()), sent = [];
  const g = pay.createPaymentGateway({ db, env: ENV, fetch: async (u, o) => { sent.push(JSON.parse(o.body)); return { ok: true, json: async () => ({ client_secret: 'cs' }) }; } });
  await assert.rejects(g.createRequest({ uid: 'p' }, { recordId: 'r', amountMinor: 50000 }), e => e.statusCode === 403);
  const { id } = await g.createRequest({ uid: 'd' }, { recordId: 'r', amountMinor: 50000 });
  await assert.rejects(g.checkout({ uid: 'other' }, id, 'card'), e => e.statusCode === 404);
  await assert.rejects(g.checkout({ uid: 'p' }, id, 'fawry'), e => e.code === 'INVALID_METHOD');
  assert.match((await g.checkout({ uid: 'p', name: 'A B' }, id, 'card')).url, /^https:\/\/accept\.paymob\.com\/unifiedcheckout\//);
  assert.equal(sent[0].amount, 50000);
  const t = { id: 9, amount_cents: 50000, currency: 'EGP', success: true, pending: false, created_at: '2026-05-01T00:00:00', order: { id: 3, merchant_order_id: sent[0].special_reference }, source_data: { type: 'card' } };
  const sign = x => pay.callbackSignature(x, 'h');
  await assert.rejects(g.handleCallback({ type: 'TRANSACTION', obj: t }, sign({ ...t, amount_cents: 1 })), e => e.statusCode === 401);
  await assert.rejects(g.handleCallback({ type: 'TRANSACTION', obj: t }, undefined), e => e.statusCode === 401);
  assert.deepEqual(await g.handleCallback({ type: 'TRANSACTION', obj: t }, sign(t)), { recorded: true });
  assert.deepEqual(await g.handleCallback({ type: 'TRANSACTION', obj: t }, sign(t)), { recorded: false });
  assert.equal(db.docs.get('expansion_ledger/paymob_9').amountMinor, 50000);
});
test('payments: a different amount is never marked as paid', async () => {
  const db = fakeDb({ ...seed(), 'payment_requests/x': { amountMinor: 50000, currency: 'EGP', status: 'unpaid', doctorId: 'd' } });
  const g = pay.createPaymentGateway({ db, env: ENV });
  const t = { id: 5, amount_cents: 100, currency: 'EGP', success: true, pending: false, order: { merchant_order_id: 'x_0a1b2c3d' } };
  assert.deepEqual(await g.handleCallback({ type: 'TRANSACTION', obj: t }, pay.callbackSignature(t, 'h')), { recorded: false });
  assert.equal(db.docs.get('payment_requests/x').status, 'mismatch');
});
test('rules, screen list and offline page know the same modules and files', () => {
  const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
  const rules = read('firestore.rules');
  core.MODULES.forEach(m => assert.ok(rules.includes(`'${m.info.id}'`), m.info.id));
  core.MODULES.filter(m => m.group === 'service').forEach(m => assert.ok(rules.match(/return id in \['ct-review'[^\]]*\]/)[0].includes(m.info.id)));
  const sw = read('app/sw.js');
  ['./offline.html', './modules/expansion/offline-page.js', './modules/expansion/offline-vault.js', './modules/expansion/offline.css'].forEach(f => { assert.ok(sw.includes(`"${f}"`), f); assert.ok(fs.existsSync(path.join(__dirname, '../app', f)), f); });
});

(async () => {
  let failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); console.log(`✓ ${name}`); } catch (e) { failed += 1; console.error(`✗ ${name}\n  ${e.stack.split('\n').slice(0, 4).join('\n  ')}`); }
  }
  console.log(`${tests.length - failed}/${tests.length} passed`);
  if (failed) process.exitCode = 1;
})();
