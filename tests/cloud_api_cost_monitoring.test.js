/**
 * tests/cloud_api_cost_monitoring.test.js
 * Comprehensive automated verification for Cloud & External API Cost Monitoring:
 * - 5,000 EGP Starting Phase Budget Envelope
 * - Multi-Tier Threshold Alerts (70%, 85%, 95%, 100%)
 * - Automated Financial Circuit Breaker & Throttling
 * - Service Consumption Ledger & Multi-Criteria Filtering
 * - Regulatory CSV Exporter
 * - Granular RBAC Role Enforcement & Firestore Audit Trails
 * - Interactive Admin UI & DOM Contract Verification
 */

const assert = require("assert");
const fs = require("fs");
const path = require("path");

const ROOT_DIR = path.resolve(__dirname, "..");
const SERVER_JS_PATH = path.join(ROOT_DIR, "backend", "server.js");
const AUDIT_SERVICE_PATH = path.join(ROOT_DIR, "backend", "audit-service.js");
const COST_SERVICE_PATH = path.join(ROOT_DIR, "backend", "cost-monitoring-service.js");
const INDEX_HTML_PATH = path.join(ROOT_DIR, "app", "index.html");
const APP_JS_PATH = path.join(ROOT_DIR, "app", "app.js");

console.log("==================================================================");
console.log("💰 HEALTH VIBE AI: CLOUD & EXTERNAL API COST MONITORING TEST SUITE");
console.log("   5,000 EGP Starting Budget, Circuit Breakers, RBAC & Admin UI");
console.log("==================================================================\n");

const auditService = require(AUDIT_SERVICE_PATH);
const costService = require(COST_SERVICE_PATH);
const serverJs = fs.readFileSync(SERVER_JS_PATH, "utf-8");
const indexHtml = fs.readFileSync(INDEX_HTML_PATH, "utf-8");
const appJs = fs.readFileSync(APP_JS_PATH, "utf-8");

async function runTests() {
  let passedTests = 0;

  // ---------------------------------------------------------------------------
  // TEST 1: Budget Ceiling & Core Monitored Services Specification
  // ---------------------------------------------------------------------------
  console.log("▶ TEST 1: Budget Ceiling (5,000 EGP) & Core Cloud/API Services");
  assert.strictEqual(costService.INITIAL_PHASE_BUDGET_EGP, 5000.0, "Initial phase budget ceiling must be 5,000 EGP");
  assert.strictEqual(costService.DEFAULT_USD_TO_EGP_RATE, 50.0, "Reference FX rate must be 50.0 EGP/USD");

  const requiredServices = [
    "GEMINI_AI",
    "FIRESTORE_DB",
    "CLOUD_STORAGE",
    "WHATSAPP_API",
    "SENDGRID_EMAIL",
    "APP_CHECK_SECURITY"
  ];

  for (const sKey of requiredServices) {
    const s = costService.MONITORED_SERVICES[sKey];
    assert.ok(s, `Service ${sKey} must be defined in MONITORED_SERVICES`);
    assert.ok(s.id, `Service ${sKey} must have an id`);
    assert.ok(s.name, `Service ${sKey} must have an English name`);
    assert.ok(s.nameAr, `Service ${sKey} must have an Arabic name`);
    assert.ok(s.provider, `Service ${sKey} must have a provider`);
    assert.ok(s.unitCostEgp > 0, `Service ${sKey} must have positive unit cost in EGP`);
    assert.ok(s.monthlyAllocatedBudgetEgp > 0, `Service ${sKey} must have an allocated monthly budget in EGP`);
  }

  // Sum of allocated budgets should match or be within 5,000 EGP
  const totalAllocated = Object.values(costService.MONITORED_SERVICES).reduce(
    (sum, s) => sum + s.monthlyAllocatedBudgetEgp,
    0
  );
  assert.ok(
    totalAllocated <= 5000.0,
    `Total allocated budget across services (${totalAllocated} EGP) must not exceed 5,000 EGP`
  );

  console.log(`  ✓ 5,000 EGP budget ceiling verified with all ${requiredServices.length} core cloud/external services.`);
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 2: Multi-Tier Threshold Engine (70%, 85%, 95%, 100%)
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 2: Multi-Tier Alert Threshold Engine (70%, 85%, 95%, 100%)");
  assert.strictEqual(costService.BUDGET_THRESHOLDS.WARNING_PCT, 70.0, "Early warning threshold must be 70%");
  assert.strictEqual(costService.BUDGET_THRESHOLDS.DANGER_PCT, 85.0, "High spend threshold must be 85%");
  assert.strictEqual(costService.BUDGET_THRESHOLDS.CRITICAL_PCT, 95.0, "Critical alert threshold must be 95%");
  assert.strictEqual(costService.BUDGET_THRESHOLDS.CEILING_PCT, 100.0, "Ceiling circuit breaker threshold must be 100%");

  // Scenario A: Under 70% (Healthy)
  costService.resetConsumptionStateForTesting({
    services: {
      gemini_ai: { unitsConsumed: 100000 }, // 750 EGP
      firestore_db: { unitsConsumed: 1000 }, // 60 EGP
      cloud_storage: { unitsConsumed: 50 },  // 65 EGP
      whatsapp_api: { unitsConsumed: 200 },  // 250 EGP
      sendgrid_email: { unitsConsumed: 2 },  // 80 EGP
      app_check_security: { unitsConsumed: 100 } // 25 EGP
    }
  }); // Total ~1,230 EGP (24.6% of 5,000)
  let status = costService.getFinancialAndTechnicalStatus();
  assert.strictEqual(status.thresholdStatus.alertLevel, "HEALTHY_WITHIN_BUDGET");
  assert.strictEqual(status.circuitBreaker.isActive, false);

  // Scenario B: >= 70% (< 85%) (Early Warning - 3,500 EGP)
  costService.resetConsumptionStateForTesting({
    clean: true,
    services: {
      gemini_ai: { unitsConsumed: 480000 } // 3,600 EGP (72%)
    }
  });
  status = costService.getFinancialAndTechnicalStatus();
  assert.strictEqual(status.thresholdStatus.alertLevel, "EARLY_BUDGET_WARNING");
  assert.ok(status.thresholdStatus.messageAr.includes("70%"));

  // Scenario C: >= 85% (< 95%) (High Spend - 4,250 EGP)
  costService.resetConsumptionStateForTesting({
    clean: true,
    services: {
      gemini_ai: { unitsConsumed: 580000 } // 4,350 EGP (87%)
    }
  });
  status = costService.getFinancialAndTechnicalStatus();
  assert.strictEqual(status.thresholdStatus.alertLevel, "HIGH_SPEND_WARNING");
  assert.ok(status.thresholdStatus.messageAr.includes("85%"));

  // Scenario D: >= 95% (< 100%) (Critical Alert - 4,750 EGP)
  costService.resetConsumptionStateForTesting({
    clean: true,
    services: {
      gemini_ai: { unitsConsumed: 640000 } // 4,800 EGP (96%)
    }
  });
  status = costService.getFinancialAndTechnicalStatus();
  assert.strictEqual(status.thresholdStatus.alertLevel, "CRITICAL_BUDGET_ALERT");
  assert.ok(status.thresholdStatus.messageAr.includes("95%"));

  // Scenario E: >= 100% (Ceiling Exceeded - 5,000 EGP -> Automated Circuit Breaker)
  costService.resetConsumptionStateForTesting({
    clean: true,
    services: {
      gemini_ai: { unitsConsumed: 680000 } // 5,100 EGP (102%)
    }
  });
  status = costService.getFinancialAndTechnicalStatus();
  assert.strictEqual(status.thresholdStatus.alertLevel, "BUDGET_CEILING_EXCEEDED");
  assert.strictEqual(status.circuitBreaker.isActive, true, "Circuit breaker must automatically trigger when ceiling exceeded");
  assert.ok(status.circuitBreaker.triggeredAt, "Circuit breaker trigger timestamp must be recorded");

  console.log("  ✓ All 4 budget threshold stages & automated circuit breaker trigger validated.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 3: Manual & Automated Circuit Breaker Governor
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 3: Circuit Breaker Posture, Selective Throttling & Manual Controls");
  // Reset state to healthy
  costService.resetConsumptionStateForTesting({ circuitBreakerActive: false });
  let cbResult = costService.setCircuitBreakerState(true, "Manual administrative test drill");
  assert.strictEqual(cbResult.isActive, true);
  assert.strictEqual(cbResult.reason, "Manual administrative test drill");

  // Check that throttlable services reflect throttled status in ledger
  const ledgerResult = costService.getServiceConsumptionLedger();
  const geminiItem = ledgerResult.ledger.find(s => s.serviceId === "gemini_ai");
  const firestoreItem = ledgerResult.ledger.find(s => s.serviceId === "firestore_db");
  assert.strictEqual(geminiItem.isCurrentlyThrottled, true, "Gemini AI (non-essential triage) must be throttled");
  assert.strictEqual(firestoreItem.isCurrentlyThrottled, false, "Firestore DB (essential core) must NOT be throttled");

  // Deactivate circuit breaker
  cbResult = costService.setCircuitBreakerState(false);
  assert.strictEqual(cbResult.isActive, false);

  console.log("  ✓ Circuit breaker armed/active state and selective service throttling validated.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 4: Multi-Dimensional Fast Filtering & Search
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 4: Service Consumption Ledger & Multi-Criteria Filtering Engine");
  const allLedger = costService.getServiceConsumptionLedger().ledger;
  assert.strictEqual(allLedger.length, 6, "Must contain all 6 monitored cloud services");

  // Filter by provider
  const googleServices = costService.filterCostLedger(allLedger, { provider: "Google" });
  assert.strictEqual(googleServices.length, 4, "Must find 4 Google services (Gemini, Firestore, Storage, App Check)");

  // Filter by category
  const aiServices = costService.filterCostLedger(allLedger, { category: "generative_ai" });
  assert.strictEqual(aiServices.length, 1, "Must find 1 generative_ai service");
  assert.strictEqual(aiServices[0].serviceId, "gemini_ai");

  // Search by Arabic text
  const waSearch = costService.filterCostLedger(allLedger, { search: "واتساب" });
  assert.strictEqual(waSearch.length, 1, "Must find WhatsApp API service via Arabic keyword");
  assert.strictEqual(waSearch[0].serviceId, "whatsapp_api");

  // Filter with single argument { search, provider }
  const singleArgFiltered = costService.filterCostLedger({ provider: "Twilio" });
  assert.strictEqual(singleArgFiltered.length, 1, "filterCostLedger must support single argument options object");
  assert.strictEqual(singleArgFiltered[0].serviceId, "sendgrid_email");

  console.log("  ✓ Multi-dimensional filtering by provider, category, search query (AR/EN) verified.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 5: CSV Financial Exporter
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 5: Regulatory CSV Financial Exporter");
  const csvData = costService.exportCostLedgerCsv(allLedger);
  assert.ok(typeof csvData === "string" && csvData.length > 0, "CSV export must produce a non-empty string");
  assert.ok(csvData.includes("Service ID"), "CSV must include 'Service ID' header");
  assert.ok(csvData.includes("Total Cost (EGP)"), "CSV must include 'Total Cost (EGP)' header");
  assert.ok(csvData.includes("% of 5000 EGP Budget"), "CSV must include '% of 5000 EGP Budget' header");
  assert.ok(csvData.includes("gemini_ai"), "CSV must include gemini_ai row");
  assert.ok(csvData.includes("whatsapp_api"), "CSV must include whatsapp_api row");

  console.log("  ✓ CSV export generated with all headers, currencies, and service rows.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 6: Simulated Usage Spike Drills
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 6: Usage Spike Simulation Engine");
  const baselineStatus = costService.getFinancialAndTechnicalStatus();
  const baselineEgp = baselineStatus.totalCostEgp;

  // Add 10,000 1K tokens to Gemini (unit cost = 0.0075 EGP -> 75 EGP)
  const simResult = costService.recordServiceUsage("gemini_ai", 10000, "Automated load test spike");
  assert.strictEqual(simResult.serviceId, "gemini_ai");
  assert.strictEqual(simResult.unitsAdded, 10000);
  assert.strictEqual(simResult.costEgp, 75.0);

  const updatedStatus = costService.getFinancialAndTechnicalStatus();
  assert.strictEqual(
    Number((updatedStatus.totalCostEgp - baselineEgp).toFixed(2)),
    75.0,
    "Total spend must increase by exactly 75 EGP after 10K unit simulation"
  );

  console.log("  ✓ Usage spike simulation correctly computes incremental EGP and updates financial status.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 7: Audit Event Types Registration in audit-service.js
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 7: Audit Service Event Types Registration");
  const expectedCostAuditEvents = [
    "COST_DASHBOARD_VIEWED",
    "COST_LEDGER_EXPORTED",
    "COST_CIRCUIT_BREAKER_TOGGLED",
    "COST_USAGE_SIMULATED",
    "COST_ALERT_TRIGGERED",
    "COST_ACCESS_DENIED"
  ];

  for (const evt of expectedCostAuditEvents) {
    assert.ok(
      auditService.AUDIT_EVENT_TYPES[evt] === evt,
      `AUDIT_EVENT_TYPES.${evt} must be registered in backend/audit-service.js`
    );
  }

  console.log(`  ✓ All ${expectedCostAuditEvents.length} cost audit event types registered in audit-service.js.`);
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 8: Server Endpoints & Granular RBAC Middleware Guard in server.js
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 8: Server Endpoints & RBAC Protection Matrix in server.js");
  assert.ok(serverJs.includes("function requireCostMonitoringRole("), "server.js must define requireCostMonitoringRole middleware");
  assert.ok(serverJs.includes("COST_ACCESS_DENIED"), "requireCostMonitoringRole must log COST_ACCESS_DENIED upon forbidden access");

  // Endpoint 1: GET /api/admin/cost/status (super_admin, clinical_safety_officer, clinic_admin)
  assert.ok(
    serverJs.includes("app.get('/api/admin/cost/status', requireAuth, requireCostMonitoringRole(['super_admin', 'clinical_safety_officer', 'clinic_admin'], 'VIEW_COST_STATUS')"),
    "GET /api/admin/cost/status must permit super_admin, clinical_safety_officer, and clinic_admin"
  );

  // Endpoint 2: GET /api/admin/cost/ledger (super_admin, clinical_safety_officer, clinic_admin)
  assert.ok(
    serverJs.includes("app.get('/api/admin/cost/ledger', requireAuth, requireCostMonitoringRole(['super_admin', 'clinical_safety_officer', 'clinic_admin'], 'VIEW_COST_LEDGER')"),
    "GET /api/admin/cost/ledger must permit super_admin, clinical_safety_officer, and clinic_admin"
  );

  // Endpoint 3: POST /api/admin/cost/circuit-breaker (super_admin only)
  assert.ok(
    serverJs.includes("app.post('/api/admin/cost/circuit-breaker', requireAuth, requireCostMonitoringRole(['super_admin'], 'TOGGLE_CIRCUIT_BREAKER')"),
    "POST /api/admin/cost/circuit-breaker must be strictly restricted to super_admin"
  );

  // Endpoint 4: POST /api/admin/cost/simulate-usage (super_admin & clinical_safety_officer)
  assert.ok(
    serverJs.includes("app.post('/api/admin/cost/simulate-usage', requireAuth, requireCostMonitoringRole(['super_admin', 'clinical_safety_officer'], 'SIMULATE_COST_USAGE')"),
    "POST /api/admin/cost/simulate-usage must permit super_admin and clinical_safety_officer"
  );

  console.log("  ✓ All 4 cost endpoints strictly protected by granular sub-role boundaries.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 9: Frontend HTML Markup Contract in index.html
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 9: Frontend UI Markup & Elements Contract in app/index.html");
  assert.ok(indexHtml.includes('id="screen-cloud-cost-monitoring"'), "index.html must include #screen-cloud-cost-monitoring");
  assert.ok(indexHtml.includes('data-screen="cloud-cost-monitoring"'), "index.html sidebar must include nav item for cloud-cost-monitoring");
  assert.ok(indexHtml.includes('id="costProgressBar"'), "index.html must include #costProgressBar");
  assert.ok(indexHtml.includes('id="costBudgetBarLabel"'), "index.html must include #costBudgetBarLabel");
  assert.ok(indexHtml.includes('id="costAlertBanner"'), "index.html must include #costAlertBanner");
  assert.ok(indexHtml.includes('id="costKpiTotalSpend"'), "index.html must include #costKpiTotalSpend");
  assert.ok(indexHtml.includes('id="costKpiRemainingBudget"'), "index.html must include #costKpiRemainingBudget");
  assert.ok(indexHtml.includes('id="costKpiProjectedEom"'), "index.html must include #costKpiProjectedEom");
  assert.ok(indexHtml.includes('id="costKpiTotalCalls"'), "index.html must include #costKpiTotalCalls");
  assert.ok(indexHtml.includes('id="costKpiCircuitBreakerStatus"'), "index.html must include #costKpiCircuitBreakerStatus");
  assert.ok(indexHtml.includes('id="costSearchInput"'), "index.html must include #costSearchInput");
  assert.ok(indexHtml.includes('id="costProviderFilter"'), "index.html must include #costProviderFilter");
  assert.ok(indexHtml.includes('id="costCategoryFilter"'), "index.html must include #costCategoryFilter");
  assert.ok(indexHtml.includes('id="costStatusFilter"'), "index.html must include #costStatusFilter");
  assert.ok(indexHtml.includes('id="costTableContainer"'), "index.html must include #costTableContainer");
  assert.ok(indexHtml.includes('id="modalCostCircuitBreaker"'), "index.html must include #modalCostCircuitBreaker");
  assert.ok(indexHtml.includes('id="modalCostSimulate"'), "index.html must include #modalCostSimulate");

  console.log("  ✓ All required UI elements, KPI panels, filters, and modals verified in index.html.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 10: Client Script Handlers & Navigation Engine in app.js
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 10: Client-Side Controller & Navigation Bindings in app/app.js");
  assert.ok(appJs.includes('"cloud-cost-monitoring"'), "app.js must register cloud-cost-monitoring in screen mappings");
  assert.ok(appJs.includes("loadCloudCostMonitoringDashboard"), "app.js must define loadCloudCostMonitoringDashboard");
  assert.ok(appJs.includes("filterCostTable"), "app.js must define filterCostTable");
  assert.ok(appJs.includes("resetCostFilters"), "app.js must define resetCostFilters");
  assert.ok(appJs.includes("renderCostTable"), "app.js must define renderCostTable");
  assert.ok(appJs.includes("exportCostLedgerCsv"), "app.js must define exportCostLedgerCsv");
  assert.ok(appJs.includes("openCostCircuitBreakerModal"), "app.js must define openCostCircuitBreakerModal");
  assert.ok(appJs.includes("saveCircuitBreakerState"), "app.js must define saveCircuitBreakerState");
  assert.ok(appJs.includes("openSimulateCostModal"), "app.js must define openSimulateCostModal");
  assert.ok(appJs.includes("executeSimulateCostUsage"), "app.js must define executeSimulateCostUsage");

  // Check showScreen triggers loadCloudCostMonitoringDashboard
  assert.ok(
    appJs.includes('if (name === "cloud-cost-monitoring")'),
    "showScreen in app.js must call loadCloudCostMonitoringDashboard when navigating to cloud-cost-monitoring"
  );

  console.log("  ✓ Client controller methods, global hooks, and screen transitions verified in app.js.");
  passedTests++;

  console.log("\n==================================================================");
  console.log(`🎉 ALL ${passedTests} CLOUD & API COST MONITORING TESTS PASSED WITH 100% SUCCESS!`);
  console.log("==================================================================");
}

runTests().catch(err => {
  console.error("❌ TEST SUITE FAILED:", err);
  process.exit(1);
});
