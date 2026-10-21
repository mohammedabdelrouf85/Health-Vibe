/**
 * Health Vibe AI - Hypertension Clinical Variables & Form Assessment Test Suite
 * File: tests/hypertension_clinical_variables_and_form_assessment.test.js
 * 
 * Verifies:
 * 1. Co-designed Clinical Variables & Guidelines (AHA/ACC 2024, ESH 2023, Egyptian Hypertension Society).
 * 2. Physiological Validation & Biological Bound Invariants (Sys 60-260, Dia 40-160, Pulse 30-220, Sys > Dia).
 * 3. Clinical Staging Accuracy (Normal, Elevated, Stage 1, Stage 2, Crisis, Hypotension).
 * 4. Hypertensive Crisis Sub-stratification (Hypertensive Urgency vs Hypertensive Emergency).
 * 5. Headache Evaluation Protocol (Severity 0-10, Occipital Morning Surge, Thunderclap Red-Flag).
 * 6. Target-Organ Damage Symptoms & Pre-eclampsia Obstetric Safeguards.
 * 7. Measurement Quality Scoring & Instructive Warnings.
 * 8. Actionable Arabic Guidance & In-Memory Store Provenance.
 * 9. REST API Integration (/api/chronic/hypertension/clinical-variables and /assess).
 */

const assert = require('assert');
const http = require('http');
const chronicHypertensionService = require('../backend/chronic-hypertension-service');
const app = require('../backend/server');

console.log('==================================================================');
console.log('🫀 HEALTH VIBE AI: HYPERTENSION CLINICAL VARIABLES & ASSESSMENT');
console.log('   Specialist Co-Design, Headache Protocol & AHA/ACC/ESH Staging');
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

function makeRequest(port, options, body = null) {
  return new Promise((resolve, reject) => {
    const opts = {
      hostname: '127.0.0.1',
      port,
      ...options
    };
    const req = http.request(opts, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, headers: res.headers, body: parsed });
        } catch (_) {
          resolve({ status: res.statusCode, headers: res.headers, raw: data });
        }
      });
    });
    req.on('error', reject);
    if (body) {
      req.setHeader('Content-Type', 'application/json');
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

(async () => {
  chronicHypertensionService.resetHypertensionStoreForTesting();

  // ---------------------------------------------------------------------------
  // SECTION 1: Co-Designed Clinical Variables & Metadata
  // ---------------------------------------------------------------------------
  runTest('Returns comprehensive clinical variables co-designed with Cardiologists & Internists', () => {
    const schema = chronicHypertensionService.getHypertensionClinicalVariablesDefinition();
    assert.ok(schema, 'Clinical definition must exist');
    assert.strictEqual(schema.specialty, 'Hypertension & Cardiovascular Health');
    assert.ok(schema.specialty_ar.includes('ارتفاع ضغط الدم وصحة القلب'));
    assert.ok(schema.clinical_guidelines_reference.includes('AHA/ACC 2024'));
    assert.ok(schema.clinical_guidelines_reference.includes('ESH 2023'));
    assert.ok(schema.co_design_specialists.includes('استشاريو القلب والأوعية الدموية'));

    // Biomarkers
    assert.strictEqual(schema.biomarkers.length, 5);
    const sbp = schema.biomarkers.find(b => b.id === 'systolic');
    const dbp = schema.biomarkers.find(b => b.id === 'diastolic');
    const map = schema.biomarkers.find(b => b.id === 'map');
    const pp = schema.biomarkers.find(b => b.id === 'pulse_pressure');
    assert.ok(sbp && dbp && map && pp);
    assert.strictEqual(sbp.unit, 'mmHg');
    assert.strictEqual(sbp.physiological_bounds.min, 60);
    assert.strictEqual(sbp.physiological_bounds.max, 260);

    // Headache Protocol
    assert.ok(schema.headache_evaluation_protocol);
    assert.ok(schema.headache_evaluation_protocol.questions.length >= 6);
    assert.ok(schema.headache_evaluation_protocol.questions.some(q => q.id === 'has_headache'));
    assert.ok(schema.headache_evaluation_protocol.questions.some(q => q.id === 'headache_severity'));
    assert.ok(schema.headache_evaluation_protocol.questions.some(q => q.id === 'headache_location'));
    assert.ok(schema.headache_evaluation_protocol.questions.some(q => q.id === 'thunderclap'));

    // Target organ symptoms & measurement standards
    assert.ok(schema.target_organ_symptoms.length >= 8);
    assert.ok(schema.measurement_quality_standards.length >= 5);
    assert.ok(schema.diagnostic_stages.length >= 6);
  });

  // ---------------------------------------------------------------------------
  // SECTION 2: Physiological Validation & Biological Invariants
  // ---------------------------------------------------------------------------
  runTest('Rejects missing or invalid payload structure', () => {
    assert.throws(() => {
      chronicHypertensionService.evaluateHypertensionFormAssessment(null);
    }, /غير صالحة أو فارغة/);
  });

  runTest('Rejects systolic out-of-bounds (<60 or >260 mmHg)', () => {
    assert.throws(() => {
      chronicHypertensionService.evaluateHypertensionFormAssessment({ systolic: 45, diastolic: 30 });
    }, /Invalid systolic blood pressure: 45/);

    assert.throws(() => {
      chronicHypertensionService.evaluateHypertensionFormAssessment({ systolic: 280, diastolic: 100 });
    }, /Invalid systolic blood pressure: 280/);
  });

  runTest('Rejects diastolic out-of-bounds (<40 or >160 mmHg)', () => {
    assert.throws(() => {
      chronicHypertensionService.evaluateHypertensionFormAssessment({ systolic: 120, diastolic: 30 });
    }, /Invalid diastolic blood pressure: 30/);

    assert.throws(() => {
      chronicHypertensionService.evaluateHypertensionFormAssessment({ systolic: 180, diastolic: 175 });
    }, /Invalid diastolic blood pressure: 175/);
  });

  runTest('Rejects physiological impossibility of Systolic <= Diastolic', () => {
    assert.throws(() => {
      chronicHypertensionService.evaluateHypertensionFormAssessment({ systolic: 90, diastolic: 110 });
    }, /Physiological error: Systolic BP \(90\) must be greater than Diastolic BP \(110\)/);

    assert.throws(() => {
      chronicHypertensionService.evaluateHypertensionFormAssessment({ systolic: 110, diastolic: 110 });
    }, /Physiological error: Systolic BP \(110\) must be greater than Diastolic BP \(110\)/);
  });

  // ---------------------------------------------------------------------------
  // SECTION 3: Clinical Staging Across All International Tiers
  // ---------------------------------------------------------------------------
  runTest('Correctly classifies Normal Blood Pressure (<120 and <80 mmHg)', () => {
    const result = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: 'PAT-HTN-NORM-01',
      systolic: 115,
      diastolic: 75,
      pulse: 68
    });

    assert.strictEqual(result.classification.stage, 'NORMAL');
    assert.ok(result.classification.label_ar.includes('طبيعي ومثالي'));
    assert.strictEqual(result.hemodynamics.pulse_pressure, 40);
    assert.strictEqual(result.hemodynamics.map, 88.3);
    assert.strictEqual(result.safety_alerts.requires_emergency_hotline, false);
  });

  runTest('Correctly classifies Elevated Blood Pressure (120-129 and <80 mmHg)', () => {
    const result = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: 'PAT-HTN-ELEV-02',
      systolic: 124,
      diastolic: 76,
      pulse: 72
    });

    assert.strictEqual(result.classification.stage, 'ELEVATED');
    assert.ok(result.classification.label_ar.includes('مرتفع نسبياً'));
    assert.ok(result.clinical_recommendations.immediate_action_ar.includes('ما قبل الضغط'));
  });

  runTest('Correctly classifies Stage 1 Hypertension (130-139 or 80-89 mmHg)', () => {
    // SBP driven
    const res1 = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: 'PAT-HTN-STG1-A',
      systolic: 135,
      diastolic: 78
    });
    assert.strictEqual(res1.classification.stage, 'STAGE_1_HYPERTENSION');

    // DBP driven
    const res2 = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: 'PAT-HTN-STG1-B',
      systolic: 125,
      diastolic: 84
    });
    assert.strictEqual(res2.classification.stage, 'STAGE_1_HYPERTENSION');
  });

  runTest('Correctly classifies Stage 2 Hypertension (140-179 or 90-119 mmHg)', () => {
    const result = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: 'PAT-HTN-STG2-03',
      systolic: 155,
      diastolic: 95,
      pulse: 80
    });

    assert.strictEqual(result.classification.stage, 'STAGE_2_HYPERTENSION');
    assert.ok(result.classification.label_ar.includes('مرحلة ثانية'));
    assert.ok(result.clinical_recommendations.immediate_action_ar.includes('دوائية ثنائية'));
  });

  runTest('Correctly classifies Hypotension (<90 or <60 mmHg)', () => {
    const result = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: 'PAT-HTN-HYPO-04',
      systolic: 85,
      diastolic: 55,
      pulse: 70
    });

    assert.strictEqual(result.classification.stage, 'HYPOTENSION');
    assert.ok(result.classification.label_ar.includes('هبوط ضغط الدم'));
    assert.ok(result.clinical_recommendations.immediate_action_ar.includes('رفع الساقين'));
  });

  // ---------------------------------------------------------------------------
  // SECTION 4: Hypertensive Crisis: Urgency vs Emergency Sub-stratification
  // ---------------------------------------------------------------------------
  runTest('Hypertensive Crisis WITHOUT target organ damage is stratified as HYPERTENSIVE_URGENCY', () => {
    const result = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: 'PAT-HTN-URG-05',
      systolic: 195,
      diastolic: 115,
      pulse: 85,
      headache: {
        has_headache: true,
        severity: 4,
        location: 'frontal_temporal',
        nature: 'tight_band_pressure',
        onset_timing: 'afternoon_evening',
        thunderclap: false
      },
      symptoms: ['tinnitus', 'dizziness_vertigo']
    });

    assert.strictEqual(result.classification.stage, 'HYPERTENSIVE_CRISIS');
    assert.strictEqual(result.classification.crisis_subtype, 'HYPERTENSIVE_URGENCY');
    assert.ok(result.classification.label_ar.includes('ملحة'));
    assert.strictEqual(result.safety_alerts.requires_emergency_hotline, false);
    assert.ok(result.clinical_recommendations.recommended_followup_timeline_ar.includes('24 ساعة'));
  });

  runTest('Hypertensive Crisis WITH target organ damage is stratified as HYPERTENSIVE_EMERGENCY (Hotline 123)', () => {
    const result = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: 'PAT-HTN-EMERG-06',
      systolic: 210,
      diastolic: 125,
      pulse: 98,
      headache: {
        has_headache: true,
        severity: 9,
        location: 'occipital',
        nature: 'throbbing_pulsatile',
        onset_timing: 'morning_awakening',
        thunderclap: false
      },
      symptoms: ['chest_pain', 'dyspnea', 'blurred_vision']
    });

    assert.strictEqual(result.classification.stage, 'HYPERTENSIVE_CRISIS');
    assert.strictEqual(result.classification.crisis_subtype, 'HYPERTENSIVE_EMERGENCY');
    assert.ok(result.classification.label_ar.includes('إسعافية طارئة'));
    assert.strictEqual(result.safety_alerts.requires_emergency_hotline, true);
    assert.strictEqual(result.safety_alerts.hotline_number, '123');
    assert.ok(result.target_organ_symptoms.has_target_organ_damage);
    assert.strictEqual(result.target_organ_symptoms.emergency_symptoms_count, 3);
    assert.ok(result.clinical_recommendations.immediate_action_ar.includes('123'));
  });

  // ---------------------------------------------------------------------------
  // SECTION 5: Headache Protocol & Cerebrovascular Evaluation
  // ---------------------------------------------------------------------------
  runTest('Identifies Classic Hypertensive Occipital Morning Surge Headache', () => {
    const result = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: 'PAT-HTN-HEADACHE-07',
      systolic: 150,
      diastolic: 98,
      pulse: 74,
      headache: {
        has_headache: true,
        severity: 6,
        location: 'occipital',
        nature: 'throbbing_pulsatile',
        onset_timing: 'morning_awakening',
        thunderclap: false
      }
    });

    assert.strictEqual(result.headache_evaluation.has_headache, true);
    assert.strictEqual(result.headache_evaluation.severity_score, 6);
    assert.strictEqual(result.headache_evaluation.severity_tier, 'moderate');
    assert.strictEqual(result.headache_evaluation.is_classic_hypertensive, true);
    assert.ok(result.headache_evaluation.clinical_interpretation_ar.includes('صداع قفوي نابض كلاسيكي'));
  });

  runTest('Thunderclap Headache triggers Immediate Critical Red-Flag and Emergency Escalation', () => {
    const result = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: 'PAT-HTN-THUNDER-08',
      systolic: 170,
      diastolic: 105,
      pulse: 90,
      headache: {
        has_headache: true,
        severity: 10,
        location: 'occipital',
        thunderclap: true
      }
    });

    assert.strictEqual(result.headache_evaluation.is_thunderclap, true);
    assert.ok(result.headache_evaluation.clinical_interpretation_ar.includes('صداع صاعق'));
    assert.strictEqual(result.safety_alerts.requires_emergency_hotline, true);
    assert.strictEqual(result.safety_alerts.hotline_number, '123');
  });

  // ---------------------------------------------------------------------------
  // SECTION 6: Obstetric Safety & Pre-eclampsia Emergency Alert
  // ---------------------------------------------------------------------------
  runTest('Triggers Obstetric Pre-eclampsia Critical Alert for pregnant patient with severe BP', () => {
    const result = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: 'PAT-HTN-PREG-09',
      systolic: 165,
      diastolic: 110,
      pulse: 88,
      pregnancy_stage: 'third_trimester',
      headache: { has_headache: true, severity: 7 },
      symptoms: ['blurred_vision']
    });

    assert.ok(result.safety_alerts.pre_eclampsia_alert);
    assert.strictEqual(result.safety_alerts.pre_eclampsia_alert.code, 'CRITICAL_PRE_ECLAMPSIA_EMERGENCY');
    assert.ok(result.safety_alerts.pre_eclampsia_alert.titleAr.includes('تسمم الحمل'));
    assert.strictEqual(result.safety_alerts.requires_emergency_hotline, true);
  });

  // ---------------------------------------------------------------------------
  // SECTION 7: Measurement Quality Scoring & Instructive Warnings
  // ---------------------------------------------------------------------------
  runTest('Calculates Measurement Quality Score (100% for full protocol compliance)', () => {
    const compliant = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: 'PAT-HTN-QUAL-10',
      systolic: 120,
      diastolic: 80,
      pulse: 70,
      measurement_context: {
        rest_minutes: 10,
        caffeine_free_30min: true,
        posture: 'sitting',
        bladder_emptied: true,
        cuff_size: 'standard'
      }
    });

    assert.strictEqual(compliant.measurement_quality.quality_score_percent, 100);
    assert.strictEqual(compliant.measurement_quality.is_high_fidelity, true);
    assert.strictEqual(compliant.measurement_quality.warnings.length, 0);

    // Partial compliance with warnings
    const nonCompliant = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: 'PAT-HTN-QUAL-11',
      systolic: 140,
      diastolic: 90,
      measurement_context: {
        rest_minutes: 1, // < 5 min
        caffeine_free_30min: false,
        posture: 'standing',
        bladder_emptied: false
      }
    });

    assert.ok(nonCompliant.measurement_quality.quality_score_percent < 50);
    assert.strictEqual(nonCompliant.measurement_quality.is_high_fidelity, false);
    assert.strictEqual(nonCompliant.measurement_quality.warnings.length, 4);
  });

  // ---------------------------------------------------------------------------
  // SECTION 8: Assessment Store & Patient History Retrieval
  // ---------------------------------------------------------------------------
  runTest('Persists assessment record and indexes under patient ID', () => {
    const patientId = 'PAT-HTN-STORE-12';
    const a1 = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: patientId,
      systolic: 130,
      diastolic: 82
    });

    const a2 = chronicHypertensionService.evaluateHypertensionFormAssessment({
      patient_id: patientId,
      systolic: 145,
      diastolic: 92
    });

    assert.ok(a1.assessment_id.startsWith('HV-HTN-ASM-'));
    const stored = chronicHypertensionService.getAssessment(a1.assessment_id);
    assert.strictEqual(stored.assessment_id, a1.assessment_id);

    const patientList = chronicHypertensionService.getPatientAssessments(patientId);
    assert.strictEqual(patientList.length, 2);
    assert.strictEqual(patientList[0].assessment_id, a1.assessment_id);
    assert.strictEqual(patientList[1].assessment_id, a2.assessment_id);
  });

  // ---------------------------------------------------------------------------
  // SECTION 9: Express REST API Endpoints Integration
  // ---------------------------------------------------------------------------
  let server;
  let serverPort;

  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      serverPort = server.address().port;
      resolve();
    });
  });

  try {
    await runAsyncTest('REST API: GET /api/chronic/hypertension/clinical-variables returns schema', async () => {
      const res = await makeRequest(serverPort, {
        method: 'GET',
        path: '/api/chronic/hypertension/clinical-variables'
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.data.biomarkers.length, 5);
      assert.ok(res.body.data.headache_evaluation_protocol);
      assert.strictEqual(res.body.data.diagnostic_stages.length, 6);
    });

    await runAsyncTest('REST API: POST /api/chronic/hypertension/assess evaluates and stores assessment', async () => {
      const res = await makeRequest(serverPort, {
        method: 'POST',
        path: '/api/chronic/hypertension/assess'
      }, {
        patient_id: 'PAT-HTTP-TEST-01',
        systolic: 142,
        diastolic: 92,
        pulse: 76,
        headache: {
          has_headache: true,
          severity: 5,
          location: 'occipital',
          nature: 'throbbing_pulsatile'
        }
      });

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.success, true);
      assert.ok(res.body.assessment.assessment_id.startsWith('HV-HTN-ASM-'));
      assert.strictEqual(res.body.assessment.classification.stage, 'STAGE_2_HYPERTENSION');
      assert.strictEqual(res.body.assessment.headache_evaluation.is_classic_hypertensive, true);
    });

    await runAsyncTest('REST API: POST /api/chronic/hypertension/assess rejects invalid inputs with 400', async () => {
      const res = await makeRequest(serverPort, {
        method: 'POST',
        path: '/api/chronic/hypertension/assess'
      }, {
        systolic: 90,
        diastolic: 120 // Sys < Dia
      });

      assert.strictEqual(res.status, 400);
      assert.ok(res.body.message.includes('must be greater than'));
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  console.log(`\n==================================================================`);
  console.log(`🎉 ALL ${testCount} HYPERTENSION CLINICAL & ASSESSMENT TESTS PASSED (100%)`);
  console.log(`==================================================================\n`);
})().catch(err => {
  console.error('\n❌ Test Suite Aborted with Unexpected Error:');
  console.error(err);
  process.exit(1);
});
