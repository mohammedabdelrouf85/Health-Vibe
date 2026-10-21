/**
 * Health Vibe AI - End-to-End Pipeline UI Binding, Loading & Error States Test Suite
 * File: tests/e2e_pipeline_ui_binding_and_error_handling.test.js
 * 
 * Verifies:
 * 1. FastApiUiConnector E2E pipeline operations (submitAssessment, reviewCase, downloadReportPdf, verifyReport).
 * 2. Explainable ML (XAI) UI Card rendering with calibrated risk bar and feature attribution chips.
 * 3. Certified PDF Document Viewer Card rendering with download trigger and SHA-256 seal.
 * 4. Multi-Stage Progress Stepper with ARIA compliance (role="status", aria-busy="true").
 * 5. Pydantic 422 Physiological Validation Error normalization into actionable Arabic guidance.
 * 6. Multi-Tenant isolation breach alert rendering (CROSS_TENANT_BREACH).
 * 7. Syndicate doctor licensing gate alert rendering (DOCTOR_LICENSE_UNVERIFIED).
 * 8. PDF Download binary stream extraction with integrity header verification.
 */

const assert = require('node:assert/strict');
const path = require('node:path');

console.log('==================================================================');
console.log('⚡ HEALTH VIBE AI: E2E PIPELINE UI BINDING & ERROR STATES TEST');
console.log('   Full Pipeline, Explainable ML Card, PDF Viewer, Skeletons & Envelopes');
console.log('==================================================================\n');

const FastApiUiConnector = require('../app/modules/core/fastapi-ui-connector');

// Mock DOM container
function createMockContainer() {
  const clickListeners = {};
  return {
    innerHTML: '',
    querySelector(selector) {
      if (selector === '.hv-btn-download-pdf' && this.innerHTML.includes('hv-btn-download-pdf')) {
        return {
          disabled: false,
          innerHTML: 'تحميل',
          addEventListener(event, fn) {
            clickListeners[event] = fn;
          },
          click() {
            if (clickListeners['click']) clickListeners['click']();
          }
        };
      }
      return null;
    }
  };
}

async function runTests() {
  const connector = new FastApiUiConnector({
    baseUrl: 'http://127.0.0.1:8000',
    apiPrefix: '/api/v1'
  });

  // -------------------------------------------------------------------------
  // TEST 1: Explainable ML (XAI) Prediction Card Rendering
  // -------------------------------------------------------------------------
  console.log('▶ TEST 1: Explainable ML Prediction Card Rendering (XAI)');
  const mlContainer = createMockContainer();
  connector.renderMlPredictionCard(mlContainer, {
    predicted_pathology_ar: 'اشتباه التهاب رئوي حاد غير معقد',
    risk_probability: 0.74,
    confidence_score: 0.91,
    is_critical_alert: true,
    recommended_clinical_path: 'فحص سريري عاجل مع عمل أشعة عادية على الصدر',
    feature_attributions: {
      'spo2_impact': 0.35,
      'fever_impact': 0.20,
      'tachypnea_impact': 0.15
    }
  });

  assert.ok(mlContainer.innerHTML.includes('hv-ml-prediction-card'), 'Must render card wrapper');
  assert.ok(mlContainer.innerHTML.includes('اشتباه التهاب رئوي'), 'Must render Arabic predicted pathology');
  assert.ok(mlContainer.innerHTML.includes('74%'), 'Must render risk probability bar');
  assert.ok(mlContainer.innerHTML.includes('ثقة 91%'), 'Must render calibrated confidence score');
  assert.ok(mlContainer.innerHTML.includes('spo2_impact'), 'Must render feature attribution chips');
  assert.ok(mlContainer.innerHTML.includes('فحص سريري عاجل'), 'Must render recommended clinical path');
  console.log('  ✓ Explainable ML prediction card successfully visualizes Platt-calibrated risk and XAI attributions.');

  // -------------------------------------------------------------------------
  // TEST 2: Certified PDF Viewer Card & Download Action Binding
  // -------------------------------------------------------------------------
  console.log('▶ TEST 2: Certified PDF Viewer Card & Download Button Trigger');
  const pdfContainer = createMockContainer();
  let downloadTriggeredFor = null;

  connector.renderPdfViewerCard(pdfContainer, {
    report_reference_id: 'HV-REP-CAIRO-101',
    doctor_name: 'د. طارق محمود',
    signed_at: '2026-10-16T14:30:00Z',
    sha256_checksum: 'a9f24e65d83c21a41b8972e315024bf982736451e890123456789abcdef01234'
  }, (ref) => {
    downloadTriggeredFor = ref;
  });

  assert.ok(pdfContainer.innerHTML.includes('hv-pdf-viewer-card'), 'Must render PDF viewer card');
  assert.ok(pdfContainer.innerHTML.includes('HV-REP-CAIRO-101'), 'Must display report reference');
  assert.ok(pdfContainer.innerHTML.includes('د. طارق محمود'), 'Must display attending doctor');
  assert.ok(pdfContainer.innerHTML.includes('a9f24e65d83c21a4'), 'Must display SHA-256 seal snippet');
  assert.ok(pdfContainer.innerHTML.includes('hv-btn-download-pdf'), 'Must contain download button');

  const downloadBtn = pdfContainer.querySelector('.hv-btn-download-pdf');
  assert.ok(downloadBtn, 'Download button element must exist');
  downloadBtn.click();
  assert.equal(downloadTriggeredFor, 'HV-REP-CAIRO-101', 'Clicking button must trigger download callback with ref ID');
  console.log('  ✓ Certified PDF viewer card correctly renders document metadata and fires download handler.');

  // -------------------------------------------------------------------------
  // TEST 3: Multi-Stage Progress Stepper with ARIA Compliance
  // -------------------------------------------------------------------------
  console.log('▶ TEST 3: Multi-Stage Progress Stepper & Accessibility (WCAG 2.1 AA)');
  const stepperContainer = createMockContainer();
  connector.renderTriageLoadingSkeleton(stepperContainer, 'red_flags_scan');

  assert.ok(stepperContainer.innerHTML.includes('role="status"'), 'Stepper must have role="status"');
  assert.ok(stepperContainer.innerHTML.includes('aria-busy="true"'), 'Stepper must declare aria-busy="true"');
  assert.ok(stepperContainer.innerHTML.includes('aria-live="polite"'), 'Stepper must be aria-live="polite"');
  assert.ok(stepperContainer.innerHTML.includes('مسح علامات الخطورة السريرية وألم الصدر'), 'Must render active step title');
  console.log('  ✓ Accessible multi-stage progress stepper correctly indicates active pipeline stage.');

  // -------------------------------------------------------------------------
  // TEST 4: Pydantic 422 Physiological Validation Error Rendering
  // -------------------------------------------------------------------------
  console.log('▶ TEST 4: Physiological Validation Error Normalization');
  const valContainer = createMockContainer();
  connector.renderPhysiologicalValidationErrors(valContainer, [
    { loc: ['body', 'vitals', 'spo2'], msg: 'Input should be between 50 and 100' },
    { loc: ['body', 'vitals', 'temperature'], msg: 'Input should be between 34 and 43' }
  ]);

  assert.ok(valContainer.innerHTML.includes('hv-validation-alert'), 'Must render validation alert');
  assert.ok(valContainer.innerHTML.includes('تشبع الأكسجين (SpO2)'), 'Must translate SpO2 field');
  assert.ok(valContainer.innerHTML.includes('50% - 100%'), 'Must render physiological valid bounds');
  assert.ok(valContainer.innerHTML.includes('تأكد من نظافة الإصبع'), 'Must provide actionable clinical advice');
  console.log('  ✓ Physiological 422 errors normalized with practical Arabic medical guidance.');

  // -------------------------------------------------------------------------
  // TEST 5: Cross-Tenant Security Breach Alert Rendering
  // -------------------------------------------------------------------------
  console.log('▶ TEST 5: Cross-Tenant Breach Alert Rendering (403)');
  const breachContainer = createMockContainer();
  connector.renderTenantBreachAlert(breachContainer, { code: 'CROSS_TENANT_BREACH' });

  assert.ok(breachContainer.innerHTML.includes('hv-forbidden-banner'), 'Must render forbidden banner');
  assert.ok(breachContainer.innerHTML.includes('🏢🔒'), 'Must render security isolation icon');
  assert.ok(breachContainer.innerHTML.includes('حظر أمني — عزل منشآت العيادات'), 'Must render tenant isolation title');
  console.log('  ✓ Cross-tenant breach alert correctly warns against cross-clinic data leakage.');

  // -------------------------------------------------------------------------
  // TEST 6: Doctor Licensing Gate Alert Rendering
  // -------------------------------------------------------------------------
  console.log('▶ TEST 6: Doctor Licensing Gate Alert (DOCTOR_LICENSE_UNVERIFIED)');
  const licContainer = createMockContainer();
  connector.renderLicensePendingAlert(licContainer);

  assert.ok(licContainer.innerHTML.includes('hv-license-pending-alert'), 'Must render licensing alert');
  assert.ok(licContainer.innerHTML.includes('ترخيص مزاولة المهنة قيد المراجعة النقابية'), 'Must display syndicate pending notice');
  console.log('  ✓ Doctor licensing gate alert correctly blocks signoff until syndicate verification.');

  // -------------------------------------------------------------------------
  // TEST 7: PDF Download Pipeline Method with Mock Fetch
  // -------------------------------------------------------------------------
  console.log('▶ TEST 7: FastApiUiConnector downloadReportPdf API Integration');
  const mockPdfBinary = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\nxref\n0 2\n0000000000 65535 f\ntrailer\n<< /Size 2 >>\nstartxref\n50\n%%EOF');
  const mockPdfFetch = async (url) => {
    if (url.includes('download-pdf')) {
      return {
        status: 200,
        headers: {
          get: (h) => {
            if (h.toLowerCase() === 'x-report-sha256') return 'mock_sha256_checksum';
            if (h.toLowerCase() === 'content-type') return 'application/pdf';
            return null;
          }
        },
        arrayBuffer: async () => mockPdfBinary.buffer,
        blob: async () => ({ size: mockPdfBinary.length, type: 'application/pdf' })
      };
    }
    return { status: 404 };
  };

  const pdfClient = new FastApiUiConnector({
    fetch: mockPdfFetch,
    token: 'valid_doctor_jwt'
  });

  const downloadResult = await pdfClient.downloadReportPdf('HV-REP-TEST');
  assert.equal(downloadResult.success, true);
  assert.equal(downloadResult.status, 200);
  assert.equal(downloadResult.sha256Checksum, 'mock_sha256_checksum');
  assert.equal(downloadResult.contentType, 'application/pdf');
  console.log('  ✓ downloadReportPdf successfully fetches PDF stream and parses SHA-256 header.');

  // -------------------------------------------------------------------------
  // TEST 8: Certified PDF Viewer Card Mobile SLA Badge (< 300KB) & RFC-1.4
  // -------------------------------------------------------------------------
  console.log('▶ TEST 8: PDF Viewer Mobile Badge (< 300KB SLA) & RFC-1.4 Compliance');
  const pdfCardContainer = createMockContainer();
  connector.renderPdfViewerCard(pdfCardContainer, {
    report_reference_id: 'HV-REP-ALEX-202',
    doctor_name: 'د. منى حسام',
    signed_at: '2026-10-21T18:00:00Z',
    sha256_checksum: 'b8e123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
  });

  assert.ok(pdfCardContainer.innerHTML.includes('hv-badge-mobile-sla'), 'Must render mobile SLA badge class');
  assert.ok(pdfCardContainer.innerHTML.includes('مهيأ للموبايل &lt; 300KB') || pdfCardContainer.innerHTML.includes('مهيأ للموبايل < 300KB'), 'Must declare < 300KB mobile budget');
  assert.ok(pdfCardContainer.innerHTML.includes('%PDF-1.4 RFC Compliant'), 'Must declare RFC-1.4 compliance');
  assert.ok(pdfCardContainer.innerHTML.includes('hv-pdf-status-area'), 'Must contain status/feedback area for progress and errors');
  console.log('  ✓ PDF Viewer card properly embeds mobile budget badge (<300KB SLA) and RFC-1.4 metadata.');

  // -------------------------------------------------------------------------
  // TEST 9: Accessible Mobile PDF Download Progress & Loading State (WCAG)
  // -------------------------------------------------------------------------
  console.log('▶ TEST 9: Mobile PDF Downloader UI Progress, Loading & ARIA Compliance');
  const progressContainer = { innerHTML: '' };
  connector.renderPdfDownloadLoading(progressContainer, {
    phase: 'downloading',
    percent: 65,
    bytesLoaded: 38 * 1024,
    totalBytes: 58 * 1024,
    speedKbps: 180
  });

  assert.ok(progressContainer.innerHTML.includes('role="status"'), 'Progress must have role="status"');
  assert.ok(progressContainer.innerHTML.includes('aria-live="polite"'), 'Progress must have aria-live="polite"');
  assert.ok(progressContainer.innerHTML.includes('aria-busy="true"'), 'Progress must have aria-busy="true"');
  assert.ok(progressContainer.innerHTML.includes('65%'), 'Must display accurate progress percentage');
  assert.ok(progressContainer.innerHTML.includes('38 KB / 58 KB'), 'Must display formatted loaded vs total bytes');
  assert.ok(progressContainer.innerHTML.includes('180 kbps'), 'Must display real-time mobile throughput speed');
  assert.ok(progressContainer.innerHTML.includes('جاري نقل وتدفق ملف الـ PDF عبر اتصال الموبايل'), 'Must display localized streaming label');
  console.log('  ✓ Mobile PDF progress component complies with WCAG 2.1 AA and renders live telemetry.');

  // -------------------------------------------------------------------------
  // TEST 10: Multi-Tenant Breach & Security Isolation PDF Download Error Handling
  // -------------------------------------------------------------------------
  console.log('▶ TEST 10: PDF Download Security Errors & Isolation Alerts (403, 422, 0)');
  
  // 10A: Cross-Tenant Isolation Breach (403)
  const errContainerA = { innerHTML: '', querySelector: () => null };
  connector.renderPdfDownloadError(errContainerA, {
    code: 'CROSS_TENANT_BREACH',
    status: 403
  });
  assert.ok(errContainerA.innerHTML.includes('hv-pdf-alert-error'), 'Must render error alert container');
  assert.ok(errContainerA.innerHTML.includes('حظر أمني — عزل منشآت العيادات'), 'Must render cross-tenant security title');
  assert.ok(errContainerA.innerHTML.includes('سيادة البيانات الطبية'), 'Must render clinical data sovereignty notice');

  // 10B: Patient Sandbox Isolation Violation (403)
  const errContainerB = { innerHTML: '', querySelector: () => null };
  connector.renderPdfDownloadError(errContainerB, {
    code: 'PATIENT_SANDBOX_VIOLATION',
    status: 403
  });
  assert.ok(errContainerB.innerHTML.includes('حظر أمني — عزل بيانات المرضى'), 'Must render patient isolation title');
  assert.ok(errContainerB.innerHTML.includes('لا يملك حسابك الصلاحية للوصول إلى تقرير مريض آخر'), 'Must render sandbox message');

  // 10C: Mobile Network Weak / Disconnected with Retry Button (0 / 408)
  let retryTriggered = false;
  const errContainerC = {
    innerHTML: '',
    querySelector(sel) {
      if (sel === '.hv-btn-pdf-retry') {
        return {
          addEventListener(evt, fn) {
            if (evt === 'click') fn();
          }
        };
      }
      return null;
    }
  };
  connector.renderPdfDownloadError(errContainerC, {
    code: 'MOBILE_NETWORK_DISCONNECTED',
    status: 0
  }, () => {
    retryTriggered = true;
  });
  assert.ok(errContainerC.innerHTML.includes('انقطاع أو ضعف شبكة المحمول'), 'Must render mobile network error title');
  assert.ok(errContainerC.innerHTML.includes('hv-btn-pdf-retry'), 'Must provide actionable retry button');
  assert.equal(retryTriggered, true, 'Clicking retry button must trigger retry callback');

  // 10D: Integrity Seal Tamper Detection (Law 151/2020 Article 12) (422)
  const errContainerD = { innerHTML: '', querySelector: () => null };
  connector.renderPdfDownloadError(errContainerD, {
    code: 'INTEGRITY_TAMPER_DETECTED',
    status: 422
  });
  assert.ok(errContainerD.innerHTML.includes('Law 151/2020'), 'Must cite Egyptian Law 151/2020 in integrity alert');
  assert.ok(errContainerD.innerHTML.includes('تلف بالبيانات أو عدم تطابق بصمة التوقيع الرقمي (SHA-256)'), 'Must explain SHA-256 tamper rejection');
  console.log('  ✓ PDF download security error states normalized with actionable Arabic medical & legal context.');

  // -------------------------------------------------------------------------
  // TEST 11: PDF Download Success Telemetry Badge (< 300KB SLA Passed & Quota Saved)
  // -------------------------------------------------------------------------
  console.log('▶ TEST 11: PDF Download Success Telemetry Badge (< 300KB SLA & Zero-Quota Cache)');
  const successContainer = { innerHTML: '' };
  
  // Fresh download test
  connector.renderPdfDownloadSuccess(successContainer, {
    sizeBytes: 42 * 1024,
    sizeKb: 42.0,
    fromCache: false,
    transferDurationS: 0.38,
    slaBudgetCompliant: true
  });
  assert.ok(successContainer.innerHTML.includes('hv-pdf-alert-success'), 'Must render success container');
  assert.ok(successContainer.innerHTML.includes('42 KB'), 'Must display formatted file size');
  assert.ok(successContainer.innerHTML.includes('0.38 ثانية'), 'Must display transfer duration');
  assert.ok(successContainer.innerHTML.includes('SLA &lt; 300KB ✓') || successContainer.innerHTML.includes('SLA < 300KB ✓'), 'Must display SLA compliance badge');

  // Cached download test (Zero mobile quota consumed)
  connector.renderPdfDownloadSuccess(successContainer, {
    sizeBytes: 42 * 1024,
    sizeKb: 42.0,
    fromCache: true,
    slaBudgetCompliant: true
  });
  assert.ok(successContainer.innerHTML.includes('0 ميجابايت مستهلكة من الباقة'), 'Must highlight zero-quota consumption on cached hit');
  console.log('  ✓ Success badge accurately reports sub-300KB SLA compliance and quota preservation.');

  console.log('\n==================================================================');
  console.log('🎉 ALL 11 E2E PIPELINE UI BINDING, MOBILE PDF & ERROR TESTS PASSED (100%)');
  console.log('==================================================================');
}

runTests().catch(err => {
  console.error('\n❌ E2E PIPELINE UI BINDING TEST FAILED:', err);
  process.exit(1);
});

