'use strict';
/** Access rules of the specialty services (#923-#999). Runs through npm run test:rules. */
const fs = require('fs');
const path = require('path');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const firebase = require('firebase/compat/app').default || require('firebase/compat/app');
require('firebase/compat/firestore');

(async () => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) { console.log('SKIPPED: Firestore emulator is not running.'); return; }
  const env = await initializeTestEnvironment({ projectId: 'demo-specialty', firestore: { rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8') } });
  const now = () => firebase.firestore.FieldValue.serverTimestamp();
  // Every account field the shared checks look at is present, as on a real account: this is the
  // most expensive case, and Firestore refuses a request that passes 1000 expressions.
  const flags = { suspended: false, status: 'active', disabled: false, isSuspended: false, authzVersion: 3 };
  const account = data => ({ ...flags, accountStatus: 'active', emailVerified: true, ...data });
  const as = (uid, claims) => env.authenticatedContext(uid, { email: `${uid}@healthvibes.test`, email_verified: true, ...flags, ...claims }).firestore();
  const patient = as('p1', { role: 'patient' }), other = as('p2', { role: 'patient' }), unverified = as('p1', { role: 'patient', email_verified: false });
  const doctor = as('d1', { role: 'doctor' }), doctor2 = as('d2', { role: 'doctor' }), pending = as('d3', { role: 'doctor' });
  const admin = as('a1', { role: 'super_admin' }), support = as('s1', { role: 'support' });
  const ok = account({ role: 'doctor', verifiedDoctor: true, doctorApplicationStatus: 'approved' });
  const record = (o = {}) => ({ patientId: 'p1', patientName: 'P', doctorId: 'd1', doctorName: 'D', moduleId: 'insurance', moduleVersion: '1.0.0', inputs: { a: 1 }, urgent: false, consent: true, status: 'submitted', review: null, createdAt: now(), updatedAt: now(), ...o });
  await env.withSecurityRulesDisabled(async c => {
    const d = c.firestore();
    await d.doc('users/d1').set(ok); await d.doc('users/d2').set(ok); await d.doc('users/d3').set(account({ role: 'doctor', verifiedDoctor: false, doctorApplicationStatus: 'pending' }));
    await d.doc('users/p1').set(account({ role: 'patient' })); await d.doc('users/p2').set(account({ role: 'patient' }));
    await d.doc('users/p3').set(account({ role: 'patient', status: 'suspended' }));
    await d.doc('users/a1').set(account({ role: 'super_admin' })); await d.doc('users/s1').set(account({ role: 'support' }));
    await d.doc('appointments/v1').set({ patientId: 'p1', doctorId: 'd1', status: 'confirmed' });
    await d.doc('appointments/v2').set({ patientId: 'p1', doctorId: 'd1', status: 'cancelled' });
    await d.doc('expansion_records/done').set({ ...record(), createdAt: 1, updatedAt: 1, status: 'approved', review: { note: 'x' } });
  });
  let failed = 0;
  // A write the emulator cannot answer is retried for ever, so every check has a time limit.
  const limit = p => { let t; return Promise.race([p, new Promise((_, f) => { t = setTimeout(() => f(new Error('no answer after 20 seconds')), 20000); })]).finally(() => clearTimeout(t)); };
  const fail = m => { failed += 1; console.error(`✗ ${m}`); if (process.env.GITHUB_ACTIONS) console.log(`::error title=Specialty rules::${m.replace(/\s+/g, ' ')}`); };
  const yes = async (n, p) => { try { await limit(assertSucceeds(p)); console.log(`✓ ${n}`); } catch (e) { fail(`${n}: ${String(e.message).slice(0, 300)}`); } };
  const no = async (n, p) => { try { await limit(assertFails(p)); console.log(`✓ ${n}`); } catch (e) { fail(`${n}: was allowed or failed otherwise: ${String(e.message).slice(0, 200)}`); } };
  const R = db => db.collection('expansion_records');

  await yes('patient sends a request', R(patient).doc('r1').set(record()));
  await no('unconfirmed email cannot send', R(unverified).add(record()));
  await no('suspended patient cannot send', R(as('p3', { role: 'patient' })).add(record({ patientId: 'p3' })));
  await no('a session from before an access change cannot send', R(as('p1', { role: 'patient', authzVersion: 2 })).add(record()));
  await no('doctor cannot send as a patient', R(doctor2).add(record({ patientId: 'd2' })));
  await no('cannot send for someone else', R(other).add(record()));
  await no('cannot send to an unverified doctor', R(patient).add(record({ doctorId: 'd3' })));
  await no('cannot send a ready-made result', R(patient).add(record({ status: 'approved', review: { note: 'ok' } })));
  await no('cannot add extra fields', R(patient).add(record({ tier: 'normal' })));
  await no('cannot send without consent', R(patient).add(record({ consent: false })));
  await no('medical module is closed before sign-off', R(patient).add(record({ moduleId: 'lipid' })));
  await no('patient cannot sign off a module', patient.doc('system_settings/clinical_signoff').set({ modules: { lipid: { version: '1.0.0' } } }));
  await no('doctor cannot sign off a module', doctor.doc('system_settings/clinical_signoff').set({ modules: { lipid: { version: '1.0.0' } } }));
  await yes('administrator records the sign-off', admin.doc('system_settings/clinical_signoff').set({ modules: { lipid: { version: '1.0.0' } } }));
  await yes('module opens after sign-off', R(patient).add(record({ moduleId: 'lipid' })));
  await no('another version stays closed', R(patient).add(record({ moduleId: 'lipid', moduleVersion: '2.0.0' })));
  await no('unknown module is refused', R(patient).add(record({ moduleId: 'zzz' })));
  await yes('assigned doctor reads', R(doctor).doc('r1').get());
  await yes('assigned doctor lists own', R(doctor).where('doctorId', '==', 'd1').get());
  await yes('patient lists own', R(patient).where('patientId', '==', 'p1').get());
  await no('another doctor cannot read', R(doctor2).doc('r1').get());
  await no('another patient cannot read', R(other).doc('r1').get());
  await no('support cannot read', R(support).doc('r1').get());
  await no('administrator cannot read', R(admin).doc('r1').get());
  const review = { status: 'approved', review: { note: 'ok', values: {}, metrics: [], tier: null }, updatedAt: now() };
  await no('patient cannot approve', R(patient).doc('r1').update(review));
  await no('another doctor cannot approve', R(doctor2).doc('r1').update(review));
  await no('doctor cannot change the answers', R(doctor).doc('r1').update({ ...review, inputs: { a: 2 } }));
  await no('approval needs a note', R(doctor).doc('r1').update({ ...review, review: { ...review.review, note: '' } }));
  await yes('assigned doctor approves', R(doctor).doc('r1').update(review));
  await no('approval cannot be changed', R(doctor).doc('r1').update({ ...review, status: 'needs_info' }));
  await no('approved request cannot be deleted', R(patient).doc('r1').delete());
  await yes('patient sends another request', R(patient).doc('r2').set(record()));
  await yes('patient withdraws an open request', R(patient).doc('r2').delete());

  const rx = (o = {}) => ({ patientId: 'p1', patientName: 'P', doctorId: 'd1', doctorName: 'D', licenceNo: '123', recordId: 'r1', issuedOn: '2026-01-01', items: [{ name: 'A' }], hash: 'h', status: 'issued', createdAt: now(), ...o });
  const X = db => db.collection('expansion_prescriptions');
  await yes('doctor issues from an approved request', X(doctor).doc('x1').set(rx()));
  await no('not for another patient', X(doctor).add(rx({ patientId: 'p2' })));
  await no('not by another doctor', X(doctor2).add(rx({ doctorId: 'd2' })));
  await no('not by the patient', X(patient).add(rx()));
  await yes('patient reads own prescription', X(patient).doc('x1').get());
  await no('issued prescription cannot be edited', X(doctor).doc('x1').update({ items: [{ name: 'B' }] }));
  await yes('issued prescription can be cancelled', X(doctor).doc('x1').update({ status: 'cancelled' }));
  await no('cancelled prescription cannot return', X(doctor).doc('x1').update({ status: 'issued' }));

  const entry = (o = {}) => ({ doctorId: 'd1', kind: 'income', amountMinor: 1000, currency: 'EGP', method: 'cash', note: '', reversalOf: null, date: '2026-01-01', createdBy: 'd1', createdAt: now(), ...o });
  const L = db => db.collection('expansion_ledger');
  await yes('doctor records income', L(doctor).doc('l1').set(entry()));
  await no('entry cannot be edited', L(doctor).doc('l1').update({ amountMinor: 1 }));
  await no('entry cannot be deleted', L(doctor).doc('l1').delete());
  await no('doctor cannot record a payout', L(doctor).add(entry({ kind: 'payout' })));
  await no('no negative amounts', L(doctor).add(entry({ amountMinor: -5 })));
  await no('no entries for another doctor', L(doctor2).add(entry({ createdBy: 'd2' })));
  await yes('administrator records a payout', L(admin).add(entry({ kind: 'payout', method: 'bank', createdBy: 'a1' })));
  await no('another doctor cannot read entries', L(doctor2).doc('l1').get());
  await yes('administrator sets commission', admin.doc('system_settings/finance_policy').set({ commissionPercent: 10, payoutDay: 5 }));
  await no('doctor cannot set commission', doctor.doc('system_settings/finance_policy').set({ commissionPercent: 0, payoutDay: 5 }));

  const tr = { patientId: 'p1', patientName: 'P', doctorId: 'd1', doctorName: 'D', amountMinor: 1000, currency: 'EGP', method: 'instapay', reference: 'REF1', status: 'reported', createdAt: now() };
  const T = db => db.collection('expansion_transfers');
  await yes('patient reports a transfer', T(patient).doc('t1').set(tr));
  await no('patient cannot confirm it', T(patient).doc('t1').update({ status: 'confirmed' }));
  await no('cannot arrive confirmed', T(patient).add({ ...tr, status: 'confirmed' }));
  await yes('doctor confirms it', T(doctor).doc('t1').update({ status: 'confirmed' }));

  const lic = { doctorId: 'd1', doctorName: 'D', country: 'SA', number: '123', status: 'pending', createdAt: now() };
  await yes('doctor sends a licence', doctor.doc('regional_licences/d1_SA').set(lic));
  await no('doctor cannot verify own licence', doctor.doc('regional_licences/d1_SA').update({ status: 'verified' }));
  await no('unverified doctor cannot send one', pending.doc('regional_licences/d3_SA').set({ ...lic, doctorId: 'd3' }));
  await yes('administrator verifies', admin.doc('regional_licences/d1_SA').update({ status: 'verified' }));

  const video = (o = {}) => ({ source: 'appointment', patientId: 'p1', patientName: 'P', doctorId: 'd1', doctorName: 'D', offer: 'sdp', answer: null, createdAt: now(), ...o });
  await yes('doctor opens a call for a confirmed visit', doctor.doc('video_sessions/v1').set(video()));
  await no('not for a cancelled visit', doctor.doc('video_sessions/v2').set(video()));
  await no('not with another patient', doctor.doc('video_sessions/v1').set(video({ patientId: 'p2' })));
  await no('another doctor cannot take the call', doctor2.doc('video_sessions/v1').set(video({ doctorId: 'd2' })));
  await yes('doctor opens a call from a request', doctor.doc('video_sessions/r1').set(video({ source: 'record' })));
  await yes('patient finds the call', patient.collection('video_sessions').where('patientId', '==', 'p1').get());
  await no('a stranger cannot read it', other.doc('video_sessions/v1').get());
  await no('a stranger cannot answer', other.doc('video_sessions/v1').update({ answer: 'x' }));
  await no('patient cannot change the offer', patient.doc('video_sessions/v1').update({ answer: 'x', offer: 'y' }));
  await yes('patient answers', patient.doc('video_sessions/v1').update({ answer: 'sdp' }));
  await no('only one answer', patient.doc('video_sessions/v1').update({ answer: 'again' }));
  await yes('either side ends the call', patient.doc('video_sessions/v1').delete());
  await no('payment requests are server-only', doctor.collection('payment_requests').add({ amountMinor: 1 }));

  await limit(env.cleanup());
  if (failed) console.error(`${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch(e => {
  // Exit at once: open Firestore connections would otherwise keep the process, and the whole CI job, running.
  console.error(e);
  if (process.env.GITHUB_ACTIONS) console.log(`::error title=Specialty rules::${String(e && e.stack).slice(0, 600).replace(/\s+/g, ' ')}`);
  process.exit(1);
});
