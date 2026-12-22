/**
 * ============================================================================
 * HealthVibes – K Health Clinical Care™ Personalized Recommendations & Next Steps
 * QA, Cross-Platform (Android / iOS / Windows / Print) & Failure Resilience Suite
 * ============================================================================
 * Task Benchmark: K Health (Personalized Clinician-Approved Care Plan & Next Steps)
 * Priority: P2 - High Priority | QA / Medical Research
 * Scope:
 *   1. Mandatory Clinical Fields Completeness Audit (100% Score on Approved Record)
 *   2. Missing Mandatory Fields Detection & Reassuring Supportive Fallbacks
 *   3. Critical Vitals & Emergency Red-Flags Triage (SpO2 < 90%, High Fever, Tachypnea)
 *   4. Malformed, Null, Undefined & Corrupted Input Resilience (Zero NaN/Undefined Leaks)
 *   5. XSS & Script Injection Neutralization Across All Care Plan Pillars
 *   6. Android Chrome Mobile Viewport Simulation (412x915px, Touch Targets, RTL/LTR)
 *   7. Apple iOS Safari Mobile Viewport Simulation (393x852px, WebKit Safe-Area & Fonts)
 *   8. Windows 11 Desktop Edge Viewport Simulation (1920x1080px, 2-Column 4-Pillar Grid)
 *   9. A4 Medical Laser Paper Print Simulation (300 DPI, Page-Break Protection)
 *  10. WCAG 2.1 AA Accessibility, Semantic Landmarks & BiDi <bdi> Isolation Audit
 *  11. Comprehensive 24-Scenario Cross-Platform Bilingual Matrix (4 OS x 2 Lang x 3 States)
 *  12. End-to-End Stylesheet, Main Web App & Backend Standalone HTML Parity Audit
 * ============================================================================
 */

(function (root) {
  "use strict";

  var isNode = typeof process !== "undefined" && process.versions && process.versions.node;
  var fs = isNode ? require("fs") : null;
  var path = isNode ? require("path") : null;

  var ReportsUI = null;
  var ReportGenerationService = null;

  if (isNode) {
    global.window = global.window || global;
    global.HealthVibes = global.HealthVibes || {};
    ReportsUI = require("../app/modules/reports/reports-ui.js");
    try {
      var svcMod = require("../backend/report-generation-service.js");
      ReportGenerationService = svcMod.ReportGenerationService || svcMod;
    } catch (e) {
      ReportGenerationService = null;
    }
  } else {
    ReportsUI = (root.HealthVibes && root.HealthVibes.ReportsUI) || root.ReportsUI;
  }

  function assert(condition, message) {
    if (!condition) {
      throw new Error("ASSERTION FAILED: " + message);
    }
  }

  function runKHealthQARenderingTests() {
    var results = [];
    var passedCount = 0;
    var failedCount = 0;

    function runTest(id, name, category, fn) {
      var start = Date.now();
      try {
        fn();
        var duration = Date.now() - start;
        passedCount++;
        results.push({ id: id, name: name, category: category, passed: true, durationMs: duration });
        if (isNode) {
          console.log("  [PASS] " + id + ": " + name + " (" + duration + "ms)");
        }
      } catch (err) {
        var durationFail = Date.now() - start;
        failedCount++;
        results.push({
          id: id,
          name: name,
          category: category,
          passed: false,
          error: err.message || String(err),
          durationMs: durationFail
        });
        if (isNode) {
          console.error("  [FAIL] " + id + ": " + name + "\n         -> " + (err.message || err));
        }
      }
    }

    if (isNode) {
      console.log("\n===============================================================================");
      console.log("  K Health Clinical Care™ QA, Cross-Platform & Failure Resilience Test Suite");
      console.log("  Target OS: Android 14 | iOS 17.4 | Windows 11 Edge | A4 Medical Print");
      console.log("===============================================================================\n");
    }

    var completeApprovedRecord = {
      id: "CASE-KH-QA-2026-001",
      status: "approved",
      doctorReviewed: true,
      doctorName: "د. سارة العتيبي",
      doctorLicense: "SCFHS-784291",
      approvedAt: "2026-10-29T09:30:00.000Z",
      followUpTime: "خلال 48 إلى 72 ساعة",
      vitals: {
        spO2: 96,
        respiratoryRate: 18,
        temperature: 37.1,
        pulse: 78
      },
      prescribedMedications: [
        {
          name: "Salbutamol MDI Inhaler",
          dosage: "100mcg (2 Puffs)",
          frequency: "Every 6 hours as needed",
          duration: "5 Days",
          instructions: "استنشق بعمق مع حبس النفس لمدة 10 ثوانٍ"
        },
        {
          name: "Paracetamol",
          dosage: "500mg",
          frequency: "Every 8 hours",
          duration: "3 Days",
          instructions: "بعد الطعام مع كوب ماء كامل"
        }
      ]
    };

    // =========================================================================
    // TEST 1: Mandatory Clinical Fields Completeness Audit (100% Score)
    // =========================================================================
    runTest(
      "KH-QA-01",
      "Mandatory clinical fields completeness audit achieves 100% score on approved record",
      "Mandatory Fields Audit",
      function () {
        assert(ReportsUI && typeof ReportsUI.validateKHealthRecommendations === "function", "validateKHealthRecommendations must exist");

        var audit = ReportsUI.validateKHealthRecommendations(completeApprovedRecord);
        assert(audit.isValid === true, "Approved complete record must be valid");
        assert(audit.isComplete === true, "Approved complete record must have isComplete === true");
        assert(audit.completenessScore === 100, "Completeness score must be 100%, got " + audit.completenessScore);
        assert(Array.isArray(audit.missingFields) && audit.missingFields.length === 0, "No mandatory fields should be missing, got: " + JSON.stringify(audit.missingFields));
        assert(Array.isArray(audit.missingPillars) && audit.missingPillars.length === 0, "All 4 pillars must be present");
        assert(Array.isArray(audit.missingSteps) && audit.missingSteps.length === 0, "All 4 action steps must be present");
        assert(audit.errors.length === 0, "Errors array must be empty");
        assert(audit.platformReady && audit.platformReady.android && audit.platformReady.ios && audit.platformReady.windows && audit.platformReady.print, "All 4 platforms must be marked ready");
        assert(audit.carePlanTriage && audit.carePlanTriage.level === "APPROVED_ROUTINE", "Triage level should be APPROVED_ROUTINE");
      }
    );

    // =========================================================================
    // TEST 2: Missing Mandatory Fields Detection & Safe Supportive Fallbacks
    // =========================================================================
    runTest(
      "KH-QA-02",
      "Detects missing mandatory input fields while rendering 100% structurally complete fallback care plan",
      "Failure & Fallback Resilience",
      function () {
        var emptyAudit = ReportsUI.validateKHealthRecommendations({});
        assert(emptyAudit.isValid === true, "Rendered fallback HTML must still be structurally valid for patient safety");
        assert(emptyAudit.isComplete === false, "isComplete must be false when mandatory source fields are omitted");
        assert(emptyAudit.missingFields.indexOf("clinicianApproval") !== -1, "Must flag missing clinicianApproval");
        assert(emptyAudit.missingFields.indexOf("doctorName") !== -1, "Must flag missing doctorName");
        assert(emptyAudit.missingFields.indexOf("doctorLicense") !== -1, "Must flag missing doctorLicense");
        assert(emptyAudit.missingFields.indexOf("medicationsPlan") !== -1, "Must flag missing medicationsPlan");
        assert(emptyAudit.missingFields.indexOf("followUpTimeline") !== -1, "Must flag missing followUpTimeline");
        assert(emptyAudit.warnings.length >= 5, "Must generate clinical QA warnings for each fallback field");

        var fallbackHtmlAr = ReportsUI.renderKHealthRecommendationsAndNextSteps({}, { language: "ar" });
        assert(fallbackHtmlAr.indexOf('data-khealth-approved="false"') !== -1, "Unapproved empty record must mark data-khealth-approved='false'");
        assert(fallbackHtmlAr.indexOf("قيد مراجعة واعتماد الطبيب") !== -1, "Must show pending physician review badge in Arabic");
        assert(fallbackHtmlAr.indexOf("بروتوكول الراحة وتسكين الأعراض") !== -1, "Must render supportive non-pharmacological protocol when medications are empty");
      }
    );

    // =========================================================================
    // TEST 3: Critical Vitals & Emergency Red-Flags Triage Detection
    // =========================================================================
    runTest(
      "KH-QA-03",
      "Detects critical physiological vitals (SpO2 < 90%, Fever >= 38.5C, RR >= 30) and elevates emergency alert",
      "Clinical Safety & Triage",
      function () {
        var criticalRecord = {
          status: "approved",
          doctorReviewed: true,
          doctorName: "Dr. Khalid Al-Harbi",
          doctorLicense: "SCFHS-991023",
          followUpTime: "Immediate Emergency Evaluation",
          vitals: {
            spO2: 87,
            respiratoryRate: 32,
            temperature: 39.2
          },
          emergencyWarning: "CRITICAL HYPOXIA DETECTED: Immediate ER transfer required (SpO2 87%).",
          prescribedMedications: ["Supplemental Oxygen Therapy"]
        };

        var audit = ReportsUI.validateKHealthRecommendations(criticalRecord);
        assert(audit.carePlanTriage.hasCriticalAlert === true, "Must detect critical physiological alert");
        assert(audit.carePlanTriage.level === "CRITICAL_EMERGENCY", "Triage level must escalate to CRITICAL_EMERGENCY");

        var htmlEn = ReportsUI.renderKHealthRecommendationsAndNextSteps(criticalRecord, { language: "en" });
        assert(htmlEn.indexOf('data-critical-alert="true"') !== -1, "Red-flag banner must carry data-critical-alert='true'");
        assert(htmlEn.indexOf("CRITICAL HYPOXIA DETECTED") !== -1, "Custom emergency warning must be prepended to red-flag banner");
        assert(htmlEn.indexOf("911 / 997 / 123") !== -1, "Must display emergency hotline numbers");
      }
    );

    // =========================================================================
    // TEST 4: Malformed, Null, Undefined & Corrupted Input Resilience
    // =========================================================================
    runTest(
      "KH-QA-04",
      "Gracefully handles null, undefined, NaN, Invalid Date, and corrupted data types without leaking raw tokens",
      "Failure & Fallback Resilience",
      function () {
        var corruptedInputs = [
          null,
          undefined,
          {},
          {
            doctorName: NaN,
            doctorLicense: "undefined",
            approvedAt: "Invalid Date",
            followUpTime: "null",
            prescribedMedications: [null, undefined, "", { name: "NaN", dosage: NaN, frequency: undefined, duration: "null", instructions: "Invalid Date" }],
            vitals: { spO2: "not-a-number", respiratoryRate: null, temperature: NaN }
          }
        ];

        corruptedInputs.forEach(function (badRecord, idx) {
          var htmlAr = ReportsUI.renderKHealthRecommendationsAndNextSteps(badRecord, { language: "ar" });
          var htmlEn = ReportsUI.renderKHealthRecommendationsAndNextSteps(badRecord, { language: "en" });

          [htmlAr, htmlEn].forEach(function (html) {
            assert(html.indexOf("NaN") === -1, "Corrupted input #" + idx + " leaked 'NaN' into HTML");
            assert(html.indexOf(">undefined<") === -1, "Corrupted input #" + idx + " leaked 'undefined' into HTML");
            assert(html.indexOf(">null<") === -1, "Corrupted input #" + idx + " leaked 'null' into HTML");
            assert(html.indexOf("Invalid Date") === -1, "Corrupted input #" + idx + " leaked 'Invalid Date' into HTML");
            assert(html.indexOf('data-pillar="medication"') !== -1, "Corrupted input #" + idx + " must still render medication pillar");
            assert(html.indexOf('data-pillar="monitoring"') !== -1, "Corrupted input #" + idx + " must still render monitoring pillar");
            assert(html.indexOf('data-pillar="lifestyle"') !== -1, "Corrupted input #" + idx + " must still render lifestyle pillar");
            assert(html.indexOf('data-pillar="timeline"') !== -1, "Corrupted input #" + idx + " must still render timeline pillar");
          });
        });
      }
    );

    // =========================================================================
    // TEST 5: XSS & Script Injection Neutralization Across All Pillars
    // =========================================================================
    runTest(
      "KH-QA-05",
      "Neutralizes XSS payloads (<script>, onerror, onload, javascript:) across all care plan fields",
      "Security & Sanitization",
      function () {
        var xssRecord = {
          status: "approved",
          doctorReviewed: true,
          doctorName: '<script>alert("xss-doc")</script>Dr. Safe',
          doctorLicense: '"><img src=x onerror=alert(1)>SCFHS-111',
          followUpTime: '<svg onload=alert("timeline")>48h</svg>',
          emergencyWarning: '<script>window.pwned=true</script>Urgent warning',
          prescribedMedications: [
            {
              name: '<script>evil()</script>Amoxicillin',
              dosage: '<img src=x onerror=alert("dose")>500mg',
              frequency: '<b>Every 8h</b><script>alert(2)</script>',
              duration: '<iframe src="javascript:alert(3)"></iframe>7 Days',
              instructions: 'Take after meals <script>stealCookies()</script>'
            }
          ]
        };

        var html = ReportsUI.renderKHealthRecommendationsAndNextSteps(xssRecord, { language: "en" });
        assert(html.indexOf("<script>") === -1, "Raw <script> tag must never appear in rendered output");
        assert(html.indexOf("</script>") === -1, "Raw </script> tag must never appear in rendered output");
        assert(html.indexOf("<img src=x onerror=") === -1, "Raw <img onerror=...> must be escaped");
        assert(html.indexOf("<svg onload=") === -1, "Raw <svg onload=...> must be escaped");
        assert(html.indexOf("<iframe") === -1, "Raw <iframe> must be escaped");
        assert(html.indexOf("&lt;script&gt;") !== -1, "Escaped &lt;script&gt; entity must be present");
      }
    );

    // =========================================================================
    // TEST 6: Android Chrome Mobile Viewport Simulation (412x915px)
    // =========================================================================
    runTest(
      "KH-QA-06",
      "Simulates Android 14 (Chrome Mobile 412x915px, 420 DPI) with single-column layout and 44px touch targets",
      "Cross-Platform Rendering",
      function () {
        var simAr = ReportsUI.simulateKHealthPlatformRendering(completeApprovedRecord, "android", { language: "ar" });
        assert(simAr.passed === true, "Android Arabic simulation must pass");
        assert(simAr.platform === "android", "Platform must be android");
        assert(simAr.profile.viewport.width === 412 && simAr.profile.viewport.height === 915, "Android viewport must be 412x915");
        assert(simAr.profile.isMobile === true, "Android profile must be mobile");
        assert(simAr.profile.touchTargetMinPx >= 44, "Android touch target minimum must be >= 44px");
        assert(simAr.metrics.gridColumns === 1, "Android mobile grid must collapse to 1 column");
        assert(simAr.metrics.pillarsRendered === 4, "Android must render all 4 pillars");
        assert(simAr.metrics.stepsRendered === 4, "Android must render all 4 action steps");
        assert(simAr.renderedHtml.indexOf('dir="rtl"') !== -1, "Android Arabic must enforce dir='rtl'");
      }
    );

    // =========================================================================
    // TEST 7: Apple iOS Safari Mobile Viewport Simulation (393x852px)
    // =========================================================================
    runTest(
      "KH-QA-07",
      "Simulates Apple iOS 17.4 (iPhone 15 Pro 393x852px, 460 DPI) with WebKit font stack and BiDi isolation",
      "Cross-Platform Rendering",
      function () {
        var simEn = ReportsUI.simulateKHealthPlatformRendering(completeApprovedRecord, { platform: "ios", language: "en" });
        assert(simEn.passed === true, "iOS English simulation must pass");
        assert(simEn.platform === "ios", "Platform must be ios");
        assert(simEn.profile.viewport.width === 393 && simEn.profile.viewport.height === 852, "iOS viewport must be 393x852");
        assert(simEn.profile.isMobile === true, "iOS profile must be mobile");
        assert(simEn.profile.touchTargetMinPx >= 44, "iOS touch target minimum must be >= 44px");
        assert(simEn.profile.primaryFont.indexOf("-apple-system") !== -1, "iOS profile must include -apple-system font");
        assert(simEn.renderedHtml.indexOf('dir="ltr"') !== -1, "iOS English must enforce dir='ltr'");
        assert(simEn.renderedHtml.indexOf("SCFHS-784291") !== -1, "iOS simulation must display doctor license");
      }
    );

    // =========================================================================
    // TEST 8: Windows 11 Desktop Edge Viewport Simulation (1920x1080px)
    // =========================================================================
    runTest(
      "KH-QA-08",
      "Simulates Windows 11 Desktop (Microsoft Edge 1920x1080px, 96 DPI) with 2-column 4-pillar grid",
      "Cross-Platform Rendering",
      function () {
        var simWin = ReportsUI.simulateKHealthPlatformRendering(completeApprovedRecord, "windows", { language: "ar" });
        assert(simWin.passed === true, "Windows 11 simulation must pass");
        assert(simWin.platform === "windows", "Platform must be windows");
        assert(simWin.profile.viewport.width === 1920 && simWin.profile.viewport.height === 1080, "Windows viewport must be 1920x1080");
        assert(simWin.profile.isMobile === false, "Windows profile must be desktop (isMobile: false)");
        assert(simWin.metrics.gridColumns === 2, "Windows desktop must render 2-column 4-pillar grid");
        assert(simWin.profile.primaryFont.indexOf("Segoe UI") !== -1, "Windows profile must include Segoe UI font");
      }
    );

    // =========================================================================
    // TEST 9: A4 Medical Laser Paper Print Simulation (2480x3508px, 300 DPI)
    // =========================================================================
    runTest(
      "KH-QA-09",
      "Simulates A4 Medical Laser Paper Print (2480x3508px, 300 DPI) with complete 4-pillar and red-flag output",
      "Cross-Platform Rendering",
      function () {
        var simPrint = ReportsUI.simulateKHealthPlatformRendering(completeApprovedRecord, { platform: "print", isEn: false });
        assert(simPrint.passed === true, "A4 Print simulation must pass");
        assert(simPrint.platform === "print", "Platform must be print");
        assert(simPrint.profile.viewport.width === 2480 && simPrint.profile.viewport.height === 3508, "Print viewport must be 2480x3508 (300 DPI A4)");
        assert(simPrint.completenessScore === 100, "Print completeness score must be 100%");
      }
    );

    // =========================================================================
    // TEST 10: WCAG 2.1 AA Accessibility, Semantic Landmarks & BiDi Isolation
    // =========================================================================
    runTest(
      "KH-QA-10",
      "Enforces WCAG 2.1 AA semantic landmarks (role='region', role='alert', aria-live='assertive') and <bdi> isolation",
      "Accessibility & BiDi",
      function () {
        var htmlAr = ReportsUI.renderKHealthRecommendationsAndNextSteps(completeApprovedRecord, { language: "ar" });

        assert(htmlAr.indexOf('role="region"') !== -1, "Section must have role='region'");
        assert(htmlAr.indexOf('aria-label="') !== -1, "Section must have accessible aria-label");
        assert(htmlAr.indexOf('role="alert"') !== -1, "Emergency red-flag banner must have role='alert'");
        assert(htmlAr.indexOf('aria-live="assertive"') !== -1, "Emergency red-flag banner must have aria-live='assertive'");

        var bdiMatches = htmlAr.match(/<bdi class="bidi-isolate" dir="ltr">/g) || [];
        assert(bdiMatches.length >= 12, "Arabic care plan must isolate all numeric dosages, vitals, and step badges with <bdi> (found " + bdiMatches.length + ")");
        assert(htmlAr.indexOf("(SCFHS-784291)</bdi>") !== -1, "Doctor license must be wrapped in <bdi> inside the approval pill");
      }
    );

    // =========================================================================
    // TEST 11: 24-Scenario Cross-Platform Bilingual Matrix (4 OS x 2 Lang x 3 States)
    // =========================================================================
    runTest(
      "KH-QA-11",
      "Passes full 24-scenario matrix (4 Platforms x 2 Languages x 3 Clinical States: Approved, Pending, Support Redacted)",
      "Cross-Platform Matrix",
      function () {
        var platforms = ["android", "ios", "windows", "print"];
        var languages = ["ar", "en"];
        var states = [
          { name: "approved", record: completeApprovedRecord, isSupport: false },
          { name: "pending", record: { status: "pending", doctorReviewed: false }, isSupport: false },
          { name: "support_redacted", record: completeApprovedRecord, isSupport: true }
        ];

        var totalScenarios = 0;
        platforms.forEach(function (plat) {
          languages.forEach(function (lang) {
            states.forEach(function (st) {
              totalScenarios++;
              var sim = ReportsUI.simulateKHealthPlatformRendering(st.record, plat, {
                language: lang,
                isEn: lang === "en",
                isSupport: st.isSupport
              });
              assert(
                sim.passed === true,
                "Matrix failure on [" + plat + " | " + lang + " | " + st.name + "]: " + JSON.stringify(sim.validation.errors)
              );
              if (st.isSupport) {
                assert(sim.renderedHtml.indexOf('data-support-redacted="true"') !== -1, "Support state must redact PHI on " + plat + "/" + lang);
                assert(sim.renderedHtml.indexOf("Salbutamol") === -1, "Support state must not leak medication names on " + plat + "/" + lang);
              }
            });
          });
        });

        assert(totalScenarios === 24, "Must execute all 24 cross-platform scenarios");
      }
    );

    // =========================================================================
    // TEST 12: Stylesheet, Main Web App & Backend Standalone HTML Parity Audit
    // =========================================================================
    runTest(
      "KH-QA-12",
      "Verifies CSS media queries (mobile/print), main app.js integration, and backend standalone HTML parity",
      "System Architecture Parity",
      function () {
        if (isNode) {
          var cssPath = path.join(__dirname, "../app/styles.css");
          var cssContent = fs.readFileSync(cssPath, "utf8");
          assert(cssContent.indexOf(".khealth-recommendations-card") !== -1, "styles.css must define .khealth-recommendations-card");
          assert(cssContent.indexOf(".khealth-grid") !== -1, "styles.css must define .khealth-grid");
          assert(cssContent.indexOf(".khealth-redflag-banner") !== -1, "styles.css must define .khealth-redflag-banner");
          assert(cssContent.indexOf(".khealth-action-checklist") !== -1, "styles.css must define .khealth-action-checklist");
          assert(cssContent.indexOf("@media (max-width: 768px)") !== -1, "styles.css must include mobile responsive breakpoint for K Health grid");
          assert(cssContent.indexOf("@media print") !== -1, "styles.css must include print stylesheet rules for K Health cards");

          var appJsPath = path.join(__dirname, "../app/app.js");
          var appJsContent = fs.readFileSync(appJsPath, "utf8");
          assert(
            appJsContent.indexOf("renderKHealthRecommendationsAndNextSteps") !== -1,
            "app/app.js must wire reportsUI.renderKHealthRecommendationsAndNextSteps into the live report view"
          );

          if (ReportGenerationService) {
            var svc = typeof ReportGenerationService === "function" ? new ReportGenerationService() : ReportGenerationService;
            var timing = svc.formatAccurateTimestamps ? svc.formatAccurateTimestamps(new Date()) : {};
            var carePlan = svc.buildKHealthCarePlan(completeApprovedRecord, {
              name: "د. سارة العتيبي",
              licenseNumber: "SCFHS-784291"
            }, timing);
            var backendHtml = svc.buildBackendKHealthSection(carePlan);
            assert(backendHtml.indexOf("khealth-recommendations-card") !== -1, "Backend HTML must include .khealth-recommendations-card");
            assert(backendHtml.indexOf('data-pillar="medication"') !== -1, "Backend HTML must include medication pillar");
            assert(backendHtml.indexOf('data-pillar="monitoring"') !== -1, "Backend HTML must include monitoring pillar");
            assert(backendHtml.indexOf('data-pillar="lifestyle"') !== -1, "Backend HTML must include lifestyle pillar");
            assert(backendHtml.indexOf('data-pillar="timeline"') !== -1, "Backend HTML must include timeline pillar");
            assert(backendHtml.indexOf("khealth-redflag-banner") !== -1, "Backend HTML must include emergency red-flag banner");
          }
        } else {
          var sampleHtml = ReportsUI.renderKHealthRecommendationsAndNextSteps(completeApprovedRecord, { language: "ar" });
          assert(sampleHtml.indexOf("khealth-recommendations-card") !== -1, "Browser render must include .khealth-recommendations-card");
        }
      }
    );

    if (isNode) {
      console.log("\n-------------------------------------------------------------------------------");
      console.log("  K Health QA & Cross-Platform Summary: " + passedCount + " / " + (passedCount + failedCount) + " passed (" + Math.round((passedCount / (passedCount + failedCount)) * 100) + "%)");
      console.log("-------------------------------------------------------------------------------\n");
      if (failedCount > 0) {
        process.exit(1);
      }
    }

    return {
      suite: "K Health Clinical Care™ QA & Cross-Platform Rendering Suite",
      total: passedCount + failedCount,
      passed: passedCount,
      failed: failedCount,
      results: results
    };
  }

  if (isNode) {
    runKHealthQARenderingTests();
  }

  root.runKHealthQARenderingTests = runKHealthQARenderingTests;
})(typeof window !== "undefined" ? window : global);
