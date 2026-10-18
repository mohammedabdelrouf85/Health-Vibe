/**
 * Test Suite: Machine Learning Model Preloaded Singleton UI Binding, Progress State & Error Handling
 * Track 4: UI Binding, Loading States, and Defensive Error Handling
 *
 * Verifies:
 * 1. DOM layout and element completeness in app/index.html (Card, badges, banners, benchmarks, fallback).
 * 2. Script inclusion of modules/core/ml-model-client.js in app/index.html.
 * 3. MlModelClient stage transitions and stage listener notification.
 * 4. Error normalization and Arabic error mapping (ML_ERROR_MESSAGES_AR).
 * 5. Sanitized error simulation returning secure incident reference code [err_ml_...] without leaking PHI.
 * 6. Live Mock HTTP Server integration verifying fetchModelHealth (200 OK, 503 degraded, network fallback).
 * 7. Verification of app/app.js controller operations exposed on window.
 */

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const http = require('http');

const {
  MlModelClient,
  ML_MODEL_STAGES,
  ML_ERROR_MESSAGES_AR
} = require('../app/modules/core/ml-model-client');

test('UI Binding: HTML structure contains all required ML Model Observability elements', () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, '../app/index.html'), 'utf8');

  const requiredElementIds = [
    'mlModelObservabilityCard',
    'mlModelStatusBadge',
    'mlModelMemoryBadge',
    'mlModelIntegrityBadge',
    'mlModelVersionBadge',
    'btnRefreshModelHealth',
    'btnRunSyntheticWarmup',
    'mlModelProgressBanner',
    'mlModelProgressStage',
    'mlModelProgressDetail',
    'mlModelErrorBanner',
    'mlModelErrorMessage',
    'mlModelErrorRef',
    'mlModelEmergencyFallback',
    'mlModelMetricsCard',
    'mlModelWarmupPill',
    'mlModelMemoryKbVal',
    'mlModelLatencyVal',
    'mlModelInferenceCountVal',
    'mlModelLoadTimeVal',
    'mlModelBenchmarkList'
  ];

  for (const elId of requiredElementIds) {
    assert.ok(
      indexHtml.includes(`id="${elId}"`),
      `app/index.html must contain element with id="${elId}"`
    );
  }
});

test('UI Binding: Script tag for ml-model-client.js is properly included in app/index.html', () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, '../app/index.html'), 'utf8');
  assert.ok(
    indexHtml.includes('src="./modules/core/ml-model-client.js'),
    'app/index.html must include script tag for ml-model-client.js'
  );
});

test('MlModelClient: Correctly transitions through lifecycle stages and notifies listeners', async () => {
  const client = new MlModelClient({ apiBaseUrl: 'http://127.0.0.1:9999' });
  const recordedStages = [];

  const unsubscribe = client.onStageChange((stage, detail) => {
    recordedStages.push({ stage, detail });
  });

  assert.equal(client.stage, ML_MODEL_STAGES.IDLE);

  client.setStage(ML_MODEL_STAGES.CHECKING, 'Checking model health...');
  assert.equal(client.stage, ML_MODEL_STAGES.CHECKING);

  client.setStage(ML_MODEL_STAGES.READY, 'Model ready');
  assert.equal(client.stage, ML_MODEL_STAGES.READY);

  unsubscribe();
  client.setStage(ML_MODEL_STAGES.IDLE);
  assert.equal(recordedStages.length, 2);
});

test('MlModelClient: Arabic error messages are comprehensive and clinically sound', () => {
  assert.ok(ML_ERROR_MESSAGES_AR.NETWORK_UNAVAILABLE.includes('محرك القواعد السريرية'));
  assert.ok(ML_ERROR_MESSAGES_AR.TAMPER_DETECTED.includes('SHA-256'));
  assert.ok(ML_ERROR_MESSAGES_AR.SERVICE_DEGRADED.includes('وضع الاستجابة المقيدة'));
  assert.ok(ML_ERROR_MESSAGES_AR.AUTHENTICATION_REQUIRED.includes('الكادر الطبي'));
});

test('MlModelClient: Error normalization generates sanitized incident reference code without leaking PHI', () => {
  const client = new MlModelClient();
  const rawError = new Error('Connection refused to ML container socket /var/run/uvicorn.sock');
  const normalized = client.normalizeError(rawError, 'TEST_CONTEXT');

  assert.ok(normalized.incidentRef.startsWith('err_ml_'));
  assert.equal(normalized.context, 'TEST_CONTEXT');
  assert.ok(normalized.messageAr);
  assert.ok(!normalized.messageAr.includes('/var/run/uvicorn.sock'), 'Must not leak server paths');
});

test('MlModelClient: formatMemory utility outputs correct units', () => {
  const client = new MlModelClient();
  assert.ok(client.formatMemory(14592).includes('14.25 KB'));
  assert.ok(client.formatMemory(2097152).includes('2.00 MB'));
});

test('Integration: Live Mock HTTP Server returns healthy ML model metrics (200 OK)', async () => {
  const server = http.createServer((req, res) => {
    if (req.url.includes('/health/ml-model')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        status: 'ready',
        timestamp: Date.now() / 1000,
        cryptographic_integrity: 'verified',
        metrics: {
          model_version: 'HealthVibe-ML-v2.3-ClinicalGradientEnsemble',
          architecture: 'Singleton Shared Memory Preloaded Container',
          is_preloaded: true,
          is_warmed_up: true,
          load_timestamp: new Date().toISOString(),
          preload_duration_ms: 0.42,
          memory_footprint_bytes: 14592,
          memory_footprint_kb: 14.25,
          memory_footprint_mb: 0.0139,
          inference_count: 50,
          avg_inference_latency_ms: 0.08,
          last_inference_latency_ms: 0.07,
          shared_memory_singleton: true,
          zero_phi_enforced: true,
          integrity_hash: 'e2bf3867522cd140f75ffa480a1d00a9e23a8e54e80b987543e48b9f0c38a01c'
        }
      }));
    } else {
      res.writeHead(404);
      res.end();
    }
  });

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    const client = new MlModelClient({ apiBaseUrl: `http://127.0.0.1:${port}` });
    const result = await client.fetchModelHealth();

    assert.equal(result.status, 'ready');
    assert.equal(result.cryptographic_integrity, 'verified');
    assert.equal(client.stage, ML_MODEL_STAGES.READY);
    assert.equal(client.latestMetrics.memory_footprint_kb, 14.25);
    assert.equal(client.latestMetrics.shared_memory_singleton, true);
  } finally {
    server.close();
  }
});

test('Integration: Live Mock HTTP Server returns degraded/error (503 Service Unavailable)', async () => {
  const server = http.createServer((req, res) => {
    res.writeHead(503, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'ML Container Busy' }));
  });

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    const client = new MlModelClient({ apiBaseUrl: `http://127.0.0.1:${port}` });
    const result = await client.fetchModelHealth();

    assert.equal(result.status, 'degraded_offline');
    assert.equal(client.stage, ML_MODEL_STAGES.DEGRADED);
    assert.ok(client.latestMetrics.memory_footprint_kb > 0);
  } finally {
    server.close();
  }
});

test('Integration: Offline network failure gracefully falls back without UI freeze', async () => {
  // Connect to an unused port to simulate complete connection failure
  const client = new MlModelClient({ apiBaseUrl: 'http://127.0.0.1:59999' });
  const result = await client.fetchModelHealth();

  assert.equal(result.status, 'degraded_offline');
  assert.equal(client.stage, ML_MODEL_STAGES.DEGRADED);
  assert.ok(client.latestError);
  assert.ok(client.latestError.incidentRef.startsWith('err_ml_'));
});

test('UI Controller: app/app.js exposes required window operations for ML model management', () => {
  const appJs = fs.readFileSync(path.join(__dirname, '../app/app.js'), 'utf8');

  assert.ok(appJs.includes('window.getMlModelClient = getMlModelClient;'));
  assert.ok(appJs.includes('window.refreshMlModelHealth = refreshMlModelHealth;'));
  assert.ok(appJs.includes('window.runSyntheticWarmupTest = runSyntheticWarmupTest;'));
});
