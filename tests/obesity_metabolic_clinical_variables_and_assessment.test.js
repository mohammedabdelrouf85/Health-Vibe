/**
 * Automated Verification Suite:
 * Obesity & Metabolic Health Module — Clinical Variables, Questionnaire Pillars,
 * BMI & WHtR Calculations, Metabolic Syndrome (IDF MENA / ATP III),
 * STOP-BANG OSA Screening, Safety Red Flags & Specialist Review API.
 *
 * File: tests/obesity_metabolic_clinical_variables_and_assessment.test.js
 */

const assert = require('assert');
const http = require('http');

const obesityService = require('../backend/obesity-metabolic-service');
const chronicHypertensionService = require('../backend/chronic-hypertension-service');

let passed = 0;
let failed = 0;

async function runTest(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed++;
    console.error(`  [FAIL] ${name}`);
    console.error(`         ${err.stack || err.message}`);
  }
}

function httpRequest(port, method, path, body = null) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path,
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {})
        }
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => { raw += chunk; });
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(raw) });
          } catch (_) {
            resolve({ status: res.statusCode, body: raw });
          }
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

(async () => {
  console.log('\n=== Obesity & Metabolic Module — Clinical Variables & Assessment Tests ===\n');

  obesityService.resetObesityStoreForTesting();
  chronicHypertensionService.resetHypertensionStoreForTesting();

  // ---------------------------------------------------------------------------
  // 1. Co-Designed Clinical Variables & 6 Questionnaire Pillars Schema
  // ---------------------------------------------------------------------------
  await runTest('1. Co-designed schema exposes 14 biomarkers, 6 pillars, MENA IDF cutoffs, STOP-BANG & disclaimer', () => {
    const schema = obesityService.getObesityMetabolicClinicalVariables();
    assert.strictEqual(schema.module, 'obesity_and_metabolic_health');
    assert.strictEqual(schema.specialty_consent_version, 'HealthVibe-Weight-Consent-v1.0');
    assert.strictEqual(schema.biomarkers.length, 14);
    assert.strictEqual(schema.questionnaire_pillars.length, 6);
    assert.strictEqual(schema.mena_waist_cutoffs.male, 94);
    assert.strictEqual(schema.mena_waist_cutoffs.female, 80);

    const pillarIds = schema.questionnaire_pillars.map((p) => p.pillar_id);
    assert.ok(pillarIds.includes('anthropometrics_and_weight_trajectory'));
    assert.ok(pillarIds.includes('metabolic_syndrome_criteria'));
    assert.ok(pillarIds.includes('stop_bang_sleep_apnea_screening'));
    assert.ok(pillarIds.includes('obesity_comorbidities_and_organ_impact'));
    assert.ok(pillarIds.includes('pharmacotherapy_bariatric_and_lifestyle_readiness'));
    assert.ok(pillarIds.includes('special_populations_and_safety_red_flags'));

    assert.ok(schema.non_diagnostic_disclaimer_ar.includes('تشخيصاً طبياً نهائياً'));
    assert.strictEqual(schema.bmi_classification_table.length, 6);
    assert.strictEqual(schema.whtr_risk_table.length, 4);
    assert.strictEqual(schema.stop_bang_stratification_table.length, 3);
  });

  // ---------------------------------------------------------------------------
  // 2. Physiological Bounds & BP Ratio Validation
  // ---------------------------------------------------------------------------
  await runTest('2. Rejects out-of-bounds physiological values and invalid SBP <= DBP ratio', () => {
    assert.throws(
      () => obesityService.validateObesityMetabolicInputs({ age: 35, weight_kg: 500, height_cm: 175 }),
      (err) => err.code === 'ERR_OUT_OF_PHYSIOLOGICAL_BOUNDS' && err.statusCode === 400
    );

    assert.throws(
      () => obesityService.validateObesityMetabolicInputs({ age: 35, weight_kg: 80, height_cm: 175, waist_cm: 20 }),
      (err) => err.code === 'ERR_OUT_OF_PHYSIOLOGICAL_BOUNDS' && err.statusCode === 400
    );

    assert.throws(
      () => obesityService.validateObesityMetabolicInputs({ age: 40, weight_kg: 85, height_cm: 175, systolic: 90, diastolic: 95 }),
      (err) => err.code === 'INVALID_BP_RATIO' && err.statusCode === 400
    );
  });

  // ---------------------------------------------------------------------------
  // 3. Accurate BMI & WHtR Calculations Across All Tiers
  // ---------------------------------------------------------------------------
  await runTest('3. Calculates BMI, WHtR (NICE NG246), WHR, and Devine IBW accurately across weight categories', () => {
    // Healthy adult male: 70 kg, 175 cm -> BMI 22.9, waist 80 cm -> WHtR 0.46
    const healthy = obesityService.calculateAnthropometrics({
      weight_kg: 70,
      height_cm: 175,
      waist_cm: 80,
      hip_cm: 95,
      age: 32,
      gender: 'male'
    });
    assert.strictEqual(healthy.bmi, 22.9);
    assert.strictEqual(healthy.bmi_category, obesityService.BMI_CATEGORIES.NORMAL);
    assert.strictEqual(healthy.waist_to_height_ratio, 0.46);
    assert.strictEqual(healthy.whtr_tier, obesityService.WHTR_RISK_TIERS.HEALTHY_CENTRAL_ADIPOSITY);
    assert.strictEqual(healthy.mena_central_obesity_by_waist, false);
    assert.strictEqual(healthy.central_adiposity_elevated, false);

    // Overweight with increased central adiposity: 84 kg, 170 cm -> BMI 29.1, waist 96 cm -> WHtR 0.56
    const overweight = obesityService.calculateAnthropometrics({
      weight_kg: 84,
      height_cm: 170,
      waist_cm: 96,
      age: 45,
      gender: 'male'
    });
    assert.strictEqual(overweight.bmi, 29.1);
    assert.strictEqual(overweight.bmi_category, obesityService.BMI_CATEGORIES.OVERWEIGHT);
    assert.strictEqual(overweight.waist_to_height_ratio, 0.56);
    assert.strictEqual(overweight.whtr_tier, obesityService.WHTR_RISK_TIERS.INCREASED_CENTRAL_ADIPOSITY);
    assert.strictEqual(overweight.mena_central_obesity_by_waist, true);

    // Class III Severe Obesity female: 112 kg, 162 cm -> BMI 42.7, waist 115 cm -> WHtR 0.71
    const class3 = obesityService.calculateAnthropometrics({
      weight_kg: 112,
      height_cm: 162,
      waist_cm: 115,
      age: 48,
      gender: 'female'
    });
    assert.strictEqual(class3.bmi, 42.7);
    assert.strictEqual(class3.bmi_category, obesityService.BMI_CATEGORIES.OBESITY_CLASS_3);
    assert.strictEqual(class3.waist_to_height_ratio, 0.71);
    assert.strictEqual(class3.whtr_tier, obesityService.WHTR_RISK_TIERS.HIGH_CARDIOMETABOLIC_RISK);
    assert.ok(class3.excess_weight_kg > 50);
  });

  // ---------------------------------------------------------------------------
  // 4. Metabolic Syndrome (IDF MENA / NCEP ATP III) Negative vs Positive
  // ---------------------------------------------------------------------------
  await runTest('4. Evaluates Metabolic Syndrome accurately (0/5 negative vs 5/5 severe positive with MENA cutoffs)', () => {
    const lowRisk = obesityService.evaluateObesityMetabolicAssessment({
      patient_id: 'PAT-OBM-LOW',
      age: 29,
      gender: 'female',
      weight_kg: 58,
      height_cm: 165,
      waist_cm: 72,
      systolic: 114,
      diastolic: 74,
      fasting_glucose: 86,
      triglycerides: 95,
      hdl_c: 62,
      has_diabetes: false,
      on_bp_treatment: false,
      snoring_loudly: false,
      daytime_tiredness: false,
      observed_apnea: false,
      high_blood_pressure: false
    });
    assert.strictEqual(lowRisk.metabolic_syndrome.criteria_met_count, 0);
    assert.strictEqual(lowRisk.metabolic_syndrome.has_metabolic_syndrome, false);
    assert.strictEqual(lowRisk.metabolic_syndrome.tier, obesityService.METABOLIC_SYNDROME_TIERS.NO_CRITERIA);
    assert.strictEqual(lowRisk.sleep_apnea_osa.tier, obesityService.OSA_STOP_BANG_TIERS.LOW_RISK);
    assert.strictEqual(lowRisk.overall_metabolic_risk.tier, obesityService.OVERALL_METABOLIC_RISK_TIERS.LOW_RISK);

    const highMetS = obesityService.evaluateObesityMetabolicAssessment({
      patient_id: 'PAT-OBM-METS',
      age: 54,
      gender: 'male',
      weight_kg: 108,
      height_cm: 174,
      waist_cm: 112,
      neck_cm: 45,
      systolic: 146,
      diastolic: 92,
      fasting_glucose: 124,
      triglycerides: 230,
      hdl_c: 34,
      has_diabetes: false,
      on_bp_treatment: true,
      snoring_loudly: true,
      daytime_tiredness: true,
      observed_apnea: true,
      high_blood_pressure: true
    });
    assert.strictEqual(highMetS.metabolic_syndrome.criteria_met_count, 5);
    assert.strictEqual(highMetS.metabolic_syndrome.has_metabolic_syndrome, true);
    assert.strictEqual(highMetS.metabolic_syndrome.idf_strict_criteria_met, true);
    assert.strictEqual(highMetS.metabolic_syndrome.tier, obesityService.METABOLIC_SYNDROME_TIERS.METABOLIC_SYNDROME_SEVERE);
    assert.strictEqual(highMetS.sleep_apnea_osa.total_score, 8);
    assert.strictEqual(highMetS.sleep_apnea_osa.tier, obesityService.OSA_STOP_BANG_TIERS.HIGH_RISK);
    assert.strictEqual(highMetS.sleep_apnea_osa.polysomnography_recommended, true);
    assert.strictEqual(highMetS.bariatric_and_pharmacotherapy_screening.status, 'SPECIALIST_BARIATRIC_EVALUATION_CANDIDATE');
    assert.strictEqual(highMetS.overall_metabolic_risk.tier, obesityService.OVERALL_METABOLIC_RISK_TIERS.VERY_HIGH_OR_URGENT);
  });

  // ---------------------------------------------------------------------------
  // 5. Auto-Linkage with Chronic Hypertension Module BP Readings
  // ---------------------------------------------------------------------------
  await runTest('5. Automatically links latest Blood Pressure reading from Chronic Hypertension Module', () => {
    const htnAsm = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: 'PAT-OBM-LINKED-BP',
      age: 52,
      gender: 'female',
      systolic: 148,
      diastolic: 94,
      heart_rate: 78,
      headache: false
    });

    const linkedObm = obesityService.evaluateObesityMetabolicAssessment({
      patient_id: 'PAT-OBM-LINKED-BP',
      hypertension_assessment_id: htnAsm.assessment_id,
      age: 52,
      gender: 'female',
      weight_kg: 88,
      height_cm: 162,
      waist_cm: 94,
      fasting_glucose: 112,
      triglycerides: 170,
      hdl_c: 55
    });

    assert.strictEqual(linkedObm.linked_bp_source, 'hypertension_module_linked_assessment');
    const bpCriterion = linkedObm.metabolic_syndrome.criteria_breakdown.find((c) => c.id === 'elevated_blood_pressure');
    assert.strictEqual(bpCriterion.met, true);
    assert.strictEqual(linkedObm.metabolic_syndrome.has_metabolic_syndrome, true);
    assert.strictEqual(linkedObm.sleep_apnea_osa.items.P_high_blood_pressure, true);
  });

  // ---------------------------------------------------------------------------
  // 6. STOP-BANG 2-Step Escalation Rule & Intermediate Tier
  // ---------------------------------------------------------------------------
  await runTest('6. Stratifies STOP-BANG Intermediate (3/8 female) vs 2-Step High-Risk (STOP>=2 + Male)', () => {
    // Female, age 55 (A=1), snoring (S=1), tired (T=1), no apnea, normal BP, BMI 27, neck 36 -> total 3, STOP=2, no G/B/N -> INTERMEDIATE
    const intermediate = obesityService.evaluateObesityMetabolicAssessment({
      patient_id: 'PAT-OSA-INT',
      age: 55,
      gender: 'female',
      weight_kg: 72,
      height_cm: 163,
      waist_cm: 82,
      neck_cm: 36,
      snoring_loudly: true,
      daytime_tiredness: true,
      observed_apnea: false,
      high_blood_pressure: false
    });
    assert.strictEqual(intermediate.sleep_apnea_osa.total_score, 3);
    assert.strictEqual(intermediate.sleep_apnea_osa.tier, obesityService.OSA_STOP_BANG_TIERS.INTERMEDIATE_RISK);

    // Male (G=1), age 40, snoring (S=1), tired (T=1) -> total 3, STOP=2 + Male -> escalated to HIGH_RISK
    const twoStepHigh = obesityService.evaluateObesityMetabolicAssessment({
      patient_id: 'PAT-OSA-2STEP',
      age: 40,
      gender: 'male',
      weight_kg: 82,
      height_cm: 175,
      waist_cm: 92,
      neck_cm: 39,
      snoring_loudly: true,
      daytime_tiredness: true,
      observed_apnea: false,
      high_blood_pressure: false
    });
    assert.strictEqual(twoStepHigh.sleep_apnea_osa.total_score, 3);
    assert.strictEqual(twoStepHigh.sleep_apnea_osa.two_step_high_risk_triggered, true);
    assert.strictEqual(twoStepHigh.sleep_apnea_osa.tier, obesityService.OSA_STOP_BANG_TIERS.HIGH_RISK);
  });

  // ---------------------------------------------------------------------------
  // 7. All 5 Clinical Safety Red Flags (Fluid Gain, Weight Loss, Class III OHS, Pregnancy, Pediatric)
  // ---------------------------------------------------------------------------
  await runTest('7. Triggers all 5 mandatory clinical safety alerts (HF fluid gain, unexplained weight loss, Class III OHS, Pregnancy, Pediatric)', () => {
    // 7a. Acute Fluid Gain (> 2.5 kg in 72h) & Rapid Unexplained Weight Loss (> 5% in 30d) & Class III OHS
    const urgent = obesityService.evaluateObesityMetabolicAssessment({
      patient_id: 'PAT-OBM-URGENT',
      age: 61,
      gender: 'male',
      weight_kg: 132,
      height_cm: 175,
      waist_cm: 128,
      neck_cm: 46,
      acute_weight_gain_72h_kg: 3.4,
      unexplained_weight_loss_30d_pct: 7.5,
      daytime_hypoventilation_or_cyanosis: true,
      snoring_loudly: true,
      daytime_tiredness: true
    });
    const urgentCodes = urgent.clinical_safety_alerts.map((a) => a.code);
    assert.ok(urgentCodes.includes('ACUTE_FLUID_RETENTION_HEART_FAILURE_ALERT'));
    assert.ok(urgentCodes.includes('RAPID_UNEXPLAINED_WEIGHT_LOSS_RED_FLAG'));
    assert.ok(urgentCodes.includes('CLASS_3_SEVERE_OBESITY_OHS_ALERT'));
    assert.strictEqual(urgent.sleep_apnea_osa.ohs_screen_recommended, true);
    assert.strictEqual(urgent.overall_metabolic_risk.urgent_action_required, true);

    // 7b. Pregnancy Protocol -> IOM targets & GLP-1/diet prohibition
    const pregnant = obesityService.evaluateObesityMetabolicAssessment({
      patient_id: 'PAT-OBM-PREG',
      age: 30,
      gender: 'female',
      is_pregnant: true,
      pre_pregnancy_bmi: 27.5,
      weight_kg: 79,
      height_cm: 164,
      waist_cm: 95
    });
    const pregCodes = pregnant.clinical_safety_alerts.map((a) => a.code);
    assert.ok(pregCodes.includes('PREGNANCY_WEIGHT_LOSS_AND_GLP1_CONTRAINDICATION'));
    assert.strictEqual(pregnant.iom_pregnancy_guidance.pre_pregnancy_category, 'OVERWEIGHT');
    assert.strictEqual(pregnant.iom_pregnancy_guidance.recommended_total_gain_kg, '7.0 - 11.5 kg');
    assert.strictEqual(pregnant.bariatric_and_pharmacotherapy_screening.status, 'CONTRAINDICATED_OR_SPECIALIST_ONLY');

    // 7c. Pediatric Routing (< 18 years)
    const pediatric = obesityService.evaluateObesityMetabolicAssessment({
      patient_id: 'PAT-OBM-PED',
      age: 13,
      gender: 'male',
      weight_kg: 64,
      height_cm: 155,
      waist_cm: 82
    });
    const pedCodes = pediatric.clinical_safety_alerts.map((a) => a.code);
    assert.strictEqual(pediatric.anthropometrics.bmi_category, obesityService.BMI_CATEGORIES.PEDIATRIC_PERCENTILE_REQUIRED);
    assert.ok(pedCodes.includes('PEDIATRIC_BMI_PERCENTILE_REFERRAL'));
    assert.strictEqual(pediatric.bariatric_and_pharmacotherapy_screening.status, 'CONTRAINDICATED_OR_SPECIALIST_ONLY');
  });

  // ---------------------------------------------------------------------------
  // 8. Specialist Physician Review RBAC, Egyptian Syndicate License & HMAC-SHA256
  // ---------------------------------------------------------------------------
  await runTest('8. Enforces Obesity/Bariatric/Endocrine RBAC, Egyptian Syndicate license >=5 chars & HMAC-SHA256 sign-off', () => {
    const asm = obesityService.evaluateObesityMetabolicAssessment({
      patient_id: 'PAT-OBM-REV',
      age: 46,
      gender: 'male',
      weight_kg: 114,
      height_cm: 175,
      waist_cm: 116,
      fasting_glucose: 118,
      triglycerides: 210,
      hdl_c: 36,
      systolic: 142,
      diastolic: 90
    });

    // Unauthorized role -> 403
    assert.throws(
      () => obesityService.submitObesitySpecialistReview(asm.assessment_id, {
        specialist_role: 'dentist',
        license_number: 'EG-MED-99102'
      }),
      (err) => err.code === 'UNAUTHORIZED_SPECIALIST_ROLE' && err.statusCode === 403
    );

    // Invalid license -> 400
    assert.throws(
      () => obesityService.submitObesitySpecialistReview(asm.assessment_id, {
        specialist_role: 'obesity_medicine_physician',
        license_number: '123'
      }),
      (err) => err.code === 'INVALID_MEDICAL_LICENSE' && err.statusCode === 400
    );

    // Valid specialist review
    const approved = obesityService.submitObesitySpecialistReview(asm.assessment_id, {
      reviewer_name: 'أ.د. شريف المنياوي — استشاري طب السمنة والغدد الصماء',
      specialist_role: 'endocrinologist',
      license_number: 'EG-ENDO-55412',
      clinical_notes: 'تأكيد متلازمة التمثيل الغذائي والبدء بخطة تغذية علاجية ومناقشة GLP-1 بعد فحص وظائف الكبد والدرقية.',
      metabolic_care_plan: 'خطة خفض وزن 7-10% خلال 6 أشهر + دراسة نوم Polysomnography.',
      pharmacotherapy_or_bariatric_decision: 'glp1_specialist_supervised',
      sleep_study_referral_ordered: true
    });

    assert.strictEqual(approved.review_status, 'APPROVED_BY_SPECIALIST');
    assert.strictEqual(approved.specialist_review.signature_algorithm, 'HMAC-SHA256');
    assert.strictEqual(approved.specialist_review.signature_sha256.length, 64);
    assert.strictEqual(approved.specialist_review.sleep_study_referral_ordered, true);
  });

  // ---------------------------------------------------------------------------
  // 9. Express REST API Integration Tests
  // ---------------------------------------------------------------------------
  const app = require('../backend/server');
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    await runTest('9. Express REST API serves clinical-variables, assess, get assessment, patient history & review', async () => {
      // GET clinical variables
      const schemaRes = await httpRequest(port, 'GET', '/api/chronic/obesity-metabolic/clinical-variables');
      assert.strictEqual(schemaRes.status, 200);
      assert.strictEqual(schemaRes.body.success, true);
      assert.strictEqual(schemaRes.body.schema.questionnaire_pillars.length, 6);

      // POST assess
      const assessRes = await httpRequest(port, 'POST', '/api/chronic/obesity-metabolic/assess', {
        patient_id: 'PAT-API-OBM-1',
        age: 51,
        gender: 'male',
        weight_kg: 112,
        height_cm: 176,
        waist_cm: 114,
        neck_cm: 44,
        systolic: 144,
        diastolic: 90,
        fasting_glucose: 120,
        triglycerides: 205,
        hdl_c: 35,
        snoring_loudly: true,
        daytime_tiredness: true,
        observed_apnea: true,
        high_blood_pressure: true
      });
      assert.strictEqual(assessRes.status, 201);
      assert.strictEqual(assessRes.body.success, true);
      const asmId = assessRes.body.assessment.assessment_id;
      assert.strictEqual(assessRes.body.assessment.anthropometrics.bmi, 36.2);
      assert.strictEqual(assessRes.body.assessment.metabolic_syndrome.has_metabolic_syndrome, true);
      assert.strictEqual(assessRes.body.assessment.sleep_apnea_osa.tier, 'HIGH_RISK');

      // GET assessment by ID
      const getRes = await httpRequest(port, 'GET', `/api/chronic/obesity-metabolic/assessment/${asmId}`);
      assert.strictEqual(getRes.status, 200);
      assert.strictEqual(getRes.body.assessment.assessment_id, asmId);

      // GET patient history
      const histRes = await httpRequest(port, 'GET', '/api/chronic/obesity-metabolic/patient/PAT-API-OBM-1');
      assert.strictEqual(histRes.status, 200);
      assert.ok(histRes.body.count >= 1);

      // POST review (unauthorized -> 403)
      const unauthRev = await httpRequest(port, 'POST', '/api/chronic/obesity-metabolic/review', {
        assessment_id: asmId,
        specialist_role: 'pharmacist',
        license_number: 'EG-PH-12345'
      });
      assert.strictEqual(unauthRev.status, 403);

      // POST review (authorized -> 200)
      const authRev = await httpRequest(port, 'POST', '/api/chronic/obesity-metabolic/review', {
        assessment_id: asmId,
        reviewer_name: 'د. نادر كامل — استشاري جراحة السمنة والأيض',
        specialist_role: 'bariatric_surgeon',
        license_number: 'EG-BAR-77821',
        clinical_notes: 'مرشح لتقييم طب السمنة ودراسة النوم قبل تحديد الخيار الجراحي أو الدوائي.',
        sleep_study_referral_ordered: true
      });
      assert.strictEqual(authRev.status, 200);
      assert.strictEqual(authRev.body.assessment.review_status, 'APPROVED_BY_SPECIALIST');
      assert.strictEqual(authRev.body.assessment.specialist_review.signature_algorithm, 'HMAC-SHA256');
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
  process.exit(0);
})();
