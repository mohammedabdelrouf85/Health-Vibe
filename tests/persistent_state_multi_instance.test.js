/**
 * Multi-Instance & Restart-Survival Persistence Test Suite
 *
 * Verifies that rate limits, auth/OTP lockouts, email OTPs, billing subscriptions,
 * revenue ledger entries, and clinical follow-up plans survive restarts and are
 * shared cleanly across two independent server instances backed by Firestore (or Redis).
 */

'use strict';

const assert = require('node:assert/strict');
const firestoreTtlStore = require('../backend/scaling/firestore-ttl-store');
const billingService = require('../backend/billing-service');
const caseFollowupService = require('../backend/case-followup-service');
const { ApiRateLimiter, RATE_LIMIT_TIERS } = require('../backend/scaling/api-rate-limiter');

function createInMemoryFirestore() {
  const store = new Map(); // "collection/docId" -> cloned object

  const clone = (val) => (val === undefined ? undefined : JSON.parse(JSON.stringify(val)));
  const docKey = (col, id) => `${col}/${id}`;

  const makeDocRef = (col, id) => ({
    id,
    collectionName: col,
    async get() {
      const k = docKey(col, id);
      return { id, exists: store.has(k), data: () => clone(store.get(k)) };
    },
    async set(data, opts = {}) {
      const k = docKey(col, id);
      if (opts && opts.merge && store.has(k)) {
        store.set(k, { ...clone(store.get(k)), ...clone(data) });
      } else {
        store.set(k, clone(data));
      }
    },
    async update(data) {
      const k = docKey(col, id);
      if (!store.has(k)) throw new Error(`Document ${k} does not exist`);
      store.set(k, { ...clone(store.get(k)), ...clone(data) });
    },
    async delete() {
      store.delete(docKey(col, id));
    }
  });

  const makeQuery = (col, filters = []) => ({
    where(field, op, value) {
      return makeQuery(col, [...filters, { field, op, value }]);
    },
    limit(n) {
      return {
        async get() {
          const all = [];
          for (const [k, v] of store.entries()) {
            if (!k.startsWith(`${col}/`)) continue;
            if (filters.every(f => f.op === '==' && v[f.field] === f.value)) {
              all.push({ id: k.slice(col.length + 1), data: () => clone(v) });
            }
          }
          const docs = all.slice(0, n);
          return { empty: docs.length === 0, docs };
        }
      };
    },
    async get() {
      const docs = [];
      for (const [k, v] of store.entries()) {
        if (!k.startsWith(`${col}/`)) continue;
        if (filters.every(f => f.op === '==' && v[f.field] === f.value)) {
          docs.push({ id: k.slice(col.length + 1), data: () => clone(v) });
        }
      }
      return { empty: docs.length === 0, docs };
    }
  });

  return {
    _store: store,
    collection(col) {
      return {
        doc: (id) => makeDocRef(col, id),
        where: (field, op, value) => makeQuery(col, [{ field, op, value }]),
        limit: (n) => makeQuery(col).limit(n),
        get: () => makeQuery(col).get()
      };
    },
    async runTransaction(fn) {
      const tx = {
        get: (docRef) => docRef.get(),
        set: (docRef, data, opts) => docRef.set(data, opts),
        update: (docRef, data) => docRef.update(data),
        delete: (docRef) => docRef.delete()
      };
      return fn(tx);
    }
  };
}

async function runTests() {
  const sharedDb = createInMemoryFirestore();
  const baseTime = Date.now();

  // 1. Sliding window rate limit shared across 2 instances (with TTL)
  const rl1 = await firestoreTtlStore.checkAndRecordSlidingWindow({
    db: sharedDb, key: 'ip:1.2.3.4', windowMs: 60000, maxRequests: 2, nowMs: baseTime
  });
  const rl2 = await firestoreTtlStore.checkAndRecordSlidingWindow({
    db: sharedDb, key: 'ip:1.2.3.4', windowMs: 60000, maxRequests: 2, nowMs: baseTime + 100
  });
  const rl3 = await firestoreTtlStore.checkAndRecordSlidingWindow({
    db: sharedDb, key: 'ip:1.2.3.4', windowMs: 60000, maxRequests: 2, nowMs: baseTime + 200
  });
  assert.equal(rl1.allowed, true);
  assert.equal(rl1.backend, 'firestore');
  assert.equal(rl2.allowed, true);
  assert.equal(rl3.allowed, false);

  // ApiRateLimiter across two distinct instances sharing Firestore
  const instanceA = new ApiRateLimiter({ db: sharedDb });
  const instanceB = new ApiRateLimiter({ db: sharedDb });
  const tier = { ...RATE_LIMIT_TIERS.AUTH_SECURITY, maxRequests: 2, burstAllowance: 0 };
  const a1 = await instanceA.checkRateLimit('uid:u1', tier);
  const b1 = await instanceB.checkRateLimit('uid:u1', tier);
  const b2 = await instanceB.checkRateLimit('uid:u1', tier);
  assert.equal(a1.allowed, true);
  assert.equal(b1.allowed, true);
  assert.equal(b2.allowed, false);
  instanceA.destroy();
  instanceB.destroy();

  // 2. OTP lockout shared across instances & restart
  for (let i = 0; i < 5; i++) {
    await firestoreTtlStore.recordLockoutFailure({
      db: sharedDb, key: 'otp:user_42', maxAttempts: 5, lockoutMs: 900000, nowMs: baseTime + i
    });
  }
  const lockedState = await firestoreTtlStore.getLockoutState({
    db: sharedDb, key: 'otp:user_42', nowMs: baseTime + 1000
  });
  assert.equal(lockedState.locked, true);
  assert.equal(lockedState.backend, 'firestore');
  await firestoreTtlStore.clearLockoutState({ db: sharedDb, key: 'otp:user_42' });
  const clearedState = await firestoreTtlStore.getLockoutState({
    db: sharedDb, key: 'otp:user_42', nowMs: baseTime + 2000
  });
  assert.equal(clearedState.locked, false);

  // 3. Billing subscriptions & atomic usage across instances
  const sub1 = await billingService.getClinicSubscription(sharedDb, 'clinic_multi_1');
  assert.equal(sub1.status, 'trialing');
  await billingService.recordAssessmentUsage(sharedDb, 'clinic_multi_1');
  await billingService.recordAssessmentUsage(sharedDb, 'clinic_multi_1');
  const subAfter = await billingService.getClinicSubscription(sharedDb, 'clinic_multi_1');
  assert.equal(subAfter.usage.assessmentsThisMonth, 2);

  await billingService.recordLedgerEntry(sharedDb, {
    entryType: billingService.LEDGER_ENTRY_TYPES.PAYMENT_RECEIVED,
    clinicId: 'clinic_multi_1',
    planId: 'DOCTOR_STARTER',
    grossAmount: 499,
    paymentMethod: billingService.PAYMENT_METHODS.INSTAPAY
  });
  const ledger = await billingService.getLedgerEntries(sharedDb, { clinicId: 'clinic_multi_1' });
  assert.equal(ledger.length, 1);

  // 4. Case follow-up plans surviving restart
  caseFollowupService.setDatabase(sharedDb);
  const doctor = {
    uid: 'doc_1', name: 'Dr. Test', licenseNumber: 'LIC-123', status: 'approved', licenseStatus: 'active', isLicenseExpired: false
  };
  const plan = await caseFollowupService.createFollowupPlan({
    caseId: 'case_99',
    patientId: 'pat_99',
    doctorIdentity: doctor,
    title: 'Post-discharge monitoring',
    tasks: [{ taskId: 't1', title: 'Check SpO2', dueDate: new Date(Date.now() + 86400000).toISOString() }]
  });
  // Simulate process restart by clearing local in-memory Maps
  caseFollowupService.resetFollowupStoreForTesting();
  const reloaded = await caseFollowupService.getPlanByIdAsync(plan.planId);
  assert.ok(reloaded, 'Plan must survive restart via Firestore');
  assert.equal(reloaded.caseId, 'case_99');
  const timeline = await caseFollowupService.getPatientRiskTimelineAsync('pat_99', 'case_99');
  assert.ok(timeline.eventCount >= 1);

  console.log('ALL MULTI-INSTANCE & RESTART-SURVIVAL PERSISTENCE TESTS PASSED');
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
