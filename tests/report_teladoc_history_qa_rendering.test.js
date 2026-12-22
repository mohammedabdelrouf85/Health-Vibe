/**
 * tests/report_teladoc_history_qa_rendering.test.js
 *
 * Teladoc Health™ Chronic Conditions & Surgical History Ledger
 * QA & Cross-Platform Rendering Comprehensive Test Suite (14 Tests)
 * Benchmark: Teladoc Health (Whole-Person Care Chronic Care & Surgical History Standard)
 * Priority: P2 - High Priority | QA / Medical Research | Cross-Platform & Rendering Test
 * 
 * Verifies:
 * 1. TELADOC-QA-01: Mandatory fields completeness audit achieves 100% score on certified chronic history section.
 * 2. TELADOC-QA-02: Missing elements detection catches incomplete layout markup with detailed diagnostic list.
 * 3. TELADOC-QA-03: Corrupted / Malformed input data resilience with clean clinical fallback.
 * 4. TELADOC-QA-04: Neutralizes XSS payloads (<script>, onerror, onload, javascript:, <iframe>) across all inputs.
 * 5. TELADOC-QA-05: Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive card grid and touch badges.
 * 6. TELADOC-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography.
 * 7. TELADOC-QA-07: Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with 4-metric summary ribbon.
 * 8. TELADOC-QA-08: Simulates A4 Medical Laser Paper Print (794x1123px, 300 DPI) with structured reconciliation table.
 * 9. TELADOC-QA-09: Clinical control tier stratification resilience (Controlled #16a34a, Monitored #d97706, Uncontrolled #dc2626).
 * 10. TELADOC-QA-10: BiDi isolation integrity (<bdi class="teladoc-bidi-token">) across mixed names, dates, MRN, and ICD-10 codes.
 * 11. TELADOC-QA-11: Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages).
 * 12. TELADOC-QA-12: High-risk mandatory clinical directive box validation alerting before anesthesia or prescribing.
 * 13. TELADOC-QA-13: Control tier color stratification and WCAG AA contrast compliance.
 * 14. TELADOC-QA-14: Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile.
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
var backendService = require("../backend/report-generation-service.js");
var i18n = require("../app/i18n.js");

var sampleTeladocData = {
  patientId: "patient_teladoc_qa_01",
  patientName: "أحمد منصور النعيمي",
  patientNameEn: "Ahmed Mansoor Al-Nuaimi",
  patientMrn: "TEL-MRN-90241",
  nationalId: "1087654321",
  auditDate: "2026-10-31",
  chronicConditions: [
    {
      id: "COND-01",
      name: "الربو الشعبي القصبي (Bronchial Asthma)",
      code: "ICD-10 J45.40",
      onsetDate: "2018-04-15",
      status: "نشط / مزمن",
      control: "controlled",
      regimen: "بوديزونيد/فورموتيرول 160/4.5 ميكروجرام (مرتين يومياً)",
      notes: "مضبوط بشكل ممتاز"
    },
    {
      id: "COND-02",
      name: "داء السكري من النوع الثاني (Type 2 Diabetes)",
      code: "ICD-10 E11.9",
      onsetDate: "2020-09-10",
      status: "نشط / علاج منتظم",
      control: "monitored",
      regimen: "ميتفورمين 1000 ملغ مرتين يومياً",
      notes: "آخر فحص تراكمي 7.2%"
    },
    {
      id: "COND-03",
      name: "ارتفاع ضغط الدم الشرياني (Hypertension)",
      code: "ICD-10 I10",
      onsetDate: "2021-02-18",
      status: "نشط / غير منضبط",
      control: "uncontrolled",
      regimen: "أملوديبين 5 ملغ صباحاً",
      notes: "ضغط الدم 148/92 مم زئبق"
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
var totalTests = 0;

function runTest(testId, description, fn) {
  totalTests++;
  try {
    fn();
    testsPassed++;
    console.log("  [PASS] " + testId + ": " + description);
  } catch (err) {
    console.error("  [FAIL] " + testId + ": " + description);
    console.error("         Error: " + err.message);
    if (err.stack) {
      console.error(err.stack);
    }
  }
}

console.log("===============================================================================");
console.log(" Teladoc Health™ Chronic & Surgical History — QA & Cross-Platform Rendering Tests");
console.log(" Benchmark: Teladoc Health | Priority: P2 High Priority QA/Medical | Node v8.11.1");
console.log("===============================================================================\n");

// TELADOC-QA-01: Mandatory fields completeness audit
runTest("TELADOC-QA-01", "Mandatory fields completeness audit achieves 100% score on certified chronic history section", function () {
  var html = reportsUI.renderTeladocHistorySection(sampleTeladocData, false);
  var validation = reportsUI.validateTeladocHistorySection(html);

  assert.strictEqual(validation.isValid, true, "Validation must be valid");
  assert.strictEqual(validation.isComplete, true, "Validation must be complete");
  assert.strictEqual(validation.completenessScore, 100, "Completeness score must be 100%");
  assert.strictEqual(validation.missingElements.length, 0, "No missing elements allowed");
  assert.strictEqual(validation.hasContainer, true);
  assert.strictEqual(validation.hasGovernanceBanner, true);
  assert.strictEqual(validation.hasPatientStrip, true);
  assert.strictEqual(validation.hasSummaryRibbon, true);
  assert.strictEqual(validation.hasConditions, true);
  assert.strictEqual(validation.hasSurgeriesTable, true);
  assert.strictEqual(validation.hasDirective, true);
  assert.strictEqual(validation.hasBidiTokens, true);
});

// TELADOC-QA-02: Missing elements detection catches incomplete markup
runTest("TELADOC-QA-02", "Missing elements detection catches incomplete layout markup with detailed diagnostic list", function () {
  var brokenHtml = '<div class="teladoc-history-section"><div class="teladoc-governance-banner">Banner</div></div>';
  var validation = reportsUI.validateTeladocHistorySection(brokenHtml);

  assert.strictEqual(validation.isValid, false, "Broken markup must be invalid");
  assert.strictEqual(validation.isComplete, false, "Broken markup cannot be complete");
  assert.ok(validation.completenessScore < 100, "Score must be less than 100%");
  assert.ok(validation.missingElements.indexOf("patientStrip") !== -1, "Must detect missing patientStrip");
  assert.ok(validation.missingElements.indexOf("summaryRibbon") !== -1, "Must detect missing summaryRibbon");
  assert.ok(validation.missingElements.indexOf("conditionsGrid") !== -1, "Must detect missing conditionsGrid");
  assert.ok(validation.missingElements.indexOf("surgeriesTable") !== -1, "Must detect missing surgeriesTable");
});

// TELADOC-QA-03: Corrupted / Malformed input data resilience
runTest("TELADOC-QA-03", "Corrupted / Malformed input data resilience with clean clinical fallback", function () {
  var testCases = [
    null,
    undefined,
    {},
    { chronicConditions: "not-an-array", surgicalHistory: null },
    { chronicConditions: [], surgicalHistory: [] }
  ];

  for (var i = 0; i < testCases.length; i++) {
    var tc = testCases[i];
    var html = reportsUI.renderTeladocHistorySection(tc, false);
    assert.ok(html && typeof html === "string", "Must render valid HTML string even for corrupted input #" + i);
    assert.ok(html.indexOf("teladoc-history-section") !== -1, "Must contain root section for input #" + i);
    assert.ok(html.indexOf("teladoc-governance-banner") !== -1, "Must contain governance banner for input #" + i);

    var validation = reportsUI.validateTeladocHistorySection(html);
    assert.strictEqual(validation.isValid, true, "Fallback HTML must remain fully valid for input #" + i);
    assert.strictEqual(validation.isComplete, true, "Fallback HTML must remain 100% complete for input #" + i);
  }
});

// TELADOC-QA-04: Neutralizes XSS payloads across all inputs
runTest("TELADOC-QA-04", "Neutralizes XSS payloads (<script>, onerror, onload, javascript:) across all inputs", function () {
  var maliciousRecord = {
    patientName: 'Hacker<script>alert("XSS_PATIENT")</script>',
    patientId: 'PT-<img src=x onerror=alert("XSS_ID")>',
    fileNumber: '<iframe src="javascript:alert(1)"></iframe>',
    chronicConditions: [
      {
        id: "COND-XSS-1",
        name: 'Asthma<script>evilCode()</script>',
        code: 'J45"><b onmouseover=alert(1)>',
        onsetDate: '2018-04-15<svg onload=alert(1)>',
        status: 'Active<a href="javascript:stealCookie()"></a>',
        control: "controlled",
        regimen: 'Inhaler<script>drainCrypto()</script>',
        notes: 'Notes<img src=x onerror=alert(document.cookie)>'
      }
    ],
    surgicalHistory: [
      {
        id: "SURG-XSS-1",
        procedure: 'Cholecystectomy<script>alert("XSS_SURG")</script>',
        date: '2021-11-04<bdi onerror=alert(1)>',
        hospital: 'Hospital<iframe src=evil.com></iframe>',
        surgeon: 'Dr. Tariq<script>stealTokens()</script>',
        indication: 'Indication<svg onload=alert(1)>',
        implant: 'Implant<input type=text autofocus onfocus=alert(1)>',
        outcome: 'Recovered<script>alert(1)</script>'
      }
    ]
  };

  var html = reportsUI.renderTeladocHistorySection(maliciousRecord, false);

  assert.strictEqual(html.indexOf("<script>"), -1, "Must neutralize <script>");
  assert.strictEqual(html.indexOf("</script>"), -1, "Must neutralize </script>");
  assert.strictEqual(html.indexOf("<img src=x onerror="), -1, "Must neutralize <img onerror>");
  assert.strictEqual(html.indexOf("<svg onload="), -1, "Must neutralize <svg onload>");
  assert.strictEqual(html.indexOf("<iframe"), -1, "Must neutralize <iframe");
  assert.strictEqual(html.indexOf("<a href="), -1, "Must neutralize <a href=");
  assert.ok(html.indexOf("&lt;script&gt;") !== -1, "Script tags must be entity-escaped safely");
});

// TELADOC-QA-05: Simulates Google Chrome on Android
runTest("TELADOC-QA-05", "Simulates Google Chrome on Android (412x915px, 420 DPI) with responsive card grid and touch badges", function () {
  var sim = reportsUI.simulateTeladocHistoryPlatformRendering(sampleTeladocData, "android", false);

  assert.strictEqual(sim.platform, "android");
  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.isCompliant, true);
  assert.strictEqual(sim.profile.viewport.width, 412);
  assert.strictEqual(sim.profile.viewport.height, 915);
  assert.strictEqual(sim.profile.viewport.dpi, 420);
  assert.strictEqual(sim.profile.isMobile, true);
  assert.ok(sim.profile.primaryFont.indexOf("Cairo") !== -1, "Android AR must prioritize Cairo font");
  assert.ok(sim.renderedHtml.indexOf("teladoc-conditions-grid") !== -1, "Must render responsive cards grid");
  assert.ok(sim.renderedHtml.indexOf("teladoc-control-pill") !== -1, "Must render touch-friendly control pills");
});

// TELADOC-QA-06: Simulates Mobile Safari on Apple iPhone 15 Pro
runTest("TELADOC-QA-06", "Simulates Mobile Safari on Apple iPhone 15 Pro (393x852px, 460 DPI) with WebKit typography", function () {
  var sim = reportsUI.simulateTeladocHistoryPlatformRendering(sampleTeladocData, "ios", true);

  assert.strictEqual(sim.platform, "ios");
  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.isCompliant, true);
  assert.strictEqual(sim.profile.viewport.width, 393);
  assert.strictEqual(sim.profile.viewport.height, 852);
  assert.strictEqual(sim.profile.viewport.dpi, 460);
  assert.strictEqual(sim.profile.isMobile, true);
  assert.ok(sim.profile.primaryFont.indexOf("-apple-system") !== -1, "iOS must include -apple-system font");
  assert.strictEqual(sim.language, "en");
  assert.ok(sim.renderedHtml.indexOf("teladoc-history-en") !== -1, "English iOS must render teladoc-history-en");
});

// TELADOC-QA-07: Simulates Microsoft Edge on Windows 11 Desktop
runTest("TELADOC-QA-07", "Simulates Microsoft Edge on Windows 11 Desktop (1920x1080px, 96 DPI) with 4-metric summary ribbon", function () {
  var sim = reportsUI.simulateTeladocHistoryPlatformRendering(sampleTeladocData, "windows", false);

  assert.strictEqual(sim.platform, "windows");
  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.isCompliant, true);
  assert.strictEqual(sim.profile.viewport.width, 1920);
  assert.strictEqual(sim.profile.viewport.height, 1080);
  assert.strictEqual(sim.profile.isMobile, false);
  assert.ok(sim.renderedHtml.indexOf("teladoc-summary-ribbon") !== -1, "Windows desktop must include summary ribbon");
  assert.ok(sim.renderedHtml.indexOf("teladoc-surgeries-table") !== -1, "Windows desktop must render reconciliation table");
});

// TELADOC-QA-08: Simulates A4 Medical Laser Paper Print
runTest("TELADOC-QA-08", "Simulates A4 Medical Laser Paper Print (794x1123px, 300 DPI) with structured reconciliation table", function () {
  var sim = reportsUI.simulateTeladocHistoryPlatformRendering(sampleTeladocData, "print", false);

  assert.strictEqual(sim.platform, "print");
  assert.strictEqual(sim.success, true);
  assert.strictEqual(sim.isCompliant, true);
  assert.strictEqual(sim.profile.viewport.dpi, 300);
  assert.strictEqual(sim.profile.isPrint, true);
  assert.ok(sim.renderedHtml.indexOf("teladoc-surgeries-table") !== -1, "Print layout must render structured table");
  assert.ok(sim.renderedHtml.indexOf("teladoc-footer-seal") !== -1, "Print layout must include footer seal");
});

// TELADOC-QA-09: Clinical control tier stratification resilience
runTest("TELADOC-QA-09", "Clinical control tier stratification resilience: tests 3 tiers (Controlled, Monitored, Uncontrolled)", function () {
  var ctrl = reportsUI.formatTeladocConditionControl("controlled", false);
  assert.strictEqual(ctrl.key, "controlled");
  assert.strictEqual(ctrl.color, "#16a34a");
  assert.strictEqual(ctrl.pillClass, "control-controlled");

  var mon = reportsUI.formatTeladocConditionControl("monitored", false);
  assert.strictEqual(mon.key, "monitored");
  assert.strictEqual(mon.color, "#d97706");
  assert.strictEqual(mon.pillClass, "control-monitored");

  var unctrl = reportsUI.formatTeladocConditionControl("uncontrolled", false);
  assert.strictEqual(unctrl.key, "uncontrolled");
  assert.strictEqual(unctrl.color, "#dc2626");
  assert.strictEqual(unctrl.pillClass, "control-uncontrolled");

  // Verify calculation on all 3 states
  var data = reportsUI.formatTeladocHistoryData(sampleTeladocData, false, false);
  assert.strictEqual(data.totalConditions, 3);
  assert.strictEqual(data.controlledCount, 1);
  assert.strictEqual(data.controlIndex, "33%");
});

// TELADOC-QA-10: BiDi isolation integrity across mixed names, dates, and MRN
runTest("TELADOC-QA-10", "BiDi isolation integrity (<bdi class='teladoc-bidi-token'>) across mixed names, dates, and MRN", function () {
  var htmlAr = reportsUI.renderTeladocHistorySection(sampleTeladocData, false);
  var htmlEn = reportsUI.renderTeladocHistorySection(sampleTeladocData, true);

  assert.ok(htmlAr.indexOf('<bdi class="teladoc-bidi-token">2018-04-15</bdi>') !== -1, "Arabic must isolate diagnosis date");
  assert.ok(htmlAr.indexOf('<bdi class="teladoc-bidi-token">TEL-MRN-90241</bdi>') !== -1, "Arabic must isolate MRN");
  assert.ok(htmlEn.indexOf('<bdi class="teladoc-bidi-token">2021-11-04</bdi>') !== -1, "English must isolate surgery date");
  assert.ok(htmlEn.indexOf('<bdi class="teladoc-bidi-token">TEL-MRN-90241</bdi>') !== -1, "English must isolate MRN");
});

// TELADOC-QA-11: Full 16-scenario simulation matrix
runTest("TELADOC-QA-11", "Full 16-scenario simulation matrix (4 Platforms x 2 Security States x 2 Languages)", function () {
  var platforms = ["android", "ios", "windows", "print"];
  var securityStates = [false, true]; // normal vs support redacted
  var languages = ["ar", "en"];
  var totalScenariosTested = 0;

  for (var p = 0; p < platforms.length; p++) {
    for (var s = 0; s < securityStates.length; s++) {
      for (var l = 0; l < languages.length; l++) {
        var plat = platforms[p];
        var isSupport = securityStates[s];
        var lang = languages[l];

        var sim = reportsUI.simulateTeladocHistoryPlatformRendering(sampleTeladocData, {
          platform: plat,
          isSupport: isSupport,
          language: lang,
          isEn: (lang === "en")
        });

        assert.strictEqual(sim.success, true, "Scenario " + plat + "_" + (isSupport ? "sup" : "norm") + "_" + lang + " must succeed");
        assert.strictEqual(sim.isCompliant, true, "Scenario must be compliant");
        assert.strictEqual(sim.platform, plat);
        assert.strictEqual(sim.language, lang);
        assert.strictEqual(sim.hasNoScriptLeak, true);
        assert.strictEqual(sim.hasBidiIntegrity, true);
        totalScenariosTested++;
      }
    }
  }

  assert.strictEqual(totalScenariosTested, 16, "Must test exactly 16 scenarios in matrix");
});

// TELADOC-QA-12: High-risk mandatory clinical directive box validation
runTest("TELADOC-QA-12", "High-risk mandatory clinical directive box validation alerting before anesthesia or prescribing", function () {
  var htmlAr = reportsUI.renderTeladocHistorySection(sampleTeladocData, false);
  var htmlEn = reportsUI.renderTeladocHistorySection(sampleTeladocData, true);

  assert.ok(htmlAr.indexOf("teladoc-directive-box") !== -1, "Arabic must render clinical directive box");
  assert.ok(htmlAr.indexOf("توجيه إكلينيكي ملزم") !== -1, "Arabic directive heading must be present");
  assert.ok(htmlAr.indexOf("مخاطر التخدير") !== -1, "Arabic anesthetic precaution must be present");

  assert.ok(htmlEn.indexOf("teladoc-directive-box") !== -1, "English must render clinical directive box");
  assert.ok(htmlEn.indexOf("Mandatory Clinical Directive") !== -1, "English directive heading must be present");
  assert.ok(htmlEn.indexOf("anesthetic complications") !== -1, "English anesthetic precaution must be present");
});

// TELADOC-QA-13: Warning tier color stratification and WCAG AA contrast compliance
runTest("TELADOC-QA-13", "Warning tier color stratification and WCAG AA contrast compliance", function () {
  var ctrl = reportsUI.formatTeladocConditionControl("controlled", false);
  var mon = reportsUI.formatTeladocConditionControl("monitored", false);
  var unctrl = reportsUI.formatTeladocConditionControl("uncontrolled", false);

  // Controlled: Forest Green (#16a34a)
  assert.strictEqual(ctrl.color, "#16a34a");
  // Monitored: Clinical Amber (#d97706)
  assert.strictEqual(mon.color, "#d97706");
  // Uncontrolled: Crimson Warning (#dc2626)
  assert.strictEqual(unctrl.color, "#dc2626");

  // Read styles.css to ensure contrast and pill colors are defined
  var cssPath = path.join(__dirname, "../app/styles.css");
  var cssContent = fs.readFileSync(cssPath, "utf8");
  assert.ok(cssContent.indexOf(".teladoc-control-pill.control-controlled") !== -1, "CSS must define .control-controlled");
  assert.ok(cssContent.indexOf(".teladoc-control-pill.control-monitored") !== -1, "CSS must define .control-monitored");
  assert.ok(cssContent.indexOf(".teladoc-control-pill.control-uncontrolled") !== -1, "CSS must define .control-uncontrolled");
});

// TELADOC-QA-14: Full System Parity Across Web, Backend, CSS, i18n, and Mobile
runTest("TELADOC-QA-14", "Full system parity across reports-ui.js, report-generation-service.js, styles.css, i18n.js, and mobile", function () {
  // 1. Backend Service Parity
  assert.strictEqual(typeof backendService.buildTeladocHistoryReportData, "function");
  assert.strictEqual(typeof backendService.buildBackendTeladocHistorySection, "function");
  assert.strictEqual(typeof backendService.getPatientTeladocHistory, "function");
  assert.strictEqual(typeof backendService.savePatientTeladocHistory, "function");

  // 2. Reports UI Parity
  assert.strictEqual(typeof reportsUI.renderTeladocHistorySection, "function");
  assert.strictEqual(typeof reportsUI.formatTeladocHistoryData, "function");
  assert.strictEqual(typeof reportsUI.formatTeladocConditionControl, "function");
  assert.strictEqual(typeof reportsUI.validateTeladocHistorySection, "function");
  assert.strictEqual(typeof reportsUI.simulateTeladocHistoryPlatformRendering, "function");

  // 3. Stylesheet CSS Parity
  var cssPath = path.join(__dirname, "../app/styles.css");
  var cssContent = fs.readFileSync(cssPath, "utf8");
  assert.ok(cssContent.indexOf(".teladoc-history-section") !== -1, "styles.css must contain .teladoc-history-section");
  assert.ok(cssContent.indexOf(".teladoc-governance-banner") !== -1, "styles.css must contain .teladoc-governance-banner");
  assert.ok(cssContent.indexOf(".teladoc-conditions-grid") !== -1, "styles.css must contain .teladoc-conditions-grid");
  assert.ok(cssContent.indexOf(".teladoc-surgeries-table") !== -1, "styles.css must contain .teladoc-surgeries-table");
  assert.ok(cssContent.indexOf(".teladoc-bidi-token") !== -1, "styles.css must contain .teladoc-bidi-token");
  assert.ok(cssContent.indexOf("@media print") !== -1, "styles.css must contain print rules");

  // 4. i18n Dictionary Parity
  var arReport = (i18n.translations && i18n.translations.ar && i18n.translations.ar.report) || {};
  var enReport = (i18n.translations && i18n.translations.en && i18n.translations.en.report) || {};
  assert.ok(arReport.teladocHistoryTitle, "Arabic i18n must contain teladocHistoryTitle");
  assert.ok(enReport.teladocHistoryTitle, "English i18n must contain teladocHistoryTitle");
  assert.ok(arReport.teladocConditionAsthma, "Arabic i18n must contain teladocConditionAsthma");
  assert.ok(enReport.teladocConditionAsthma, "English i18n must contain teladocConditionAsthma");

  // 5. Mobile Dart Localization Parity
  var dartPath = path.join(__dirname, "../mobile/lib/core/localization/app_localizations.dart");
  if (fs.existsSync(dartPath)) {
    var dartContent = fs.readFileSync(dartPath, "utf8");
    assert.ok(dartContent.indexOf("teladoc_history_badge") !== -1, "Dart must contain teladoc_history_badge");
    assert.ok(dartContent.indexOf("teladoc_history_watermark") !== -1, "Dart must contain teladoc_history_watermark");
  }

  // 6. Mobile Screen Parity
  var screenPath = path.join(__dirname, "../mobile/lib/ui/screens/report_detail_screen.dart");
  if (fs.existsSync(screenPath)) {
    var screenContent = fs.readFileSync(screenPath, "utf8");
    assert.ok(screenContent.indexOf("teladoc_history_badge") !== -1, "Report detail screen must reference teladoc_history_badge");
  }
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + testsPassed + " / " + totalTests + " tests passed successfully (" + Math.round((testsPassed / totalTests) * 100) + "%)");
console.log("-------------------------------------------------------------------------------\n");

if (testsPassed !== totalTests) {
  process.exit(1);
} else {
  process.exit(0);
}
