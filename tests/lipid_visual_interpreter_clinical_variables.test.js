/**
 * Automated Verification Test Suite:
 * Simplified Visual Lipid Interpreter & Treatment Guidance (Phase 1 - Clinical Variables & Co-Designed Questionnaire)
 * File: tests/lipid_visual_interpreter_clinical_variables.test.js
 */

const assert = require('assert');
const http = require('http');

const app = require('../backend/server');
const lipidDyslipidemiaService = require('../backend/lipid-dyslipidemia-service');
const visualService = require('../backend/lipid-visual-interpreter-service');

let passed = 0;
let failed = 0;

async function runTest(name, fn) {
  try {
    await fn();
    console.log(`✅ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`❌ FAIL: ${name}\n   ${err.stack || err.message}`);
    failed++;
  }
}

function httpRequest(server, method, path, body = null) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: addr.port,
        path,
        method,
        headers: payload
          ? {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(payload)
            }
          : {}
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(data) });
          } catch (_) {
            resolve({ status: res.statusCode, body: data });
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
  console.log('\n=== Simplified Visual Lipid Interpreter (Phase 1) Verification ===\n');

  lipidDyslipidemiaService.resetLipidStoreForTesting();
  visualService.resetVisualInterpreterStoreForTesting();

  // 1. Schema verification: 12 biomarkers, 6 pillars, 5 color zones, consent version
  await runTest('1. Co-designed schema exposes 12 biomarkers, 6 questionnaire pillars, 5 color zones & consent v1.0', () => {
    const schema = visualService.getLipidInterpreterClinicalVariables();
    assert.strictEqual(schema.module, 'lipid_visual_interpretation_and_treatment_guidance');
    assert.strictEqual(schema.specialty_consent_version, 'HealthVibe-Lipid-Visual-Consent-v1.0');
    assert.strictEqual(schema.biomarkers.length, 12);
    assert.strictEqual(schema.questionnaire_pillars.length, 6);
    assert.strictEqual(schema.visual_color_zones_legend.length, 5);
    assert.strictEqual(schema.treatment_decision_pathways.length, 6);
    assert.ok(schema.non_diagnostic_disclaimer_ar.includes('لا تبدأ أو توقف أي دواء'));
  });

  // 2. Optimal GREEN visual cards & LIFESTYLE_MODIFICATION_ONLY pathway
  await runTest('2. Optimal lipid panel yields GREEN overall summary, 7 cards & LIFESTYLE_MODIFICATION_ONLY', () => {
    const rec = visualService.evaluateLipidVisualInterpretation({
      patient_id: 'PAT-VIS-OPTIMAL',
      age: 34,
      gender: 'female',
      total_cholesterol: 170,
      ldl_c: 88,
      hdl_c: 66,
      triglycerides: 85,
      systolic: 116,
      has_diabetes: false,
      established_ascvd: false,
      smoking_or_shisha_active: false,
      is_pregnant_or_breastfeeding: false
    });
    assert.strictEqual(rec.overall_visual_summary.color_zone, 'GREEN');
    assert.strictEqual(rec.overall_visual_summary.hex_color, '#10b981');
    assert.strictEqual(rec.colored_marker_cards.length, 7);
    for (const card of rec.colored_marker_cards) {
      assert.strictEqual(card.color_zone, 'GREEN', `Expected ${card.marker_id} to be GREEN`);
      assert.ok(card.gauge_position_pct >= 5 && card.gauge_position_pct <= 98);
      assert.ok(card.plain_arabic_meaning.length > 10);
    }
    assert.strictEqual(
      rec.treatment_decision_matrix.recommended_pathway,
      visualService.TREATMENT_DECISION_PATHWAYS.LIFESTYLE_MODIFICATION_ONLY
    );
    assert.strictEqual(rec.review_status, 'PENDING_PHYSICIAN_DECISION');
  });

  // 3. Inverted HDL risk & Borderline YELLOW -> LIFESTYLE_FIRST_WITH_RECHECK_12W
  await runTest('3. Low HDL triggers inverted RED card while borderline LDL without high ASCVD recommends 12W lifestyle recheck', () => {
    const borderline = visualService.evaluateLipidVisualInterpretation({
      patient_id: 'PAT-VIS-BORDERLINE',
      age: 34,
      gender: 'female',
      total_cholesterol: 210,
      ldl_c: 124,
      hdl_c: 54,
      triglycerides: 160,
      systolic: 118,
      has_diabetes: false,
      established_ascvd: false,
      smoking_or_shisha_active: false,
      is_pregnant_or_breastfeeding: false
    });
    assert.strictEqual(borderline.overall_visual_summary.color_zone, 'YELLOW');
    assert.strictEqual(
      borderline.treatment_decision_matrix.recommended_pathway,
      visualService.TREATMENT_DECISION_PATHWAYS.LIFESTYLE_FIRST_WITH_RECHECK_12W
    );

    const lowHdl = visualService.evaluateLipidVisualInterpretation({
      patient_id: 'PAT-VIS-LOWHDL',
      age: 42,
      gender: 'male',
      total_cholesterol: 185,
      ldl_c: 105,
      hdl_c: 34,
      triglycerides: 140,
      systolic: 122,
      has_diabetes: false,
      established_ascvd: false,
      smoking_or_shisha_active: true,
      is_pregnant_or_breastfeeding: false
    });
    const hdlCard = lowHdl.colored_marker_cards.find((c) => c.marker_id === 'hdl_c');
    assert.strictEqual(hdlCard.color_zone, 'RED');
    assert.strictEqual(lowHdl.overall_visual_summary.color_zone, 'RED');
  });

  // 4. Auto-linkage with lipid-dyslipidemia-service via lipid_assessment_id
  await runTest('4. Auto-links prior Lipid Module assessment without re-entering lab numbers', () => {
    const baseAssessment = lipidDyslipidemiaService.evaluateLipidAssessment({
      patient_id: 'PAT-VIS-LINKED',
      age: 58,
      gender: 'male',
      total_cholesterol: 255,
      ldl_c: 172,
      hdl_c: 38,
      triglycerides: 225,
      systolic: 146,
      smoking_status: 'current',
      has_diabetes: true,
      established_ascvd: false,
      is_pregnant_or_breastfeeding: false,
      on_statin_therapy: false
    });

    const visualRec = visualService.evaluateLipidVisualInterpretation({
      patient_id: 'PAT-VIS-LINKED',
      lipid_assessment_id: baseAssessment.assessment_id,
      prior_statin_intolerance_or_fear: true
    });

    assert.strictEqual(visualRec.linkage_source, 'lipid_module_linked_assessment');
    assert.strictEqual(visualRec.linked_lipid_assessment_id, baseAssessment.assessment_id);
    assert.strictEqual(
      visualRec.treatment_decision_matrix.recommended_pathway,
      visualService.TREATMENT_DECISION_PATHWAYS.PHARMACOTHERAPY_STRONGLY_INDICATED
    );
    assert.ok(
      visualRec.treatment_decision_matrix.shared_decision_talking_points_ar.some((t) => t.includes('Ezetimibe'))
    );
  });

  // 5. Shared decision pathway (Intermediate risk or prior 3-month lifestyle trial)
  await runTest('5. Intermediate risk / failed 3-month lifestyle trial triggers PHARMACOTHERAPY_SHARED_DECISION', () => {
    const rec = visualService.evaluateLipidVisualInterpretation({
      patient_id: 'PAT-VIS-SDM',
      age: 45,
      gender: 'male',
      total_cholesterol: 228,
      ldl_c: 146,
      hdl_c: 46,
      triglycerides: 165,
      systolic: 128,
      has_diabetes: false,
      established_ascvd: false,
      tried_lifestyle_3_months_before: true,
      is_pregnant_or_breastfeeding: false
    });
    assert.strictEqual(
      rec.treatment_decision_matrix.recommended_pathway,
      visualService.TREATMENT_DECISION_PATHWAYS.PHARMACOTHERAPY_SHARED_DECISION
    );
  });

  // 6. All 8 Lab Quality & Safety Flags (Fasting, Acute Illness, CYP3A4, Pregnancy, Pancreatitis TG>=500, Severe LDL>=190, ALT/CK Hold, Pediatric)
  await runTest('6. Triggers all 8 co-designed lab quality & safety flags appropriately', () => {
    // 6a. Critical TG >= 500 + non-fasting + acute illness + CYP3A4 interaction + organ safety hold
    const urgent = visualService.evaluateLipidVisualInterpretation({
      patient_id: 'PAT-VIS-URGENT',
      age: 52,
      gender: 'male',
      total_cholesterol: 310,
      hdl_c: 32,
      triglycerides: 680,
      fasting_hours: 4,
      recent_acute_illness_or_infection: true,
      takes_interacting_meds_cyclosporine_macrolides: true,
      active_liver_disease_or_high_alt: true,
      acute_epigastric_pain_radiating_back: true,
      has_diabetes: false,
      established_ascvd: false,
      is_pregnant_or_breastfeeding: false
    });
    const urgentCodes = urgent.lab_quality_and_safety_flags.map((f) => f.code);
    assert.ok(urgentCodes.includes('NON_FASTING_HIGH_TG_REPEAT_FASTING'));
    assert.ok(urgentCodes.includes('ACUTE_ILLNESS_TRANSIENT_LIPID_SHIFT'));
    assert.ok(urgentCodes.includes('STATIN_DRUG_INTERACTION_CHECK'));
    assert.ok(urgentCodes.includes('URGENT_PANCREATITIS_TG_ALERT'));
    assert.ok(urgentCodes.includes('ORGAN_SAFETY_HOLD_CHECK_ALT_CK'));
    assert.strictEqual(urgent.overall_visual_summary.color_zone, 'CRITICAL_CRIMSON');
    assert.strictEqual(
      urgent.treatment_decision_matrix.recommended_pathway,
      visualService.TREATMENT_DECISION_PATHWAYS.URGENT_PHYSICIAN_SAFETY_INTERVENTION
    );

    // 6b. Pregnancy Category X + Severe LDL >= 190
    const pregnant = visualService.evaluateLipidVisualInterpretation({
      patient_id: 'PAT-VIS-PREG',
      age: 31,
      gender: 'female',
      total_cholesterol: 290,
      ldl_c: 205,
      hdl_c: 55,
      triglycerides: 150,
      has_diabetes: false,
      established_ascvd: false,
      is_pregnant_or_breastfeeding: true
    });
    const pregCodes = pregnant.lab_quality_and_safety_flags.map((f) => f.code);
    assert.ok(pregCodes.includes('PREGNANCY_CATEGORY_X_NO_STATIN'));
    assert.ok(pregCodes.includes('SEVERE_LDL_FH_ALERT'));
    assert.strictEqual(
      pregnant.treatment_decision_matrix.recommended_pathway,
      visualService.TREATMENT_DECISION_PATHWAYS.NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY
    );

    // 6c. Pediatric (<18)
    const pediatric = visualService.evaluateLipidVisualInterpretation({
      patient_id: 'PAT-VIS-PEDS',
      age: 14,
      gender: 'male',
      total_cholesterol: 215,
      ldl_c: 142,
      hdl_c: 48,
      triglycerides: 125,
      has_diabetes: false,
      established_ascvd: false,
      is_pregnant_or_breastfeeding: false
    });
    const pedsCodes = pediatric.lab_quality_and_safety_flags.map((f) => f.code);
    assert.ok(pedsCodes.includes('PEDIATRIC_SPECIALIST_ONLY'));
    assert.strictEqual(
      pediatric.treatment_decision_matrix.recommended_pathway,
      visualService.TREATMENT_DECISION_PATHWAYS.NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY
    );
  });

  // 7. Physician Review RBAC, Egyptian Syndicate License & HMAC-SHA256 Sign-off
  await runTest('7. Physician review enforces specialist RBAC (403), license >= 5 (400) & HMAC-SHA256 attestation', () => {
    const rec = visualService.evaluateLipidVisualInterpretation({
      patient_id: 'PAT-VIS-RBAC',
      age: 55,
      gender: 'male',
      total_cholesterol: 245,
      ldl_c: 165,
      hdl_c: 42,
      triglycerides: 190,
      has_diabetes: false,
      established_ascvd: false,
      is_pregnant_or_breastfeeding: false
    });

    assert.throws(
      () =>
        visualService.submitPhysicianTreatmentDecision(rec.interpretation_id, {
          specialist_role: 'fitness_coach',
          license_number: 'EMS-99881'
        }),
      (err) => err.statusCode === 403 && err.code === 'UNAUTHORIZED_SPECIALIST_ROLE'
    );

    assert.throws(
      () =>
        visualService.submitPhysicianTreatmentDecision(rec.interpretation_id, {
          specialist_role: 'cardiologist',
          license_number: '123'
        }),
      (err) => err.statusCode === 400 && err.code === 'INVALID_MEDICAL_LICENSE'
    );

    const signed = visualService.submitPhysicianTreatmentDecision(rec.interpretation_id, {
      reviewer_name: 'د. طارق منصور — استشاري أمراض القلب',
      specialist_role: 'cardiologist',
      license_number: 'EMS-CARD-77412',
      final_treatment_decision: visualService.TREATMENT_DECISION_PATHWAYS.PHARMACOTHERAPY_SHARED_DECISION,
      patient_friendly_doctor_message_ar: 'نبدأ بجرعة منخفضة مع المشي اليومي ونعيد التحليل بعد 12 أسبوعاً.',
      prescribed_regimen_summary: 'Rosuvastatin 10mg QHS + DASH low-sat-fat diet',
      recheck_weeks: 12
    });
    assert.strictEqual(signed.review_status, 'APPROVED_BY_PHYSICIAN');
    assert.strictEqual(signed.physician_decision.signature_algorithm, 'HMAC-SHA256');
    assert.strictEqual(signed.physician_decision.signature_sha256.length, 64);
  });

  // 8. End-to-End Express REST API Integration
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    await runTest('8. Express REST endpoints (/clinical-variables, /interpret, /interpretation/:id, /patient/:patientId, /review) work end-to-end', async () => {
      const schemaRes = await httpRequest(server, 'GET', '/api/chronic/lipid-interpreter/clinical-variables');
      assert.strictEqual(schemaRes.status, 200);
      assert.strictEqual(schemaRes.body.success, true);
      assert.strictEqual(schemaRes.body.schema.questionnaire_pillars.length, 6);

      const postRes = await httpRequest(server, 'POST', '/api/chronic/lipid-interpreter/interpret', {
        patient_id: 'PAT-VIS-HTTP-1',
        age: 61,
        gender: 'male',
        total_cholesterol: 260,
        ldl_c: 175,
        hdl_c: 39,
        triglycerides: 230,
        systolic: 142,
        has_diabetes: true,
        established_ascvd: false,
        smoking_or_shisha_active: false,
        is_pregnant_or_breastfeeding: false
      });
      assert.strictEqual(postRes.status, 201);
      assert.strictEqual(postRes.body.success, true);
      const id = postRes.body.interpretation.interpretation_id;
      assert.ok(id.startsWith('LVI-'));

      const getRes = await httpRequest(server, 'GET', `/api/chronic/lipid-interpreter/interpretation/${id}`);
      assert.strictEqual(getRes.status, 200);
      assert.strictEqual(getRes.body.interpretation.interpretation_id, id);

      const listRes = await httpRequest(server, 'GET', '/api/chronic/lipid-interpreter/patient/PAT-VIS-HTTP-1');
      assert.strictEqual(listRes.status, 200);
      assert.strictEqual(listRes.body.count, 1);

      const badReview = await httpRequest(server, 'POST', '/api/chronic/lipid-interpreter/review', {
        interpretation_id: id,
        specialist_role: 'nutrition_blogger',
        license_number: 'EMS-99999'
      });
      assert.strictEqual(badReview.status, 403);

      const okReview = await httpRequest(server, 'POST', '/api/chronic/lipid-interpreter/review', {
        interpretation_id: id,
        reviewer_name: 'د. نادية الشريف — استشاري الباطنة',
        specialist_role: 'internal_medicine_physician',
        license_number: 'EMS-INT-44109',
        final_treatment_decision: 'PHARMACOTHERAPY_STRONGLY_INDICATED',
        patient_friendly_doctor_message_ar: 'تم اعتماد خطة الستاتين الوقائية مع المتابعة بعد 8 أسابيع.',
        recheck_weeks: 8
      });
      assert.strictEqual(okReview.status, 200);
      assert.strictEqual(okReview.body.interpretation.review_status, 'APPROVED_BY_PHYSICIAN');
      assert.strictEqual(okReview.body.interpretation.physician_decision.signature_sha256.length, 64);
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  process.exit(failed > 0 ? 1 : 0);
})();
