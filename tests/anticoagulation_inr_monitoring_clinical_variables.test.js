/**
 * Automated Verification Test Suite:
 * Longitudinal Anticoagulation & INR / D-Dimer Monitoring — Phase 1
 * File: tests/anticoagulation_inr_monitoring_clinical_variables.test.js
 */

const assert = require('assert');
const http = require('http');

const app = require('../backend/server');
const thbService = require('../backend/thrombosis-coagulation-service');
const inrService = require('../backend/anticoagulation-inr-monitoring-service');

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
  console.log('\n=== Anticoagulation & INR / D-Dimer Monitoring (Phase 1) Verification ===\n');
  thbService.resetThrombosisStoreForTesting();
  inrService.resetInrMonitoringStoreForTesting();

  // 1. Co-designed schema exposes 12 biomarkers, 6 pillars, 6 indication targets & consent v1.0
  await runTest('1. Schema exposes 12 biomarkers, 6 pillars, indication INR targets & HealthVibe-INR-DDimer-Monitoring-Consent-v1.0', () => {
    const schema = inrService.getInrMonitoringClinicalVariables();
    assert.strictEqual(schema.module, 'anticoagulation_inr_and_d_dimer_monitoring');
    assert.strictEqual(schema.specialty_consent_version, 'HealthVibe-INR-DDimer-Monitoring-Consent-v1.0');
    assert.strictEqual(schema.biomarkers.length, 12);
    assert.strictEqual(schema.questionnaire_pillars.length, 6);
    assert.strictEqual(schema.indication_targets.mechanical_mitral_valve.min, 2.5);
    assert.strictEqual(schema.indication_targets.mechanical_mitral_valve.max, 3.5);
  });

  // 2. Rejects missing both INR & D-Dimer, invalid target range, or out-of-bounds INR
  await runTest('2. Validates required lab presence, target INR ordering & physiological bounds', () => {
    assert.throws(
      () => inrService.recordInrDDimerReading({ age: 55 }),
      (e) => e.statusCode === 400 && e.code === 'MISSING_LAB_VALUE'
    );
    assert.throws(
      () => inrService.recordInrDDimerReading({ age: 55, inr: 2.5, target_inr_min: 3.5, target_inr_max: 2.0 }),
      (e) => e.statusCode === 400 && e.code === 'INVALID_INR_TARGET_RANGE'
    );
    assert.throws(
      () => inrService.recordInrDDimerReading({ age: 55, inr: 25.0 }),
      (e) => e.statusCode === 400 && e.code === 'ERR_OUT_OF_PHYSIOLOGICAL_BOUNDS'
    );
  });

  // 3. Indication-specific INR target (Mechanical Mitral Valve 2.5-3.5 vs AFib 2.0-3.0)
  await runTest('3. Applies indication-specific safe range (INR 2.2 is IN_RANGE for AFib but BELOW_TARGET for Mechanical Mitral Valve)', () => {
    const afib = inrService.recordInrDDimerReading({
      patient_id: 'PAT-INR-AFIB',
      age: 64,
      indication: 'afib_stroke_prevention',
      anticoagulant_drug: 'warfarin_marevan',
      inr: 2.2,
      warfarin_weekly_dose_mg: 35
    });
    assert.strictEqual(afib.labs.inr_zone_status, 'IN_THERAPEUTIC_RANGE');
    assert.strictEqual(afib.labs.inr_in_safe_range, true);
    assert.strictEqual(afib.out_of_range_alert_triggered, false);

    const mitral = inrService.recordInrDDimerReading({
      patient_id: 'PAT-INR-MITRAL',
      age: 56,
      indication: 'mechanical_mitral_valve',
      anticoagulant_drug: 'warfarin_marevan',
      inr: 2.2,
      warfarin_weekly_dose_mg: 42
    });
    assert.strictEqual(mitral.labs.inr_zone_status, 'SUBTHERAPEUTIC_BELOW_TARGET');
    assert.strictEqual(mitral.labs.inr_in_safe_range, false);
    assert.strictEqual(mitral.out_of_range_alert_triggered, true);
    assert.ok(mitral.instant_alerts.some((a) => a.code === 'INR_BELOW_SAFE_RANGE_NOTIFY_DOCTOR'));
  });

  // 4. Longitudinal TTR %, INR Volatility Jump >= 1.5 & D-Dimer Trend
  await runTest('4. Computes Longitudinal TTR %, INR volatility spike (>=1.5 jump) & D-Dimer rising trend', () => {
    const pid = 'PAT-INR-TREND';
    inrService.recordInrDDimerReading({ patient_id: pid, age: 62, indication: 'afib_stroke_prevention', inr: 2.4, d_dimer_ng_ml: 420 });
    inrService.recordInrDDimerReading({ patient_id: pid, age: 62, indication: 'afib_stroke_prevention', inr: 2.6, d_dimer_ng_ml: 460 });
    const spike = inrService.recordInrDDimerReading({ patient_id: pid, age: 62, indication: 'afib_stroke_prevention', inr: 4.9, d_dimer_ng_ml: 780 });

    assert.strictEqual(spike.labs.inr_zone_status, 'SUPRATHERAPEUTIC_HIGH_BLEED_RISK');
    assert.strictEqual(spike.labs.inr_delta_from_previous, 2.3);
    assert.ok(spike.instant_alerts.some((a) => a.code === 'RAPID_INR_VOLATILITY_SPIKE'));
    assert.ok(spike.instant_alerts.some((a) => a.code === 'INR_HIGH_SUPRATHERAPEUTIC_HOLD_CALL_DOCTOR'));
    assert.ok(spike.instant_alerts.some((a) => a.code === 'ELEVATED_SURVEILLANCE_D_DIMER_ALERT'));

    const dash = inrService.getPatientAnticoagulationDashboard(pid);
    assert.strictEqual(dash.total_logs, 3);
    assert.strictEqual(dash.in_range_count, 2);
    assert.strictEqual(dash.ttr_percent, 66.7);
    assert.strictEqual(dash.ttr_quality_tier, 'ACCEPTABLE_CONTROL_60_69');
    assert.strictEqual(dash.d_dimer_trend, 'RISING_CONCERNING');
  });

  // 5. Emergency 123 (INR >= 9.0 / Major Bleed / Intracranial Red Flags) + Drug/Diet/Pregnancy/Bridging/Breakthrough Alerts
  await runTest('5. Triggers Emergency 123, MENA Vitamin K diet, Antibiotics/NSAIDs, Pregnancy Category X, Bridging & Breakthrough VTE alerts', () => {
    const panic = inrService.recordInrDDimerReading({
      patient_id: 'PAT-INR-PANIC',
      age: 68,
      indication: 'dvt_pe_treatment_or_prevention',
      anticoagulant_drug: 'warfarin_marevan',
      inr: 9.6,
      active_major_bleeding: true,
      started_antibiotics_or_interacting_meds: true,
      nsaid_or_aspirin_self_medication: true,
      sudden_vitamin_k_diet_change: true,
      hemoglobin_g_dl: 8.1
    });
    assert.strictEqual(panic.emergency_123_triggered, true);
    const codes = panic.instant_alerts.map((a) => a.code);
    assert.ok(codes.includes('EMERGENCY_123_MAJOR_OR_INTRACRANIAL_BLEED'));
    assert.ok(codes.includes('CRITICAL_PANIC_INR_GE_9_EMERGENCY_123'));
    assert.ok(codes.includes('WARFARIN_ANTIBIOTIC_DRUG_INTERACTION_ALERT'));
    assert.ok(codes.includes('NSAID_BLEEDING_INTERACTION_WARNING'));
    assert.ok(codes.includes('VITAMIN_K_DIET_FLUCTUATION_ALERT'));
    assert.ok(codes.includes('ANEMIA_OCCULT_BLEEDING_ALERT'));

    const special = inrService.recordInrDDimerReading({
      patient_id: 'PAT-INR-SPEC',
      age: 33,
      indication: 'dvt_pe_treatment_or_prevention',
      anticoagulant_drug: 'warfarin_marevan',
      inr: 1.3,
      d_dimer_ng_ml: 950,
      new_unilateral_leg_swelling_pain: true,
      is_pregnant_or_breastfeeding: true,
      upcoming_surgery_or_dental_extraction_14d: true,
      days_since_last_test: 50
    });
    const sCodes = special.instant_alerts.map((a) => a.code);
    assert.ok(sCodes.includes('INR_CRITICAL_SUBTHERAPEUTIC_CLOT_RISK'));
    assert.ok(sCodes.includes('BREAKTHROUGH_VTE_ELEVATED_D_DIMER_URGENT'));
    assert.ok(sCodes.includes('PREGNANCY_WARFARIN_CATEGORY_X_URGENT_SWITCH'));
    assert.ok(sCodes.includes('PERIPROCEDURAL_BRIDGING_COORDINATION_REQUIRED'));
    assert.ok(sCodes.includes('OVERDUE_INR_MONITORING_REMINDER'));
  });

  // 6. Auto-linkage with Thrombosis / Coagulation Module
  await runTest('6. Links INR monitoring log to prior Thrombosis assessment ID', () => {
    const thb = thbService.evaluateThrombosisAssessment({
      patient_id: 'PAT-INR-LINKED',
      age: 61,
      entire_leg_swollen: true,
      calf_circumference_diff_cm: 3.8,
      current_anticoagulant: 'warfarin'
    });
    const log = inrService.recordInrDDimerReading({
      patient_id: 'PAT-INR-LINKED',
      thrombosis_assessment_id: thb.assessment_id,
      age: 61,
      indication: 'dvt_pe_treatment_or_prevention',
      anticoagulant_drug: 'warfarin_marevan',
      inr: 2.5
    });
    assert.strictEqual(log.linked_thrombosis_assessment_id, thb.assessment_id);
  });

  // 7. Physician Dose Adjustment RBAC (403), Syndicate License (400) & HMAC-SHA256 Sign-off
  await runTest('7. Physician dose-adjustment review enforces RBAC (403), license >=5 (400) & HMAC-SHA256 signature', () => {
    const log = inrService.recordInrDDimerReading({
      patient_id: 'PAT-INR-REV',
      age: 60,
      indication: 'afib_stroke_prevention',
      anticoagulant_drug: 'warfarin_marevan',
      inr: 4.8,
      warfarin_weekly_dose_mg: 35
    });

    assert.throws(
      () => inrService.submitInrPhysicianAdjustment(log.log_id, { specialist_role: 'coach', license_number: 'EMS-99999' }),
      (e) => e.statusCode === 403 && e.code === 'UNAUTHORIZED_SPECIALIST_ROLE'
    );
    assert.throws(
      () => inrService.submitInrPhysicianAdjustment(log.log_id, { specialist_role: 'cardiologist', license_number: '123' }),
      (e) => e.statusCode === 400 && e.code === 'INVALID_MEDICAL_LICENSE'
    );

    const signed = inrService.submitInrPhysicianAdjustment(log.log_id, {
      reviewer_name: 'د. حاتم السعيد — استشاري أمراض القلب وعيادة السيولة',
      specialist_role: 'cardiologist',
      license_number: 'EMS-CARD-88310',
      hold_doses_count: 1,
      approved_weekly_warfarin_dose_mg: 30,
      dose_schedule_instructions_ar: 'إيقاف جرعة اليوم فقط ثم خفض الجرعة الأسبوعية 15% وإعادة INR بعد 5 أيام.',
      next_inr_test_in_days: 5
    });
    assert.strictEqual(signed.review_status, 'APPROVED_BY_PHYSICIAN');
    assert.strictEqual(signed.physician_adjustment.signature_algorithm, 'HMAC-SHA256');
    assert.strictEqual(signed.physician_adjustment.signature_sha256.length, 64);
  });

  // 8. End-to-End Express REST API Integration
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    await runTest('8. Express REST endpoints (/clinical-variables, /log, /log/:id, /patient/:id/dashboard, /review) pass end-to-end', async () => {
      const schemaRes = await httpRequest(server, 'GET', '/api/chronic/inr-monitoring/clinical-variables');
      assert.strictEqual(schemaRes.status, 200);
      assert.strictEqual(schemaRes.body.schema.questionnaire_pillars.length, 6);

      const postRes = await httpRequest(server, 'POST', '/api/chronic/inr-monitoring/log', {
        patient_id: 'PAT-INR-HTTP-1',
        age: 63,
        indication: 'afib_stroke_prevention',
        anticoagulant_drug: 'warfarin_marevan',
        inr: 4.9,
        warfarin_weekly_dose_mg: 35
      });
      assert.strictEqual(postRes.status, 201);
      const id = postRes.body.log.log_id;
      assert.ok(id.startsWith('INR-'));

      const getRes = await httpRequest(server, 'GET', `/api/chronic/inr-monitoring/log/${id}`);
      assert.strictEqual(getRes.status, 200);
      assert.strictEqual(getRes.body.log.out_of_range_alert_triggered, true);

      const dashRes = await httpRequest(server, 'GET', '/api/chronic/inr-monitoring/patient/PAT-INR-HTTP-1/dashboard');
      assert.strictEqual(dashRes.status, 200);
      assert.strictEqual(dashRes.body.dashboard.total_logs, 1);

      const revRes = await httpRequest(server, 'POST', '/api/chronic/inr-monitoring/review', {
        log_id: id,
        reviewer_name: 'د. حاتم السعيد — استشاري أمراض القلب',
        specialist_role: 'cardiologist',
        license_number: 'EMS-CARD-88310',
        hold_doses_count: 1,
        approved_weekly_warfarin_dose_mg: 30,
        next_inr_test_in_days: 5
      });
      assert.strictEqual(revRes.status, 200);
      assert.strictEqual(revRes.body.log.review_status, 'APPROVED_BY_PHYSICIAN');
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  process.exit(failed > 0 ? 1 : 0);
})();
