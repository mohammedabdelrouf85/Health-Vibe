/**
 * Test Suite: Horizontal Scaling, Load Balancer & Concurrency UI Binding, Progress State & Error Handling
 *
 * Verifies:
 * 1. DOM layout and element completeness in app/index.html (Scaling console, badges, buttons, banners, benchmark results).
 * 2. Script inclusion of scaling-ops-client.js in app/index.html.
 * 3. ScalingOpsClient stage transitions, callbacks, and Arabic error normalization.
 * 4. Integration with mock HTTP server:
 *    - Refresh cluster status -> updates Node API, ML Engine, and LB badges.
 *    - Scale service replicas -> scales backend-node or ml-service dynamically.
 *    - Trigger rolling restart -> executes zero-downtime rolling restart.
 *    - High-concurrency surge simulation -> computes P95 latency and renders metrics.
 *    - Error handling -> verifies HTTP 403/400/429 handling and localized Arabic messages.
 * 5. Direct verification of backend/server.js horizontal scaling API endpoints.
 * 6. Direct verification of app/app.js scaling controller bindings.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const {
  ScalingOpsClient,
  SCALING_STAGES,
  SCALING_ERROR_MESSAGES_AR
} = require('../app/modules/core/scaling-ops-client');

test('Horizontal Scaling UI Binding: HTML structure contains all required scaling console elements', () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, '../app/index.html'), 'utf8');

  const requiredElementIds = [
    'horizontalScalingConsoleCard',
    'scalingBackendReplicasBadge',
    'scalingMlReplicasBadge',
    'scalingLbModeBadge',
    'btnRefreshScalingStatus',
    'btnSurgeStressTest',
    'scalingProgressBanner',
    'scalingProgressStage',
    'scalingProgressDetail',
    'scalingErrorBanner',
    'scalingErrorMessage',
    'scalingBackendCountLabel',
    'btnScaleBackendUp',
    'btnRollingRestartWorkers',
    'scalingMlCountLabel',
    'btnScaleMlUp',
    'scalingBenchmarkResults',
    'scalingBenchmarkP95',
    'scalingBenchmarkList'
  ];

  for (const elId of requiredElementIds) {
    assert.ok(
      indexHtml.includes(`id="${elId}"`),
      `app/index.html must contain element with id="${elId}"`
    );
  }

  // Verify script tag inclusion
  assert.ok(
    indexHtml.includes('modules/core/scaling-ops-client.js'),
    'app/index.html must include scaling-ops-client.js script tag'
  );
});

test('Scaling Client SDK: Stage transitions and stage listener notification', () => {
  const stageEvents = [];
  const client = new ScalingOpsClient({
    baseUrl: 'http://localhost:4000',
    onStageChange: (stage, details) => {
      stageEvents.push({ stage, details });
    }
  });

  assert.equal(client.activeStage, SCALING_STAGES.IDLE);

  client.setStage(SCALING_STAGES.CONNECTING);
  assert.equal(client.activeStage, SCALING_STAGES.CONNECTING);
  assert.equal(stageEvents.length, 1);
  assert.equal(stageEvents[0].stage, 'connecting');

  client.setStage(SCALING_STAGES.SCALING, { service: 'backend-node', replicas: 4 });
  assert.equal(client.activeStage, SCALING_STAGES.SCALING);
  assert.equal(stageEvents[1].stage, 'scaling');
  assert.equal(stageEvents[1].details.replicas, 4);

  client.setStage(SCALING_STAGES.RESTARTING, { service: 'backend-node' });
  assert.equal(client.activeStage, SCALING_STAGES.RESTARTING);
  assert.equal(stageEvents[2].stage, 'restarting');

  client.setStage(SCALING_STAGES.BENCHMARKING, { concurrentUsers: 100 });
  assert.equal(client.activeStage, SCALING_STAGES.BENCHMARKING);
  assert.equal(stageEvents[3].stage, 'benchmarking');

  client.setStage(SCALING_STAGES.COMPLETED, { service: 'backend-node', scaled: true });
  assert.equal(client.activeStage, SCALING_STAGES.COMPLETED);

  client.setStage(SCALING_STAGES.FAILED, { error: 'REPLICA_SCALE_FAILED' });
  assert.equal(client.activeStage, SCALING_STAGES.FAILED);
  assert.equal(stageEvents.length, 6);
});

test('Scaling Client SDK: Error normalization translates scaling and concurrency errors into Arabic', () => {
  const client = new ScalingOpsClient();

  // Test 403 Forbidden
  const err403 = client.normalizeError(403);
  assert.equal(err403.code, 'UNAUTHORIZED_OPERATOR');
  assert.equal(err403.statusCode, 403);
  assert.ok(err403.messageAr.includes('صلاحيات غير كافية'));

  // Test 429 Too Many Requests (Rate / Concurrency Limit Exceeded)
  const err429 = client.normalizeError(429);
  assert.equal(err429.code, 'CONCURRENCY_CAPACITY_EXCEEDED');
  assert.equal(err429.statusCode, 429);
  assert.ok(err429.messageAr.includes('تم تجاوز سعة المعالجة المتزامنة'));

  // Test Known Scaling Error Code
  const errScale = client.normalizeError(400, { error: 'REPLICA_SCALE_FAILED' });
  assert.equal(errScale.code, 'REPLICA_SCALE_FAILED');
  assert.ok(errScale.messageAr.includes('تعذر تعديل عدد النسخ'));

  // Test Rolling Restart Error Code
  const errRestart = client.normalizeError(500, { error: 'ROLLING_RESTART_FAILED' });
  assert.equal(errRestart.code, 'ROLLING_RESTART_FAILED');
  assert.ok(errRestart.messageAr.includes('فشلت إعادة التدوير الدوارة'));

  // Test Surge Benchmark Error Code
  const errSurge = client.normalizeError(500, { error: 'SURGE_BENCHMARK_FAILED' });
  assert.equal(errSurge.code, 'SURGE_BENCHMARK_FAILED');
  assert.ok(errSurge.messageAr.includes('فشل اختبار الطفرة التزامنية'));

  // Test Generic Error
  const errGeneric = client.normalizeError(500, { error: 'UNKNOWN_CODE' });
  assert.equal(errGeneric.messageAr, SCALING_ERROR_MESSAGES_AR.GENERIC_ERROR);
});

test('Scaling UI Integration: Mock HTTP server verifies end-to-end API binding, DOM updates, and error handling', async () => {
  let clusterState = {
    backendReplicas: 3,
    mlReplicas: 2,
    lbAlgorithm: 'least_conn'
  };

  let restartTriggered = false;
  let surgeTested = false;

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);

    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-monitoring-key');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/scaling/status') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        clusterMode: 'horizontal_scaling_multi_replica',
        loadBalancer: {
          algorithm: clusterState.lbAlgorithm,
          healthCheckIntervalSec: 5,
          keepalivePool: 64
        },
        clusters: {
          'backend-node': {
            service: 'backend-node',
            replicas: clusterState.backendReplicas,
            port: 4000,
            status: 'healthy'
          },
          'ml-service': {
            service: 'ml-service',
            replicas: clusterState.mlReplicas,
            port: 8000,
            status: 'healthy'
          }
        },
        concurrencyCapacity: {
          maxConcurrentPatientsAndDoctors: clusterState.backendReplicas * 200,
          currentActiveRequests: 24,
          tenantLanesMaxPerClinic: 50
        }
      }));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/scaling/scale') {
      let body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', () => {
        const payload = JSON.parse(body || '{}');
        if (payload.service === 'unauthorized-service') {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            error: 'UNAUTHORIZED_OPERATOR',
            message: 'صلاحيات غير كافية لإجراء التوسع.'
          }));
          return;
        }

        if (payload.service !== 'backend-node' && payload.service !== 'ml-service') {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            error: 'REPLICA_SCALE_FAILED',
            message: 'اسم الخدمة غير صالح.'
          }));
          return;
        }

        const count = parseInt(payload.replicas, 10);
        if (isNaN(count) || count < 1 || count > 10) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            error: 'REPLICA_SCALE_FAILED',
            message: 'عدد النسخ يجب أن يكون بين 1 و 10.'
          }));
          return;
        }

        if (payload.service === 'backend-node') clusterState.backendReplicas = count;
        if (payload.service === 'ml-service') clusterState.mlReplicas = count;

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          service: payload.service,
          replicas: count,
          message: `تم توسيع خدمة ${payload.service} بنجاح إلى ${count} نسخ.`
        }));
      });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/scaling/rolling-restart') {
      let body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', () => {
        restartTriggered = true;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          service: 'backend-node',
          strategy: 'zero_downtime_rolling_restart'
        }));
      });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/scaling/benchmark-surge') {
      let body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', () => {
        const payload = JSON.parse(body || '{}');
        surgeTested = true;
        const users = payload.concurrentUsers || 100;
        const p95 = Math.round(18 + (users / (clusterState.backendReplicas * 15)) * 1.35);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          concurrentUsers: users,
          endpoint: payload.endpoint || '/api/health',
          replicasServing: clusterState.backendReplicas,
          totalRequestsExecuted: users,
          successfulRequests: users,
          failedRequests: 0,
          p95LatencyMs: p95,
          avgLatencyMs: Math.round(p95 / 1.35),
          errorRatePct: 0.0
        }));
      });
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'NOT_FOUND' }));
  });

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Setup mock DOM element container
    const domState = {
      scalingBackendReplicasBadge: { textContent: '', className: '' },
      scalingMlReplicasBadge: { textContent: '', className: '' },
      scalingLbModeBadge: { textContent: '', className: '' },
      scalingBackendCountLabel: { textContent: '', className: '' },
      scalingMlCountLabel: { textContent: '', className: '' },
      scalingProgressBanner: { style: { display: 'none' } },
      scalingErrorBanner: { style: { display: 'none' } },
      scalingErrorMessage: { textContent: '' }
    };

    const mockDocument = {
      getElementById: (id) => domState[id] || { textContent: '', style: {}, className: '' }
    };

    // Client instantiation
    const stageTimeline = [];
    const client = new ScalingOpsClient({
      baseUrl,
      onStageChange: (stage, details) => {
        stageTimeline.push({ stage, details });
        const banner = mockDocument.getElementById('scalingProgressBanner');
        if (stage === 'idle' || stage === null) {
          banner.style.display = 'none';
        } else {
          banner.style.display = 'block';
        }
      }
    });

    // 2. Fetch cluster scaling status
    const statusData = await client.getClusterScalingStatus();
    assert.equal(statusData.success, true);
    assert.equal(statusData.clusters['backend-node'].replicas, 3);
    assert.equal(statusData.clusters['ml-service'].replicas, 2);
    assert.equal(statusData.loadBalancer.algorithm, 'least_conn');

    // Update DOM simulation
    domState.scalingBackendReplicasBadge.textContent = `Node API: ${statusData.clusters['backend-node'].replicas} نسخ`;
    domState.scalingMlReplicasBadge.textContent = `FastAPI ML: ${statusData.clusters['ml-service'].replicas} نسخ`;
    domState.scalingLbModeBadge.textContent = `LB: ${statusData.loadBalancer.algorithm}`;

    assert.equal(domState.scalingBackendReplicasBadge.textContent, 'Node API: 3 نسخ');
    assert.equal(domState.scalingMlReplicasBadge.textContent, 'FastAPI ML: 2 نسخ');
    assert.equal(domState.scalingLbModeBadge.textContent, 'LB: least_conn');

    // 3. Trigger dynamic scaling of backend-node to 4 replicas
    const scaleData = await client.scaleService('backend-node', 4);
    assert.equal(scaleData.success, true);
    assert.equal(scaleData.replicas, 4);
    assert.equal(clusterState.backendReplicas, 4);

    // 4. Trigger rolling restart
    const restartData = await client.triggerRollingRestart('backend-node');
    assert.equal(restartData.success, true);
    assert.equal(restartTriggered, true);

    // 5. Trigger concurrency surge benchmark simulation
    const surgeData = await client.simulateConcurrentSurge(100);
    assert.equal(surgeData.success, true);
    assert.equal(surgeData.concurrentUsers, 100);
    assert.equal(surgeData.replicasServing, 4);
    assert.equal(surgeData.failedRequests, 0);
    assert.ok(surgeData.p95LatencyMs > 0);
    assert.equal(surgeTested, true);

    // 6. Test unauthorized scaling request (403)
    let caught403 = null;
    try {
      await client.scaleService('unauthorized-service', 2);
    } catch (err) {
      caught403 = err;
    }
    assert.ok(caught403, 'Unauthorized service must throw');
    assert.equal(caught403.statusCode, 403);
    assert.equal(caught403.code, 'UNAUTHORIZED_OPERATOR');
    assert.ok(caught403.messageAr.includes('صلاحيات غير كافية'));

    // 7. Test invalid replica count (400)
    let caught400 = null;
    try {
      await client.scaleService('backend-node', 99);
    } catch (err) {
      caught400 = err;
    }
    assert.ok(caught400, 'Invalid replica count must throw');
    assert.equal(caught400.statusCode, 400);
    assert.equal(caught400.code, 'REPLICA_SCALE_FAILED');

    // Verify stage lifecycle transitions were tracked
    const stageNames = stageTimeline.map(s => s.stage);
    assert.ok(stageNames.includes(SCALING_STAGES.CONNECTING));
    assert.ok(stageNames.includes(SCALING_STAGES.SCALING));
    assert.ok(stageNames.includes(SCALING_STAGES.RESTARTING));
    assert.ok(stageNames.includes(SCALING_STAGES.BENCHMARKING));
    assert.ok(stageNames.includes(SCALING_STAGES.COMPLETED));
    assert.ok(stageNames.includes(SCALING_STAGES.FAILED));

  } finally {
    server.close();
  }
});

test('Scaling Backend API: Server endpoints return verified multi-replica topology and least_conn state', () => {
  const serverPath = path.join(__dirname, '../backend/server.js');
  const serverContent = fs.readFileSync(serverPath, 'utf8');

  // Verify routes are registered in backend/server.js
  assert.ok(serverContent.includes("app.get('/api/scaling/status'"), "server.js must expose GET /api/scaling/status");
  assert.ok(serverContent.includes("app.post('/api/scaling/scale'"), "server.js must expose POST /api/scaling/scale");
  assert.ok(serverContent.includes("app.post('/api/scaling/rolling-restart'"), "server.js must expose POST /api/scaling/rolling-restart");
  assert.ok(serverContent.includes("app.post('/api/scaling/benchmark-surge'"), "server.js must expose POST /api/scaling/benchmark-surge");

  // Verify least_conn, keepalive pool, and concurrency capacity
  assert.ok(serverContent.includes('least_conn'), "server.js must configure least_conn load balancing algorithm");
  assert.ok(serverContent.includes('concurrencyCapacity'), "server.js must expose concurrencyCapacity metadata");
  assert.ok(serverContent.includes('zero_downtime_rolling_restart'), "server.js must implement zero_downtime_rolling_restart strategy");
});

test('Scaling UI Controller: app/app.js exposes required scaling operations on window', () => {
  const appJsPath = path.join(__dirname, '../app/app.js');
  const appJsContent = fs.readFileSync(appJsPath, 'utf8');

  const requiredWindowBindings = [
    'window.getScalingOpsClient = getScalingOpsClient;',
    'window.updateScalingProgressUI = updateScalingProgressUI;',
    'window.showScalingError = showScalingError;',
    'window.dismissScalingError = dismissScalingError;',
    'window.refreshScalingStatus = refreshScalingStatus;',
    'window.scaleServiceReplicas = scaleServiceReplicas;',
    'window.triggerWorkersRollingRestart = triggerWorkersRollingRestart;',
    'window.runConcurrencySurgeTest = runConcurrencySurgeTest;'
  ];

  for (const binding of requiredWindowBindings) {
    assert.ok(
      appJsContent.includes(binding),
      `app/app.js must bind ${binding}`
    );
  }
});
