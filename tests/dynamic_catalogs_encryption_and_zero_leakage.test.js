/**
 * tests/dynamic_catalogs_encryption_and_zero_leakage.test.js
 * Comprehensive automated verification for:
 * 1. AES-256-GCM Vault Encryption & Decryption
 * 2. Cryptographic HMAC-SHA256 Integrity Signatures & Tamper Detection
 * 3. Zero Medical Data / Protected Health Information (PHI) Leakage
 * 4. PII Masking and CWE-1236 Protection in Catalog Exports
 * 5. Strict Boundary Isolation between Administrative Catalogs and Clinical Records
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log("==================================================================");
console.log("🔒 HEALTH VIBE AI: DYNAMIC CATALOGS ENCRYPTION & ZERO-LEAKAGE");
console.log("   AES-256-GCM, HMAC-SHA256, PHI Sanitization & Boundary Isolation");
console.log("==================================================================\n");

const ROOT_DIR = path.resolve(__dirname, '..');
const GEO_SERVICE_PATH = path.join(ROOT_DIR, 'backend', 'geo-specialties-service.js');
const SERVER_JS_PATH = path.join(ROOT_DIR, 'backend', 'server.js');

const geoService = require(GEO_SERVICE_PATH);
const serverJs = fs.readFileSync(SERVER_JS_PATH, 'utf-8');

let passedTests = 0;

// ---------------------------------------------------------------------------
// TEST 1: AES-256-GCM Vault Encryption & Decryption Integrity
// ---------------------------------------------------------------------------
console.log("▶ TEST 1: AES-256-GCM Catalog Vault Encryption & Decryption");

const sampleCatalogData = {
  version: "2.0.0",
  governoratesCount: 27,
  sampleGovernorate: { code: "CAI", nameAr: "القاهرة", nameEn: "Cairo" },
  sampleSpecialty: { code: "CARDIOLOGY", telehealthSupported: true }
};

const vault = geoService.encryptCatalogVault(sampleCatalogData);
assert.strictEqual(vault.algorithm, 'aes-256-gcm', 'Encryption must use AES-256-GCM');
assert.ok(vault.iv && vault.iv.length === 24, 'IV must be a 12-byte hex string (24 chars)');
assert.ok(vault.authTag && vault.authTag.length === 32, 'AuthTag must be a 16-byte hex string (32 chars)');
assert.ok(vault.encryptedData && vault.encryptedData.length > 0, 'Encrypted data must not be empty');

// Decrypt and compare
const decrypted = geoService.decryptCatalogVault(vault);
assert.deepStrictEqual(decrypted, sampleCatalogData, 'Decrypted data must match original catalog exactly');

// Tamper detection: modifying ciphertext or authTag must fail
const tamperedVault = { ...vault, encryptedData: vault.encryptedData.slice(0, -2) + 'aa' };
assert.throws(() => {
  geoService.decryptCatalogVault(tamperedVault);
}, /Unsupported state or unable to authenticate data|bad decrypt/i, 'Tampered encrypted payload must be rejected');

console.log("  ✓ AES-256-GCM authenticated encryption and tamper detection confirmed.");
passedTests++;

// ---------------------------------------------------------------------------
// TEST 2: Cryptographic HMAC-SHA256 Integrity Signature & Tamper Sensitivity
// ---------------------------------------------------------------------------
console.log("\n▶ TEST 2: HMAC-SHA256 Integrity Signature & Tamper Detection");

const catalogList = geoService.getGovernorates();
const signature1 = geoService.generateCatalogIntegritySignature(catalogList);

assert.ok(signature1 && signature1.length === 64, 'Signature must be a 64-character SHA-256 hex string');

// Idempotence test
const signature2 = geoService.generateCatalogIntegritySignature(catalogList);
assert.strictEqual(signature1, signature2, 'Signatures for identical data must be identical');

// Tamper test: modify single character
const tamperedList = JSON.parse(JSON.stringify(catalogList));
tamperedList[0].nameEn = 'Cairo_Tampered';
const tamperedSignature = geoService.generateCatalogIntegritySignature(tamperedList);
assert.notStrictEqual(signature1, tamperedSignature, 'Tampered data must yield a completely different signature');

console.log("  ✓ HMAC-SHA256 integrity signatures verified with strict tamper sensitivity.");
passedTests++;

// ---------------------------------------------------------------------------
// TEST 3: Strict Zero Medical Data (PHI/PII) Sanitization Engine
// ---------------------------------------------------------------------------
console.log("\n▶ TEST 3: Clinical Health Information (PHI) Sanitization Engine");

// Malicious / Contaminated input attempting to leak clinical records inside a specialty payload
const contaminatedInput = {
  code: "CARDIOLOGY_TEST",
  nameAr: "أمراض القلب التجريبي",
  nameEn: "Experimental Cardiology",
  category: "INTERNAL_MEDICINE_SUBSPECIALTIES",
  // Injected Confidential Clinical Data:
  patientId: "pat_secret_9988",
  patientName: "أحمد محمد علي",
  diagnosis: "Acute Myocardial Infarction (ICD-10 I21.9)",
  icd10: "I21.9",
  medicalHistory: "Chronic Hypertensive with coronary artery bypass",
  prescriptionId: "rx_sensitive_123",
  dosage: "Aspirin 81mg OD + Atorvastatin 40mg",
  labResult: "Troponin I: 4.8 ng/mL (High)",
  vitalSigns: { bp: "160/100", hr: 110 },
  clinicalNotes: "Patient admitted to CCU under strict monitoring",
  // Injected Private Identifiers in Description:
  description: "Specialty clinic. Contact Dr. Ahmed with NID 29504120104812 and Card 4111 2222 3333 4444"
};

const cleaned = geoService.sanitizeCatalogInput(contaminatedInput);

// Prohibited keys must be stripped 100%
const prohibitedFields = geoService.PROHIBITED_CLINICAL_FIELDS;
for (const field of prohibitedFields) {
  assert.strictEqual(cleaned[field], undefined, `Prohibited clinical field '${field}' must be stripped from catalog data`);
}

// Embedded sensitive numbers in strings must be redacted
assert.ok(!cleaned.description.includes('29504120104812'), 'National ID must not be leaked in catalog description');
assert.ok(cleaned.description.includes('NID_***REDACTED***'), 'National ID must be masked');
assert.ok(!cleaned.description.includes('4111 2222 3333 4444'), 'Payment Card PAN must not be leaked');
assert.ok(cleaned.description.includes('CARD_***REDACTED***'), 'Payment Card PAN must be masked');

console.log("  ✓ Prohibited clinical fields stripped 100% and sensitive numbers redacted.");
passedTests++;

// ---------------------------------------------------------------------------
// TEST 4: Boundary Isolation between Catalogs & Medical Records
// ---------------------------------------------------------------------------
console.log("\n▶ TEST 4: Strict Boundary Isolation between Catalogs & Clinical Records");

const allGovs = geoService.getGovernorates();
const allCities = geoService.getCities();
const allSpecialties = geoService.getSpecialties();

function assertZeroPhiInDataset(dataset, name) {
  for (const item of dataset) {
    for (const key of Object.keys(item)) {
      assert.ok(
        !geoService.PROHIBITED_CLINICAL_FIELDS.includes(key),
        `Catalog item in ${name} contains forbidden clinical field '${key}'`
      );
    }
    // Verify values don't leak unmasked national IDs or patient data
    const jsonStr = JSON.stringify(item);
    assert.ok(!/\b[23]\d{13}\b/.test(jsonStr), `Catalog item in ${name} contains unmasked 14-digit National ID`);
  }
}

assertZeroPhiInDataset(allGovs, 'Governorates');
assertZeroPhiInDataset(allCities, 'Cities');
assertZeroPhiInDataset(allSpecialties, 'Specialties');

console.log(`  ✓ Checked ${allGovs.length} govs, ${allCities.length} cities, and ${allSpecialties.length} specialties: 100% free of clinical records.`);
passedTests++;

// ---------------------------------------------------------------------------
// TEST 5: CSV Export Zero-Leakage & CWE-1236 Neutralization
// ---------------------------------------------------------------------------
console.log("\n▶ TEST 5: CSV Export Zero-Leakage & Formula Injection Neutralization");

const govsCsv = geoService.exportCatalogCsv('governorates');
const citiesCsv = geoService.exportCatalogCsv('cities');
const specsCsv = geoService.exportCatalogCsv('specialties');

// Verify no clinical headers
for (const csv of [govsCsv, citiesCsv, specsCsv]) {
  for (const phiKey of ['diagnosis', 'patient', 'prescription', 'ssn', 'icd10', 'lab_result']) {
    assert.ok(!csv.toLowerCase().includes(phiKey), `CSV export must not contain clinical keyword '${phiKey}'`);
  }
}

// Verify formula injection handling
const dangerousFormula = "@SUM(1+1)";
const sanitizedFormula = geoService.escapeCsvValue(dangerousFormula);
assert.ok(sanitizedFormula.includes("'@"), `Formula starting with '@' must be escaped: ${sanitizedFormula}`);

console.log("  ✓ CSV exports confirmed completely non-clinical and shielded against CWE-1236.");
passedTests++;

// ---------------------------------------------------------------------------
// TEST 6: Server Integration - X-Catalog-Integrity-Digest Header & Audit Sanitization
// ---------------------------------------------------------------------------
console.log("\n▶ TEST 6: Server Integration (X-Catalog-Integrity-Digest & Audit Sanitization)");

assert.ok(
  serverJs.includes("res.setHeader('X-Catalog-Integrity-Digest'"),
  "server.js must attach X-Catalog-Integrity-Digest header to catalog responses"
);

assert.ok(
  serverJs.includes("details: geoSpecialtiesService.sanitizeCatalogInput(details || {})"),
  "server.js logCatalogAuditEvent must sanitize details using sanitizeCatalogInput"
);

assert.ok(
  serverJs.includes("emailMasked: req.user.email ? auditService.maskEmail(req.user.email) : null"),
  "server.js must mask user emails in catalog audit records"
);

console.log("  ✓ X-Catalog-Integrity-Digest headers and audit sanitization confirmed in server.js.");
passedTests++;

console.log("\n==================================================================");
console.log(`🎉 ALL ${passedTests} ENCRYPTION & ZERO-LEAKAGE TESTS PASSED SUCCESSFULLY!`);
console.log("==================================================================\n");
