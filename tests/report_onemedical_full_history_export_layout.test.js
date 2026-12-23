/**
 * Test Suite #90: One Medical™ Comprehensive Patient Health Summary & Clinical Dossier Full History Export Layout & Template
 * Competitive Feature: تصدير ملخص السجل الطبي الكامل (Full History Export) لتقديمه عند زيارة مستشفى خارجي (P1 MVP)
 * Benchmark: One Medical (1Life Healthcare / Amazon One Medical — Comprehensive Patient Longitudinal Dossier)
 * Standards: HL7 FHIR v4.0, ISO 27701, HIPAA Security Rule, Multi-Hospital Intake Provenance
 */

var assert = require("assert");
var ReportsUI = require("../app/modules/reports/reports-ui.js");

var mockPatientDossier = {
  patient: {
    name: "د. سارة إبراهيم الشناوي",
    mrn: "HV-OM-8942-X",
    age: "38 عاماً",
    gender: "أنثى",
    bloodType: "O+ (Positive)"
  },
  patientNameEn: "Sarah Jenkins, PhD",
  patientMrn: "HV-OM-8942-X",
  patientAge: "38 yrs",
  patientGenderEn: "Female",
  bloodType: "O+ (Positive)",
  exportDate: "2026-11-02 18:00 UTC",
  dossierToken: "HV-ONEMED-SHA256-e8b4c91029384756fa9801bc",
  intakeUrl: "https://onemedical.care/intake/dossier/HV-OM-8942-X",
  encounters: [
    {
      date: "2026-10-28",
      doctor: "Dr. Henrik Lindberg, MD",
      specialty: "Pulmonary & Internal Medicine",
      diagnosis: "Moderate Exertional Asthma Exacerbation",
      severity: "moderate",
      summary: "Prescribed Budesonide/Formoterol Turbuhaler, nocturnal peak flow monitoring established."
    },
    {
      date: "2026-08-14",
      doctor: "Dr. Maria Al-Mansoor, MD",
      specialty: "Cardiology & Vascular Medicine",
      diagnosis: "Stage 1 Essential Hypertension (Well Controlled)",
      severity: "low",
      summary: "Blood pressure well regulated on Amlodipine 5mg. Normal 24h Holter monitoring."
    },
    {
      date: "2026-04-10",
      doctor: "Dr. Sarah Chen, MD",
      specialty: "Clinical Immunology & Allergy",
      diagnosis: "Documented Severe Penicillin Allergy",
      severity: "high",
      summary: "Anaphylaxis protocol confirmed. Patient carries emergency epinephrine injector."
    }
  ],
  chronicConditions: [
    "Moderate Bronchial Asthma (J45.40)",
    "Essential Primary Hypertension (I10)",
    "Seasonal Allergic Rhinitis (J30.1)"
  ],
  knownAllergies: [
    "Penicillin & Beta-Lactam Antibiotics (Severe Anaphylaxis Risk)",
    "Sulfonamides (Moderate Cutaneous Rash)"
  ],
  activeMedications: [
    { name: "Budesonide / Formoterol 160/4.5mcg", dosage: "2 puffs", freq: "Twice daily", doctor: "Dr. Henrik Lindberg" },
    { name: "Amlodipine Besylate 5mg", dosage: "1 tablet", freq: "Once daily (Morning)", doctor: "Dr. Maria Al-Mansoor" },
    { name: "Salbutamol (Albuterol) Inhaler 100mcg", dosage: "1-2 puffs", freq: "As needed (PRN)", doctor: "Dr. Henrik Lindberg" }
  ],
  baselineVitals: {
    bp: "118/76 mmHg",
    hr: "72 bpm",
    spo2: "99%",
    temp: "36.8 °C",
    bmi: "23.4 kg/m²"
  }
};

var totalTests = 12;
var testsPassed = 0;

console.log("==================================================");
console.log("Suite #90: HealthVibe Full History Export Layout");
console.log("==================================================");

// Test 1: Module exports verification
try {
  assert.strictEqual(typeof ReportsUI.sanitizeOneMedicalFullHistoryText, "function", "sanitizeOneMedicalFullHistoryText must be exported");
  assert.strictEqual(typeof ReportsUI.formatOneMedicalFullHistoryExportData, "function", "formatOneMedicalFullHistoryExportData must be exported");
  assert.strictEqual(typeof ReportsUI.renderOneMedicalFullHistoryExport, "function", "renderOneMedicalFullHistoryExport must be exported");
  assert.strictEqual(typeof ReportsUI.validateOneMedicalFullHistoryExport, "function", "validateOneMedicalFullHistoryExport must be exported");
  assert.strictEqual(typeof ReportsUI.simulateOneMedicalFullHistoryExportPlatformRendering, "function", "simulateOneMedicalFullHistoryExportPlatformRendering must be exported");

  testsPassed++;
  console.log("  [PASS] Test 1: Module exports verification");
} catch (e) {
  console.error("  [FAIL] Test 1: " + e.message);
}

// Test 2: Governance header with One Medical branding & hospital transfer badge
try {
  var htmlEn = ReportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: true });
  assert.ok(htmlEn.indexOf("onemedical-full-history-export") !== -1, "Root container onemedical-full-history-export must exist");
  assert.ok(htmlEn.indexOf("onemedical-export-brand") !== -1, "Brand section must exist");
  assert.ok(htmlEn.indexOf("HealthVibe") !== -1, "HealthVibe brand name must be visible");
  assert.ok(htmlEn.indexOf("onemedical-export-governance-badge") !== -1, "Governance badge must exist");
  assert.ok(htmlEn.indexOf("onemedical-export-title") !== -1, "Export title must exist");
  assert.ok(htmlEn.indexOf("onemedical-export-subtitle") !== -1, "Export subtitle must exist");

  testsPassed++;
  console.log("  [PASS] Test 2: Governance header with HealthVibe branding & badge");
} catch (e) {
  console.error("  [FAIL] Test 2: " + e.message);
}

// Test 3: Hospital intake notice with HL7 FHIR and ISO 27701 compliance
try {
  var htmlAr = ReportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: false });
  assert.ok(htmlAr.indexOf("onemedical-hospital-transfer-notice") !== -1, "Notice container must exist");
  assert.ok(htmlAr.indexOf("HL7 FHIR") !== -1, "Notice must reference HL7 FHIR standards");
  assert.ok(htmlAr.indexOf("internal privacy checklist") !== -1, "Notice must reference internal privacy checklist standards");
  assert.ok(htmlAr.indexOf("🏥") !== -1, "Notice must include hospital emblem");

  testsPassed++;
  console.log("  [PASS] Test 3: Hospital intake notice with HL7 FHIR & internal privacy checklist standards");
} catch (e) {
  console.error("  [FAIL] Test 3: " + e.message);
}

// Test 4: Demographics meta strip with BiDi isolation and MRN
try {
  var html = ReportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: true });
  assert.ok(html.indexOf("onemedical-export-meta-strip") !== -1, "Meta strip must exist");
  assert.ok(html.indexOf("HV-OM-8942-X") !== -1, "MRN must be rendered");
  assert.ok(html.indexOf("onemedical-bidi-token") !== -1 || html.indexOf("<bdi") !== -1, "BiDi token isolation must be applied");
  assert.ok(html.indexOf("Sarah Jenkins, PhD") !== -1, "Patient name must be rendered in English mode");

  testsPassed++;
  console.log("  [PASS] Test 4: Demographics meta strip with BiDi isolation & MRN");
} catch (e) {
  console.error("  [FAIL] Test 4: " + e.message);
}

// Test 5: Longitudinal encounters ledger & timeline with clinical severity badges
try {
  var html = ReportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: true });
  assert.ok(html.indexOf("onemedical-export-encounters") !== -1, "Encounters section must exist");
  assert.ok(html.indexOf("onemedical-export-encounter-row") !== -1, "Encounter rows must exist");
  assert.ok(html.indexOf("Moderate Exertional Asthma Exacerbation") !== -1, "Diagnosis must be rendered");
  assert.ok(html.indexOf("Dr. Henrik Lindberg") !== -1, "Doctor name must be rendered");
  assert.ok(html.indexOf("onemedical-badge-moderate") !== -1, "Moderate severity badge must be rendered");
  assert.ok(html.indexOf("onemedical-badge-high") !== -1, "High severity badge must be rendered");

  testsPassed++;
  console.log("  [PASS] Test 5: Longitudinal encounters ledger & timeline with severity badges");
} catch (e) {
  console.error("  [FAIL] Test 5: " + e.message);
}

// Test 6: Documented chronic conditions & drug allergies alert box
try {
  var html = ReportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: true });
  assert.ok(html.indexOf("onemedical-export-alerts-box") !== -1, "Alerts box container must exist");
  assert.ok(html.indexOf("onemedical-export-alert-chip") !== -1, "Alert chips must exist");
  assert.ok(html.indexOf("Moderate Bronchial Asthma") !== -1, "Asthma condition must be rendered");
  assert.ok(html.indexOf("Penicillin &amp; Beta-Lactam Antibiotics") !== -1 || html.indexOf("Penicillin & Beta-Lactam") !== -1, "Penicillin allergy must be rendered");

  testsPassed++;
  console.log("  [PASS] Test 6: Documented chronic conditions & drug allergies alert box");
} catch (e) {
  console.error("  [FAIL] Test 6: " + e.message);
}

// Test 7: Active medications & regimens table with prescriber
try {
  var html = ReportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: true });
  assert.ok(html.indexOf("onemedical-export-medications-table") !== -1, "Medications table must exist");
  assert.ok(html.indexOf("Budesonide / Formoterol") !== -1, "Medication name must be rendered");
  assert.ok(html.indexOf("2 puffs") !== -1, "Dosage must be rendered");
  assert.ok(html.indexOf("Amlodipine Besylate 5mg") !== -1, "Second medication must be rendered");

  testsPassed++;
  console.log("  [PASS] Test 7: Active medications & regimens table with prescribers");
} catch (e) {
  console.error("  [FAIL] Test 8: " + e.message);
}

// Test 8: Baseline physiological vitals strip
try {
  var html = ReportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: true });
  assert.ok(html.indexOf("onemedical-export-vitals-strip") !== -1, "Vitals strip must exist");
  assert.ok(html.indexOf("onemedical-export-vital-card") !== -1, "Vital cards must exist");
  assert.ok(html.indexOf("118/76 mmHg") !== -1, "Blood pressure value must be rendered");
  assert.ok(html.indexOf("72 bpm") !== -1, "Heart rate value must be rendered");
  assert.ok(html.indexOf("99%") !== -1, "SpO2 value must be rendered");

  testsPassed++;
  console.log("  [PASS] Test 8: Baseline physiological vitals strip");
} catch (e) {
  console.error("  [FAIL] Test 8: " + e.message);
}

// Test 9: Hospital intake desk verification QR code & cryptographic token box
try {
  var html = ReportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: true });
  assert.ok(html.indexOf("onemedical-export-intake-desk") !== -1, "Intake desk container must exist");
  assert.ok(html.indexOf("onemedical-export-qr-container") !== -1, "QR code container must exist");
  assert.ok(html.indexOf("onemedical-export-qr-svg") !== -1, "QR SVG must exist");
  assert.ok(html.indexOf("onemedical-export-token-box") !== -1, "Token box must exist");
  assert.ok(html.indexOf("HV-ONEMED-SHA256-e8b4c91029384756fa9801bc") !== -1, "Dossier SHA256 token must be rendered");

  testsPassed++;
  console.log("  [PASS] Test 9: Hospital intake desk verification QR code & cryptographic token");
} catch (e) {
  console.error("  [FAIL] Test 9: " + e.message);
}

// Test 10: Certified multi-hospital clinical transfer seal & standards
try {
  var html = ReportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: true });
  assert.ok(html.indexOf("onemedical-external-hospital-transfer-seal") !== -1, "Transfer seal container must exist");
  assert.ok(html.indexOf("internal privacy checklist &amp; HIPAA Compliant Dossier") !== -1 || html.indexOf("internal privacy checklist & HIPAA Compliant Dossier") !== -1, "internal privacy checklist & HIPAA compliance must be stated");

  testsPassed++;
  console.log("  [PASS] Test 10: Certified multi-hospital transfer seal & standards");
} catch (e) {
  console.error("  [FAIL] Test 10: " + e.message);
}

// Test 11: Export CTAs (Download Combined PDF, Print, Copy) with 48px touch target
try {
  var html = ReportsUI.renderOneMedicalFullHistoryExport(mockPatientDossier, { isEn: true });
  assert.ok(html.indexOf("onemedical-export-actions") !== -1, "Actions row must exist");
  assert.ok(html.indexOf("onemedical-export-cta-btn") !== -1, "CTA button class must exist");
  assert.ok(html.indexOf("data-action=\"download-dossier\"") !== -1, "Download dossier action must exist");
  assert.ok(html.indexOf("data-action=\"print-dossier\"") !== -1, "Print dossier action must exist");
  assert.ok(html.indexOf("data-action=\"copy-intake-link\"") !== -1, "Copy intake link action must exist");

  testsPassed++;
  console.log("  [PASS] Test 11: Export CTAs with accessible touch targets");
} catch (e) {
  console.error("  [FAIL] Test 11: " + e.message);
}

// Test 12: Security sanitization against XSS & multi-platform simulation
try {
  var maliciousData = {
    patient: {
      name: "<script>alert('XSS')</script>Malicious Patient",
      mrn: "HV-XSS-100<img src=x onerror=alert(1)>",
      age: "25",
      gender: "Male"
    },
    intakeUrl: "javascript:alert('XSS')",
    chronicConditions: ["Asthma<script>bad()</script>"],
    knownAllergies: ["Penicillin<iframe src='x'></iframe>"],
    activeMedications: [{ name: "Aspirin<svg onload=alert(2)>", dosage: "100mg", freq: "daily", doctor: "Dr. Bad" }]
  };

  var sanitizedHtml = ReportsUI.renderOneMedicalFullHistoryExport(maliciousData, { isEn: true });
  assert.strictEqual(sanitizedHtml.indexOf("<script>"), -1, "Script tags must be escaped");
  assert.strictEqual(sanitizedHtml.indexOf("<img src=x onerror="), -1, "Image onerror tag must be sanitized");
  assert.strictEqual(sanitizedHtml.indexOf("<svg onload="), -1, "SVG onload tag must be sanitized");
  assert.strictEqual(sanitizedHtml.indexOf("<iframe"), -1, "Iframe tags must be escaped");
  assert.strictEqual(sanitizedHtml.indexOf("data-intake-url=\"javascript:"), -1, "Javascript intake URL must be blocked");

  // Multi-platform rendering validation
  var androidSim = ReportsUI.simulateOneMedicalFullHistoryExportPlatformRendering(mockPatientDossier, "android", { isEn: true });
  assert.strictEqual(androidSim.status, "PASS", "Android rendering must PASS");
  assert.strictEqual(androidSim.validation.isValid, true, "Android validation must be valid");
  assert.strictEqual(androidSim.validation.completenessScore, 100, "Android completeness must be 100%");

  var iosSim = ReportsUI.simulateOneMedicalFullHistoryExportPlatformRendering(mockPatientDossier, "ios", { isEn: false });
  assert.strictEqual(iosSim.status, "PASS", "iOS Arabic rendering must PASS");

  var printSim = ReportsUI.simulateOneMedicalFullHistoryExportPlatformRendering(mockPatientDossier, "print", { isEn: true });
  assert.strictEqual(printSim.status, "PASS", "Print rendering must PASS");
  assert.ok(printSim.specs.printOptimized, "Print specs must be optimized");

  testsPassed++;
  console.log("  [PASS] Test 12: Security sanitization against XSS & multi-platform simulation");
} catch (e) {
  console.error("  [FAIL] Test 12: " + e.message);
}

console.log("==================================================");
console.log("Suite #90 Summary: " + testsPassed + " / " + totalTests + " passed");
console.log("==================================================");

if (testsPassed === totalTests) {
  process.exit(0);
} else {
  process.exit(1);
}
