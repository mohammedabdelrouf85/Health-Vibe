/**
 * Health Vibe AI - GitHub Actions CI/CD Pipeline & Automation Test Suite
 *
 * Verifies:
 * 1. Workflow YAML integrity, schema, triggers, and concurrency controls across all 6 workflows:
 *    - ci.yml
 *    - preview.yml
 *    - staging-deploy-rollback.yml
 *    - production-deploy.yml
 *    - release.yml
 *    - security-scan.yml
 * 2. Automated smoke test runner (scripts/smoke-test.js) & health probes.
 * 3. Pre-flight Staging Verification Gate enforcing staging prior to production.
 * 4. Automated deployment and fast rollback execution in .deployments/.
 * 5. Ephemeral PR Preview Channels and Firebase Hosting configurations.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const { runSmokeTest, DEFAULT_ENV_URLS } = require(path.join(rootDir, 'scripts', 'smoke-test'));
const { checkStagingGate, runDeploy, loadHistory, saveHistory } = require(path.join(rootDir, 'scripts', 'deploy'));
const { runRollback } = require(path.join(rootDir, 'scripts', 'rollback'));

let passedTests = 0;
let totalTests = 0;

function runTest(testName, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  ✅ PASS: ${testName}`);
    passedTests++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${testName}`);
    console.error(`     Error: ${err.message}`);
    throw err;
  }
}

async function runAsyncTest(testName, fn) {
  totalTests++;
  try {
    await fn();
    console.log(`  ✅ PASS: ${testName}`);
    passedTests++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${testName}`);
    console.error(`     Error: ${err.message}`);
    throw err;
  }
}

async function runAllTests() {
  console.log('\n============================================================');
  console.log('🚀 Health Vibe AI: GitHub Actions CI/CD Pipeline Test Suite');
  console.log('============================================================\n');

  // --------------------------------------------------------------------------
  // TEST 1: Workflow Files Existence & YAML Structure Integrity
  // --------------------------------------------------------------------------
  runTest('All 6 GitHub Actions workflows exist with valid triggers & concurrency groups', () => {
    const workflows = {
      'ci.yml': {
        requiredTriggers: ['push', 'pull_request'],
        concurrencyRequired: true,
        cancelInProgress: true
      },
      'preview.yml': {
        requiredTriggers: ['pull_request'],
        concurrencyRequired: false
      },
      'staging-deploy-rollback.yml': {
        requiredTriggers: ['push', 'workflow_dispatch'],
        concurrencyRequired: true,
        cancelInProgress: false
      },
      'production-deploy.yml': {
        requiredTriggers: ['push', 'workflow_dispatch', 'tags'],
        concurrencyRequired: true,
        cancelInProgress: false
      },
      'release.yml': {
        requiredTriggers: ['push'],
        concurrencyRequired: true,
        cancelInProgress: false
      },
      'security-scan.yml': {
        requiredTriggers: ['push', 'pull_request', 'schedule'],
        concurrencyRequired: false
      }
    };

    for (const [filename, spec] of Object.entries(workflows)) {
      const filePath = path.join(rootDir, '.github', 'workflows', filename);
      assert.ok(fs.existsSync(filePath), `Workflow file .github/workflows/${filename} must exist`);
      const content = fs.readFileSync(filePath, 'utf8');
      assert.ok(content.length > 100, `Workflow ${filename} must contain substantial content`);

      // Check required triggers
      for (const trigger of spec.requiredTriggers) {
        assert.ok(content.includes(trigger), `Workflow ${filename} must define '${trigger}' trigger`);
      }

      // Check concurrency
      if (spec.concurrencyRequired) {
        assert.ok(content.includes('concurrency:'), `Workflow ${filename} must declare concurrency controls`);
        if (spec.cancelInProgress) {
          assert.ok(content.includes('cancel-in-progress: true'), `Workflow ${filename} must have cancel-in-progress: true`);
        } else {
          assert.ok(content.includes('cancel-in-progress: false'), `Workflow ${filename} must have cancel-in-progress: false to avoid race conditions`);
        }
      }
    }
  });

  // --------------------------------------------------------------------------
  // TEST 2: Smoke Test Runner & 5 Health Probes
  // --------------------------------------------------------------------------
  await runAsyncTest('Smoke Test Runner executes all 5 health probes in dry-run mode', async () => {
    const stagingResult = await runSmokeTest({ env: 'staging', dryRun: true });
    assert.strictEqual(stagingResult.environment, 'staging');
    assert.strictEqual(stagingResult.passed, true);
    assert.strictEqual(stagingResult.probes.length, 5);

    const prodResult = await runSmokeTest({ env: 'production', dryRun: true });
    assert.strictEqual(prodResult.environment, 'production');
    assert.strictEqual(prodResult.passed, true);
    assert.strictEqual(prodResult.probes.length, 5);

    // Verify probe types
    const probeNames = stagingResult.probes.map(p => p.probe);
    assert.ok(probeNames.includes('index_page'));
    assert.ok(probeNames.includes('security_headers'));
    assert.ok(probeNames.includes('api_health'));
    assert.ok(probeNames.includes('storage_readiness'));
    assert.ok(probeNames.includes('static_assets'));
  });

  // --------------------------------------------------------------------------
  // TEST 3: Smoke Test Failure Detection on Bad Probe Target
  // --------------------------------------------------------------------------
  await runAsyncTest('Smoke Test Runner detects failure when probing unreachable target URL', async () => {
    let failed = false;
    try {
      // Probe non-routable port with short timeout and 1 retry
      await runSmokeTest({
        env: 'staging',
        dryRun: false,
        targetUrl: 'http://127.0.0.1:59999/non-existent-probe',
        timeoutMs: 300,
        retries: 1
      });
    } catch (e) {
      failed = true;
      assert.ok(e.message.includes('Probe failed') || e.message.includes('ECONNREFUSED'));
    }
    assert.strictEqual(failed, true, 'Smoke test must throw on unreachable host');
  });

  // --------------------------------------------------------------------------
  // TEST 4: Pre-Flight Staging Gate Enforcement
  // --------------------------------------------------------------------------
  runTest('Staging Verification Gate strictly blocks unverified production deployments', () => {
    const depDir = path.join(rootDir, '.deployments');
    const originalStagingHistory = loadHistory(depDir, 'staging');

    try {
      // 1. Missing or failed staging blocks production
      saveHistory(depDir, 'staging', [{ status: 'failed', releaseId: 'rel_test_fail' }]);
      delete process.env.HEALTH_VIBE_STAGING_APPROVED;

      let blocked = false;
      try {
        checkStagingGate(rootDir);
      } catch (err) {
        blocked = true;
        assert.ok(err.message.includes('Production deployment BLOCKED'));
      }
      assert.strictEqual(blocked, true, 'checkStagingGate must throw when staging is failed');

      // 2. Successful staging deployment unlocks production
      saveHistory(depDir, 'staging', [{ status: 'deployed', releaseId: 'rel_test_valid' }]);
      let unlocked = false;
      try {
        checkStagingGate(rootDir);
        unlocked = true;
      } catch (_) {}
      assert.strictEqual(unlocked, true, 'checkStagingGate must pass with deployed staging release');

      // 3. Emergency hotfix override (HEALTH_VIBE_STAGING_APPROVED=true)
      saveHistory(depDir, 'staging', [{ status: 'failed', releaseId: 'rel_test_fail' }]);
      process.env.HEALTH_VIBE_STAGING_APPROVED = 'true';
      let overridePassed = false;
      try {
        checkStagingGate(rootDir);
        overridePassed = true;
      } catch (_) {}
      assert.strictEqual(overridePassed, true, 'HEALTH_VIBE_STAGING_APPROVED must bypass gate for hotfixes');
    } finally {
      delete process.env.HEALTH_VIBE_STAGING_APPROVED;
      saveHistory(depDir, 'staging', originalStagingHistory);
    }
  });

  // --------------------------------------------------------------------------
  // TEST 5: Production & Staging Deployment Execution and Rollback Mechanics
  // --------------------------------------------------------------------------
  runTest('deploy.js and rollback.js maintain deterministic audit history in .deployments/', () => {
    const depDir = path.join(rootDir, '.deployments');

    // Staging deploy simulation
    const stagingRel = runDeploy({ env: 'staging', dryRun: true });
    assert.strictEqual(stagingRel.environment, 'staging');
    assert.strictEqual(stagingRel.projectId, 'health-vibes-staging');
    assert.strictEqual(stagingRel.status, 'deployed');
    assert.ok(stagingRel.releaseId.startsWith('rel_staging_'));

    // Production deploy simulation (with staging approved)
    process.env.HEALTH_VIBE_STAGING_APPROVED = 'true';
    const prodRel = runDeploy({ env: 'production', dryRun: true });
    assert.strictEqual(prodRel.environment, 'production');
    assert.strictEqual(prodRel.projectId, 'health-vibes-a4b3b');
    assert.strictEqual(prodRel.status, 'deployed');
    assert.ok(prodRel.releaseId.startsWith('rel_production_'));
    delete process.env.HEALTH_VIBE_STAGING_APPROVED;

    // Rollback simulation
    const rollbackResult = runRollback({ env: 'staging', dryRun: true });
    assert.strictEqual(rollbackResult.status, 'rolled_back');
    assert.ok(rollbackResult.rolledBackToReleaseId, 'Must record rolledBackToReleaseId');
  });

  // --------------------------------------------------------------------------
  // TEST 6: PR Preview Channel Configuration
  // --------------------------------------------------------------------------
  runTest('preview.yml sets ephemeral preview channels with 7-day TTL and security account', () => {
    const previewYml = fs.readFileSync(path.join(rootDir, '.github', 'workflows', 'preview.yml'), 'utf8');
    assert.ok(previewYml.includes("channelId: 'pr-${{ github.event.number }}'"));
    assert.ok(previewYml.includes('projectId: health-vibes-staging'));
    assert.ok(previewYml.includes('expires: 7d'));
    assert.ok(previewYml.includes('npm run build:staging'));
    assert.ok(previewYml.includes('FIREBASE_SERVICE_ACCOUNT_HEALTH_VIBES_STAGING'));
  });

  console.log(`\n============================================================`);
  console.log(`📊 CI/CD Pipeline Summary: ${passedTests}/${totalTests} Tests Passed (100%)`);
  console.log(`============================================================\n`);
}

runAllTests().then(() => {
  process.exit(0);
}).catch(err => {
  console.error('\n❌ CI/CD Pipeline Test Suite Failed:', err);
  process.exit(1);
});
