'use strict';
/**
 * Respiratory review API (#139-#190, #191-#250).
 *
 * Access: the owning patient may only start an analysis and gets no model result.
 * Model output lives in respiratory_analyses, which clients cannot read directly.
 * A doctor sees a case only while it is assigned to them, or a consultant while
 * a second opinion is requested from them. Every access is audited.
 */
const fs = require('fs');
const path = require('path');
const core = require('./shared/respiratory-core');
const ml = require('./respiratory-model');

const OPEN = ['submitted', 'triaged', 'assigned', 'pending', 'under_review', 'more_info_requested', 'escalated'];
const LOCKED = ['approved', 'closed'];
const SPECIALTIES = ['pulmonology', 'internal_medicine', 'family_medicine', 'critical_care', 'pediatrics', 'other'];
const DEGREES = ['specialist', 'consultant', 'professor'];

const SNIPPETS = [
  { id: 'inhaler', ar: 'استخدم البخاخ بالطريقة التي شرحها لك الطبيب، واطلب من الصيدلي مراجعة طريقتك.', en: 'Use your inhaler the way your doctor showed you, and ask the pharmacist to check your technique.', titleAr: 'استخدام البخاخ', titleEn: 'Inhaler technique' },
  { id: 'breathing', ar: 'تمرين زم الشفاه: شهيق هادئ من الأنف، ثم زفير بطيء من الفم والشفاه مضمومة. توقف إذا شعرت بدوخة.', en: 'Pursed-lip breathing: breathe in gently through the nose, then out slowly through pursed lips. Stop if you feel dizzy.', titleAr: 'تمارين التنفس', titleEn: 'Breathing exercise' },
  { id: 'tests', ar: 'أجرِ الفحوصات التي طلبها الطبيب وأحضر نتائجها في الزيارة القادمة.', en: 'Complete the tests your doctor requested and bring the results to your next visit.', titleAr: 'الفحوصات المطلوبة', titleEn: 'Requested tests' },
  { id: 'warning', ar: 'اتصل بالإسعاف 123 فوراً عند ضيق تنفس شديد أو ازرقاق الشفاه أو تشوش الوعي.', en: 'Call an ambulance (123) at once for severe breathlessness, blue lips or confusion.', titleAr: 'علامات الخطر', titleEn: 'Warning signs' }
];

const demoCase = (id, titleAr, titleEn, x) => ({ id, titleAr, titleEn, case: { id: `demo-${id}`, isDemo: true, status: 'submitted', ...x } });
const DEMOS = [
  demoCase('green', 'نزلة برد بسيطة', 'Simple cold', { calculatedAge: 28, patientGender: 'female', oxygenLevel: 98, respiratoryRate: 15, temperature: 37.1, priority: 'normal', coughNature: 'dry', coughDurationDays: 2, chestPainKey: 'no', assessment: { symptoms: { breathingDifficulty: 'no', coughSeverity: 'mild', durationDays: 2 } } }),
  demoCase('yellow', 'اشتباه ربو يحتاج متابعة', 'Suspected asthma, needs follow-up', { calculatedAge: 34, patientGender: 'male', oxygenLevel: 94, respiratoryRate: 22, temperature: 37, priority: 'high', mmrcGrade: 2, wheezing: 'yes', coughNature: 'dry', coughDurationDays: 10, chestPainKey: 'no', assessment: { symptoms: { breathingDifficulty: 'yes', coughSeverity: 'moderate', durationDays: 10 }, riskFactors: { keys: ['asthma'] } } }),
  demoCase('red', 'نقص أكسجين حاد', 'Severe hypoxia', { calculatedAge: 67, patientGender: 'male', oxygenLevel: 83, respiratoryRate: 34, temperature: 38.4, priority: 'urgent', mmrcGrade: 4, criticalSymptoms: ['cyanosis'], coughNature: 'productive', coughDurationDays: 5, chestPainKey: 'yes', assessment: { symptoms: { breathingDifficulty: 'yes', coughSeverity: 'severe', durationDays: 5 }, exposures: { smokingHistory: { cigaretteStatus: 'current' } } } })
];

/** Full doctor view of one case. Pure: no storage access. */
function analyse(model, caseData, history = []) {
  const f = core.readCase(caseData);
  const features = ml.featuresFromCase(f);
  const invalid = ml.validateFeatures(features);
  invalid.forEach(k => { features[k] = null; });
  const prediction = ml.predict(model, features);
  const full = core.analyzeCase({ ...caseData, mlAssessment: { tier: prediction.risk_class, confidence: prediction.confidence } }, history);
  return {
    prediction, invalidInputs: invalid, hybrid: full.hybrid, redFlags: full.redFlags, asthma: full.asthma, curb65: full.curb65, vitals: full.vitals, ranges: full.ranges,
    missingVitals: full.missingVitals, completeness: full.completeness, confidence: full.confidence, trend: full.trend, summary: full.summary,
    recommendations: full.recommendations,
    history: full.history.map(({ id, at, spo2, respiratoryRate }) => ({ id, at, spo2, respiratoryRate })),
    current: { spo2: f.spo2, respiratoryRate: f.respiratoryRate, temperature: f.temperature, heartRate: f.heartRate }
  };
}

function patientHeader(c, u = {}) {
  const text = v => (Array.isArray(v) ? v.filter(Boolean).join(', ') : String(v ?? '')).trim() || null;
  const f = core.readCase(c);
  return {
    name: text(c.patientName || c.name || u.name || u.displayName), age: f.age, sex: f.sex || (['male', 'female'].includes(u.biologicalSex) ? u.biologicalSex : null),
    smoking: f.smokingStatus !== 'unknown' ? f.smokingStatus : text(u.smokingStatus),
    allergies: text(u.drugAllergies || u.allergies || c.drugAllergies), chronic: text(u.chronicConditions || u.chronicDiseases || c.chronicConditions)
  };
}

const asPlain = v => JSON.parse(JSON.stringify(v));

function registerRespiratoryRoutes(app, deps) {
  const { getDb, FieldValue, requireAuth, requireVerifiedEmail, requireDoctor, requireAdmin, createRateLimiter, doctorAssignmentService, getVerifiedDoctorIdentity, audit, now = () => Date.now() } = deps;
  const model = ml.loadModel();
  const limit = createRateLimiter({ windowMs: 60000, maxRequests: 60, message: 'Too many requests.', keyGenerator: req => `resp:${req.user.uid}` });
  const base = '/api/respiratory';
  const doctor = [requireAuth, requireVerifiedEmail, requireDoctor, limit];
  const fail = (res, status, error, message) => res.status(status).json({ error, message });
  const log = (req, type, caseId, extra = {}) => audit(req, type, { caseId, ...extra });
  const wrap = fn => async (req, res) => {
    try {
      if (!getDb()) return fail(res, 503, 'CLINICAL_STORAGE_UNAVAILABLE');
      return await fn(req, res, getDb());
    } catch (err) {
      console.error('[RESPIRATORY]', req.method, req.path, err.message);
      return fail(res, 500, 'SERVER_ERROR', 'The request could not be completed.');
    }
  };

  async function readCaseDoc(db, id) {
    if (typeof id !== 'string' || !/^[\w-]{1,128}$/.test(id)) return null;
    const doc = await db.collection('cases').doc(id).get();
    return doc.exists ? { ...doc.data(), id: doc.id } : null;
  }
  const owns = (req, c) => (c.assignedDoctorId || c.doctorId || c.doctorUid) === req.user.uid;

  async function loadForDoctor(req, res, db, { consultant = false } = {}) {
    const c = await readCaseDoc(db, req.params.caseId);
    if (c && owns(req, c)) return c;
    if (c && consultant) {
      const opinion = await db.collection('respiratory_second_opinions').doc(`${c.id}_${req.user.uid}`).get();
      if (opinion.exists) return { ...c, viewerIsConsultant: true, opinionQuestion: opinion.data().question };
    }
    if (c) await log(req, 'UNAUTHORIZED_ACCESS_ATTEMPT', c.id);
    // Same answer for "missing" and "not yours", so case ids cannot be probed.
    fail(res, 404, 'CASE_NOT_FOUND', 'Case not found.');
    return null;
  }

  async function historyOf(db, c) {
    const pid = c.patientId || c.patientUid;
    if (!pid) return [];
    const snap = await db.collection('cases').where('patientId', '==', pid).get();
    return snap.docs.map(d => ({ ...d.data(), id: d.id })).filter(x => !x.isDemo);
  }

  async function store(db, c) {
    const result = analyse(model, c, await historyOf(db, c));
    const record = asPlain({ ...result, caseId: c.id, patientId: c.patientId || null, clinicalRevision: Number(c.clinicalRevision || 1), rulesTier: c.priority || null,
      features: ml.featuresFromCase(core.readCase(c)), modelVersion: result.prediction.model_version, modelSha256: model.sha256, inference_time_ms: result.prediction.inference_time_ms, analysedAt: new Date(now()).toISOString() });
    await db.collection('respiratory_analyses').doc(c.id).set(record, { merge: true });
    return record;
  }

  /** First real, currently approved doctor: the patient's own doctor, then the one they asked for. */
  async function findDoctor(c) {
    const held = await doctorAssignmentService.getPatientAssignedDoctor(c.patientId).catch(() => null);
    for (const id of [held?.doctorUid, held?.doctorId, c.requestedDoctorId]) {
      if (!id) continue;
      const identity = await getVerifiedDoctorIdentity(id).catch(() => null);
      if (identity?.status === 'approved' && identity.licenseStatus === 'active') return identity;
    }
    return null;
  }

  app.post(`${base}/cases/:caseId/submitted`, requireAuth, requireVerifiedEmail, limit, wrap(async (req, res, db) => {
    const c = await readCaseDoc(db, req.params.caseId);
    if (!c || c.patientId !== req.user.uid) return fail(res, 404, 'CASE_NOT_FOUND', 'Case not found.');
    if (!OPEN.includes(c.status)) return fail(res, 409, 'CASE_LOCKED', 'This assessment can no longer change.');
    let assigned = Boolean(c.assignedDoctorId);
    if (!assigned) {
      const identity = await findDoctor(c);
      if (identity) {
        const at = new Date(now()).toISOString();
        assigned = await db.runTransaction(async tx => {
          const ref = db.collection('cases').doc(c.id);
          const fresh = (await tx.get(ref)).data();
          if (fresh.assignedDoctorId) return true;
          tx.update(ref, { assignedDoctorId: identity.uid, assignedDoctorName: identity.name, status: 'assigned', assignedAt: at,
            statusHistory: FieldValue.arrayUnion({ status: 'assigned', previousStatus: fresh.status, changedAt: at, changedByRole: 'system', reason: 'Assigned to the patient\'s verified doctor' }) });
          return true;
        });
        await log(req, 'CASE_ASSIGNED', c.id, { doctorId: identity.uid });
      }
    }
    await store(db, c);
    // The patient learns only that the case is waiting. No tier, score or confidence.
    return res.json({ success: true, status: 'pending_doctor_review', assigned });
  }));

  app.get(`${base}/cases/:caseId`, ...doctor, wrap(async (req, res, db) => {
    const c = await loadForDoctor(req, res, db, { consultant: true });
    if (!c) return undefined;
    const [saved, user, checkIns, opinions] = await Promise.all([
      db.collection('respiratory_analyses').doc(c.id).get(),
      c.patientId ? db.collection('users').doc(c.patientId).get() : null,
      db.collection('respiratory_check_ins').where('caseId', '==', c.id).get(),
      db.collection('respiratory_second_opinions').where('caseId', '==', c.id).get()
    ]);
    let analysis = saved.exists ? saved.data() : null;
    const stale = !analysis || analysis.modelVersion !== model.version || analysis.clinicalRevision !== Number(c.clinicalRevision || 1);
    // A released case keeps the analysis the doctor saw when approving it.
    if (stale && (!LOCKED.includes(c.status) || !analysis)) analysis = await store(db, c);
    await log(req, 'RECORD_VIEWED', c.id, { recordType: 'respiratory_analysis' });
    return res.json({ success: true, header: patientHeader(c, user?.exists ? user.data() : {}), analysis, locked: LOCKED.includes(c.status),
      waiting: core.waitingInfo(core.submittedAt(c), now()), snippets: SNIPPETS, readOnly: Boolean(c.viewerIsConsultant), opinionQuestion: c.opinionQuestion || null,
      checkIns: checkIns.docs.map(d => d.data()), secondOpinions: opinions.docs.map(d => { const o = d.data(); return { consultantName: o.consultantName, question: o.question, answer: o.answer || null, status: o.status }; }) });
  }));

  app.get(`${base}/queue`, ...doctor, wrap(async (req, res, db) => {
    const snap = await db.collection('cases').where('assignedDoctorId', '==', req.user.uid).get();
    const cases = snap.docs.map(d => ({ ...d.data(), id: d.id })).filter(c => OPEN.includes(c.status));
    const queue = core.sortTriageQueue(cases).map(c => ({ id: c.id, status: c.status, tier: core.combineTiers({ rulesTier: c.priority === 'routine' ? 'normal' : c.priority, redFlags: core.detectRedFlags(core.readCase(c)) }).tier, waiting: core.waitingInfo(core.submittedAt(c), now()), spo2Missing: core.readCase(c).spo2 === null }));
    await log(req, 'RECORD_VIEWED', null, { recordType: 'respiratory_queue', count: queue.length });
    return res.json({ success: true, queue });
  }));

  app.post(`${base}/cases/:caseId/override`, ...doctor, wrap(async (req, res, db) => {
    const { tier, reason } = req.body || {};
    if (!core.TIERS.includes(tier) || String(reason || '').trim().length < 15) return fail(res, 400, 'INVALID_OVERRIDE', 'A tier and a clinical reason of at least 15 characters are required.');
    const c = await loadForDoctor(req, res, db);
    if (!c) return undefined;
    if (LOCKED.includes(c.status)) return fail(res, 409, 'CASE_LOCKED', 'An approved case cannot be changed.');
    const ref = db.collection('respiratory_analyses').doc(c.id);
    const saved = await ref.get();
    const analysis = saved.exists ? saved.data() : await store(db, c);
    const record = { caseId: c.id, doctorId: req.user.uid, suggestedTier: analysis.hybrid.tier, modelTier: analysis.prediction.risk_class, doctorTier: tier, reason: String(reason).trim().slice(0, 2000), modelVersion: analysis.modelVersion, features: analysis.features, createdAt: new Date(now()).toISOString() };
    await db.collection('respiratory_overrides').add(asPlain(record));
    await ref.set({ doctorTier: tier, doctorTierReason: record.reason }, { merge: true });
    await log(req, 'CASE_TIER_OVERRIDDEN', c.id, { from: record.suggestedTier, to: tier });
    return res.json({ success: true });
  }));

  app.post(`${base}/cases/:caseId/second-opinion`, ...doctor, wrap(async (req, res, db) => {
    const licence = core.normalizeDigits(req.body?.syndicateNumber).trim();
    const question = String(req.body?.question || '').trim();
    if (!/^\d{3,8}$/.test(licence) || question.length < 10) return fail(res, 400, 'INVALID_REQUEST', 'A consultant syndicate number and a question are required.');
    const c = await loadForDoctor(req, res, db);
    if (!c) return undefined;
    const found = await db.collection('doctor_applications').where('licenseNumber', '==', licence).get();
    const candidate = found.docs.map(d => d.data()).find(d => d.status === 'approved');
    const identity = candidate ? await getVerifiedDoctorIdentity(candidate.userId) : null;
    if (!identity || identity.status !== 'approved' || identity.licenseStatus !== 'active' || identity.uid === req.user.uid) return fail(res, 404, 'CONSULTANT_NOT_FOUND', 'No other verified doctor has this number.');
    await db.collection('respiratory_second_opinions').doc(`${c.id}_${identity.uid}`).set({ caseId: c.id, requestedBy: req.user.uid, consultantId: identity.uid, consultantName: identity.name, question: question.slice(0, 2000), status: 'requested', createdAt: new Date(now()).toISOString() });
    await log(req, 'SECOND_OPINION_REQUESTED', c.id, { consultantId: identity.uid });
    return res.json({ success: true, consultantName: identity.name });
  }));

  app.get(`${base}/second-opinions`, ...doctor, wrap(async (req, res, db) => {
    const snap = await db.collection('respiratory_second_opinions').where('consultantId', '==', req.user.uid).get();
    return res.json({ success: true, requests: snap.docs.map(d => d.data()).map(({ caseId, question, status, createdAt }) => ({ caseId, question, status, createdAt })) });
  }));

  app.post(`${base}/cases/:caseId/second-opinion/answer`, ...doctor, wrap(async (req, res, db) => {
    const answer = String(req.body?.answer || '').trim();
    if (answer.length < 10) return fail(res, 400, 'INVALID_REQUEST', 'An answer is required.');
    if (!/^[\w-]{1,128}$/.test(req.params.caseId)) return fail(res, 404, 'CASE_NOT_FOUND');
    const ref = db.collection('respiratory_second_opinions').doc(`${req.params.caseId}_${req.user.uid}`);
    if (!(await ref.get()).exists) return fail(res, 404, 'CASE_NOT_FOUND', 'Case not found.');
    await ref.set({ answer: answer.slice(0, 4000), status: 'answered', answeredAt: new Date(now()).toISOString() }, { merge: true });
    await log(req, 'SECOND_OPINION_ANSWERED', req.params.caseId);
    return res.json({ success: true });
  }));

  // ------------------------------------------------------ patient follow-up --
  app.get(`${base}/check-ins/due`, requireAuth, limit, wrap(async (req, res, db) => {
    const cases = (await db.collection('cases').where('patientId', '==', req.user.uid).get()).docs.map(d => ({ ...d.data(), id: d.id })).filter(c => c.status === 'approved' && c.approvedAt);
    const done = new Set((await db.collection('respiratory_check_ins').where('patientId', '==', req.user.uid).get()).docs.map(d => `${d.data().caseId}_${d.data().day}`));
    const ms = v => (v?.toMillis ? v.toMillis() : Date.parse(v));
    const due = cases.sort((a, b) => ms(b.approvedAt) - ms(a.approvedAt)).slice(0, 1).flatMap(c => {
      const days = Math.floor((now() - ms(c.approvedAt)) / 86400000);
      const day = days >= 7 && days <= 14 ? 7 : days >= 3 && days < 7 ? 3 : null;
      return day && !done.has(`${c.id}_${day}`) ? [{ caseId: c.id, day }] : [];
    });
    return res.json({ success: true, due });
  }));

  app.post(`${base}/check-ins`, requireAuth, limit, wrap(async (req, res, db) => {
    const { caseId, day, answers } = req.body || {};
    const c = await readCaseDoc(db, caseId);
    if (!c || c.patientId !== req.user.uid || c.status !== 'approved') return fail(res, 404, 'CASE_NOT_FOUND', 'Case not found.');
    const result = core.evaluateCheckIn(answers);
    if (![3, 7].includes(day) || !result.ok) return fail(res, 400, 'INVALID_REQUEST', 'All five answers are required.');
    const clean = Object.fromEntries(core.CHECKIN_KEYS.map(k => [k, answers[k]]));
    await db.collection('respiratory_check_ins').doc(`${c.id}_${day}`).set({ caseId: c.id, patientId: req.user.uid, day, answers: clean, trend: result.trend, needsFullAssessment: result.needsFullAssessment, createdAt: new Date(now()).toISOString() });
    return res.json({ success: true, needsFullAssessment: result.needsFullAssessment });
  }));

  // ------------------------------------------------------------ demo, admin --
  app.get(`${base}/demo`, ...doctor, (req, res) => res.json({ success: true, demos: DEMOS.map(d => ({ id: d.id, titleAr: d.titleAr, titleEn: d.titleEn, header: patientHeader({ ...d.case, name: d.titleEn }), analysis: analyse(model, d.case) })) }));

  app.get(`${base}/admin/summary`, requireAuth, requireAdmin, limit, wrap(async (req, res, db) => {
    const docs = (await db.collection('respiratory_analyses').limit(1000).get()).docs.map(d => d.data());
    const decided = docs.filter(d => d.releasedAt);
    const agreed = decided.filter(d => !d.doctorTier || d.doctorTier === d.hybrid.tier);
    const times = docs.map(d => d.inference_time_ms).filter(Number.isFinite).sort((a, b) => a - b);
    const file = name => fs.readFileSync(path.join(__dirname, 'models', name));
    return res.json({ success: true, evaluation: JSON.parse(file('evaluation.json')), modelSha256: model.sha256,
      images: { roc: `data:image/png;base64,${file('roc_curve.png').toString('base64')}`, confusion: `data:image/png;base64,${file('confusion_matrix.png').toString('base64')}` },
      agreement: { decided: decided.length, agreed: agreed.length, rate: decided.length ? Math.round(1000 * agreed.length / decided.length) / 10 : null },
      latency: { n: times.length, p95: times.length ? times[Math.ceil(times.length * 0.95) - 1] : null },
      drift: ml.drift(model, docs.map(d => d.features || {})), references: core.REFERENCES });
  }));

  return {
    /** Called after the existing approval endpoint has released the report. */
    async onApproved(caseId) {
      const db = getDb();
      const ref = db.collection('respiratory_analyses').doc(caseId);
      if ((await ref.get()).exists) await ref.set({ releasedAt: new Date(now()).toISOString() }, { merge: true });
    }
  };
}

/** Syndicate number, specialty and degree rules for doctor applications (#196-#205). */
function validateDoctorCredentials({ licenseNumber, specialtyKey, degree }) {
  const number = core.normalizeDigits(licenseNumber).trim();
  if (!/^\d{3,8}$/.test(number)) return { ok: false, error: 'INVALID_SYNDICATE_NUMBER', message: 'The syndicate number must be 3 to 8 digits.' };
  if (!SPECIALTIES.includes(specialtyKey)) return { ok: false, error: 'INVALID_SPECIALTY', message: 'Choose a specialty from the list.' };
  if (!DEGREES.includes(degree)) return { ok: false, error: 'INVALID_DEGREE', message: 'Choose a degree from the list.' };
  return { ok: true, licenseNumber: number };
}

/** Claims a syndicate number for one account. Fails when another account holds it. */
async function claimSyndicateNumber(db, number, userId) {
  const existing = await db.collection('doctor_applications').where('licenseNumber', '==', number).get();
  if (existing.docs.some(d => d.data().userId !== userId && ['pending', 'approved'].includes(d.data().status))) return false;
  return db.runTransaction(async tx => {
    const ref = db.collection('syndicate_numbers').doc(number);
    const doc = await tx.get(ref);
    // A claim that never became an application lapses after an hour, so numbers cannot be squatted.
    if (doc.exists && doc.data().userId !== userId && Date.now() - Date.parse(doc.data().claimedAt) < 3600000) return false;
    tx.set(ref, { userId, claimedAt: new Date().toISOString() });
    return true;
  });
}

module.exports = { registerRespiratoryRoutes, analyse, validateDoctorCredentials, claimSyndicateNumber, DEMOS, SNIPPETS, SPECIALTIES, DEGREES };
