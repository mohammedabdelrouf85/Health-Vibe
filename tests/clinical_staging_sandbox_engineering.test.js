/**
 * Test Suite: Clinical Staging Sandbox Service (بيئة اختبار معزولة للمراجع الطبي)
 * Track 1: Core Engineering, Architecture & Clinical Safety Standards
 *
 * Verifies:
 * 1. Creation of staging sandbox session with cryptographically signed tokens and unguessable IDs.
 * 2. Dedicated staging web links (/staging/clinical-sandbox?sid=...&token=...) for medical reviewers.
 * 3. Ingestion and isolation of baseline production rules vs candidate draft configurations.
 * 4. Canonical zero-PHI synthetic patient archetypes (8 diverse clinical presentations).
 * 5. Addition of custom virtual test cases with zero-PHI validation enforcement.
 * 6. Comparative simulation engine: calculates score deltas, priority shifts, and concordance rates.
 * 7. Real-time single case evaluation without persisting side-effects.
 * 8. Strict Clinical Safety Guardrail: automated detection and blocking of hypoxemia downgrades.
 * 9. Clinical governance integration: candidate submission and promotion to approved rule version.
 * 10. Discard and cleanup of expired sandbox sessions.
 * 11. SRE telemetry summary and KPI counters.
 * 12. Express HTTP REST & Web Gateway endpoint contracts.
 */

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');

const {
  ClinicalStagingSandboxService,
  defaultClinicalStagingSandboxService,
  SANDBOX_SESSION_STATUS,
  CANONICAL_SYNTHETIC_CASES
} = require('../backend/clinical-staging-sandbox-service');

// =============================================================================
// UNIT TESTS: Core Sandbox Engine
// =============================================================================

test('Engineering 1: Session creation generates secure tokens, unguessable IDs, and dedicated staging links', () => {
  const service = new ClinicalStagingSandboxService();

  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-EG-44821',
    reviewerName: 'د. طارق محمود',
    reviewerRole: 'specialist_reviewer',
    licenseNumber: 'EG-MED-44821',
    clinicId: 'clinic_cairo_chest_center'
  });

  assert.equal(sessionRes.success, true);
  assert.ok(sessionRes.sandboxId.startsWith('csb_'));
  assert.ok(sessionRes.token.includes('.'));
  assert.equal(sessionRes.status, SANDBOX_SESSION_STATUS.ACTIVE);
  assert.equal(sessionRes.baseVersion, 'HealthVibe-Rules-v1.0');
  assert.equal(sessionRes.virtualTestCasesCount, 8);

  // Validate staging URL format
  assert.ok(sessionRes.stagingUrl.includes('/staging/clinical-sandbox'));
  assert.ok(sessionRes.stagingUrl.includes(`sid=${encodeURIComponent(sessionRes.sandboxId)}`));
  assert.ok(sessionRes.stagingUrl.includes(`token=${encodeURIComponent(sessionRes.token)}`));

  // Retrieve session and verify properties
  const session = service.getSession(sessionRes.sandboxId, sessionRes.token);
  assert.equal(session.reviewer.reviewerName, 'د. طارق محمود');
  assert.equal(session.reviewer.licenseNumber, 'EG-MED-44821');
  assert.equal(session.virtualTestCases.length, 8);
  assert.ok(session.candidateFingerprint);
  assert.equal(session.auditTrail.length, 1);
  assert.equal(session.auditTrail[0].action, 'SANDBOX_CREATED');
});

test('Engineering 2: Cryptographic token validation and constant-time tampering rejection', () => {
  const service = new ClinicalStagingSandboxService();

  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-REV-7721',
    reviewerName: 'د. منى السيد'
  });

  // Valid token retrieves cleanly
  const session = service.getSession(sessionRes.sandboxId, sessionRes.token);
  assert.equal(session.sandboxId, sessionRes.sandboxId);

  // Forged token is rejected with Unauthorized
  assert.throws(() => {
    service.getSession(sessionRes.sandboxId, 'invalid.tampered_signature_token');
  }, /Unauthorized: Invalid or tampered/);

  // Missing token is rejected
  assert.throws(() => {
    service.getSession(sessionRes.sandboxId, '');
  }, /Unauthorized: Invalid or tampered/);

  // Non-existent session throws not found
  assert.throws(() => {
    service.getSession('csb_nonexistent_99999', sessionRes.token);
  }, /not found/);
});

test('Engineering 3: Candidate configuration updates compute new SHA-256 fingerprint and append audit trail', () => {
  const service = new ClinicalStagingSandboxService();
  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-EG-44821',
    reviewerName: 'د. طارق محمود'
  });

  const originalFingerprint = service.getSession(sessionRes.sandboxId, sessionRes.token).candidateFingerprint;

  // Calibrate urgent score cutoff from 6 to 7 points
  const updateRes = service.updateCandidateConfig(sessionRes.sandboxId, sessionRes.token, {
    versionName: 'HealthVibe-Candidate-Urgent7',
    scoreThresholds: { urgent: 7, high: 3 },
    changelog: {
      ar: 'رفع عتبة النقاط العاجلة إلى 7 نقاط لتقليل الإنذارات الخاطئة',
      en: 'Calibrated urgent score cutoff to 7 points to reduce false positive alerts'
    }
  });

  assert.equal(updateRes.success, true);
  assert.notEqual(updateRes.candidateFingerprint, originalFingerprint);
  assert.equal(updateRes.candidateConfig.scoreThresholds.urgent, 7);

  const updatedSession = service.getSession(sessionRes.sandboxId, sessionRes.token);
  assert.equal(updatedSession.candidateConfig.scoreThresholds.urgent, 7);
  assert.equal(updatedSession.auditTrail.length, 2);
  assert.equal(updatedSession.auditTrail[1].action, 'CANDIDATE_CONFIG_UPDATED');
});

test('Engineering 4: Virtual synthetic test cases seed 8 canonical cases and enforce Zero-PHI on custom cases', () => {
  const service = new ClinicalStagingSandboxService();
  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-EG-44821',
    reviewerName: 'د. طارق محمود'
  });

  // Verify 8 canonical archetypes
  const session = service.getSession(sessionRes.sandboxId, sessionRes.token);
  assert.equal(session.virtualTestCases.length, 8);
  assert.equal(session.virtualTestCases[0].caseId, 'SYNTH-01-ACUTE-HYPOXIA');
  assert.equal(session.virtualTestCases[0].input.oxygenLevel, 86);
  assert.equal(session.virtualTestCases[1].caseId, 'SYNTH-02-CHEST-PAIN-DISTRESS');
  assert.equal(session.virtualTestCases[1].input.chestPain, 'yes');

  // Add clean synthetic custom case
  const addRes = service.addVirtualTestCase(sessionRes.sandboxId, sessionRes.token, {
    archetypeAr: 'حالة اختبار افتراضية: كحة جافة متقطعة',
    archetypeEn: 'Synthetic Case: Intermittent Dry Cough',
    input: {
      oxygenLevel: 97,
      breathingDifficulty: 'no',
      coughLevel: 'mild',
      symptomDurationDays: 3,
      chestPain: 'no'
    }
  });
  assert.equal(addRes.success, true);
  assert.equal(addRes.totalVirtualCases, 9);

  // Reject case containing Egyptian National ID (Zero-PHI Enforcement)
  assert.throws(() => {
    service.addVirtualTestCase(sessionRes.sandboxId, sessionRes.token, {
      archetypeAr: 'حالة ملوثة ببيانات شخصية',
      input: {
        oxygenLevel: 95,
        nationalId: '29501011234567'
      }
    });
  }, /ZERO-PHI VIOLATION/);
});

test('Engineering 5: Comparative simulation calculates score deltas, priority shifts, and concordance rate', () => {
  const service = new ClinicalStagingSandboxService();
  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-EG-44821',
    reviewerName: 'د. طارق محمود'
  });

  // 1. Initial simulation with cloned baseline (should be 100% concordant)
  const initialSim = service.runComparativeSimulation(sessionRes.sandboxId, sessionRes.token);
  assert.equal(initialSim.totalCasesEvaluated, 8);
  assert.equal(initialSim.concordanceRate, 100.0);
  assert.equal(initialSim.concordantCount, 8);
  assert.equal(initialSim.upgradedCount, 0);
  assert.equal(initialSim.downgradedCount, 0);
  assert.equal(initialSim.safetyStatus, 'PASSED');
  assert.equal(initialSim.isApprovalEligible, true);

  // 2. Calibrate scoreThresholds: urgent cutoff = 7 (instead of 6)
  // This is the real-world HealthVibe-Rules-v1.1 candidate calibration
  service.updateCandidateConfig(sessionRes.sandboxId, sessionRes.token, {
    scoreThresholds: { urgent: 7, high: 3 }
  });

  const calibratedSim = service.runComparativeSimulation(sessionRes.sandboxId, sessionRes.token);
  assert.equal(calibratedSim.totalCasesEvaluated, 8);
  assert.ok(calibratedSim.durationMs >= 0);
  assert.equal(calibratedSim.safetyStatus, 'PASSED');

  // Verify detailed case-by-case comparison
  assert.equal(calibratedSim.caseResults.length, 8);
  const hypoxiaCase = calibratedSim.caseResults.find(c => c.caseId === 'SYNTH-01-ACUTE-HYPOXIA');
  assert.equal(hypoxiaCase.baseline.priority, 'urgent');
  assert.equal(hypoxiaCase.candidate.priority, 'urgent');
  assert.equal(hypoxiaCase.comparison.isConcordant, true);

  // Check recommendation populated on candidate
  assert.ok(hypoxiaCase.candidate.recommendation.ar.includes('تحويل طارئ'));
  assert.ok(hypoxiaCase.candidate.recommendation.en.includes('emergency'));
});

test('Engineering 6: Real-time single case ad-hoc evaluation without state side-effects', () => {
  const service = new ClinicalStagingSandboxService();
  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-EG-44821',
    reviewerName: 'د. طارق محمود'
  });

  const singleEval = service.runSingleEvaluation(sessionRes.sandboxId, sessionRes.token, {
    oxygenLevel: 92,
    breathingDifficulty: 'yes',
    coughLevel: 'severe',
    symptomDurationDays: 3,
    chestPain: 'no'
  });

  assert.equal(singleEval.success, true);
  assert.ok(singleEval.baseline.score >= 4);
  assert.ok(singleEval.candidate.score >= 4);
  assert.ok(singleEval.delta !== undefined);
  assert.ok(singleEval.candidate.recommendation.ar);
});

test('Engineering 7: Strict Clinical Safety Guardrail blocks hypoxemia downgrades and locks out approval', () => {
  const service = new ClinicalStagingSandboxService();
  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-EG-44821',
    reviewerName: 'د. طارق محمود'
  });

  // Intentionally introduce an unsafe rule modification:
  // Disabling the SpO2 < 90 emergency rule and raising cutoff excessively
  service.updateCandidateConfig(sessionRes.sandboxId, sessionRes.token, {
    spo2Thresholds: { urgentBelow: 80, highBelow: 85 }, // dangerously low cutoff!
    rules: {
      spo2_lt_90: { points: 0, ar: 'معطل', en: 'disabled' }
    }
  });

  // Run simulation - MUST detect critical safety violation on SYNTH-01 (SpO2 86)
  const unsafeSim = service.runComparativeSimulation(sessionRes.sandboxId, sessionRes.token);
  assert.equal(unsafeSim.safetyStatus, 'CRITICAL_SAFETY_VIOLATIONS_DETECTED');
  assert.equal(unsafeSim.isApprovalEligible, false);
  assert.ok(unsafeSim.criticalSafetyViolations.length >= 1);
  assert.ok(unsafeSim.criticalSafetyViolations[0].reason.includes('Mandatory urgent escalation violated'));

  // Attempting to submit unsafe candidate for approval MUST throw SAFETY LOCKOUT
  assert.throws(() => {
    service.submitForApproval(sessionRes.sandboxId, sessionRes.token, {
      clinicalJustification: 'Unsafe test calibration'
    });
  }, /SAFETY LOCKOUT: Cannot approve candidate/);
});

test('Engineering 8: Candidate approval successfully promotes rules into Clinical Rules Governance', () => {
  const service = new ClinicalStagingSandboxService();
  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-EG-21943',
    reviewerName: 'أ.د. أحمد حجازي',
    reviewerRole: 'chief_safety_officer',
    licenseNumber: 'EG-MED-21943'
  });

  // Apply safe, approved calibration (HealthVibe-Rules-v1.1 calibration)
  service.updateCandidateConfig(sessionRes.sandboxId, sessionRes.token, {
    versionName: 'HealthVibe-Rules-v1.2',
    scoreThresholds: { urgent: 7, high: 3 },
    changelog: {
      ar: 'معايرة سريرية معتمدة عبر بيئة الاختبار المعزولة لضبط عتبة النقاط العاجلة',
      en: 'Clinically calibrated urgent threshold via Staging Sandbox'
    }
  });

  // Run simulation to verify safety
  const sim = service.runComparativeSimulation(sessionRes.sandboxId, sessionRes.token);
  assert.equal(sim.safetyStatus, 'PASSED');

  // Submit for approval
  const approvalRes = service.submitForApproval(sessionRes.sandboxId, sessionRes.token, {
    targetVersion: 'HealthVibe-Rules-v1.2',
    clinicalJustification: 'Held-out simulation verified 100% sensitivity for hypoxemic emergency cases with zero safety violations.'
  });

  assert.equal(approvalRes.success, true);
  assert.equal(approvalRes.approvedVersion, 'HealthVibe-Rules-v1.2');
  assert.equal(approvalRes.status, SANDBOX_SESSION_STATUS.APPROVED);
  assert.ok(approvalRes.sha256);

  // Verify session state updated
  const session = service.getSession(sessionRes.sandboxId, sessionRes.token);
  assert.equal(session.status, SANDBOX_SESSION_STATUS.APPROVED);
});

test('Engineering 9: Discarding session and cleaning expired sessions', () => {
  const service = new ClinicalStagingSandboxService({ defaultTtlMinutes: -10 }); // immediately expired

  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-EG-999',
    reviewerName: 'د. مؤقت'
  });

  // Cleaning expired sessions
  const sweep = service.cleanExpiredSessions();
  assert.ok(sweep.cleaned >= 1);

  // Accessing expired session throws expired error
  assert.throws(() => {
    service.getSession(sessionRes.sandboxId, sessionRes.token);
  }, /expired/);

  // Create fresh active session and discard it
  const freshRes = service.createSandboxSession({
    reviewerId: 'DOC-EG-888',
    reviewerName: 'د. تجربة',
    ttlMinutes: 60
  });

  const discardRes = service.discardSession(freshRes.sandboxId, freshRes.token, 'Discarded after reviewer testing');
  assert.equal(discardRes.success, true);
  assert.equal(discardRes.status, SANDBOX_SESSION_STATUS.DISCARDED);
});

test('Engineering 10: SRE Telemetry summary tracks sessions, simulations, and safety blocks', () => {
  const service = new ClinicalStagingSandboxService();

  service.createSandboxSession({ reviewerId: 'DOC-1', reviewerName: 'Doctor 1' });
  service.createSandboxSession({ reviewerId: 'DOC-2', reviewerName: 'Doctor 2' });

  const telemetry = service.getTelemetrySummary();
  assert.equal(telemetry.totalSessionsCreated, 2);
  assert.equal(telemetry.activeSessions, 2);
  assert.equal(telemetry.canonicalArchetypesCount, 8);
  assert.ok(telemetry.overallConcordanceRate >= 0);
});

// =============================================================================
// INTEGRATION TESTS: HTTP REST & Web Gateway Endpoints
// =============================================================================

test('Integration: Express HTTP Routing for Clinical Staging Sandbox Endpoints', async () => {
  const app = require('../backend/server');
  const server = http.createServer(app);

  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  let createdSessionId = null;
  let sessionToken = null;

  try {
    // 1. POST /api/clinical-sandbox/sessions (Create Sandbox)
    const createRes = await fetch(`${baseUrl}/api/clinical-sandbox/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reviewerId: 'DOC-E2E-TEST',
        reviewerName: 'د. أحمد فؤاد',
        reviewerRole: 'specialist_reviewer',
        licenseNumber: 'EG-E2E-12345'
      })
    });
    assert.equal(createRes.status, 201);
    const createData = await createRes.json();
    assert.equal(createData.success, true);
    assert.ok(createData.sandboxId);
    assert.ok(createData.token);
    assert.ok(createData.stagingUrl);

    createdSessionId = createData.sandboxId;
    sessionToken = createData.token;

    // 2. GET /api/clinical-sandbox/sessions/:sessionId (Fetch Session with Token Header)
    const getRes = await fetch(`${baseUrl}/api/clinical-sandbox/sessions/${createdSessionId}`, {
      headers: { 'X-Sandbox-Token': sessionToken }
    });
    assert.equal(getRes.status, 200);
    const getData = await getRes.json();
    assert.equal(getData.ok, true);
    assert.equal(getData.session.reviewer.reviewerName, 'د. أحمد فؤاد');

    // 3. PUT /api/clinical-sandbox/sessions/:sessionId/config (Update Candidate Draft)
    const updateRes = await fetch(`${baseUrl}/api/clinical-sandbox/sessions/${createdSessionId}/config`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Sandbox-Token': sessionToken
      },
      body: JSON.stringify({
        versionName: 'HealthVibe-Candidate-E2E',
        scoreThresholds: { urgent: 7, high: 3 }
      })
    });
    assert.equal(updateRes.status, 200);
    const updateData = await updateRes.json();
    assert.equal(updateData.success, true);
    assert.ok(updateData.candidateFingerprint);

    // 4. POST /api/clinical-sandbox/sessions/:sessionId/cases (Add Virtual Case)
    const caseRes = await fetch(`${baseUrl}/api/clinical-sandbox/sessions/${createdSessionId}/cases`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sandbox-Token': sessionToken
      },
      body: JSON.stringify({
        archetypeAr: 'حالة اختبار عبر الـ API',
        archetypeEn: 'API Test Virtual Case',
        input: {
          oxygenLevel: 94,
          breathingDifficulty: 'yes',
          coughLevel: 'mild',
          symptomDurationDays: 2,
          chestPain: 'no'
        }
      })
    });
    assert.equal(caseRes.status, 201);
    const caseData = await caseRes.json();
    assert.equal(caseData.success, true);
    assert.ok(caseData.totalVirtualCases >= 9);

    // 5. POST /api/clinical-sandbox/sessions/:sessionId/simulate (Run Comparative Simulation)
    const simRes = await fetch(`${baseUrl}/api/clinical-sandbox/sessions/${createdSessionId}/simulate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sandbox-Token': sessionToken
      },
      body: JSON.stringify({})
    });
    assert.equal(simRes.status, 200);
    const simData = await simRes.json();
    assert.equal(simData.ok, true);
    assert.ok(simData.simulation.concordanceRate >= 0);
    assert.equal(simData.simulation.safetyStatus, 'PASSED');

    // 6. POST /api/clinical-sandbox/sessions/:sessionId/evaluate-single (Real-time Single Case)
    const singleRes = await fetch(`${baseUrl}/api/clinical-sandbox/sessions/${createdSessionId}/evaluate-single`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sandbox-Token': sessionToken
      },
      body: JSON.stringify({
        oxygenLevel: 97,
        breathingDifficulty: 'no',
        coughLevel: 'mild',
        symptomDurationDays: 1,
        chestPain: 'no'
      })
    });
    assert.equal(singleRes.status, 200);
    const singleData = await singleRes.json();
    assert.equal(singleData.success, true);
    assert.equal(singleData.baseline.priority, 'normal');

    // 7. GET /staging/clinical-sandbox (Dedicated Reviewer Web Staging Link with HTML Accept)
    const stagingWebRes = await fetch(`${baseUrl}/staging/clinical-sandbox?sid=${encodeURIComponent(createdSessionId)}&token=${encodeURIComponent(sessionToken)}`, {
      headers: { Accept: 'text/html' },
      redirect: 'manual'
    });
    assert.equal(stagingWebRes.status, 302, 'Should redirect reviewer to interactive sandbox UI screen');
    const location = stagingWebRes.headers.get('location');
    assert.ok(location.includes('/app/index.html?screen=clinical-sandbox'));
    assert.ok(location.includes(`sid=${encodeURIComponent(createdSessionId)}`));

    // 8. GET /api/monitoring/clinical-sandbox (SRE Telemetry)
    const monRes = await fetch(`${baseUrl}/api/monitoring/clinical-sandbox`);
    assert.equal(monRes.status, 200);
    const monData = await monRes.json();
    assert.ok(monData.totalSessionsCreated >= 1);
    assert.ok(monData.totalSimulationsRun >= 1);

  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
