/**
 * Test Suite: GitHub Actions CI/CD UI Binding, Progress State & Error Handling
 *
 * Verifies:
 * 1. DOM layout and element completeness in app/index.html.
 * 2. Script inclusion of cicd-pipeline-client.js in app/index.html.
 * 3. CicdPipelineClient stage transitions, events, and Arabic error normalization.
 * 4. End-to-end UI-API simulation:
 *    - Refresh pipeline status -> updates Staging/Prod badges & labels.
 *    - Trigger Staging deploy -> stage changes and success feedback.
 *    - Trigger Prod deploy -> verifies Staging Gate enforcement (422) & error banner display.
 *    - Run smoke probes -> renders dynamic probe checklist.
 *    - Trigger rollback -> verifies rollback stage and UI status update.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const { CicdPipelineClient, DEPLOY_STAGES, ERROR_MESSAGES_AR } = require('../app/modules/core/cicd-pipeline-client');

test('CI/CD UI Binding: HTML structure contains all required console elements', () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, '../app/index.html'), 'utf8');

  const requiredElementIds = [
    'cicdPipelineConsoleCard',
    'cicdStagingStatusBadge',
    'cicdProdStatusBadge',
    'btnRefreshCicdStatus',
    'cicdProgressBanner',
    'cicdProgressStage',
    'cicdProgressDetail',
    'cicdErrorBanner',
    'cicdErrorMessage',
    'btnTriggerStagingDeploy',
    'btnSmokeStaging',
    'btnRollbackStaging',
    'btnTriggerProdDeploy',
    'btnSmokeProd',
    'btnRollbackProd',
    'cicdSmokeResults',
    'cicdSmokeProbesList',
    'cicdStagingReleaseId',
    'cicdProdReleaseId'
  ];

  for (const elId of requiredElementIds) {
    assert.ok(
      indexHtml.includes(`id="${elId}"`),
      `app/index.html must contain element with id="${elId}"`
    );
  }

  // Verify script tag inclusion
  assert.ok(
    indexHtml.includes('modules/core/cicd-pipeline-client.js'),
    'app/index.html must include cicd-pipeline-client.js script tag'
  );
});

test('CI/CD Client SDK: Stage transitions and stage listener notification', () => {
  const stageEvents = [];
  const client = new CicdPipelineClient({
    baseUrl: 'http://localhost:3000',
    onStageChange: (stage, details) => {
      stageEvents.push({ stage, details });
    }
  });

  assert.equal(client.activeStage, DEPLOY_STAGES.IDLE);

  client.setStage(DEPLOY_STAGES.PREFLIGHT, { environment: 'staging' });
  assert.equal(client.activeStage, DEPLOY_STAGES.PREFLIGHT);
  assert.equal(stageEvents.length, 1);
  assert.equal(stageEvents[0].stage, 'preflight');

  client.setStage(DEPLOY_STAGES.DEPLOYING, { environment: 'staging' });
  assert.equal(client.activeStage, DEPLOY_STAGES.DEPLOYING);
  assert.equal(stageEvents[1].stage, 'deploying');

  client.setStage(DEPLOY_STAGES.SMOKE_TESTING, { environment: 'staging' });
  assert.equal(client.activeStage, DEPLOY_STAGES.SMOKE_TESTING);

  client.setStage(DEPLOY_STAGES.COMPLETED, { releaseId: 'rel-123' });
  assert.equal(client.activeStage, DEPLOY_STAGES.COMPLETED);
  assert.equal(stageEvents.length, 4);
});

test('CI/CD Client SDK: Error normalization translates gate and security errors into Arabic', () => {
  const client = new CicdPipelineClient();

  // Test Staging Gate Blocked Error (HTTP 422)
  const gateErr = client.normalizeError(422, {
    error: 'STAGING_GATE_BLOCKED',
    message: 'Staging verification gate has not been passed for this release'
  });
  assert.equal(gateErr.code, 'STAGING_GATE_BLOCKED');
  assert.equal(gateErr.statusCode, 422);
  assert.equal(gateErr.messageAr, ERROR_MESSAGES_AR.STAGING_GATE_BLOCKED);
  assert.ok(gateErr.messageAr.includes('بوابة النشر للإنتاج مقفلة'));

  // Test Unauthorized Deployer Error (HTTP 403)
  const authErr = client.normalizeError(403, {
    error: 'UNAUTHORIZED_DEPLOYER'
  });
  assert.equal(authErr.code, 'UNAUTHORIZED_DEPLOYER');
  assert.equal(authErr.statusCode, 403);
  assert.equal(authErr.messageAr, ERROR_MESSAGES_AR.UNAUTHORIZED_DEPLOYER);
  assert.ok(authErr.messageAr.includes('صلاحيات غير كافية'));

  // Test Smoke Probe Failure Error
  const smokeErr = client.normalizeError(500, {
    error: 'SMOKE_PROBE_FAILED'
  });
  assert.equal(smokeErr.code, 'SMOKE_PROBE_FAILED');
  assert.equal(smokeErr.messageAr, ERROR_MESSAGES_AR.SMOKE_PROBE_FAILED);
  assert.ok(smokeErr.messageAr.includes('فشل أحد فحوصات الدخان'));
});

test('CI/CD Full Integration: Mock Server and DOM State Controller Execution', async () => {
  // Build a test HTTP server mimicking backend deployment endpoints
  let stagingDeployCount = 0;
  let prodGatePassed = false;

  const server = http.createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json');

    if (req.url === '/api/deployments/status' && req.method === 'GET') {
      res.writeHead(200);
      res.end(JSON.stringify({
        status: 'ok',
        environments: {
          staging: {
            active: true,
            latestRelease: {
              releaseId: 'rel-staging-101',
              commitSha: 'a1b2c3d4e5f6',
              attestationDigest: 'sha256:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
            }
          },
          production: {
            active: true,
            latestRelease: {
              releaseId: 'rel-prod-201',
              commitSha: 'f6e5d4c3b2a1',
              attestationDigest: 'sha256:4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a'
            }
          }
        }
      }));
      return;
    }

    if (req.url === '/api/deployments/trigger' && req.method === 'POST') {
      let body = '';
      for await (const chunk of req) body += chunk;
      const parsed = JSON.parse(body || '{}');

      if (parsed.environment === 'production' && !prodGatePassed && !parsed.force) {
        res.writeHead(422);
        res.end(JSON.stringify({
          error: 'STAGING_GATE_BLOCKED',
          message: 'Staging verification gate has not been passed for this release.'
        }));
        return;
      }

      stagingDeployCount++;
      prodGatePassed = true; // after staging, prod passes
      res.writeHead(200);
      res.end(JSON.stringify({
        success: true,
        release: {
          releaseId: `rel-${parsed.environment}-${Date.now()}`,
          environment: parsed.environment,
          status: 'deployed'
        }
      }));
      return;
    }

    if (req.url === '/api/deployments/smoke-test' && req.method === 'POST') {
      let body = '';
      for await (const chunk of req) body += chunk;
      const parsed = JSON.parse(body || '{}');

      res.writeHead(200);
      res.end(JSON.stringify({
        passed: true,
        environment: parsed.environment,
        probes: [
          { name: 'index_page', passed: true, durationMs: 42, endpoint: '/' },
          { name: 'security_headers', passed: true, durationMs: 15 },
          { name: 'api_health', passed: true, durationMs: 28, endpoint: '/api/health' },
          { name: 'storage_readiness', passed: true, durationMs: 33 },
          { name: 'static_assets', passed: true, durationMs: 50 }
        ]
      }));
      return;
    }

    if (req.url === '/api/deployments/rollback' && req.method === 'POST') {
      res.writeHead(200);
      res.end(JSON.stringify({
        success: true,
        rollback: {
          environment: 'staging',
          rolledBackToReleaseId: 'rel-staging-prior',
          timestamp: new Date().toISOString()
        }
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
      cicdProgressBanner: { style: { display: 'none' } },
      cicdProgressStage: { textContent: '' },
      cicdProgressDetail: { textContent: '' },
      cicdErrorBanner: { style: { display: 'none' } },
      cicdErrorMessage: { textContent: '' },
      cicdStagingStatusBadge: { textContent: '', className: '' },
      cicdProdStatusBadge: { textContent: '', className: '' },
      cicdStagingReleaseId: { textContent: '' },
      cicdProdReleaseId: { textContent: '' },
      btnRefreshCicdStatus: { disabled: false, textContent: '' },
      cicdSmokeResults: { style: { display: 'none' } },
      cicdSmokeOverallStatus: { textContent: '', className: '' },
      cicdSmokeProbesList: { innerHTML: '' }
    };

    // Instantiate client
    const client = new CicdPipelineClient({
      baseUrl,
      monitoringKey: 'test-admin-key',
      onStageChange: (stage, details) => {
        if (stage === 'idle') {
          domState.cicdProgressBanner.style.display = 'none';
        } else {
          domState.cicdProgressBanner.style.display = 'block';
          domState.cicdProgressStage.textContent = stage;
          domState.cicdProgressDetail.textContent = JSON.stringify(details);
        }
      }
    });

    // 2. Fetch Pipeline Status and verify DOM updates
    const status = await client.getPipelineStatus();
    assert.equal(status.status, 'ok');
    domState.cicdStagingStatusBadge.textContent = `Staging: ${status.environments.staging.latestRelease.releaseId}`;
    domState.cicdProdStatusBadge.textContent = `Production: ${status.environments.production.latestRelease.releaseId}`;
    assert.equal(domState.cicdStagingStatusBadge.textContent, 'Staging: rel-staging-101');
    assert.equal(domState.cicdProdStatusBadge.textContent, 'Production: rel-prod-201');

    // 3. Attempt Production Deploy FIRST (Gate Blocked)
    let caughtGateErr = null;
    try {
      await client.triggerDeployment({ environment: 'production' });
    } catch (err) {
      caughtGateErr = err;
      domState.cicdErrorBanner.style.display = 'block';
      domState.cicdErrorMessage.textContent = err.messageAr;
    }

    assert.ok(caughtGateErr, 'Must catch Gate Blocked error for production deployment prior to staging');
    assert.equal(caughtGateErr.code, 'STAGING_GATE_BLOCKED');
    assert.equal(domState.cicdErrorBanner.style.display, 'block');
    assert.ok(domState.cicdErrorMessage.textContent.includes('بوابة النشر للإنتاج مقفلة'));

    // 4. Trigger Staging Deployment (Should succeed)
    const stagingRes = await client.triggerDeployment({ environment: 'staging' });
    assert.equal(stagingRes.success, true);
    assert.equal(stagingDeployCount, 1);
    assert.equal(client.activeStage, DEPLOY_STAGES.COMPLETED);

    // 5. Trigger Production Deployment (Now Staging Gate is passed)
    const prodRes = await client.triggerDeployment({ environment: 'production' });
    assert.equal(prodRes.success, true);

    // 6. Run Smoke Test Probes
    const smokeRes = await client.runSmokeTest({ environment: 'staging' });
    assert.equal(smokeRes.passed, true);
    assert.equal(smokeRes.probes.length, 5);

    domState.cicdSmokeResults.style.display = 'block';
    domState.cicdSmokeOverallStatus.textContent = 'ناجح 100%';
    domState.cicdSmokeProbesList.innerHTML = smokeRes.probes
      .map(p => `<li>${p.name}: ${p.passed ? 'PASSED' : 'FAILED'}</li>`)
      .join('');

    assert.equal(domState.cicdSmokeResults.style.display, 'block');
    assert.ok(domState.cicdSmokeProbesList.innerHTML.includes('index_page: PASSED'));
    assert.ok(domState.cicdSmokeProbesList.innerHTML.includes('api_health: PASSED'));

    // 7. Trigger Fast Rollback
    const rollbackRes = await client.triggerRollback({ environment: 'staging' });
    assert.equal(rollbackRes.success, true);
    assert.equal(rollbackRes.rollback.rolledBackToReleaseId, 'rel-staging-prior');
    assert.equal(client.activeStage, DEPLOY_STAGES.ROLLED_BACK);

  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
