/**
 * Health Vibe AI - Cross-Browser & Device Compatibility QA: Cloud Telemetry & Monitoring Test Suite
 * File: tests/cross_browser_device_cloud_telemetry_and_monitoring.test.js
 * 
 * Verifies:
 * 1. OpenMetrics / Prometheus exposition format (toPrometheusMetrics).
 * 2. Real-time metric counters (Engines, Device Tiers, Low Power, Mitigations).
 * 3. Fleet Compatibility Health Score computation (0..100).
 * 4. Zero-PHI compliance in exported metric labels and names.
 * 5. Server Prometheus endpoint registration (GET /api/device/telemetry/prometheus).
 * 6. Cloud Alerting Rules YAML schema & alert definitions in deployments/.
 */

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const {
  DeviceCompatibilityService,
  defaultDeviceCompatibilityService,
  BROWSER_ENGINES,
  DEVICE_TIERS
} = require('../backend/device-compatibility-service');

test('CLOUD TELEMETRY 1: toPrometheusMetrics() exports valid OpenMetrics format with all required metrics', () => {
  const service = new DeviceCompatibilityService();

  // Ingest sample telemetry
  service.recordTelemetry({
    engine: BROWSER_ENGINES.SAMSUNG_INTERNET,
    browserName: 'Samsung Internet 24.0',
    deviceTier: DEVICE_TIERS.MIDRANGE,
    isLowPowerMode: false,
    connectionType: '4g'
  });

  service.recordTelemetry({
    engine: BROWSER_ENGINES.SAFARI,
    browserName: 'Mobile Safari 17.0',
    deviceTier: DEVICE_TIERS.FLAGSHIP,
    isIOS: true,
    connectionType: 'wifi'
  });

  service.recordTelemetry({
    engine: BROWSER_ENGINES.CHROME,
    browserName: 'Chrome Mobile 120.0',
    deviceTier: DEVICE_TIERS.BUDGET,
    isLowPowerMode: true,
    connectionType: '3g',
    rtt: 600
  });

  const promText = service.toPrometheusMetrics();

  // Validate OpenMetrics structural markers
  assert.ok(promText.includes('# HELP healthvibe_device_fleet_compatibility_score'));
  assert.ok(promText.includes('# TYPE healthvibe_device_fleet_compatibility_score gauge'));
  assert.ok(promText.includes('# HELP healthvibe_device_telemetry_total'));
  assert.ok(promText.includes('# TYPE healthvibe_device_telemetry_total counter'));
  assert.ok(promText.includes('# HELP healthvibe_device_tier_total'));
  assert.ok(promText.includes('# TYPE healthvibe_device_tier_total counter'));
  assert.ok(promText.includes('# HELP healthvibe_device_low_power_devices_total'));
  assert.ok(promText.includes('# TYPE healthvibe_device_low_power_devices_total counter'));
  assert.ok(promText.includes('# HELP healthvibe_device_mitigations_total'));
  assert.ok(promText.includes('# TYPE healthvibe_device_mitigations_total counter'));
  assert.ok(promText.includes('# HELP healthvibe_device_slow_network_total'));
  assert.ok(promText.includes('# TYPE healthvibe_device_slow_network_total counter'));

  // Validate metric values
  assert.ok(promText.includes('engine="samsung_internet"} 1'));
  assert.ok(promText.includes('engine="safari_webkit"} 1'));
  assert.ok(promText.includes('engine="chrome_blink"} 1'));
  assert.ok(promText.includes('tier="BUDGET_PHONE"} 1'));
  assert.ok(promText.includes('mitigation="samsung_forced_dark_fix"} 1'));
  assert.ok(promText.includes('mitigation="safari_ios_zoom_fix"} 1'));
  assert.ok(promText.includes('healthvibe_device_telemetry_submissions_total'));
});

test('CLOUD TELEMETRY 2: Fleet Compatibility Health Score calculates accurately based on fleet health', () => {
  const service = new DeviceCompatibilityService();

  // Pristine fleet: score is 100
  assert.strictEqual(service.getFleetCompatibilityScore(), 100.0);

  // Normal healthy traffic
  service.recordTelemetry({ engine: BROWSER_ENGINES.CHROME, deviceTier: DEVICE_TIERS.MIDRANGE, rtt: 50 });
  service.recordTelemetry({ engine: BROWSER_ENGINES.SAFARI, deviceTier: DEVICE_TIERS.FLAGSHIP, rtt: 40 });
  service.recordTelemetry({ engine: BROWSER_ENGINES.SAMSUNG_INTERNET, deviceTier: DEVICE_TIERS.MIDRANGE, rtt: 60 });

  const scoreHealthy = service.getFleetCompatibilityScore();
  assert.ok(scoreHealthy >= 98.0 && scoreHealthy <= 100.0, `Score should be healthy: ${scoreHealthy}`);

  // Adding unknown engine and severe high latency (>1000ms)
  service.recordTelemetry({ engine: BROWSER_ENGINES.UNKNOWN, deviceTier: DEVICE_TIERS.BUDGET, rtt: 1500 });
  const scoreDegraded = service.getFleetCompatibilityScore();
  assert.ok(scoreDegraded < scoreHealthy, 'Score must reflect degradation');
  assert.ok(scoreDegraded >= 0 && scoreDegraded <= 100, 'Score must be within 0..100');
});

test('CLOUD TELEMETRY 3: Zero-PHI invariance across Prometheus metric output and labels', () => {
  const service = new DeviceCompatibilityService();

  // Telemetry with attempted PII injection
  service.recordTelemetry({
    engine: BROWSER_ENGINES.CHROME,
    patientNid: '29812250102345',
    patientPhone: '01012345678',
    patientEmail: 'patient@healthvibe.eg'
  });

  const prom = service.toPrometheusMetrics();

  assert.strictEqual(prom.includes('29812250102345'), false, 'NID must not appear in Prometheus metrics');
  assert.strictEqual(prom.includes('01012345678'), false, 'Phone must not appear in Prometheus metrics');
  assert.strictEqual(prom.includes('patient@healthvibe.eg'), false, 'Email must not appear in Prometheus metrics');
});

test('CLOUD TELEMETRY 4: server.js exposes GET /api/device/telemetry/prometheus with OpenMetrics header', () => {
  const serverPath = path.resolve(__dirname, '../backend/server.js');
  const serverContent = fs.readFileSync(serverPath, 'utf8');

  assert.ok(serverContent.includes("app.get('/api/device/telemetry/prometheus'"), 'server.js must define prometheus route');
  assert.ok(serverContent.includes("defaultDeviceCompatibilityService.toPrometheusMetrics()"), 'server.js must call toPrometheusMetrics()');
  assert.ok(serverContent.includes("text/plain; version=0.0.4"), 'Must specify OpenMetrics / Prometheus content type');
});

test('CLOUD TELEMETRY 5: deployments/cross-browser-device-alert-rules.yaml defines critical SRE rules', () => {
  const alertRulesPath = path.resolve(__dirname, '../deployments/cross-browser-device-alert-rules.yaml');
  assert.ok(fs.existsSync(alertRulesPath), 'Alert rules YAML file must exist in deployments/');

  const yamlContent = fs.readFileSync(alertRulesPath, 'utf8');

  // Verify critical alerts are defined
  assert.ok(yamlContent.includes('alert: LowFleetCompatibilityScoreBreach'));
  assert.ok(yamlContent.includes('alert: SamsungInternetForcedDarkBreakageSpike'));
  assert.ok(yamlContent.includes('alert: SafariViewportZoomDriftSpike'));
  assert.ok(yamlContent.includes('alert: BudgetHardwarePerformanceDegradation'));
  assert.ok(yamlContent.includes('alert: SlowCellularNetworkLagSurge'));
  assert.ok(yamlContent.includes('alert: UnknownBrowserEngineSurge'));

  // Verify severity levels and runbook URLs
  assert.ok(yamlContent.includes('severity: P1_CRITICAL'));
  assert.ok(yamlContent.includes('severity: P2_HIGH'));
  assert.ok(yamlContent.includes('severity: P3_MEDIUM'));
  assert.ok(yamlContent.includes('runbook_url:'));
});

test('CLOUD TELEMETRY 6: reset() clears all counters and stored telemetry records', () => {
  const service = new DeviceCompatibilityService();

  service.recordTelemetry({ engine: BROWSER_ENGINES.SAMSUNG_INTERNET, deviceTier: DEVICE_TIERS.BUDGET });
  assert.strictEqual(service.telemetryRecords.length, 1);
  assert.strictEqual(service.forcedDarkFixCount, 1);

  service.reset();
  assert.strictEqual(service.telemetryRecords.length, 0);
  assert.strictEqual(service.forcedDarkFixCount, 0);
  assert.strictEqual(service.iosZoomFixCount, 0);
  assert.strictEqual(service.budgetAdaptationCount, 0);
  assert.strictEqual(service.slowNetworkCount, 0);
  assert.strictEqual(service.engineCounts[BROWSER_ENGINES.SAMSUNG_INTERNET], 0);
});
