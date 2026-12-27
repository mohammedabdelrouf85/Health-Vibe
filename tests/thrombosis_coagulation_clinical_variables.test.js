/**
 * Automated Verification Test Suite:
 * Thrombosis & Coagulation Module — Phase 1 (Clinical Variables, Wells DVT/PE, PERC, Caprini, Safety Alerts & Urgent Review)
 * File: tests/thrombosis_coagulation_clinical_variables.test.js
 */

const assert = require('assert');
const http = require('http');

const app = require('../backend/server');
const thbService = require('../backend/thrombosis-coagulation-service');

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
          ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
          : {}
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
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
  console.log('\n=== Thrombosis & Coagulation Module (Phase 1) Verification ===\n');
  thbService.resetThrombosisStoreForTesting();

  // 1. Co-designed schema exposes 14 biomarkers, 6 pillars, consent v1.0 & 7 specialist roles
  await runTest('1. Schema exposes 14 biomarkers, 6 pillars, 7 authorized specialist roles & HealthVibe-Thrombosis-Coagulation-Consent-v1.0', () => {
    const schema = thbService.getThrombosisClinicalVariables();
    assert.strictEqual(schema.module, 'thrombosis_and_coagulation_risk_management');
    assert.strictEqual(schema.specialty_consent_version, 'HealthVibe-Thrombosis-Coagulation-Consent-v1.0');
    assert.strictEqual(schema.biomarkers.length, 14);
    assert.strictEqual(schema.questionnaire_pillars.length, 6);
    assert.strictEqual(schema.authorized_specialist_roles.length, 7);
    assert.ok(schema.non_diagnostic_disclaimer_ar.includes('123'));
  });

  // 2. Rejects out-of-bounds physiological values
  await runTest('2. Rejects out-of-bounds SpO2, INR & missing age', () => {
    assert.throws(
      () => thbService.evaluateThrombosisAssessment({ spo2_percent: 98 }),
      (e) => e.statusCode === 400 && e.code === 'MISSING_REQUIRED_FIELD'
    );
    assert.throws(
      () => thbService.evaluateThrombosisAssessment({ age: 40, inr: 30 }),
      (e) => e.statusCode === 400 && e.code === 'ERR_OUT_OF_PHYSIOLOGICAL_BOUNDS'
    );
  });

  // 3. Low-risk patient: Wells DVT <=0, Wells PE <2, PERC negative, Caprini VERY_LOW -> ROUTINE_LOW_RISK
  await runTest('3. Low-risk young patient yields PERC negative, Caprini 0 & ROUTINE_LOW_RISK', () => {
    const rec = thbService.evaluateThrombosisAssessment({
      patient_id: 'PAT-THB-LOW',
      age: 29,
      bmi: 23,
      heart_rate_bpm: 76,
      spo2_percent: 99,
      systolic_bp: 118,
      d_dimer_ng_ml: 240,
      current_anticoagulant: 'none',
      is_pregnant_or_postpartum_6w: false
    });
    assert.strictEqual(rec.wells_dvt.score, 0);
    assert.strictEqual(rec.wells_dvt.two_tier_classification, 'DVT_UNLIKELY');
    assert.strictEqual(rec.wells_pe.score, 0);
    assert.strictEqual(rec.wells_pe.perc_rule.perc_negative, true);
    assert.strictEqual(rec.caprini_vte.score, 0);
    assert.strictEqual(rec.caprini_vte.risk_tier, 'VERY_LOW');
    assert.strictEqual(rec.vitals_and_coagulation_labs.age_adjusted_d_dimer_cutoff_ng_ml, 500);
    assert.strictEqual(rec.urgency_tier, 'ROUTINE_LOW_RISK');
  });

  // 4. Wells DVT scoring (+points & -2 alternative diagnosis) + Age-Adjusted D-Dimer (Age 68 -> cutoff 680)
  await runTest('4. Computes Wells DVT (>=2 DVT_LIKELY & -2 alternative dx) and ESC 2019 Age-Adjusted D-Dimer', () => {
    const dvtLikely = thbService.evaluateThrombosisAssessment({
      patient_id: 'PAT-THB-DVT',
      age: 68,
      bmi: 28,
      entire_leg_swollen: true,
      calf_circumference_diff_cm: 4.2,
      localized_tenderness_deep_veins: true,
      pitting_edema_symptomatic_leg: true,
      d_dimer_ng_ml: 620, // Below age-adjusted 680!
      current_anticoagulant: 'none'
    });
    assert.strictEqual(dvtLikely.wells_dvt.score, 4);
    assert.strictEqual(dvtLikely.wells_dvt.two_tier_classification, 'DVT_LIKELY');
    assert.strictEqual(dvtLikely.wells_dvt.three_tier_classification, 'HIGH');
    assert.strictEqual(dvtLikely.vitals_and_coagulation_labs.age_adjusted_d_dimer_cutoff_ng_ml, 680);
    assert.strictEqual(dvtLikely.vitals_and_coagulation_labs.d_dimer_interpretation, 'NEGATIVE_BELOW_AGE_CUTOFF');
    assert.ok(dvtLikely.clinical_safety_alerts.some((a) => a.code === 'WELLS_DVT_LIKELY_DUPLEX_REQUIRED'));

    const altDx = thbService.evaluateThrombosisAssessment({
      patient_id: 'PAT-THB-ALT',
      age: 45,
      localized_tenderness_deep_veins: true,
      alternative_diagnosis_as_likely_as_dvt: true,
      current_anticoagulant: 'none'
    });
    assert.strictEqual(altDx.wells_dvt.score, -1);
    assert.strictEqual(altDx.wells_dvt.two_tier_classification, 'DVT_UNLIKELY');
  });

  // 5. Caprini EXTREME (>=9) & Massive PE Emergency 123
  await runTest('5. Detects Caprini VERY_HIGH_EXTREME (>=9) and triggers EMERGENCY_123_IMMEDIATE_ER on Massive PE shock', () => {
    const massivePe = thbService.evaluateThrombosisAssessment({
      patient_id: 'PAT-THB-MASSIVE-PE',
      age: 76, // Caprini +3
      hip_pelvis_leg_fracture_or_arthroplasty_1m: true, // Caprini +5
      previous_dvt_or_pe: true, // Caprini +3, Wells PE +1.5
      clinical_signs_of_dvt: true, // Wells PE +3.0
      pe_most_likely_diagnosis: true, // Wells PE +3.0
      heart_rate_bpm: 124, // Wells PE +1.5
      spo2_percent: 84, // Shock/Hypoxia!
      systolic_bp: 82, // Shock!
      severe_chest_pain_or_sudden_dyspnea: true,
      syncope_or_near_collapse: true,
      current_anticoagulant: 'none'
    });
    assert.ok(massivePe.caprini_vte.score >= 11);
    assert.strictEqual(massivePe.caprini_vte.risk_tier, 'VERY_HIGH_EXTREME');
    assert.strictEqual(massivePe.wells_pe.score, 9.0);
    assert.strictEqual(massivePe.wells_pe.two_tier_classification, 'PE_LIKELY');
    assert.strictEqual(massivePe.urgency_tier, 'EMERGENCY_123_IMMEDIATE_ER');
    assert.strictEqual(massivePe.emergency_123_triggered, true);
    assert.ok(massivePe.clinical_safety_alerts.some((a) => a.code === 'MASSIVE_PE_HEMODYNAMIC_EMERGENCY_123'));
  });

  // 6. Anticoagulation Safety Alerts: INR >=9, HIT, Platelets <50, Pregnancy Warfarin, DOAC eGFR <30
  await runTest('6. Fires coagulation safety alerts for INR>=9, HIT, severe thrombocytopenia, Pregnancy Warfarin & DOAC eGFR<30', () => {
    const inrCrit = thbService.evaluateThrombosisAssessment({
      patient_id: 'PAT-THB-INR',
      age: 65,
      inr: 9.8,
      current_anticoagulant: 'warfarin'
    });
    assert.strictEqual(inrCrit.urgency_tier, 'EMERGENCY_123_IMMEDIATE_ER');
    assert.ok(inrCrit.clinical_safety_alerts.some((a) => a.code === 'CRITICAL_SUPRATHERAPEUTIC_INR_GE_9'));

    const hitCase = thbService.evaluateThrombosisAssessment({
      patient_id: 'PAT-THB-HIT',
      age: 58,
      platelets_k_ul: 92,
      recent_heparin_exposure_14d: true,
      current_anticoagulant: 'unfractionated_heparin'
    });
    assert.ok(hitCase.clinical_safety_alerts.some((a) => a.code === 'SUSPECTED_HIT_HEPARIN_INDUCED_THROMBOCYTOPENIA'));
    assert.strictEqual(hitCase.urgency_tier, 'URGENT_SPECIALIST_REVIEW_HOURS');

    const pregWarf = thbService.evaluateThrombosisAssessment({
      patient_id: 'PAT-THB-PREG',
      age: 31,
      is_pregnant_or_postpartum_6w: true,
      current_anticoagulant: 'warfarin'
    });
    assert.ok(pregWarf.clinical_safety_alerts.some((a) => a.code === 'PREGNANCY_WARFARIN_DOAC_CONTRAINDICATED'));

    const renalDoac = thbService.evaluateThrombosisAssessment({
      patient_id: 'PAT-THB-CKD',
      age: 72,
      egfr: 22,
      current_anticoagulant: 'doac_apixaban_rivaroxaban'
    });
    assert.ok(renalDoac.clinical_safety_alerts.some((a) => a.code === 'SEVERE_RENAL_DOAC_CONTRAINDICATION_ALERT'));
  });

  // 7. Urgent Specialist Review RBAC (403), License (400) & HMAC-SHA256 Sign-off
  await runTest('7. Specialist review enforces RBAC (403), Syndicate license >=5 (400) & HMAC-SHA256 signature', () => {
    const rec = thbService.evaluateThrombosisAssessment({
      patient_id: 'PAT-THB-REV',
      age: 62,
      entire_leg_swollen: true,
      calf_circumference_diff_cm: 3.8,
      localized_tenderness_deep_veins: true,
      current_anticoagulant: 'none'
    });

    assert.throws(
      () => thbService.submitThrombosisSpecialistReview(rec.assessment_id, {
        specialist_role: 'fitness_trainer',
        license_number: 'EMS-99999'
      }),
      (e) => e.statusCode === 403 && e.code === 'UNAUTHORIZED_SPECIALIST_ROLE'
    );

    assert.throws(
      () => thbService.submitThrombosisSpecialistReview(rec.assessment_id, {
        specialist_role: 'hematologist',
        license_number: '123'
      }),
      (e) => e.statusCode === 400 && e.code === 'INVALID_MEDICAL_LICENSE'
    );

    const signed = thbService.submitThrombosisSpecialistReview(rec.assessment_id, {
      reviewer_name: 'د. شريف عبد العزيز — استشاري أمراض الدم والتجلط',
      specialist_role: 'hematologist',
      license_number: 'EMS-HEM-66201',
      approved_clinical_disposition: 'HIGH_PRIORITY_SAME_DAY_WORKUP',
      imaging_order: 'Urgent Venous Duplex Ultrasound right lower limb',
      anticoagulation_plan_ar: 'تقييم بدء Enoxaparin 1mg/kg بعد تأكيد الدوبلكس وفحص الصفائح ووظائف الكلى.'
    });
    assert.strictEqual(signed.review_status, 'APPROVED_BY_SPECIALIST');
    assert.strictEqual(signed.specialist_review.signature_algorithm, 'HMAC-SHA256');
    assert.strictEqual(signed.specialist_review.signature_sha256.length, 64);
  });

  // 8. End-to-End Express REST API Integration
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    await runTest('8. Express REST endpoints (/clinical-variables, /assess, /assessment/:id, /patient/:patientId, /review) pass end-to-end', async () => {
      const schemaRes = await httpRequest(server, 'GET', '/api/chronic/thrombosis-coagulation/clinical-variables');
      assert.strictEqual(schemaRes.status, 200);
      assert.strictEqual(schemaRes.body.schema.questionnaire_pillars.length, 6);

      const postRes = await httpRequest(server, 'POST', '/api/chronic/thrombosis-coagulation/assess', {
        patient_id: 'PAT-THB-HTTP-1',
        age: 64,
        major_surgery_gt_45_min: true,
        entire_leg_swollen: true,
        calf_circumference_diff_cm: 4.0,
        localized_tenderness_deep_veins: true,
        current_anticoagulant: 'none'
      });
      assert.strictEqual(postRes.status, 201);
      const id = postRes.body.assessment.assessment_id;
      assert.ok(id.startsWith('THB-'));

      const getRes = await httpRequest(server, 'GET', `/api/chronic/thrombosis-coagulation/assessment/${id}`);
      assert.strictEqual(getRes.status, 200);
      assert.strictEqual(getRes.body.assessment.wells_dvt.two_tier_classification, 'DVT_LIKELY');

      const listRes = await httpRequest(server, 'GET', '/api/chronic/thrombosis-coagulation/patient/PAT-THB-HTTP-1');
      assert.strictEqual(listRes.status, 200);
      assert.strictEqual(listRes.body.count, 1);

      const revRes = await httpRequest(server, 'POST', '/api/chronic/thrombosis-coagulation/review', {
        assessment_id: id,
        reviewer_name: 'د. هاني النجار — استشاري جراحة الأوعية الدموية',
        specialist_role: 'vascular_surgeon',
        license_number: 'EMS-VASC-55190',
        imaging_order: 'Same-day Venous Duplex',
        anticoagulation_plan_ar: 'متابعة عاجلة بقسم الأوعية الدموية.'
      });
      assert.strictEqual(revRes.status, 200);
      assert.strictEqual(revRes.body.assessment.review_status, 'APPROVED_BY_SPECIALIST');
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  process.exit(failed > 0 ? 1 : 0);
})();
