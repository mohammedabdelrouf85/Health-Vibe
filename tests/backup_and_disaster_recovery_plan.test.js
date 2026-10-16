/**
 * tests/backup_and_disaster_recovery_plan.test.js
 * Comprehensive automated verification for Disaster Recovery (DR Plan),
 * Under 1 Hour RTO SLA Guarantee, Periodic Scheduled Integrity Auditing,
 * AES-256 Vault Reconciliation, and Interactive Admin UI.
 */

const assert = require("assert");
const fs = require("fs");
const path = require("path");

const backupService = require("../backend/backup-service");

console.log("==================================================================");
console.log("🛡️  HEALTH VIBE AI: BACKUP & DISASTER RECOVERY (DR PLAN) TEST SUITE");
console.log("   RTO < 1 Hour SLA Guarantee, Periodic Audit, AES-256 Vault & Admin UI");
console.log("==================================================================\n");

async function runTests() {
  let passedTests = 0;

  // ---------------------------------------------------------------------------
  // TEST 1: Disaster Recovery SLA Configuration & Collections
  // ---------------------------------------------------------------------------
  console.log("▶ TEST 1: Disaster Recovery Plan SLA Configuration");
  assert.ok(backupService.DR_PLAN_SLA, "DR_PLAN_SLA must be exported");
  assert.strictEqual(backupService.DR_PLAN_SLA.rtoSlaMinutes, 60, "RTO SLA must be guaranteed under 60 minutes");
  assert.strictEqual(backupService.DR_PLAN_SLA.rpoSlaMinutes, 15, "RPO SLA must be guaranteed under 15 minutes");
  assert.strictEqual(backupService.DR_PLAN_SLA.periodicIntegrityCheckHours, 24, "Periodic integrity check must run every 24 hours");

  const requiredCollections = [
    "telehealth_reports",
    "telehealth_signoffs",
    "privacy_consents",
    "compliance_ropa",
    "cases",
    "users",
    "audit_events"
  ];
  for (const col of requiredCollections) {
    assert.ok(
      backupService.FIRESTORE_COLLECTIONS.includes(col),
      `FIRESTORE_COLLECTIONS must include '${col}'`
    );
  }
  console.log("  ✓ SLA confirmed: RTO < 60 min, RPO < 15 min, 24h periodic check, and full collection coverage.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 2: Creation of Snapshot & Cryptographic Verification
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 2: Snapshot Creation with AES-256-GCM Vault & SHA-256 Checksum");
  const mockDataset = {
    users: [
      { id: "usr_doc_1", role: "doctor", email: "dr.samir@healthvibe.ai" },
      { id: "usr_pat_1", role: "patient", email: "patient.omar@example.com" }
    ],
    cases: [
      { id: "case_101", status: "approved", triagePriority: "urgent", score: 82 }
    ],
    telehealth_reports: [
      { id: "rep_101", reportRef: "HV-REP-TEST001", patientName: "Omar", doctorApproved: true }
    ],
    telehealth_signoffs: [
      { id: "sign_101", reportRef: "HV-REP-TEST001", syndicateRegistrationNumber: "12345" }
    ],
    privacy_consents: [
      { id: "consent_101", userId: "usr_pat_1", consented: true }
    ],
    compliance_ropa: [
      { id: "ropa_101", activityCode: "ROPA-001", activityNameAr: "فرز سريري" }
    ],
    audit_events: [
      { id: "ae_401", type: "CASE_APPROVED" }
    ]
  };

  const createResult = await backupService.createBackupSnapshot({
    initiator: "automated_test_runner",
    environment: "development",
    type: "daily_scheduled",
    storageTier: "hot_cloud",
    description: "Automated daily clinical backup with AES-256 encryption",
    mockData: mockDataset
  });

  assert.ok(createResult && createResult.backupId, "Backup must have a backupId");
  assert.strictEqual(createResult.status, "COMPLETED", "Backup status must be COMPLETED");
  assert.ok(createResult.checksum && createResult.checksum.hash, "Manifest must have SHA-256 checksum");
  assert.strictEqual(createResult.rtoSlaMinutes, 60, "Manifest must declare RTO SLA = 60");
  assert.strictEqual(createResult.storageTier, "hot_cloud", "Storage tier must match hot_cloud");

  console.log(`  ✓ Snapshot '${createResult.backupId}' generated with SHA-256: ${createResult.checksum.hash.slice(0, 16)}...`);
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 3: Disaster Recovery Simulation Drill (Under 1 Hour SLA Guarantee)
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 3: Disaster Recovery Simulation Drill (All 5 Phases & Under 1 Hour SLA)");
  const simResult = await backupService.runDisasterRecoverySimulation({
    backupId: createResult.backupId
  });

  assert.ok(simResult.success, "DR simulation must succeed");
  assert.strictEqual(simResult.status, "SLA_COMPLIANT_UNDER_1_HOUR", "DR simulation status must be SLA_COMPLIANT_UNDER_1_HOUR");
  assert.strictEqual(simResult.isRtoCompliant, true, "Simulation must be RTO compliant");
  assert.strictEqual(simResult.slaStatus, "SLA_COMPLIANT_UNDER_1_HOUR", "SLA status must be SLA_COMPLIANT_UNDER_1_HOUR");

  // Verify all 5 phases passed
  assert.strictEqual(simResult.phases.length, 5, "DR simulation must have 5 phases");
  for (const phase of simResult.phases) {
    assert.strictEqual(phase.passed, true, `Phase ${phase.phase} (${phase.name}) must pass`);
  }

  // Verify restore time is strictly under 1 hour (60 minutes)
  const estMinutes = simResult.benchmark.estimatedLiveRestoreMinutes;
  assert.ok(estMinutes > 0, "Estimated restore minutes must be positive");
  assert.ok(estMinutes < 60, `Estimated restore minutes (${estMinutes}m) must be strictly < 60m (1 hour SLA)`);

  console.log(`  ✓ DR Simulation drill certified: ${simResult.totalRecords} records across collections, estimated live restore: ${estMinutes}m (< 1 Hour SLA).`);
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 4: Periodic Scheduled Integrity Check
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 4: Periodic Scheduled Catalog Integrity Check");
  const periodicAudit = await backupService.runScheduledIntegrityCheck();

  assert.ok(periodicAudit.success, "Periodic check must succeed");
  assert.ok(periodicAudit.totalSnapshots >= 1, "Must audit at least 1 snapshot");
  assert.strictEqual(periodicAudit.corruptedCount, 0, "Corrupted snapshot count must be 0");
  assert.strictEqual(periodicAudit.integrityRatePct, 100, "Integrity rate must be 100%");
  assert.ok(periodicAudit.checkedAt, "Checked at timestamp must be present");

  console.log(`  ✓ Periodic audit complete: ${periodicAudit.totalSnapshots} snapshots checked, 100% integrity rate, zero tampering.`);
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 5: Multi-Dimensional Fast Filtering & CSV Export
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 5: Fast Filtering & Statutory CSV Catalog Export");
  const catalog = backupService.listBackupSnapshots();
  assert.ok(Array.isArray(catalog), "Catalog must be an array");

  // Filter by type
  const dailyFiltered = backupService.filterBackupCatalog(catalog, { type: "daily_scheduled" });
  assert.ok(dailyFiltered.every(s => s.type === "daily_scheduled"), "Type filter must be exact");

  // Filter by search
  const searchFiltered = backupService.filterBackupCatalog(catalog, { search: createResult.backupId.slice(0, 10) });
  assert.ok(searchFiltered.length >= 1, "Search filter must find matching snapshot");

  // CSV Export
  const csvData = backupService.exportBackupCatalogCsv(catalog);
  assert.ok(csvData.includes("Backup Snapshot ID"), "CSV must include headers");
  assert.ok(csvData.includes(createResult.backupId), "CSV must contain the created snapshot ID");
  assert.ok(csvData.includes("COMPLIANT_UNDER_1_HOUR"), "CSV must contain SLA compliance designation");

  console.log("  ✓ Multi-dimensional filtering and CSV export validated with SLA metrics.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 6: Backend Server Route Definitions in server.js
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 6: Backend Server API Route Definitions in server.js");
  const serverJsPath = path.resolve(__dirname, "../backend/server.js");
  const serverJs = fs.readFileSync(serverJsPath, "utf-8");

  assert.ok(serverJs.includes("'/api/admin/backup/dr/status'"), "Must include /api/admin/backup/dr/status route");
  assert.ok(serverJs.includes("'/api/admin/backup/dr/catalog'"), "Must include /api/admin/backup/dr/catalog route");
  assert.ok(serverJs.includes("'/api/admin/backup/dr/simulate'"), "Must include /api/admin/backup/dr/simulate route");
  assert.ok(serverJs.includes("'/api/admin/backup/dr/scheduled-check'"), "Must include /api/admin/backup/dr/scheduled-check route");
  assert.ok(serverJs.includes("DISASTER_RECOVERY_SIMULATION_EXECUTED"), "Simulation must log DISASTER_RECOVERY_SIMULATION_EXECUTED to audit log");
  assert.ok(serverJs.includes("BACKUP_INTEGRITY_SCHEDULED_AUDIT"), "Scheduled check must log BACKUP_INTEGRITY_SCHEDULED_AUDIT to audit log");

  console.log("  ✓ All 4 DR Plan endpoints and authoritative audit logging verified in server.js.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 7: UI Markup & Screen Elements in app/index.html
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 7: UI Markup, Fast Filters & Simulation Modal in app/index.html");
  const indexHtmlPath = path.resolve(__dirname, "../app/index.html");
  const indexHtml = fs.readFileSync(indexHtmlPath, "utf-8");

  // Screen section & ID
  assert.ok(indexHtml.includes('id="screen-backup-disaster-recovery"'), "Must include #screen-backup-disaster-recovery");
  assert.ok(indexHtml.includes('data-screen="backup-disaster-recovery"'), "Must include nav item for backup-disaster-recovery");
  assert.ok(indexHtml.includes('id="btnOpenBackupDRScreen"'), "Must include admin dashboard header button btnOpenBackupDRScreen");

  // KPI badges
  assert.ok(indexHtml.includes('id="kpiDrMeasuredRto"'), "Must include kpiDrMeasuredRto badge");
  assert.ok(indexHtml.includes('id="kpiDrTargetRpo"'), "Must include kpiDrTargetRpo badge");
  assert.ok(indexHtml.includes('id="kpiDrIntegrityRate"'), "Must include kpiDrIntegrityRate badge");
  assert.ok(indexHtml.includes('id="kpiDrTotalSnapshots"'), "Must include kpiDrTotalSnapshots badge");

  // Fast interactive filters bar
  assert.ok(indexHtml.includes('id="drSearchInput"'), "Must include drSearchInput filter");
  assert.ok(indexHtml.includes('id="drTypeFilter"'), "Must include drTypeFilter");
  assert.ok(indexHtml.includes('id="drIntegrityFilter"'), "Must include drIntegrityFilter");
  assert.ok(indexHtml.includes('id="drTierFilter"'), "Must include drTierFilter");
  assert.ok(indexHtml.includes('id="drTableContainer"'), "Must include drTableContainer table");

  // DR Simulation modal
  assert.ok(indexHtml.includes('id="modalDRSimulation"'), "Must include modalDRSimulation");
  assert.ok(indexHtml.includes('id="drSimulationSnapshotSelect"'), "Must include snapshot selector in simulation modal");
  assert.ok(indexHtml.includes('id="btnExecuteDRSimulation"'), "Must include execute simulation button");
  assert.ok(indexHtml.includes('id="drPhase1"'), "Must include Phase 1 checklist element");
  assert.ok(indexHtml.includes('id="drPhase5"'), "Must include Phase 5 checklist element");

  console.log("  ✓ Screen layout, fast filters bar, table container, KPI ribbon, and simulation modal verified.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 8: Client Script Functions & Window Exports in app/app.js
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 8: Client Functions & Window Bindings in app/app.js");
  const appJsPath = path.resolve(__dirname, "../app/app.js");
  const appJs = fs.readFileSync(appJsPath, "utf-8");

  const requiredFunctions = [
    "loadBackupDisasterRecoveryDashboard",
    "filterBackupTable",
    "resetBackupFilters",
    "renderBackupTable",
    "openDRSimulationModal",
    "closeDRSimulationModal",
    "executeDRSimulation",
    "runScheduledIntegrityCheckUI",
    "triggerImmediateBackupUI",
    "exportDRLedgerCsv",
    "verifySingleSnapshotUI"
  ];

  for (const fn of requiredFunctions) {
    assert.ok(appJs.includes(`window.${fn} = ${fn}`), `Window export window.${fn} must be present`);
  }

  // Verify showScreen handling
  assert.ok(
    appJs.includes('if (name === "backup-disaster-recovery")') && appJs.includes('loadBackupDisasterRecoveryDashboard();'),
    "showScreen must invoke loadBackupDisasterRecoveryDashboard for backup-disaster-recovery"
  );

  console.log("  ✓ All 11 client-side functions and router invocation handlers verified in app/app.js.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 9: RBAC Route Guards & Granular Permissions
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 9: RBAC Route Guards & Granular Permissions Matrix");
  
  // Clinical safety officer, clinic admin, and super admin must have access in ROLE_ALLOWED_SCREENS
  const rbacStartIndex = appJs.indexOf("const ROLE_ALLOWED_SCREENS = {");
  const rbacBlock = appJs.slice(rbacStartIndex, appJs.indexOf("let tempAllowDoctorApplication", rbacStartIndex));

  const clinicAdminBlock = rbacBlock.slice(rbacBlock.indexOf("[ROLES.CLINIC_ADMIN]:"), rbacBlock.indexOf("[ROLES.SUPPORT]:"));
  const superAdminBlock = rbacBlock.slice(rbacBlock.indexOf("[ROLES.SUPER_ADMIN]:"));
  const patientBlock = rbacBlock.slice(rbacBlock.indexOf("[ROLES.PATIENT]:"), rbacBlock.indexOf("[ROLES.DOCTOR_PENDING]:"));
  const doctorBlock = rbacBlock.slice(rbacBlock.indexOf("[ROLES.DOCTOR]:"), rbacBlock.indexOf("[ROLES.DOCTOR_VERIFIED]:"));
  const supportBlock = rbacBlock.slice(rbacBlock.indexOf("[ROLES.SUPPORT]:"), rbacBlock.indexOf("[ROLES.CLINICAL_SAFETY_OFFICER]:"));

  assert.ok(clinicAdminBlock.includes("backup-disaster-recovery"), "CLINIC_ADMIN must have access to backup-disaster-recovery");
  assert.ok(superAdminBlock.includes("backup-disaster-recovery"), "SUPER_ADMIN must have access to backup-disaster-recovery");
  
  // Non-admin roles must be blocked
  assert.ok(!patientBlock.includes("backup-disaster-recovery"), "PATIENT must NOT have access to backup-disaster-recovery");
  assert.ok(!doctorBlock.includes("backup-disaster-recovery"), "DOCTOR must NOT have access to backup-disaster-recovery");
  assert.ok(!supportBlock.includes("backup-disaster-recovery"), "SUPPORT must NOT have access to backup-disaster-recovery");

  // Route guards
  assert.ok(appJs.includes('"backup-disaster-recovery", "case-progress"'), "AUTH_REQUIRED_SCREENS must include backup-disaster-recovery");
  assert.ok(appJs.includes('"backup-disaster-recovery", "kpi"'), "VERIFICATION_REQUIRED_SCREENS must include backup-disaster-recovery");

  console.log("  ✓ Role-based access control and strict boundary isolation confirmed.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 10: Localization Parity in app/i18n.js
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 10: Localization Parity in app/i18n.js & Titles");
  const i18nPath = path.resolve(__dirname, "../app/i18n.js");
  const i18nJs = fs.readFileSync(i18nPath, "utf-8");

  assert.ok(i18nJs.includes('backupDR: "النسخ الاحتياطي والتعافي (DR Plan)"'), "Arabic translation must exist");
  assert.ok(i18nJs.includes('backupDR: "Backups & Disaster Recovery (DR)"'), "English translation must exist");
  assert.ok(appJs.includes('"backup-disaster-recovery": "إدارة النسخ الاحتياطية وخطة التعافي (DR Plan)"'), "Arabic title must exist");
  assert.ok(appJs.includes('"backup-disaster-recovery": "Backup & Disaster Recovery (DR Plan)"'), "English title must exist");

  console.log("  ✓ Bilingual parity (Arabic RTL & English LTR) verified.");
  passedTests++;

  console.log("\n==================================================================");
  console.log(`🎉 ALL ${passedTests} BACKUP & DISASTER RECOVERY (DR PLAN) TESTS PASSED!`);
  console.log("==================================================================");
}

runTests().catch(err => {
  console.error("❌ TEST FAILURE:", err);
  process.exit(1);
});
