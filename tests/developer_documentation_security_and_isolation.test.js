// tests/developer_documentation_security_and_isolation.test.js
// Unit & Integration Tests for Developer Tooling Security, Encryption, and Isolation Controls
// Validating Secret Leak Prevention, Zero-PHI Enforcement (Law 151/2020), Clamping, Tamper Verification, and RBAC.

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  ClinicalModuleScaffolder,
  SECRET_PATTERNS,
  PHI_PATTERNS,
  AUTHORIZED_DEVELOPER_ROLES,
  PHYSIOLOGICAL_RANGES
} = require("../backend/clinical-module-scaffolder");

test("Security 1: Secret Leakage Detection Blocks API Keys & Private Key Blocks", () => {
  const scaffolder = new ClinicalModuleScaffolder();

  // 1. AWS Access Key
  const awsPayload = "export AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE";
  const awsCheck = scaffolder.detectSecretLeaks(awsPayload);
  assert.equal(awsCheck.clean, false);
  assert.ok(awsCheck.leaks.some(l => l.rule === "AWS_ACCESS_KEY"));

  // 2. Private Key block
  const privateKeyPayload = "-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA0...\n-----END RSA PRIVATE KEY-----";
  const rsaCheck = scaffolder.detectSecretLeaks(privateKeyPayload);
  assert.equal(rsaCheck.clean, false);
  assert.ok(rsaCheck.leaks.some(l => l.rule === "PRIVATE_KEY_BLOCK"));

  // 3. GCP / Firebase service account private key JSON
  const gcpPayload = JSON.stringify({
    type: "service_account",
    project_id: "health-vibes-prod",
    private_key: "-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkq...\n"
  });
  const gcpCheck = scaffolder.detectSecretLeaks(gcpPayload);
  assert.equal(gcpCheck.clean, false);
  assert.ok(gcpCheck.leaks.some(l => l.rule === "GCP_FIREBASE_PRIVATE_KEY_JSON"));

  // 4. Clean developer documentation
  const cleanDoc = "Use environment variable CLINICAL_SANDBOX_SIGNING_SECRET loaded from Vault.";
  const cleanCheck = scaffolder.detectSecretLeaks(cleanDoc);
  assert.equal(cleanCheck.clean, true);
  assert.equal(cleanCheck.leaks.length, 0);
});

test("Security 2: Zero-PHI Enforcement (Egyptian Law 151/2020) in Module Scaffolding", () => {
  const scaffolder = new ClinicalModuleScaffolder();

  // Attempt to scaffold module with Egyptian National ID in archetype notes
  assert.throws(() => {
    scaffolder.scaffoldDiseaseModule({
      moduleId: "cardiac_syndrome",
      nameAr: "متلازمة الشريان التاجي",
      nameEn: "Acute Coronary Syndrome",
      specialistRole: "Cardiologist",
      redFlagSymptoms: ["crushing_chest_pain"],
      archetypeNote: "Patient ID: 29501011234567" // Egyptian National ID leak
    });
  }, /Zero-PHI Violation/);

  // Attempt with Egyptian phone number
  assert.throws(() => {
    scaffolder.scaffoldDiseaseModule({
      moduleId: "cardiac_syndrome",
      nameAr: "متلازمة الشريان التاجي",
      nameEn: "Acute Coronary Syndrome",
      specialistRole: "Cardiologist",
      redFlagSymptoms: ["crushing_chest_pain"],
      contact: "01012345678" // Egyptian Mobile leak
    });
  }, /Zero-PHI Violation/);
});

test("Security 3: Physiological Clamping Normalizes Adversarial / Corrupted Vitals", () => {
  const scaffolder = new ClinicalModuleScaffolder();

  const adversarialInput = {
    vitals: {
      spo2: 150,           // Impossible high SpO2
      heartRate: 999,      // Extreme high heart rate
      systolicBp: -10,     // Negative blood pressure
      diastolicBp: 250,    // Extreme high diastolic
      temperatureC: 60.5   // Lethal impossible fever
    }
  };

  const sanitized = scaffolder.sanitizeClinicalInputs(adversarialInput);

  assert.equal(sanitized.vitals.spo2, 100);
  assert.equal(sanitized.vitals.heartRate, 250);
  assert.equal(sanitized.vitals.systolicBp, 50);
  assert.equal(sanitized.vitals.diastolicBp, 160);
  assert.equal(sanitized.vitals.temperatureC, 44.0);
});

test("Security 4: Cross-Site Scripting (XSS) & Code Injection Sanitization", () => {
  const scaffolder = new ClinicalModuleScaffolder();

  const maliciousInput = {
    questionLabel: "قياس النبض <script>alert('XSS')</script>",
    recommendation: "توجه للطوارئ <iframe src='javascript:evil()'></iframe>",
    nested: {
      note: "ملاحظة <img src=x onerror=alert(1)>"
    }
  };

  const sanitized = scaffolder.sanitizeClinicalInputs(maliciousInput);

  assert.ok(!sanitized.questionLabel.includes("<script>"));
  assert.ok(!sanitized.recommendation.includes("<iframe"));
  assert.ok(!sanitized.nested.note.includes("onerror="));
});

test("Security 5: Developer Role RBAC Enforcement", () => {
  const scaffolder = new ClinicalModuleScaffolder();

  // Authorized roles must succeed
  assert.equal(scaffolder.assertDeveloperRole("clinical_admin"), true);
  assert.equal(scaffolder.assertDeveloperRole("super_admin"), true);
  assert.equal(scaffolder.assertDeveloperRole("chief_safety_officer"), true);

  // Unauthorized roles must throw
  assert.throws(() => {
    scaffolder.assertDeveloperRole("unverified_developer");
  }, /UNAUTHORIZED_DEVELOPER_ROLE/);

  assert.throws(() => {
    scaffolder.assertDeveloperRole("patient");
  }, /UNAUTHORIZED_DEVELOPER_ROLE/);

  assert.throws(() => {
    scaffolder.assertDeveloperRole("nurse");
  }, /UNAUTHORIZED_DEVELOPER_ROLE/);
});

test("Security 6: Multi-Tenant Clinic Isolation Scoping", () => {
  const scaffolder = new ClinicalModuleScaffolder();

  const tenantSpec = {
    moduleId: "endocrinology_cairo",
    tenantId: "clinic_cairo_branch"
  };

  // Same tenant succeeds
  assert.equal(scaffolder.assertTenantScoping(tenantSpec, "clinic_cairo_branch", "clinical_admin"), true);

  // Super admin can modify any tenant
  assert.equal(scaffolder.assertTenantScoping(tenantSpec, "clinic_alexandria_branch", "super_admin"), true);

  // Cross-tenant access by non-super-admin throws error
  assert.throws(() => {
    scaffolder.assertTenantScoping(tenantSpec, "clinic_alexandria_branch", "clinical_admin");
  }, /CROSS_TENANT_VIOLATION/);
});

test("Security 7: Cryptographic SHA-256 Fingerprint & Tamper-Proofing", () => {
  const scaffolder = new ClinicalModuleScaffolder();

  const moduleResult = scaffolder.scaffoldDiseaseModule({
    moduleId: "renal_health",
    nameAr: "صحة الكلى والمسالك",
    nameEn: "Renal Health & Nephrology",
    specialistRole: "Nephrologist",
    redFlagSymptoms: ["anuria", "severe_flank_pain"]
  });

  const validFingerprint = moduleResult.ruleset.sha256;
  assert.equal(typeof validFingerprint, "string");
  assert.equal(validFingerprint.length, 64);

  // Verification of original ruleset must pass
  const verifyPass = scaffolder.verifyModuleIntegrity(moduleResult.ruleset, validFingerprint);
  assert.equal(verifyPass.verified, true);
  assert.equal(verifyPass.actual, validFingerprint);

  // Tampering with ruleset points or conditions must be detected
  const tamperedRuleset = JSON.parse(JSON.stringify(moduleResult.ruleset));
  tamperedRuleset.rules[0].points = 1; // silently weakened emergency rule!

  const verifyFail = scaffolder.verifyModuleIntegrity(tamperedRuleset, validFingerprint);
  assert.equal(verifyFail.verified, false);
  assert.notEqual(verifyFail.actual, validFingerprint);
});

test("Security 8: 5-Pillar Security Audit Engine Verification", () => {
  const scaffolder = new ClinicalModuleScaffolder();

  // Clean module
  const cleanSpec = {
    moduleId: "dermatology",
    nameAr: "الأمراض الجلدية",
    nameEn: "Dermatology",
    specialistRole: "Dermatologist",
    redFlagSymptoms: ["toxic_epidermal_necrolysis_signs"]
  };
  const cleanAudit = scaffolder.auditModuleSecurity(cleanSpec);
  assert.equal(cleanAudit.passed, true);
  assert.equal(cleanAudit.phiCompliant, true);
  assert.equal(cleanAudit.secretsClean, true);
  assert.equal(cleanAudit.xssClean, true);
  assert.equal(cleanAudit.issues.length, 0);

  // Tainted module with multiple security breaches
  const taintedSpec = {
    moduleId: "malicious_module",
    nameAr: "وحدة معطوبة <script>alert(1)</script>",
    nameEn: "Tainted Module",
    specialistRole: "Hacker",
    redFlagSymptoms: ["none"],
    leakedKey: "AKIAIOSFODNN7EXAMPLE",
    leakedId: "29501011234567"
  };
  const taintedAudit = scaffolder.auditModuleSecurity(taintedSpec);
  assert.equal(taintedAudit.passed, false);
  assert.equal(taintedAudit.phiCompliant, false);
  assert.equal(taintedAudit.secretsClean, false);
  assert.equal(taintedAudit.xssClean, false);
  assert.ok(taintedAudit.issues.length >= 3);
});
