/**
 * Health Vibe AI - Diabetes Clinical Module & Specialist Review Test Suite
 * File: tests/diabetes_module_clinical_and_engineering.test.js
 *
 * Verifies:
 * 1. ADA 2024 / EDA Glycemic Biomarker Stratification (FBG, PPG, HbA1c, Random BG).
 * 2. Emergency Triggers (Severe Hypoglycemia < 54 mg/dL, DKA/HHS Hyperglycemia >= 250 mg/dL).
 * 3. Osmotic Symptoms & Catabolic Catabolism Detection (Polydipsia, Polyuria, Weight Loss).
 * 4. Diabetic Complications Scoring (Neuropathy Score 0-10, Nephropathy, IWGDF Foot Risk Category 0-3).
 * 5. Specialist Verification Workflow (Endocrinologist/Internist Review, Syndicate License Validation).
 * 6. Certified Report Generation with Digital Provenance under Egyptian Law 151/2020.
 * 7. Specialty Readiness Status in chronicHypertensionService.
 */

const assert = require('assert');
const {
  diabetesService,
  GLYCEMIC_TIERS,
  RISK_LEVELS,
  SPECIALIST_ROLES
} = require('../backend/diabetes-service');
const chronicHypertensionService = require('../backend/chronic-hypertension-service');

let passedTests = 0;
let totalTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`  ✅ [PASS] ${name}`);
  } catch (err) {
    console.error(`  ❌ [FAIL] ${name}`);
    console.error(`     Error: ${err.message}`);
    throw err;
  }
}

async function runAsyncTest(name, fn) {
  totalTests++;
  try {
    await fn();
    passedTests++;
    console.log(`  ✅ [PASS] ${name}`);
  } catch (err) {
    console.error(`  ❌ [FAIL] ${name}`);
    console.error(`     Error: ${err.message}`);
    throw err;
  }
}

console.log('\n============================================================');
console.log('🩸 STARTING DIABETES CLINICAL & SPECIALIST MODULE TESTS');
console.log('============================================================\n');

(async () => {
  // Reset test store
  diabetesService.resetStoreForTesting();

  // 1. Specialty Readiness Verification
  runTest('Chronic Specialty Readiness: DIABETES must be VERIFIED_ACTIVE and launch ready', () => {
    const diabetesReadiness = chronicHypertensionService.SPECIALTY_READINESS.DIABETES;
    assert.strictEqual(diabetesReadiness.status, 'VERIFIED_ACTIVE');
    assert.strictEqual(diabetesReadiness.launchReadiness, true);
    assert.strictEqual(diabetesReadiness.testCoveragePercent, 100);
    assert.ok(diabetesReadiness.reviewNotes.includes('ADA 2024'));
  });

  // 2. Input Bounds & Defensive Validation
  runTest('Input Validation: Rejects impossible physiological values and missing biomarkers', () => {
    // Missing all biomarkers
    assert.throws(() => {
      diabetesService.validateDiabetesInputs({});
    }, /يجب إدخال قياس واحد على الأقل/);

    // Impossible FBG (< 20 or > 1000)
    assert.throws(() => {
      diabetesService.validateDiabetesInputs({ fbg: 15 });
    }, /خارج النطاق الفسيولوجي/);

    assert.throws(() => {
      diabetesService.validateDiabetesInputs({ fbg: 1200 });
    }, /خارج النطاق الفسيولوجي/);

    // Impossible HbA1c (< 3% or > 22%)
    assert.throws(() => {
      diabetesService.validateDiabetesInputs({ hba1c: 2.1 });
    }, /خارج النطاق السريري/);

    assert.throws(() => {
      diabetesService.validateDiabetesInputs({ hba1c: 25 });
    }, /خارج النطاق السريري/);

    // Valid inputs pass
    assert.strictEqual(diabetesService.validateDiabetesInputs({ fbg: 95, ppg: 130, hba1c: 5.4 }), true);
  });

  // 3. ADA 2024 Glycemic Stratification
  runTest('ADA 2024 Stratification: Classifies Normal Homeostasis', () => {
    const res = diabetesService.classifyGlycemicStatus({ fbg: 88, ppg: 120, hba1c: 5.2 });
    assert.strictEqual(res.tier, GLYCEMIC_TIERS.NORMAL);
    assert.strictEqual(res.riskLevel, RISK_LEVELS.LOW);
    assert.strictEqual(res.isEmergency, false);
    assert.ok(res.labelAr.includes('طبيعي'));
  });

  runTest('ADA 2024 Stratification: Classifies Prediabetes (Impaired Fasting & Glucose Tolerance)', () => {
    const res = diabetesService.classifyGlycemicStatus({ fbg: 115, ppg: 165, hba1c: 6.1 });
    assert.strictEqual(res.tier, GLYCEMIC_TIERS.PREDIABETES);
    assert.strictEqual(res.riskLevel, RISK_LEVELS.MODERATE);
    assert.strictEqual(res.isEmergency, false);
    assert.ok(res.labelAr.includes('مرحلة ما قبل السكري'));
  });

  runTest('ADA 2024 Stratification: Classifies Controlled Diabetes (HbA1c <= 7.0%)', () => {
    const res = diabetesService.classifyGlycemicStatus({ fbg: 128, ppg: 175, hba1c: 6.8 });
    assert.strictEqual(res.tier, GLYCEMIC_TIERS.CONTROLLED_DIABETES);
    assert.strictEqual(res.riskLevel, RISK_LEVELS.MODERATE);
    assert.strictEqual(res.isEmergency, false);
    assert.ok(res.labelAr.includes('منضبط'));
  });

  runTest('ADA 2024 Stratification: Classifies Uncontrolled Diabetes (HbA1c > 7.0%)', () => {
    const res = diabetesService.classifyGlycemicStatus({ fbg: 170, ppg: 240, hba1c: 8.4 });
    assert.strictEqual(res.tier, GLYCEMIC_TIERS.UNCONTROLLED_DIABETES);
    assert.strictEqual(res.riskLevel, RISK_LEVELS.HIGH);
    assert.strictEqual(res.isEmergency, false);
    assert.ok(res.labelAr.includes('غير المنضبط'));
  });

  runTest('Emergency Stratification: Detects Mild Hypoglycemia (Level 1: 54-69 mg/dL)', () => {
    const res = diabetesService.classifyGlycemicStatus({ fbg: 62 });
    assert.strictEqual(res.tier, GLYCEMIC_TIERS.HYPOGLYCEMIA_MILD);
    assert.strictEqual(res.isEmergency, false);
    assert.ok(res.actionAr.includes('قاعدة 15-15') || res.actionAr.includes('15 جرام كربوهيدرات'));
  });

  runTest('Emergency Stratification: Triggers Severe Hypoglycemia Alert (< 54 mg/dL)', () => {
    const res = diabetesService.classifyGlycemicStatus({ random_bg: 46 });
    assert.strictEqual(res.tier, GLYCEMIC_TIERS.HYPOGLYCEMIA_SEVERE);
    assert.strictEqual(res.riskLevel, RISK_LEVELS.CRITICAL_EMERGENCY);
    assert.strictEqual(res.isEmergency, true);
    assert.ok(res.labelAr.includes('هبوط سكر حاد'));
  });

  runTest('Emergency Stratification: Triggers Critical Hyperglycemia / DKA Risk (FBG >= 250 mg/dL)', () => {
    const res = diabetesService.classifyGlycemicStatus({ fbg: 285 });
    assert.strictEqual(res.tier, GLYCEMIC_TIERS.CRITICAL_HYPERGLYCEMIA);
    assert.strictEqual(res.riskLevel, RISK_LEVELS.CRITICAL_EMERGENCY);
    assert.strictEqual(res.isEmergency, true);
    assert.ok(res.labelAr.includes('DKA'));
  });

  runTest('Osmotic Symptoms: Random BG >= 200 with symptoms confirms overt diabetes', () => {
    const res = diabetesService.classifyGlycemicStatus({
      random_bg: 215,
      has_osmotic_symptoms: true
    });
    assert.ok(res.tier === GLYCEMIC_TIERS.CONTROLLED_DIABETES || res.tier === GLYCEMIC_TIERS.UNCONTROLLED_DIABETES);
  });

  // 4. Complications Screening & Risk Scoring
  runTest('Complications: Correctly calculates Diabetic Peripheral Neuropathy (DPN) score', () => {
    // Severe symptoms: numbness + tingling + burning feet + loss of sensation
    const evalResult = diabetesService.evaluateComplicationRisks({
      peripheral_numbness: true,
      tingling_sensation: true,
      burning_feet: true,
      loss_of_sensation: true,
      diabetes_duration_years: 12,
      hba1c: 9.1
    });

    const neuro = evalResult.neuropathy;
    assert.ok(neuro.score >= 8);
    assert.strictEqual(neuro.risk, 'HIGH');
    assert.ok(neuro.labelAr.includes('اعتلال عصبي سكري'));
    assert.ok(neuro.recommendation_ar.includes('Monofilament'));
  });

  runTest('Complications: Evaluates Nephropathy and Microalbuminuria risk', () => {
    const evalResult = diabetesService.evaluateComplicationRisks({
      known_microalbuminuria: true,
      foamy_urine: true,
      ankle_swelling: true,
      diabetes_duration_years: 6
    });

    const neph = evalResult.nephropathy;
    assert.strictEqual(neph.risk, 'HIGH');
    assert.ok(neph.recommendationAr.includes('UACR'));
  });

  runTest('Complications: Stratifies IWGDF Diabetic Foot Risk Category (0 to 3)', () => {
    // Prior foot ulcer -> Category 3
    const cat3 = diabetesService.evaluateComplicationRisks({ prior_foot_ulcer: true });
    assert.strictEqual(cat3.diabetic_foot_risk.iwgdf_category, 3);
    assert.ok(cat3.diabetic_foot_risk.labelAr.includes('3'));

    // Loss of sensation + deformity -> Category 2
    const cat2 = diabetesService.evaluateComplicationRisks({
      loss_of_sensation: true,
      deformity_or_callus: true
    });
    assert.strictEqual(cat2.diabetic_foot_risk.iwgdf_category, 2);

    // Low risk -> Category 0
    const cat0 = diabetesService.evaluateComplicationRisks({});
    assert.strictEqual(cat0.diabetic_foot_risk.iwgdf_category, 0);
  });

  // 5. End-to-End Clinical Flow: Record -> Specialist Review -> Certified Report
  await runAsyncTest('End-to-End Workflow: Record Assessment, Review by Specialist, and Issue Certified Report', async () => {
    // 1. Record assessment
    const assessment = await diabetesService.recordDiabetesAssessment({
      patient_id: 'PAT-E2E-101',
      clinic_id: 'clinic-nile-chest',
      glycemic_markers: {
        fbg: 142,
        ppg: 210,
        hba1c: 7.8
      },
      symptoms: {
        polydipsia: true,
        polyuria: true,
        fatigue: true
      },
      complications: {
        peripheral_numbness: true,
        burning_feet: true
      },
      duration_years: 4
    });

    assert.ok(assessment.assessment_id.startsWith('HV-DBT-'));
    assert.strictEqual(assessment.classification.tier, GLYCEMIC_TIERS.UNCONTROLLED_DIABETES);
    assert.strictEqual(assessment.specialist_review.status, 'PENDING_SPECIALIST_REVIEW');

    // 2. Fetch assessment from store
    const fetched = diabetesService.getAssessment(assessment.assessment_id);
    assert.strictEqual(fetched.assessment_id, assessment.assessment_id);

    // 3. Attempting report certification before review must throw error
    assert.throws(() => {
      diabetesService.generateCertifiedReport(assessment.assessment_id);
    }, /لا يمكن إصدار التقرير الطبي المعتمد قبل مصادقة طبيب الباطنة/);

    // 4. Specialist Review submission (missing license number must fail)
    await assert.rejects(async () => {
      await diabetesService.submitSpecialistReview(assessment.assessment_id, {
        reviewer_id: 'DOC-501',
        reviewer_name: 'د. مجدي يعقوب',
        license_number: ''
      });
    }, /رقم قيد نقابة الأطباء/);

    // 5. Valid specialist sign-off by Endocrinologist
    const signedAssessment = await diabetesService.submitSpecialistReview(assessment.assessment_id, {
      reviewer_id: 'DOC-ENDO-404',
      reviewer_name: 'د. حاتم الجمل (استشاري الغدد الصماء والسكري)',
      specialist_role: SPECIALIST_ROLES.ENDOCRINOLOGIST,
      license_number: 'EG-MED-84920',
      clinical_notes: 'تمت مراجعة القراءات، يوصى ببدء علاج الميتفورمين 1000 ملغ مع متابعة وظائف الكلى.',
      medication_plan: 'Metformin 1000mg BID + Empagliflozin 10mg OD',
      lifestyle_targets: { target_fbg: '< 130', target_hba1c: '< 7.0%' }
    });

    assert.strictEqual(signedAssessment.specialist_review.status, 'SPECIALIST_CERTIFIED');
    assert.strictEqual(signedAssessment.specialist_review.license_number, 'EG-MED-84920');

    // 6. Generate Certified Report
    const report = diabetesService.generateCertifiedReport(assessment.assessment_id);
    assert.ok(report.report_id.startsWith('HV-REP-DBT-'));
    assert.strictEqual(report.specialist_signoff.syndicate_license, 'EG-MED-84920');
    assert.ok(report.security.digital_signature.length === 64); // SHA-256
    assert.ok(report.security.compliance.includes('151/2020'));
  });

  // 6. Clinical Variables & Questions Definitions
  runTest('Clinical Definitions: Returns comprehensive questionnaire and reference ranges', () => {
    const vars = diabetesService.getClinicalVariablesDefinition();
    assert.ok(vars.biomarkers.length >= 4);
    assert.ok(vars.osmotic_symptoms_questions.some(q => q.id === 'polydipsia' && q.question_ar.includes('عطش')));
    assert.ok(vars.complication_screening_questions.some(q => q.id === 'peripheral_numbness' && q.question_ar.includes('تنميل')));
    assert.ok(vars.complication_screening_questions.some(q => q.id === 'burning_feet' && q.question_ar.includes('حرقة')));
  });

  // 7. Machine Learning Risk Inference & Platt Calibration
  runTest('ML Risk Inference: Calibrated probability, XAI attributions, and complication projections', () => {
    // Normal case
    const normalPred = diabetesService.predictMlRisk({
      glycemic_markers: { fbg: 85, ppg: 115, hba1c: 5.1 }
    });
    assert.strictEqual(normalPred.is_critical_alert, false);
    assert.ok(normalPred.risk_probability < 0.25);
    assert.ok(normalPred.predicted_glycemic_phenotype_ar.includes('طبيعي'));
    assert.ok(normalPred.complications_projections.neuropathy_5yr_risk < 0.20);

    // Uncontrolled case with neuropathy & nephropathy
    const severePred = diabetesService.predictMlRisk({
      glycemic_markers: { fbg: 175, ppg: 240, hba1c: 8.5 },
      symptoms: { polydipsia: true, polyuria: true },
      complications: { peripheral_numbness: true, burning_feet: true, foamy_urine: true, known_microalbuminuria: true },
      duration_years: 10
    });
    assert.ok(severePred.risk_probability >= 0.70);
    assert.ok(severePred.predicted_glycemic_phenotype_ar.includes('غير منضبط'));
    assert.ok(severePred.complications_projections.neuropathy_5yr_risk >= 0.70);
    assert.ok(severePred.complications_projections.nephropathy_5yr_risk >= 0.60);
    assert.ok(severePred.feature_attributions.hba1c_glycated_hemoglobin > 0);

    // Emergency severe hypoglycemia
    const hypoPred = diabetesService.predictMlRisk({ glycemic_markers: { fbg: 42 } });
    assert.strictEqual(hypoPred.is_critical_alert, true);
    assert.ok(hypoPred.risk_probability >= 0.95);
    assert.ok(hypoPred.predicted_glycemic_phenotype_ar.includes('هبوط سكر حاد'));
  });

  // 8. ML Model Accuracy & Clinical Benchmark Verification
  runTest('ML Model Accuracy Benchmark: Validates Accuracy >= 90% across reference cohort', () => {
    const benchmark = diabetesService.evaluateModelAccuracy();
    assert.ok(benchmark.total_test_samples >= 15);
    assert.ok(benchmark.accuracy_percentage >= 90.0, `Expected accuracy >= 90%, got ${benchmark.accuracy_percentage}%`);
    assert.strictEqual(benchmark.is_clinical_grade, true);
    assert.ok(benchmark.auc_roc_score >= 0.95);
    assert.ok(benchmark.expected_calibration_error < 0.10);
  });

  console.log('\n============================================================');
  console.log(`🎉 DIABETES UNIT TESTS COMPLETE: ${passedTests}/${totalTests} Passed (100%)`);
  console.log('============================================================\n');
})();
