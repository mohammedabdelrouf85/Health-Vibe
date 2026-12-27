/**
 * Health Vibe AI Firebase security rules tests.
 *
 * These tests use the Firebase Emulator Suite with the real firestore.rules and
 * storage.rules files. They fail fast if Auth, Firestore, or Storage emulators
 * are not reachable, and they refuse production emulator host values.
 */

const assert = require("assert");
const fs = require("fs");
const net = require("net");
const path = require("path");

const {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment
} = require("@firebase/rules-unit-testing");

const PROJECT_ID = process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID || "health-vibes-rules-test";
const STORAGE_BUCKET = `${PROJECT_ID}.appspot.com`;

const ROOT = path.join(__dirname, "..");
const FIRESTORE_RULES = path.join(ROOT, "firestore.rules");
const STORAGE_RULES = path.join(ROOT, "storage.rules");

function parseHostPort(value, defaultPort) {
  assert(value, "Rules tests must run through npm run test:rules so emulator hosts are set.");
  const clean = value.replace(/^https?:\/\//, "");
  const [host, rawPort] = clean.split(":");
  return { host, port: Number(rawPort || defaultPort) };
}

function waitForPort(name, host, port) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error(`${name} emulator is not reachable at ${host}:${port}`));
    }, 1500);

    socket.once("connect", () => {
      clearTimeout(timer);
      socket.end();
      resolve();
    });
    socket.once("error", (err) => {
      clearTimeout(timer);
      reject(new Error(`${name} emulator is not reachable at ${host}:${port}: ${err.message}`));
    });
  });
}

async function assertEmulatorsAreReachable(hosts) {
  await Promise.all([
    waitForPort("Auth", hosts.auth.host, hosts.auth.port),
    waitForPort("Firestore", hosts.firestore.host, hosts.firestore.port),
    waitForPort("Storage", hosts.storage.host, hosts.storage.port)
  ]);
}

function db(env, uid, claims = {}) {
  return env.authenticatedContext(uid, claims).firestore();
}

function bucket(env, uid, claims = {}) {
  return env.authenticatedContext(uid, claims).storage(`gs://${STORAGE_BUCKET}`);
}

function user(uid, data = {}) {
  return {
    email: `${uid}@healthvibes.test`,
    role: "patient",
    status: "active",
    emailVerified: true,
    ...data
  };
}

function caseDoc(patientId, clinicId = "clinic-a", data = {}) {
  return {
    patientId,
    clinicId,
    status: "submitted",
    oxygenLevel: 96,
    breathingDifficulty: "mild",
    coughLevel: "low",
    riskFactors: [],
    ...data
  };
}

async function seed(env) {
  await env.withSecurityRulesDisabled(async (admin) => {
    const adb = admin.firestore();
    const batch = adb.batch();

    batch.set(adb.collection("users").doc("patient-a"), user("patient-a", { clinicId: "clinic-a" }));
    batch.set(adb.collection("users").doc("patient-b"), user("patient-b", { clinicId: "clinic-b" }));
    batch.set(adb.collection("users").doc("doctor-a"), user("doctor-a", {
      role: "doctor",
      clinicId: "clinic-a",
      verifiedDoctor: true,
      doctorApplicationStatus: "approved"
    }));
    batch.set(adb.collection("users").doc("doctor-b"), user("doctor-b", {
      role: "doctor",
      clinicId: "clinic-b",
      verifiedDoctor: true,
      doctorApplicationStatus: "approved"
    }));
    batch.set(adb.collection("users").doc("doctor-unapproved"), user("doctor-unapproved", {
      role: "doctor",
      clinicId: "clinic-a",
      verifiedDoctor: false,
      doctorApplicationStatus: "pending"
    }));
    batch.set(adb.collection("users").doc("clinic-admin-a"), user("clinic-admin-a", {
      role: "clinic_admin",
      clinicId: "clinic-a"
    }));
    batch.set(adb.collection("users").doc("clinic-admin-b"), user("clinic-admin-b", {
      role: "clinic_admin",
      clinicId: "clinic-b"
    }));
    batch.set(adb.collection("users").doc("support-a"), user("support-a", {
      role: "support",
      clinicId: "clinic-a"
    }));
    batch.set(adb.collection("users").doc("suspended-patient"), user("suspended-patient", {
      clinicId: "clinic-a",
      suspended: true,
      status: "suspended"
    }));
    batch.set(adb.collection("users").doc("suspended-admin"), user("suspended-admin", {
      role: "clinic_admin",
      clinicId: "clinic-a",
      suspended: true,
      status: "suspended"
    }));

    batch.set(adb.collection("cases").doc("case-a-assigned"), caseDoc("patient-a", "clinic-a", {
      assignedDoctorId: "doctor-a"
    }));
    batch.set(adb.collection("cases").doc("case-b-assigned"), caseDoc("patient-b", "clinic-b", {
      assignedDoctorId: "doctor-b"
    }));
    batch.set(adb.collection("cases").doc("case-a-unassigned"), caseDoc("patient-a", "clinic-a", {
      status: "submitted"
    }));
    batch.set(adb.collection("cases").doc("case-a-approved"), caseDoc("patient-a", "clinic-a", {
      status: "approved",
      doctorApproved: true,
      clinicalImpression: "Released clinical result"
    }));
    batch.set(adb.collection("cases").doc("case-a-unreleased"), caseDoc("patient-a", "clinic-a", {
      status: "under_review",
      clinicalImpression: "Hidden clinical result"
    }));

    const approvedReport = {
      patientId: "patient-a",
      clinicId: "clinic-a",
      status: "approved",
      doctorApproved: true,
      summary: "Released report"
    };
    const draftReport = {
      patientId: "patient-a",
      clinicId: "clinic-a",
      status: "draft",
      doctorApproved: false,
      summary: "Draft report"
    };
    batch.set(adb.collection("reports").doc("approved-a"), approvedReport);
    batch.set(adb.collection("reports").doc("draft-a"), draftReport);
    batch.set(adb.collection("reports").doc("approved-b"), {
      patientId: "patient-b",
      clinicId: "clinic-b",
      status: "approved",
      doctorApproved: true,
      summary: "Released report"
    });
    batch.set(adb.collection("medical_reports").doc("approved-a"), approvedReport);
    batch.set(adb.collection("clinical_reports").doc("approved-a"), approvedReport);

    batch.set(adb.collection("appointments").doc("appt-a"), {
      patientId: "patient-a",
      doctorId: "doctor-a",
      clinicId: "clinic-a",
      status: "confirmed"
    });
    batch.set(adb.collection("appointments").doc("appt-b"), {
      patientId: "patient-b",
      doctorId: "doctor-b",
      clinicId: "clinic-b",
      status: "confirmed"
    });
    batch.set(adb.collection("ai_model_metrics").doc("metric-a"), {
      clinicId: "clinic-a",
      sensitivity: 0.93
    });
    batch.set(adb.collection("ai_model_metrics").doc("metric-b"), {
      clinicId: "clinic-b",
      sensitivity: 0.87
    });

    batch.set(adb.collection("doctor_applications").doc("app_patient-a"), {
      userId: "patient-a",
      clinicId: "clinic-a",
      status: "pending",
      docName: "license.pdf",
      docSize: 5,
      docContentType: "application/pdf",
      storagePath: "doctor_applications/patient-a/app_patient-a/license.pdf",
      downloadURL: "emulator://doctor_applications/patient-a/app_patient-a/license.pdf"
    });

    batch.set(adb.collection("appointments").doc("appt-cancel"), {
      patientId: "patient-a", doctorId: "doctor-a", clinicId: "clinic-a", status: "confirmed", date: futureDate(5)
    });
    batch.set(adb.collection("users").doc("patient-linked"), user("patient-linked", { latestCaseId: "case-linked" }));
    batch.set(adb.collection("cases").doc("case-linked"), caseDoc("patient-linked", "clinic-a", {
      assignedDoctorId: "doctor-a"
    }));
    batch.set(adb.collection("patients").doc("patient-linked"), { bloodType: "O+" });
    batch.set(adb.collection("medical_uploads").doc("upload-a"), { patientId: "patient-a", caseId: "case-a-assigned" });
    batch.set(adb.collection("diabetes_records").doc("diabetes-a"), { patientId: "patient-a", doctorId: "doctor-a" });
    batch.set(adb.collection("case_files").doc("file-a"), {
      patientId: "patient-a", caseId: "case-a-assigned", scanStatus: "upload_pending", availability: "quarantined",
      uploadStatus: "uploading", storagePath: "case_files/patient-a/case-a-assigned/file-a/scan.pdf"
    });

    await batch.commit();
  });
}

/** YYYY-MM-DD, the given number of days from now. */
function futureDate(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function run(name, fn) {
  try {
    await fn();
    console.log(`OK ${name}`);
  } catch (err) {
    console.error(`FAIL ${name}`);
    throw err;
  }
}

(async () => {
  assert(fs.existsSync(FIRESTORE_RULES), "firestore.rules must exist");
  assert(fs.existsSync(STORAGE_RULES), "storage.rules must exist");
  assert(!process.env.FIRESTORE_EMULATOR_HOST?.includes("firestore.googleapis.com"), "Refusing production Firestore host");
  assert(!process.env.FIREBASE_STORAGE_EMULATOR_HOST?.includes("firebasestorage.googleapis.com"), "Refusing production Storage host");

  const hosts = {
    auth: parseHostPort(process.env.FIREBASE_AUTH_EMULATOR_HOST, 9099),
    firestore: parseHostPort(process.env.FIRESTORE_EMULATOR_HOST, 8080),
    storage: parseHostPort(process.env.FIREBASE_STORAGE_EMULATOR_HOST, 9199)
  };
  await assertEmulatorsAreReachable(hosts);

  const env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host: hosts.firestore.host,
      port: hosts.firestore.port,
      rules: fs.readFileSync(FIRESTORE_RULES, "utf8")
    },
    storage: {
      host: hosts.storage.host,
      port: hosts.storage.port,
      rules: fs.readFileSync(STORAGE_RULES, "utf8")
    }
  });

  try {
    await env.clearFirestore();
    await seed(env);

    await run("unauthenticated users cannot read profiles", async () => {
      await assertFails(env.unauthenticatedContext().firestore().collection("users").doc("patient-a").get());
    });

    await run("patients can read their own profile and cannot read another account", async () => {
      const patientDb = db(env, "patient-a", { email_verified: true, role: "patient", clinicId: "clinic-a" });
      await assertSucceeds(patientDb.collection("users").doc("patient-a").get());
      await assertFails(patientDb.collection("users").doc("patient-b").get());
    });

    await run("patients cannot modify privileged role fields", async () => {
      const patientDb = db(env, "patient-a", { email_verified: true, role: "patient", clinicId: "clinic-a" });
      await assertFails(patientDb.collection("users").doc("patient-a").update({ role: "clinic_admin" }));
      // Doctor access rests on these account fields, so nobody may set them on their own account.
      const approval = { role: "doctor", verifiedDoctor: true, doctorApplicationStatus: "approved" };
      for (const [field, value] of Object.entries(approval)) {
        await assertFails(patientDb.collection("users").doc("patient-a").update({ [field]: value }));
        const fresh = db(env, `fresh-${field}`, { email_verified: true });
        await assertFails(fresh.collection("users").doc(`fresh-${field}`).set({ name: "x", [field]: value }));
      }
    });

    await run("clinic admins cannot modify role fields for users", async () => {
      const adminDb = db(env, "clinic-admin-a", { email_verified: true, role: "clinic_admin", clinicId: "clinic-a" });
      await assertFails(adminDb.collection("users").doc("patient-a").update({ role: "doctor" }));
    });

    await run("super admins must use the audited API to modify role fields", async () => {
      const ownerDb = db(env, "owner", { email_verified: true, role: "super_admin", isOwner: true });
      await assertFails(ownerDb.collection("users").doc("patient-a").update({ role: "doctor" }));
    });

    await run("patients can create their own clean case and cannot create for another account", async () => {
      const patientDb = db(env, "patient-a", { email_verified: true, role: "patient", clinicId: "clinic-a" });
      await assertSucceeds(patientDb.collection("cases").doc("new-own-case").set(caseDoc("patient-a", "clinic-a")));
      await assertFails(patientDb.collection("cases").doc("new-forged-case").set(caseDoc("patient-b", "clinic-b")));
      await assertFails(patientDb.collection("cases").doc("new-foreign-clinic-case").set(caseDoc("patient-a", "clinic-b")));
    });

    await run("verified assigned doctor reads patients, medical_uploads, case_files, and diabetes_records without 1000-expression limit", async () => {
      await env.withSecurityRulesDisabled(async (ctx) => {
        const d = ctx.firestore();
        await d.collection("patients").doc("patient-a").set({
          uid: "patient-a",
          assignedDoctorId: "doctor-a",
          clinicId: "clinic-a"
        });
        await d.collection("medical_uploads").doc("up-a-1").set({
          patientId: "patient-a",
          assignedDoctorId: "doctor-a",
          clinicId: "clinic-a"
        });
        await d.collection("case_files").doc("cf-a-1").set({
          patientId: "patient-a",
          caseId: "case-a-assigned",
          assignedDoctorId: "doctor-a",
          clinicId: "clinic-a"
        });
        await d.collection("diabetes_records").doc("dr-a-1").set({
          patientId: "patient-a",
          assignedDoctorId: "doctor-a",
          clinicId: "clinic-a"
        });
      });
      const assignedDb = db(env, "doctor-a", { email_verified: true, role: "doctor", verifiedDoctor: true, clinicId: "clinic-a" });
      const otherDb = db(env, "doctor-b", { email_verified: true, role: "doctor", verifiedDoctor: true, clinicId: "clinic-b" });

      await assertSucceeds(assignedDb.collection("patients").doc("patient-a").get());
      await assertSucceeds(assignedDb.collection("medical_uploads").doc("up-a-1").get());
      await assertSucceeds(assignedDb.collection("case_files").doc("cf-a-1").get());
      await assertSucceeds(assignedDb.collection("diabetes_records").doc("dr-a-1").get());

      await assertFails(otherDb.collection("patients").doc("patient-a").get());
      await assertFails(otherDb.collection("medical_uploads").doc("up-a-1").get());
      await assertFails(otherDb.collection("case_files").doc("cf-a-1").get());
      await assertFails(otherDb.collection("diabetes_records").doc("dr-a-1").get());
    });

    await run("appointments reject confirmed status, past dates, and nonexistent doctors", async () => {
      await env.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("doctors").doc("doctor-a").set({
          uid: "doctor-a",
          verified: true,
          clinicId: "clinic-a"
        });
      });
      const patientDb = db(env, "patient-a", { email_verified: true, role: "patient", clinicId: "clinic-a" });
      const futureDate = "2099-05-15";

      await assertFails(patientDb.collection("appointments").doc("appt-confirmed").set({
        patientId: "patient-a",
        doctorId: "doctor-a",
        clinicId: "clinic-a",
        date: futureDate,
        status: "confirmed"
      }));
      await assertFails(patientDb.collection("appointments").doc("appt-past").set({
        patientId: "patient-a",
        doctorId: "doctor-a",
        clinicId: "clinic-a",
        date: "2020-01-01",
        status: "pending"
      }));
      await assertFails(patientDb.collection("appointments").doc("appt-no-doc").set({
        patientId: "patient-a",
        doctorId: "non-existent-doctor",
        clinicId: "clinic-a",
        date: futureDate,
        status: "pending"
      }));
      await assertSucceeds(patientDb.collection("appointments").doc("appt-valid").set({
        patientId: "patient-a",
        doctorId: "doctor-a",
        clinicId: "clinic-a",
        date: futureDate,
        status: "pending"
      }));
    });

    await run("clients cannot write to audit_logs (server-only)", async () => {
      const patientDb = db(env, "patient-a", { email_verified: true, role: "patient", clinicId: "clinic-a" });
      const doctorDb = db(env, "doctor-a", { email_verified: true, role: "doctor", verifiedDoctor: true, clinicId: "clinic-a" });
      const adminDb = db(env, "super-admin", { email_verified: true, role: "super_admin" });
      const forged = { actor: "admin", action: "APPROVE", targetId: "case-a-assigned" };
      await assertFails(patientDb.collection("audit_logs").doc("forged-p").set(forged));
      await assertFails(doctorDb.collection("audit_logs").doc("forged-d").set(forged));
      await assertFails(adminDb.collection("audit_logs").doc("forged-a").set(forged));
    });

    await run("patient B cannot read or list patient A case_status_history", async () => {
      await env.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("case_status_history").doc("hist-a-1").set({
          caseId: "case-a-assigned",
          patientId: "patient-a",
          assignedDoctorId: "doctor-a",
          clinicId: "clinic-a",
          status: "submitted"
        });
      });
      const patientADb = db(env, "patient-a", { email_verified: true, role: "patient", clinicId: "clinic-a" });
      const patientBDb = db(env, "patient-b", { email_verified: true, role: "patient", clinicId: "clinic-b" });
      const assignedDoctorDb = db(env, "doctor-a", { email_verified: true, role: "doctor", verifiedDoctor: true, clinicId: "clinic-a" });
      const otherDoctorDb = db(env, "doctor-b", { email_verified: true, role: "doctor", verifiedDoctor: true, clinicId: "clinic-b" });
      const adminDb = db(env, "super-admin", { email_verified: true, role: "super_admin" });

      await assertSucceeds(patientADb.collection("case_status_history").doc("hist-a-1").get());
      await assertSucceeds(assignedDoctorDb.collection("case_status_history").doc("hist-a-1").get());
      await assertSucceeds(adminDb.collection("case_status_history").doc("hist-a-1").get());

      await assertFails(patientBDb.collection("case_status_history").doc("hist-a-1").get());
      await assertFails(patientBDb.collection("case_status_history").get());
      await assertFails(otherDoctorDb.collection("case_status_history").doc("hist-a-1").get());
      await assertFails(patientBDb.collection("case_status_history").doc("hist-forged").set({
        caseId: "case-a-assigned",
        patientId: "patient-a",
        status: "approved"
      }));
      await assertFails(patientADb.collection("case_status_history").doc("hist-self-approve").set({
        caseId: "case-a-assigned",
        patientId: "patient-a",
        to: "approved"
      }));
      await assertFails(patientADb.collection("case_status_history").doc("hist-self-approve-status").set({
        caseId: "case-a-assigned",
        patientId: "patient-a",
        status: "approved"
      }));
      await assertSucceeds(patientADb.collection("case_status_history").doc("hist-self-submitted").set({
        caseId: "case-a-assigned",
        patientId: "patient-a",
        to: "submitted"
      }));
    });

    await run("patients cannot create or verify their own /doctors profile", async () => {
      const patientDb = db(env, "patient-a", { email_verified: true, role: "patient", clinicId: "clinic-a" });
      const adminDb = db(env, "super-admin", { email_verified: true, role: "super_admin" });
      await assertFails(patientDb.collection("doctors").doc("patient-a").set({
        uid: "patient-a",
        verified: true,
        status: "approved",
        verificationStatus: "approved"
      }));
      await assertSucceeds(adminDb.collection("doctors").doc("doctor-verified-test").set({
        uid: "doctor-verified-test",
        verified: false,
        verificationStatus: "pending"
      }));
      const docSelfDb = db(env, "doctor-verified-test", { email_verified: true, role: "doctor", verifiedDoctor: true });
      await assertFails(docSelfDb.collection("doctors").doc("doctor-verified-test").update({
        verified: true
      }));
      await assertFails(docSelfDb.collection("doctors").doc("doctor-verified-test").update({
        verificationStatus: "approved"
      }));
    });

    await run("patients cannot downgrade priority below oxygen threshold", async () => {
      const patientDb = db(env, "patient-a", { email_verified: true, role: "patient", clinicId: "clinic-a" });
      await assertFails(patientDb.collection("cases").doc("spo2-70-normal").set(caseDoc("patient-a", "clinic-a", {
        oxygenLevel: 70,
        priority: "normal"
      })));
      await assertFails(patientDb.collection("cases").doc("spo2-70-high").set(caseDoc("patient-a", "clinic-a", {
        oxygenLevel: 70,
        priority: "high"
      })));
      await assertFails(patientDb.collection("cases").doc("spo2-91-normal").set(caseDoc("patient-a", "clinic-a", {
        oxygenLevel: 91,
        priority: "normal"
      })));
      await assertSucceeds(patientDb.collection("cases").doc("spo2-70-urgent").set(caseDoc("patient-a", "clinic-a", {
        oxygenLevel: 70,
        priority: "urgent"
      })));
    });

    await run("patients cannot forge clinical results in cases", async () => {
      const patientDb = db(env, "patient-a", { email_verified: true, role: "patient", clinicId: "clinic-a" });
      await assertFails(patientDb.collection("cases").doc("forged-clinical-result").set(caseDoc("patient-a", "clinic-a", {
        doctorApproved: true,
        clinicalImpression: "Forged"
      })));
    });

    await run("new user without role claim can create own case only and has least privilege", async () => {
      const newPatientDb = db(env, "new-patient-no-claim", { email_verified: true });
      await assertSucceeds(newPatientDb.collection("cases").doc("new-patient-own-case").set(caseDoc("new-patient-no-claim", "clinic-a")));
      await assertFails(newPatientDb.collection("cases").doc("new-patient-other-case").set(caseDoc("patient-a", "clinic-a")));
      await assertFails(newPatientDb.collection("cases").doc("case-a-assigned").get());
      await assertFails(newPatientDb.collection("cases").doc("new-patient-forged").set(caseDoc("new-patient-no-claim", "clinic-a", {
        doctorApproved: true,
        clinicalImpression: "Forged"
      })));
      await assertFails(newPatientDb.collection("cases").doc("new-patient-own-case").delete());
      await assertFails(newPatientDb.collection("users").doc("new-patient-no-claim").set({ role: "doctor" }, { merge: true }));
    });

    await run("patients can read released reports but not draft reports", async () => {
      const patientDb = db(env, "patient-a", { email_verified: true, role: "patient", clinicId: "clinic-a" });
      await assertSucceeds(patientDb.collection("reports").doc("approved-a").get());
      await assertSucceeds(patientDb.collection("medical_reports").doc("approved-a").get());
      await assertSucceeds(patientDb.collection("clinical_reports").doc("approved-a").get());
      await assertFails(patientDb.collection("reports").doc("draft-a").get());
    });

    await run("patients cannot read unreleased clinical case details", async () => {
      const patientDb = db(env, "patient-a", { email_verified: true, role: "patient", clinicId: "clinic-a" });
      await assertFails(patientDb.collection("cases").doc("case-a-unreleased").get());
      await assertSucceeds(patientDb.collection("cases").doc("case-a-approved").get());
    });

    await run("assigned doctors can read their case while unassigned doctors cannot", async () => {
      const assignedDb = db(env, "doctor-a", { email_verified: true, role: "doctor", verifiedDoctor: true, clinicId: "clinic-a" });
      const otherDb = db(env, "doctor-b", { email_verified: true, role: "doctor", verifiedDoctor: true, clinicId: "clinic-b" });
      const unapprovedDb = db(env, "doctor-unapproved", { email_verified: true, role: "doctor", verifiedDoctor: false, clinicId: "clinic-a" });
      await assertSucceeds(assignedDb.collection("cases").doc("case-a-assigned").get());
      await assertFails(otherDb.collection("cases").doc("case-a-assigned").get());
      await assertFails(unapprovedDb.collection("cases").doc("case-a-assigned").get());
      await assertFails(assignedDb.collection("cases").doc("case-a-unassigned").get());
      await assertFails(assignedDb.collection("cases").doc("case-a-assigned").update({
        patientId: "patient-a",
        clinicId: "clinic-a",
        assignedDoctorId: "doctor-a",
        status: "under_review",
        oxygenLevel: 96,
        breathingDifficulty: "mild",
        coughLevel: "low",
        riskFactors: []
      }));
      await assertFails(assignedDb.collection("cases").doc("case-a-unassigned").update({
        patientId: "patient-a",
        clinicId: "clinic-a",
        status: "under_review",
        oxygenLevel: 96,
        breathingDifficulty: "mild",
        coughLevel: "low",
        riskFactors: []
      }));
    });

    await run("two clinic admins are isolated to their own clinics", async () => {
      const adminADb = db(env, "clinic-admin-a", { email_verified: true, role: "clinic_admin", clinicId: "clinic-a" });
      const adminBDb = db(env, "clinic-admin-b", { email_verified: true, role: "clinic_admin", clinicId: "clinic-b" });
      await assertSucceeds(adminADb.collection("cases").doc("case-a-assigned").get());
      await assertFails(adminADb.collection("cases").doc("case-b-assigned").get());
      await assertSucceeds(adminADb.collection("reports").doc("approved-a").get());
      await assertFails(adminADb.collection("reports").doc("approved-b").get());
      await assertSucceeds(adminADb.collection("appointments").doc("appt-a").get());
      await assertFails(adminADb.collection("appointments").doc("appt-b").get());
      await assertSucceeds(adminADb.collection("ai_model_metrics").doc("metric-a").get());
      await assertFails(adminADb.collection("ai_model_metrics").doc("metric-b").get());

      await assertSucceeds(adminBDb.collection("cases").doc("case-b-assigned").get());
      await assertFails(adminBDb.collection("cases").doc("case-a-assigned").get());
      await assertSucceeds(adminBDb.collection("reports").doc("approved-b").get());
      await assertFails(adminBDb.collection("reports").doc("approved-a").get());
    });

    await run("direct foreign clinicId writes are denied", async () => {
      const patientDb = db(env, "patient-a", { email_verified: true, role: "patient", clinicId: "clinic-a" });
      await assertFails(patientDb.collection("appointments").doc("foreign-appt").set({
        patientId: "patient-a",
        clinicId: "clinic-b",
        status: "confirmed"
      }));
      await assertFails(patientDb.collection("feedbacks").doc("foreign-feedback").set({
        userId: "patient-a",
        clinicId: "clinic-b",
        role: "patient",
        rating: 5,
        comment: "Foreign clinic injection"
      }));
    });

    await run("patients can send feedback about their visit", async () => {
      await assertSucceeds(db(env, "patient-a", { email_verified: true, role: "patient", clinicId: "clinic-a" })
        .collection("feedbacks").doc("own-feedback")
        .set({ userId: "patient-a", clinicId: "clinic-a", role: "patient", rating: 5, comment: "Clear explanation" }));
    });

    await run("support role has no privileged clinical access", async () => {
      const supportDb = db(env, "support-a", { email_verified: true, role: "support", clinicId: "clinic-a" });
      await assertFails(supportDb.collection("cases").doc("case-a-assigned").get());
      await assertFails(supportDb.collection("reports").doc("approved-a").get());
    });

    await run("suspended accounts are blocked in Firestore", async () => {
      const suspendedDb = db(env, "suspended-patient", {
        email_verified: true,
        role: "patient",
        clinicId: "clinic-a",
        suspended: true,
        status: "suspended"
      });
      await assertFails(suspendedDb.collection("users").doc("suspended-patient").get());
      await assertFails(suspendedDb.collection("cases").doc("suspended-case").set(caseDoc("suspended-patient", "clinic-a")));
    });

    const patientAuth = { email_verified: true, role: "patient", clinicId: "clinic-a" };
    const doctorAuth = { email_verified: true, role: "doctor", verifiedDoctor: true };

    await run("patients can request an appointment but cannot confirm one or book in the past", async () => {
      const appointments = db(env, "patient-a", patientAuth).collection("appointments");
      const request = { patientId: "patient-a", doctorId: "doctor-a", clinicId: "clinic-a", date: futureDate(3), status: "pending" };
      await assertSucceeds(appointments.doc("request-ok").set(request));
      await assertFails(appointments.doc("request-confirmed").set({ ...request, status: "confirmed" }));
      await assertFails(appointments.doc("request-past").set({ ...request, date: "2020-01-01" }));
      await assertFails(appointments.doc("request-no-date").set({ patientId: "patient-a", status: "pending" }));
      await assertFails(appointments.doc("request-ok").update({ status: "confirmed" }));
    });

    await run("patients can move or cancel only their own appointment", async () => {
      const own = db(env, "patient-a", patientAuth).collection("appointments").doc("appt-cancel");
      await assertFails(own.update({ date: futureDate(8) })); // still 'confirmed' for the new date
      await assertSucceeds(own.update({ date: futureDate(8), status: "pending" }));
      await assertFails(own.update({ doctorId: "doctor-b" }));
      const other = db(env, "patient-b", { ...patientAuth, clinicId: "clinic-b" }).collection("appointments").doc("appt-cancel");
      await assertFails(other.update({ status: "cancelled" }));
      await assertFails(other.delete());
      await assertSucceeds(db(env, "doctor-a", doctorAuth).collection("appointments").doc("appt-cancel").update({ status: "confirmed" }));
      await assertSucceeds(own.update({ status: "cancelled", cancelledAt: "now" }));
      await assertSucceeds(own.delete());
    });

    await run("verified doctors open their own patients' records and nobody else's", async () => {
      const assigned = db(env, "doctor-a", doctorAuth);
      const other = db(env, "doctor-b", doctorAuth);
      const unapproved = db(env, "doctor-unapproved", { email_verified: true, role: "doctor", verifiedDoctor: true });
      for (const [collection, id] of [
        ["patients", "patient-linked"], ["medical_uploads", "upload-a"], ["case_files", "file-a"], ["diabetes_records", "diabetes-a"]
      ]) {
        await assertSucceeds(assigned.collection(collection).doc(id).get());
        await assertFails(other.collection(collection).doc(id).get());
        await assertFails(unapproved.collection(collection).doc(id).get());
      }
    });

    await run("the public clinic form accepts a complete small request and nothing else", async () => {
      const leads = env.unauthenticatedContext().firestore().collection("clinic_leads");
      const lead = {
        leadId: "LEAD-MF3K2A9Z-AB12", clinicName: "Test clinic", contactName: "Test person", email: "clinic@example.com",
        phone: "+20 100 000 0000", packageType: "pilot", specialty: "pulmonology", doctorCount: "1-5", city: "Cairo",
        notes: "", licenseFileName: null, status: "pending_contact", source: "clinic_landing_client",
        createdAt: new Date().toISOString()
      };
      await assertSucceeds(leads.doc(lead.leadId).set(lead));
      await assertFails(leads.doc(lead.leadId).get());
      await assertFails(leads.doc(lead.leadId).set({ ...lead, clinicName: "Changed" }));
      const next = (fields) => ({ ...lead, leadId: "LEAD-MF3K2A9Z-CD34", ...fields });
      await assertFails(leads.doc("LEAD-MF3K2A9Z-CD34").set(next({ notes: "x".repeat(200 * 1024) })));
      await assertFails(leads.doc("LEAD-MF3K2A9Z-CD34").set(next({ junk: "x" })));
      await assertFails(leads.doc("LEAD-MF3K2A9Z-CD34").set(next({ status: "approved" })));
      await assertFails(leads.doc("random-id").set(next({ leadId: "random-id" })));
    });

    await run("report files open only for the patient and the doctor on the report", async () => {
      const path = "reports/approved-a/report.pdf";
      await env.withSecurityRulesDisabled(async (server) => {
        await server.firestore().collection("reports").doc("approved-a").update({ doctorId: "doctor-a" });
        await server.storage(`gs://${STORAGE_BUCKET}`).ref(path).put(Buffer.from("%PDF-"), { contentType: "application/pdf" });
      });
      await assertSucceeds(bucket(env, "patient-a", patientAuth).ref(path).getMetadata());
      await assertSucceeds(bucket(env, "doctor-a", doctorAuth).ref(path).getMetadata());
      await assertFails(bucket(env, "patient-b", patientAuth).ref(path).getMetadata());
      await assertFails(bucket(env, "doctor-b", doctorAuth).ref(path).getMetadata());
    });

    await run("case files open only after the server has inspected them", async () => {
      const path = "case_files/patient-a/case-a-assigned/file-a/scan.pdf";
      const own = bucket(env, "patient-a", patientAuth).ref(path);
      await assertFails(own.put(Buffer.from("%PDF-"), {
        contentType: "application/pdf", customMetadata: { actualMimeValidated: "true", detectedMimeType: "application/pdf" }
      }));
      await assertSucceeds(own.put(Buffer.from("%PDF-"), { contentType: "application/pdf" }));
      await assertFails(own.getMetadata());
      await env.withSecurityRulesDisabled((server) => server.storage(`gs://${STORAGE_BUCKET}`).ref(path)
        .updateMetadata({ customMetadata: { actualMimeValidated: "true", detectedMimeType: "application/pdf" } }));
      await assertSucceeds(own.getMetadata());
      await assertSucceeds(bucket(env, "doctor-a", doctorAuth).ref(path).getMetadata());
      await assertFails(bucket(env, "doctor-b", doctorAuth).ref(path).getMetadata());
      await assertFails(bucket(env, "patient-b", patientAuth).ref(path).getMetadata());
    });

    await run("doctor application files enforce owner, admin clinic, type, and suspended checks", async () => {
      const ownerStorage = bucket(env, "patient-a", { email_verified: true, role: "patient", clinicId: "clinic-a" });
      const pathOk = "doctor_applications/patient-a/app_patient-a/license.pdf";
      const fileRef = ownerStorage.ref(pathOk);

      await assertSucceeds(fileRef.put(Buffer.from("valid"), {
        contentType: "application/pdf",
        customMetadata: { appId: "app_patient-a", userId: "patient-a" }
      }));
      await assertSucceeds(fileRef.getMetadata());

      const otherStorage = bucket(env, "patient-b", { email_verified: true, role: "patient", clinicId: "clinic-b" });
      await assertFails(otherStorage.ref(pathOk).getMetadata());
      await assertFails(ownerStorage.ref("doctor_applications/patient-a/app_patient-a/malware.exe")
        .put(Buffer.from("bad"), { contentType: "application/octet-stream" }));

      const clinicAdminStorage = bucket(env, "clinic-admin-a", {
        email_verified: true,
        role: "clinic_admin",
        clinicId: "clinic-a"
      });
      // Reviewers see the file only after the server has checked its real type.
      await assertFails(clinicAdminStorage.ref(pathOk).getMetadata());
      await assertFails(fileRef.updateMetadata({
        customMetadata: { actualMimeValidated: "true", detectedMimeType: "application/pdf" }
      }));
      await env.withSecurityRulesDisabled((server) => server.storage(`gs://${STORAGE_BUCKET}`).ref(pathOk)
        .updateMetadata({ customMetadata: { actualMimeValidated: "true", detectedMimeType: "application/pdf" } }));
      await assertSucceeds(clinicAdminStorage.ref(pathOk).getMetadata());

      const suspendedAdminStorage = bucket(env, "suspended-admin", {
        email_verified: true,
        role: "clinic_admin",
        clinicId: "clinic-a",
        suspended: true,
        status: "suspended"
      });
      await assertFails(suspendedAdminStorage.ref(pathOk).getMetadata());
    });
  } finally {
    await env.cleanup();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
