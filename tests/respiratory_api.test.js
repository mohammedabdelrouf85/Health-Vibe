'use strict';
// #143, #145, #163, #164, #173, #177, #181, #187, #193, #198, #211-#250: real HTTP
// calls against the real routes, with an in-memory stand-in for Firestore.
const assert = require('assert');
const http = require('http');
const path = require('path');
const express = require(require.resolve('express', { paths: [path.join(__dirname, '../backend')] }));
const { registerRespiratoryRoutes, validateDoctorCredentials, claimSyndicateNumber } = require('../backend/respiratory-routes');

const tables = {};
const table = n => (tables[n] ||= new Map());
const snap = (id, v) => ({ id, exists: v !== undefined, data: () => (v === undefined ? undefined : structuredClone(v)) });
const query = (n, filters = []) => ({
  where: (k, _op, v) => query(n, [...filters, [k, v]]), limit: () => query(n, filters),
  get: async () => ({ docs: [...table(n)].filter(([, v]) => filters.every(([k, x]) => v[k] === x)).map(([id, v]) => snap(id, v)) })
});
const union = Symbol('union');
const write = (n, id, v, merge) => {
  const old = table(n).get(id) || {};
  const next = merge ? { ...old } : {};
  for (const [k, x] of Object.entries(v)) next[k] = x && x[union] ? [...(old[k] || []), x[union]] : x;
  table(n).set(id, structuredClone(next));
};
const ref = (n, id) => ({ n, id, get: async () => snap(id, table(n).get(id)), set: async (v, o) => write(n, id, v, o?.merge) });
let auto = 0;
const db = { collection: n => ({ ...query(n), doc: id => ref(n, id), add: async v => write(n, `auto${++auto}`, v) }),
  runTransaction: fn => fn({ get: r => r.get(), set: (r, v) => write(r.n, r.id, v), update: (r, v) => write(r.n, r.id, v, true) }) };

const users = { pat: 'patient', pat2: 'patient', doc: 'doctor', doc2: 'doctor', cons: 'doctor', boss: 'admin' };
const identities = { doc: 'approved', doc2: 'approved', cons: 'approved', pend: 'pending' };
const audits = [];
let clock = Date.now();
const requireAuth = (req, res, next) => { const uid = req.headers['x-user']; if (!users[uid]) return res.status(401).json({ error: 'UNAUTHENTICATED' }); req.user = { uid }; return next(); };
const role = r => (req, res, next) => (users[req.user.uid] === r ? next() : res.status(403).json({ error: 'ACCESS_DENIED' }));
const limiter = ({ maxRequests }) => { const n = {}; return (req, res, next) => ((n[req.user.uid] = (n[req.user.uid] || 0) + 1) > maxRequests ? res.status(429).json({ error: 'RATE' }) : next()); };
const app = express();
app.use(express.json());
const hooks = registerRespiratoryRoutes(app, {
  getDb: () => db, FieldValue: { arrayUnion: v => ({ [union]: v }) }, requireAuth, requireVerifiedEmail: (q, s, n) => n(), requireDoctor: role('doctor'), requireAdmin: role('admin'), createRateLimiter: limiter,
  doctorAssignmentService: { getPatientAssignedDoctor: async id => (id === 'pat2' ? { doctorId: 'invented_doctor' } : null) },
  getVerifiedDoctorIdentity: async uid => (identities[uid] ? { uid, name: `Dr ${uid}`, status: identities[uid], licenseStatus: 'active' } : null),
  audit: async (req, type, details) => { audits.push({ uid: req.user.uid, type, ...details }); }, now: () => clock
});

(async () => {
  const server = http.createServer(app);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const call = async (uid, method, url, body) => {
    const r = await fetch(`http://127.0.0.1:${server.address().port}/api/respiratory${url}`, { method, headers: { 'Content-Type': 'application/json', 'x-user': uid }, body: body && JSON.stringify(body) });
    return { status: r.status, body: await r.json() };
  };
  const make = (id, x = {}) => table('cases').set(id, { patientId: 'pat', patientName: 'Test', status: 'triaged', priority: 'normal', oxygenLevel: 97, respiratoryRate: 16, calculatedAge: 45, patientGender: 'male', submittedAt: new Date(clock - 3 * 3600e3).toISOString(), requestedDoctorId: 'doc', assessment: { symptoms: { breathingDifficulty: 'no', coughSeverity: 'mild', durationDays: 3 } }, ...x });
  try {
    make('c1', { oxygenLevel: 85 });
    assert.strictEqual((await call('nobody', 'POST', '/cases/c1/submitted')).status, 401);
    assert.strictEqual((await call('pat2', 'POST', '/cases/c1/submitted')).status, 404, 'Another patient cannot touch the case.');
    const sent = await call('pat', 'POST', '/cases/c1/submitted');
    assert.deepStrictEqual(sent.body, { success: true, status: 'pending_doctor_review', assigned: true }, 'Patient must see no score.');
    assert.strictEqual(table('cases').get('c1').assignedDoctorId, 'doc');

    make('c2', { patientId: 'pat2', requestedDoctorId: 'pend' });
    assert.strictEqual((await call('pat2', 'POST', '/cases/c2/submitted')).body.assigned, false, 'Unverified or invented doctors never receive patients.');

    const view = await call('doc', 'GET', '/cases/c1');
    assert.strictEqual(view.body.analysis.hybrid.tier, 'urgent');
    assert.ok(view.body.waiting.breached && view.body.waiting.minutes === 180);
    assert.strictEqual(view.body.header.allergies, null, 'Unknown allergies stay unknown.');
    assert.strictEqual(table('respiratory_analyses').get('c1').inference_time_ms >= 0, true);
    for (const [who, code] of [['doc2', 404], ['pat', 403], ['boss', 403]]) assert.strictEqual((await call(who, 'GET', '/cases/c1')).status, code, `${who} must not read the case`);
    assert.strictEqual((await call('doc2', 'GET', '/cases/none')).status, 404);
    assert.ok(audits.some(a => a.uid === 'doc2' && a.type === 'UNAUTHORIZED_ACCESS_ATTEMPT'));

    assert.strictEqual((await call('doc', 'POST', '/cases/c1/override', { tier: 'high', reason: 'short' })).status, 400);
    assert.strictEqual((await call('doc2', 'POST', '/cases/c1/override', { tier: 'high', reason: 'Reviewed by phone, stable now' })).status, 404);
    assert.strictEqual((await call('doc', 'POST', '/cases/c1/override', { tier: 'high', reason: 'Reviewed by phone, stable now' })).status, 200);
    assert.strictEqual(table('respiratory_overrides').size, 1);

    table('doctor_applications').set('a', { userId: 'cons', licenseNumber: '12345', status: 'approved' });
    assert.strictEqual((await call('cons', 'GET', '/cases/c1')).status, 404);
    assert.strictEqual((await call('doc', 'POST', '/cases/c1/second-opinion', { syndicateNumber: '١٢٣٤٥', question: 'Do you agree with referral?' })).status, 200);
    const consult = await call('cons', 'GET', '/cases/c1');
    assert.strictEqual(consult.body.readOnly, true);
    assert.strictEqual((await call('cons', 'POST', '/cases/c1/override', { tier: 'high', reason: 'Consultant tries to change it' })).status, 404);
    assert.strictEqual((await call('cons', 'POST', '/cases/c1/second-opinion/answer', { answer: 'Yes, refer to emergency.' })).status, 200);

    make('g', { assignedDoctorId: 'doc', status: 'assigned', submittedAt: new Date(clock - 9e6).toISOString() });
    make('y', { assignedDoctorId: 'doc', status: 'assigned', priority: 'high' });
    const queue = (await call('doc', 'GET', '/queue')).body.queue;
    assert.deepStrictEqual(queue.map(q => q.tier), ['urgent', 'high', 'normal']);
    assert.deepStrictEqual((await call('doc2', 'GET', '/queue')).body.queue, []);

    Object.assign(table('cases').get('c1'), { status: 'approved', approvedAt: new Date(clock).toISOString() });
    await hooks.onApproved('c1');
    assert.strictEqual((await call('doc', 'POST', '/cases/c1/override', { tier: 'normal', reason: 'Trying to edit after approval' })).status, 409);
    assert.deepStrictEqual((await call('pat', 'GET', '/check-ins/due')).body.due, []);
    clock += 3 * 86400e3;
    assert.deepStrictEqual((await call('pat', 'GET', '/check-ins/due')).body.due, [{ caseId: 'c1', day: 3 }]);
    const answers = { breathing: 'worse', cough: 'same', fever: 'same', sleep: 'same', planFollowed: 'yes' };
    assert.strictEqual((await call('pat', 'POST', '/check-ins', { caseId: 'c1', day: 3, answers: { breathing: 'worse' } })).status, 400);
    assert.strictEqual((await call('pat', 'POST', '/check-ins', { caseId: 'c1', day: 3, answers })).body.needsFullAssessment, true);
    assert.deepStrictEqual((await call('pat', 'GET', '/check-ins/due')).body.due, []);

    assert.strictEqual((await call('doc', 'GET', '/admin/summary')).status, 403);
    const admin = (await call('boss', 'GET', '/admin/summary')).body;
    assert.deepStrictEqual(admin.agreement, { decided: 1, agreed: 0, rate: 0 });
    assert.strictEqual(admin.evaluation.clinically_validated, false);
    const demos = (await call('doc', 'GET', '/demo')).body.demos;
    assert.deepStrictEqual(demos.map(d => d.analysis.hybrid.tier), ['normal', 'high', 'urgent']);
    demos.forEach(d => assert.ok(!/\d+\s*(mg|mcg|مجم)/i.test(JSON.stringify(d.analysis.recommendations)), 'Automatic text must not contain doses.'));

    // #177: 50 patients submit at the same moment.
    for (let i = 0; i < 50; i++) { users[`p${i}`] = 'patient'; make(`load${i}`, { patientId: `p${i}` }); }
    const t = performance.now();
    const all = await Promise.all(Array.from({ length: 50 }, (_, i) => call(`p${i}`, 'POST', `/cases/load${i}/submitted`)));
    const ms = Math.round(performance.now() - t);
    assert.ok(all.every(r => r.status === 200 && r.body.assigned));
    assert.strictEqual([...table('respiratory_analyses').keys()].filter(k => k.startsWith('load')).length, 50);
    let last; for (let i = 0; i < 70; i++) last = await call('pat2', 'GET', '/check-ins/due');
    assert.strictEqual(last.status, 429, 'Rate limit must apply.');

    assert.strictEqual(validateDoctorCredentials({ licenseNumber: 'AB12', specialtyKey: 'pulmonology', degree: 'consultant' }).error, 'INVALID_SYNDICATE_NUMBER');
    assert.strictEqual(validateDoctorCredentials({ licenseNumber: '٤٤٨٢١', specialtyKey: 'pulmonology', degree: 'consultant' }).licenseNumber, '44821');
    assert.strictEqual(validateDoctorCredentials({ licenseNumber: '44821', specialtyKey: 'x', degree: 'consultant' }).error, 'INVALID_SPECIALTY');
    assert.strictEqual(await claimSyndicateNumber(db, '44821', 'doc'), true);
    assert.strictEqual(await claimSyndicateNumber(db, '44821', 'doc2'), false, 'One number, one doctor.');
    assert.strictEqual(await claimSyndicateNumber(db, '12345', 'doc2'), false, 'Numbers in old applications are also protected.');
    console.log(`Respiratory API: isolation, workflow, lock, limits and 50 simultaneous assessments (${ms} ms) passed.`);
  } finally { server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
