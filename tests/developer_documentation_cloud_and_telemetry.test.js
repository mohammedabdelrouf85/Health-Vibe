// tests/developer_documentation_cloud_and_telemetry.test.js
// Verification Tests for Developer Tooling Cloud Observability, Telemetry & CI/CD Pipeline

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  ClinicalModuleScaffolder,
  defaultClinicalModuleScaffolder
} = require("../backend/clinical-module-scaffolder");
const app = require("../backend/server");

test("Telemetry 1: Default SRE Telemetry Summary Schema & SLO Indicators", () => {
  const scaffolder = new ClinicalModuleScaffolder();
  const summary = scaffolder.getTelemetrySummary();

  assert.equal(summary.healthy, true);
  assert.equal(summary.service, "health-vibe-developer-tools");
  assert.ok(summary.timestamp);

  // Operations counters
  assert.equal(typeof summary.operations.totalEnvironmentChecks, "number");
  assert.equal(typeof summary.operations.totalTrainingRuns, "number");
  assert.equal(typeof summary.operations.totalScaffoldingRuns, "number");
  assert.equal(typeof summary.operations.successfulScaffoldingRuns, "number");
  assert.equal(typeof summary.operations.failedScaffoldingRuns, "number");

  // Performance metrics
  assert.equal(typeof summary.performance.averageTrainingDurationMs, "number");

  // Security metrics
  assert.equal(typeof summary.securityAndGovernance.zeroPhiViolationsBlockedTotal, "number");
  assert.equal(typeof summary.securityAndGovernance.secretLeaksBlockedTotal, "number");

  // SLO indicators
  assert.equal(summary.slo.targetAvailabilityPct, 99.9);
  assert.ok(summary.slo.availabilityPct >= 0 && summary.slo.availabilityPct <= 100);
  assert.ok(["HEALTHY", "DEGRADED"].includes(summary.slo.status));
});

test("Telemetry 2: Prometheus / OpenMetrics Text Format Serialization", () => {
  const scaffolder = new ClinicalModuleScaffolder();
  const metricsText = scaffolder.getPrometheusMetrics();

  assert.equal(typeof metricsText, "string");
  assert.ok(metricsText.includes("# HELP healthvibe_dev_env_checks_total"));
  assert.ok(metricsText.includes("# TYPE healthvibe_dev_env_checks_total counter"));
  assert.ok(metricsText.includes("# HELP healthvibe_dev_training_runs_total"));
  assert.ok(metricsText.includes("# HELP healthvibe_dev_scaffold_runs_total"));
  assert.ok(metricsText.includes('healthvibe_dev_scaffold_runs_total{status="success"}'));
  assert.ok(metricsText.includes('healthvibe_dev_scaffold_runs_total{status="failure"}'));
  assert.ok(metricsText.includes("# HELP healthvibe_dev_zero_phi_violations_blocked_total"));
  assert.ok(metricsText.includes("# HELP healthvibe_dev_slo_availability_pct"));
});

test("Telemetry 3: Scaffolding and Training Operations Accurately Increment Telemetry Counters", () => {
  const scaffolder = new ClinicalModuleScaffolder();

  // Initial state
  const initial = scaffolder.getTelemetrySummary();
  assert.equal(initial.operations.totalTrainingRuns, 0);
  assert.equal(initial.operations.totalScaffoldingRuns, 0);

  // Run training
  scaffolder.executeModelTrainingWorkflow({ seed: 42, epochs: 2 });
  const afterTrain = scaffolder.getTelemetrySummary();
  assert.equal(afterTrain.operations.totalTrainingRuns, 1);
  assert.equal(afterTrain.performance.samplesCount, 1);

  // Run successful scaffolding
  scaffolder.scaffoldDiseaseModule({
    moduleId: "rheumatology_arthritis",
    nameAr: "التهاب المفاصل والروماتيزم",
    nameEn: "Rheumatoid Arthritis",
    specialistRole: "Rheumatologist",
    redFlagSymptoms: ["acute_septic_arthritis"]
  }, { role: "clinical_admin" });

  const afterScaffold = scaffolder.getTelemetrySummary();
  assert.equal(afterScaffold.operations.totalScaffoldingRuns, 1);
  assert.equal(afterScaffold.operations.successfulScaffoldingRuns, 1);
  assert.equal(afterScaffold.operations.failedScaffoldingRuns, 0);
});

test("Telemetry 4: Security Audit and Zero-PHI Violations Increment Security Telemetry", () => {
  const scaffolder = new ClinicalModuleScaffolder();

  // Try scaffolding a module with PHI leak
  assert.throws(() => {
    scaffolder.scaffoldDiseaseModule({
      moduleId: "leaky_telemetry_test",
      nameAr: "اختبار تسريب",
      nameEn: "Telemetry Leak Test",
      specialistRole: "Investigator",
      redFlagSymptoms: ["emergency_flag", "29810151234567"] // National ID
    }, { role: "clinical_admin" });
  });

  const summary = scaffolder.getTelemetrySummary();
  assert.equal(summary.operations.failedScaffoldingRuns, 1);
  assert.ok(summary.securityAndGovernance.zeroPhiViolationsBlockedTotal >= 1);
});

test("Telemetry 5: Express HTTP Endpoints /api/monitoring/dev-tools & /metrics/dev-tools", async () => {
  let server;
  try {
    server = app.listen(0, "127.0.0.1");
    await new Promise(r => server.once("listening", r));
    const port = server.address().port;

    // 1. JSON Telemetry endpoint
    const resJson = await fetch(`http://127.0.0.1:${port}/api/monitoring/dev-tools`);
    assert.equal(resJson.status, 200);
    const dataJson = await resJson.json();
    assert.equal(dataJson.service, "health-vibe-developer-tools");
    assert.ok(dataJson.operations);

    // 2. Prometheus endpoint
    const resProm = await fetch(`http://127.0.0.1:${port}/metrics/dev-tools`);
    assert.equal(resProm.status, 200);
    assert.ok(resProm.headers.get("content-type").includes("text/plain"));
    const textProm = await resProm.text();
    assert.ok(textProm.includes("healthvibe_dev_scaffold_runs_total"));
  } finally {
    if (server) {
      if (typeof server.closeAllConnections === "function") {
        server.closeAllConnections();
      }
      await new Promise(r => server.close(r));
      server.unref();
    }
  }
});

test("Telemetry 6: 12-Factor Environment Profiles and Fallback Resolution", () => {
  const scaffolder = new ClinicalModuleScaffolder();
  const envInfo = scaffolder.checkEnvironment();

  assert.equal(envInfo.healthy, true);
  assert.ok(envInfo.recommendedPorts.length >= 5);

  const portNumbers = envInfo.recommendedPorts.map(p => p.port);
  assert.ok(portNumbers.includes(3000)); // Web
  assert.ok(portNumbers.includes(4000)); // API
  assert.ok(portNumbers.includes(8000)); // ML
  assert.ok(portNumbers.includes(8080)); // Firestore
  assert.ok(portNumbers.includes(9099)); // Auth
});

test("Telemetry 7: CI/CD Workflow Syntax & Step Definitions Verification", () => {
  const workflowPath = path.resolve(__dirname, "../.github/workflows/developer-tooling-ci.yml");
  assert.ok(fs.existsSync(workflowPath), "developer-tooling-ci.yml must exist in .github/workflows");

  const content = fs.readFileSync(workflowPath, "utf8");
  assert.ok(content.includes("name: Developer Tooling, Scaffolding & Technical Documentation CI"));
  assert.ok(content.includes("dev-cli.js check-env"));
  assert.ok(content.includes("dev-cli.js security-audit"));
  assert.ok(content.includes("dev-cli.js train-model"));
  assert.ok(content.includes("developer_documentation_and_scaffolding.test.js"));
  assert.ok(content.includes("developer_documentation_security_and_isolation.test.js"));
  assert.ok(content.includes("developer_documentation_regression_and_contracts.test.js"));
  assert.ok(content.includes("developer_documentation_ui_and_error_handling.test.js"));
  assert.ok(content.includes("developer_documentation_cloud_and_telemetry.test.js"));
});

test("Telemetry 8: High Concurrency Observability without Data Race or Negative Counters", async () => {
  const scaffolder = new ClinicalModuleScaffolder();

  const operations = Array.from({ length: 20 }, (_, i) => {
    if (i % 2 === 0) {
      return Promise.resolve(scaffolder.executeModelTrainingWorkflow({ seed: i, epochs: 2 }));
    } else {
      return Promise.resolve(scaffolder.scaffoldDiseaseModule({
        moduleId: `concurrency_obs_${i}`,
        nameAr: `وحدة مراقبة تزامنية ${i}`,
        nameEn: `Concurrency Unit ${i}`,
        specialistRole: "Specialist",
        redFlagSymptoms: ["flag_default"]
      }, { role: "super_admin" }));
    }
  });

  await Promise.all(operations);

  const summary = scaffolder.getTelemetrySummary();
  assert.equal(summary.operations.totalTrainingRuns, 10);
  assert.equal(summary.operations.totalScaffoldingRuns, 10);
  assert.equal(summary.operations.successfulScaffoldingRuns, 10);
  assert.equal(summary.operations.failedScaffoldingRuns, 0);
  assert.equal(summary.performance.samplesCount, 10);
  assert.ok(summary.performance.averageTrainingDurationMs >= 0);
});
