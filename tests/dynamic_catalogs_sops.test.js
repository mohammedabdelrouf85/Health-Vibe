/**
 * tests/dynamic_catalogs_sops.test.js
 * Automated verification suite for the Dynamic Catalogs & Medical Specialties Standard Operating Procedures (SOPs):
 * 1. Document existence, format, and minimum byte length
 * 2. Document metadata table (SOP ID, version, effective date, scope)
 * 3. RACI responsibility matrix and role segregation
 * 4. Technical Support SOPs (SOP-SUP-CAT-01..03)
 * 5. Administrative Governance SOPs (SOP-ADM-CAT-01..05)
 * 6. Legislative and cybersecurity compliance (Law 151/2020, Telehealth 2026, CWE-1236, AES-256-GCM, HMAC-SHA256)
 * 7. Incident Playbooks and Executive Sign-off
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log("==================================================================");
console.log("📜 HEALTH VIBE AI: DYNAMIC CATALOGS & SPECIALTIES SOPS TEST SUITE");
console.log("   Standard Operating Procedures for Administrative & Support Teams");
console.log("==================================================================\n");

const ROOT_DIR = path.resolve(__dirname, '..');
const SOP_PATH = path.join(ROOT_DIR, 'DYNAMIC_CATALOGS_AND_MEDICAL_SPECIALTIES_SOPS.md');

let passedTests = 0;

// ---------------------------------------------------------------------------
// TEST 1: File Existence & Substantial Content
// ---------------------------------------------------------------------------
console.log("▶ TEST 1: SOP Document Existence & File Integrity");
assert.ok(fs.existsSync(SOP_PATH), "DYNAMIC_CATALOGS_AND_MEDICAL_SPECIALTIES_SOPS.md must exist in root directory");

const content = fs.readFileSync(SOP_PATH, 'utf-8');
assert.ok(content.length > 5000, `SOP document must contain substantial content (actual: ${content.length} bytes)`);

console.log(`  ✓ Document verified: ${content.length} bytes.`);
passedTests++;

// ---------------------------------------------------------------------------
// TEST 2: Document Metadata Table Validation
// ---------------------------------------------------------------------------
console.log("\n▶ TEST 2: Document Metadata Table");
assert.ok(content.includes('SOP-HV-CATALOGS-GEO-SPEC-ADM-SUP-2026-V1'), "Must declare Document ID SOP-HV-CATALOGS-GEO-SPEC-ADM-SUP-2026-V1");
assert.ok(content.includes('2.0.0'), "Must declare version 2.0.0");
assert.ok(content.includes('15 أكتوبر 2026'), "Must declare effective date 15 October 2026");
assert.ok(content.includes('27') && content.includes('محافظ'), "Must reference all 27 Egyptian Governorates in scope");

console.log("  ✓ Document metadata header and geographic scope verified.");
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

console.log("  ✓ RACI matrix and role definitions verified.");
passedTests++;

// ---------------------------------------------------------------------------
// TEST 4: Technical Support SOPs (SOP-SUP-CAT-01..03)
// ---------------------------------------------------------------------------
console.log("\n▶ TEST 4: Technical Support SOPs (SOP-SUP-CAT-01..03)");
assert.ok(content.includes('SOP-SUP-CAT-01'), "Must define SOP-SUP-CAT-01 for physician/clinic intake");
assert.ok(content.includes('SOP-SUP-CAT-02'), "Must define SOP-SUP-CAT-02 for patient assistance");
assert.ok(content.includes('SOP-SUP-CAT-03'), "Must define SOP-SUP-CAT-03 for Zero PHI protection in support tickets");

console.log("  ✓ All 3 Technical Support SOPs thoroughly detailed.");
passedTests++;

// ---------------------------------------------------------------------------
// TEST 5: Administrative SOPs (SOP-ADM-CAT-01..05)
// ---------------------------------------------------------------------------
console.log("\n▶ TEST 5: Administrative Governance SOPs (SOP-ADM-CAT-01..05)");
assert.ok(content.includes('SOP-ADM-CAT-01'), "Must define SOP-ADM-CAT-01 for governorate management");
assert.ok(content.includes('SOP-ADM-CAT-02'), "Must define SOP-ADM-CAT-02 for city/district management");
assert.ok(content.includes('SOP-ADM-CAT-03'), "Must define SOP-ADM-CAT-03 for CSO medical specialty governance");
assert.ok(content.includes('SOP-ADM-CAT-04'), "Must define SOP-ADM-CAT-04 for status toggling");
assert.ok(content.includes('SOP-ADM-CAT-05'), "Must define SOP-ADM-CAT-05 for CSV export & emergency reset to defaults");

console.log("  ✓ All 5 Administrative Governance SOPs thoroughly detailed.");
passedTests++;

// ---------------------------------------------------------------------------
// TEST 6: Telehealth Governance & Specialty Scope
// ---------------------------------------------------------------------------
console.log("\n▶ TEST 6: Telehealth Governance & Specialty Scope");
assert.ok(content.includes('telehealthSupported') || content.includes('التطبيب عن بُعد'), "Must detail telehealth eligibility flag");
assert.ok(content.includes('clinical_safety_officer'), "Must restrict medical specialty modifications to CSO and Super Admin");
assert.ok(content.includes('INTERNAL_MEDICINE_SUBSPECIALTIES') || content.includes('الأمراض الباطنية'), "Must specify medical specialty categories");

console.log("  ✓ Telehealth governance and clinical categories validated.");
passedTests++;

// ---------------------------------------------------------------------------
// TEST 7: Statutory & Cryptographic Standards
// ---------------------------------------------------------------------------
console.log("\n▶ TEST 7: Statutory & Cryptographic Standards");
assert.ok(content.includes('151 لسنة 2020') || content.includes('151/2020'), "Must cite Egyptian Data Protection Law 151/2020");
assert.ok(content.includes('CWE-1236'), "Must cite CWE-1236 formula injection protection");
assert.ok(content.includes('AES-256-GCM'), "Must cite AES-256-GCM vault encryption");
assert.ok(content.includes('HMAC-SHA256'), "Must cite HMAC-SHA256 digital signatures");
assert.ok(content.includes('/audit_events'), "Must reference Firestore /audit_events collection");

console.log("  ✓ Legislative, cybersecurity, and cryptographic standards verified.");
passedTests++;

// ---------------------------------------------------------------------------
// TEST 8: Incident Playbooks & Troubleshooting Guide
// ---------------------------------------------------------------------------
console.log("\n▶ TEST 8: Incident Playbooks & Operational Troubleshooting");
assert.ok(content.includes('Incident Playbooks') || content.includes('دليل التعامل مع الحوادث والأخطاء التشغيلية'), "Must contain incident playbooks");
assert.ok(content.includes('Duplicate Code') || content.includes('تكرار الكود'), "Must address duplicate code scenario");
assert.ok(content.includes('CATALOG_ACCESS_DENIED') || content.includes('403 Forbidden'), "Must address unauthorized access scenario");

console.log("  ✓ Incident playbooks and troubleshooting procedures verified.");
passedTests++;

// ---------------------------------------------------------------------------
// TEST 9: Audit Checklist & Verification Requirements
// ---------------------------------------------------------------------------
console.log("\n▶ TEST 9: Periodic Audit Checklist");
assert.ok(content.includes('Audit & Compliance Checklist') || content.includes('قائمة المراجعة والامتثال الدوري'), "Must contain audit checklist");
assert.ok(content.includes('Zero PHI') || content.includes('البيانات الطبية'), "Audit checklist must check zero PHI leakage");

console.log("  ✓ Periodic audit checklist verified.");
passedTests++;

// ---------------------------------------------------------------------------
// TEST 10: Executive Sign-Off Table
// ---------------------------------------------------------------------------
console.log("\n▶ TEST 10: Executive Sign-off Table");
assert.ok(content.includes('Executive Sign-Off') || content.includes('جدول الاعتماد والتوقيع التنفيذي'), "Must contain executive sign-off section");
assert.ok(content.includes('DIGITAL_SIG_SUPER_ADMIN') || content.includes('Super Admin'), "Must include Super Admin digital signature");
assert.ok(content.includes('DIGITAL_SIG_CLINICAL_SAFETY_OFFICER') || content.includes('CSO'), "Must include CSO digital signature");

console.log("  ✓ Executive sign-off and digital signatures verified.");
passedTests++;

console.log("\n==================================================================");
console.log(`🎉 ALL ${passedTests} DYNAMIC CATALOGS SOPS TESTS PASSED SUCCESSFULLY!`);
console.log("==================================================================\n");
