// tests/developer_documentation_regression_and_contracts.test.js
// Verification Tests & Invariant Contracts for Developer Documentation & Scaffolding Tooling
// Validating Determinism, Non-Interference, High Concurrency, Governance Integration, and Resilience.

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  ClinicalModuleScaffolder
} = require("../backend/clinical-module-scaffolder");
const {
  getRulesRegistry,
  proposeRuleVersion,
  reviewAndApproveRuleVersion,
  activateRuleVersion,
  evaluateRulesWithProvenance
} = require("../backend/clinical-rules-governance");

test("Contract 1: Deterministic Module Scaffolding Invariance", () => {
  const scaffolder = new ClinicalModuleScaffolder();

  const spec = {
    moduleId: "chronic_kidney_disease",
    nameAr: "الاعتلال الكلوي المزمن",
    nameEn: "Chronic Kidney Disease",
    specialistRole: "Nephrologist",
    redFlagSymptoms: ["acute_anuria", "uremic_encephalopathy"],
    biomarkers: [
      { id: "egfr", unit: "mL/min/1.73m2" },
      { id: "serum_creatinine", unit: "mg/dL" }
    ]
  };

  const run1 = scaffolder.scaffoldDiseaseModule(spec);
  const run2 = scaffolder.scaffoldDiseaseModule(spec);

  // Exact deterministic fingerprint match
  assert.equal(run1.ruleset.sha256, run2.ruleset.sha256);
  assert.equal(run1.canonicalArchetypes.length, run2.canonicalArchetypes.length);
  assert.equal(run1.codeSnippets.serviceCode, run2.codeSnippets.serviceCode);
  assert.equal(run1.codeSnippets.testCode, run2.codeSnippets.testCode);
});

test("Contract 2: Non-Interference & Zero Production Pollution", () => {
  const scaffolder = new ClinicalModuleScaffolder();

  // Snapshot active production respiratory ruleset before scaffolding
  const baselineBefore = getRulesRegistry("breathing-triage");
  const activeVersionBefore = baselineBefore.activeVersion;
  const sha256Before = baselineBefore.versions[activeVersionBefore].sha256;

  // Scaffold multiple new clinical specialty modules
  scaffolder.scaffoldDiseaseModule({
    moduleId: "pediatric_pulmonology",
    nameAr: "طب رئة الأطفال",
    nameEn: "Pediatric Pulmonology",
    specialistRole: "Pediatric Pulmonologist",
    redFlagSymptoms: ["stridor_at_rest", "cyanosis"]
  });

  scaffolder.scaffoldDiseaseModule({
    moduleId: "cardiac_heart_failure",
    nameAr: "قصور عضلة القلب",
    nameEn: "Congestive Heart Failure",
    specialistRole: "Cardiologist",
    redFlagSymptoms: ["acute_pulmonary_edema_pink_froth"]
  });

  // Verify baseline production ruleset remains 100% pristine
  const baselineAfter = getRulesRegistry("breathing-triage");
  assert.equal(baselineAfter.activeVersion, activeVersionBefore);
  assert.equal(baselineAfter.versions[baselineAfter.activeVersion].sha256, sha256Before);
});

test("Contract 3: High-Throughput Concurrency without Race Conditions", async () => {
  const scaffolder = new ClinicalModuleScaffolder();
  const CONCURRENT_RUNS = 25;

  const tasks = [];
  for (let i = 0; i < CONCURRENT_RUNS; i++) {
    tasks.push(new Promise((resolve) => {
      const res = scaffolder.scaffoldDiseaseModule({
        moduleId: `test_specialty_${i}`,
        nameAr: `تخصص تجريبي ${i}`,
        nameEn: `Experimental Specialty ${i}`,
        specialistRole: "Medical Specialist",
        redFlagSymptoms: [`red_flag_${i}`]
      });
      const audit = scaffolder.auditModuleSecurity(res.ruleset);
      resolve({ res, audit });
    }));
  }

  const results = await Promise.all(tasks);
  assert.equal(results.length, CONCURRENT_RUNS);

  // Assert every run produced valid SHA-256 and passed audit
  results.forEach((r, idx) => {
    assert.equal(r.res.moduleId, `test_specialty_${idx}`);
    assert.equal(r.res.ruleset.sha256.length, 64);
    assert.equal(r.audit.passed, true);
  });
});

test("Contract 4: Full E2E Governance Lifecycle Integration", () => {
  const scaffolder = new ClinicalModuleScaffolder();

  // 1. Scaffold module
  const scaffoldResult = scaffolder.scaffoldDiseaseModule({
    moduleId: "endocrinology_thyroid",
    nameAr: "اضطرابات الغدة الدرقية",
    nameEn: "Thyroid Disorders & Endocrinology",
    specialistRole: "Consultant Endocrinologist",
    redFlagSymptoms: ["thyroid_storm_hyperpyrexia", "myxedema_coma"],
    biomarkers: [{ id: "tsh", unit: "mIU/L" }]
  });

  // 2. Propose candidate rule version in governance (must follow HealthVibe-Rules-vX.Y)
  const candidateVersionName = `HealthVibe-Rules-v2.5`;
  const proposed = proposeRuleVersion({
    ruleSetId: "breathing-triage",
    version: candidateVersionName,
    changelog: { ar: "مسودة أولية معتمدة", en: "Initial scaffolded candidate" },
    proposedBy: { name: "Dr. Developer Lead", role: "lead_engineer" },
    scoreThresholds: { urgent: 6, high: 3 },
    rules: {
      RULE_THYROID_CRISIS: { points: 10, ar: "طوارئ عاصفة الغدة الدرقية", en: "Thyroid storm emergency" }
    }
  });
  assert.equal(proposed.status, "in_review");

  // 3. Approve candidate in registry
  const approved = reviewAndApproveRuleVersion({
    ruleSetId: "breathing-triage",
    version: candidateVersionName,
    reviewerName: "Dr. Chief Safety Officer",
    reviewerQualification: "Consultant Endocrinologist",
    licenseNumber: "EGY-MED-99411",
    clinicalNotes: "Verified via automated scaffolding test",
    approvedByUid: "DOC-99411"
  });
  assert.equal(approved.status, "approved");

  // 4. Authoritatively activate candidate
  activateRuleVersion({
    ruleSetId: "breathing-triage",
    version: candidateVersionName,
    authorizedBy: { name: "Dr. Chief Safety Officer", role: "chief_safety_officer" }
  });

  const registry = getRulesRegistry("breathing-triage");
  assert.equal(registry.activeVersion, candidateVersionName);
});

test("Contract 5: Backward-Compatibility & Schema Evolution Invariance", () => {
  const scaffolder = new ClinicalModuleScaffolder();

  const moduleResult = scaffolder.scaffoldDiseaseModule({
    moduleId: "gastro_hepatology",
    nameAr: "أمراض الجهاز الهضمي والكبد",
    nameEn: "Gastroenterology & Hepatology",
    specialistRole: "Hepatologist",
    redFlagSymptoms: ["hematemesis", "acute_hepatic_encephalopathy"]
  });

  // Dynamically instantiate the generated service logic cleanly using module wrapper
  const customModule = { exports: {} };
  const fn = new Function('module', 'exports', 'require', moduleResult.codeSnippets.serviceCode);
  fn(customModule, customModule.exports, require);
  const ServiceClass = customModule.exports.GastroHepatologyService;
  assert.ok(typeof ServiceClass === "function");
  const service = new ServiceClass();

  // Legacy assessment input without new optional biomarker fields
  const legacyEval = service.evaluateTriage({
    vitals: { heartRate: 75 },
    redFlags: []
  });
  assert.equal(legacyEval.urgency, "routine");
  assert.equal(legacyEval.score, 0);

  // Modern assessment with emergency red flags
  const emergencyEval = service.evaluateTriage({
    vitals: { heartRate: 110 },
    redFlags: ["hematemesis"]
  });
  assert.equal(emergencyEval.urgency, "emergency");
  assert.equal(emergencyEval.score, 10);
});

test("Contract 6: Model Training Determinism & Monotonic Calibration", () => {
  const scaffolder = new ClinicalModuleScaffolder();

  // Run 1 with seed 42
  const run1 = scaffolder.executeModelTrainingWorkflow({
    targetSpecialty: "respiratory_triage",
    epochs: 10,
    sampleSize: 200,
    seed: 42
  });

  // Run 2 with seed 42
  const run2 = scaffolder.executeModelTrainingWorkflow({
    targetSpecialty: "respiratory_triage",
    epochs: 10,
    sampleSize: 200,
    seed: 42
  });

  // Determinism Invariance
  assert.equal(run1.weightSha256, run2.weightSha256);
  assert.equal(run1.calibrationTemperature, run2.calibrationTemperature);
  assert.equal(run1.finalMetrics.loss, run2.finalMetrics.loss);
  assert.equal(run1.finalMetrics.ece, run2.finalMetrics.ece);

  // Monotonic calibration check (calibration temperature must be physiological)
  assert.ok(run1.calibrationTemperature >= 1.0 && run1.calibrationTemperature <= 1.5);
});

test("Contract 7: Malformed Ingress & Invariant Resilience", () => {
  const scaffolder = new ClinicalModuleScaffolder();

  // Null input
  assert.throws(() => {
    scaffolder.scaffoldDiseaseModule(null);
  }, /CLINICAL_MODULE_SPEC_INVALID/);

  // Empty object
  assert.throws(() => {
    scaffolder.scaffoldDiseaseModule({});
  }, /CLINICAL_MODULE_SPEC_INVALID/);

  // Invalid module ID with spaces
  assert.throws(() => {
    scaffolder.scaffoldDiseaseModule({ moduleId: "invalid id with spaces" });
  }, /CLINICAL_MODULE_SPEC_INVALID/);

  // Missing Arabic name
  assert.throws(() => {
    scaffolder.scaffoldDiseaseModule({
      moduleId: "valid_id",
      nameEn: "Valid English",
      nameAr: "",
      specialistRole: "Specialist",
      redFlagSymptoms: ["flag_1"]
    });
  }, /nameAr must be a valid Arabic title/);
});

test("Contract 8: CLI Argument Parsing & Command Execution Contracts", () => {
  const { parseArgs } = require("../scripts/dev-cli");

  const checkCmd = parseArgs(["check-env"]);
  assert.equal(checkCmd.command, "check-env");

  const trainCmd = parseArgs(["train-model", "--specialty", "asthma", "--epochs", "20"]);
  assert.equal(trainCmd.command, "train-model");
  assert.equal(trainCmd.flags.specialty, "asthma");
  assert.equal(trainCmd.flags.epochs, "20");

  const auditCmd = parseArgs(["security-audit", "dataset/development_dataset.json"]);
  assert.equal(auditCmd.command, "security-audit");
  assert.equal(auditCmd.target, "dataset/development_dataset.json");
});
