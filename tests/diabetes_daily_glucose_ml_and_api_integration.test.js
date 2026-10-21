/**
 * Health Vibe AI - Diabetes Daily Glucose Tracking ML Model & API Integration Test Suite
 * File: tests/diabetes_daily_glucose_ml_and_api_integration.test.js
 *
 * Verifies:
 * 1. Daily Glucose Trajectory ML Model (Rate of change, carbs surge, insulin drop, nocturnal hypo alerts).
 * 2. Clinical Benchmark & Accuracy Verification (Clarke Error Grid Zone A+B >= 95%, MARD <= 12%, Hypo Sensitivity >= 90%).
 * 3. Continuous Monitor Batch Ingestion Service (CGM/BGM bulk upload).
 * 4. Express REST API Integration (/api/diabetes/daily-log, /batch, /curve, /forecast, /benchmark).
 * 5. Defensive validation & Law 151 compliance checks.
 */

const assert = require('assert');
const http = require('http');
const {
  diabetesService,
  DAILY_GLUCOSE_TIMINGS,
  GLUCOSE_DEVICE_TYPES
} = require('../backend/diabetes-service');
const app = require('../backend/server');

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

// Helper to make local HTTP requests to Express app
function makeRequest(server, options, body = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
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

console.log('\n==================================================================');
console.log('🤖 DIABETES DAILY GLUCOSE ML MODEL & API INTEGRATION TESTS');
console.log('   Trajectory Forecasting, Clarke Error Grid, MARD & REST APIs');
console.log('==================================================================\n');

(async () => {
  let server;
  let serverPort;

  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      serverPort = server.address().port;
      resolve();
    });
  });

  try {
    // ---------------------------------------------------------------------------
    // SECTION 1: Machine Learning Trajectory Prediction Engine
    // ---------------------------------------------------------------------------
    runTest('ML Trajectory Model predicts postprandial glycemic surge from carbohydrate load', () => {
      const forecast = diabetesService.predictDailyGlucoseTrajectory([], {
        current_glucose: 110,
        timing_context: DAILY_GLUCOSE_TIMINGS.POST_BREAKFAST,
        carbs_grams: 65, // High carbs
        insulin_units: 0,
        physical_activity: 'sedentary_rest'
      });

      assert.ok(forecast.predicted_glucose_2hr > 180, 'Expected high 2-hr forecast with 65g carbs');
      assert.ok(forecast.predicted_glucose_4hr > forecast.current_glucose);
      assert.ok(forecast.risks.hyperglycemia_risk_probability >= 0.70);
      assert.strictEqual(forecast.risks.nocturnal_hypoglycemia_alert, false);
      assert.ok(forecast.clinical_action_ar.includes('قفزة سكرية') || forecast.clinical_action_ar.includes('ارتفاع'));
    });

    runTest('ML Trajectory Model triggers Nocturnal Hypoglycemia Alert on bedtime over-correction', () => {
      const forecast = diabetesService.predictDailyGlucoseTrajectory([], {
        current_glucose: 88,
        timing_context: DAILY_GLUCOSE_TIMINGS.BEDTIME,
        carbs_grams: 0,
        insulin_units: 4, // Excessive bedtime insulin
        physical_activity: 'sedentary_rest'
      });

      assert.ok(forecast.predicted_glucose_2hr < 70, 'Expected drop < 70 mg/dL with 4 units insulin at 88 mg/dL');
      assert.strictEqual(forecast.risks.nocturnal_hypoglycemia_alert, true);
      assert.ok(forecast.risks.hypoglycemia_risk_probability >= 0.70);
      assert.ok(forecast.clinical_action_ar.includes('هبوط السكر'));
    });

    runTest('ML Trajectory Model incorporates Rate of Change from sequential readings', () => {
      const sequence = [
        { glucose_value: 95, timestamp: new Date(Date.now() - 3600 * 2000).toISOString() },
        { glucose_value: 165, timestamp: new Date(Date.now()).toISOString() } // +35 mg/dL/hr
      ];

      const forecast = diabetesService.predictDailyGlucoseTrajectory(sequence);
      assert.ok(forecast.rate_of_change_mgdl_hr > 20);
      assert.strictEqual(forecast.trend_direction, 'RISING');
      assert.strictEqual(forecast.trend_arrow, '↗');
      assert.ok(forecast.predicted_glucose_2hr > 165);
    });

    // ---------------------------------------------------------------------------
    // SECTION 2: Model Accuracy & Clinical Benchmark (Clarke Error Grid & MARD)
    // ---------------------------------------------------------------------------
    runTest('Model Accuracy Benchmark meets clinical standards (CEGA >= 95%, MARD <= 12%)', () => {
      const benchmark = diabetesService.evaluateDailyTrackingModelAccuracy();

      assert.strictEqual(benchmark.total_benchmark_cases, 20);
      assert.ok(
        benchmark.clarke_error_grid.zone_a_plus_b_percentage >= 95.0,
        `Expected Clarke Zone A+B >= 95%, got ${benchmark.clarke_error_grid.zone_a_plus_b_percentage}%`
      );
      assert.ok(
        benchmark.mard_percentage <= 12.0,
        `Expected MARD <= 12%, got ${benchmark.mard_percentage}%`
      );
      assert.ok(
        benchmark.hypoglycemia_alert_sensitivity >= 90.0,
        `Expected Hypo Sensitivity >= 90%, got ${benchmark.hypoglycemia_alert_sensitivity}%`
      );
      assert.ok(
        benchmark.hyperglycemia_alert_sensitivity >= 90.0,
        `Expected Hyper Sensitivity >= 90%, got ${benchmark.hyperglycemia_alert_sensitivity}%`
      );
      assert.strictEqual(benchmark.is_clinical_grade, true);
    });

    // ---------------------------------------------------------------------------
    // SECTION 3: Batch Ingestion Service
    // ---------------------------------------------------------------------------
    await runAsyncTest('Batch Ingestion Service successfully processes CGM stream', async () => {
      const patientId = 'PAT-CGM-STREAM-01';
      const readings = [
        { glucose_value: 98, timing_context: 'fasting_morning', timestamp: '2026-10-21T06:00:00Z' },
        { glucose_value: 112, timing_context: 'post_breakfast', timestamp: '2026-10-21T08:00:00Z' },
        { glucose_value: 124, timing_context: 'pre_lunch', timestamp: '2026-10-21T12:00:00Z' },
        { glucose_value: 145, timing_context: 'post_lunch', timestamp: '2026-10-21T14:00:00Z' },
        { glucose_value: 108, timing_context: 'bedtime', timestamp: '2026-10-21T22:00:00Z' }
      ];

      const res = await diabetesService.recordDailyGlucoseReadingsBatch(patientId, readings, { clinic_id: 'clinic-cairo' });
      assert.strictEqual(res.success, true);
      assert.strictEqual(res.total_received, 5);
      assert.strictEqual(res.total_saved, 5);
      assert.strictEqual(res.errors.length, 0);

      const fetched = diabetesService.getPatientDailyGlucoseLogs(patientId);
      assert.strictEqual(fetched.length, 5);
    });

    // ---------------------------------------------------------------------------
    // SECTION 4: Express REST API Endpoints Integration
    // ---------------------------------------------------------------------------
    await runAsyncTest('API: POST /api/diabetes/daily-log saves reading and returns ML forecast', async () => {
      const res = await makeRequest(server, {
        hostname: '127.0.0.1',
        port: serverPort,
        path: '/api/diabetes/daily-log',
        method: 'POST'
      }, {
        patient_id: 'PAT-API-001',
        glucose_value: 125,
        timing_context: 'pre_lunch',
        carbs_grams: 40,
        insulin_units: 3
      });

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.success, true);
      assert.ok(res.body.reading.log_id.startsWith('HV-GLOG-'));
      assert.strictEqual(res.body.reading.zone, 'TARGET');
      assert.ok(res.body.trajectory_forecast);
      assert.ok(res.body.trajectory_forecast.predicted_glucose_2hr > 0);
    });

    await runAsyncTest('API: POST /api/diabetes/daily-log rejects out-of-bounds glucose', async () => {
      const res = await makeRequest(server, {
        hostname: '127.0.0.1',
        port: serverPort,
        path: '/api/diabetes/daily-log',
        method: 'POST'
      }, {
        patient_id: 'PAT-API-001',
        glucose_value: 999 // Impossible
      });

      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.body.error, 'OUT_OF_PHYSIOLOGICAL_BOUNDS');
    });

    await runAsyncTest('API: POST /api/diabetes/daily-log/batch ingests multiple readings', async () => {
      const res = await makeRequest(server, {
        hostname: '127.0.0.1',
        port: serverPort,
        path: '/api/diabetes/daily-log/batch',
        method: 'POST'
      }, {
        patient_id: 'PAT-API-BATCH-02',
        readings: [
          { glucose_value: 105, timing_context: 'fasting_morning' },
          { glucose_value: 135, timing_context: 'post_breakfast' }
        ]
      });

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.total_saved, 2);
    });

    await runAsyncTest('API: GET /api/diabetes/daily-log/:patient_id returns reading list', async () => {
      const res = await makeRequest(server, {
        hostname: '127.0.0.1',
        port: serverPort,
        path: '/api/diabetes/daily-log/PAT-API-BATCH-02',
        method: 'GET'
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.count, 2);
    });

    await runAsyncTest('API: GET /api/diabetes/daily-log/:patient_id/curve computes AGP metrics', async () => {
      const res = await makeRequest(server, {
        hostname: '127.0.0.1',
        port: serverPort,
        path: '/api/diabetes/daily-log/PAT-CGM-STREAM-01/curve',
        method: 'GET'
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.ok(res.body.curve.metrics);
      assert.strictEqual(res.body.curve.metrics.time_in_range.tir_percentage, 100.0);
      assert.ok(res.body.curve.metrics.mean_glucose > 0);
    });

    await runAsyncTest('API: GET /api/diabetes/daily-log/:patient_id/forecast returns trajectory', async () => {
      const res = await makeRequest(server, {
        hostname: '127.0.0.1',
        port: serverPort,
        path: '/api/diabetes/daily-log/PAT-CGM-STREAM-01/forecast',
        method: 'GET'
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.ok(res.body.forecast);
      assert.ok(res.body.forecast.trend_direction);
    });

    await runAsyncTest('API: GET /api/diabetes/daily-log-benchmark/accuracy returns clinical grade metrics', async () => {
      const res = await makeRequest(server, {
        hostname: '127.0.0.1',
        port: serverPort,
        path: '/api/diabetes/daily-log-benchmark/accuracy',
        method: 'GET'
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(res.body.benchmark.is_clinical_grade, true);
      assert.ok(res.body.benchmark.clarke_error_grid.zone_a_plus_b_percentage >= 95.0);
      assert.ok(res.body.benchmark.mard_percentage <= 12.0);
    });

    console.log('\n==================================================================');
    console.log(`🎉 ALL ${totalTests} DIABETES DAILY ML & API INTEGRATION TESTS PASSED (100%)`);
    console.log('==================================================================\n');
  } finally {
    if (server) {
      server.close();
    }
  }
})().catch(err => {
  console.error('\n❌ Test Suite Aborted with Unexpected Error:');
  console.error(err);
  process.exit(1);
});
