// tests/clinical_staging_sandbox_cloud_and_telemetry.test.js
// Comprehensive Unit & Integration Tests for Clinical Staging Sandbox Cloud Config & Telemetry
// Validating Environment Variable Parsing, Production Security Checks, Concurrency Limits,
// and Prometheus OpenMetrics Exposition.

const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

const {
  ClinicalStagingSandboxService,
  defaultClinicalStagingSandboxService,
  SANDBOX_SESSION_STATUS
} = require("../backend/clinical-staging-sandbox-service");
const app = require("../backend/server");

// Helper to execute local HTTP requests against Express app
function makeRequest(server, path, options = {}) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const port = addr.port;
    const reqOptions = {
      hostname: "127.0.0.1",
      port,
      path,
      method: options.method || "GET",
      headers: options.headers || {}
    };

    const req = http.request(reqOptions, (res) => {
      let body = "";
      res.on("data", (chunk) => { body += chunk; });
      res.on("end", () => {
        let json = null;
        try { json = JSON.parse(body); } catch (_) {}
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body,
          json
        });
      });
    });

    req.on("error", reject);
    if (options.body) {
      req.write(typeof options.body === "string" ? options.body : JSON.stringify(options.body));
    }
    req.end();
  });
}

test("Cloud & Telemetry 1: Default Environment Variable Loading & Fallbacks", () => {
  const service = new ClinicalStagingSandboxService();

  assert.equal(typeof service.baseUrl, "string");
  assert.ok(service.baseUrl.length > 0);
  assert.equal(typeof service.signingSecret, "string");
  assert.ok(service.signingSecret.length > 10);
  assert.equal(typeof service.defaultTtlMinutes, "number");
  assert.equal(service.defaultTtlMinutes, 1440);
  assert.equal(service.maxConcurrentSessions, 50);
  assert.equal(service.enforceZeroPhi, true);
  assert.equal(service.enforceSafetyGuardrail, true);
  assert.equal(service.lockoutDurationMinutes, 15);
});

test("Cloud & Telemetry 2: Custom Environment Variables Overrides", () => {
  const customService = new ClinicalStagingSandboxService({
    baseUrl: "https://custom-staging.healthvibe.eg/",
    signingSecret: "custom_k8s_secret_key_987654321",
    defaultTtlMinutes: 120,
    maxConcurrentSessions: 10,
    enforceZeroPhi: true,
    enforceSafetyGuardrail: true,
    lockoutDurationMinutes: 30
  });

  // Trailing slash stripped
  assert.equal(customService.baseUrl, "https://custom-staging.healthvibe.eg");
  assert.equal(customService.signingSecret, "custom_k8s_secret_key_987654321");
  assert.equal(customService.defaultTtlMinutes, 120);
  assert.equal(customService.maxConcurrentSessions, 10);
  assert.equal(customService.lockoutDurationMinutes, 30);
});

test("Cloud & Telemetry 3: Production Security Warning on Default Secret", () => {
  const prevEnv = process.env.NODE_ENV;
  const warnings = [];
  const originalWarn = console.warn;
  console.warn = (msg) => { warnings.push(msg); };

  try {
    process.env.NODE_ENV = "production";
    new ClinicalStagingSandboxService({
      signingSecret: "healthvibe_clinical_staging_secret_key_2026"
    });
    assert.ok(warnings.some(w => w.includes("default development signingSecret")));
  } finally {
    process.env.NODE_ENV = prevEnv;
    console.warn = originalWarn;
  }
});

test("Cloud & Telemetry 4: Concurrency Limit Enforcement & Session Eviction", () => {
  const service = new ClinicalStagingSandboxService({
    maxConcurrentSessions: 3,
    defaultTtlMinutes: 60
  });

  // Create 3 active sessions
  const s1 = service.createSandboxSession({ reviewerId: "doc_1", reviewerName: "Dr. One" });
  const s2 = service.createSandboxSession({ reviewerId: "doc_2", reviewerName: "Dr. Two" });
  const s3 = service.createSandboxSession({ reviewerId: "doc_3", reviewerName: "Dr. Three" });

  assert.ok(s1.sandboxId);
  assert.ok(s2.sandboxId);
  assert.ok(s3.sandboxId);

  // Attempt to create 4th active session - must be rejected
  assert.throws(() => {
    service.createSandboxSession({ reviewerId: "doc_4", reviewerName: "Dr. Four" });
  }, /MAX_CONCURRENT_SESSIONS_EXCEEDED/);

  // Discard one session to free capacity
  service.discardSession(s1.sandboxId, s1.accessToken);

  // Now 4th session creation must succeed
  const s4 = service.createSandboxSession({ reviewerId: "doc_4", reviewerName: "Dr. Four" });
  assert.ok(s4.sandboxId);
});

test("Cloud & Telemetry 5: Telemetry Summary Schema & SLO Health Indicators", () => {
  const service = new ClinicalStagingSandboxService();

  const session = service.createSandboxSession({
    reviewerId: "telemetry_doc",
    reviewerName: "Dr. Telemetry",
    reviewerRole: "chief_safety_officer"
  });

  // Run simulation
  service.runComparativeSimulation(session.sandboxId, session.accessToken);

  const summary = service.getTelemetrySummary();

  assert.ok(summary.activeSessions >= 1);
  assert.ok(summary.totalSessionsCreated >= 1);
  assert.ok(summary.totalSimulationsRun >= 1);
  assert.ok(typeof summary.overallConcordanceRate === "number");
  assert.equal(summary.sloHealth.status, "HEALTHY");
  assert.equal(summary.sloHealth.concordanceHealthy, true);
  assert.equal(summary.sloHealth.zeroTampering, true);
  assert.equal(summary.canonicalArchetypesCount, 8);
  assert.ok(summary.configuration);
  assert.equal(summary.configuration.defaultTtlMinutes, 1440);
});

test("Cloud & Telemetry 6: Prometheus / OpenMetrics Text Serialization", () => {
  const service = new ClinicalStagingSandboxService();

  const session = service.createSandboxSession({
    reviewerId: "prom_doc",
    reviewerName: "Dr. Prometheus"
  });
  service.runComparativeSimulation(session.sandboxId, session.accessToken);

  const metricsText = service.getPrometheusMetrics();

  assert.ok(typeof metricsText === "string");
  assert.ok(metricsText.includes("# HELP healthvibe_sandbox_sessions_active"));
  assert.ok(metricsText.includes("# TYPE healthvibe_sandbox_sessions_active gauge"));
  assert.ok(metricsText.includes("healthvibe_sandbox_sessions_active"));
  assert.ok(metricsText.includes("healthvibe_sandbox_sessions_created_total"));
  assert.ok(metricsText.includes("healthvibe_sandbox_simulations_total"));
  assert.ok(metricsText.includes("healthvibe_sandbox_concordance_rate_pct"));
  assert.ok(metricsText.includes("healthvibe_sandbox_safety_violations_blocked_total"));
  assert.ok(metricsText.includes("healthvibe_sandbox_zero_phi_violations_blocked_total"));
});

test("Cloud & Telemetry 7: Express HTTP Telemetry & Prometheus Endpoints", async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  try {
    // 1. JSON Telemetry Endpoint
    const resJson = await makeRequest(server, "/api/monitoring/clinical-sandbox");
    assert.equal(resJson.status, 200);
    assert.ok(resJson.headers["content-type"].includes("application/json"));
    assert.ok(typeof resJson.json.activeSessions === "number");
    assert.ok(resJson.json.configuration);

    // 2. Query param format=prometheus
    const resPromQuery = await makeRequest(server, "/api/monitoring/clinical-sandbox?format=prometheus");
    assert.equal(resPromQuery.status, 200);
    assert.ok(resPromQuery.headers["content-type"].includes("text/plain"));
    assert.ok(resPromQuery.body.includes("healthvibe_sandbox_sessions_active"));

    // 3. Header Accept: text/plain
    const resPromHeader = await makeRequest(server, "/api/monitoring/clinical-sandbox", {
      headers: { Accept: "text/plain" }
    });
    assert.equal(resPromHeader.status, 200);
    assert.ok(resPromHeader.headers["content-type"].includes("text/plain"));
    assert.ok(resPromHeader.body.includes("healthvibe_sandbox_simulations_total"));

    // 4. Dedicated /metrics/clinical-sandbox endpoint
    const resMetrics = await makeRequest(server, "/metrics/clinical-sandbox");
    assert.equal(resMetrics.status, 200);
    assert.ok(resMetrics.headers["content-type"].includes("text/plain"));
    assert.ok(resMetrics.body.includes("healthvibe_sandbox_concordance_rate_pct"));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
