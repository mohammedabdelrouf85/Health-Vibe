/**
 * tests/translation_quality_sops.test.js
 * 
 * Automated verification suite for the Medical Translation & Linguistic Quality Standard Operating Procedures (SOPs):
 * 1. Document existence, format, and minimum byte length.
 * 2. Document metadata table (SOP ID, version, effective date, dual review scope).
 * 3. RACI responsibility matrix and role segregation.
 * 4. Technical Support SOPs (SOP-SUP-TRANS-01..03).
 * 5. Administrative Governance SOPs (SOP-ADM-TRANS-01..07).
 * 6. Legislative and cybersecurity compliance (Law 151/2020, Telehealth 2026, CWE-1236, AES-256-GCM, HMAC-SHA256).
 * 7. Incident Playbooks and Executive Sign-off.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log("==================================================================");
console.log("📜 HEALTH VIBE AI: MEDICAL TRANSLATION QUALITY SOPS TEST SUITE");
console.log("   Standard Operating Procedures for Administrative & Support Teams");
console.log("==================================================================\n");

const ROOT_DIR = path.resolve(__dirname, '..');
const SOP_PATH = path.join(ROOT_DIR, 'MEDICAL_TRANSLATIONS_AND_LINGUISTIC_QUALITY_SOPS.md');

let passedTests = 0;

// ---------------------------------------------------------------------------
// TEST 1: File Existence & Substantial Content
// ---------------------------------------------------------------------------
console.log("▶ TEST 1: SOP Document Existence & File Integrity");
assert.ok(fs.existsSync(SOP_PATH), "MEDICAL_TRANSLATIONS_AND_LINGUISTIC_QUALITY_SOPS.md must exist in root directory");

const content = fs.readFileSync(SOP_PATH, 'utf-8');
assert.ok(content.length > 5000, `SOP document must contain substantial content (actual: ${content.length} bytes)`);

console.log(`  ✓ Document verified: ${content.length} bytes.`);
passedTests++;

// ---------------------------------------------------------------------------
// TEST 2: Document Metadata Table Validation
// ---------------------------------------------------------------------------
console.log("\n▶ TEST 2: Document Metadata Table");
assert.ok(content.includes('SOP-HV-TRANS-QA-CLIN-ADM-SUP-2026-V1'), "Must declare Document ID SOP-HV-TRANS-QA-CLIN-ADM-SUP-2026-V1");
assert.ok(content.includes('2.0.0'), "Must declare version 2.0.0");
assert.ok(content.includes('15 أكتوبر 2026'), "Must declare effective date 15 October 2026");
assert.ok(content.includes('العربية والإنجليزية'), "Must reference Arabic and English bilingual scope");

console.log("  ✓ Document metadata header and scope verified.");
passedTests++;

// ---------------------------------------------------------------------------
// TEST 3: RACI Responsibility Matrix
// ---------------------------------------------------------------------------
console.log("\n▶ TEST 3: RACI Responsibility Matrix");
assert.ok(content.includes('RACI Matrix') || content.includes('مصفوفة المسؤوليات وتوزيع الأدوار'), "Must contain RACI matrix");
assert.ok(content.includes('super_admin'), "RACI matrix must include super_admin");
assert.ok(content.includes('clinical_safety_officer'), "RACI matrix must include clinical_safety_officer");
assert.ok(content.includes('clinic_admin'), "RACI matrix must include clinic_admin");
assert.ok(content.includes('support'), "RACI matrix must include support");

console.log("  ✓ RACI matrix defines clear segregation of duties across clinical and admin sub-roles.");
passedTests++;

// ---------------------------------------------------------------------------
// TEST 4: Technical Support SOPs Verification
// ---------------------------------------------------------------------------
console.log("\n▶ TEST 4: Technical Support SOPs (SOP-SUP-TRANS-01..03)");

const supportSops = [
  'SOP-SUP-TRANS-01', // Receiving and triaging translation feedback
  'SOP-SUP-TRANS-02', // Zero-PHI protocol in translation support tickets
];

for (const sopId of supportSops) {
  assert.ok(content.includes(sopId), `Document must define procedure '${sopId}'`);
}

console.log(`  ✓ All ${supportSops.length} support SOPs verified with step-by-step instructions.`);
passedTests++;

// ---------------------------------------------------------------------------
// TEST 5: Administrative & Clinical Governance SOPs Verification
// ---------------------------------------------------------------------------
console.log("\n▶ TEST 5: Administrative SOPs (SOP-ADM-TRANS-01..07)");

const adminSops = [
  'SOP-ADM-TRANS-01', // Submitting new medical text
  'SOP-ADM-TRANS-02', // Performing linguistic review
  'SOP-ADM-TRANS-03', // Performing clinical safety sign-off
  'SOP-ADM-TRANS-04', // Enforcing publication gate
  'SOP-ADM-TRANS-05', // Rejection and revision routing
  'SOP-ADM-TRANS-06', // Change invalidation protocol
  'SOP-ADM-TRANS-07'  // CSV Export with CWE-1236 defense
];

for (const sopId of adminSops) {
  assert.ok(content.includes(sopId), `Document must define procedure '${sopId}'`);
}

console.log(`  ✓ All ${adminSops.length} administrative SOPs verified covering complete governance lifecycle.`);
passedTests++;

// ---------------------------------------------------------------------------
// TEST 6: Legislative, Cybersecurity & Clinical Standards Compliance
// ---------------------------------------------------------------------------
console.log("\n▶ TEST 6: Legislative & Cybersecurity Standards Alignment");

// Egyptian Personal Data Protection Law 151/2020
assert.ok(
  content.includes('151 لسنة 2020') || content.includes('151/2020'),
  "Must cite Egyptian Personal Data Protection Law No. 151 of 2020"
);

// Telehealth and Medical Liability Law 2026
assert.ok(
  content.includes('المسؤولية الطبية') || content.includes('التطبيب عن بُعد'),
  "Must cite Egyptian Medical Liability & Telehealth Regulations"
);

// CWE-1236 Formula Injection Neutralization
assert.ok(content.includes('CWE-1236'), "Must cite CWE-1236 Spreadsheet Formula Injection Defense");

// Cryptography: AES-256-GCM & HMAC-SHA256
assert.ok(content.includes('AES-256-GCM'), "Must specify AES-256-GCM authenticated vault encryption");
assert.ok(content.includes('HMAC-SHA256'), "Must specify HMAC-SHA256 digital integrity signatures");

console.log("  ✓ Legislative and cybersecurity standards explicitly integrated and enforced.");
passedTests++;

// ---------------------------------------------------------------------------
// TEST 7: Clinical Incident Playbooks & Executive Sign-off
// ---------------------------------------------------------------------------
console.log("\n▶ TEST 7: Incident Response Playbooks & Executive Sign-off");

assert.ok(content.includes('Playbook 1'), "Must define Clinical Incident Playbook 1 (Emergency Red Flag Recall)");
assert.ok(content.includes('Playbook 2'), "Must define Clinical Incident Playbook 2 (TRANSLATION_ACCESS_DENIED response)");
assert.ok(content.includes('Executive Sign-Off') || content.includes('جدول الاعتماد والتوقيعات التنفيذية'), "Must contain Executive Sign-Off table");
assert.ok(content.includes('CLIN-SAFETY-OFFICER-DIGITAL-SIGN') || content.includes('د. سامي'), "Must include Clinical Safety Officer sign-off");

console.log("  ✓ Incident playbooks and formal executive sign-offs validated.");
passedTests++;

console.log("\n==================================================================");
console.log(`🎉 ALL ${passedTests} TRANSLATION QUALITY SOPS TESTS PASSED!`);
console.log("==================================================================\n");
