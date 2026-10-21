/**
 * Health Vibe AI - Diabetes Daily Monitoring & Glucose Curve Clinical Specification Tests
 * File: tests/diabetes_daily_glucose_tracking_clinical_spec.test.js
 *
 * Verifies the clinical co-design formulated with Consultant Endocrinologists & Internists:
 * 1. Clinical Variables Specification for Self-Monitoring of Blood Glucose (SMBG / AGP).
 * 2. Specialist Daily Monitoring Questions across 4 clinical pillars:
 *    - Medication Adherence & Insulin Adjustments
 *    - Hypoglycemia & Unawareness Screening (Clarke Scale / Rule of 15-15)
 *    - Dietary Carbohydrate Load & Physical Activity
 *    - Intercurrent Illness & Corticosteroid Impact
 * 3. Daily Reading Recording, Defensive Validation & Clinical Stratification (Hypo/In-Range/Hyper).
 * 4. Glycemic Control Curve Computation (TIR 70-180 mg/dL, TBR < 70, TAR > 180, %CV Variability, GMI/eA1c).
 * 5. Detection of Dawn Phenomenon and Somogyi Rebound Hyperglycemia.
 * 6. Certified Report Curve Integration with Cryptographic HMAC-SHA256 Signature.
 */

const assert = require('assert');
const {
  diabetesService,
  DAILY_GLUCOSE_TIMINGS,
  GLUCOSE_DEVICE_TYPES,
  GLUCOSE_TARGET_RANGES,
  DAILY_LOG_BOUNDS,
  DAILY_MONITORING_PILLARS,
  SPECIALIST_ROLES
} = require('../backend/diabetes-service');

let passedTests = 0;
let totalTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`  ✓ Test ${totalTests}: ${name}`);
  } catch (err) {
    console.error(`  ✗ Test ${totalTests} FAILED: ${name}`);
    console.error(`     Error: ${err.message}`);
    throw err;
  }
}

async function runAsyncTest(name, fn) {
  totalTests++;
  try {
    await fn();
    passedTests++;
    console.log(`  ✓ Test ${totalTests}: ${name}`);
  } catch (err) {
    console.error(`  ✗ Test ${totalTests} FAILED: ${name}`);
    console.error(`     Error: ${err.message}`);
    throw err;
  }
}

console.log('\n==================================================================');
console.log('🩸 DIABETES DAILY GLUCOSE TRACKING & CONTROL CURVE CLINICAL TESTS');
console.log('   Specialist Co-Design, SMBG / AGP Variables & Inquiry Pillars');
console.log('==================================================================\n');

(async () => {
  // ---------------------------------------------------------------------------
  // SECTION 1: Clinical Variables & Reference Definitions
  // ---------------------------------------------------------------------------
  runTest('Clinical Definitions exports SMBG timing contexts and target thresholds', () => {
    const defs = diabetesService.getClinicalVariablesDefinition();
    assert.ok(defs.daily_glucose_log_variables);
    
    const timingsItem = defs.daily_glucose_log_variables.find(v => v.id === 'timing_contexts');
    assert.ok(timingsItem);
    assert.ok(timingsItem.options.includes(DAILY_GLUCOSE_TIMINGS.FASTING_MORNING));
    assert.ok(timingsItem.options.includes(DAILY_GLUCOSE_TIMINGS.POST_BREAKFAST));
    assert.ok(timingsItem.options.includes(DAILY_GLUCOSE_TIMINGS.BEDTIME));
    assert.ok(timingsItem.options.includes(DAILY_GLUCOSE_TIMINGS.OVERNIGHT_3AM));

    const glucoseItem = defs.daily_glucose_log_variables.find(v => v.id === 'glucose_value');
    assert.ok(glucoseItem);
    assert.strictEqual(glucoseItem.unit, 'mg/dL');
    assert.ok(glucoseItem.normal_target_range.includes('70 - 180'));
  });

  runTest('Specialist Inquiries declare all 4 clinical pillars with rationales', () => {
    const defs = diabetesService.getClinicalVariablesDefinition();
    const pillars = defs.daily_monitoring_pillars;
    assert.strictEqual(pillars.length, 4);

    // Pillar 1: Medication Adherence
    const p1 = pillars.find(p => p.pillar_id === 'medication_adherence');
    assert.ok(p1);
    assert.ok(p1.questions.some(q => q.id === 'med_taken_on_time'));
    assert.ok(p1.questions.some(q => q.id === 'insulin_correction_units'));

    // Pillar 2: Hypoglycemia Screening (Clarke scale & 15-15 rule)
    const p2 = pillars.find(p => p.pillar_id === 'hypoglycemia_screening');
    assert.ok(p2);
    assert.ok(p2.questions.some(q => q.id === 'hypo_unawareness_indicator'));
    assert.ok(p2.questions.some(q => q.id === 'rule_15_treatment'));

    // Pillar 3: Nutrition & Carbohydrate Load
    const p3 = pillars.find(p => p.pillar_id === 'nutrition_and_carbs');
    assert.ok(p3);
    assert.ok(p3.questions.some(q => q.id === 'meal_carb_content'));
    assert.ok(p3.questions.some(q => q.id === 'physical_activity_level'));

    // Pillar 4: Intercurrent Factors (Infection & Steroids)
    const p4 = pillars.find(p => p.pillar_id === 'intercurrent_factors');
    assert.ok(p4);
    assert.ok(p4.questions.some(q => q.id === 'acute_illness_or_infection'));
    assert.ok(p4.questions.some(q => q.id === 'corticosteroid_use'));
  });

  runTest('Glycemic Control Curve Indicators declare TIR, TBR, TAR, %CV, and GMI targets', () => {
    const defs = diabetesService.getClinicalVariablesDefinition();
    const indicators = defs.glycemic_control_curve_indicators;
    assert.ok(indicators.length >= 5);

    const tir = indicators.find(i => i.indicator.includes('TIR'));
    assert.ok(tir.ada_clinical_target.includes('70%'));

    const tbr = indicators.find(i => i.indicator.includes('TBR'));
    assert.ok(tbr.ada_clinical_target.includes('4%'));

    const cv = indicators.find(i => i.indicator.includes('%CV'));
    assert.ok(cv.ada_clinical_target.includes('36%'));

    const gmi = indicators.find(i => i.indicator.includes('GMI'));
    assert.ok(gmi.formula.includes('28.7'));
  });

  // ---------------------------------------------------------------------------
  // SECTION 2: Input Validation & Defensive Physiological Bounds
  // ---------------------------------------------------------------------------
  await runAsyncTest('Rejects daily reading without patient ID or invalid payload', async () => {
    await assert.rejects(async () => {
      await diabetesService.recordDailyGlucoseReading(null);
    }, /بيانات قراءة السكر اليومية غير مكتملة/);

    await assert.rejects(async () => {
      await diabetesService.recordDailyGlucoseReading({ glucose_value: 120 });
    }, /معرف المريض مطلوب/);
  });

  await runAsyncTest('Rejects impossible physiological glucose values (< 20 or > 600 mg/dL)', async () => {
    await assert.rejects(async () => {
      await diabetesService.recordDailyGlucoseReading({
        patient_id: 'PAT-BOUNDS-1',
        glucose_value: 12 // Unphysiological
      });
    }, /قيمة الجلوكوز يجب أن تكون قيمة فسيولوجية واقعية/);

    await assert.rejects(async () => {
      await diabetesService.recordDailyGlucoseReading({
        patient_id: 'PAT-BOUNDS-1',
        glucose_value: 850 // Beyond meter range
      });
    }, /قيمة الجلوكوز يجب أن تكون قيمة فسيولوجية واقعية/);
  });

  // ---------------------------------------------------------------------------
  // SECTION 3: Immediate Clinical Stratification of Daily Readings
  // ---------------------------------------------------------------------------
  await runAsyncTest('Stratifies Severe Hypoglycemia (< 54 mg/dL) with Emergency Alert', async () => {
    const reading = await diabetesService.recordDailyGlucoseReading({
      patient_id: 'PAT-TRACK-001',
      glucose_value: 46,
      timing_context: DAILY_GLUCOSE_TIMINGS.OVERNIGHT_3AM,
      device_type: GLUCOSE_DEVICE_TYPES.BGM_FINGERSTICK,
      symptoms: ['cold_sweating', 'shakiness_tremor', 'dizziness_lightheaded']
    });

    assert.ok(reading.log_id.startsWith('HV-GLOG-'));
    assert.strictEqual(reading.zone, 'CRITICAL_LOW');
    assert.strictEqual(reading.alert_level, 'emergency');
    assert.ok(reading.action_guidance_ar.includes('هبوط سكر حاد'));
  });

  await runAsyncTest('Stratifies Mild Hypoglycemia (54 - 69 mg/dL) with Rule 15-15 Guidance', async () => {
    const reading = await diabetesService.recordDailyGlucoseReading({
      patient_id: 'PAT-TRACK-001',
      glucose_value: 64,
      timing_context: DAILY_GLUCOSE_TIMINGS.PRE_DINNER
    });

    assert.strictEqual(reading.zone, 'LOW');
    assert.strictEqual(reading.alert_level, 'warning');
    assert.ok(reading.action_guidance_ar.includes('قاعدة (15-15)'));
  });

  await runAsyncTest('Stratifies Target In-Range Reading (70 - 180 mg/dL)', async () => {
    const reading = await diabetesService.recordDailyGlucoseReading({
      patient_id: 'PAT-TRACK-001',
      glucose_value: 115,
      timing_context: DAILY_GLUCOSE_TIMINGS.FASTING_MORNING
    });

    assert.strictEqual(reading.zone, 'TARGET');
    assert.strictEqual(reading.alert_level, 'normal');
    assert.ok(reading.action_guidance_ar.includes('داخل النطاق المستهدف'));
  });

  await runAsyncTest('Stratifies High Hyperglycemia (> 180 mg/dL)', async () => {
    const reading = await diabetesService.recordDailyGlucoseReading({
      patient_id: 'PAT-TRACK-001',
      glucose_value: 215,
      timing_context: DAILY_GLUCOSE_TIMINGS.POST_LUNCH,
      meal_context: 'after_heavy_carb_meal'
    });

    assert.strictEqual(reading.zone, 'HIGH');
    assert.strictEqual(reading.alert_level, 'warning');
    assert.ok(reading.action_guidance_ar.includes('فوق النطاق المستهدف'));
  });

  await runAsyncTest('Stratifies Severe Hyperglycemia (> 250 mg/dL) with DKA Ketone Warning', async () => {
    const reading = await diabetesService.recordDailyGlucoseReading({
      patient_id: 'PAT-TRACK-001',
      glucose_value: 285,
      timing_context: DAILY_GLUCOSE_TIMINGS.RANDOM_SYMPTOMATIC,
      symptoms: ['extreme_thirst', 'frequent_urination', 'nausea']
    });

    assert.strictEqual(reading.zone, 'CRITICAL_HIGH');
    assert.strictEqual(reading.alert_level, 'danger');
    assert.ok(reading.action_guidance_ar.includes('خطر الحماض الكيتوني'));
  });

  // ---------------------------------------------------------------------------
  // SECTION 4: History Retrieval & Filtering
  // ---------------------------------------------------------------------------
  runTest('Retrieves patient daily logs sorted chronologically with limit', () => {
    const logs = diabetesService.getPatientDailyGlucoseLogs('PAT-TRACK-001');
    assert.strictEqual(logs.length, 5);

    const limited = diabetesService.getPatientDailyGlucoseLogs('PAT-TRACK-001', { limit: 2 });
    assert.strictEqual(limited.length, 2);

    const morningLogs = diabetesService.getPatientDailyGlucoseLogs('PAT-TRACK-001', {
      timingContext: DAILY_GLUCOSE_TIMINGS.FASTING_MORNING
    });
    assert.strictEqual(morningLogs.length, 1);
    assert.strictEqual(morningLogs[0].glucose_value, 115);
  });

  // ---------------------------------------------------------------------------
  // SECTION 5: Glycemic Control Curve & AGP Metrics Computation
  // ---------------------------------------------------------------------------
  runTest('Calculates comprehensive Glycemic Control Curve (Mean, %CV, TIR, GMI)', () => {
    // Controlled cohort: 95, 110, 125, 140, 130, 105, 98 (all 70-180 mg/dL, low variability)
    const controlledLogs = [
      { log_id: '1', timestamp: '2026-10-21T08:00:00Z', glucose_value: 95, timing_context: 'fasting_morning' },
      { log_id: '2', timestamp: '2026-10-21T10:00:00Z', glucose_value: 140, timing_context: 'post_breakfast' },
      { log_id: '3', timestamp: '2026-10-21T13:00:00Z', glucose_value: 110, timing_context: 'pre_lunch' },
      { log_id: '4', timestamp: '2026-10-21T15:00:00Z', glucose_value: 125, timing_context: 'post_lunch' },
      { log_id: '5', timestamp: '2026-10-21T20:00:00Z', glucose_value: 130, timing_context: 'post_dinner' },
      { log_id: '6', timestamp: '2026-10-21T22:30:00Z', glucose_value: 105, timing_context: 'bedtime' },
      { log_id: '7', timestamp: '2026-10-22T08:00:00Z', glucose_value: 98, timing_context: 'fasting_morning' }
    ];

    const curve = diabetesService.calculateGlycemicControlCurve(controlledLogs);
    assert.strictEqual(curve.total_readings, 7);
    assert.strictEqual(curve.has_sufficient_data, true);
    assert.ok(curve.metrics.mean_glucose > 100 && curve.metrics.mean_glucose < 125);
    assert.ok(curve.metrics.coefficient_of_variation <= 36.0, 'Controlled cohort must have %CV <= 36%');
    assert.strictEqual(curve.metrics.is_variability_stable, true);
    assert.strictEqual(curve.metrics.time_in_range.tir_percentage, 100.0);
    assert.strictEqual(curve.metrics.time_below_range.tbr_percentage, 0.0);
    assert.strictEqual(curve.control_tier, 'OPTIMAL_CONTROL');
    assert.ok(curve.metrics.gmi_estimated_a1c >= 5.0 && curve.metrics.gmi_estimated_a1c <= 6.5);
    assert.strictEqual(curve.curve_points.length, 7);
  });

  runTest('Detects High Glycemic Variability and High TBR in unstable patient', () => {
    const unstableLogs = [
      { log_id: 'u1', timestamp: '2026-10-21T08:00:00Z', glucose_value: 45, timing_context: 'fasting_morning' },
      { log_id: 'u2', timestamp: '2026-10-21T10:00:00Z', glucose_value: 290, timing_context: 'post_breakfast' },
      { log_id: 'u3', timestamp: '2026-10-21T13:00:00Z', glucose_value: 58, timing_context: 'pre_lunch' },
      { log_id: 'u4', timestamp: '2026-10-21T15:00:00Z', glucose_value: 275, timing_context: 'post_lunch' }
    ];

    const curve = diabetesService.calculateGlycemicControlCurve(unstableLogs);
    assert.ok(curve.metrics.coefficient_of_variation > 36.0);
    assert.strictEqual(curve.metrics.is_variability_stable, false);
    assert.ok(curve.metrics.time_below_range.tbr_percentage >= 50.0);
    assert.strictEqual(curve.clinical_flags.recurrent_hypoglycemia_risk, true);
    assert.strictEqual(curve.clinical_flags.high_glycemic_variability_alert, true);
    assert.strictEqual(curve.control_tier, 'HIGH_RISK_VARIABILITY');
  });

  runTest('Detects Dawn Phenomenon (normal bedtime with morning fasting hyperglycemia)', () => {
    const dawnLogs = [
      { log_id: 'd1', timestamp: '2026-10-20T22:30:00Z', glucose_value: 110, timing_context: 'bedtime' },
      { log_id: 'd2', timestamp: '2026-10-21T03:00:00Z', glucose_value: 95, timing_context: 'overnight_3am' },
      { log_id: 'd3', timestamp: '2026-10-21T07:30:00Z', glucose_value: 165, timing_context: 'fasting_morning' }
    ];

    const curve = diabetesService.calculateGlycemicControlCurve(dawnLogs);
    assert.strictEqual(curve.clinical_flags.dawn_phenomenon_suspected, true);
    assert.strictEqual(curve.clinical_flags.somogyi_effect_suspected, false);
  });

  runTest('Detects Somogyi Effect (overnight 3 AM hypoglycemia with morning rebound hyperglycemia)', () => {
    const somogyiLogs = [
      { log_id: 's1', timestamp: '2026-10-20T22:30:00Z', glucose_value: 120, timing_context: 'bedtime' },
      { log_id: 's2', timestamp: '2026-10-21T03:00:00Z', glucose_value: 52, timing_context: 'overnight_3am' }, // Nocturnal hypoglycemia
      { log_id: 's3', timestamp: '2026-10-21T07:30:00Z', glucose_value: 195, timing_context: 'fasting_morning' } // Rebound surge
    ];

    const curve = diabetesService.calculateGlycemicControlCurve(somogyiLogs);
    assert.strictEqual(curve.clinical_flags.somogyi_effect_suspected, true);
  });

  // ---------------------------------------------------------------------------
  // SECTION 6: Certified Report Integration with Daily Curve
  // ---------------------------------------------------------------------------
  await runAsyncTest('Embeds Daily Glucose Curve and SMBG Summary into Certified Report', async () => {
    const patientId = 'PAT-CURVE-CERT-101';

    // 1. Record daily readings for patient
    await diabetesService.recordDailyGlucoseReading({
      patient_id: patientId,
      glucose_value: 110,
      timing_context: DAILY_GLUCOSE_TIMINGS.FASTING_MORNING
    });
    await diabetesService.recordDailyGlucoseReading({
      patient_id: patientId,
      glucose_value: 145,
      timing_context: DAILY_GLUCOSE_TIMINGS.POST_BREAKFAST
    });
    await diabetesService.recordDailyGlucoseReading({
      patient_id: patientId,
      glucose_value: 120,
      timing_context: DAILY_GLUCOSE_TIMINGS.PRE_DINNER
    });

    // 2. Record assessment for same patient
    const assessment = await diabetesService.recordDiabetesAssessment({
      patient_id: patientId,
      glycemic_markers: { fbg: 110, ppg: 145, hba1c: 6.4 }
    });

    // 3. Specialist sign-off
    await diabetesService.submitSpecialistReview(assessment.assessment_id, {
      reviewer_id: 'DOC-ENDO-CURVE',
      reviewer_name: 'د. يحيى غانم (استشاري الغدد الصماء والسكري)',
      specialist_role: SPECIALIST_ROLES.ENDOCRINOLOGIST,
      license_number: 'EG-EMS-99221',
      clinical_notes: 'تم فحص قراءات السكر المنزلي، استجابة ممتازة مع استقرار منحنى الانضباط السكري.'
    });

    // 4. Generate certified report
    const report = diabetesService.generateCertifiedReport(assessment.assessment_id);

    assert.ok(report.daily_glucose_log_summary);
    assert.strictEqual(report.daily_glucose_log_summary.has_tracking_history, true);
    assert.strictEqual(report.daily_glucose_log_summary.total_readings, 3);
    assert.ok(report.glycemic_control_curve);
    assert.strictEqual(report.glycemic_control_curve.metrics.time_in_range.tir_percentage, 100.0);
    assert.ok(report.security.digital_signature.length === 64);

    // 5. Signature verification
    const verification = diabetesService.verifyReportSignature(report);
    assert.strictEqual(verification.valid, true);
  });

  console.log('\n==================================================================');
  console.log(`🎉 ALL ${totalTests} DIABETES DAILY MONITORING TESTS PASSED (100% SUCCESS)`);
  console.log('==================================================================\n');
})().catch(err => {
  console.error('\n❌ Test Suite Aborted with Unexpected Error:');
  console.error(err);
  process.exit(1);
});
