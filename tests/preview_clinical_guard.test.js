/** Preview clinical APIs: off in production, and limited to the patient named in the request. */
'use strict';

const assert = require('assert');
const { createPreviewClinicalGuard, isPreviewEnabled, namedPatients } = require('../backend/preview-clinical-guard');
const { runtimeSecret } = require('../backend/runtime-secret');

const DATA = {
  cases: [{ id: 'case1', patientId: 'patA', assignedDoctorId: 'drA' }],
  appointments: [{ id: 'ap1', patientId: 'patB', doctorId: 'drB' }],
  users: [{ id: 'patA', clinicId: 'clinic1' }]
};
const wrap = (row) => ({ exists: Boolean(row), data: () => row });
const db = {
  collection: (name) => ({
    where: (field, _op, value) => ({ get: async () => ({ docs: DATA[name].filter(r => r[field] === value).map(wrap) }) }),
    doc: (id) => ({ get: async () => wrap(DATA[name].find(r => r.id === id)) })
  })
};

const guard = createPreviewClinicalGuard({
  getDb: () => db,
  isProduction: false,
  isOwner: (user) => user.isOwner === true,
  getRole: (user) => user.role || 'patient',
  resolveClinic: async (req) => ({ clinicId: req.user.clinicId || null })
});

async function scope(user, url, body) {
  let status = 200;
  let passed = false;
  await guard.requirePatientScope(
    { user, originalUrl: url, query: Object.fromEntries(new URL(url, 'http://x').searchParams), body },
    { status(code) { status = code; return this; }, json() { return this; } },
    () => { passed = true; }
  );
  return passed ? 200 : status;
}

(async () => {
  assert.strictEqual(isPreviewEnabled({ isProduction: true, env: {} }), false);
  assert.strictEqual(isPreviewEnabled({ isProduction: true, env: { ENABLE_PREVIEW_CLINICAL_FEATURES: 'true' } }), true);
  assert.strictEqual(isPreviewEnabled({ isProduction: false, env: {} }), true);

  const patient = { uid: 'patA' };
  assert.strictEqual(await scope(patient, '/api/storage/patient-files/patA'), 200, 'own files');
  assert.strictEqual(await scope(patient, '/api/storage/patient-files/patB'), 403, 'path');
  assert.strictEqual(await scope(patient, '/api/reassessment/x?patientId=patB'), 403, 'query');
  assert.strictEqual(await scope(patient, '/api/radiology/upload', { patientId: 'patB' }), 403, 'body');
  assert.deepStrictEqual(namedPatients({ originalUrl: '/api/radiology/studies/patB' }), ['patB']);

  assert.strictEqual(await scope({ uid: 'drA', role: 'doctor' }, '/api/storage/patient-files/patA'), 200, 'doctor with a case');
  assert.strictEqual(await scope({ uid: 'drB', role: 'doctor' }, '/api/storage/patient-files/patB'), 200, 'doctor with an appointment');
  assert.strictEqual(await scope({ uid: 'drB', role: 'doctor' }, '/api/storage/patient-files/patA'), 403, 'other doctor');
  assert.strictEqual(await scope({ uid: 'drA', role: 'doctor' }, '/api/medical-viewer/cases/case1/findings'), 200);
  assert.strictEqual(await scope({ uid: 'drB', role: 'doctor' }, '/api/medical-viewer/cases/case1/findings'), 403);

  assert.strictEqual(await scope({ uid: 'adm', role: 'clinic_admin', clinicId: 'clinic1' }, '/api/storage/patient-files/patA'), 200);
  assert.strictEqual(await scope({ uid: 'adm', role: 'clinic_admin', clinicId: 'clinic2' }, '/api/storage/patient-files/patA'), 403);
  assert.strictEqual(await scope({ uid: 'adm', role: 'clinic_admin' }, '/api/storage/patient-files/patA'), 403);
  assert.strictEqual(await scope({ uid: 'own', isOwner: true }, '/api/storage/patient-files/patA'), 200);

  assert.notStrictEqual(runtimeSecret('HV_TEST_UNSET_SECRET'), runtimeSecret('HV_TEST_UNSET_SECRET'), 'no constant fallback');
  console.log('✅ preview clinical guard: all checks passed');
})().catch((err) => { console.error(err); process.exit(1); });
