'use strict';
// Runs only inside the Firestore emulator:
//   npx firebase emulators:exec --only firestore --project demo-healthvibe "node tests/firestore_assessment_rules.emulator.test.js"
const fs = require('fs');
const path = require('path');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');

(async () => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    console.log('SKIPPED: Firestore emulator is not running.');
    return;
  }
  const env = await initializeTestEnvironment({
    projectId: 'demo-healthvibe',
    firestore: { rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8') }
  });
  const as = (uid, claims = {}) => env.authenticatedContext(uid, { email_verified: true, role: 'patient', ...claims }).firestore();
  const minimal = { patientId: 'p1', status: 'triaged', priority: 'normal', oxygenLevel: 97, o2: 97 };
  const results = [];
  const check = async (name, promise) => {
    try { await promise; results.push([true, name]); } catch (e) { results.push([false, `${name}: ${String(e.message).slice(0, 160)}`]); }
  };

  await check('valid minimal assessment is accepted', assertSucceeds(as('p1').collection('cases').add(minimal)));
  await check('null server-owned keys (what the web form sends) are accepted', assertSucceeds(as('p1').collection('cases').add({
    ...minimal, assignedDoctorId: null, approvedAt: null, doctorNotes: null, approvingDoctorId: null
  })));
  await check('forged doctor assignment is rejected', assertFails(as('p1').collection('cases').add({ ...minimal, assignedDoctorId: 'd1' })));
  await check('forged doctor note is rejected', assertFails(as('p1').collection('cases').add({ ...minimal, doctorNotes: 'ok' })));
  await check('forged approval is rejected', assertFails(as('p1').collection('cases').add({ ...minimal, doctorApproved: true })));
  await check('assessment for another patient is rejected', assertFails(as('p2').collection('cases').add(minimal)));

  await env.cleanup();
  results.forEach(([ok, name]) => console.log(`${ok ? '✓' : '✗'} ${name}`));
  if (results.some(([ok]) => !ok)) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
