// tests/developer_documentation_and_scaffolding.test.js
// Unit & Integration Tests for Developer Documentation Tooling, Environment Checker,
// ML Training Workflow, and Clinical Module Scaffolding.

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const fs = require("fs");

const {
  ClinicalModuleScaffolder,
  PHI_PATTERNS
} = require("../backend/clinical-module-scaffolder");
const { parseArgs } = require("../scripts/dev-cli");

test("Dev Docs 1: Local Environment Inspector returns valid structure and checks", () => {
  const scaffolder = new ClinicalModuleScaffolder();
  const env = scaffolder.checkEnvironment();

  assert.equal(typeof env.healthy, "boolean");
  assert.ok(env.nodeVersion.startsWith("v"));
  assert.ok(Array.isArray(env.checklist));
  assert.ok(env.checklist.length >= 4);

  const nodeCheck = env.checklist.find(c => c.check.includes("Node.js"));
  assert.ok(nodeCheck);
  assert.equal(nodeCheck.status, "PASS");

  assert.ok(Array.isArray(env.recommendedPorts));
  const frontendPort = env.recommendedPorts.find(p => p.port === 3000);
  assert.ok(frontendPort);
  assert.equal(frontendPort.name, "Frontend Web App");
});

test("Dev Docs 2: ML Model Training Simulation Workflow Computes Provenance & Checksums", () => {
  const scaffolder = new ClinicalModuleScaffolder();
  const result = scaffolder.executeModelTrainingWorkflow({
    targetSpecialty: "respiratory_triage",
    epochs: 5,
    sampleSize: 100
  });

  assert.equal(result.success, true);
  assert.equal(result.modelId, "hv_ml_respiratory_triage_v2");
  assert.equal(typeof result.weightSha256, "string");
  assert.equal(result.weightSha256.length, 64); // SHA-256 hex length
  assert.ok(result.calibrationTemperature >= 1.0 && result.calibrationTemperature <= 1.5);
  assert.equal(result.trainingHistory.length, 5);
  assert.ok(result.finalMetrics.loss > 0);
  assert.ok(result.finalMetrics.ece < 0.15);
});

test("Dev Docs 3: Statutory Zero-PHI Interception (Egyptian Law 151/2020)", () => {
  const scaffolder = new ClinicalModuleScaffolder();

  // Test Egyptian National ID violation
  const nationalIdPayload = {
    testCaseName: "Case with ID",
    egyptianId: "29501011234567" // 14 digits starting with 2
  };
  const idCheck = scaffolder.detectPhiViolations(nationalIdPayload);
  assert.equal(idCheck.compliant, false);
  assert.ok(idCheck.violations.some(v => v.patternName === "EGYPTIAN_NATIONAL_ID"));

  // Test Egyptian Mobile violation
  const phonePayload = {
    contactNumber: "01012345678"
  };
  const phoneCheck = scaffolder.detectPhiViolations(phonePayload);
  assert.equal(phoneCheck.compliant, false);
  assert.ok(phoneCheck.violations.some(v => v.patternName === "EGYPTIAN_PHONE"));

  // Test Email violation
  const emailPayload = {
    patientEmail: "doctor.patient@clinic.eg"
  };
  const emailCheck = scaffolder.detectPhiViolations(emailPayload);
  assert.equal(emailCheck.compliant, false);
  assert.ok(emailCheck.violations.some(v => v.patternName === "EMAIL_ADDRESS"));

  // Clean canonical payload
  const cleanPayload = {
    vitals: { spo2: 95, heartRate: 75 },
    symptoms: ["mild_cough"]
  };
  const cleanCheck = scaffolder.detectPhiViolations(cleanPayload);
  assert.equal(cleanCheck.compliant, true);
  assert.equal(cleanCheck.violations.length, 0);
});

test("Dev Docs 4: Clinical Specialty Module Spec Validation & Safety Invariants", () => {
  const scaffolder = new ClinicalModuleScaffolder();

  // Invalid module ID
  const invalidId = scaffolder.validateModuleSpec({
    moduleId: "123_INVALID",
    nameAr: "داء السكري",
    nameEn: "Diabetes",
    specialistRole: "Endocrinologist",
    redFlagSymptoms: ["hypoglycemia_coma"]
  });
  assert.equal(invalidId.valid, false);

  // Missing red flags (Clinical Safety Invariant)
  const missingRedFlags = scaffolder.validateModuleSpec({
    moduleId: "cardiology",
    nameAr: "أمراض القلب",
    nameEn: "Cardiology",
    specialistRole: "Cardiologist",
    redFlagSymptoms: []
  });
  assert.equal(missingRedFlags.valid, false);
  assert.ok(missingRedFlags.errors.some(e => e.includes("redFlagSymptom")));

  // Valid specification
  const validSpec = scaffolder.validateModuleSpec({
    moduleId: "diabetes_mellitus",
    nameAr: "داء السكري والغدد الصماء",
    nameEn: "Diabetes Mellitus & Endocrinology",
    specialistRole: "Consultant Endocrinologist",
    redFlagSymptoms: ["severe_hypoglycemia_confusion", "dka_ketones_high"],
    biomarkers: [{ id: "fasting_blood_glucose", unit: "mg/dL" }]
  });
  assert.equal(validSpec.valid, true);
  assert.equal(validSpec.errors.length, 0);
});

test("Dev Docs 5: Canonical Zero-PHI Archetypes Generation", () => {
  const scaffolder = new ClinicalModuleScaffolder();
  const archetypes = scaffolder.generateCanonicalArchetypes({
    moduleId: "cardiac_ascvd",
    nameAr: "أمراض الشرايين التاجية",
    nameEn: "Cardiac ASCVD",
    redFlagSymptoms: ["crushing_substernal_chest_pain", "radiation_to_left_jaw"]
  });

  assert.equal(archetypes.length, 4);

  const emergencyArch = archetypes.find(a => a.expectedUrgency === "emergency");
  assert.ok(emergencyArch);
  assert.equal(emergencyArch.isEmergency, true);
  assert.ok(emergencyArch.expectedPoints >= 10);

  const normalArch = archetypes.find(a => a.category === "healthy_baseline");
  assert.ok(normalArch);
  assert.equal(normalArch.expectedPoints, 0);
  assert.equal(normalArch.expectedUrgency, "routine");

  // Verify Zero-PHI compliance across all generated archetypes
  const phiCheck = scaffolder.detectPhiViolations(archetypes);
  assert.equal(phiCheck.compliant, true);
});

test("Dev Docs 6: Complete Disease Specialty Module Scaffolding Pipeline", () => {
  const scaffolder = new ClinicalModuleScaffolder();
  const result = scaffolder.scaffoldDiseaseModule({
    moduleId: "pediatric_asthma",
    nameAr: "ربو الأطفال والجهاز التنفسي",
    nameEn: "Pediatric Asthma & Pulmonology",
    specialistRole: "Pediatric Pulmonologist",
    redFlagSymptoms: ["cyanosis_silent_chest", "severe_intercostal_retractions"],
    biomarkers: [
      { id: "peak_expiratory_flow", unit: "L/min" },
      { id: "spo2", unit: "%" }
    ]
  });

  assert.equal(result.moduleId, "pediatric_asthma");
  assert.equal(result.specialistRole, "Pediatric Pulmonologist");
  assert.ok(result.questionsSchema.questions.length >= 3);
  assert.equal(typeof result.ruleset.sha256, "string");
  assert.equal(result.ruleset.sha256.length, 64);
  assert.ok(result.codeSnippets.serviceCode.includes("class PediatricAsthmaService"));
  assert.ok(result.codeSnippets.testCode.includes("pediatric_asthma"));
});

test("Dev Docs 7: Developer CLI Argument Parser Verification", () => {
  const parsedCheck = parseArgs(["check-env"]);
  assert.equal(parsedCheck.command, "check-env");

  const parsedScaffold = parseArgs([
    "scaffold",
    "--id", "hypertension",
    "--name-en", "Hypertension",
    "--name-ar", "ضغط الدم",
    "--specialist", "Cardiologist"
  ]);
  assert.equal(parsedScaffold.command, "scaffold");
  assert.equal(parsedScaffold.flags.id, "hypertension");
  assert.equal(parsedScaffold.flags["name-en"], "Hypertension");
  assert.equal(parsedScaffold.flags["name-ar"], "ضغط الدم");
  assert.equal(parsedScaffold.flags.specialist, "Cardiologist");
});
