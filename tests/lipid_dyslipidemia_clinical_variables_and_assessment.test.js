/**
 * Automated Verification Suite:
 * Lipid / Dyslipidemia Module — Clinical Variables, 6 Specialist Questionnaire Pillars,
 * Friedewald LDL / Non-HDL / Remnant Cholesterol, 10-Yr ASCVD Risk + CAC Tie-Breaker,
 * DLCN Familial Hypercholesterolemia, Pancreatitis/Pregnancy/ALT/CK/TSH Safety Alerts & Review API.
 *
 * File: tests/lipid_dyslipidemia_clinical_variables_and_assessment.test.js
 */

const assert = require('assert');
const http = require('http');

const lipidService = require('../backend/lipid-dyslipidemia-service');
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
  console.log('\n=== Lipid / Dyslipidemia Module — Clinical Variables & ASCVD Assessment Tests ===\n');

  lipidService.resetLipidStoreForTesting();
  chronicHypertensionService.resetHypertensionStoreForTesting();

  // 1. Co-Designed Schema
  await runTest('1. Co-designed schema exposes 14 biomarkers, 6 pillars, HealthVibe-Lipid-Consent-v1.0 & ESC/EAS LDL targets', () => {
    const schema = lipidService.getLipidClinicalVariables();
    assert.strictEqual(schema.module, 'lipid_and_dyslipidemia_management');
    assert.strictEqual(schema.specialty_consent_version, 'HealthVibe-Lipid-Consent-v1.0');
    assert.strictEqual(schema.biomarkers.length, 14);
    assert.strictEqual(schema.questionnaire_pillars.length, 6);
    assert.strictEqual(schema.esc_eas_ldl_targets_table.length, 4);
    assert.strictEqual(schema.diagnostic_attachments_supported.length, 3);
    assert.ok(schema.non_diagnostic_disclaimer_ar.includes('ACC/AHA'));
  });

  // 2. Physiological Bounds & TC > HDL Validation
  await runTest('2. Rejects out-of-bounds values and invalid HDL >= Total Cholesterol ratio', () => {
    assert.throws(
      () => lipidService.validateLipidInputs({ age: 50, total_cholesterol: 900, hdl_c: 45, triglycerides: 150 }),
      (err) => err.code === 'ERR_OUT_OF_PHYSIOLOGICAL_BOUNDS' && err.statusCode === 400
    );
    assert.throws(
      () => lipidService.validateLipidInputs({ age: 50, total_cholesterol: 120, hdl_c: 130, triglycerides: 100 }),
      (err) => err.code === 'INVALID_LIPID_RATIO' && err.statusCode === 400
    );
  });

  // 3. Friedewald LDL, Non-HDL, Remnant Cholesterol & Invalid Friedewald at TG >= 400
  await runTest('3. Calculates Friedewald LDL (TG<400), Non-HDL, Remnant Cholesterol & flags Direct LDL when TG>=400', () => {
    // TC 240, HDL 45, TG 150 -> Friedewald LDL = 240 - 45 - 30 = 165, Non-HDL = 195, Remnant = 30
    const idx = lipidService.calculateLipidIndices({
      total_cholesterol: 240,
      hdl_c: 45,
      triglycerides: 150
    }, 'male');
    assert.strictEqual(idx.ldl_c, 165);
    assert.strictEqual(idx.ldl_source, 'friedewald_calculated');
    assert.strictEqual(idx.non_hdl_c, 195);
    assert.strictEqual(idx.remnant_cholesterol, 30);
    assert.strictEqual(idx.friedewald_invalid_tg_ge_400, false);

    // TG 620 without direct LDL -> friedewald invalid
    const highTg = lipidService.calculateLipidIndices({
      total_cholesterol: 310,
      hdl_c: 32,
      triglycerides: 620
    }, 'male');
    assert.strictEqual(highTg.friedewald_invalid_tg_ge_400, true);
    assert.strictEqual(highTg.ldl_c, null);
    assert.strictEqual(highTg.non_hdl_c, 278);
  });

  // 4. Auto-Linkage with Hypertension Module + ASCVD + CAC Score Reclassification + ESC/EAS Targets
  await runTest('4. Auto-links Hypertension BP, calculates 10-Yr ASCVD, applies CAC >=100 upgrade & ESC/EAS LDL targets', () => {
    const htn = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: 'PAT-LIP-LINK-BP',
      age: 55,
      gender: 'male',
      systolic: 148,
      diastolic: 92,
      heart_rate: 76,
      headache: false
    });

    const asm = lipidService.evaluateLipidAssessment({
      patient_id: 'PAT-LIP-LINK-BP',
      hypertension_assessment_id: htn.assessment_id,
      age: 55,
      gender: 'male',
      total_cholesterol: 255,
      ldl_c: 168,
      hdl_c: 38,
      triglycerides: 220,
      smoking_status: 'current',
      has_diabetes: true,
      cac_score: 145
    });

    assert.strictEqual(asm.linked_bp_source, 'hypertension_module_linked_assessment');
    assert.strictEqual(asm.ascvd_10yr_assessment.ascvd_risk_category, lipidService.ASCVD_RISK_CATEGORIES.HIGH);
    assert.ok(asm.ascvd_10yr_assessment.ten_year_ascvd_risk_percent >= 20.0);
    assert.strictEqual(asm.ascvd_10yr_assessment.personalized_ldl_target_mg_dl, 55);
    assert.strictEqual(asm.decision_support_therapy_guidance, lipidService.STATIN_INTENSITY_GUIDANCE.HIGH_INTENSITY_STATIN_INDICATED);
    assert.ok(asm.ascvd_10yr_assessment.cac_reclassification_note_ar.includes('CAC=145'));
  });

  // 5. Dutch Lipid Clinic Network (DLCN) Probable FH Screening
  await runTest('5. Detects Probable/Definite Familial Hypercholesterolemia (DLCN >= 6) with LDL >= 190 + Xanthomas', () => {
    const fh = lipidService.evaluateLipidAssessment({
      patient_id: 'PAT-LIP-FH',
      age: 38,
      gender: 'female',
      total_cholesterol: 360,
      ldl_c: 265,
      hdl_c: 55,
      triglycerides: 110,
      tendon_xanthomas: true,
      family_history_premature_cad: true
    });
    assert.strictEqual(fh.familial_hypercholesterolemia.tier, lipidService.FH_SUSPICION_TIERS.PROBABLE_OR_DEFINITE);
    assert.ok(fh.familial_hypercholesterolemia.dlcn_points >= 12);
    assert.ok(fh.clinical_safety_alerts.some((a) => a.code === 'SEVERE_PRIMARY_HYPERCHOLESTEROLEMIA_FH_ALERT'));
  });

  // 6. All Critical Lipid Safety Alerts (Pancreatitis TG>=500/1000, Pregnancy Category X, CK Rhabdo, ALT >3x ULN, TSH Hypothyroid, Pediatric)
  await runTest('6. Triggers Pancreatitis, Pregnancy Category X, CK Myopathy, ALT Hepatotoxicity, TSH & Pediatric Alerts', () => {
    const panc = lipidService.evaluateLipidAssessment({
      patient_id: 'PAT-LIP-PANC',
      age: 46,
      gender: 'male',
      total_cholesterol: 380,
      hdl_c: 28,
      triglycerides: 1180,
      acute_epigastric_pain_radiating_back: true
    });
    assert.strictEqual(panc.urgent_action_required, true);
    assert.strictEqual(panc.decision_support_therapy_guidance, lipidService.STATIN_INTENSITY_GUIDANCE.URGENT_PANCREATITIS_TRIGLYCERIDE_PROTOCOL);
    const pCodes = panc.clinical_safety_alerts.map((a) => a.code);
    assert.ok(pCodes.includes('SEVERE_HYPERTRIGLYCERIDEMIA_PANCREATITIS_ALERT'));
    assert.ok(pCodes.includes('DIRECT_LDL_REQUIRED_HIGH_TRIGLYCERIDES'));

    const safety = lipidService.evaluateLipidAssessment({
      patient_id: 'PAT-LIP-SAFETY',
      age: 58,
      gender: 'female',
      total_cholesterol: 270,
      ldl_c: 185,
      hdl_c: 50,
      triglycerides: 175,
      on_statin_therapy: true,
      statin_muscle_pain_myalgia: true,
      ck_u_l: 1450,
      alt_u_l: 145,
      tsh_miu_l: 8.4
    });
    const sCodes = safety.clinical_safety_alerts.map((a) => a.code);
    assert.ok(sCodes.includes('STATIN_MYOPATHY_OR_RHABDOMYOLYSIS_ALERT'));
    assert.ok(sCodes.includes('HEPATOTOXICITY_ALT_ELEVATION_ALERT'));
    assert.ok(sCodes.includes('SECONDARY_DYSLIPIDEMIA_HYPOTHYROIDISM_SCREEN'));
    assert.strictEqual(safety.decision_support_therapy_guidance, lipidService.STATIN_INTENSITY_GUIDANCE.HOLD_FOR_SAFETY_EVALUATION);

    const preg = lipidService.evaluateLipidAssessment({
      patient_id: 'PAT-LIP-PREG',
      age: 31,
      gender: 'female',
      total_cholesterol: 290,
      ldl_c: 205,
      hdl_c: 58,
      triglycerides: 140,
      is_pregnant_or_breastfeeding: true
    });
    assert.strictEqual(preg.decision_support_therapy_guidance, lipidService.STATIN_INTENSITY_GUIDANCE.CONTRAINDICATED_PREGNANCY);
    assert.ok(preg.clinical_safety_alerts.some((a) => a.code === 'PREGNANCY_STATIN_CATEGORY_X_CONTRAINDICATION'));

    const ped = lipidService.evaluateLipidAssessment({
      patient_id: 'PAT-LIP-PED',
      age: 13,
      gender: 'male',
      total_cholesterol: 265,
      ldl_c: 195,
      hdl_c: 48,
      triglycerides: 95
    });
    assert.ok(ped.clinical_safety_alerts.some((a) => a.code === 'PEDIATRIC_FH_SPECIALIST_REFERRAL'));
  });

  // 7. Cardiologist / Lipidologist Review RBAC, Syndicate License & HMAC-SHA256
  await runTest('7. Enforces Cardiologist/Lipidologist RBAC, Egyptian Syndicate License >=5 chars & HMAC-SHA256 sign-off', () => {
    const asm = lipidService.evaluateLipidAssessment({
      patient_id: 'PAT-LIP-REV',
      age: 54,
      gender: 'male',
      total_cholesterol: 268,
      ldl_c: 182,
      hdl_c: 39,
      triglycerides: 215,
      systolic: 142,
      diastolic: 88
    });

    assert.throws(
      () => lipidService.submitLipidSpecialistReview(asm.assessment_id, {
        specialist_role: 'nurse',
        license_number: 'EG-NUR-12345'
      }),
      (err) => err.code === 'UNAUTHORIZED_SPECIALIST_ROLE' && err.statusCode === 403
    );

    assert.throws(
      () => lipidService.submitLipidSpecialistReview(asm.assessment_id, {
        specialist_role: 'cardiologist',
        license_number: '123'
      }),
      (err) => err.code === 'INVALID_MEDICAL_LICENSE' && err.statusCode === 400
    );

    const approved = lipidService.submitLipidSpecialistReview(asm.assessment_id, {
      reviewer_name: 'أ.د. تامر عبد السلام — استشاري أمراض القلب والدهون',
      specialist_role: 'lipidologist',
      license_number: 'EG-CARD-71204',
      approved_ldl_target_mg_dl: 70,
      approved_lipid_therapy_plan: 'HIGH_INTENSITY_STATIN_INDICATED',
      clinical_notes: 'بدء Rosuvastatin 20mg مساءً وإعادة ملف الدهون وإنزيمات الكبد بعد 8 أسابيع.',
      retest_interval_weeks: 8
    });
    assert.strictEqual(approved.review_status, 'APPROVED_BY_SPECIALIST');
    assert.strictEqual(approved.specialist_review.signature_algorithm, 'HMAC-SHA256');
    assert.strictEqual(approved.specialist_review.signature_sha256.length, 64);
  });

  // 8. Express REST API Integration Tests
  const app = require('../backend/server');
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    await runTest('8. Express REST API serves clinical-variables, assess, get assessment, patient history & review', async () => {
      const schemaRes = await httpRequest(port, 'GET', '/api/chronic/lipid-dyslipidemia/clinical-variables');
      assert.strictEqual(schemaRes.status, 200);
      assert.strictEqual(schemaRes.body.schema.questionnaire_pillars.length, 6);

      const assessRes = await httpRequest(port, 'POST', '/api/chronic/lipid-dyslipidemia/assess', {
        patient_id: 'PAT-LIP-API-1',
        age: 57,
        gender: 'male',
        total_cholesterol: 274,
        ldl_c: 192,
        hdl_c: 37,
        triglycerides: 225,
        systolic: 146,
        diastolic: 90,
        smoking_status: 'current'
      });
      assert.strictEqual(assessRes.status, 201);
      const asmId = assessRes.body.assessment.assessment_id;
      assert.strictEqual(assessRes.body.assessment.ascvd_10yr_assessment.ascvd_risk_category, 'HIGH_RISK');

      const getRes = await httpRequest(port, 'GET', `/api/chronic/lipid-dyslipidemia/assessment/${asmId}`);
      assert.strictEqual(getRes.status, 200);
      assert.strictEqual(getRes.body.assessment.assessment_id, asmId);

      const histRes = await httpRequest(port, 'GET', '/api/chronic/lipid-dyslipidemia/patient/PAT-LIP-API-1');
      assert.strictEqual(histRes.status, 200);
      assert.ok(histRes.body.count >= 1);

      const unauth = await httpRequest(port, 'POST', '/api/chronic/lipid-dyslipidemia/review', {
        assessment_id: asmId,
        specialist_role: 'dentist',
        license_number: 'EG-DEN-12345'
      });
      assert.strictEqual(unauth.status, 403);

      const ok = await httpRequest(port, 'POST', '/api/chronic/lipid-dyslipidemia/review', {
        assessment_id: asmId,
        reviewer_name: 'د. تامر عبد السلام',
        specialist_role: 'cardiologist',
        license_number: 'EG-CARD-71204',
        approved_ldl_target_mg_dl: 70
      });
      assert.strictEqual(ok.status, 200);
      assert.strictEqual(ok.body.assessment.review_status, 'APPROVED_BY_SPECIALIST');
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
  process.exit(0);
})();
