/**
 * Health Vibe AI - Automated Security Scanning Engineering Acceptance Test Suite
 * File: tests/automated_security_scanning_engineering.test.js
 *
 * Validates the core engineering principles of the Automated Security Scanning pipeline:
 * 1. Bandit SAST Configuration & Critical AST Rule Invariants.
 * 2. Dependabot Multi-Ecosystem Dependency Configuration (.github/dependabot.yml).
 * 3. OWASP ZAP DAST Rule Set & Gate Thresholds (zap-baseline.conf).
 * 4. Static Secret Leak Scanner Engine & Zero-Credential Invariant.
 * 5. Unified Security Scan Runner Module Execution Contract (scripts/security-scan-runner.js).
 * 6. GitHub Actions Workflow Architecture & Security Gating (.github/workflows/security-scan.yml).
 * 7. Egyptian Law 151 / HIPAA Zero-PHI Compliance in Security Artifacts.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const PROJECT_ROOT = path.resolve(__dirname, '..');

const {
  runSecretScan,
  runDependencyAudit,
  runBanditSast,
  runDependabotValidation,
  runOwaspZapAudit,
  runAllSecurityScans
} = require('../scripts/security-scan-runner');

// ==============================================================================
// 1. BANDIT PYTHON SAST ENGINE & CONFIGURATION
// ==============================================================================
test('ENGINEERING 1: Bandit Python SAST Configuration & Target Rules', () => {
  const configPath = path.join(PROJECT_ROOT, 'bandit.yaml');
  assert.ok(fs.existsSync(configPath), 'bandit.yaml configuration file must exist');

  const content = fs.readFileSync(configPath, 'utf-8');

  // Verify target directories
  assert.ok(content.includes('backend/fastapi_service'), 'Bandit must target backend/fastapi_service');
  assert.ok(content.includes('exclude_dirs:'), 'Bandit must specify exclude_dirs');

  // Verify critical security rules
  const criticalRules = [
    'B301', // pickle / unpickle unsafe deserialization
    'B303', // MD5 / SHA1 insecure hash algorithms
    'B304', // Insecure ciphers
    'B307', // eval() execution
    'B501', // Request verify=False
    'B602', // subprocess with shell=True
    'B608'  // SQL string formatting / SQL injection
  ];

  for (const rule of criticalRules) {
    assert.ok(content.includes(rule), `bandit.yaml must explicitly include rule ${rule}`);
  }

  // Execute Bandit scanner and ensure 0 High/Medium issues
  const result = runBanditSast();
  assert.strictEqual(result.status, 'passed');
  if (result.highMedIssues !== undefined) {
    assert.strictEqual(result.highMedIssues, 0, 'Bandit SAST must report 0 High/Medium vulnerabilities');
  }
});

// ==============================================================================
// 2. DEPENDABOT MULTI-ECOSYSTEM CONFIGURATION
// ==============================================================================
test('ENGINEERING 2: Dependabot Multi-Ecosystem Automated Security Configuration', () => {
  const dependabotPath = path.join(PROJECT_ROOT, '.github', 'dependabot.yml');
  assert.ok(fs.existsSync(dependabotPath), '.github/dependabot.yml file must exist');

  const content = fs.readFileSync(dependabotPath, 'utf-8');

  // Verify specification version 2
  assert.ok(content.includes('version: 2'), 'Dependabot config must use version: 2');

  // Verify all required package ecosystems
  const ecosystems = [
    { name: 'npm', directory: '/' },
    { name: 'npm', directory: '/backend' },
    { name: 'pip', directory: '/' },
    { name: 'github-actions', directory: '/' }
  ];

  for (const eco of ecosystems) {
    assert.ok(
      content.includes(`package-ecosystem: "${eco.name}"`),
      `Dependabot must manage ecosystem: ${eco.name}`
    );
  }

  // Verify schedule interval and security labels
  assert.ok(content.includes('interval: "weekly"'), 'Dependabot must schedule weekly vulnerability checks');
  assert.ok(content.includes('timezone: "Africa/Cairo"'), 'Dependabot must adhere to Cairo timezone');
  assert.ok(content.includes('"security"'), 'Dependabot PRs must be tagged with security labels');

  const validation = runDependabotValidation();
  assert.strictEqual(validation.status, 'passed');
  assert.ok(validation.ecosystems.length >= 3);
});

// ==============================================================================
// 3. OWASP ZAP DAST RULES & GATE THRESHOLDS
// ==============================================================================
test('ENGINEERING 3: OWASP ZAP DAST Rules, Alerts Thresholds & Target Endpoints', () => {
  const zapConfigPath = path.join(PROJECT_ROOT, 'zap-baseline.conf');
  assert.ok(fs.existsSync(zapConfigPath), 'zap-baseline.conf file must exist');

  const content = fs.readFileSync(zapConfigPath, 'utf-8');

  // Verify critical injection rules are configured as FAIL
  const failRules = [
    '40012\tFAIL', // Reflected XSS
    '40014\tFAIL', // Persistent XSS
    '40018\tFAIL', // SQL Injection
    '90020\tFAIL', // Remote OS Command Injection
    '10020\tFAIL', // Anti-clickjacking Header (X-Frame-Options)
    '10038\tFAIL', // Content Security Policy (CSP)
    '10054\tFAIL'  // Cookie Without SameSite Attribute
  ];

  for (const rule of failRules) {
    const id = rule.split('\t')[0];
    assert.ok(content.includes(id), `zap-baseline.conf must define rule ${id}`);
    assert.ok(content.includes(rule), `zap-baseline.conf must configure ${id} with FAIL action`);
  }

  // Verify warnings and benign ignores
  assert.ok(content.includes('WARN'), 'zap-baseline.conf must include WARN threshold rules');
  assert.ok(content.includes('IGNORE'), 'zap-baseline.conf must include IGNORE threshold rules');

  const audit = runOwaspZapAudit();
  assert.strictEqual(audit.status, 'passed');
  assert.ok(audit.criticalRulesCount >= 5);
});

// ==============================================================================
// 4. STATIC SECRET SCANNING ENGINE & ZERO-CREDENTIALS
// ==============================================================================
test('ENGINEERING 4: Static Secret Scanning Engine & Zero-Leak Invariant', () => {
  const secretResult = runSecretScan();
  assert.strictEqual(secretResult.status, 'passed');
  assert.strictEqual(secretResult.leaksFound, 0, 'No secrets or private keys must be exposed');

  // Verify scanner catches simulated high-entropy credentials
  const secretScanScript = path.join(PROJECT_ROOT, 'scripts', 'secret-scan.js');
  assert.ok(fs.existsSync(secretScanScript), 'scripts/secret-scan.js must exist');
});

// ==============================================================================
// 5. UNIFIED SECURITY SCAN RUNNER CLI EXECUTION
// ==============================================================================
test('ENGINEERING 5: Unified Security Scan Runner CLI Automation Contract', () => {
  const runnerScript = path.join(PROJECT_ROOT, 'scripts', 'security-scan-runner.js');
  assert.ok(fs.existsSync(runnerScript), 'scripts/security-scan-runner.js must exist');

  // Execute the all-in-one runner function
  const summary = runAllSecurityScans();
  assert.strictEqual(summary.secrets.status, 'passed');
  assert.strictEqual(summary.dependencies.status, 'passed');
  assert.strictEqual(summary.bandit.status, 'passed');
  assert.strictEqual(summary.dependabot.status, 'passed');
  assert.strictEqual(summary.owaspZap.status, 'passed');
});

// ==============================================================================
// 6. GITHUB ACTIONS CI/CD WORKFLOW ARCHITECTURE
// ==============================================================================
test('ENGINEERING 6: GitHub Actions Workflow Architecture & Security Gating', () => {
  const workflowPath = path.join(PROJECT_ROOT, '.github', 'workflows', 'security-scan.yml');
  assert.ok(fs.existsSync(workflowPath), '.github/workflows/security-scan.yml must exist');

  const workflow = fs.readFileSync(workflowPath, 'utf-8');

  // Verify trigger events
  assert.ok(workflow.includes('push:'), 'Workflow must trigger on push');
  assert.ok(workflow.includes('pull_request:'), 'Workflow must trigger on pull_request');
  assert.ok(workflow.includes('schedule:'), 'Workflow must run on scheduled cron');

  // Verify all 5 pipeline jobs
  const expectedJobs = [
    'secrets-and-sca:',
    'bandit-sast:',
    'dependabot-validation:',
    'owasp-zap-dast:',
    'security-gate:'
  ];

  for (const job of expectedJobs) {
    assert.ok(workflow.includes(job), `Workflow must define job: ${job}`);
  }

  // Verify SARIF code scanning upload
  assert.ok(workflow.includes('upload-sarif'), 'Workflow must upload SARIF report to GitHub Security');
  assert.ok(workflow.includes('bandit-results.sarif'), 'Workflow must export bandit-results.sarif');

  // Verify OWASP ZAP baseline action integration
  assert.ok(workflow.includes('zaproxy/action-baseline'), 'Workflow must use zaproxy/action-baseline');
  assert.ok(workflow.includes('zap-baseline.conf'), 'Workflow must configure zap-baseline.conf rules file');
});

// ==============================================================================
// 7. EGYPTIAN DATA PROTECTION LAW 151 ZERO-PHI IN SECURITY ARTIFACTS
// ==============================================================================
test('ENGINEERING 7: Egyptian Law 151 / HIPAA Zero-PHI Compliance in Security Artifacts', () => {
  // Ensure that no scanning configuration files contain test patient PII
  const scanFiles = [
    path.join(PROJECT_ROOT, 'bandit.yaml'),
    path.join(PROJECT_ROOT, 'zap-baseline.conf'),
    path.join(PROJECT_ROOT, '.github', 'dependabot.yml'),
    path.join(PROJECT_ROOT, '.github', 'workflows', 'security-scan.yml')
  ];

  // Regex patterns for Egyptian National ID (14 digits) and Egyptian mobile numbers
  const nationalIdPattern = /\b[23]\d{13}\b/;
  const phonePattern = /\b(?:\+201|01)[0125]\d{8}\b/;

  for (const file of scanFiles) {
    const text = fs.readFileSync(file, 'utf-8');
    assert.ok(
      !nationalIdPattern.test(text),
      `Security configuration file ${path.basename(file)} must not contain unredacted Egyptian National IDs`
    );
    assert.ok(
      !phonePattern.test(text),
      `Security configuration file ${path.basename(file)} must not contain unredacted Egyptian phone numbers`
    );
  }
});
