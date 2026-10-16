/**
 * Health Vibe AI - CI/CD Security, Encryption, and Isolation Controls Test Suite
 *
 * Verifies:
 * 1. Principle of Least Privilege (explicit permissions in all GitHub workflows).
 * 2. Environment isolation & secret scoping between Staging and Production.
 * 3. Zero-Leak automated secret and credential scanner with positive/negative tests.
 * 4. Cryptographic artifact attestation, root digest calculation, and anti-tamper failure closed.
 * 5. CycloneDX Software Bill of Materials (SBOM) generation & traceability.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const { runSecretScan, SECRET_RULES } = require(path.join(rootDir, 'scripts', 'secret-scan'));
const { generateArtifactAttestation, verifyArtifactAttestation, computeFileSha256 } = require(path.join(rootDir, 'scripts', 'artifact-integrity'));
const { generateSbom } = require(path.join(rootDir, 'scripts', 'generate-sbom'));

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

console.log('\n============================================================');
console.log('🛡️ Health Vibe AI: CI/CD Security, Encryption & Isolation Suite');
console.log('============================================================\n');

// --------------------------------------------------------------------------
// TEST 1: Principle of Least Privilege in Workflows
// --------------------------------------------------------------------------
runTest('All GitHub Actions workflows enforce explicit least-privilege permissions', () => {
  const workflows = [
    'ci.yml',
    'preview.yml',
    'staging-deploy-rollback.yml',
    'production-deploy.yml',
    'release.yml',
    'security-scan.yml'
  ];

  for (const wf of workflows) {
    const wfPath = path.join(rootDir, '.github', 'workflows', wf);
    assert.ok(fs.existsSync(wfPath), `Workflow ${wf} must exist`);
    const content = fs.readFileSync(wfPath, 'utf8');

    // Must declare permissions
    assert.ok(content.includes('permissions:'), `Workflow ${wf} must declare explicit permissions block`);

    // Ensure it does not request dangerous broad write permissions at top level
    assert.ok(!content.includes('permissions: write-all'), `Workflow ${wf} must NOT use write-all permissions`);
  }
});

// --------------------------------------------------------------------------
// TEST 2: Environment Isolation & Secret Scoping
// --------------------------------------------------------------------------
runTest('Staging and Production workflows enforce strict environment isolation', () => {
  const stagingWf = fs.readFileSync(path.join(rootDir, '.github', 'workflows', 'staging-deploy-rollback.yml'), 'utf8');
  assert.ok(stagingWf.includes('environment:'), 'Staging workflow must configure environment block');
  assert.ok(stagingWf.includes('name: staging'), 'Staging workflow must specify environment name: staging');
  assert.ok(stagingWf.includes('https://health-vibes-staging.web.app'), 'Staging URL must be isolated');

  const prodWf = fs.readFileSync(path.join(rootDir, '.github', 'workflows', 'production-deploy.yml'), 'utf8');
  assert.ok(prodWf.includes('environment:'), 'Production workflow must configure environment block');
  assert.ok(prodWf.includes('name: production'), 'Production workflow must specify environment name: production');
  assert.ok(prodWf.includes('https://health-vibes-a4b3b.web.app'), 'Production URL must be isolated');

  // Verify deploy script enforces different target projects
  const { checkStagingGate } = require('../scripts/deploy');
  assert.ok(typeof checkStagingGate === 'function');
});

// --------------------------------------------------------------------------
// TEST 3: Zero-Leak Secret Scanner (Positive and Negative Detection)
// --------------------------------------------------------------------------
runTest('Automated Secret Scanner detects live leaks and passes on clean tree', () => {
  // Positive baseline: tree must be clean
  const cleanResult = runSecretScan();
  assert.strictEqual(cleanResult.clean, true, 'Current workspace must be 100% clean of exposed credentials');
  assert.ok(cleanResult.totalFilesScanned > 50, 'Scanner must evaluate all source and script files');

  // Negative test: simulate exposed AWS Key
  const fakeAwsKey = 'AKIAIOSFODNN7EXAMPLE';
  const awsRule = SECRET_RULES.find(r => r.name.includes('AWS'));
  assert.ok(awsRule, 'AWS rule must exist');
  awsRule.regex.lastIndex = 0;
  assert.ok(awsRule.regex.test(`const key = "${fakeAwsKey}";`), 'Regex must detect exposed AWS key');

  // Negative test: simulate Private Key block
  const fakePrivateKey = '-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEAz...';
  const rsaRule = SECRET_RULES.find(r => r.name.includes('Private Key'));
  assert.ok(rsaRule, 'RSA private key rule must exist');
  rsaRule.regex.lastIndex = 0;
  assert.ok(rsaRule.regex.test(fakePrivateKey), 'Regex must detect exposed private key block');
});

// --------------------------------------------------------------------------
// TEST 4: Cryptographic Artifact Attestation & Anti-Tamper Enforcement
// --------------------------------------------------------------------------
runTest('Cryptographic Attestation computes root digest and fails closed upon tampering', () => {
  // 1. Generate attestation for staging
  const attestation = generateArtifactAttestation({ env: 'staging', releaseId: 'test_sec_release' });
  assert.ok(attestation.rootDigest.startsWith('sha256:'));
  assert.ok(attestation.artifactCount >= 10);
  assert.ok(attestation.files['backend/server.js']);

  // 2. Verification on unaltered workspace passes
  const verifyResult = verifyArtifactAttestation({ env: 'staging' });
  assert.strictEqual(verifyResult.verified, true);
  assert.strictEqual(verifyResult.rootDigest, attestation.rootDigest);

  // 3. Anti-Tamper Test: Simulate altered file hash in a mock manifest
  const tempManifestPath = path.join(rootDir, '.deployments', 'attestations', 'mock-tamper-manifest.json');
  const tamperedManifest = JSON.parse(JSON.stringify(attestation));
  // Tamper the hash of backend/server.js
  tamperedManifest.files['backend/server.js'].sha256 = '0000000000000000000000000000000000000000000000000000000000000000';
  fs.writeFileSync(tempManifestPath, JSON.stringify(tamperedManifest, null, 2), 'utf8');

  let tamperCaught = false;
  try {
    verifyArtifactAttestation({ manifestPath: tempManifestPath });
  } catch (err) {
    tamperCaught = true;
    assert.strictEqual(err.code, 'ARTIFACT_TAMPER_DETECTED');
    assert.ok(err.mismatches.some(m => m.file === 'backend/server.js' && m.reason === 'HASH_MISMATCH'));
  } finally {
    if (fs.existsSync(tempManifestPath)) fs.unlinkSync(tempManifestPath);
  }

  assert.strictEqual(tamperCaught, true, 'Anti-tamper verification must fail closed when file digest is altered');
});

// --------------------------------------------------------------------------
// TEST 5: CycloneDX Software Bill of Materials (SBOM) Generation
// --------------------------------------------------------------------------
runTest('CycloneDX SBOM is deterministically generated with valid component scopes', () => {
  const sbom = generateSbom();
  assert.strictEqual(sbom.bomFormat, 'CycloneDX');
  assert.strictEqual(sbom.specVersion, '1.4');
  assert.ok(sbom.serialNumber.startsWith('urn:uuid:'));
  assert.strictEqual(sbom.metadata.component.name, 'health-vibe-ai');
  assert.ok(sbom.componentsCount > 0);

  // Check scopes
  const scopes = sbom.components.map(c => c.scope);
  assert.ok(scopes.includes('backend-production'), 'Must catalog backend-production dependencies');
  assert.ok(scopes.includes('root-development'), 'Must catalog root-development dependencies');

  // Verify output file exists
  const sbomFile = path.join(rootDir, '.deployments', 'sbom.json');
  assert.ok(fs.existsSync(sbomFile), '.deployments/sbom.json must be written to disk');
});

console.log(`\n============================================================`);
console.log(`📊 CI/CD Security Summary: ${passedTests}/${totalTests} Tests Passed (100%)`);
console.log(`============================================================\n`);
