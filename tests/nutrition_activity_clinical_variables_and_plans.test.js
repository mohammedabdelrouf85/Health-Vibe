/**
 * Automated Verification Suite:
 * Medically Certified Clinical Nutrition (MNT) & Physical Activity Follow-up Plans —
 * Clinical Variables, 6 Specialist Questionnaire Pillars, Obesity Module Linkage,
 * Mifflin-St Jeor BMR/TDEE, DASH Sodium, KDIGO CKD, Pregnancy/Pediatric/Refeeding Alerts,
 * PAR-Q+ Exercise Clearance & Dietitian/Internist Review API.
 *
 * File: tests/nutrition_activity_clinical_variables_and_plans.test.js
 */

const assert = require('assert');
const http = require('http');

const nutritionService = require('../backend/nutrition-activity-service');
const obesityService = require('../backend/obesity-metabolic-service');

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

function httpRequest(port, method, reqPath, body = null) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: reqPath,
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
  console.log('\n=== Clinical Nutrition (MNT) & Physical Activity — Clinical Variables & Plans Tests ===\n');

  nutritionService.resetNutritionStoreForTesting();
  obesityService.resetObesityStoreForTesting();

  // 1. Co-Designed Schema (14 Biomarkers, 6 Pillars, Consent v1.0, Therapeutic Protocols)
  await runTest('1. Co-designed schema exposes 14 biomarkers, 6 pillars, HealthVibe-Nutrition-Consent-v1.0 & MNT protocols', () => {
    const schema = nutritionService.getNutritionActivityClinicalVariables();
    assert.strictEqual(schema.module, 'clinical_nutrition_and_physical_activity');
    assert.strictEqual(schema.specialty_consent_version, 'HealthVibe-Nutrition-Consent-v1.0');
    assert.strictEqual(schema.biomarkers.length, 14);
    assert.strictEqual(schema.questionnaire_pillars.length, 6);
    assert.strictEqual(schema.diagnostic_attachments_supported.length, 3);
    assert.strictEqual(schema.therapeutic_protocols_catalog.length, 6);
    assert.ok(schema.non_diagnostic_disclaimer_ar.includes('أخصائي التغذية العلاجية'));
  });

  // 2. Physiological Bounds Validation
  await runTest('2. Rejects out-of-bounds nutritional and activity metrics with 400 ERR_OUT_OF_PHYSIOLOGICAL_BOUNDS', () => {
    assert.throws(
      () => nutritionService.validateNutritionActivityInputs({ age: 40, weight_kg: 90, height_cm: 175, daily_calories_kcal: 150 }),
      (err) => err.code === 'ERR_OUT_OF_PHYSIOLOGICAL_BOUNDS' && err.statusCode === 400
    );
    assert.throws(
      () => nutritionService.validateNutritionActivityInputs({ age: 40, weight_kg: 90, height_cm: 175, sodium_mg: 25000 }),
      (err) => err.code === 'ERR_OUT_OF_PHYSIOLOGICAL_BOUNDS' && err.statusCode === 400
    );
  });

  // 3. Automatic Linkage with Obesity & Metabolic Assessment + GLP-1 High-Protein Protocol
  await runTest('3. Auto-links Obesity assessment and assigns High-Protein GLP-1/Bariatric MNT with resistance exercise', () => {
    const obm = obesityService.evaluateObesityMetabolicAssessment({
      patient_id: 'PAT-MNT-LINK-1',
      age: 46,
      gender: 'male',
      weight_kg: 112,
      height_cm: 176,
      waist_cm: 115,
      on_glp1_or_anti_obesity_meds: true
    });

    const plan = nutritionService.evaluateNutritionAndActivityAssessment({
      patient_id: 'PAT-MNT-LINK-1',
      obesity_assessment_id: obm.assessment_id,
      daily_calories_kcal: 2450,
      sodium_mg: 2600,
      weekly_aerobic_minutes: 60,
      weekly_resistance_days: 0,
      vitamin_d_ng_ml: 14,
      vitamin_b12_pg_ml: 170
    });

    assert.strictEqual(plan.linked_obesity_source, 'obesity_module_linked_assessment');
    assert.strictEqual(plan.linked_obesity_assessment_id, obm.assessment_id);
    assert.strictEqual(plan.recommended_diet_protocol, nutritionService.THERAPEUTIC_DIET_PROTOCOLS.BARIATRIC_GLP1_HIGH_PROTEIN);
    assert.ok(plan.energy_and_macro_targets.macros.protein_g >= 100, 'High-protein GLP-1 target expected');
    assert.ok(plan.energy_and_macro_targets.target_calories_kcal < plan.energy_and_macro_targets.tdee_kcal);
    assert.strictEqual(plan.physical_activity_assessment.clearance_status, nutritionService.EXERCISE_CLEARANCE_STATUS.CLEARED_LOW_IMPACT_ADAPTED);
    assert.ok(plan.clinical_safety_alerts.some((a) => a.code === 'MICRONUTRIENT_DEFICIENCY_DETECTED'));
  });

  // 4. DASH Hypertensive Sodium (< 2,000 mg/day) & KDIGO CKD Renal Restrictions
  await runTest('4. Enforces DASH sodium limit (<2000 mg) for Hypertension and KDIGO protein/potassium limits for CKD', () => {
    const dashPlan = nutritionService.evaluateNutritionAndActivityAssessment({
      patient_id: 'PAT-MNT-DASH',
      age: 54,
      gender: 'male',
      weight_kg: 94,
      height_cm: 174,
      has_hypertension: true,
      sodium_mg: 3400,
      weekly_aerobic_minutes: 160,
      weekly_resistance_days: 2
    });
    assert.strictEqual(dashPlan.recommended_diet_protocol, nutritionService.THERAPEUTIC_DIET_PROTOCOLS.DASH_HYPERTENSION);
    assert.strictEqual(dashPlan.energy_and_macro_targets.electrolytes_and_hydration.sodium_limit_mg, 2000);
    assert.strictEqual(dashPlan.energy_and_macro_targets.electrolytes_and_hydration.optimal_dash_sodium_mg, 1500);
    assert.ok(dashPlan.clinical_safety_alerts.some((a) => a.code === 'HYPERTENSIVE_DASH_SODIUM_EXCESS_ALERT'));
    assert.strictEqual(dashPlan.physical_activity_assessment.activity_tier, nutritionService.ACTIVITY_LEVEL_TIERS.MEETS_WHO_GUIDELINES);

    const ckdPlan = nutritionService.evaluateNutritionAndActivityAssessment({
      patient_id: 'PAT-MNT-CKD',
      age: 62,
      gender: 'female',
      weight_kg: 76,
      height_cm: 160,
      has_ckd_or_renal_disease: true,
      egfr: 36,
      sodium_mg: 2500,
      potassium_mg: 2900
    });
    assert.strictEqual(ckdPlan.recommended_diet_protocol, nutritionService.THERAPEUTIC_DIET_PROTOCOLS.RENAL_CKD_RESTRICTED);
    assert.strictEqual(ckdPlan.energy_and_macro_targets.electrolytes_and_hydration.potassium_restricted, true);
    assert.strictEqual(ckdPlan.energy_and_macro_targets.electrolytes_and_hydration.potassium_limit_or_target_mg, 2000);
    const ckdCodes = ckdPlan.clinical_safety_alerts.map((a) => a.code);
    assert.ok(ckdCodes.includes('CKD_OR_COMPLEX_MNT_DIETITIAN_SIGN_OFF_MANDATORY'));
    assert.ok(ckdCodes.includes('CKD_HYPERKALEMIA_DIETARY_POTASSIUM_ALERT'));
  });

  // 5. Refeeding Syndrome (<800 kcal), Pregnancy IOM/Listeria, Pediatric & PAR-Q+ Cardiac Clearance
  await runTest('5. Triggers Refeeding (<800 kcal), Pregnancy (IOM/Listeria/Zero Deficit), Pediatric & PAR-Q+ Exercise Alerts', () => {
    // 5a. Refeeding Syndrome & PAR-Q+ Cardiac Red Flag
    const refeed = nutritionService.evaluateNutritionAndActivityAssessment({
      patient_id: 'PAT-MNT-REFEED',
      age: 35,
      gender: 'female',
      weight_kg: 48,
      height_cm: 165,
      daily_calories_kcal: 620,
      cardiac_exertional_red_flags: true
    });
    assert.strictEqual(refeed.urgent_consult_required, true);
    assert.strictEqual(refeed.recommended_diet_protocol, nutritionService.THERAPEUTIC_DIET_PROTOCOLS.URGENT_REFEEDING_PROTOCOL);
    assert.ok(refeed.clinical_safety_alerts.some((a) => a.code === 'REFEEDING_SYNDROME_CRITICAL_MALNUTRITION_ALERT'));
    assert.strictEqual(refeed.physical_activity_assessment.clearance_status, nutritionService.EXERCISE_CLEARANCE_STATUS.MEDICAL_CLEARANCE_REQUIRED);
    assert.ok(refeed.clinical_safety_alerts.some((a) => a.code === 'PARQ_EXERCISE_MEDICAL_CLEARANCE_REQUIRED'));

    // 5b. Pregnancy Trimester 2 (+340 kcal, zero deficit, Listeria alert, Ferritin anemia check)
    const preg = nutritionService.evaluateNutritionAndActivityAssessment({
      patient_id: 'PAT-MNT-PREG',
      age: 29,
      gender: 'female',
      weight_kg: 76,
      height_cm: 164,
      is_pregnant: true,
      pregnancy_trimester: '2',
      unpasteurized_or_listeria_exposure: true,
      ferritin_ng_ml: 14
    });
    assert.strictEqual(preg.recommended_diet_protocol, nutritionService.THERAPEUTIC_DIET_PROTOCOLS.PREGNANCY_IOM_MNT);
    assert.strictEqual(preg.energy_and_macro_targets.target_calories_kcal, preg.energy_and_macro_targets.tdee_kcal + 340);
    const pregCodes = preg.clinical_safety_alerts.map((a) => a.code);
    assert.ok(pregCodes.includes('PREGNANCY_NUTRITION_SAFETY_PROTOCOL'));
    assert.ok(pregCodes.includes('PREGNANCY_LISTERIA_FOOD_SAFETY_ALERT'));
    assert.ok(pregCodes.includes('MICRONUTRIENT_DEFICIENCY_DETECTED'));

    // 5c. Pediatric Failure to Thrive
    const ped = nutritionService.evaluateNutritionAndActivityAssessment({
      patient_id: 'PAT-MNT-PED',
      age: 11,
      gender: 'male',
      weight_kg: 28,
      height_cm: 142,
      pediatric_failure_to_thrive_concern: true
    });
    assert.strictEqual(ped.recommended_diet_protocol, nutritionService.THERAPEUTIC_DIET_PROTOCOLS.PEDIATRIC_GROWTH_MNT);
    assert.ok(ped.clinical_safety_alerts.some((a) => a.code === 'PEDIATRIC_NUTRITION_AND_GROWTH_PROTOCOL'));
  });

  // 6. Clinical Dietitian / Internist Review RBAC, License & HMAC-SHA256
  await runTest('6. Enforces Dietitian/Internist RBAC, License >=5 chars & HMAC-SHA256 attestation', () => {
    const plan = nutritionService.evaluateNutritionAndActivityAssessment({
      patient_id: 'PAT-MNT-REV',
      age: 48,
      gender: 'male',
      weight_kg: 102,
      height_cm: 175,
      has_hypertension: true,
      sodium_mg: 2800
    });

    assert.throws(
      () => nutritionService.submitNutritionSpecialistPlanReview(plan.plan_id, {
        specialist_role: 'receptionist',
        license_number: 'EG-REC-12345'
      }),
      (err) => err.code === 'UNAUTHORIZED_SPECIALIST_ROLE' && err.statusCode === 403
    );

    assert.throws(
      () => nutritionService.submitNutritionSpecialistPlanReview(plan.plan_id, {
        specialist_role: 'clinical_nutritionist',
        license_number: '123'
      }),
      (err) => err.code === 'INVALID_MEDICAL_LICENSE' && err.statusCode === 400
    );

    const approved = nutritionService.submitNutritionSpecialistPlanReview(plan.plan_id, {
      reviewer_name: 'د. سلمى محمود — استشاري التغذية العلاجية',
      specialist_role: 'registered_dietitian',
      license_number: 'EG-RD-44120',
      approved_calorie_target_kcal: 1900,
      approved_protein_g: 115,
      approved_sodium_cap_mg: 1500,
      supplement_recommendations_ar: 'فيتامين د 2000 وحدة يومياً بعد الغداء',
      clinical_notes: 'اعتماد حمية DASH مع تقليل الملح ومتابعة أسبوعية للوزن والضغط.',
      followup_interval_weeks: 4
    });

    assert.strictEqual(approved.review_status, 'APPROVED_BY_SPECIALIST');
    assert.strictEqual(approved.specialist_review.signature_algorithm, 'HMAC-SHA256');
    assert.strictEqual(approved.specialist_review.signature_sha256.length, 64);
    assert.strictEqual(approved.specialist_review.approved_sodium_cap_mg, 1500);
  });

  // 7. Express REST API Integration Tests
  const app = require('../backend/server');
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    await runTest('7. Express REST API serves clinical-variables, assess, get plan, patient history & specialist review', async () => {
      const schemaRes = await httpRequest(port, 'GET', '/api/chronic/nutrition-activity/clinical-variables');
      assert.strictEqual(schemaRes.status, 200);
      assert.strictEqual(schemaRes.body.schema.questionnaire_pillars.length, 6);

      const assessRes = await httpRequest(port, 'POST', '/api/chronic/nutrition-activity/assess', {
        patient_id: 'PAT-MNT-API-1',
        age: 50,
        gender: 'male',
        weight_kg: 104,
        height_cm: 174,
        has_hypertension: true,
        has_diabetes_or_prediabetes: true,
        sodium_mg: 3100,
        weekly_aerobic_minutes: 45,
        weekly_resistance_days: 0
      });
      assert.strictEqual(assessRes.status, 201);
      const planId = assessRes.body.plan.plan_id;
      assert.strictEqual(assessRes.body.plan.recommended_diet_protocol, 'DASH_HYPERTENSION');

      const getRes = await httpRequest(port, 'GET', `/api/chronic/nutrition-activity/plan/${planId}`);
      assert.strictEqual(getRes.status, 200);
      assert.strictEqual(getRes.body.plan.plan_id, planId);

      const histRes = await httpRequest(port, 'GET', '/api/chronic/nutrition-activity/patient/PAT-MNT-API-1');
      assert.strictEqual(histRes.status, 200);
      assert.ok(histRes.body.count >= 1);

      const unauthRev = await httpRequest(port, 'POST', '/api/chronic/nutrition-activity/review', {
        plan_id: planId,
        specialist_role: 'dentist',
        license_number: 'EG-DN-99887'
      });
      assert.strictEqual(unauthRev.status, 403);

      const okRev = await httpRequest(port, 'POST', '/api/chronic/nutrition-activity/review', {
        plan_id: planId,
        reviewer_name: 'د. مروة سامي — استشاري التغذية العلاجية والباطنة',
        specialist_role: 'clinical_nutritionist',
        license_number: 'EG-NUT-33810',
        approved_sodium_cap_mg: 1500,
        clinical_notes: 'خطة DASH + مشي تدريجي 150 دقيقة أسبوعياً.'
      });
      assert.strictEqual(okRev.status, 200);
      assert.strictEqual(okRev.body.plan.review_status, 'APPROVED_BY_SPECIALIST');
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
  process.exit(0);
})();
