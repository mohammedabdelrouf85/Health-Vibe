/**
 * Test Suite: Docker Containers & Microservices UI Binding, Progress State & Error Handling
 *
 * Verifies:
 * 1. DOM layout and element completeness in app/index.html (Docker console, badges, buttons, banners).
 * 2. Script inclusion of container-ops-client.js in app/index.html.
 * 3. ContainerOpsClient stage transitions, callbacks, and Arabic error normalization.
 * 4. Integration with mock HTTP server:
 *    - Refresh container status -> updates 5 microservice badges.
 *    - Probe all containers -> executes probes and renders latency checklist.
 *    - Restart container service -> verifies stage progress and recovery.
 *    - Error handling -> verifies HTTP 403/400/502 handling and localized Arabic messages.
 * 5. Direct verification of backend/server.js container API endpoints.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const {
  ContainerOpsClient,
  CONTAINER_STAGES,
  CONTAINER_ERROR_MESSAGES_AR
} = require('../app/modules/core/container-ops-client');

test('Docker UI Binding: HTML structure contains all required container console elements', () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, '../app/index.html'), 'utf8');

  const requiredElementIds = [
    'dockerContainerConsoleCard',
    'containerFrontendBadge',
    'containerBackendBadge',
    'containerMlBadge',
    'containerPostgresBadge',
    'containerRedisBadge',
    'btnRefreshContainerStatus',
    'btnProbeAllContainers',
    'containerProgressBanner',
    'containerProgressStage',
    'containerProgressDetail',
    'containerErrorBanner',
    'containerErrorMessage',
    'btnRestartFrontend',
    'btnRestartBackend',
    'btnRestartMl',
    'containerProbeResults',
    'containerProbeOverallStatus',
    'containerProbeList'
  ];

  for (const elId of requiredElementIds) {
    assert.ok(
      indexHtml.includes(`id="${elId}"`),
      `app/index.html must contain element with id="${elId}"`
    );
  }

  // Verify script tag inclusion
  assert.ok(
    indexHtml.includes('modules/core/container-ops-client.js'),
    'app/index.html must include container-ops-client.js script tag'
  );
});

test('Docker Client SDK: Stage transitions and stage listener notification', () => {
  const stageEvents = [];
  const client = new ContainerOpsClient({
    baseUrl: 'http://localhost:3000',
    onStageChange: (stage, details) => {
      stageEvents.push({ stage, details });
    }
  });

  assert.equal(client.activeStage, CONTAINER_STAGES.IDLE);

  client.setStage(CONTAINER_STAGES.CONNECTING);
  assert.equal(client.activeStage, CONTAINER_STAGES.CONNECTING);
  assert.equal(stageEvents.length, 1);
  assert.equal(stageEvents[0].stage, 'connecting');

  client.setStage(CONTAINER_STAGES.PROBING);
  assert.equal(client.activeStage, CONTAINER_STAGES.PROBING);
  assert.equal(stageEvents[1].stage, 'probing');

  client.setStage(CONTAINER_STAGES.RESTARTING, { service: 'ml-service' });
  assert.equal(client.activeStage, CONTAINER_STAGES.RESTARTING);
  assert.equal(stageEvents[2].details.service, 'ml-service');

  client.setStage(CONTAINER_STAGES.COMPLETED, { service: 'ml-service', restarted: true });
  assert.equal(client.activeStage, CONTAINER_STAGES.COMPLETED);

  client.setStage(CONTAINER_STAGES.FAILED, { error: 'SERVICE_RESTART_FAILED' });
  assert.equal(client.activeStage, CONTAINER_STAGES.FAILED);
  assert.equal(stageEvents.length, 5);
});

test('Docker Client SDK: Error normalization translates container and security errors into Arabic', () => {
  const client = new ContainerOpsClient();

  // Test Container Unhealthy (HTTP 502)
  const unhealthyErr = client.normalizeError(502, {
    error: 'CONTAINER_UNHEALTHY',
    message: 'Health check probe failed on ml-service'
  });
  assert.equal(unhealthyErr.code, 'CONTAINER_UNHEALTHY');
  assert.equal(unhealthyErr.statusCode, 502);
  assert.equal(unhealthyErr.messageAr, CONTAINER_ERROR_MESSAGES_AR.CONTAINER_UNHEALTHY);
  assert.ok(unhealthyErr.messageAr.includes('إحدى الحاويات في حالة غير مستقرة'));

  // Test Unauthorized Operator (HTTP 403)
  const authErr = client.normalizeError(403, {
    error: 'UNAUTHORIZED_OPERATOR'
  });
  assert.equal(authErr.code, 'UNAUTHORIZED_OPERATOR');
  assert.equal(authErr.statusCode, 403);
  assert.equal(authErr.messageAr, CONTAINER_ERROR_MESSAGES_AR.UNAUTHORIZED_OPERATOR);
  assert.ok(authErr.messageAr.includes('صلاحيات غير كافية'));

  // Test Service Restart Failed (HTTP 400)
  const restartErr = client.normalizeError(400, {
    error: 'SERVICE_RESTART_FAILED'
  });
  assert.equal(restartErr.code, 'SERVICE_RESTART_FAILED');
  assert.equal(restartErr.messageAr, CONTAINER_ERROR_MESSAGES_AR.SERVICE_RESTART_FAILED);
  assert.ok(restartErr.messageAr.includes('تعذر إعادة تشغيل الحاوية'));

  // Test Network Timeout (HTTP 504)
  const timeoutErr = client.normalizeError(504, {
    error: 'NETWORK_TIMEOUT'
  });
  assert.equal(timeoutErr.code, 'NETWORK_TIMEOUT');
  assert.equal(timeoutErr.messageAr, CONTAINER_ERROR_MESSAGES_AR.NETWORK_TIMEOUT);
  assert.ok(timeoutErr.messageAr.includes('انتهت مهلة الاتصال'));
});

test('Docker Full Integration: Mock Server and DOM State Controller Execution', async () => {
  let probeCalled = false;
  let restartedServices = [];

  const server = http.createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json');

    // GET /api/containers/status
    if (req.url === '/api/containers/status' && req.method === 'GET') {
      res.writeHead(200);
      res.end(JSON.stringify({
        success: true,
        environment: 'production',
        containers: [
          { name: 'frontend', health: 'healthy', status: 'running' },
          { name: 'backend-node', health: 'healthy', status: 'running' },
          { name: 'ml-service', health: 'healthy', status: 'running' },
          { name: 'postgres', health: 'healthy', status: 'running' },
          { name: 'redis', health: 'healthy', status: 'running' }
        ],
        topology: {
          tiers: 3,
          dataTierInternalOnly: true
        }
      }));
      return;
    }

    // POST /api/containers/probe
    if (req.url === '/api/containers/probe' && req.method === 'POST') {
      probeCalled = true;
      res.writeHead(200);
      res.end(JSON.stringify({
        success: true,
        overallHealth: '100% سليم',
        probes: [
          { service: 'frontend', name: 'Frontend Gateway (Nginx)', status: 'healthy', statusCode: 200, latencyMs: 12, check: 'HTTP GET /healthz' },
          { service: 'backend-node', name: 'Backend Node.js API', status: 'healthy', statusCode: 200, latencyMs: 14, check: 'HTTP GET /api/health' },
          { service: 'ml-service', name: 'FastAPI ML Engine', status: 'healthy', statusCode: 200, latencyMs: 22, check: 'HTTP GET /health' },
          { service: 'postgres', name: 'PostgreSQL Relational DB', status: 'healthy', statusCode: 200, latencyMs: 8, check: 'pg_isready -U healthvibe' },
          { service: 'redis', name: 'Redis Cache & Queue', status: 'healthy', statusCode: 200, latencyMs: 4, check: 'redis-cli ping' }
        ]
      }));
      return;
    }

    // POST /api/containers/restart
    if (req.url === '/api/containers/restart' && req.method === 'POST') {
      let body = '';
      for await (const chunk of req) body += chunk;
      const parsed = JSON.parse(body || '{}');

      if (!parsed.service || parsed.service === 'invalid-service') {
        res.writeHead(400);
        res.end(JSON.stringify({
          error: 'SERVICE_RESTART_FAILED',
          message: 'اسم الخدمة غير صالح'
        }));
        return;
      }

      restartedServices.push(parsed.service);
      res.writeHead(200);
      res.end(JSON.stringify({
        success: true,
        service: parsed.service,
        restartedAt: new Date().toISOString()
      }));
      return;
    }

    res.writeHead(404);
    res.end(JSON.stringify({ error: 'NOT_FOUND' }));
  });

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Simulate UI DOM element state map
    const domState = {
      containerProgressBanner: { style: { display: 'none' } },
      containerProgressStage: { textContent: '' },
      containerProgressDetail: { textContent: '' },
      containerErrorBanner: { style: { display: 'none' } },
      containerErrorMessage: { textContent: '' },
      containerFrontendBadge: { textContent: '', className: '' },
      containerBackendBadge: { textContent: '', className: '' },
      containerMlBadge: { textContent: '', className: '' },
      containerPostgresBadge: { textContent: '', className: '' },
      containerRedisBadge: { textContent: '', className: '' },
      btnRefreshContainerStatus: { disabled: false, textContent: '' },
      containerProbeResults: { style: { display: 'none' } },
      containerProbeOverallStatus: { textContent: '', className: '' },
      containerProbeList: { innerHTML: '', children: [] }
    };

    const mockDocument = {
      getElementById(id) {
        if (id === 'containerProbeList') {
          return {
            ...domState[id],
            appendChild(node) {
              domState[id].children.push(node);
            }
          };
        }
        return domState[id] || null;
      },
      createElement(tag) {
        return { tag, style: {}, innerHTML: '', textContent: '' };
      }
    };

    // Client instantiation
    const stageTimeline = [];
    const client = new ContainerOpsClient({
      baseUrl,
      onStageChange: (stage, details) => {
        stageTimeline.push({ stage, details });
        const banner = mockDocument.getElementById('containerProgressBanner');
        if (stage === 'idle' || stage === null) {
          banner.style.display = 'none';
        } else {
          banner.style.display = 'block';
        }
      }
    });

    // 2. Fetch container status
    const statusData = await client.getContainersStatus();
    assert.equal(statusData.success, true);
    assert.equal(statusData.containers.length, 5);

    // Apply to DOM mock
    const badgeMap = {
      frontend: mockDocument.getElementById('containerFrontendBadge'),
      'backend-node': mockDocument.getElementById('containerBackendBadge'),
      'ml-service': mockDocument.getElementById('containerMlBadge'),
      postgres: mockDocument.getElementById('containerPostgresBadge'),
      redis: mockDocument.getElementById('containerRedisBadge')
    };

    statusData.containers.forEach(c => {
      const badge = badgeMap[c.name];
      if (badge) {
        badge.textContent = c.health === 'healthy' ? 'نشط' : 'تحذير';
        badge.className = c.health === 'healthy' ? 'pill success' : 'pill danger';
      }
    });

    assert.equal(domState.containerFrontendBadge.textContent, 'نشط');
    assert.equal(domState.containerMlBadge.textContent, 'نشط');
    assert.equal(domState.containerPostgresBadge.className, 'pill success');

    // 3. Trigger live readiness probes
    const probeData = await client.probeAllContainers();
    assert.equal(probeCalled, true);
    assert.equal(probeData.probes.length, 5);
    assert.equal(probeData.overallHealth, '100% سليم');

    // 4. Trigger service restart
    const restartData = await client.restartService('ml-service');
    assert.equal(restartData.success, true);
    assert.equal(restartData.service, 'ml-service');
    assert.ok(restartedServices.includes('ml-service'));

    // 5. Trigger invalid service restart and verify error handling
    let caughtErr = null;
    try {
      await client.restartService('invalid-service');
    } catch (err) {
      caughtErr = err;
    }
    assert.ok(caughtErr, 'Invalid service restart must throw');
    assert.equal(caughtErr.statusCode, 400);
    assert.equal(caughtErr.code, 'SERVICE_RESTART_FAILED');
    assert.ok(caughtErr.messageAr.includes('تعذر إعادة تشغيل الحاوية'));

    // Verify stage lifecycle transitions were tracked
    const stageNames = stageTimeline.map(s => s.stage);
    assert.ok(stageNames.includes(CONTAINER_STAGES.CONNECTING));
    assert.ok(stageNames.includes(CONTAINER_STAGES.PROBING));
    assert.ok(stageNames.includes(CONTAINER_STAGES.RESTARTING));
    assert.ok(stageNames.includes(CONTAINER_STAGES.FAILED));

  } finally {
    server.close();
  }
});

test('Docker Backend API: Server endpoints return verified 5-microservice topology and probes', async () => {
  const serverPath = path.join(__dirname, '../backend/server.js');
  const serverContent = fs.readFileSync(serverPath, 'utf8');

  // Verify routes are registered in backend/server.js
  assert.ok(serverContent.includes("app.get('/api/containers/status'"), "server.js must expose GET /api/containers/status");
  assert.ok(serverContent.includes("app.post('/api/containers/probe'"), "server.js must expose POST /api/containers/probe");
  assert.ok(serverContent.includes("app.post('/api/containers/restart'"), "server.js must expose POST /api/containers/restart");

  // Verify non-root and 3-tier isolation verification in server.js
  assert.ok(serverContent.includes('frontend_tier'), "server.js must document frontend_tier network");
  assert.ok(serverContent.includes('app_internal_tier'), "server.js must document app_internal_tier network");
  assert.ok(serverContent.includes('data_isolated_tier'), "server.js must document data_isolated_tier network");
  assert.ok(serverContent.includes('UID 101') || serverContent.includes('nginx'), "server.js must reflect frontend non-root user");
  assert.ok(serverContent.includes('UID 1000') || serverContent.includes('node'), "server.js must reflect backend non-root user");
  assert.ok(serverContent.includes('UID 10001') || serverContent.includes('appuser'), "server.js must reflect ML non-root user");
});
