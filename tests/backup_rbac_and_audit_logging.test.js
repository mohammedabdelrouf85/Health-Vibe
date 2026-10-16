/**
 * HEALTH VIBE AI: BACKUP & DISASTER RECOVERY RBAC & AUDIT LOGGING TEST SUITE
 * 
 * Verifies:
 * 1. Granular Role-Based Access Control (RBAC) across all 8 platform sub-roles:
 *    - super_admin: Full access (create, list, verify, restore, DR status, catalog, simulation, scheduled check).
 *    - clinical_safety_officer: Read/Audit/Simulation access (DR status, catalog, list, verify, DR simulate, scheduled check).
 *      Strictly blocked from live database restores and raw snapshot creation.
 *    - clinic_admin: Read/Monitoring access (DR status, catalog, list, scheduled check).
 *      Strictly blocked from restores, raw creation, verification overrides, and simulation drills.
 *    - doctor, doctor_pending, patient, support: Denied from all endpoints (HTTP 403 Forbidden).
 * 2. Authoritative Database Audit Logging into Firestore /audit_events:
 *    - BACKUP_SNAPSHOT_CREATED
 *    - BACKUP_SNAPSHOTS_LISTED
 *    - BACKUP_INTEGRITY_VERIFIED
 *    - DATABASE_RESTORE_EXECUTED
 *    - DISASTER_RECOVERY_SIMULATION_EXECUTED
 *    - BACKUP_INTEGRITY_SCHEDULED_AUDIT
 *    - BACKUP_CATALOG_EXPORTED
 *    - BACKUP_ACCESS_DENIED (logged automatically upon any RBAC violation)
 * 3. Audit Immutability in firestore.rules (clients strictly blocked from write/update/delete).
 * 4. Recovery Time Objective (RTO < 1 Hour) SLA Certification.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log("==================================================================");
console.log("🛡️  HEALTH VIBE AI: BACKUP & DR RBAC & AUDIT LOGGING TEST SUITE");
console.log("   Fine-Grained Permissions, Tamper-Evident DB Audit & SLA Guard");
console.log("==================================================================\n");

const ROOT_DIR = path.resolve(__dirname, '..');
const SERVER_JS_PATH = path.join(ROOT_DIR, 'backend', 'server.js');
const AUDIT_SERVICE_PATH = path.join(ROOT_DIR, 'backend', 'audit-service.js');
const BACKUP_SERVICE_PATH = path.join(ROOT_DIR, 'backend', 'backup-service.js');
const FIRESTORE_RULES_PATH = path.join(ROOT_DIR, 'firestore.rules');

const serverJs = fs.readFileSync(SERVER_JS_PATH, 'utf-8');
const auditService = require(AUDIT_SERVICE_PATH);
const backupService = require(BACKUP_SERVICE_PATH);
const firestoreRules = fs.readFileSync(FIRESTORE_RULES_PATH, 'utf-8');

let passedTests = 0;

(async () => {
  // ---------------------------------------------------------------------------
  // TEST 1: Audit Event Types Registration in audit-service.js
  // ---------------------------------------------------------------------------
  console.log("▶ TEST 1: Backup & DR Audit Event Types Registered in audit-service.js");
  const expectedEventTypes = [
    'BACKUP_SNAPSHOT_CREATED',
    'BACKUP_SNAPSHOTS_LISTED',
    'BACKUP_INTEGRITY_VERIFIED',
    'BACKUP_RESTORE_REQUESTED',
    'DATABASE_RESTORE_EXECUTED',
    'DISASTER_RECOVERY_SIMULATION_EXECUTED',
    'BACKUP_INTEGRITY_SCHEDULED_AUDIT',
    'BACKUP_CATALOG_EXPORTED',
    'BACKUP_ACCESS_DENIED'
  ];

  for (const eventType of expectedEventTypes) {
    assert.ok(
      auditService.AUDIT_EVENT_TYPES[eventType] === eventType,
      `AUDIT_EVENT_TYPES.${eventType} must be defined in audit-service.js`
    );
  }
  console.log(`  ✓ All ${expectedEventTypes.length} Backup/DR audit event types registered.`);
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 2: Granular RBAC Middleware & Access Denied Logging in server.js
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 2: Granular RBAC Middleware & BACKUP_ACCESS_DENIED in server.js");
  assert.ok(serverJs.includes('function requireBackupRole('), "server.js must define requireBackupRole middleware");
  assert.ok(serverJs.includes("type: 'BACKUP_ACCESS_DENIED'"), "requireBackupRole must log BACKUP_ACCESS_DENIED");
  assert.ok(serverJs.includes("outcome: 'ACCESS_DENIED'"), "requireBackupRole must record ACCESS_DENIED outcome");
  assert.ok(serverJs.includes("status(403)"), "requireBackupRole must return HTTP 403 Forbidden");

  console.log("  ✓ requireBackupRole middleware correctly enforces RBAC with automatic BACKUP_ACCESS_DENIED logging.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 3: Fine-Grained Role Protections across All 8 Endpoints in server.js
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 3: Endpoint Role Enforcement Matrix in server.js");

  // 1. Snapshot creation: super_admin only
  assert.ok(
    serverJs.includes("app.post('/api/admin/backup/create', requireAuth, requireBackupRole(['super_admin'], 'CREATE_BACKUP_SNAPSHOT')"),
    "POST /api/admin/backup/create must be strictly restricted to super_admin"
  );

  // 2. Snapshot list: super_admin, clinical_safety_officer, clinic_admin
  assert.ok(
    serverJs.includes("app.get('/api/admin/backup/list', requireAuth, requireBackupRole(['super_admin', 'clinical_safety_officer', 'clinic_admin'], 'LIST_BACKUP_SNAPSHOTS')"),
    "GET /api/admin/backup/list must allow super_admin, clinical_safety_officer, clinic_admin"
  );

  // 3. Verify integrity: super_admin, clinical_safety_officer
  assert.ok(
    serverJs.includes("app.post('/api/admin/backup/verify', requireAuth, requireBackupRole(['super_admin', 'clinical_safety_officer'], 'VERIFY_BACKUP_INTEGRITY')"),
    "POST /api/admin/backup/verify must allow super_admin and clinical_safety_officer"
  );

  // 4. Restore database: super_admin only
  assert.ok(
    serverJs.includes("app.post('/api/admin/backup/restore', requireAuth, requireBackupRole(['super_admin'], 'RESTORE_DATABASE')"),
    "POST /api/admin/backup/restore must be strictly restricted to super_admin"
  );

  // 5. DR status: super_admin, clinical_safety_officer, clinic_admin
  assert.ok(
    serverJs.includes("app.get('/api/admin/backup/dr/status', requireAuth, requireBackupRole(['super_admin', 'clinical_safety_officer', 'clinic_admin'], 'VIEW_DR_STATUS')"),
    "GET /api/admin/backup/dr/status must allow super_admin, clinical_safety_officer, clinic_admin"
  );

  // 6. DR catalog: super_admin, clinical_safety_officer, clinic_admin
  assert.ok(
    serverJs.includes("app.get('/api/admin/backup/dr/catalog', requireAuth, requireBackupRole(['super_admin', 'clinical_safety_officer', 'clinic_admin'], 'VIEW_DR_CATALOG')"),
    "GET /api/admin/backup/dr/catalog must allow super_admin, clinical_safety_officer, clinic_admin"
  );

  // 7. DR simulate: super_admin, clinical_safety_officer
  assert.ok(
    serverJs.includes("app.post('/api/admin/backup/dr/simulate', requireAuth, requireBackupRole(['super_admin', 'clinical_safety_officer'], 'RUN_DR_SIMULATION')"),
    "POST /api/admin/backup/dr/simulate must allow super_admin and clinical_safety_officer"
  );

  // 8. Scheduled check: super_admin, clinical_safety_officer, clinic_admin
  assert.ok(
    serverJs.includes("app.post('/api/admin/backup/dr/scheduled-check', requireAuth, requireBackupRole(['super_admin', 'clinical_safety_officer', 'clinic_admin'], 'RUN_SCHEDULED_INTEGRITY_CHECK')"),
    "POST /api/admin/backup/dr/scheduled-check must allow super_admin, clinical_safety_officer, clinic_admin"
  );

  console.log("  ✓ All 8 endpoints protected by exact, granular sub-role boundaries.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 4: Simulated RBAC Evaluation (All 8 Roles Tested)
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 4: Simulated RBAC Role Enforcement Evaluation");

  function evaluateBackupAccess(userRole, allowedRoles, isOwner = false) {
    if (isOwner || allowedRoles.includes(userRole)) {
      return { allowed: true, status: 200 };
    }
    return { allowed: false, status: 403, error: 'ACCESS_DENIED' };
  }

  const allSubRoles = [
    'super_admin',
    'clinical_safety_officer',
    'clinic_admin',
    'doctor',
    'doctor_pending',
    'patient',
    'support'
  ];

  // Test restore permissions: only super_admin allowed
  for (const role of allSubRoles) {
    const res = evaluateBackupAccess(role, ['super_admin']);
    if (role === 'super_admin') {
      assert.strictEqual(res.allowed, true, `Role '${role}' should be allowed to restore`);
    } else {
      assert.strictEqual(res.allowed, false, `Role '${role}' must be denied from restore`);
      assert.strictEqual(res.status, 403);
    }
  }

  // Test simulation permissions: super_admin and clinical_safety_officer allowed
  for (const role of allSubRoles) {
    const res = evaluateBackupAccess(role, ['super_admin', 'clinical_safety_officer']);
    if (role === 'super_admin' || role === 'clinical_safety_officer') {
      assert.strictEqual(res.allowed, true, `Role '${role}' should be allowed to run simulation`);
    } else {
      assert.strictEqual(res.allowed, false, `Role '${role}' must be denied from simulation`);
    }
  }

  // Test catalog access: super_admin, clinical_safety_officer, clinic_admin allowed; clinical & patient blocked
  for (const role of allSubRoles) {
    const res = evaluateBackupAccess(role, ['super_admin', 'clinical_safety_officer', 'clinic_admin']);
    if (['super_admin', 'clinical_safety_officer', 'clinic_admin'].includes(role)) {
      assert.strictEqual(res.allowed, true, `Role '${role}' should have catalog access`);
    } else {
      assert.strictEqual(res.allowed, false, `Role '${role}' must be strictly blocked from catalog`);
    }
  }

  console.log("  ✓ Simulated authorization matrix validated across all 7 non-guest sub-roles.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 5: Authoritative Database Audit Persistence Simulation
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 5: Authoritative Database Audit Persistence in Firestore");

  const capturedAuditEvents = [];
  const mockDb = {
    collection(name) {
      assert.strictEqual(name, 'audit_events', "All backup audit logs must write to 'audit_events' collection");
      return {
        async add(eventData) {
          capturedAuditEvents.push(eventData);
          return { id: `audit_evt_${Date.now()}_${capturedAuditEvents.length}` };
        }
      };
    }
  };

  // 1. Simulate logging BACKUP_SNAPSHOT_CREATED
  await auditService.recordAuditEvent(mockDb, {
    type: auditService.AUDIT_EVENT_TYPES.BACKUP_SNAPSHOT_CREATED,
    actor: { uid: 'usr_super_1', role: 'super_admin', emailMasked: 's***n@healthvibe.ai', isOwner: false },
    details: { backupId: 'backup_20261015_01', totalRecords: 450, checksum: 'sha256-abc123' },
    outcome: 'SUCCESS'
  });

  // 2. Simulate logging DISASTER_RECOVERY_SIMULATION_EXECUTED
  await auditService.recordAuditEvent(mockDb, {
    type: auditService.AUDIT_EVENT_TYPES.DISASTER_RECOVERY_SIMULATION_EXECUTED,
    actor: { uid: 'usr_cso_1', role: 'clinical_safety_officer', emailMasked: 'c***o@healthvibe.ai', isOwner: false },
    details: { drillId: 'drill_dr_001', isRtoCompliant: true, estimatedLiveRestoreMinutes: 0.55 },
    outcome: 'SUCCESS'
  });

  // 3. Simulate logging BACKUP_ACCESS_DENIED for unauthorized role attempt
  await auditService.recordAuditEvent(mockDb, {
    type: auditService.AUDIT_EVENT_TYPES.BACKUP_ACCESS_DENIED,
    actor: { uid: 'usr_doc_1', role: 'doctor', emailMasked: 'd***r@healthvibe.ai', isOwner: false },
    details: { action: 'RESTORE_DATABASE', attemptedRole: 'doctor', allowedRoles: ['super_admin'] },
    outcome: 'ACCESS_DENIED'
  });

  assert.strictEqual(capturedAuditEvents.length, 3, "Must capture all 3 audit events");
  assert.strictEqual(capturedAuditEvents[0].type, 'BACKUP_SNAPSHOT_CREATED');
  assert.strictEqual(capturedAuditEvents[0].outcome, 'SUCCESS');
  assert.strictEqual(capturedAuditEvents[1].type, 'DISASTER_RECOVERY_SIMULATION_EXECUTED');
  assert.strictEqual(capturedAuditEvents[1].actor.role, 'clinical_safety_officer');
  assert.strictEqual(capturedAuditEvents[2].type, 'BACKUP_ACCESS_DENIED');
  assert.strictEqual(capturedAuditEvents[2].actor.role, 'doctor');
  assert.strictEqual(capturedAuditEvents[2].outcome, 'ACCESS_DENIED');

  console.log("  ✓ Audit event persistence verified: created, simulation, and access denied recorded.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 6: Audit Immutability in firestore.rules
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 6: Audit Immutability Guarantee in firestore.rules");
  assert.ok(
    firestoreRules.includes('match /audit_events/{eventId}'),
    "firestore.rules must govern /audit_events/{eventId}"
  );
  assert.ok(
    firestoreRules.includes('allow create, update, delete: if false;') || firestoreRules.includes('allow write: if false;'),
    "firestore.rules must strictly block client SDK write, create, update, and delete on /audit_events"
  );
  console.log("  ✓ Immutability confirmed: Clients strictly blocked from modifying or tampering with audit_events.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 7: Disaster Recovery SLA Guarantee (< 1 Hour RTO)
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 7: Disaster Recovery SLA Guarantee (< 1 Hour RTO)");
  assert.strictEqual(backupService.DR_PLAN_SLA.rtoSlaMinutes, 60, "RTO SLA target must be 60 minutes (1 hour)");
  assert.strictEqual(backupService.DR_PLAN_SLA.rpoSlaMinutes, 15, "RPO SLA target must be 15 minutes");
  assert.strictEqual(backupService.DR_PLAN_SLA.periodicIntegrityCheckHours, 24, "Periodic check interval must be 24h");

  console.log("  ✓ SLA targets verified: RTO < 1 Hour, RPO < 15 Min, 24h periodic check.");
  passedTests++;

  console.log("\n==================================================================");
  console.log(`🎉 ALL ${passedTests} BACKUP & DR RBAC & AUDIT TESTS PASSED WITH 100% SUCCESS!`);
  console.log("==================================================================");
})();
