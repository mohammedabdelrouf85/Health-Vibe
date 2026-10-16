/**
 * tests/cost_monitoring_sops.test.js
 * 
 * Automated Verification Suite for Cloud & External API Cost Monitoring Standard Operating Procedures (SOPs).
 * Validates document completeness, RACI matrix, support SOPs, administrative SOPs,
 * 5,000 EGP budget enforcement, threshold alerts, security controls, and digital sign-offs.
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

function runTest(name, fn) {
  try {
    fn();
    console.log(`  PASS: ${name}`);
    return true;
  } catch (error) {
    console.error(`  FAIL: ${name}`);
    console.error(`    ${error.message}`);
    return false;
  }
}

console.log('\n--- Running Cost Monitoring SOP Verification Suite ---\n');

let passed = 0;
let failed = 0;

const sopFilePath = path.join(__dirname, '..', 'CLOUD_AND_EXTERNAL_API_COST_MONITORING_SOPS.md');

// Test 1: Verify file existence and non-trivial content length
if (runTest('SOP markdown document exists and has substantial content (> 5000 bytes)', () => {
  assert.strictEqual(fs.existsSync(sopFilePath), true, 'File CLOUD_AND_EXTERNAL_API_COST_MONITORING_SOPS.md should exist');
  const stats = fs.statSync(sopFilePath);
  assert.ok(stats.size > 5000, `File size should be > 5000 bytes, got ${stats.size}`);
})) { passed++; } else { failed++; }

const content = fs.existsSync(sopFilePath) ? fs.readFileSync(sopFilePath, 'utf8') : '';

// Test 2: Verify Document Metadata and 5,000 EGP Budget Ceiling
if (runTest('Document metadata specifies SOP-HV-COST-MONITORING-ADM-SUP-2026-V1, v2.0.0, and 5,000 EGP ceiling', () => {
  assert.ok(content.includes('SOP-HV-COST-MONITORING-ADM-SUP-2026-V1'), 'Must contain doc ID SOP-HV-COST-MONITORING-ADM-SUP-2026-V1');
  assert.ok(content.includes('2.0.0'), 'Must contain version 2.0.0');
  assert.ok(content.includes('5,000') || content.includes('5000'), 'Must specify 5,000 EGP budget');
  assert.ok(content.includes('50.00') || content.includes('50.0'), 'Must specify 50.0 EGP/USD exchange rate');
})) { passed++; } else { failed++; }

// Test 3: Verify all 6 monitored cloud/API services
if (runTest('Document covers all 6 monitored external cloud and API services', () => {
  assert.ok(content.includes('Gemini 1.5 Flash') || content.includes('gemini_flash'), 'Must cover Gemini Flash');
  assert.ok(content.includes('Firestore') || content.includes('firestore'), 'Must cover Firestore');
  assert.ok(content.includes('Cloud Storage') || content.includes('cloud_storage'), 'Must cover Cloud Storage');
  assert.ok(content.includes('WhatsApp Business') || content.includes('whatsapp_business'), 'Must cover WhatsApp Business');
  assert.ok(content.includes('SendGrid') || content.includes('sendgrid'), 'Must cover SendGrid');
  assert.ok(content.includes('reCAPTCHA') || content.includes('App Check'), 'Must cover reCAPTCHA / App Check');
})) { passed++; } else { failed++; }

// Test 4: Verify RACI matrix roles
if (runTest('RACI matrix defines roles for Super Admin, CSO, Clinic Admin, Support, and Doctor/Patient', () => {
  assert.ok(content.includes('super_admin'), 'Must include super_admin role');
  assert.ok(content.includes('clinical_safety_officer'), 'Must include clinical_safety_officer role');
  assert.ok(content.includes('clinic_admin'), 'Must include clinic_admin role');
  assert.ok(content.includes('support'), 'Must include support role');
  assert.ok(content.includes('doctor') && content.includes('patient'), 'Must include doctor and patient as restricted roles');
})) { passed++; } else { failed++; }

// Test 5: Verify all 3 Technical Support SOPs
if (runTest('Document details all 3 Technical Support SOPs (SOP-SUP-COST-01..03)', () => {
  assert.ok(content.includes('SOP-SUP-COST-01'), 'Must include SOP-SUP-COST-01 (Inquiry handling during circuit breaker)');
  assert.ok(content.includes('SOP-SUP-COST-02'), 'Must include SOP-SUP-COST-02 (Surge consumption & abuse detection)');
  assert.ok(content.includes('SOP-SUP-COST-03'), 'Must include SOP-SUP-COST-03 (Zero clinical PHI in FinOps)');
})) { passed++; } else { failed++; }

// Test 6: Verify all 5 Administrative SOPs
if (runTest('Document details all 5 Administrative SOPs (SOP-ADM-COST-01..05)', () => {
  assert.ok(content.includes('SOP-ADM-COST-01'), 'Must include SOP-ADM-COST-01 (Daily burn-rate inspection)');
  assert.ok(content.includes('SOP-ADM-COST-02'), 'Must include SOP-ADM-COST-02 (Threshold response protocols)');
  assert.ok(content.includes('SOP-ADM-COST-03'), 'Must include SOP-ADM-COST-03 (Emergency manual circuit breaker override)');
  assert.ok(content.includes('SOP-ADM-COST-04'), 'Must include SOP-ADM-COST-04 (Bi-weekly stress & spike simulation)');
  assert.ok(content.includes('SOP-ADM-COST-05'), 'Must include SOP-ADM-COST-05 (Monthly regulatory CSV export & HMAC-SHA256)');
})) { passed++; } else { failed++; }

// Test 7: Verify 4-tier alert threshold ladder
if (runTest('Document defines the 4-tier threshold ladder (70%, 85%, 95%, 100%)', () => {
  assert.ok(content.includes('70%') && (content.includes('3,500') || content.includes('3500')), 'Must include 70% (3,500 EGP)');
  assert.ok(content.includes('85%') && (content.includes('4,250') || content.includes('4250')), 'Must include 85% (4,250 EGP)');
  assert.ok(content.includes('95%') && (content.includes('4,750') || content.includes('4750')), 'Must include 95% (4,750 EGP)');
  assert.ok(content.includes('100%') && (content.includes('5,000') || content.includes('5000')), 'Must include 100% (5,000 EGP)');
})) { passed++; } else { failed++; }

// Test 8: Verify Security & Regulatory compliance standards
if (runTest('Document covers Law 151/2020, CWE-1236, HMAC-SHA256, and OWASP API4:2023', () => {
  assert.ok(content.includes('151 لسنة 2020') || content.includes('Law 151'), 'Must mention Egyptian Data Protection Law 151');
  assert.ok(content.includes('CWE-1236'), 'Must reference CWE-1236 CSV injection protection');
  assert.ok(content.includes('HMAC-SHA256'), 'Must reference HMAC-SHA256 digital integrity');
  assert.ok(content.includes('OWASP') || content.includes('API4:2023'), 'Must reference OWASP API resource consumption standard');
})) { passed++; } else { failed++; }

// Test 9: Verify Operational Checklist and Playbooks
if (runTest('Document contains Incident Playbooks and Operational Checklist', () => {
  assert.ok(content.includes('Incident Playbooks') || content.includes('خطط الاستجابة للحوادث'), 'Must contain Incident Playbooks');
  assert.ok(content.includes('Operational Checklist') || content.includes('قائمة الفحص والتحقق الإجرائي'), 'Must contain Operational Checklist');
})) { passed++; } else { failed++; }

// Test 10: Verify Executive Sign-off Table
if (runTest('Document includes Executive Sign-Off table with Super Admin, CSO, and Support Lead signatures', () => {
  assert.ok(content.includes('Sign-Off & Approvals') || content.includes('إقرار التوافق والتوقيعات القيادية'), 'Must contain Sign-off section');
  assert.ok(content.includes('SIGNED_DIGITALLY_HMAC_SHA256_COST_ADMIN_2026'), 'Must contain Super Admin digital sign-off');
  assert.ok(content.includes('SIGNED_DIGITALLY_HMAC_SHA256_COST_CSO_2026'), 'Must contain CSO digital sign-off');
  assert.ok(content.includes('SIGNED_DIGITALLY_HMAC_SHA256_COST_SUPPORT_2026'), 'Must contain Support Lead digital sign-off');
})) { passed++; } else { failed++; }

console.log(`\nTest Summary: Passed: ${passed}, Failed: ${failed}`);

if (failed > 0) {
  process.exit(1);
} else {
  console.log('\nAll Cost Monitoring SOP Verification Tests PASSED successfully!\n');
  process.exit(0);
}
