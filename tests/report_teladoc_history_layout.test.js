/**
 * Test Suite #70: Teladoc Health™ Chronic Conditions & Surgical History Ledger Layout & Template
 * Competitive Feature: Whole-Person Care Chronic Dossier, BiDi Typography, Dual-View & Print Parity
 * Standards: ISO 13485, JCI Chronic Care Standards, HIPAA PHI Shielding
 */

var assert = require("assert");
var ReportsUI = require("../app/modules/reports/reports-ui.js");

var mockRecord = {
  id: "REP-TELADOC-2026-901",
  patientName: "أحمد منصور النعيمي",
  patientId: "PT-TELADOC-88219",
  fileNumber: "TEL-MRN-90241",
  auditDate: "2026-10-31",
  chronicConditions: [
    {
      id: "COND-01",
      name: "الربو الشعبي القصبي (Bronchial Asthma)",
      code: "ICD-10 J45.40",
      onsetDate: "2018-04-15",
      status: "نشط / مزمن",
      control: "controlled",
      regimen: "بوديزونيد/فورموتيرول 160/4.5 ميكروجرام (بخاخ مرتين يومياً)",
      notes: "مضبوط بشكل جيد ومستقر سريرياً"
    },
    {
      id: "COND-02",
      name: "داء السكري من النوع الثاني (Type 2 Diabetes)",
      code: "ICD-10 E11.9",
      onsetDate: "2020-09-10",
      status: "نشط / متابعة دورية",
      control: "monitored",
      regimen: "ميتفورمين 1000 ملغ مرتين يومياً",
      notes: "آخر تحليل تراكمي 7.2%"
    },
    {
      id: "COND-03",
      name: "ارتفاع ضغط الدم الشرياني (Hypertension)",
      code: "ICD-10 I10",
      onsetDate: "2021-02-18",
      status: "غير منضبط",
      control: "uncontrolled",
      regimen: "أملوديبين 5 ملغ صباحاً",
      notes: "قراءات متذبذبة تحتاج إعادة تقييم"
    }
  ],
  surgicalHistory: [
    {
      id: "SURG-01",
      procedure: "استئصال المرارة بالمنظار (Laparoscopic Cholecystectomy)",
      date: "2021-11-04",
      hospital: "مستشفى كليفلاند كلينك أبوظبي",
      surgeon: "د. طارق الهاشمي",
      indication: "حصوات المرارة العرضية",
      implant: "مشابك جراحية تيتانيوم",
      outcome: "تعافي تام دون مضاعفات"
    },
    {
      id: "SURG-02",
      procedure: "إصلاح الفتق الإربي الأيسر (Left Inguinal Hernia)",
      date: "2019-06-20",
      hospital: "مستشفى الملك فيصل التخصصي",
      surgeon: "د. منى السبيعي",
      indication: "فتق إربي غير مباشر",
      implant: "شبكة بولي بروبيلين 10×15 سم",
      outcome: "التئام ممتاز واستعادة النشاط"
    }
  ]
};

var testsPassed = 0;
var totalTests = 12;

console.log("=== Running Suite #70: HealthVibe Chronic Conditions & Surgical History Ledger Tests ===");

// Test 1: Module exports verification
try {
  assert.strictEqual(typeof ReportsUI.renderTeladocHistorySection, "function", "renderTeladocHistorySection must be exported");
  assert.strictEqual(typeof ReportsUI.validateTeladocHistorySection, "function", "validateTeladocHistorySection must be exported");
  assert.strictEqual(typeof ReportsUI.simulateTeladocHistoryPlatformRendering, "function", "simulateTeladocHistoryPlatformRendering must be exported");
  assert.strictEqual(typeof ReportsUI.formatTeladocHistoryData, "function", "formatTeladocHistoryData must be exported");
  assert.strictEqual(typeof ReportsUI.formatTeladocConditionControl, "function", "formatTeladocConditionControl must be exported");
  assert.strictEqual(typeof ReportsUI.sanitizeTeladocText, "function", "sanitizeTeladocText must be exported");
  console.log("✓ Test 1 Passed: HealthVibe exports verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 1 Failed:", e.message);
}

// Test 2: Teladoc governance banner and patient demographic strip
try {
  var html = ReportsUI.renderTeladocHistorySection(mockRecord, { isEn: false });
  assert(html.indexOf("teladoc-history-section") !== -1, "Root container missing");
  assert(html.indexOf("teladoc-governance-banner") !== -1, "Governance banner missing");
  assert(html.indexOf("internal quality checklist / HealthVibe Chronic Whole-Person Care") !== -1, "ISO/HealthVibe badge missing");
  assert(html.indexOf("teladoc-patient-strip") !== -1, "Patient strip missing");
  assert(html.indexOf("أحمد منصور النعيمي") !== -1, "Patient name missing");
  assert(html.indexOf("TEL-MRN-90241") !== -1, "File number missing");
  console.log("✓ Test 2 Passed: Governance banner and patient demographic strip rendered.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 2 Failed:", e.message);
}

// Test 3: Chronic conditions cards (Asthma, Diabetes, Hypertension)
try {
  var html = ReportsUI.renderTeladocHistorySection(mockRecord, { isEn: false });
  assert(html.indexOf("teladoc-conditions-grid") !== -1, "Conditions grid missing");
  assert(html.indexOf("الربو الشعبي القصبي") !== -1, "Asthma condition card missing");
  assert(html.indexOf("داء السكري من النوع الثاني") !== -1, "Diabetes condition card missing");
  assert(html.indexOf("ارتفاع ضغط الدم الشرياني") !== -1, "Hypertension condition card missing");
  assert(html.indexOf("2018-04-15") !== -1, "Onset date missing");
  assert(html.indexOf("بوديزونيد/فورموتيرول") !== -1, "Regimen protocol missing");
  console.log("✓ Test 3 Passed: Chronic conditions cards rendered with onset date and regimen.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 3 Failed:", e.message);
}

// Test 4: Surgical history cards & reconciliation table
try {
  var html = ReportsUI.renderTeladocHistorySection(mockRecord, { isEn: false });
  assert(html.indexOf("teladoc-surgeries-grid") !== -1, "Surgeries grid missing");
  assert(html.indexOf("teladoc-surgeries-table") !== -1, "Surgeries table missing");
  assert(html.indexOf("استئصال المرارة بالمنظار") !== -1, "Cholecystectomy missing");
  assert(html.indexOf("إصلاح الفتق الإربي الأيسر") !== -1, "Hernia repair missing");
  assert(html.indexOf("مستشفى كليفلاند كلينك أبوظبي") !== -1, "Hospital missing");
  assert(html.indexOf("د. طارق الهاشمي") !== -1, "Surgeon missing");
  assert(html.indexOf("مشابك جراحية تيتانيوم") !== -1, "Implant missing");
  assert(html.indexOf("تعافي تام دون مضاعفات") !== -1, "Outcome missing");
  console.log("✓ Test 4 Passed: Surgical history cards and structured table rendered.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 4 Failed:", e.message);
}

// Test 5: Three clinical control tiers (Controlled, Monitored, Uncontrolled)
try {
  var ctrl = ReportsUI.formatTeladocConditionControl("controlled", false);
  var mon = ReportsUI.formatTeladocConditionControl("monitored", false);
  var unctrl = ReportsUI.formatTeladocConditionControl("uncontrolled", false);

  assert.strictEqual(ctrl.key, "controlled");
  assert.strictEqual(ctrl.color, "#16a34a");
  assert.strictEqual(mon.key, "monitored");
  assert.strictEqual(mon.color, "#d97706");
  assert.strictEqual(unctrl.key, "uncontrolled");
  assert.strictEqual(unctrl.color, "#dc2626");

  var html = ReportsUI.renderTeladocHistorySection(mockRecord, { isEn: false });
  assert(html.indexOf("control-controlled") !== -1, "Controlled class missing");
  assert(html.indexOf("control-monitored") !== -1, "Monitored class missing");
  assert(html.indexOf("control-uncontrolled") !== -1, "Uncontrolled class missing");
  console.log("✓ Test 5 Passed: All 3 clinical control tiers correctly mapped and styled.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 5 Failed:", e.message);
}

// Test 6: Summary statistics ribbon (4 metric cards)
try {
  var data = ReportsUI.formatTeladocHistoryData(mockRecord, false, false);
  assert.strictEqual(data.totalConditions, 3, "Total conditions must be 3");
  assert.strictEqual(data.totalSurgeries, 2, "Total surgeries must be 2");
  assert.strictEqual(data.controlledCount, 1, "Controlled count must be 1");
  assert.strictEqual(data.controlIndex, "33%", "Control index must be 33%");

  var html = ReportsUI.renderTeladocHistorySection(mockRecord, { isEn: false });
  assert(html.indexOf("teladoc-summary-ribbon") !== -1, "Summary ribbon container missing");
  assert(html.indexOf("إجمالي الأمراض المزمنة") !== -1, "Total chronic label missing");
  assert(html.indexOf("العمليات الجراحية المسجلة") !== -1, "Total surgeries label missing");
  assert(html.indexOf("مؤشر السيطرة والانتظام") !== -1, "Control index label missing");
  console.log("✓ Test 6 Passed: Summary statistics ribbon correctly computed and rendered.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 6 Failed:", e.message);
}

// Test 7: Arabic RTL and English LTR typographic parity
try {
  var arHtml = ReportsUI.renderTeladocHistorySection(mockRecord, { isEn: false });
  var enHtml = ReportsUI.renderTeladocHistorySection(mockRecord, { isEn: true });

  assert(arHtml.indexOf('dir="rtl"') !== -1, "Arabic must have dir='rtl'");
  assert(arHtml.indexOf('lang="ar"') !== -1, "Arabic must have lang='ar'");
  assert(arHtml.indexOf("teladoc-history-ar") !== -1, "Arabic class missing");

  assert(enHtml.indexOf('dir="ltr"') !== -1, "English must have dir='ltr'");
  assert(enHtml.indexOf('lang="en"') !== -1, "English must have lang='en'");
  assert(enHtml.indexOf("teladoc-history-en") !== -1, "English class missing");
  assert(enHtml.indexOf("HealthVibe Chronic Conditions & Surgical History Ledger") !== -1, "English title missing");
  console.log("✓ Test 7 Passed: Arabic RTL and English LTR typographic parity verified.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 7 Failed:", e.message);
}

// Test 8: BiDi numeric & date isolation (<bdi class="teladoc-bidi-token">)
try {
  var html = ReportsUI.renderTeladocHistorySection(mockRecord, { isEn: false });
  assert(html.indexOf('<bdi class="teladoc-bidi-token">') !== -1, "BiDi token tag missing");
  assert(html.indexOf('<bdi class="teladoc-bidi-token">2018-04-15</bdi>') !== -1, "Date isolation missing");
  assert(html.indexOf('<bdi class="teladoc-bidi-token">TEL-MRN-90241</bdi>') !== -1, "File number isolation missing");
  console.log("✓ Test 8 Passed: BiDi tokens protect dates, IDs, and numeric metrics.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 8 Failed:", e.message);
}

// Test 9: Technical support role triggers PHI shielding
try {
  var supportHtml = ReportsUI.renderTeladocHistorySection(mockRecord, { isSupport: true });
  assert(supportHtml.indexOf('data-support-redacted="true"') !== -1, "Data support redacted attribute missing");
  assert(supportHtml.indexOf("[REDACTED - TECHNICAL SUPPORT]") !== -1, "Redacted text missing");
  assert(supportHtml.indexOf("أحمد منصور النعيمي") === -1, "Patient name must be shielded from support role");
  assert(supportHtml.indexOf("د. طارق الهاشمي") === -1, "Surgeon name must be shielded from support role");
  console.log("✓ Test 9 Passed: Support role activates strict PHI redaction.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 9 Failed:", e.message);
}

// Test 10: Anti-XSS defense neutralizes malicious payloads
try {
  var xssRecord = {
    patientName: '<script>alert("XSS-PATIENT")</script>',
    fileNumber: '"><img src=x onerror=alert(1)>',
    chronicConditions: [
      {
        id: 'COND-XSS',
        name: '<script>alert("XSS-COND")</script>',
        control: 'controlled',
        regimen: '<svg onload=alert("XSS-REG")>'
      }
    ],
    surgicalHistory: [
      {
        id: 'SURG-XSS',
        procedure: '<iframe src="javascript:alert(1)"></iframe>',
        hospital: '<script>stealTokens()</script>'
      }
    ]
  };

  var safeHtml = ReportsUI.renderTeladocHistorySection(xssRecord);
  assert(safeHtml.indexOf('<script>') === -1, "Script tag must be sanitized");
  assert(safeHtml.indexOf('<iframe') === -1, "Iframe tag must be sanitized");
  assert(safeHtml.indexOf('<svg') === -1, "Svg tag must be sanitized");
  assert(safeHtml.indexOf('&lt;script&gt;') !== -1, "Script tag must be entity escaped");
  console.log("✓ Test 10 Passed: Anti-XSS defense neutralizes malicious script payloads.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 10 Failed:", e.message);
}

// Test 11: Dual-view architecture (Interactive cards + Structured reconciliation table)
try {
  var html = ReportsUI.renderTeladocHistorySection(mockRecord);
  assert(html.indexOf("teladoc-conditions-grid") !== -1, "Conditions grid missing");
  assert(html.indexOf("teladoc-surgeries-grid") !== -1, "Mobile surgeries grid missing");
  assert(html.indexOf("teladoc-surgeries-table") !== -1, "Desktop/Print surgeries table missing");
  assert(html.indexOf("teladoc-directive-box") !== -1, "Clinical directive box missing");
  console.log("✓ Test 11 Passed: Dual-view architecture supports responsive cards and print table.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 11 Failed:", e.message);
}

// Test 12: Cross-platform rendering simulation (Android, iOS, Windows, Print)
try {
  var platforms = ["android", "ios", "windows", "print"];
  platforms.forEach(function(plat) {
    var res = ReportsUI.simulateTeladocHistoryPlatformRendering(mockRecord, plat);
    assert.strictEqual(res.platform, plat, "Platform must match " + plat);
    assert(res.isCompliant, "Platform " + plat + " must be compliant");
    assert.strictEqual(res.validation.isComplete, true, "Validation must be complete for " + plat);
    assert(res.profile.viewport.width > 0, "Viewport width must be positive");
    assert(res.profile.viewport.height > 0, "Viewport height must be positive");
  });
  console.log("✓ Test 12 Passed: Cross-platform simulation verified across Android, iOS, Windows, and Print.");
  testsPassed++;
} catch (e) {
  console.error("✗ Test 12 Failed:", e.message);
}

console.log("--------------------------------------------------");
console.log("Results: " + testsPassed + "/" + totalTests + " tests passed.");
if (testsPassed === totalTests) {
  console.log("🎉 Suite #70 PASSED COMPLETELY! (100%)\n");
  process.exit(0);
} else {
  console.error("❌ Some tests failed in Suite #70.\n");
  process.exit(1);
}

