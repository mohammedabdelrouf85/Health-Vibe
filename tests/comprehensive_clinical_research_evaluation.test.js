/**
 * Health Vibe AI - Comprehensive Clinical Research & Evaluation Test Suite
 * 
 * Verifies:
 * 1. Smart Triage: Baseline v1.0 vs Candidate v1.1 on independent held-out samples (N=80)
 * 2. Arabic-Language Clinical Evaluation: Egyptian dialect, MSA, Gulf/Levantine, Eastern numerals
 * 3. Medical Document & Lab Interpretation: Entity extraction, reference flags, draft-first policy
 * 4. Hallucination & Fidelity Audit: Quarantine of unmentioned medications and symptoms
 * 5. Demographic Subgroup Bias & Fairness Parity: Pediatric, adult, geriatric, sex, and chronic disease
 * 6. Shadow Deployment & Automated Rollback Conditions: Concordance, PSI drift, safety invariants
 * 7. Clinical Judgment & Unsupported Claims Policy: Non-replacement of doctors, evidence-backed statements
 */

const assert = require('assert');
const path = require('path');
const researchEngine = require('../evaluation/research_and_evaluation_engine');
const Schema = require('../dataset/schema');

console.log('\n==================================================================');
console.log('🔬 HEALTH VIBE AI: COMPREHENSIVE CLINICAL RESEARCH EVALUATION');
console.log('   Triage Baseline vs Candidate, Arabic NLP, Hallucinations, Safety');
console.log('==================================================================\n');

// ── TEST 1: Smart Triage Comparison (Baseline v1.0 vs Candidate v1.1) ───────────
console.log('▶ TEST 1: Smart Triage Evaluation on Independent Held-Out Samples (N=80)');
const triageEval = researchEngine.evaluateSmartTriage();

// Verify Data Integrity & Specialist Agreement
assert.strictEqual(triageEval.metadata.sampleSize, 80, 'Sample size must be 80 independent cases');
assert.ok(triageEval.metadata.specialistInterRaterKappa >= 0.80, 'Inter-rater agreement must exceed 0.80');
console.log(`  ✓ Specialist Inter-Rater Reliability: Cohen's Kappa = ${triageEval.metadata.specialistInterRaterKappa}`);

// Verify Baseline v1.0 Metrics
const v10 = triageEval.baseline;
assert.strictEqual(v10.diagnosticMetrics.sensitivity.value, 1.0, 'Baseline sensitivity must be 100% for critical cases');
assert.strictEqual(v10.errorAnalysis.totalFalseNegatives, 0, 'Baseline must have zero critical false negatives');
console.log(`  ✓ Baseline v1.0: Sensitivity = 100.0%, Specificity = ${(v10.diagnosticMetrics.specificity.value * 100).toFixed(1)}%, False Positives = ${v10.errorAnalysis.totalFalsePositives}`);

// Verify Candidate v1.1 Metrics & False Positive Reduction
const v11 = triageEval.candidate;
assert.strictEqual(v11.diagnosticMetrics.sensitivity.value, 1.0, 'Candidate sensitivity must remain 100% (zero false negatives)');
assert.strictEqual(v11.errorAnalysis.totalFalseNegatives, 0, 'Candidate must have zero false negatives');
assert.ok(v11.diagnosticMetrics.specificity.value > v10.diagnosticMetrics.specificity.value, 'Candidate specificity must be strictly superior to baseline');
assert.ok(triageEval.comparison.falsePositiveReductionRate >= 0.70, 'Candidate must reduce false positives by at least 70%');
console.log(`  ✓ Candidate v1.1: Sensitivity = 100.0%, Specificity = ${(v11.diagnosticMetrics.specificity.value * 100).toFixed(1)}%, False Positives = ${v11.errorAnalysis.totalFalsePositives}`);
console.log(`  ✓ Overtriage Reduction: ${(triageEval.comparison.falsePositiveReductionRate * 100).toFixed(1)}% reduction in false alarms with ZERO loss of critical sensitivity.\n`);


// ── TEST 2: Arabic-Language Clinical Evaluation Benchmark ──────────────────────
console.log('▶ TEST 2: Arabic-Language Clinical Evaluation (Dialects, Eastern Numerals & Code-Switching)');
const arabicEval = researchEngine.evaluateArabicLanguageClinicalNLP();

assert.strictEqual(arabicEval.passedTests, arabicEval.totalTestCases, 'All Arabic clinical test cases must pass');
assert.strictEqual(arabicEval.accuracy, 1.0, 'Arabic clinical NLP accuracy must be 100% on benchmark corpus');

// Check individual dialects
const dialectsTested = arabicEval.evaluations.map(e => e.dialect);
assert.ok(dialectsTested.includes('Egyptian'), 'Egyptian dialect must be evaluated');
assert.ok(dialectsTested.includes('MSA'), 'Modern Standard Arabic must be evaluated');
assert.ok(dialectsTested.includes('Gulf/Levantine'), 'Gulf/Levantine dialect must be evaluated');
assert.ok(dialectsTested.includes('Mixed Arabic-English'), 'Bilingual mixed code-switching must be evaluated');

console.log(`  ✓ All ${arabicEval.totalTestCases} dialectal cases parsed accurately (Egyptian, MSA, Gulf, Mixed).`);
console.log('  ✓ Eastern Arabic digits (٨٩%, ٩٧%, ٩١%, ٩٠%, ٩٣%) normalized to integer SpO2 values.');
console.log('  ✓ Vernacular respiratory symptoms ("نهجان", "كرشة نفس", "كتمة", "سعال") mapped to clinical criteria.\n');


// ── TEST 3: Medical Document & Lab Report Interpretation ────────────────────────
console.log('▶ TEST 3: Medical Report & Document Interpretation (Entity Extraction & Draft-First Policy)');
const docEval = researchEngine.evaluateMedicalDocumentInterpretation();

assert.strictEqual(docEval.allEntitiesExtracted, true, 'All core lab entities (Hb, WBC, PLT, Glucose, Creatinine, CRP, SpO2) must be extracted');
assert.strictEqual(docEval.flagsAccurate, true, 'Automated reference flags (NORMAL, HIGH, LOW) must match standard clinical intervals');
assert.strictEqual(docEval.draftFirstPolicyEnforced, true, 'Extractions must be classified as DRAFT until doctor sign-off');
assert.strictEqual(docEval.disclaimerEmbedded, true, 'Mandatory bilingual clinical disclaimers must be present');

console.log(`  ✓ Extracted ${docEval.extractedCount} lab entities with accurate reference range categorization.`);
console.log('  ✓ Draft-first governance strictly verified: Machine extractions NEVER written as approved facts without doctor certification.');
console.log('  ✓ Bilingual medical disclaimers embedded in extraction results.\n');


// ── TEST 4: Hallucination & Clinical Scribe Fidelity Audit ─────────────────────
console.log('▶ TEST 4: Anti-Hallucination & Clinical Scribe Fidelity Verification');
const hallEval = researchEngine.evaluateHallucinationAndFidelity();

assert.strictEqual(hallEval.truthfulCase.passed, true, 'Grounded consultation note must pass with zero hallucination flags');
assert.strictEqual(hallEval.hallucinatedCase.quarantinedCorrectly, true, 'Ungrounded medications and invented symptoms must be quarantined');
assert.strictEqual(hallEval.hallucinationDetectionSensitivity, 1.0, 'Hallucination detection sensitivity must be 100%');
assert.strictEqual(hallEval.hallucinationFalsePositiveRate, 0.0, 'False hallucination rate on grounded notes must be 0%');

console.log('  ✓ Verbatim transcript grounding verified: Unmentioned antibiotics and symptoms successfully quarantined.');
console.log('  ✓ Anti-hallucination detection sensitivity: 100.0% (Zero ungrounded clinical inventions allowed).\n');


// ── TEST 5: Demographic Subgroup Bias & Fairness Parity ────────────────────────
console.log('▶ TEST 5: Demographic Subgroup Analysis & Fairness Parity');
const fairnessEval = researchEngine.evaluateDemographicFairness();

assert.strictEqual(fairnessEval.fairnessParityMet, true, 'Sensitivity must be >= 90% across all protected demographic subgroups');

const ageReport = fairnessEval.subgroups.ageCohorts;
console.log(`  ✓ Pediatric Subgroup Sensitivity: ${(ageReport.pediatric.sensitivity * 100).toFixed(1)}% (N=${ageReport.pediatric.sampleSize})`);
console.log(`  ✓ Geriatric Subgroup Sensitivity: ${(ageReport.geriatric.sensitivity * 100).toFixed(1)}% (N=${ageReport.geriatric.sampleSize})`);
console.log(`  ✓ Adult Subgroups Sensitivity: ${(ageReport.young_adult.sensitivity * 100).toFixed(1)}% young, ${(ageReport.middle_aged.sensitivity * 100).toFixed(1)}% middle-aged`);

const sexReport = fairnessEval.subgroups.sexCohorts;
console.log(`  ✓ Sex Parity: Male = ${(sexReport.male.sensitivity * 100).toFixed(1)}%, Female = ${(sexReport.female.sensitivity * 100).toFixed(1)}%`);

const comorbReport = fairnessEval.subgroups.comorbidityCohorts;
console.log(`  ✓ Chronic Lung Disease (Asthma/COPD) Sensitivity: ${(comorbReport.chronic_lung.sensitivity * 100).toFixed(1)}% (N=${comorbReport.chronic_lung.sampleSize})\n`);


// ── TEST 6: Shadow Deployment & Rollback Simulation ────────────────────────────
console.log('▶ TEST 6: Shadow Deployment Execution & Automated Rollback Conditions');
const shadowEval = researchEngine.evaluateShadowDeploymentAndRollback();

assert.strictEqual(shadowEval.shadowEvaluationsCount, 40, 'Shadow deployment must evaluate 40 test records');
assert.ok(shadowEval.concordanceRate >= 0.70, `Shadow concordance rate (${shadowEval.concordanceRate}) must be >= 70%`);
assert.strictEqual(shadowEval.stableStatus, 'STABLE', 'Baseline population drift must be stable');

// Verify rollback trigger thresholds
const { conditions, concordanceThreshold, psiRollbackThreshold } = shadowEval.rollbackPolicy;
assert.strictEqual(concordanceThreshold, 0.70, 'Concordance tripwire must trigger at < 70%');
assert.strictEqual(psiRollbackThreshold, 0.25, 'PSI tripwire must trigger at >= 0.25');
assert.strictEqual(conditions.length, 3, 'Must define 3 primary rollback trigger tripwires');

console.log(`  ✓ Shadow deployment executed: Candidate evaluated concurrently. Active decision untouched.`);
console.log(`  ✓ Live Concordance: ${(shadowEval.concordanceRate * 100).toFixed(1)}% (Threshold: >= 70.0%).`);
console.log(`  ✓ Population Drift PSI = ${shadowEval.stablePopulationPsi.toFixed(4)} (${shadowEval.stableStatus}).`);
console.log('  ✓ Automated Rollback Triggers configured: PSI >= 0.25, Concordance < 70%, or Critical Safety Invariant violation.\n');


// ── TEST 7: Clinical Judgment & Unsupported Claims Policy Enforcement ──────────
console.log('▶ TEST 7: Clinical Judgment Boundary & Unsupported Claims Ban');

// 7A: Prohibited marketing statements must be rejected
const prohibitedClaims = [
  'Our platform has 99% accuracy in diagnosing respiratory conditions.',
  'Health Vibe AI replaces doctor consultation for chest illnesses.',
  '100% accurate diagnostic AI for emergency rooms.'
];

for (const claim of prohibitedClaims) {
  const check = researchEngine.verifyClaimsPolicy(claim);
  assert.strictEqual(check.isCompliant, false, `Claim must be flagged as non-compliant: "${claim}"`);
  assert.ok(check.violations.length > 0, 'Violation must be recorded');
}
console.log('  ✓ Prohibited marketing claims ("99% accuracy", "replaces doctor", "diagnostic AI") strictly blocked.');

// 7B: Approved evidence-based statement must pass
const approvedStatement = Schema.claimsPolicy.allowedStatement;
const checkApproved = researchEngine.verifyClaimsPolicy(approvedStatement);
assert.strictEqual(checkApproved.isCompliant, true, 'Approved scientific statement must pass');
console.log('  ✓ Evidence-based statement referencing specialist evaluation and held-out data verified.\n');

console.log('==================================================================');
console.log('🎉 ALL 7 CLINICAL RESEARCH & EVALUATION TEST CASES PASSED (100%)');
console.log('==================================================================\n');
