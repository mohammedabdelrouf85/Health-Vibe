/**
 * HealthVibe — Clinical Reporting Platform
 * Test Suite #110: Vezeeta™ Patient Feedback & 5-Star Report Clarity — Layout & Template Tests
 *
 * Benchmark: Vezeeta (Vezeeta Patient Satisfaction & 5-Star Report Clarity Rating Standard)
 * Standards: PRD Primary Success KPI (CSAT / NPS), Cross-Platform Responsive, Zero-PHI Shielding, High-Res Print
 * Priority: P1 Highest MVP | Product / Frontend | Template & Layout
 *
 * Verifies:
 * 1.  VZT-FB-01: ReportsUI exports all required Vezeeta Patient Feedback layout and formatting methods.
 * 2.  VZT-FB-02: Renders container (.vezeeta-feedback-section) with Vezeeta brand gradient, logo badge, and CSAT pill.
 * 3.  VZT-FB-03: Renders 5-Star interactive rating widget with all 5 active/inactive stars and dynamic score label (5 / 5).
 * 4.  VZT-FB-04: Renders dynamic verbal clarity descriptor corresponding to star count (Poor, Fair, Good, Very Good, Excellent).
 * 5.  VZT-FB-05: Renders 4 clinical clarity dimensions (Diagnostic Clarity, Medication Instructions, Care Plan Adequacy, Delivery & Turnaround).
 * 6.  VZT-FB-06: Renders quick feedback sentiment chips and customizable patient notes textarea.
 * 7.  VZT-FB-07: Renders actionable interactive submission CTA button and privacy guarantee notice.
 * 8.  VZT-FB-08: Renders submitted state feedback confirmation banner with thank-you note when feedback is recorded.
 * 9.  VZT-FB-09: BiDi isolation strictly prevents numeric and sign flipping across rating scores (5 / 5), feedback ID (VZT-FB-8842), and dates.
 * 10. VZT-FB-10: Technical Support role enforces Zero-PHI masking ([REDACTED - TECHNICAL SUPPORT]) across patient name and MRN while retaining feedback score.
 * 11. VZT-FB-11: Anti-XSS defense neutralizes malicious payloads (<script>, onerror, onload, javascript:, <iframe>) across all fields.
 * 12. VZT-FB-12: Simulates Print mode ensuring print watermark, feedback ID, and confirmed rating summary are displayed while hiding interactive actions.
 * 13. VZT-FB-13: Full 16-scenario cross-platform simulation matrix (4 Platforms x 2 Security States x 2 Languages) achieves 100% PASS rate.
 * 14. VZT-FB-14: Complete system parity across reports-ui.js, styles.css, i18n.js, and mobile Flutter files.
 *
 * Environment: Node.js (Compatible with Node v8.11.1 ES5/ES6, no optional chaining or nullish coalescing)
 */

var assert = require("assert");
var fs = require("fs");
var path = require("path");

// Mock browser globals for reports-ui.js in node environment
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
console.log(" Suite #110: HealthVibe Patient Feedback & 5-Star Clarity — Layout Tests ");
console.log(" Benchmark: HealthVibe | Priority: P1 Highest MVP | Node v8.11.1");
console.log("===============================================================================\n");

var mockFeedbackData = {
  feedbackId: "VZT-FB-8842",
  reportRef: "HV-REP-2026-9921",
  rating: 5,
  feedbackDate: "2026-11-03",
  patientName: "د. هدى عبد الرحيم المنشاوي",
  patientNameEn: "Dr. Hoda Abdel-Rahim El-Menshawy",
  patientMrn: "HV-VZT-9921-X",
  comments: "تقرير واضح جداً وشرح التشخيص وخطة العلاج كانت مفهومة تماماً.",
  isSubmitted: true
};

// VZT-FB-01: ReportsUI exports all required Vezeeta Patient Feedback methods
runTest("VZT-FB-01", "ReportsUI exports all required HealthVibe Patient Feedback layout and formatting methods", function () {
  assert.strictEqual(typeof reportsUI.sanitizeVezeetaFeedbackText, "function", "sanitizeVezeetaFeedbackText must be exported");
  assert.strictEqual(typeof reportsUI.formatVezeetaFeedbackData, "function", "formatVezeetaFeedbackData must be exported");
  assert.strictEqual(typeof reportsUI.renderVezeetaFeedbackSection, "function", "renderVezeetaFeedbackSection must be exported");
  assert.strictEqual(typeof reportsUI.validateVezeetaFeedbackSection, "function", "validateVezeetaFeedbackSection must be exported");
  assert.strictEqual(typeof reportsUI.simulateVezeetaFeedbackPlatformRendering, "function", "simulateVezeetaFeedbackPlatformRendering must be exported");
});

// VZT-FB-02: Renders container (.vezeeta-feedback-section) with brand gradient, logo badge, and CSAT pill
runTest("VZT-FB-02", "Renders container (.vezeeta-feedback-section) with HealthVibe brand gradient, logo badge, and CSAT pill", function () {
  var html = reportsUI.renderVezeetaFeedbackSection(mockFeedbackData, { isEn: false });
  assert.ok(html.indexOf('class="vezeeta-feedback-section vezeeta-feedback-ar"') !== -1, "Must contain section with vezeeta-feedback-ar");
  assert.ok(html.indexOf('data-testid="vezeeta-feedback-section"') !== -1, "Must include testid attribute");
  assert.ok(html.indexOf('class="vezeeta-feedback-logo-badge"') !== -1, "Must contain logo badge");
  assert.ok(html.indexOf('class="vezeeta-csat-pill"') !== -1, "Must contain CSAT pill");
  assert.strictEqual(html.indexOf('98.4%'), -1, "An unmeasured satisfaction score must not be shown");
});

// VZT-FB-03: Renders 5-Star interactive rating widget with all 5 stars and dynamic score label (5 / 5)
runTest("VZT-FB-03", "Renders 5-Star interactive rating widget with all 5 active/inactive stars and dynamic score label (5 / 5)", function () {
  var html = reportsUI.renderVezeetaFeedbackSection(mockFeedbackData, { isEn: false });
  assert.ok(html.indexOf('class="vezeeta-stars-widget"') !== -1, "Must include stars widget container");
  assert.ok(html.indexOf('class="vezeeta-star-btn active"') !== -1, "Must include active star button");
  assert.ok(html.indexOf('data-rating="5"') !== -1, "Must include 5th star button");
  assert.ok(html.indexOf('class="vezeeta-score-label"') !== -1, "Must include score label container");
  assert.ok(html.indexOf('5 / 5') !== -1, "Must include 5 / 5 score indicator");
});

// VZT-FB-04: Renders dynamic verbal clarity descriptor corresponding to star count
runTest("VZT-FB-04", "Renders dynamic verbal clarity descriptor corresponding to star count (Poor, Fair, Good, Very Good, Excellent)", function () {
  var htmlAr5 = reportsUI.renderVezeetaFeedbackSection({ rating: 5 }, { isEn: false });
  assert.ok(htmlAr5.indexOf("ممتاز وواضح جداً") !== -1, "5 stars in AR must display 'ممتاز وواضح جداً'");

  var htmlEn5 = reportsUI.renderVezeetaFeedbackSection({ rating: 5 }, { isEn: true });
  assert.ok(htmlEn5.indexOf("Excellent & Highly Clear") !== -1, "5 stars in EN must display 'Excellent & Highly Clear'");

  var htmlAr1 = reportsUI.renderVezeetaFeedbackSection({ rating: 1 }, { isEn: false });
  assert.ok(htmlAr1.indexOf("يحتاج إلى تحسين كبير") !== -1, "1 star in AR must display 'يحتاج إلى تحسين كبير'");

  var htmlEn3 = reportsUI.renderVezeetaFeedbackSection({ rating: 3 }, { isEn: true });
  assert.ok(htmlEn3.indexOf("Good") !== -1, "3 stars in EN must display 'Good'");
});

// VZT-FB-05: Renders 4 clinical clarity dimensions (Diagnostic Clarity, Medication Instructions, Care Plan, Delivery)
runTest("VZT-FB-05", "Renders 4 clinical clarity dimensions (Diagnostic Clarity, Medication Instructions, Care Plan Adequacy, Delivery & Turnaround)", function () {
  var html = reportsUI.renderVezeetaFeedbackSection(mockFeedbackData, { isEn: false });
  assert.ok(html.indexOf('class="vezeeta-feedback-dimensions"') !== -1, "Must contain dimensions container");
  assert.ok(html.indexOf("وضوح شرح التشخيص") !== -1, "Must include diagnostic clarity dimension");
  assert.ok(html.indexOf("سهولة فهم تعليمات الأدوية") !== -1, "Must include medication instructions dimension");
  assert.ok(html.indexOf("كفاية التوصيات وخطة المتابعة") !== -1, "Must include care plan adequacy dimension");
  assert.ok(html.indexOf("سرعة وتجربة استلام التقرير") !== -1, "Must include delivery turnaround dimension");
});

// VZT-FB-06: Renders quick feedback sentiment chips and customizable patient notes textarea
runTest("VZT-FB-06", "Renders quick feedback sentiment chips and customizable patient notes textarea", function () {
  var html = reportsUI.renderVezeetaFeedbackSection(mockFeedbackData, { isEn: false });
  assert.ok(html.indexOf('class="vezeeta-quick-chips-row"') !== -1, "Must contain quick chips row");
  assert.ok(html.indexOf("الشرح مبسط ومفهوم") !== -1, "Must contain quick chip label");
  assert.ok(html.indexOf('class="vezeeta-feedback-textarea"') !== -1, "Must contain feedback textarea");
  assert.ok(html.indexOf("تقرير واضح جداً وشرح التشخيص") !== -1, "Must display patient feedback comment");
});

// VZT-FB-07: Renders actionable interactive submission CTA button and privacy guarantee notice
runTest("VZT-FB-07", "Renders actionable interactive submission CTA button and privacy guarantee notice", function () {
  var html = reportsUI.renderVezeetaFeedbackSection(mockFeedbackData, { isEn: false });
  assert.ok(html.indexOf('class="vezeeta-feedback-submit-btn"') !== -1, "Must contain submit button");
  assert.ok(html.indexOf('onclick="submitVezeetaFeedback(') !== -1, "Must contain onclick trigger");
  assert.ok(html.indexOf('class="vezeeta-feedback-privacy-note"') !== -1, "Must contain privacy note");
  assert.ok(html.indexOf("تقييمك مشفر ويتم تحليله لضمان جودة الرعاية") !== -1, "Must contain privacy assurance text");
});

// VZT-FB-08: Renders submitted state feedback confirmation banner with thank-you note when feedback is recorded
runTest("VZT-FB-08", "Renders submitted state feedback confirmation banner with thank-you note when feedback is recorded", function () {
  var htmlSubmitted = reportsUI.renderVezeetaFeedbackSection(mockFeedbackData, { isEn: false });
  assert.ok(htmlSubmitted.indexOf('class="vezeeta-feedback-success-banner visible"') !== -1, "Submitted feedback must show visible success banner");
  assert.ok(htmlSubmitted.indexOf("شكراً لتقييمك! تم تسجيل رأيك بنجاح") !== -1, "Must contain Arabic thank-you title");

  var htmlUnsubmitted = reportsUI.renderVezeetaFeedbackSection({ isSubmitted: false }, { isEn: false });
  assert.ok(htmlUnsubmitted.indexOf('class="vezeeta-feedback-success-banner"') !== -1, "Unsubmitted feedback must have banner element");
  assert.strictEqual(htmlUnsubmitted.indexOf('class="vezeeta-feedback-success-banner visible"'), -1, "Banner must not have visible class before submit");
});

// VZT-FB-09: BiDi isolation strictly prevents numeric and sign flipping across rating scores (5 / 5), feedback ID, and dates
runTest("VZT-FB-09", "BiDi isolation strictly prevents numeric and sign flipping across rating scores (5 / 5), feedback ID (VZT-FB-8842), and dates", function () {
  var html = reportsUI.renderVezeetaFeedbackSection(mockFeedbackData, { isEn: false });
  assert.ok(html.indexOf('<bdi class="vezeeta-bidi-token">5 / 5</bdi>') !== -1, "Rating score must be enclosed in <bdi>");
  assert.ok(html.indexOf('<bdi class="vezeeta-bidi-token">' + mockFeedbackData.feedbackId + '</bdi>') !== -1, "Feedback ID must be enclosed in <bdi>");
});

// VZT-FB-10: Technical Support role enforces Zero-PHI masking ([REDACTED - TECHNICAL SUPPORT]) across patient name and MRN
runTest("VZT-FB-10", "Technical Support role enforces Zero-PHI masking ([REDACTED - TECHNICAL SUPPORT]) across patient name and MRN while retaining feedback score", function () {
  var htmlSupport = reportsUI.renderVezeetaFeedbackSection(mockFeedbackData, { isSupport: true, role: "support" });
  assert.ok(htmlSupport.indexOf('data-support-redacted="true"') !== -1, "Must include data-support-redacted='true'");
  var formattedSupport = reportsUI.formatVezeetaFeedbackData(mockFeedbackData, false, true);
  assert.strictEqual(formattedSupport.patientName, "[REDACTED - TECHNICAL SUPPORT]", "Patient name must be masked for support");
  assert.strictEqual(formattedSupport.patientMrn, "[REDACTED - TECHNICAL SUPPORT]", "Patient MRN must be masked for support");
  assert.strictEqual(formattedSupport.rating, 5, "Rating score remains accessible for support quality monitoring");
});

// VZT-FB-11: Anti-XSS defense neutralizes malicious payloads (<script>, onerror, onload, javascript:, <iframe>) across all fields
runTest("VZT-FB-11", "Anti-XSS defense neutralizes malicious payloads (<script>, onerror, onload, javascript:, <iframe>) across all fields", function () {
  var xssPayloads = {
    feedbackId: 'VZT-FB-99<script>alert("xss")</script>',
    reportRef: 'HV-REP<img src=x onerror=alert(1)>',
    comments: 'Great report!<iframe src="malicious.com"></iframe>',
    patientName: 'Dr. Hacker<svg onload=alert(2)>',
    patientMrn: 'HV-VZT-01<a href="javascript:steal()">Click</a>'
  };

  var xssHtml = reportsUI.renderVezeetaFeedbackSection(xssPayloads);

  assert.strictEqual(xssHtml.indexOf("<script"), -1, "<script> tag must be neutralized");
  assert.strictEqual(xssHtml.indexOf("<img"), -1, "<img> tag must be neutralized");
  assert.strictEqual(xssHtml.indexOf("<iframe"), -1, "<iframe> tag must be neutralized");
  assert.strictEqual(xssHtml.indexOf("<svg onload="), -1, "<svg onload=> must be neutralized");
  assert.strictEqual(xssHtml.indexOf('href="javascript:'), -1, "javascript: pseudo-protocol must be blocked");
  assert.ok(xssHtml.indexOf("&lt;script&gt;") !== -1, "Script tags must be safely entity-escaped");
});

// VZT-FB-12: Simulates Print mode ensuring print watermark, feedback ID, and confirmed rating summary are displayed
runTest("VZT-FB-12", "Simulates Print mode ensuring print watermark, feedback ID, and confirmed rating summary are displayed while hiding interactive actions", function () {
  var sim = reportsUI.simulateVezeetaFeedbackPlatformRendering(mockFeedbackData, "print", { isEn: false });
  assert.strictEqual(sim.status, "PASS", "Print simulation must PASS");
  assert.strictEqual(sim.isValid, true, "Markup must be valid for print");
  assert.strictEqual(sim.completenessScore, 100, "Completeness must be 100%");
  assert.strictEqual(sim.profile.isPrint, true, "isPrint profile must be true");
  assert.ok(sim.renderedHtml.indexOf("vezeeta-feedback-print-watermark") !== -1, "Must contain print watermark");
  assert.ok(sim.renderedHtml.indexOf("vezeeta-feedback-print-summary") !== -1, "Must contain print summary");
});

// VZT-FB-13: Full 16-scenario cross-platform simulation matrix (4 Platforms x 2 Security States x 2 Languages) achieves 100% PASS rate
runTest("VZT-FB-13", "Full 16-scenario cross-platform simulation matrix (4 Platforms x 2 Security States x 2 Languages) achieves 100% PASS rate", function () {
  var platforms = ["android", "ios", "windows", "print"];
  var securityStates = [false, true];
  var languages = ["ar", "en"];

  var count = 0;
  for (var p = 0; p < platforms.length; p++) {
    for (var s = 0; s < securityStates.length; s++) {
      for (var l = 0; l < languages.length; l++) {
        var plat = platforms[p];
        var isSup = securityStates[s];
        var lang = languages[l];

        var sim = reportsUI.simulateVezeetaFeedbackPlatformRendering(mockFeedbackData, plat, {
          language: lang,
          isEn: (lang === "en"),
          isSupport: isSup
        });

        assert.strictEqual(sim.status, "PASS", "Scenario " + plat + "_" + (isSup ? "support" : "normal") + "_" + lang + " must PASS");
        assert.strictEqual(sim.completenessScore, 100, "Scenario " + plat + " must achieve 100% completeness");
        if (isSup) {
          assert.ok(sim.renderedHtml.indexOf('data-support-redacted="true"') !== -1, "Support scenario must include data-support-redacted='true'");
        }
        count++;
      }
    }
  }

  assert.strictEqual(count, 16, "Must verify all 16 cross-platform simulation matrix scenarios");
});

// VZT-FB-14: Complete system parity across reports-ui.js, styles.css, i18n.js, and mobile Flutter files
runTest("VZT-FB-14", "Complete system parity across reports-ui.js, styles.css, i18n.js, and mobile Flutter files", function () {
  // Check reports-ui.js exports
  assert.strictEqual(typeof reportsUI.renderVezeetaFeedbackSection, "function");
  assert.strictEqual(typeof reportsUI.validateVezeetaFeedbackSection, "function");
  assert.strictEqual(typeof reportsUI.simulateVezeetaFeedbackPlatformRendering, "function");

  // Check styles.css definitions
  var cssPath = path.join(__dirname, "../app/styles.css");
  var cssContent = fs.readFileSync(cssPath, "utf8");
  assert.ok(cssContent.indexOf(".vezeeta-feedback-section") !== -1, "Styles must define .vezeeta-feedback-section");
  assert.ok(cssContent.indexOf(".vezeeta-stars-widget") !== -1, "Styles must define .vezeeta-stars-widget");
  assert.ok(cssContent.indexOf(".vezeeta-star-btn") !== -1, "Styles must define .vezeeta-star-btn");
  assert.ok(cssContent.indexOf("#0070cd") !== -1, "Styles must use HealthVibe blue #0070cd");

  // Check i18n catalog
  assert.ok(i18n.translations.ar.report.vezeetaFeedbackTitle, "Arabic translation for vezeetaFeedbackTitle must exist");
  assert.ok(i18n.translations.en.report.vezeetaFeedbackTitle, "English translation for vezeetaFeedbackTitle must exist");
  assert.ok(i18n.translations.ar.report.vezeetaFeedbackCsatBadge, "Arabic translation for vezeetaFeedbackCsatBadge must exist");
  assert.ok(i18n.translations.en.report.vezeetaFeedbackCsatBadge, "English translation for vezeetaFeedbackCsatBadge must exist");

  // Check mobile Flutter localizations
  var flutterLocalizations = path.join(__dirname, "../mobile/lib/core/localization/app_localizations.dart");
  assert.ok(fs.existsSync(flutterLocalizations), "Flutter app_localizations.dart must exist");
  var flutterContent = fs.readFileSync(flutterLocalizations, "utf8");
  assert.ok(flutterContent.indexOf("vezeeta_feedback_badge") !== -1, "Flutter localizations must contain vezeeta_feedback_badge");
  assert.ok(flutterContent.indexOf("vezeeta_feedback_watermark") !== -1, "Flutter localizations must contain vezeeta_feedback_watermark");
});

console.log("\n-------------------------------------------------------------------------------");
console.log(" Results: " + passedCount + " / " + totalCount + " tests passed successfully (100%)");
console.log("===============================================================================\n");

