/**
 * Health Vibe AI - Integrated Cardiovascular Risk Assessment for Hypertension Patients
 * File: tests/cardiovascular_risk_clinical_variables_and_assessment.test.js
 *
 * Verifies:
 * 1. Co-designed Clinical Variables (10 biomarkers), Physiological Bounds & 6 Specialist Questionnaire Pillars
 * 2. Physiological Input Validation (age, SBP/DBP ratio, lipids, HbA1c, eGFR)
 * 3. Automatic BP Readings Linkage from chronic-hypertension-service (longitudinal average & control rate)
 * 4. 5-Tier Risk Stratification (Low, Borderline, Intermediate, High, Very High) & Compounding Risk Factors
 *    (Age + Smoking/Shisha + Diabetes + Stage 2 BP + Lipids + CKD + Established ASCVD)
 * 5. 10-Year Complication Risk Breakdown (MI/Coronary, Stroke, Heart Failure, CKD) & Vascular Age
 * 6. Clinical Safety Alerts (ACS 123 Red-Flag, High-Risk Statin Gap, Pregnancy Category X, Resistant HTN)
 * 7. Cardiologist / Internist Review Workflow (RBAC gating, Egyptian Syndicate License, HMAC-SHA256)
 * 8. Express REST API Integration (/api/chronic/cardiovascular-risk/*)
 */

const assert = require('assert');
const http = require('http');

const chronicHypertensionService = require('../backend/chronic-hypertension-service');
const cardiovascularRiskService = require('../backend/cardiovascular-risk-service');
const app = require('../backend/server');

console.log('==================================================================');
console.log('🫀 HEALTH VIBE AI: INTEGRATED CARDIOVASCULAR RISK ASSESSMENT SUITE');
console.log('   Specialist Co-Design, BP Linkage, ASCVD/SCORE2 & Cardio Review');
console.log('==================================================================\n');

let testCount = 0;
function runTest(name, fn) {
  testCount++;
  try {
    fn();
    console.log(`  ✓ Test ${testCount}: ${name}`);
  } catch (err) {
    console.error(`  ✗ Test ${testCount} FAILED: ${name}`);
    console.error(err);
    process.exit(1);
  }
}

async function runAsyncTest(name, fn) {
  testCount++;
  try {
    await fn();
    console.log(`  ✓ Test ${testCount}: ${name}`);
  } catch (err) {
    console.error(`  ✗ Test ${testCount} FAILED: ${name}`);
    console.error(err);
    process.exit(1);
  }
}

(async () => {
  chronicHypertensionService.resetHypertensionStoreForTesting();
  cardiovascularRiskService.resetCardiovascularRiskStoreForTesting();

  // ---------------------------------------------------------------------------
  // SECTION 1: Co-Designed Clinical Variables & 6 Specialist Questionnaire Pillars
  // ---------------------------------------------------------------------------
  runTest('Clinical variables schema defines 10 biomarkers, 6 specialist pillars, and 5 risk tiers', () => {
    const schema = cardiovascularRiskService.getCardiovascularRiskClinicalVariables();
    assert.strictEqual(schema.module_id, 'integrated_cardiovascular_risk_hypertension');
    assert.ok(schema.co_design_specialists.includes('استشاريو أمراض القلب والأوعية الدموية'));
    assert.ok(schema.clinical_guidelines_reference.some(g => g.includes('ACC/AHA 2024')));
    assert.ok(schema.clinical_guidelines_reference.some(g => g.includes('ESC/ESH 2023')));
    assert.ok(schema.clinical_guidelines_reference.some(g => g.includes('EgSC')));

    // 10 core clinical biomarkers
    assert.strictEqual(schema.biomarkers.length, 10);
    ['systolic', 'diastolic', 'age', 'total_cholesterol', 'ldl_c', 'hdl_c', 'triglycerides', 'hba1c', 'egfr', 'bmi'].forEach((id) => {
      assert.ok(schema.biomarkers.some(b => b.id === id), `Missing biomarker ${id}`);
    });

    // 6 co-designed questionnaire pillars
    assert.strictEqual(schema.questionnaire_pillars.length, 6);
    const pillarIds = schema.questionnaire_pillars.map(p => p.pillar_id);
    assert.ok(pillarIds.includes('hypertension_linkage_and_control'));
    assert.ok(pillarIds.includes('smoking_and_tobacco_exposure'));
    assert.ok(pillarIds.includes('diabetes_and_metabolic_profile'));
    assert.ok(pillarIds.includes('personal_family_and_hmod_history'));
    assert.ok(pillarIds.includes('acs_angina_and_vascular_red_flags'));
    assert.ok(pillarIds.includes('special_populations_and_drug_safety'));

    // 5 risk tiers
    assert.strictEqual(schema.risk_tiers.length, 5);
  });

  // ---------------------------------------------------------------------------
  // SECTION 2: Physiological Bounds Validation
  // ---------------------------------------------------------------------------
  runTest('Rejects missing age, out-of-bounds biomarkers, and invalid SBP <= DBP ratio', () => {
    assert.throws(() => {
      cardiovascularRiskService.evaluateIntegratedCardiovascularRisk({ systolic: 130, diastolic: 80 });
    }, (err) => err.code === 'AGE_REQUIRED' && err.statusCode === 400);

    assert.throws(() => {
      cardiovascularRiskService.evaluateIntegratedCardiovascularRisk({ age: 50, systolic: 85, diastolic: 95 });
    }, (err) => err.code === 'INVALID_BP_RATIO' && err.statusCode === 400);

    assert.throws(() => {
      cardiovascularRiskService.evaluateIntegratedCardiovascularRisk({ age: 50, systolic: 130, diastolic: 80, ldl_c: 900 });
    }, (err) => err.code === 'OUT_OF_PHYSIOLOGICAL_BOUNDS' && err.statusCode === 400);
  });

  // ---------------------------------------------------------------------------
  // SECTION 3: Automatic BP Linkage from Hypertension Module
  // ---------------------------------------------------------------------------
  await runAsyncTest('Auto-links longitudinal BP averages from chronic-hypertension-service when BP omitted', async () => {
    const pid = 'PAT-CV-AUTOLINK-01';
    await chronicHypertensionService.recordBloodPressureReading({
      patientId: pid,
      systolic: 150,
      diastolic: 94,
      pulse: 78,
      timing: 'morning'
    });
    await chronicHypertensionService.recordBloodPressureReading({
      patientId: pid,
      systolic: 146,
      diastolic: 90,
      pulse: 74,
      timing: 'evening'
    });

    const cv = cardiovascularRiskService.evaluateIntegratedCardiovascularRisk({
      patient_id: pid,
      age: 56,
      gender: 'male',
      smoking_status: 'current',
      has_diabetes: true,
      total_cholesterol: 230,
      ldl_c: 155,
      hdl_c: 38
    });

    assert.strictEqual(cv.bp_linkage.source, 'hypertension_module_longitudinal_average');
    assert.strictEqual(cv.bp_linkage.systolic, 148);
    assert.strictEqual(cv.bp_linkage.diastolic, 92);
    assert.strictEqual(cv.bp_linkage.linked_readings_count, 2);
    assert.strictEqual(cv.bp_linkage.bp_stage, 'STAGE_2_HYPERTENSION');
    assert.strictEqual(cv.risk_factors.lipids.non_hdl_c, 192);
    assert.ok(cv.cardiovascular_risk_profile.ascvd_10yr_risk_percent >= 25.0);
    assert.ok(
      cv.cardiovascular_risk_profile.risk_tier === 'HIGH_RISK' ||
      cv.cardiovascular_risk_profile.risk_tier === 'VERY_HIGH_RISK'
    );
  });

  // ---------------------------------------------------------------------------
  // SECTION 4: Risk Stratification (Low -> Very High) & Complication Breakdown
  // ---------------------------------------------------------------------------
  runTest('Correctly classifies Low Risk young non-smoker with optimal BP vs Very High Risk established ASCVD', () => {
    const low = cardiovascularRiskService.evaluateIntegratedCardiovascularRisk({
      patient_id: 'PAT-CV-LOW-02',
      age: 34,
      gender: 'female',
      systolic: 112,
      diastolic: 72,
      smoking_status: 'never',
      has_diabetes: false,
      ldl_c: 88,
      hdl_c: 64
    });
    assert.strictEqual(low.cardiovascular_risk_profile.risk_tier, 'LOW_RISK');
    assert.ok(low.cardiovascular_risk_profile.ascvd_10yr_risk_percent < 5.0);

    const veryHigh = cardiovascularRiskService.evaluateIntegratedCardiovascularRisk({
      patient_id: 'PAT-CV-VHIGH-03',
      age: 64,
      gender: 'male',
      systolic: 162,
      diastolic: 98,
      smoking_status: 'current',
      smoking_pack_years: 30,
      has_diabetes: true,
      diabetes_duration_years: 12,
      hba1c: 8.6,
      egfr: 45,
      established_ascvd: true,
      has_lvh_or_afib: true
    });
    assert.strictEqual(veryHigh.cardiovascular_risk_profile.risk_tier, 'VERY_HIGH_RISK');
    assert.strictEqual(veryHigh.cardiovascular_risk_profile.recommended_ldl_target_mgdl, 55);
    assert.ok(veryHigh.cardiovascular_risk_profile.vascular_age_years > 64);

    const comp = veryHigh.cardiovascular_risk_profile.complications_10yr_breakdown;
    assert.ok(comp.coronary_mi_risk_percent > 15);
    assert.ok(comp.stroke_risk_percent > 15);
    assert.ok(comp.heart_failure_risk_percent > 15);
    assert.ok(comp.ckd_progression_risk_percent > 25);
  });

  // ---------------------------------------------------------------------------
  // SECTION 5: Clinical Safety Alerts (ACS 123, Statin Gap, Pregnancy Category X, Resistant HTN)
  // ---------------------------------------------------------------------------
  runTest('Triggers ACS Red-Flag Emergency (123) on exertional chest pain / rest angina', () => {
    const acs = cardiovascularRiskService.evaluateIntegratedCardiovascularRisk({
      patient_id: 'PAT-CV-ACS-04',
      age: 58,
      systolic: 156,
      diastolic: 94,
      smoking_status: 'current',
      red_flags: { exertional_chest_pain: true }
    });
    assert.strictEqual(acs.requires_emergency_hotline, true);
    assert.ok(acs.clinical_alerts.some(a => a.code === 'ACS_RED_FLAG_EMERGENCY' && a.hotline === '123'));
  });

  runTest('Triggers High-Risk Statin Gap Alert when LDL >= 190 without statin therapy', () => {
    const gap = cardiovascularRiskService.evaluateIntegratedCardiovascularRisk({
      patient_id: 'PAT-CV-STATIN-05',
      age: 48,
      systolic: 138,
      diastolic: 86,
      ldl_c: 215,
      on_statin_therapy: false
    });
    assert.ok(gap.clinical_alerts.some(a => a.code === 'HIGH_RISK_STATIN_GAP'));
  });

  runTest('Triggers Pregnancy Category X Statin/ACEi Contraindication and suppresses Statin Gap alert', () => {
    const preg = cardiovascularRiskService.evaluateIntegratedCardiovascularRisk({
      patient_id: 'PAT-CV-PREG-06',
      age: 36,
      gender: 'female',
      systolic: 148,
      diastolic: 94,
      ldl_c: 205,
      is_pregnant: true,
      on_statin_therapy: false
    });
    assert.ok(preg.clinical_alerts.some(a => a.code === 'PREGNANCY_STATIN_AND_ACEI_CONTRAINDICATION'));
    assert.ok(!preg.clinical_alerts.some(a => a.code === 'HIGH_RISK_STATIN_GAP'), 'Must not recommend statin during pregnancy');
  });

  runTest('Triggers Resistant Hypertension Alert when BP >= 140/90 on >= 3 antihypertensive drugs', () => {
    const res = cardiovascularRiskService.evaluateIntegratedCardiovascularRisk({
      patient_id: 'PAT-CV-RES-07',
      age: 60,
      systolic: 158,
      diastolic: 96,
      on_bp_treatment: true,
      antihypertensive_drug_count: '3_or_more'
    });
    assert.ok(res.clinical_alerts.some(a => a.code === 'RESISTANT_HYPERTENSION_SUSPECTED'));
  });

  // ---------------------------------------------------------------------------
  // SECTION 6: Cardiologist / Internist Review & RBAC Gating
  // ---------------------------------------------------------------------------
  runTest('Cardiologist/Internist review enforces RBAC, Syndicate license, and HMAC-SHA256 signature', () => {
    const asm = cardiovascularRiskService.evaluateIntegratedCardiovascularRisk({
      patient_id: 'PAT-CV-REV-08',
      age: 55,
      systolic: 148,
      diastolic: 92,
      smoking_status: 'current',
      has_diabetes: true
    });

    // Reject unauthorized role
    assert.throws(() => {
      cardiovascularRiskService.submitCardiovascularRiskReview(asm.assessment_id, {
        specialist_role: 'nurse',
        license_number: 'EG-EMS-61942'
      });
    }, (err) => err.code === 'DOCTOR_CREDENTIALS_REQUIRED' && err.statusCode === 403);

    // Reject invalid license
    assert.throws(() => {
      cardiovascularRiskService.submitCardiovascularRiskReview(asm.assessment_id, {
        specialist_role: 'cardiologist',
        license_number: '12'
      });
    }, (err) => err.code === 'INVALID_SYNDICATE_LICENSE' && err.statusCode === 400);

    // Approve by Cardiologist
    const reviewed = cardiovascularRiskService.submitCardiovascularRiskReview(asm.assessment_id, {
      reviewer_id: 'DOC-CARDIO-88',
      reviewer_name: 'أ.د. طارق المنشاوي',
      specialist_role: 'cardiologist',
      license_number: 'EG-EMS-61942',
      clinical_notes: 'خطر قلبي مرتفع بسبب تزامن الضغط والسكري والتدخين.',
      statin_and_bp_plan: 'Rosuvastatin 20mg + Amlodipine/Valsartan 5/160mg + برنامج إقلاع عن التدخين'
    });
    assert.strictEqual(reviewed.specialist_review.status, 'SPECIALIST_CERTIFIED');
    assert.strictEqual(reviewed.specialist_review.signature_hash.length, 64);
  });

  // ---------------------------------------------------------------------------
  // SECTION 7: Express REST API Integration
  // ---------------------------------------------------------------------------
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    await runAsyncTest('REST API: GET /api/chronic/cardiovascular-risk/clinical-variables returns co-designed schema', async () => {
      const res = await fetch(`${baseUrl}/api/chronic/cardiovascular-risk/clinical-variables`);
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.data.biomarkers.length, 10);
      assert.strictEqual(body.data.questionnaire_pillars.length, 6);
    });

    await runAsyncTest('REST API E2E: POST /assess -> GET /assessment/:id -> GET /patient/:id -> POST /review', async () => {
      const assessRes = await fetch(`${baseUrl}/api/chronic/cardiovascular-risk/assess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: 'PAT-CV-API-09',
          age: 59,
          gender: 'male',
          systolic: 154,
          diastolic: 96,
          smoking_status: 'current',
          shisha_waterpipe_use: true,
          has_diabetes: true,
          ldl_c: 170,
          hdl_c: 36,
          on_statin_therapy: false
        })
      });
      assert.strictEqual(assessRes.status, 201);
      const assessBody = await assessRes.json();
      const id = assessBody.assessment.assessment_id;
      assert.ok(id.startsWith('HV-CVR-'));
      assert.ok(assessBody.assessment.clinical_alerts.some(a => a.code === 'HIGH_RISK_STATIN_GAP'));

      const getRes = await fetch(`${baseUrl}/api/chronic/cardiovascular-risk/assessment/${id}`);
      assert.strictEqual(getRes.status, 200);

      const listRes = await fetch(`${baseUrl}/api/chronic/cardiovascular-risk/patient/PAT-CV-API-09`);
      assert.strictEqual(listRes.status, 200);
      assert.strictEqual((await listRes.json()).count, 1);

      const reviewRes = await fetch(`${baseUrl}/api/chronic/cardiovascular-risk/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assessment_id: id,
          reviewer_name: 'د. هاني الباطني',
          specialist_role: 'internal_medicine_physician',
          license_number: 'EG-EMS-50129',
          clinical_notes: 'مراجعة عوامل الخطر القلبي المتكاملة.'
        })
      });
      assert.strictEqual(reviewRes.status, 200);
      const reviewBody = await reviewRes.json();
      assert.strictEqual(reviewBody.assessment.specialist_review.status, 'SPECIALIST_CERTIFIED');
    });

    console.log(`\n==================================================================`);
    console.log(`🎉 ALL ${testCount} INTEGRATED CARDIOVASCULAR RISK TESTS PASSED (100%)`);
    console.log(`==================================================================\n`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  process.exit(0);
})().catch((err) => {
  console.error('\n❌ Cardiovascular Risk Test Suite Failed:', err);
  process.exit(1);
});
