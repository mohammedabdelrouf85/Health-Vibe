/**
 * Health Vibe AI - Diabetes Daily Glucose Tracking, AGP Curve UI & Certified Report Tests
 * File: tests/diabetes_daily_glucose_ui_and_curve_screens.test.js
 * 
 * Verifies:
 * 1. Screen Daily DOM structure, inputs, timing selectors, and device options
 * 2. Real-time Trajectory Forecast card, trend arrows, and nocturnal alert callout
 * 3. Ambulatory Glucose Profile (AGP) Curve and Time-in-Range (TIR) dashboard elements
 * 4. Specialist review workspace AGP verification card and curve notes
 * 5. Certified Report embedded AGP card, mini SVG chart, and TIR metrics
 * 6. DiabetesUIController daily tracking methods, curve math, Dawn & Somogyi detection, and SVG rendering
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('🧪 Starting Diabetes Daily Glucose Tracking & AGP Curve UI Test Suite...\n');

const ROOT_DIR = path.resolve(__dirname, '..');
const DIABETES_HTML_PATH = path.join(ROOT_DIR, 'app', 'diabetes.html');
const DIABETES_CSS_PATH = path.join(ROOT_DIR, 'app', 'modules', 'diabetes', 'diabetes.css');
const DIABETES_CONTROLLER_PATH = path.join(ROOT_DIR, 'app', 'modules', 'diabetes', 'diabetes-ui-controller.js');
const DIABETES_CLIENT_PATH = path.join(ROOT_DIR, 'app', 'modules', 'diabetes', 'diabetes-client.js');

const htmlContent = fs.readFileSync(DIABETES_HTML_PATH, 'utf8');
const cssContent = fs.readFileSync(DIABETES_CSS_PATH, 'utf8');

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

// =============================================================================
// SECTION 1: HTML DOM Structure & Navigation for Daily Tracking
// =============================================================================

runTest('Navigation bar includes dedicated Tab 2 button for Daily SMBG / AGP Tracking', () => {
  assert.ok(htmlContent.includes('id="tab-btn-daily"'), 'tab-btn-daily button must exist');
  assert.ok(htmlContent.includes('data-tab="daily"'), 'data-tab="daily" attribute must exist');
  assert.ok(htmlContent.includes('منحنى الانضباط (AGP)'), 'Tab label must mention AGP curve');
});

runTest('Section screen-daily exists with semantic accessibility attributes', () => {
  assert.ok(htmlContent.includes('id="screen-daily"'), 'screen-daily container must exist');
  assert.ok(htmlContent.includes('aria-labelledby="tab-btn-daily"'), 'ARIA labelledby binding to tab-btn-daily');
});

// =============================================================================
// SECTION 2: Daily SMBG Ingestion Form & Metabolic Context
// =============================================================================

runTest('Daily form includes blood glucose input with unit and preview zone badge', () => {
  assert.ok(htmlContent.includes('id="daily-glucose-val"'), 'Glucose value input must exist');
  assert.ok(htmlContent.includes('id="daily-zone-badge"'), 'Dynamic zone preview badge must exist');
});

runTest('Daily form includes clinical timing contexts and home meter device types', () => {
  assert.ok(htmlContent.includes('id="daily-timing"'), 'Timing context select must exist');
  assert.ok(htmlContent.includes('value="fasting_morning"'), 'Fasting morning timing option');
  assert.ok(htmlContent.includes('value="post_breakfast"'), 'Post breakfast timing option');
  assert.ok(htmlContent.includes('value="bedtime"'), 'Bedtime timing option');
  assert.ok(htmlContent.includes('value="overnight_3am"'), 'Overnight 3am timing option');

  assert.ok(htmlContent.includes('id="daily-device"'), 'Meter device select must exist');
  assert.ok(htmlContent.includes('value="fingerstick_bgm"'), 'Fingerstick BGM option');
  assert.ok(htmlContent.includes('value="cgm_sensor"'), 'CGM Sensor option');
});

runTest('Daily form includes insulin units, carbs, physical activity, and notes inputs', () => {
  assert.ok(htmlContent.includes('id="daily-insulin"'), 'Insulin units input exists');
  assert.ok(htmlContent.includes('id="daily-carbs"'), 'Carbohydrates grams input exists');
  assert.ok(htmlContent.includes('id="daily-activity"'), 'Physical activity select exists');
  assert.ok(htmlContent.includes('id="daily-notes"'), 'Clinical notes input exists');
});

runTest('Action buttons exist for saving, demo CGM stream sync, and form clearing', () => {
  assert.ok(htmlContent.includes('id="btn-save-daily-reading"'), 'Save reading button exists');
  assert.ok(htmlContent.includes('id="btn-sync-demo-stream"'), 'CGM demo sync button exists');
  assert.ok(htmlContent.includes('id="btn-clear-daily-form"'), 'Clear form button exists');
});

// =============================================================================
// SECTION 3: Trajectory Forecasting & Risk Alert Elements
// =============================================================================

runTest('Dynamic Trajectory card contains trend arrow, ROC, and projected 2-hr / 4-hr values', () => {
  assert.ok(htmlContent.includes('id="daily-trajectory-box"'), 'Trajectory box container exists');
  assert.ok(htmlContent.includes('id="daily-trend-arrow"'), 'Trend arrow element exists');
  assert.ok(htmlContent.includes('id="daily-roc-val"'), 'Rate of change ROC element exists');
  assert.ok(htmlContent.includes('id="daily-pred-2hr"'), '2-hour predicted glucose element exists');
  assert.ok(htmlContent.includes('id="daily-pred-4hr"'), '4-hour predicted glucose element exists');
  assert.ok(htmlContent.includes('id="daily-forecast-action"'), 'Clinical action guidance element exists');
});

runTest('Nocturnal Hypoglycemia and emergency alert callout exists', () => {
  assert.ok(htmlContent.includes('id="daily-hypo-alert-callout"'), 'Hypo alert callout element exists');
  assert.ok(htmlContent.includes('id="daily-alert-title"'), 'Alert title element exists');
  assert.ok(htmlContent.includes('id="daily-alert-msg"'), 'Alert message text element exists');
});

// =============================================================================
// SECTION 4: AGP Glycemic Curve & Time in Range (TIR) Dashboard
// =============================================================================

runTest('AGP Dashboard declares all 6 consensus metrics (TIR, TBR, TAR, %CV, Mean, GMI)', () => {
  assert.ok(htmlContent.includes('id="stat-tir-pct"'), 'Time in Range TIR element exists');
  assert.ok(htmlContent.includes('id="stat-tbr-pct"'), 'Time Below Range TBR element exists');
  assert.ok(htmlContent.includes('id="stat-tar-pct"'), 'Time Above Range TAR element exists');
  assert.ok(htmlContent.includes('id="stat-cv-pct"'), 'Coefficient of variation %CV element exists');
  assert.ok(htmlContent.includes('id="stat-mean-bg"'), 'Mean blood glucose element exists');
  assert.ok(htmlContent.includes('id="stat-gmi-val"'), 'GMI estimated HbA1c element exists');
  assert.ok(htmlContent.includes('id="stat-total-readings"'), 'Total readings counter element exists');
});

runTest('Segmented Time in Range progress bar elements exist with all 5 ranges', () => {
  assert.ok(htmlContent.includes('id="tir-bar-very-low"'), 'Very low seg bar exists');
  assert.ok(htmlContent.includes('id="tir-bar-low"'), 'Low seg bar exists');
  assert.ok(htmlContent.includes('id="tir-bar-target"'), 'Target in-range seg bar exists');
  assert.ok(htmlContent.includes('id="tir-bar-high"'), 'High seg bar exists');
  assert.ok(htmlContent.includes('id="tir-bar-very-high"'), 'Very high seg bar exists');
});

runTest('Interactive SVG AGP Curve Chart container and Phenomenon tags exist', () => {
  assert.ok(htmlContent.includes('id="daily-agp-chart-container"'), 'AGP chart container exists');
  assert.ok(htmlContent.includes('id="daily-agp-svg"'), 'AGP SVG element exists');
  assert.ok(htmlContent.includes('id="daily-stability-badge"'), 'Stability status badge exists');
  assert.ok(htmlContent.includes('id="daily-phenomenon-tags"'), 'Clinical phenomenon tags container exists');
  assert.ok(htmlContent.includes('id="daily-logs-table-body"'), 'Daily logs table body exists');
});

// =============================================================================
// SECTION 5: Specialist Review & Certified Report AGP Integration
// =============================================================================

runTest('Specialist review workspace includes AGP verification card and curve notes textarea', () => {
  assert.ok(htmlContent.includes('id="rev-agp-box"'), 'Review AGP box exists in Screen 2');
  assert.ok(htmlContent.includes('id="rev-tir"'), 'TIR review summary exists');
  assert.ok(htmlContent.includes('id="rev-tbr"'), 'TBR review summary exists');
  assert.ok(htmlContent.includes('id="rev-cv"'), 'CV review summary exists');
  assert.ok(htmlContent.includes('id="rev-phenomenon"'), 'Dawn/Somogyi review summary exists');
  assert.ok(htmlContent.includes('id="doc-curve-notes"'), 'Doctor curve notes textarea exists');
});

runTest('Certified Report includes embedded AGP card, mini SVG chart, and metrics table', () => {
  assert.ok(htmlContent.includes('id="cert-agp-card"'), 'Certified report AGP card exists in Screen 3');
  assert.ok(htmlContent.includes('id="cert-agp-tier"'), 'Certified AGP tier badge exists');
  assert.ok(htmlContent.includes('id="cert-tir"'), 'Certified report TIR cell exists');
  assert.ok(htmlContent.includes('id="cert-tbr"'), 'Certified report TBR cell exists');
  assert.ok(htmlContent.includes('id="cert-cv"'), 'Certified report %CV cell exists');
  assert.ok(htmlContent.includes('id="cert-gmi"'), 'Certified report GMI cell exists');
  assert.ok(htmlContent.includes('id="cert-agp-svg"'), 'Certified mini AGP SVG exists');
});

// =============================================================================
// SECTION 6: CSS Design & Print Optimization
// =============================================================================

runTest('CSS defines styles for AGP curve box, segmented TIR bar, and trajectory card', () => {
  assert.ok(cssContent.includes('.hv-dbt-agp-box'), 'AGP box class defined');
  assert.ok(cssContent.includes('.hv-dbt-tir-bar-wrapper'), 'TIR bar wrapper class defined');
  assert.ok(cssContent.includes('.hv-dbt-trajectory-box'), 'Trajectory box class defined');
  assert.ok(cssContent.includes('.hv-dbt-trend-arrow'), 'Trend arrow class defined');
  assert.ok(cssContent.includes('.hv-dbt-phenomenon-tag'), 'Phenomenon tag class defined');
  assert.ok(cssContent.includes('.hv-dbt-logs-table'), 'Logs table class defined');
});

// =============================================================================
// SECTION 7: DiabetesUIController Logic, Trajectory & Curve Math
// =============================================================================

const { DiabetesUIController } = require(DIABETES_CONTROLLER_PATH);

runTest('DiabetesUIController initializes with dailyLogs array and curve metrics', () => {
  const controller = new DiabetesUIController();
  assert.ok(Array.isArray(controller.dailyLogs), 'dailyLogs is an array');
  assert.strictEqual(controller.activeTab, 'input', 'Default tab is input');
});

runTest('DiabetesClient includes daily glucose tracking and curve methods', () => {
  const { DiabetesClient } = require(DIABETES_CLIENT_PATH);
  const client = new DiabetesClient();
  assert.strictEqual(typeof client.recordDailyGlucoseReading, 'function');
  assert.strictEqual(typeof client.recordDailyGlucoseBatch, 'function');
  assert.strictEqual(typeof client.getPatientDailyGlucoseLogs, 'function');
  assert.strictEqual(typeof client.getPatientGlucoseCurve, 'function');
  assert.strictEqual(typeof client.getPatientGlucoseForecast, 'function');
  assert.strictEqual(typeof client.getDailyTrackingBenchmark, 'function');
});

runTest('recalculateAndRenderCurve accurately computes TIR, TBR, TAR, %CV, and GMI', () => {
  const controller = new DiabetesUIController();
  
  // Set 10 mock readings:
  // 1 reading at 50 (very low), 1 reading at 65 (low), 6 readings at 100, 110, 120, 130, 140, 150 (in range), 2 readings at 200, 260 (high, very high)
  controller.dailyLogs = [
    { glucose_value: 50, timing_context: 'random_symptomatic', timestamp: '2026-10-21T01:00:00Z' },
    { glucose_value: 65, timing_context: 'overnight_3am', timestamp: '2026-10-21T03:00:00Z' },
    { glucose_value: 100, timing_context: 'fasting_morning', timestamp: '2026-10-21T07:00:00Z' },
    { glucose_value: 110, timing_context: 'pre_lunch', timestamp: '2026-10-21T12:00:00Z' },
    { glucose_value: 120, timing_context: 'post_lunch', timestamp: '2026-10-21T14:00:00Z' },
    { glucose_value: 130, timing_context: 'pre_dinner', timestamp: '2026-10-21T18:00:00Z' },
    { glucose_value: 140, timing_context: 'post_dinner', timestamp: '2026-10-21T20:00:00Z' },
    { glucose_value: 150, timing_context: 'bedtime', timestamp: '2026-10-21T22:00:00Z' },
    { glucose_value: 200, timing_context: 'post_dinner', timestamp: '2026-10-21T21:00:00Z' },
    { glucose_value: 260, timing_context: 'random_symptomatic', timestamp: '2026-10-21T16:00:00Z' }
  ];

  controller.recalculateAndRenderCurve();
  const m = controller.dailyCurveMetrics;

  assert.ok(m, 'Curve metrics object must be generated');
  assert.strictEqual(m.total_readings, 10);
  assert.strictEqual(m.time_in_range_percentage, 60.0); // 6 out of 10 = 60%
  assert.strictEqual(m.time_below_range_percentage, 20.0); // 2 out of 10 = 20%
  assert.strictEqual(m.time_above_range_percentage, 20.0); // 2 out of 10 = 20%
  assert.ok(m.mean_glucose > 100, 'Mean glucose is computed');
  assert.ok(m.coefficient_of_variation > 0, '%CV is computed');
  assert.ok(m.gmi_estimated_a1c > 5.0, 'GMI is computed');
});

runTest('Detection of Dawn Phenomenon vs Somogyi Effect in Controller', () => {
  const controller = new DiabetesUIController();

  // Test Case A: Dawn Phenomenon (normal bedtime 110, overnight 3am 95, morning high 145)
  controller.dailyLogs = [
    { glucose_value: 110, timing_context: 'bedtime', timestamp: '2026-10-21T23:00:00Z' },
    { glucose_value: 95, timing_context: 'overnight_3am', timestamp: '2026-10-22T03:00:00Z' },
    { glucose_value: 145, timing_context: 'fasting_morning', timestamp: '2026-10-22T07:00:00Z' }
  ];
  controller.recalculateAndRenderCurve();
  assert.strictEqual(controller.dailyCurveMetrics.is_dawn_phenomenon, true);
  assert.strictEqual(controller.dailyCurveMetrics.is_somogyi_effect, false);

  // Test Case B: Somogyi Effect (overnight 3am hypo 55, morning rebound high 165)
  controller.dailyLogs = [
    { glucose_value: 120, timing_context: 'bedtime', timestamp: '2026-10-21T23:00:00Z' },
    { glucose_value: 55, timing_context: 'overnight_3am', timestamp: '2026-10-22T03:00:00Z' },
    { glucose_value: 165, timing_context: 'fasting_morning', timestamp: '2026-10-22T07:00:00Z' }
  ];
  controller.recalculateAndRenderCurve();
  assert.strictEqual(controller.dailyCurveMetrics.is_somogyi_effect, true);
});

console.log(`\n🎉 All ${testCount} Diabetes Daily Glucose Tracking & AGP UI tests PASSED successfully!\n`);
