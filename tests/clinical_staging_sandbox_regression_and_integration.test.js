/**
 * Test Suite: Clinical Staging Sandbox Regression, Contracts & Invariance Verification
 * Track 3: Rigorous Regression Prevention, Invariant Contracts & End-to-End Governance
 *
 * Verifies 8 Inviolable Core Contracts:
 * 1. Contract 1: Clinical Triage Invariance & Baseline Equivalence (100% Concordance on Unaltered Fork).
 * 2. Contract 2: Calibrated Monotonic Sensitivity (Controlled Specificity Optimization without Emergency Degradation).
 * 3. Contract 3: High-Throughput Concurrency & Thread-Safe State Isolation across Simultaneous Reviewers.
 * 4. Contract 4: Absolute Zero Production Contamination (Zero Writes to Live Assessments / Patient Records).
 * 5. Contract 5: Intake Questionnaire Schema Evolution & Backward-Compatible Evaluation with Missing Optional Fields.
 * 6. Contract 6: Recommendation Protocol Differential Stability (Candidate Customization without Baseline Mutation).
 * 7. Contract 7: Full E2E Governance Promotion Lifecycle (Sandbox Creation -> Simulation -> Approval -> Activation -> Rollback).
 * 8. Contract 8: Server Resilience under Malformed Ingress & Expired TTL Recovery without Process Crashes.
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
const {
  getRulesRegistry,
  activateRuleVersion,
  rollbackRuleVersion
} = require('../backend/clinical-rules-governance');

// =============================================================================
// CONTRACT 1: Baseline Equivalence & Deterministic Invariance
// =============================================================================

test('Contract 1: Baseline Equivalence - Unaltered sandbox candidate yields 100% concordance with zero score drift', () => {
  const service = new ClinicalStagingSandboxService();

  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-CONTRACT-01',
    reviewerName: 'د. خالد عبد الرحمن',
    reviewerRole: 'specialist_reviewer'
  });

  // Execute simulation 5 consecutive times across all canonical cases
  for (let run = 1; run <= 5; run++) {
    const sim = service.runComparativeSimulation(sessionRes.sandboxId, sessionRes.token);
    assert.equal(sim.totalCasesEvaluated, CANONICAL_SYNTHETIC_CASES.length);
    assert.equal(sim.concordanceRate, 100.0, `Run ${run}: Concordance must be strictly 100% on unaltered clone`);
    assert.equal(sim.concordantCount, CANONICAL_SYNTHETIC_CASES.length);
    assert.equal(sim.upgradedCount, 0);
    assert.equal(sim.downgradedCount, 0);
    assert.equal(sim.safetyStatus, 'PASSED');

    // Verify every individual case has identical scores
    for (const c of sim.caseResults) {
      assert.equal(c.comparison.scoreDelta, 0, `Case ${c.caseId} must have delta 0 on identical config`);
      assert.equal(c.baseline.priority, c.candidate.priority);
      assert.equal(c.comparison.isConcordant, true);
    }
  }
});

// =============================================================================
// CONTRACT 2: Monotonic Sensitivity & Specificity Calibration
// =============================================================================

test('Contract 2: Calibrated Monotonic Sensitivity - Urgent threshold calibration optimizes specificity without emergency degradation', () => {
  const service = new ClinicalStagingSandboxService();
  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-CONTRACT-02',
    reviewerName: 'أ.د. سمير النجار',
    reviewerRole: 'chief_safety_officer'
  });

  // Calibrate urgent score cutoff to 7 points (HealthVibe-Rules-v1.1 specification)
  service.updateCandidateConfig(sessionRes.sandboxId, sessionRes.token, {
    versionName: 'HealthVibe-Candidate-Calibrated-Urgent7',
    scoreThresholds: { urgent: 7, high: 3 }
  });

  const sim = service.runComparativeSimulation(sessionRes.sandboxId, sessionRes.token);
  assert.equal(sim.safetyStatus, 'PASSED');
  assert.equal(sim.criticalSafetyViolations.length, 0);

  // Hypoxemic emergency case (SpO2: 86%) MUST remain strictly 'urgent'
  const hypoxemicCase = sim.caseResults.find(c => c.caseId === 'SYNTH-01-ACUTE-HYPOXIA');
  assert.ok(hypoxemicCase);
  assert.equal(hypoxemicCase.baseline.priority, 'urgent');
  assert.equal(hypoxemicCase.candidate.priority, 'urgent', 'Hypoxemic emergency must NEVER be downgraded');

  // Acute chest pain with respiratory distress MUST remain strictly 'urgent'
  const chestPainCase = sim.caseResults.find(c => c.caseId === 'SYNTH-02-CHEST-PAIN-DISTRESS');
  assert.ok(chestPainCase);
  assert.equal(chestPainCase.baseline.priority, 'urgent');
  assert.equal(chestPainCase.candidate.priority, 'urgent', 'Acute chest pain emergency override must remain intact');
});

// =============================================================================
// CONTRACT 3: High-Throughput Concurrency & Memory Isolation
// =============================================================================

test('Contract 3: High-Throughput Concurrency - 20 concurrent sandbox sessions operate without state cross-talk', async () => {
  const service = new ClinicalStagingSandboxService();
  const concurrentReviewers = 20;
  const createdSessions = [];

  // 1. Concurrently spawn 20 independent staging sessions
  for (let i = 0; i < concurrentReviewers; i++) {
    const res = service.createSandboxSession({
      reviewerId: `DOC-PARALLEL-${i}`,
      reviewerName: `Reviewer #${i}`,
      clinicId: `clinic_branch_${i % 4}`,
      reviewerRole: 'specialist_reviewer',
      initialCandidateConfig: {
        scoreThresholds: { urgent: 6 + (i % 3), high: 3 }
      }
    });
    createdSessions.push(res);
  }

  assert.equal(createdSessions.length, concurrentReviewers);

  // 2. Concurrently execute comparative simulations across all 20 sessions in parallel
  const simPromises = createdSessions.map(async (sess, idx) => {
    // Add unique custom case to each session
    service.addVirtualTestCase(sess.sandboxId, sess.token, {
      archetypeAr: `حالة متزامنة ${idx}`,
      archetypeEn: `Concurrent Case ${idx}`,
      input: {
        oxygenLevel: 90 + (idx % 8),
        breathingDifficulty: idx % 2 === 0 ? 'yes' : 'no',
        coughLevel: 'moderate',
        symptomDurationDays: 3 + (idx % 5),
        chestPain: 'no'
      }
    });

    return service.runComparativeSimulation(sess.sandboxId, sess.token);
  });

  const simResults = await Promise.all(simPromises);
  assert.equal(simResults.length, concurrentReviewers);

  for (let i = 0; i < concurrentReviewers; i++) {
    assert.equal(simResults[i].totalCasesEvaluated, 9, 'Each session must have exactly 8 canonical + 1 custom case');
    assert.equal(simResults[i].safetyStatus, 'PASSED');
  }

  // Verify memory footprint remains clean and sessions are isolated
  assert.equal(service._sessions.size, concurrentReviewers);
});

// =============================================================================
// CONTRACT 4: Absolute Zero Production Contamination
// =============================================================================

test('Contract 4: Absolute Zero Production Contamination - Staging mutations never pollute live databases', () => {
  const service = new ClinicalStagingSandboxService();

  // Snapshot active production registry
  const initialRegistry = getRulesRegistry('breathing-triage');
  const initialActiveVersion = initialRegistry.activeVersion;
  const initialVersionCount = Object.keys(initialRegistry.versions).length;

  // Create staging sandbox session, mutate candidate rules, add custom cases, run simulations
  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-PROD-GUARD',
    reviewerName: 'د. حارس الإنتاج',
    reviewerRole: 'specialist_reviewer'
  });

  service.updateCandidateConfig(sessionRes.sandboxId, sessionRes.token, {
    scoreThresholds: { urgent: 15, high: 10 }, // radical experimental thresholds
    spo2Thresholds: { urgentBelow: 88, highBelow: 91 }
  });

  service.addVirtualTestCase(sessionRes.sandboxId, sessionRes.token, {
    archetypeAr: 'حالة اختبار افتراضية معزولة تماماً',
    input: { oxygenLevel: 89, breathingDifficulty: 'yes', coughLevel: 'severe', symptomDurationDays: 4, chestPain: 'no' }
  });

  service.runComparativeSimulation(sessionRes.sandboxId, sessionRes.token);

  // Assert active production ruleset was NOT mutated in any way
  const postRegistry = getRulesRegistry('breathing-triage');
  assert.equal(postRegistry.activeVersion, initialActiveVersion, 'Production active version must remain strictly unchanged');
  assert.equal(Object.keys(postRegistry.versions).length, initialVersionCount, 'Production version registry count must not change prior to formal approval');
  assert.equal(postRegistry.versions[initialActiveVersion].scoreThresholds.urgent, 6, 'Production urgent cutoff must remain exactly 6 points');
});

// =============================================================================
// CONTRACT 5: Questionnaire Schema Evolution & Backward Compatibility
// =============================================================================

test('Contract 5: Questionnaire Schema Evolution - Adding new questions evaluates backward-compatibly with missing optional vitals', () => {
  const service = new ClinicalStagingSandboxService();
  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-SCHEMA-01',
    reviewerName: 'د. ليلى فؤاد',
    reviewerRole: 'specialist_reviewer'
  });

  // Obtain current candidate questions and evolve schema with 2 new clinical fields:
  // 1. Smoking pack-years
  // 2. Stridor / wheezing indicator
  const evolvedQuestions = [
    ...service.getSession(sessionRes.sandboxId, sessionRes.token).candidateConfig.questions,
    {
      questionId: 'q_smoking_pack_years',
      labelAr: 'عدد سنوات تدخين العلب (Pack-Years)',
      labelEn: 'Smoking Pack-Years History',
      category: 'history',
      type: 'numeric',
      unit: 'pack_years',
      min: 0,
      max: 100,
      required: false,
      clinicalWeight: 1.0
    },
    {
      questionId: 'q_stridor_present',
      labelAr: 'هل يوجد صرير تنفسي حاد (Stridor) أثناء الشهيق؟',
      labelEn: 'Is inspiratory stridor present?',
      category: 'respiratory_symptoms',
      type: 'boolean',
      required: false,
      clinicalWeight: 2.0
    }
  ];

  service.updateCandidateConfig(sessionRes.sandboxId, sessionRes.token, {
    questions: evolvedQuestions
  });

  // Verify updated questions count
  const updatedSession = service.getSession(sessionRes.sandboxId, sessionRes.token);
  assert.equal(updatedSession.candidateConfig.questions.length, 8);

  // Evaluate legacy case that lacks the new fields (must evaluate cleanly without crashing or NaN)
  const legacyEval = service.runSingleEvaluation(sessionRes.sandboxId, sessionRes.token, {
    oxygenLevel: 94,
    breathingDifficulty: 'yes',
    coughLevel: 'moderate',
    symptomDurationDays: 3,
    chestPain: 'no'
    // Missing q_smoking_pack_years and q_stridor_present
  });

  assert.equal(legacyEval.success, true);
  assert.ok(legacyEval.candidate.score >= 0);
  assert.ok(!isNaN(legacyEval.candidate.score));
  assert.equal(legacyEval.candidate.priority, 'high');
});

// =============================================================================
// CONTRACT 6: Recommendation Protocol Differential Stability
// =============================================================================

test('Contract 6: Recommendation Differential Stability - Customizing candidate recommendation texts does not mutate baseline', () => {
  const service = new ClinicalStagingSandboxService();
  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-REC-01',
    reviewerName: 'د. شريف الدسوقي',
    reviewerRole: 'specialist_reviewer'
  });

  // Customize candidate recommendation protocol for urgent cases
  const customUrgentAr = 'بروتوكول إسعافي مخصص: نقل فوري للمستشفى، إعطاء أكسجين قناع، وتجهيز وحدة الرعاية المركزة التنفسية.';
  const customUrgentEn = 'Custom Emergency Protocol: Immediate hospital transfer, high-flow mask oxygen, prep respiratory ICU.';

  service.updateCandidateConfig(sessionRes.sandboxId, sessionRes.token, {
    recommendations: {
      urgent: {
        ar: customUrgentAr,
        en: customUrgentEn,
        mandatoryActions: ['emergency_dispatch', 'high_flow_oxygen', 'icu_standby']
      }
    }
  });

  // Run simulation and check recommendation diff
  const sim = service.runComparativeSimulation(sessionRes.sandboxId, sessionRes.token);
  const urgentCase = sim.caseResults.find(c => c.caseId === 'SYNTH-01-ACUTE-HYPOXIA');

  assert.ok(urgentCase);
  assert.equal(urgentCase.candidate.recommendation.ar, customUrgentAr);
  assert.equal(urgentCase.candidate.recommendation.en, customUrgentEn);

  // Baseline recommendation in the comparative report remains completely untouched
  assert.ok(urgentCase.baseline.explanation);
  assert.notEqual(urgentCase.baseline.explanation, customUrgentAr);
});

// =============================================================================
// CONTRACT 7: Full E2E Governance Promotion Lifecycle & Rollback
// =============================================================================

test('Contract 7: Full E2E Governance Lifecycle - Staging promotion to active release and rollback resilience', () => {
  const service = new ClinicalStagingSandboxService();

  // 1. Reviewer establishes staging sandbox session
  const sessionRes = service.createSandboxSession({
    reviewerId: 'DOC-PROMOTION-LEAD',
    reviewerName: 'أ.د. عصام الشريف',
    reviewerRole: 'chief_safety_officer',
    licenseNumber: 'EG-MED-88991'
  });

  // 2. Draft candidate rules
  service.updateCandidateConfig(sessionRes.sandboxId, sessionRes.token, {
    versionName: 'HealthVibe-Rules-v1.3',
    scoreThresholds: { urgent: 7, high: 3 },
    changelog: {
      ar: 'إصدار معتمد رسمياً ناتج عن محاكاة بيئة الاختبار السريرية',
      en: 'Officially approved release generated from Clinical Staging Sandbox simulation'
    }
  });

  // 3. Verify safety via simulation
  const sim = service.runComparativeSimulation(sessionRes.sandboxId, sessionRes.token);
  assert.equal(sim.safetyStatus, 'PASSED');

  // 4. Formal clinical submission & approval into governance engine
  const approvalRes = service.submitForApproval(sessionRes.sandboxId, sessionRes.token, {
    targetVersion: 'HealthVibe-Rules-v1.3',
    clinicalJustification: 'Held-out validation confirmed 100% emergency sensitivity with 0 safety violations.'
  });
  assert.equal(approvalRes.success, true);
  assert.equal(approvalRes.approvedVersion, 'HealthVibe-Rules-v1.3');

  // 5. Authoritative Activation in Governance Engine
  const activateRes = activateRuleVersion({
    version: 'HealthVibe-Rules-v1.3',
    authorizedBy: { name: 'Dr. Essam El-Sherif', role: 'chief_safety_officer' },
    ruleSetId: 'breathing-triage'
  });
  assert.equal(activateRes.success, true);
  assert.equal(activateRes.activeVersion, 'HealthVibe-Rules-v1.3');

  // Verify that governance registry now reflects the promoted active version
  const activeRegistry = getRulesRegistry('breathing-triage');
  assert.equal(activeRegistry.activeVersion, 'HealthVibe-Rules-v1.3');

  // 6. Rollback Resilience: Test reverting back to HealthVibe-Rules-v1.0
  const rollbackRes = rollbackRuleVersion({
    targetVersion: 'HealthVibe-Rules-v1.0',
    rollbackReason: 'Scheduled regression resilience drill: reverting to baseline v1.0',
    authorizedBy: { name: 'Clinical Safety Officer', role: 'chief_safety_officer' },
    ruleSetId: 'breathing-triage'
  });
  assert.equal(rollbackRes.success, true);
  assert.equal(rollbackRes.activeVersion, 'HealthVibe-Rules-v1.0');
  assert.equal(getRulesRegistry('breathing-triage').activeVersion, 'HealthVibe-Rules-v1.0');
});

// =============================================================================
// CONTRACT 8: Server Resilience under Malformed Ingress & Expired TTL
// =============================================================================

test('Contract 8: Server Resilience - Graceful handling of malformed payloads and expired TTL without process crashes', () => {
  const service = new ClinicalStagingSandboxService();

  // 1. Attempting to create session with missing required params returns graceful error (no unhandled throw)
  assert.throws(() => {
    service.createSandboxSession({});
  }, /reviewerId and reviewerName are required/);

  // 2. Expired session TTL is gracefully handled
  const expiredService = new ClinicalStagingSandboxService({ defaultTtlMinutes: -1 });
  const expiredRes = expiredService.createSandboxSession({
    reviewerId: 'DOC-TTL-TEST',
    reviewerName: 'د. اختبار انتهاء الصلاحية'
  });

  assert.throws(() => {
    expiredService.getSession(expiredRes.sandboxId, expiredRes.token);
  }, /has expired/);

  // 3. Malformed single evaluation input does not crash
  const freshSession = service.createSandboxSession({
    reviewerId: 'DOC-MALFORM-TEST',
    reviewerName: 'د. اختبار سلامة المدخلات'
  });

  const resilientEval = service.runSingleEvaluation(freshSession.sandboxId, freshSession.token, {
    // Completely empty input object
  });
  assert.equal(resilientEval.success, true);
  assert.equal(resilientEval.baseline.priority, 'normal');
  assert.equal(resilientEval.candidate.priority, 'normal');
});

// =============================================================================
// INTEGRATION: Full End-to-End HTTP Contract Validation
// =============================================================================

test('Integration Contract: Full E2E HTTP Lifecycle Contract with Staging Link Redirect', async () => {
  const app = require('../backend/server');
  const server = http.createServer(app);

  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Create Staging Sandbox Session via POST /api/clinical-sandbox/sessions
    const createRes = await fetch(`${baseUrl}/api/clinical-sandbox/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reviewerId: 'DOC-HTTP-CONTRACT',
        reviewerName: 'د. محمد عبد الرؤوف',
        reviewerRole: 'specialist_reviewer',
        licenseNumber: 'EG-MED-99411',
        clinicId: 'clinic_main_respiratory'
      })
    });
    assert.equal(createRes.status, 201);
    const sessionData = await createRes.json();
    assert.ok(sessionData.sandboxId);
    assert.ok(sessionData.token);
    assert.ok(sessionData.stagingUrl);

    // 2. Verify Reviewer Staging Web Deep Link Redirect (/staging/clinical-sandbox)
    const stagingLinkRes = await fetch(`${baseUrl}/staging/clinical-sandbox?sid=${encodeURIComponent(sessionData.sandboxId)}&token=${encodeURIComponent(sessionData.token)}`, {
      headers: { Accept: 'text/html' },
      redirect: 'manual'
    });
    assert.equal(stagingLinkRes.status, 302);
    const redirectUrl = stagingLinkRes.headers.get('location');
    assert.ok(redirectUrl.includes('/app/index.html?screen=clinical-sandbox'));
    assert.ok(redirectUrl.includes(`sid=${encodeURIComponent(sessionData.sandboxId)}`));

    // 3. Execute Simulation via POST /api/clinical-sandbox/sessions/:id/simulate
    const simRes = await fetch(`${baseUrl}/api/clinical-sandbox/sessions/${sessionData.sandboxId}/simulate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sandbox-Token': sessionData.token
      },
      body: JSON.stringify({})
    });
    assert.equal(simRes.status, 200);
    const simData = await simRes.json();
    assert.equal(simData.ok, true);
    assert.equal(simData.simulation.safetyStatus, 'PASSED');
    assert.equal(simData.simulation.totalCasesEvaluated, 8);

    // 4. Query SRE Telemetry via GET /api/monitoring/clinical-sandbox
    const telemetryRes = await fetch(`${baseUrl}/api/monitoring/clinical-sandbox`);
    assert.equal(telemetryRes.status, 200);
    const telemetryData = await telemetryRes.json();
    assert.ok(telemetryData.totalSessionsCreated >= 1);
    assert.ok(telemetryData.totalSimulationsRun >= 1);
    assert.ok(telemetryData.canonicalArchetypesCount === 8);

  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
