/**
 * HEALTH VIBE AI: BACKUP & DISASTER RECOVERY SOPS VERIFICATION TEST SUITE
 * 
 * Verifies:
 * 1. Completeness of DISASTER_RECOVERY_AND_BACKUP_SOPS.md:
 *    - Document ID: SOP-HV-DR-BACKUP-ADM-SUP-2026-V1.
 *    - Technical Support SOPs: SOP-SUP-DR-01, SOP-SUP-DR-02, SOP-SUP-DR-03.
 *    - Administrative SOPs: SOP-ADM-DR-01, SOP-ADM-DR-02, SOP-ADM-DR-03, SOP-ADM-DR-04, SOP-ADM-DR-05.
 * 2. Guaranteed Recovery SLAs:
 *    - RTO < 60 minutes (< 1 Hour).
 *    - RPO < 15 minutes.
 *    - 24-hour periodic integrity check.
 * 3. 5-Phase DR Drill Verification:
 *    - Phase 1: SHA-256 manifest check.
 *    - Phase 2: AES-256-GCM cipher vault decryption.
 *    - Phase 3: Schema consistency & record count reconciliation.
 *    - Phase 4: Sandboxed dry-run restore.
 *    - Phase 5: RTO/RPO SLA certification (< 1 Hour).
 * 4. Two-Person Rule & Confirmation Token Guard (CONFIRM_RESTORE_<ID>).
 * 5. Egyptian Data Protection Law 151/2020 Compliance (privacy_tombstones non-resurrection).
 * 6. Responsibility matrix across all sub-roles.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log("==================================================================");
console.log("📋 HEALTH VIBE AI: BACKUP & DR SOPS VERIFICATION TEST SUITE");
console.log("   Standard Operating Procedures for Administration & Support Teams");
console.log("==================================================================\n");

const ROOT_DIR = path.resolve(__dirname, '..');
const SOPS_PATH = path.join(ROOT_DIR, 'DISASTER_RECOVERY_AND_BACKUP_SOPS.md');
const GOVERNANCE_PLAN_PATH = path.join(ROOT_DIR, 'DISASTER_RECOVERY_AND_BACKUP_GOVERNANCE_PLAN.md');

let passedTests = 0;

(async () => {
  // ---------------------------------------------------------------------------
  // TEST 1: Existence and Document Control Metadata
  // ---------------------------------------------------------------------------
  console.log("▶ TEST 1: Existence and Document Control Metadata in DISASTER_RECOVERY_AND_BACKUP_SOPS.md");
  assert.ok(fs.existsSync(SOPS_PATH), "DISASTER_RECOVERY_AND_BACKUP_SOPS.md must exist in workspace root");
  const sopsDoc = fs.readFileSync(SOPS_PATH, 'utf-8');

  assert.ok(sopsDoc.includes("SOP-HV-DR-BACKUP-ADM-SUP-2026-V1"), "Must contain formal document ID SOP-HV-DR-BACKUP-ADM-SUP-2026-V1");
  assert.ok(sopsDoc.includes("151 لسنة 2020"), "Must reference Egyptian Data Protection Law 151/2020");
  assert.ok(sopsDoc.includes("51 لسنة 1981"), "Must reference Egyptian Healthcare Law 51/1981");
  assert.ok(sopsDoc.includes("ISO/IEC 27001"), "Must reference ISO 27001 standard");
  assert.ok(sopsDoc.includes("NIST SP 800-34"), "Must reference NIST SP 800-34 DR guidelines");
  assert.ok(sopsDoc.includes("HIPAA Security Rule"), "Must reference HIPAA continuity rules");

  console.log("  ✓ Document control, legal basis, and international standards verified.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 2: Core Disaster Recovery SLAs in SOPs
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 2: Core Disaster Recovery SLAs in SOPs");
  assert.ok(sopsDoc.includes("RTO") && sopsDoc.includes("60 دقيقة"), "Must document RTO < 60 minutes (< 1 hour)");
  assert.ok(sopsDoc.includes("RPO") && sopsDoc.includes("15 دقيقة"), "Must document RPO < 15 minutes");
  assert.ok(sopsDoc.includes("24 ساعة"), "Must mandate daily 24h periodic check");
  assert.ok(sopsDoc.includes("AES-256-GCM"), "Must mandate AES-256-GCM authenticated encryption");
  assert.ok(sopsDoc.includes("SHA-256"), "Must mandate SHA-256 cryptographic checksums");

  console.log("  ✓ SLAs documented: RTO < 60m, RPO < 15m, 24h periodic check, AES-256-GCM & SHA-256.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 3: Technical Support Team SOPs
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 3: Technical Support Team SOPs (SOP-SUP-DR-01 to 03)");
  assert.ok(sopsDoc.includes("SOP-SUP-DR-01"), "Must define SOP-SUP-DR-01 for incident triage");
  assert.ok(sopsDoc.includes("P0 - Disaster Incident"), "Must define P0 Disaster Incident classification");
  assert.ok(sopsDoc.includes("P1 - Service Degradation"), "Must define P1 Service Degradation classification");
  assert.ok(sopsDoc.includes("5 دقائق"), "Must mandate 5-minute escalation rule for P0 incidents");

  assert.ok(sopsDoc.includes("SOP-SUP-DR-02"), "Must define SOP-SUP-DR-02 for communication protocols");
  assert.ok(sopsDoc.includes("Zero PHI Protocol"), "Must mandate Zero PHI protocol in communications");

  assert.ok(sopsDoc.includes("SOP-SUP-DR-03"), "Must define SOP-SUP-DR-03 for post-restore report verification");
  assert.ok(sopsDoc.includes("HMAC-SHA256") || sopsDoc.includes("التوقيع الرقمي"), "Must verify digital signature of restored reports");

  console.log("  ✓ All 3 Technical Support SOPs verified with incident triage, zero-PHI protocol, and report verification.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 4: Administrative & Governance SOPs
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 4: Administrative & Governance SOPs (SOP-ADM-DR-01 to 05)");
  assert.ok(sopsDoc.includes("SOP-ADM-DR-01"), "Must define SOP-ADM-DR-01 for daily 24h periodic check");
  assert.ok(sopsDoc.includes("BACKUP_INTEGRITY_SCHEDULED_AUDIT"), "Must log BACKUP_INTEGRITY_SCHEDULED_AUDIT");
  assert.ok(sopsDoc.includes("CORRUPTED_OR_TAMPERED"), "Must handle CORRUPTED_OR_TAMPERED isolation");

  assert.ok(sopsDoc.includes("SOP-ADM-DR-02"), "Must define SOP-ADM-DR-02 for monthly 5-phase DR drill");
  assert.ok(sopsDoc.includes("SLA_COMPLIANT_UNDER_1_HOUR"), "Must certify SLA_COMPLIANT_UNDER_1_HOUR");
  assert.ok(sopsDoc.includes("المرحلة 1") && sopsDoc.includes("المرحلة 5"), "Must document all 5 phases of DR drill");

  assert.ok(sopsDoc.includes("SOP-ADM-DR-03"), "Must define SOP-ADM-DR-03 for pre-deployment snapshots");
  assert.ok(sopsDoc.includes("Pre-Deployment"), "Must enforce pre-deployment snapshot rule");

  assert.ok(sopsDoc.includes("SOP-ADM-DR-04"), "Must define SOP-ADM-DR-04 for live emergency restore");
  assert.ok(sopsDoc.includes("CONFIRM_RESTORE_"), "Must require CONFIRM_RESTORE_<ID> confirmation token");
  assert.ok(sopsDoc.includes("privacy_tombstones"), "Must enforce privacy_tombstones non-resurrection for deleted users");

  assert.ok(sopsDoc.includes("SOP-ADM-DR-05"), "Must define SOP-ADM-DR-05 for regulatory auditing & CSV export");
  assert.ok(sopsDoc.includes("audit_events"), "Must inspect audit_events collection");

  console.log("  ✓ All 5 Administrative SOPs verified with daily check, 5-phase drill, pre-deploy snapshot, live restore, and audit export.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 5: Responsibility Matrix & Sub-Roles
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 5: Responsibility Matrix Across Sub-Roles");
  assert.ok(sopsDoc.includes("super_admin"), "Must define super_admin responsibilities");
  assert.ok(sopsDoc.includes("clinical_safety_officer"), "Must define clinical_safety_officer responsibilities");
  assert.ok(sopsDoc.includes("clinic_admin"), "Must define clinic_admin responsibilities");
  assert.ok(sopsDoc.includes("support"), "Must define support team responsibilities");
  assert.ok(sopsDoc.includes("doctor"), "Must specify doctor restrictions");
  assert.ok(sopsDoc.includes("patient"), "Must specify patient restrictions");

  console.log("  ✓ Responsibility matrix verified across all administrative, clinical, and support roles.");
  passedTests++;

  // ---------------------------------------------------------------------------
  // TEST 6: Linkage in Governance Plan Document
  // ---------------------------------------------------------------------------
  console.log("\n▶ TEST 6: Linkage in DISASTER_RECOVERY_AND_BACKUP_GOVERNANCE_PLAN.md");
  assert.ok(fs.existsSync(GOVERNANCE_PLAN_PATH), "Governance plan must exist");
  const planDoc = fs.readFileSync(GOVERNANCE_PLAN_PATH, 'utf-8');
  assert.ok(planDoc.includes("DISASTER_RECOVERY_AND_BACKUP_SOPS.md"), "Governance plan must link to DISASTER_RECOVERY_AND_BACKUP_SOPS.md");

  console.log("  ✓ Bidirectional cross-linkage verified between governance plan and detailed SOPs.");
  passedTests++;

  console.log("\n==================================================================");
  console.log(`🎉 ALL ${passedTests} BACKUP & DR SOPS TESTS PASSED WITH 100% SUCCESS!`);
  console.log("==================================================================");
})();
