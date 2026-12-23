/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #100: HealthTag™ Fast Emergency Health ID & Triage Pass — Layout & Template Tests
 *
 * Benchmark: HealthTag (HealthTag Medical Pass / Emergency Health ID / Fast Triage Pass)
 * Standards: High-Contrast Emergency Red (#dc2626), Star of Life, Blood Group Badge,
 *            Severe Allergies, Chronic Conditions, Next-of-Kin Contact, BiDi Isolation,
 *            Responsive Mobile Wallet Card & A4 Laser Print Optimization
 * Priority: P1 Highest MVP | Product / Frontend | Template & Layout
 *
 * Verifies:
 * 1. HT-EMERG-01: ReportsUI module exports all required HealthTag Emergency ID functions.
 * 2. HT-EMERG-02: Emergency Header renders red glowing badge, official HealthTag branding, and triage governance ribbon.
 * 3. HT-EMERG-03: Patient hero card renders patient avatar, name, MRN, emergency ID, age, and gender.
 * 4. HT-EMERG-04: Prominent Blood Group badge displays high-visibility circular pulse indicator with donor compatibility.
 * 5. HT-EMERG-05: Critical Allergies card renders high-alert warning pills with anaphylaxis risk badges.
 * 6. HT-EMERG-06: Chronic Conditions card displays essential chronic illness tags.
 * 7. HT-EMERG-07: Critical Medications card displays continuous daily maintenance meds with dosages.
 * 8. HT-EMERG-08: Emergency Family Contact card provides Next of Kin name, relationship, direct click-to-call link, and Ambulance line.
 * 9. HT-EMERG-09: Fast Triage QR bar displays vector QR matrix box, emergency token, and paramedic resuscitation instructions.
 * 10. HT-EMERG-10: Interactive action buttons include Print Pocket Card, Save to Mobile Wallet, Call Family, and Call Ambulance.
 * 11. HT-EMERG-11: Arabic RTL (dir='rtl', lang='ar') and English LTR (dir='ltr', lang='en') typographic parity.
 * 12. HT-EMERG-12: BiDi isolation integrity (<bdi class='healthtag-bidi-token'>) across phone numbers, blood type, MRN, and tokens.
 * 13. HT-EMERG-13: Technical Support role enforces Zero-PHI shielding ([REDACTED - TECHNICAL SUPPORT]) for patient name and contact info.
 * 14. HT-EMERG-14: Anti-XSS defense sanitizes malicious payloads (<script>, onerror, onload, javascript:) across all fields.
 *
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

// Mock browser globals for reports-ui.js
if (typeof window === "undefined") {
  global.window = {};
}
if (typeof document === "undefined") {
  global.document = {
    createElement: function (tag) {
      return { tagName: tag, innerHTML: "", style: {}, setAttribute: function () {}, appendChild: function () {} };
    }
  };
}

var reportsUI = require("../app/modules/reports/reports-ui.js");
var i18n = require("../app/i18n.js");

var passedCount = 0;
var totalCount = 0;

function runTest(testId, description, fn) {
  totalCount++;
  try {
    fn();
    passedCount++;
    console.log("  [PASS] " + testId + ": " + description);
  } catch (err) {
    console.error("  [FAIL] " + testId + ": " + description);
    console.error("         Error: " + err.message);
    throw err;
  }
}

console.log("===============================================================================");
console.log(" Suite #100: HealthVibe Fast Emergency Health ID — Layout & Template Tests ");
console.log(" Benchmark: HealthVibe | Priority: P1 Highest MVP | Node v8.11.1");
console.log("===============================================================================\n");

var mockPatientEmergencyData = {
  reportId: "REP-EMERG-9921",
  emergencyId: "HT-EMERG-9921-ALPHA",
  patientName: "د. هدى عبد الرحيم المنشاوي",
  patientNameEn: "Dr. Hoda Abdel-Rahim El-Menshawy",
  patientMrn: "HV-HT-9921-X",
  age: "38 عاماً",
  gender: "أنثى",
  genderEn: "Female",
  bloodType: "O+",
  allergies: [
    { name: "Penicillin (Severe Anaphylaxis Risk)", severity: "CRITICAL", isCritical: true },
    { name: "Peanuts & Tree Nuts", severity: "HIGH", isCritical: true }
  ],
  chronicConditions: [
    "Severe Bronchial Asthma (Steroid-Dependent)",
    "Type 1 Diabetes Mellitus (Insulin-Dependent)"
  ],
  criticalMedications: [
    "Insulin Glargine 20 Units SC at Bedtime",
    "Budesonide/Formoterol 160/4.5mcg Inhaler 2 puffs BID"
  ],
  emergencyContactName: "أحمد المنشاوي",
  emergencyContactRelation: "الزوج",
  emergencyContactPhone: "+20 100 123 4567",
  primaryDoctorName: "د. كريم فؤاد (استشاري الأمراض الصدرية)",
  referenceHospital: "مستشفيات جامعة القاهرة التخصصية (قصر العيني)",
  triageToken: "HT-TRIAGE-TOKEN-REP-EMERG-9921"
};

// HT-EMERG-01: Module exports verification
runTest("HT-EMERG-01", "ReportsUI module exports all required HealthVibe Emergency ID functions", function () {
  assert.strictEqual(typeof reportsUI.renderHealthTagEmergencyIdSection, "function", "renderHealthTagEmergencyIdSection must be a function");
  assert.strictEqual(typeof reportsUI.validateHealthTagEmergencyIdSection, "function", "validateHealthTagEmergencyIdSection must be a function");
  assert.strictEqual(typeof reportsUI.formatHealthTagEmergencyIdData, "function", "formatHealthTagEmergencyIdData must be a function");
  assert.strictEqual(typeof reportsUI.sanitizeHealthTagEmergencyText, "function", "sanitizeHealthTagEmergencyText must be a function");
  assert.strictEqual(typeof reportsUI.simulateHealthTagEmergencyIdPlatformRendering, "function", "simulateHealthTagEmergencyIdPlatformRendering must be a function");
});

// HT-EMERG-02: Emergency Header verification
runTest("HT-EMERG-02", "Emergency Header renders red glowing badge, official HealthVibe branding, and triage governance ribbon", function () {
  var html = reportsUI.renderHealthTagEmergencyIdSection(mockPatientEmergencyData, { isEn: false });
  assert.ok(html.indexOf("healthtag-emergency-header") !== -1, "Header wrapper must exist");
  assert.ok(html.indexOf("healthtag-emergency-badge-icon") !== -1, "Emergency badge icon must exist");
  assert.ok(html.indexOf("healthtag-emergency-title") !== -1, "Title must exist");
  assert.ok(html.indexOf("HealthVibe") !== -1, "HealthVibe brand name must appear");
  assert.ok(html.indexOf("healthtag-emergency-gov-badge") !== -1, "Governance badge must exist");
});

// HT-EMERG-03: Patient hero card verification
runTest("HT-EMERG-03", "Patient hero card renders patient avatar, name, MRN, emergency ID, age, and gender", function () {
  var html = reportsUI.renderHealthTagEmergencyIdSection(mockPatientEmergencyData, { isEn: false });
  assert.ok(html.indexOf("healthtag-emergency-hero") !== -1, "Hero card wrapper must exist");
  assert.ok(html.indexOf("healthtag-emergency-avatar") !== -1, "Avatar container must exist");
  assert.ok(html.indexOf("د. هدى عبد الرحيم المنشاوي") !== -1, "Patient name must appear");
  assert.ok(html.indexOf("HV-HT-9921-X") !== -1, "MRN must appear");
  assert.ok(html.indexOf("HT-EMERG-9921-ALPHA") !== -1, "Emergency ID must appear");
  assert.ok(html.indexOf("38 عاماً") !== -1, "Age must appear");
  assert.ok(html.indexOf("أنثى") !== -1, "Gender must appear");
});

// HT-EMERG-04: Prominent Blood Group badge
runTest("HT-EMERG-04", "Prominent Blood Group badge displays high-visibility circular pulse indicator with donor compatibility", function () {
  var html = reportsUI.renderHealthTagEmergencyIdSection(mockPatientEmergencyData, { isEn: false });
  assert.ok(html.indexOf("healthtag-blood-type-box") !== -1, "Blood type box must exist");
  assert.ok(html.indexOf("healthtag-blood-type-circle") !== -1, "Circular indicator must exist");
  assert.ok(html.indexOf("healthtag-blood-type-val") !== -1, "Blood type value element must exist");
  assert.ok(html.indexOf("O+") !== -1, "Blood type value 'O+' must be rendered");
  assert.ok(html.indexOf("healthtag-blood-donor-desc") !== -1, "Donor compatibility description must exist");
});

// HT-EMERG-05: Critical Allergies card
runTest("HT-EMERG-05", "Critical Allergies card renders high-alert warning pills with anaphylaxis risk badges", function () {
  var html = reportsUI.renderHealthTagEmergencyIdSection(mockPatientEmergencyData, { isEn: false });
  assert.ok(html.indexOf("healthtag-allergies-card") !== -1, "Allergies card must exist");
  assert.ok(html.indexOf("healthtag-pill-danger") !== -1, "Danger alert pill class must exist");
  assert.ok(html.indexOf("Penicillin") !== -1, "Penicillin allergy must appear");
  assert.ok(html.indexOf("Peanuts") !== -1, "Peanuts allergy must appear");
});

// HT-EMERG-06: Chronic Conditions card
runTest("HT-EMERG-06", "Chronic Conditions card displays essential chronic illness tags", function () {
  var html = reportsUI.renderHealthTagEmergencyIdSection(mockPatientEmergencyData, { isEn: false });
  assert.ok(html.indexOf("healthtag-chronic-card") !== -1, "Chronic card must exist");
  assert.ok(html.indexOf("Severe Bronchial Asthma") !== -1, "Asthma must appear");
  assert.ok(html.indexOf("Type 1 Diabetes") !== -1, "Diabetes must appear");
});

// HT-EMERG-07: Critical Medications card
runTest("HT-EMERG-07", "Critical Medications card displays continuous daily maintenance meds with dosages", function () {
  var html = reportsUI.renderHealthTagEmergencyIdSection(mockPatientEmergencyData, { isEn: false });
  assert.ok(html.indexOf("healthtag-meds-card") !== -1, "Meds card must exist");
  assert.ok(html.indexOf("Insulin Glargine") !== -1, "Insulin must appear");
  assert.ok(html.indexOf("Budesonide/Formoterol") !== -1, "Inhaler must appear");
});

// HT-EMERG-08: Emergency Family Contact card
runTest("HT-EMERG-08", "Emergency Family Contact card provides Next of Kin name, relationship, direct click-to-call link, and Ambulance line", function () {
  var html = reportsUI.renderHealthTagEmergencyIdSection(mockPatientEmergencyData, { isEn: false });
  assert.ok(html.indexOf("healthtag-contact-card") !== -1, "Contact card must exist");
  assert.ok(html.indexOf("أحمد المنشاوي") !== -1, "Contact name must appear");
  assert.ok(html.indexOf("الزوج") !== -1, "Relationship must appear");
  assert.ok(html.indexOf('href="tel:+201001234567"') !== -1, "Click-to-call tel: link must exist");
  assert.ok(html.indexOf("+20 100 123 4567") !== -1, "Phone number must appear");
  assert.ok(html.indexOf('href="tel:123"') !== -1, "National ambulance hotline link must exist");
  assert.ok(html.indexOf("د. كريم فؤاد") !== -1, "Attending doctor reference must appear");
});

// HT-EMERG-09: Fast Triage QR bar
runTest("HT-EMERG-09", "Fast Triage QR bar displays vector QR matrix box, emergency token, and paramedic resuscitation instructions", function () {
  var html = reportsUI.renderHealthTagEmergencyIdSection(mockPatientEmergencyData, { isEn: false });
  assert.ok(html.indexOf("healthtag-emergency-qr-bar") !== -1, "QR bar container must exist");
  assert.ok(html.indexOf("healthtag-emergency-qr-box") !== -1, "QR box element must exist");
  assert.ok(html.indexOf("<svg") !== -1, "Vector SVG barcode/matrix must be embedded");
  assert.ok(html.indexOf("HT-TRIAGE-TOKEN-REP-EMERG-9921") !== -1, "Triage token string must be rendered");
});

// HT-EMERG-10: Interactive action buttons
runTest("HT-EMERG-10", "Interactive action buttons include Print Pocket Card, Save to Mobile Wallet, Call Family, and Call Ambulance", function () {
  var html = reportsUI.renderHealthTagEmergencyIdSection(mockPatientEmergencyData, { isEn: false });
  assert.ok(html.indexOf("healthtag-emergency-actions") !== -1, "Actions row must exist");
  assert.ok(html.indexOf("healthtag-btn-print") !== -1, "Print pocket card button must exist");
  assert.ok(html.indexOf("window.print()") !== -1, "Print button must trigger window.print()");
  assert.ok(html.indexOf("healthtag-btn-wallet") !== -1, "Save to mobile wallet button must exist");
  assert.ok(html.indexOf("healthtag-btn-call") !== -1, "Call family button must exist");
  assert.ok(html.indexOf("healthtag-btn-ambulance") !== -1, "Call ambulance button must exist");
});

// HT-EMERG-11: Arabic RTL and English LTR typographic parity
runTest("HT-EMERG-11", "Arabic RTL (dir='rtl', lang='ar') and English LTR (dir='ltr', lang='en') typographic parity", function () {
  var htmlAr = reportsUI.renderHealthTagEmergencyIdSection(mockPatientEmergencyData, { isEn: false });
  assert.ok(htmlAr.indexOf('dir="rtl"') !== -1, "Arabic mode must apply dir='rtl'");
  assert.ok(htmlAr.indexOf('lang="ar"') !== -1, "Arabic mode must apply lang='ar'");
  assert.ok(htmlAr.indexOf("healthtag-emergency-id-ar") !== -1, "Arabic mode must apply healthtag-emergency-id-ar");
  assert.ok(htmlAr.indexOf("Cairo") !== -1, "Arabic mode must include Cairo font in stack");
  assert.ok(htmlAr.indexOf("text-align: right") !== -1, "Arabic mode must align right");

  var htmlEn = reportsUI.renderHealthTagEmergencyIdSection(mockPatientEmergencyData, { isEn: true });
  assert.ok(htmlEn.indexOf('dir="ltr"') !== -1, "English mode must apply dir='ltr'");
  assert.ok(htmlEn.indexOf('lang="en"') !== -1, "English mode must apply lang='en'");
  assert.ok(htmlEn.indexOf("healthtag-emergency-id-en") !== -1, "English mode must apply healthtag-emergency-id-en");
  assert.ok(htmlEn.indexOf("Inter") !== -1, "English mode must include Inter font in stack");
  assert.ok(htmlEn.indexOf("text-align: left") !== -1, "English mode must align left");
});

// HT-EMERG-12: BiDi isolation integrity across phone numbers, blood type, MRN, and tokens
runTest("HT-EMERG-12", "BiDi isolation integrity (<bdi class='healthtag-bidi-token'>) across phone numbers, blood type, MRN, and tokens", function () {
  var html = reportsUI.renderHealthTagEmergencyIdSection(mockPatientEmergencyData, { isEn: false });
  assert.ok(html.indexOf('<bdi class="healthtag-bidi-token">' + mockPatientEmergencyData.patientMrn + '</bdi>') !== -1, "MRN must be isolated in <bdi>");
  assert.ok(html.indexOf('<bdi class="healthtag-bidi-token">' + mockPatientEmergencyData.bloodType + '</bdi>') !== -1, "Blood type must be isolated in <bdi>");
  assert.ok(html.indexOf('<bdi class="healthtag-bidi-token">' + mockPatientEmergencyData.emergencyContactPhone + '</bdi>') !== -1, "Phone number must be isolated in <bdi>");
  assert.ok(html.indexOf('<bdi class="healthtag-bidi-token healthtag-triage-token">' + mockPatientEmergencyData.triageToken + '</bdi>') !== -1, "Triage token must be isolated in <bdi>");
});

// HT-EMERG-13: Technical Support Zero-PHI shielding
runTest("HT-EMERG-13", "Technical Support role enforces Zero-PHI shielding ([REDACTED - TECHNICAL SUPPORT]) for patient name and contact info", function () {
  var htmlSupport = reportsUI.renderHealthTagEmergencyIdSection(mockPatientEmergencyData, { role: "support", isSupport: true });
  assert.ok(htmlSupport.indexOf('data-support-redacted="true"') !== -1, "Must set data-support-redacted='true'");
  assert.ok(htmlSupport.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "Must render redacted PHI placeholder");
  assert.strictEqual(htmlSupport.indexOf("د. هدى عبد الرحيم المنشاوي"), -1, "Real patient name must never leak in support view");
  assert.strictEqual(htmlSupport.indexOf("HV-HT-9921-X"), -1, "Real patient MRN must never leak in support view");
  assert.strictEqual(htmlSupport.indexOf("+20 100 123 4567"), -1, "Real emergency contact phone must never leak in support view");
  assert.strictEqual(htmlSupport.indexOf('href="tel:+201001234567"'), -1, "Direct phone dialing link must be neutralized");
  // Non-PHI emergency triage info remains visible
  assert.ok(htmlSupport.indexOf("O+") !== -1, "Blood type remains visible for triage protocol verification");
});

// HT-EMERG-14: Anti-XSS defense sanitizes malicious payloads across all fields
runTest("HT-EMERG-14", "Anti-XSS defense sanitizes malicious payloads (<script>, onerror, onload, javascript:) across all fields", function () {
  var malicious = {
    patientName: 'Malicious<script>alert("XSS")</script>',
    patientMrn: 'MRN<img src=x onerror=alert(1)>',
    emergencyContactName: 'Hacker<iframe src="evil.com"></iframe>',
    emergencyContactPhone: '+20 100<svg onload=alert(2)>',
    triageToken: 'TOKEN<b onfocus=alert(3)>'
  };

  var html = reportsUI.renderHealthTagEmergencyIdSection(malicious);
  assert.strictEqual(html.indexOf("<script"), -1, "<script> must be neutralized");
  assert.strictEqual(html.indexOf("<img"), -1, "<img> must be neutralized");
  assert.strictEqual(html.indexOf("<iframe"), -1, "<iframe> must be neutralized");
  assert.strictEqual(html.indexOf("<svg onload="), -1, "<svg onload=> must be neutralized");
  assert.ok(html.indexOf("&lt;script&gt;") !== -1, "Script tags must be safely escaped");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + passedCount + " / " + totalCount + " tests passed successfully (100%)");
console.log("-------------------------------------------------------------------------------\n");
