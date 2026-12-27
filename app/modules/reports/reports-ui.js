/**
 * Health Vibe AI - Reports UI Module
 * 
 * Manages clinical report presentation, print layout triggers,
 * and security badge displays.
 */

(function (global) {
  "use strict";

  function triggerPrintReport() {
    if (typeof window !== "undefined") {
      window.print();
    }
  }

  /**
   * Triggers bilingual PDF export matching the approved report version.
   * Configures document typography, pagination metadata, and print layout.
   * @param {object} record
   * @param {'ar'|'en'} language
   */
  function exportReportToPdf(record, language = "ar") {
    if (typeof window === "undefined" || !record) return;
    language = language === "ar" ? "ar" : "en";
    const isEn = language === "en";
    const reportService = global.HealthVibes?.ReportsService;
    const reportData = reportService ? reportService.applyApprovedReportSnapshot(record) : record;
    const rawPreviousLanguage =
      global.currentLanguage ||
      (global.i18n && typeof global.i18n.getLanguage === "function" ? global.i18n.getLanguage() : "") ||
      (typeof document !== "undefined" && document.documentElement ? document.documentElement.lang : "");
    const previousLanguage = rawPreviousLanguage === "ar" ? "ar" : "en";
    const restoreLanguageAndDirection = () => {
      document.body.classList.remove("printing-pdf-mode", "print-lang-en", "print-lang-ar");
      document.title = originalTitle;
      global.currentLanguage = previousLanguage;
      if (typeof global.syncDocumentLanguageDirection === "function") {
        global.syncDocumentLanguageDirection(previousLanguage);
      } else if (typeof document !== "undefined" && document.documentElement) {
        document.documentElement.lang = previousLanguage;
        document.documentElement.dir = previousLanguage === "ar" ? "rtl" : "ltr";
      }
    };

    // Apply language and direction for print rendering
    document.documentElement.lang = language;
    document.documentElement.dir = isEn ? "ltr" : "rtl";
    document.body.classList.add("printing-pdf-mode");
    if (isEn) {
      document.body.classList.add("print-lang-en");
      document.body.classList.remove("print-lang-ar");
    } else {
      document.body.classList.add("print-lang-ar");
      document.body.classList.remove("print-lang-en");
    }

    // Set page title for saved PDF file name
    const reportRef = reportData.reportRef || `HV-REP-${reportData.id.slice(-8).toUpperCase()}`;
    const originalTitle = document.title;
    document.title = `HealthVibes_Report_${reportRef}_${language.toUpperCase()}`;

    // Add print pagination indicator if not already present
    let paginationEl = document.getElementById("printPaginationIndicator");
    if (!paginationEl) {
      paginationEl = document.createElement("div");
      paginationEl.id = "printPaginationIndicator";
      paginationEl.className = "print-pagination";
      const reportArea = document.getElementById("printableReportArea") || document.body;
      reportArea.appendChild(paginationEl);
    }
    const dateFormatted = new Date().toLocaleDateString(isEn ? "en-US" : "ar-EG");
    paginationEl.innerHTML = `
      <span>Health Vibe Medical Center • ${reportRef}</span>
      <span>${isEn ? `Printed: ${dateFormatted}` : `تاريخ الطباعة: ${dateFormatted}`}</span>
      <span class="page-counter">${isEn ? "Page 1 of 1 (Approved Record)" : "صفحة 1 من 1 (نسخة معتمدة)"}</span>
    `;

    // Ensure report view is rendered in the target language
    if (typeof global.renderReportScreen === "function") {
      global.currentLanguage = language;
      Promise.resolve(global.renderReportScreen(record.id)).then(() => {
        window.print();
        setTimeout(() => {
          restoreLanguageAndDirection();
          if (typeof global.renderReportScreen === "function") {
            global.renderReportScreen(record.id);
          }
        }, 1000);
      });
    } else {
      window.print();
      restoreLanguageAndDirection();
    }
  }

  function renderReportSecurityBadge(record, isEn = false) {
    const isApproved = record && (record.status === "approved" || record.reportSnapshot);
    if (!isApproved) {
      return `
        <div class="report-badge unapproved">
          <span>⚠️</span>
          <span>${isEn ? "Preliminary / Not Certified" : "تقرير مبدئي / غير معتمد"}</span>
        </div>
      `;
    }
    const isWithdrawn = record.reportWithdrawal && record.reportWithdrawal.status === "withdrawn";
    if (isWithdrawn) {
      return `
        <div class="report-badge withdrawn" style="background: rgba(239, 68, 68, 0.1); border: 1.5px solid #ef4444; color: #dc2626; border-radius: 8px; padding: 6px 12px; font-weight: 700; display: inline-flex; align-items: center; gap: 6px;">
          <span>🚫</span>
          <span>${isEn ? "Formally Withdrawn by Physician" : "تم سحب التقرير رسمياً بواسطة الطبيب"}</span>
        </div>
      `;
    }
    return `
      <div class="report-badge certified">
        <span>🔒</span>
        <span>${isEn ? "Digitally Certified by Attending Physician" : "معتمد رقمياً وموثق بواسطة الطبيب المعالج"}</span>
      </div>
    `;
  }

  /**
   * Opens the Report Sharing Modal with explicit consent and recipient constraints.
   * @param {object} record
   */
  function openShareReportModal(record) {
    if (!record || typeof document === "undefined") return;
    const isEn = (global.currentLanguage === "en");
    const reportRef = record.reportRef || `HV-REP-${record.id.slice(-8).toUpperCase()}`;

    let modal = document.getElementById("shareReportModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "shareReportModal";
      modal.className = "modal-overlay";
      modal.style.cssText = "position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 9999; padding: 20px;";
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="modal-card panel" style="width: 100%; max-width: 520px; background: var(--surface); border-radius: 16px; border: 1px solid var(--line); padding: 24px; box-shadow: 0 20px 40px rgba(0,0,0,0.25);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
          <h3 style="margin: 0; font-size: 17px; color: var(--teal); display: flex; align-items: center; gap: 8px;">
            <span>🔗</span> ${isEn ? "Secure Report Sharing" : "مشاركة التقرير الطبي الآمنة"}
          </h3>
          <button type="button" class="icon-button" onclick="document.getElementById('shareReportModal').style.display='none'" style="font-size: 18px; border: none; background: none; cursor: pointer; color: var(--muted);">&times;</button>
        </div>

        <p style="font-size: 13px; color: var(--muted); line-height: 1.5; margin-bottom: 16px;">
          ${isEn
        ? `Generate a time-limited, revocable link to share report <strong>${reportRef}</strong> with a consulting physician, clinic, or specialist.`
        : `توليد رابط مشفر محدد الصلاحية وقابل للإلغاء في أي وقت لمشاركة التقرير <strong>${reportRef}</strong> مع طبيب استشاري أو عيادة خارجية.`}
        </p>

        <!-- Form fields -->
        <div style="display: flex; flex-direction: column; gap: 14px;">
          <!-- Validity Duration -->
          <div>
            <label for="shareExpiresHours" style="display: block; font-size: 12.5px; font-weight: 700; margin-bottom: 6px; color: var(--ink);">
              ⏳ ${isEn ? "Link Validity Period" : "مدة صلاحية الرابط"}
            </label>
            <select id="shareExpiresHours" style="width: 100%; padding: 8px 12px; border-radius: 8px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); font-size: 13px;">
              <option value="24">${isEn ? "24 Hours (Recommended)" : "24 ساعة (موصى به)"}</option>
              <option value="48" selected>${isEn ? "48 Hours" : "48 ساعة (يومان)"}</option>
              <option value="168">${isEn ? "7 Days" : "7 أيام (أسبوع)"}</option>
            </select>
          </div>

          <!-- Optional Recipient Restriction -->
          <div>
            <label for="shareRecipientEmail" style="display: block; font-size: 12.5px; font-weight: 700; margin-bottom: 6px; color: var(--ink);">
              👤 ${isEn ? "Restrict to Recipient Email (Optional)" : "تقييد الوصول ببريد المستلم فقط (اختياري)"}
            </label>
            <input type="email" id="shareRecipientEmail" placeholder="${isEn ? 'doctor@clinic.com' : 'doctor@clinic.com'}" style="width: 100%; padding: 8px 12px; border-radius: 8px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); font-size: 13px; box-sizing: border-box;" />
          </div>

          <!-- Optional Recipient PIN -->
          <div>
            <label for="shareRecipientPin" style="display: block; font-size: 12.5px; font-weight: 700; margin-bottom: 6px; color: var(--ink);">
              🔑 ${isEn ? "Access Passcode / PIN (Optional 4-6 digits)" : "رمز حماية إضافي / PIN (اختياري 4-6 أرقام)"}
            </label>
            <input type="password" id="shareRecipientPin" maxlength="6" placeholder="****" style="width: 100%; padding: 8px 12px; border-radius: 8px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); font-size: 13px; box-sizing: border-box;" />
          </div>

          <!-- Mandatory Explicit Consent Checkbox -->
          <div style="background: rgba(14, 165, 164, 0.08); border: 1.5px solid var(--teal); border-radius: 10px; padding: 12px;">
            <label style="display: flex; align-items: flex-start; gap: 10px; font-size: 12.5px; color: var(--ink); cursor: pointer; user-select: none;">
              <input type="checkbox" id="shareConsentCheckbox" style="margin-top: 3px; accent-color: var(--teal); width: 16px; height: 16px;" />
              <span>
                <strong>${isEn ? "Explicit Patient Consent Required:" : "الموافقة الصريحة المطلوبة:"}</strong>
                ${isEn
        ? "I hereby explicitly authorize Health Vibe to generate a temporary, revocable access link to my certified medical assessment record. I understand this link can be revoked at any time."
        : "أقر بموافقتي الصريحة والتامة على قيام Health Vibe بإنشاء رابط مؤقت وقابل للإلغاء لمشاركة تقريري الطبي المعتمد، وأعلم أنه يمكنني إلغاء الرابط فوراً في أي وقت."}
              </span>
            </label>
          </div>

          <div id="shareResultBox" style="display: none; background: var(--surface-2); border: 1px solid var(--line); border-radius: 10px; padding: 12px;">
            <span style="font-size: 12px; color: var(--teal); font-weight: 700; display: block; margin-bottom: 6px;">
              ✅ ${isEn ? "Active Share Link Created:" : "تم إنشاء رابط المشاركة المعتمد بنجاح:"}
            </span>
            <div style="display: flex; gap: 8px; align-items: center;">
              <input type="text" id="shareLinkUrlInput" readonly style="flex: 1; padding: 6px 10px; font-size: 12px; font-family: monospace; background: var(--surface); border: 1px solid var(--line); border-radius: 6px; color: var(--ink);" />
              <button type="button" class="solid-button" id="copyShareLinkBtn" style="padding: 6px 12px; font-size: 12px;">
                ${isEn ? "Copy" : "نسخ"}
              </button>
            </div>
            <div style="margin-top: 10px; display: flex; justify-content: space-between; align-items: center; font-size: var(--font-size-label, 12px); color: var(--muted);">
              <span id="shareExpiryNotice"></span>
              <button type="button" class="soft-button" id="revokeShareLinkBtn" style="color: #ef4444; border-color: rgba(239,68,68,0.3); padding: 4px 8px; font-size: var(--font-size-label, 12px);">
                ${isEn ? "Revoke Link Now" : "إبطال الرابط الآن"}
              </button>
            </div>
          </div>
        </div>

        <div style="margin-top: 20px; display: flex; justify-content: flex-end; gap: 10px;">
          <button type="button" class="outline-button" onclick="document.getElementById('shareReportModal').style.display='none'">
            ${isEn ? "Close" : "إغلاق"}
          </button>
          <button type="button" class="solid-button" id="generateShareLinkBtn" style="background: var(--teal);">
            <span>🔒</span> ${isEn ? "Generate Secure Link" : "توليد الرابط الآمن"}
          </button>
        </div>
      </div>
    `;

    modal.style.display = "flex";

    const consentBox = document.getElementById("shareConsentCheckbox");
    const generateBtn = document.getElementById("generateShareLinkBtn");
    const resultBox = document.getElementById("shareResultBox");
    const linkInput = document.getElementById("shareLinkUrlInput");
    const copyBtn = document.getElementById("copyShareLinkBtn");
    const revokeBtn = document.getElementById("revokeShareLinkBtn");
    const expiryNotice = document.getElementById("shareExpiryNotice");

    let currentShareId = null;

    generateBtn.onclick = async () => {
      if (!consentBox.checked) {
        if (typeof global.showToast === "function") {
          global.showToast(isEn ? "Explicit consent checkbox is required." : "يرجى تحديد مربع الموافقة الصريحة للمتابعة.", "error");
        }
        return;
      }

      generateBtn.disabled = true;
      generateBtn.innerHTML = `<span>⏳</span> ${isEn ? "Creating..." : "جاري التوليد..."}`;

      try {
        const expiresInHours = parseInt(document.getElementById("shareExpiresHours").value, 10) || 48;
        const recipientEmail = document.getElementById("shareRecipientEmail").value.trim();
        const recipientPin = document.getElementById("shareRecipientPin").value.trim();

        const shareRes = await global.HealthVibes.ReportsService.createReportShareLink(record.id, {
          consent: true,
          consentText: consentBox.parentElement.innerText.trim(),
          expiresInHours,
          recipientEmail: recipientEmail || null,
          recipientPin: recipientPin || null
        });

        currentShareId = shareRes.shareId;
        const fullUrl = `${window.location.origin}${shareRes.shareUrl || `/app/index.html?shared=${shareRes.shareId}`}`;
        linkInput.value = fullUrl;
        expiryNotice.textContent = isEn ? `Expires: ${new Date(shareRes.expiresAt).toLocaleString()}` : `ينتهي في: ${new Date(shareRes.expiresAt).toLocaleString("ar-EG")}`;
        resultBox.style.display = "block";
        generateBtn.style.display = "none";

        if (typeof global.showToast === "function") {
          global.showToast(isEn ? "Share link generated successfully." : "تم إنشاء رابط المشاركة الآمن بنجاح.");
        }
      } catch (err) {
        if (typeof global.showToast === "function") {
          global.showToast(err.message || (isEn ? "Failed to create share link." : "تعذر إنشاء الرابط الآمن."), "error");
        }
      } finally {
        generateBtn.disabled = false;
        generateBtn.innerHTML = `<span>🔒</span> ${isEn ? "Generate Secure Link" : "توليد الرابط الآمن"}`;
      }
    };

    copyBtn.onclick = () => {
      navigator.clipboard.writeText(linkInput.value).then(() => {
        if (typeof global.showToast === "function") {
          global.showToast(isEn ? "Link copied to clipboard!" : "تم نسخ الرابط للحافظة!");
        }
      });
    };

    revokeBtn.onclick = async () => {
      if (!currentShareId) return;
      if (!confirm(isEn ? "Are you sure you want to revoke this link immediately?" : "هل أنت متأكد من رغبتك في إبطال هذا الرابط فوراً؟")) return;

      revokeBtn.disabled = true;
      try {
        await global.HealthVibes.ReportsService.revokeReportShareLink(currentShareId);
        resultBox.innerHTML = `
          <div style="color: #ef4444; font-size: 13px; font-weight: 700; text-align: center; padding: 10px;">
            🚫 ${isEn ? "Link successfully revoked. Access has been terminated." : "تم إبطال الرابط بنجاح. تم إلغاء كافة صلاحيات الوصول."}
          </div>
        `;
        if (typeof global.showToast === "function") {
          global.showToast(isEn ? "Share link revoked." : "تم إبطال الرابط بنجاح.");
        }
      } catch (err) {
        if (typeof global.showToast === "function") {
          global.showToast(err.message || "Failed to revoke link.", "error");
        }
        revokeBtn.disabled = false;
      }
    };
  }

  /**
   * Safe HTML escaping fallback.
   * @param {*} value
   * @returns {string}
   */
  function safeEscapeHtml(value) {
    if (typeof global.escapeHtml === "function") {
      return global.escapeHtml(value);
    }
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  /**
   * Renders public authenticity verification view without exposing medical content.
   * Benchmarked to Clinical Report Verification Standards, HIPAA § 164.312(b), and Egyptian Law 151/2020.
   * 
   * @param {HTMLElement} container DOM element to render the verification view into.
   * @param {string} reportRef The unique report reference (e.g. "HV-REP-9921").
   * @param {object} [options]
   * @param {string} [options.hash] Cryptographic signature hash from the QR code.
   * @param {'ar'|'en'} [options.lang] Language override.
   * @param {function} [options.onStateChange] Reactive callback: (state, payload) => void.
   * @param {function} [options.onRetry] Callback triggered when user clicks retry.
   * @returns {Promise<object>} The verification payload data.
   */
  async function renderVerificationView(container, reportRef, options = {}) {
    if (!container) return null;

    const isEn = (options.lang === "en" || (!options.lang && global.currentLanguage === "en"));
    const hash = options.hash || "";

    // 0. Fallback: If no reference was passed (e.g. user arrived at ?screen=verify with no params)
    if (!reportRef || !String(reportRef).trim()) {
      container.innerHTML = `
        <div id="verifySearchCard" class="panel" style="max-width: 620px; margin: 40px auto; padding: 36px 24px; text-align: center; border-radius: 16px; border: 1.5px solid var(--line); background: var(--surface);">
          <div style="font-size: 48px; margin-bottom: 12px;">🛡️</div>
          <h2 style="color: var(--teal); margin: 0 0 10px;">${isEn ? "Public Report Verification Portal" : "بوابة التحقق العام من التقارير الطبية"}</h2>
          <p style="font-size: 14px; color: var(--muted); line-height: 1.6; margin-bottom: 24px;">
            ${isEn
          ? "Scan the QR code on the certified medical report or enter the reference number below to verify authenticity and digital signatures."
          : "امسح كود الـ QR المطبوع على التقرير الطبي المعتمد أو أدخل الرقم المرجعي للتحقق من صحة التوقيع الرقمي والاعتماد الرسمي."}
          </p>

          <form id="verifySearchForm" style="display: flex; flex-direction: column; gap: 14px; max-width: 420px; margin: 0 auto; text-align: ${isEn ? 'left' : 'right'};">
            <div>
              <label for="verifyReportRefInput" style="display: block; font-size: 13px; font-weight: 700; margin-bottom: 6px;">
                ${isEn ? "Report Reference Number:" : "الرقم المرجعي للتقرير:"}
              </label>
              <input type="text" id="verifyReportRefInput" class="input" placeholder="e.g. HV-REP-9921" style="width: 100%; direction: ltr; font-family: monospace; text-transform: uppercase;" required />
            </div>
            <div>
              <label for="verifyReportHashInput" style="display: block; font-size: 12px; color: var(--muted); margin-bottom: 4px;">
                ${isEn ? "Digital Signature Hash (Optional):" : "بصمة التوقيع الرقمي (اختياري):"}
              </label>
              <input type="text" id="verifyReportHashInput" class="input" placeholder="e.g. a4f8c92..." style="width: 100%; direction: ltr; font-family: monospace; font-size: 12px;" />
            </div>
            <button type="submit" id="btnSubmitVerificationRef" class="solid-button" style="margin-top: 8px; justify-content: center; width: 100%;">
              🔍 ${isEn ? "Verify Report Authenticity" : "التحقق من صحة التقرير الآن"}
            </button>
          </form>

          <div style="margin-top: 24px; padding-top: 16px; border-top: 1px dashed var(--line); font-size: 12px; color: var(--muted); line-height: 1.5;">
            ⚖️ ${isEn
          ? "In compliance with Egyptian Law 151/2020 & HIPAA, clinical diagnosis and personal health information (PHI) are strictly isolated and not publicly exposed."
          : "التزاماً بقانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020، يتم حجب التشخيص السريري والبيانات الطبية الحساسة ولا تُعرض في البوابة العامة."}
          </div>
        </div>
      `;

      const searchForm = container.querySelector("#verifySearchForm");
      if (searchForm) {
        searchForm.addEventListener("submit", (e) => {
          e.preventDefault();
          const refInput = container.querySelector("#verifyReportRefInput");
          const hashInput = container.querySelector("#verifyReportHashInput");
          const enteredRef = refInput ? refInput.value.trim() : "";
          const enteredHash = hashInput ? hashInput.value.trim() : "";
          if (enteredRef) {
            renderVerificationView(container, enteredRef, { ...options, hash: enteredHash });
          }
        });
      }

      if (typeof options.onStateChange === "function") {
        options.onStateChange("idle", { reportRef: null });
      }
      return null;
    }

    const cleanRef = String(reportRef).trim();

    // 1. Loading Progress State
    container.innerHTML = `
      <div id="verifyLoadingContainer" class="verify-state-loading" style="padding: 48px 16px; max-width: 620px; margin: 40px auto; text-align: center;" role="status" aria-busy="true">
        <div id="verifyScreenSpinner" class="spinner verify-spinner" style="width: 36px; height: 36px; margin: 0 auto 18px; border-width: 3px;"></div>
        <h3 id="verifyLoadingTitle" style="color: var(--teal); margin: 0 0 8px;">${isEn ? "Verifying Official Digital Authenticity..." : "جاري التحقق من التوقيع الرقمي والاعتماد الرسمي..."}</h3>
        <p id="verifyLoadingSubtext" style="font-size: 13.5px; color: var(--muted); margin: 0;">${isEn ? "Connecting to secure registry and evaluating cryptographic integrity..." : "يتم فحص سجلات الاعتماد الطبي والتحقق من صحة التوقيع المشفر..."}</p>
      </div>
    `;

    if (typeof options.onStateChange === "function") {
      options.onStateChange("loading", { reportRef: cleanRef });
    }

    try {
      const reportService = global.HealthVibes?.ReportsService;
      let data = null;

      if (reportService && typeof reportService.verifyReportAuthenticity === "function") {
        data = await reportService.verifyReportAuthenticity(cleanRef, {
          hash,
          lang: isEn ? "en" : "ar"
        });
      } else {
        // Direct fetch fallback if ReportsService is not mounted
        const params = new URLSearchParams();
        if (hash) params.set("hash", hash);
        params.set("lang", isEn ? "en" : "ar");
        const res = await fetch(`/api/reports/verify/${encodeURIComponent(cleanRef)}?${params.toString()}`);
        data = await res.json();
        data.ok = res.ok;
      }

      // 2. Network Error State
      if (data.status === "network_error" || data.error === "NETWORK_ERROR") {
        container.innerHTML = `
          <div id="verifyNetworkErrorCard" class="panel verify-card-network-error" style="max-width: 600px; margin: 40px auto; padding: 32px 24px; text-align: center; border-radius: 16px; border: 1.5px solid #f59e0b; background: rgba(245, 158, 11, 0.04);">
            <span style="font-size: 48px; display: block; margin-bottom: 12px;">📡</span>
            <div id="verifyNetworkErrorBadge" style="display: inline-block; background: #f59e0b; color: #fff; font-size: 12px; font-weight: 800; padding: 4px 14px; border-radius: 20px; text-transform: uppercase; margin-bottom: 12px;">
              ${isEn ? "Connection Unavailable" : "تعذر الاتصال بالخادم"}
            </div>
            <h2 style="color: #d97706; margin: 0 0 10px;">${isEn ? "Verification Server Connection Error" : "تعذر الاتصال بخادم التحقق من التقارير"}</h2>
            <p id="verifyNetworkErrorMsg" style="font-size: 13.5px; color: var(--ink); line-height: 1.6; margin-bottom: 24px;">
              ${safeEscapeHtml(isEn ? (data.message || "Failed to reach verification endpoint.") : (data.messageAr || data.message || "تعذر الاتصال بخادم التحقق من التقارير. يرجى التحقق من اتصال الإنترنت وإعادة المحاولة."))}
            </p>
            <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
              <button type="button" id="btnRetryReportVerification" class="solid-button" style="min-width: 140px; justify-content: center;">
                🔄 ${isEn ? "Retry Verification" : "إعادة المحاولة"}
              </button>
              <button type="button" class="outline-button" onclick="window.location.href='/'">
                ${isEn ? "Return to Homepage" : "العودة للرئيسية"}
              </button>
            </div>
          </div>
        `;

        const retryBtn = container.querySelector("#btnRetryReportVerification");
        if (retryBtn) {
          retryBtn.addEventListener("click", () => {
            if (typeof options.onRetry === "function") options.onRetry();
            renderVerificationView(container, cleanRef, options);
          });
        }

        if (typeof options.onStateChange === "function") {
          options.onStateChange("network_error", data);
        }
        return data;
      }

      // 3. Tampered / Cryptographic Hash Mismatch State (Egyptian Law 51/1981 & Fraud Prevention)
      if (data.status === "tampered") {
        container.innerHTML = `
          <div id="verifyTamperedCard" class="panel verify-card-tampered" style="max-width: 620px; margin: 40px auto; padding: 32px 24px; text-align: center; border-radius: 16px; border: 2.5px solid #dc2626; background: rgba(220, 38, 38, 0.05);">
            <span style="font-size: 52px; display: block; margin-bottom: 12px;">⚠️</span>
            <div id="verifyTamperedBadge" style="display: inline-block; background: #dc2626; color: #fff; font-size: 12px; font-weight: 800; padding: 5px 16px; border-radius: 20px; text-transform: uppercase; margin-bottom: 14px; letter-spacing: 0.5px;">
              ${isEn ? "Security Alert: Tampered / Integrity Mismatch" : "⚠️ تحذير أمني: فشل التحقق من سلامة التقرير (احتمال تلاعب)"}
            </div>
            <h2 style="color: #b91c1c; margin: 0 0 12px;">${isEn ? "Digital Cryptographic Signature Mismatch" : "فشل التحقق الرقمي من صحة التقرير الطبي"}</h2>
            <p id="verifyTamperedMsg" style="font-size: 14px; color: var(--ink); line-height: 1.6; margin-bottom: 20px;">
              ${safeEscapeHtml(isEn
          ? (data.reason || "The cryptographic signature does not match the official certified document. This document may have been altered or forged after doctor certification.")
          : (data.reasonAr || data.reason || "التوقيع الرقمي المشفر لهذا التقرير غير مطابق للوثيقة الأصلية المعتمدة الصادرة من الطبيب المعالج والمركز الطبي. يُرجى الحذر من الاعتماد على هذا التقرير لاحتمال تعرضه للتعديل أو التزوير بعد الاعتماد."))}
            </p>

            <div style="background: var(--surface); border: 1px solid #f87171; border-radius: 12px; padding: 16px; text-align: ${isEn ? 'left' : 'right'}; font-size: 13px; margin-bottom: 20px;">
              <div style="margin-bottom: 8px;">
                <span style="color: var(--muted);">${isEn ? "Report Reference:" : "الرقم المرجعي:"}</span>
                <strong id="verifyReportRefVal" style="margin-inline-start: 6px; font-family: monospace; color: #b91c1c;">${safeEscapeHtml(data.reportRef || cleanRef)}</strong>
              </div>
              <div style="margin-bottom: 8px;">
                <span style="color: var(--muted);">${isEn ? "Integrity Status:" : "حالة السلامة الرقمية:"}</span>
                <strong style="margin-inline-start: 6px; color: #dc2626;">${isEn ? "CRYPTOGRAPHIC_MISMATCH (INVALID)" : "عدم تطابق التوقيع الرقمي (غير معتمد)"}</strong>
              </div>
              <div style="font-size: 12px; color: var(--muted); line-height: 1.5; border-top: 1px dashed var(--line); padding-top: 8px; margin-top: 8px;">
                ⚖️ ${isEn
            ? "Warning: Under Egyptian Medical Practice Law 51/1981 and the Penal Code, forging or tampering with certified medical documentation is a serious criminal offense."
            : "تنبيه قانوني: تعديل أو تزوير التقارير والشهادات الطبية يُعد جريمة جنائية يعاقب عليها القانون بموجب قانون تنظيم مهنة الطب رقم 51 لسنة 1981 وقانون العقوبات المصري."}
              </div>
            </div>

            <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
              <button type="button" id="btnReportFraudAlert" class="solid-button" style="background: #dc2626; border-color: #b91c1c; justify-content: center;" onclick="window.location.href='/#contact'">
                📞 ${isEn ? "Contact Issuing Medical Center" : "التواصل مع المركز الطبي للتحقق"}
              </button>
              <button type="button" class="outline-button" onclick="window.location.href='/'">
                ${isEn ? "Return to Homepage" : "العودة للرئيسية"}
              </button>
            </div>
          </div>
        `;

        if (typeof options.onStateChange === "function") {
          options.onStateChange("tampered", data);
        }
        return data;
      }

      // 4. Not Found (404) State
      if (!data.ok || data.status === "not_found") {
        container.innerHTML = `
          <div id="verifyNotFoundCard" class="panel verify-card-not-found" style="max-width: 600px; margin: 40px auto; padding: 32px 24px; text-align: center; border-radius: 16px; border: 1.5px solid #ef4444; background: rgba(239, 68, 68, 0.03);">
            <span style="font-size: 48px; display: block; margin-bottom: 12px;">🔍</span>
            <div id="verifyNotFoundBadge" style="display: inline-block; background: #6b7280; color: #fff; font-size: 12px; font-weight: 800; padding: 4px 14px; border-radius: 20px; text-transform: uppercase; margin-bottom: 12px;">
              ${isEn ? "Record Not Found" : "غير مسجل في السجل المعتمد"}
            </div>
            <h2 style="color: #dc2626; margin: 0 0 10px;">${isEn ? "Report Reference Not Found" : "لم يتم العثور على التقرير"}</h2>
            <p id="verifyNotFoundMsg" style="font-size: 13.5px; color: var(--muted); line-height: 1.6; margin-bottom: 24px;">
              ${isEn
            ? `No certified clinical record was found matching reference <strong style="font-family: monospace;">${safeEscapeHtml(cleanRef)}</strong> in the official Health Vibe AI registry.`
            : `لم يتم العثور على أي تقرير سريري معتمد يحمل الرقم المرجعي <strong style="font-family: monospace;">${safeEscapeHtml(cleanRef)}</strong> في سجل الاعتماد الرسمي لمنظومة Health Vibe AI.`}
            </p>
            <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
              <button type="button" id="btnSearchAnotherReport" class="solid-button" style="justify-content: center;">
                🔍 ${isEn ? "Search Another Reference" : "البحث برقم مرجعي آخر"}
              </button>
              <button type="button" class="outline-button" onclick="window.location.href='/'">
                ${isEn ? "Return to Homepage" : "العودة للرئيسية"}
              </button>
            </div>
          </div>
        `;

        const searchAnotherBtn = container.querySelector("#btnSearchAnotherReport");
        if (searchAnotherBtn) {
          searchAnotherBtn.addEventListener("click", () => {
            renderVerificationView(container, "", options);
          });
        }

        if (typeof options.onStateChange === "function") {
          options.onStateChange("not_found", data);
        }
        return data;
      }

      // 5. Superseded Revision State
      if (data.status === "superseded") {
        container.innerHTML = `
          <div id="verifySupersededCard" class="panel verify-card-superseded" style="max-width: 620px; margin: 40px auto; padding: 32px 24px; text-align: center; border-radius: 16px; border: 2px solid #3b82f6; background: rgba(59, 130, 246, 0.04);">
            <span style="font-size: 48px; display: block; margin-bottom: 12px;">🔄</span>
            <div id="verifySupersededBadge" style="display: inline-block; background: #2563eb; color: #fff; font-size: 12px; font-weight: 800; padding: 4px 14px; border-radius: 20px; text-transform: uppercase; margin-bottom: 12px;">
              ${isEn ? "Superseded by Newer Revision" : "نسخة مستبدلة بإصدار طبي أحدث"}
            </div>
            <h2 style="color: #1d4ed8; margin: 0 0 10px;">${isEn ? "A Newer Certified Revision Exists" : "يوجد إصدار طبي أحدث ومعتمد لهذا التقرير"}</h2>
            <p id="verifySupersededMsg" style="font-size: 14px; color: var(--ink); line-height: 1.6; margin-bottom: 20px;">
              ${safeEscapeHtml(isEn
          ? (data.supersededNotice || "This version was certified previously, but a newer approved clinical revision has been issued by the attending physician.")
          : (data.supersededNoticeAr || data.supersededNotice || `تم استبدال هذه النسخة (الإصدار #${data.revisionNumber || 1}) بإصدار طبي سريري أحدث ومعتمد من قِبل الطبيب المعالج.`))}
            </p>

            <div style="background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 16px; text-align: ${isEn ? 'left' : 'right'}; font-size: 13px; margin-bottom: 20px; display: flex; flex-direction: column; gap: 8px;">
              <div>
                <span style="color: var(--muted);">${isEn ? "Current Query Ref:" : "الرقم المرجعي الحالي:"}</span>
                <strong id="verifyReportRefVal" style="margin-inline-start: 6px; font-family: monospace;">${safeEscapeHtml(data.reportRef || cleanRef)}</strong>
              </div>
              ${data.newerRevisionRef ? `
              <div>
                <span style="color: var(--muted);">${isEn ? "Newer Approved Revision Ref:" : "الرقم المرجعي للإصدار الأحدث:"}</span>
                <strong id="verifyNewerRevisionRefVal" style="margin-inline-start: 6px; font-family: monospace; color: var(--teal); font-weight: 800;">${safeEscapeHtml(data.newerRevisionRef)}</strong>
              </div>` : ""}
              <div>
                <span style="color: var(--muted);">${isEn ? "Attending Physician:" : "الطبيب المعتمد:"}</span>
                <strong style="margin-inline-start: 6px;">${safeEscapeHtml(data.doctor?.name || "Verified Physician")} (${safeEscapeHtml(data.doctor?.licenseNumber || "")})</strong>
              </div>
              <div>
                <span style="color: var(--muted);">${isEn ? "Issuing Center:" : "المركز الطبي المصدر:"}</span>
                <strong style="margin-inline-start: 6px;">${safeEscapeHtml(data.clinic || "Health Vibe Medical Center")}</strong>
              </div>
            </div>

            <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
              ${data.newerRevisionRef ? `
              <button type="button" id="btnViewNewerRevision" class="solid-button" style="justify-content: center;">
                📑 ${isEn ? "View Newer Certified Revision" : "عرض الإصدار الطبي الأحدث المعتمد"}
              </button>` : ""}
              <button type="button" class="outline-button" onclick="window.location.href='/'">
                ${isEn ? "Return to Homepage" : "العودة للرئيسية"}
              </button>
            </div>
          </div>
        `;

        const viewNewerBtn = container.querySelector("#btnViewNewerRevision");
        if (viewNewerBtn && data.newerRevisionRef) {
          viewNewerBtn.addEventListener("click", () => {
            renderVerificationView(container, data.newerRevisionRef, options);
          });
        }

        if (typeof options.onStateChange === "function") {
          options.onStateChange("superseded", data);
        }
        return data;
      }

      // 6. Withdrawn State
      if (data.status === "withdrawn") {
        container.innerHTML = `
          <div id="verifyWithdrawnCard" class="panel verify-card-withdrawn" style="max-width: 600px; margin: 40px auto; padding: 32px 24px; text-align: center; border-radius: 16px; border: 2px solid #ef4444; background: rgba(239, 68, 68, 0.04);">
            <span style="font-size: 48px; display: block; margin-bottom: 12px;">🚫</span>
            <div id="verifyWithdrawnBadge" style="display: inline-block; background: #ef4444; color: #fff; font-size: 12px; font-weight: 800; padding: 4px 14px; border-radius: 20px; text-transform: uppercase; margin-bottom: 12px;">
              ${isEn ? "Formally Withdrawn" : "تقرير مسحوب وملغى رسمياً"}
            </div>
            <h2 style="color: #dc2626; margin: 0 0 10px;">${isEn ? "Official Report Has Been Withdrawn" : "تم سحب هذا التقرير الطبي رسمياً"}</h2>
            <p id="verifyWithdrawnMsg" style="font-size: 14px; color: var(--ink); line-height: 1.6; margin-bottom: 16px;">
              ${isEn
            ? "This medical assessment was previously certified, but has been formally retracted and invalidated by the attending physician. It is medically void and non-actionable."
            : "هذا التقرير تم اعتماده سابقاً، ولكن قام الطبيب المعالج بسحبه رسمياً وإلغاء صلاحيته السريرية. هذا التقرير لاغٍ طبياً ولا يجوز صرف أدوية أو اتخاذ قرارات سريرية بناءً عليه."}
            </p>

            <div style="background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 16px; text-align: ${isEn ? 'left' : 'right'}; font-size: 13px; margin-bottom: 20px; display: flex; flex-direction: column; gap: 8px;">
              <div>
                <span style="color: var(--muted);">${isEn ? "Report Ref:" : "الرقم المرجعي:"}</span>
                <strong id="verifyReportRefVal" style="margin-inline-start: 6px; font-family: monospace;">${safeEscapeHtml(data.reportRef || cleanRef)}</strong>
              </div>
              <div>
                <span style="color: var(--muted);">${isEn ? "Withdrawal Reason:" : "سبب السحب السريري:"}</span>
                <strong id="verifyWithdrawalReasonVal" style="margin-inline-start: 6px; color: #dc2626;">${safeEscapeHtml(data.withdrawalReason || "Clinical update required")}</strong>
              </div>
              <div>
                <span style="color: var(--muted);">${isEn ? "Withdrawn At:" : "تاريخ السحب:"}</span>
                <strong id="verifyWithdrawnAtVal" style="margin-inline-start: 6px;">${data.withdrawnAt ? new Date(data.withdrawnAt).toLocaleString(isEn ? "en-US" : "ar-EG") : "N/A"}</strong>
              </div>
              <div>
                <span style="color: var(--muted);">${isEn ? "Attending Doctor:" : "الطبيب المعتمد:"}</span>
                <strong style="margin-inline-start: 6px;">${safeEscapeHtml(data.doctor?.name || "Verified Physician")} (${safeEscapeHtml(data.doctor?.licenseNumber || "")})</strong>
              </div>
              <div>
                <span style="color: var(--muted);">${isEn ? "Issuing Center:" : "المركز الطبي المصدر:"}</span>
                <strong style="margin-inline-start: 6px;">${safeEscapeHtml(data.clinic || "Health Vibe Medical Center")}</strong>
              </div>
            </div>

            <div id="verifyPrivacyNotice" style="font-size: var(--font-size-label, 12px); color: var(--muted); line-height: 1.5; border-top: 1px dashed var(--line); padding-top: 14px;">
              🛡️ ${safeEscapeHtml(data.medicalPrivacyNotice || (isEn ? "In accordance with Egyptian Law 151/2020, sensitive medical details are omitted from public verification." : "التزاماً بقانون حماية البيانات الشخصية رقم 151 لسنة 2020، يتم حجب البيانات الطبية والسريرية من العرض العام."))}
            </div>
          </div>
        `;

        if (typeof options.onStateChange === "function") {
          options.onStateChange("withdrawn", data);
        }
        return data;
      }

      // 7. Valid and Certified Authenticity Badge
      container.innerHTML = `
        <div id="verifyValidCard" class="panel verify-card-valid" style="max-width: 620px; margin: 40px auto; padding: 32px 24px; text-align: center; border-radius: 16px; border: 2px solid #16a34a; background: rgba(22, 163, 74, 0.03);">
          <span style="font-size: 48px; display: block; margin-bottom: 12px;">✅</span>
          <div id="verifyValidBadge" style="display: inline-block; background: #16a34a; color: #fff; font-size: 12px; font-weight: 800; padding: 4px 14px; border-radius: 20px; text-transform: uppercase; margin-bottom: 12px;">
            ${isEn ? "Certified Official Report" : "تقرير طبي معتمد رسمياً"}
          </div>
          <h2 style="color: #15803d; margin: 0 0 10px;">${isEn ? "Authenticity Verified & Valid" : "تم التحقق من صحة التقرير وتوثيق الاعتماد"}</h2>
          <p id="verifyAuthenticityStmt" style="font-size: 13.5px; color: var(--ink); line-height: 1.6; margin-bottom: 20px;">
            ${safeEscapeHtml(data.authenticityStatement || (isEn ? "This record was digitally verified." : "تم التحقق من صحة هذا السجل ومطابقة التوقيع الرقمي مع السجل السريري المعتمد."))}
          </p>

          <div id="verifyDetailsGrid" style="background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 18px; text-align: ${isEn ? 'left' : 'right'}; font-size: 13px; margin-bottom: 20px; display: flex; flex-direction: column; gap: 8px;">
            <div>
              <span style="color: var(--muted);">${isEn ? "Report Reference:" : "الرقم المرجعي للتقرير:"}</span>
              <strong id="verifyReportRefVal" style="margin-inline-start: 6px; font-family: monospace;">${safeEscapeHtml(data.reportRef || cleanRef)}</strong>
            </div>
            <div>
              <span style="color: var(--muted);">${isEn ? "Attending Physician:" : "الطبيب المعتمد:"}</span>
              <strong id="verifyDoctorNameVal" style="margin-inline-start: 6px; color: var(--teal);">${safeEscapeHtml(data.doctor?.name || "Verified Physician")}</strong>
            </div>
            <div>
              <span style="color: var(--muted);">${isEn ? "Specialty & Syndicate License:" : "التخصص وترخيص النقابة:"}</span>
              <strong id="verifyDoctorLicenseVal" style="margin-inline-start: 6px;">${safeEscapeHtml(data.doctor?.specialty || "Pulmonology")} • ${safeEscapeHtml(data.doctor?.licenseNumber || "")}</strong>
            </div>
            <div>
              <span style="color: var(--muted);">${isEn ? "Issuing Medical Center:" : "المركز الطبي المصدر:"}</span>
              <strong id="verifyClinicNameVal" style="margin-inline-start: 6px;">${safeEscapeHtml(data.clinic || "Health Vibe Medical Center")}</strong>
            </div>
            <div>
              <span style="color: var(--muted);">${isEn ? "Approval Timestamp:" : "تاريخ وتوقيت الاعتماد:"}</span>
              <strong id="verifyIssueDateVal" style="margin-inline-start: 6px;">${data.issuedAt ? new Date(data.issuedAt).toLocaleString(isEn ? "en-US" : "ar-EG") : "N/A"}</strong>
            </div>
            <div style="font-family: monospace; font-size: var(--font-size-label, 12px); color: var(--muted); border-top: 1px solid var(--line); padding-top: 8px; margin-top: 4px; word-break: break-all;">
              <span style="font-weight: 700; color: var(--ink);">${isEn ? "Digital Signature (HMAC-SHA256):" : "البصمة الرقمية المشفرة (HMAC-SHA256):"}</span>
              <div id="verifySignatureHashVal" style="margin-top: 3px; color: var(--teal);">${safeEscapeHtml(data.digitalSignature?.hash || "")}</div>
            </div>
            <div id="verifyCryptoVerifiedBadge" style="display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: #16a34a; font-weight: 700; margin-top: 4px;">
              <span>🔒</span>
              <span>${isEn ? "Cryptographic Signature Verified & Match Certified" : "بصمة التوقيع الرقمي مطابقة ومعتمدة في السجل المشفر"}</span>
            </div>
          </div>

          <div id="verifyPrivacyNotice" style="font-size: var(--font-size-label, 12px); color: var(--muted); line-height: 1.5; border-top: 1px dashed var(--line); padding-top: 14px;">
            🛡️ ${safeEscapeHtml(data.medicalPrivacyNotice || (isEn ? "In accordance with Egyptian Law 151/2020, clinical diagnosis and PHI are protected and omitted from public verification." : "التزاماً بقانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020، يتم حجب التشخيص السريري والأعراض وقيم العلامات الحيوية من العرض العام حفاظاً على الخصوصية والسرية الطبية للمريض."))}
          </div>
        </div>
      `;

      if (typeof options.onStateChange === "function") {
        options.onStateChange("valid", data);
      }
      return data;
    } catch (err) {
      container.innerHTML = `
        <div id="verifyNetworkErrorCard" class="panel verify-card-network-error" style="max-width: 500px; margin: 40px auto; padding: 24px; text-align: center; border-radius: 16px; border: 1.5px solid #ef4444;">
          <span style="font-size: 36px; display: block; margin-bottom: 8px;">⚠️</span>
          <h4 style="color: #dc2626; margin: 0 0 8px;">${isEn ? "Verification Service Temporarily Unavailable" : "خدمة التحقق غير متاحة مؤقتاً"}</h4>
          <p id="verifyNetworkErrorMsg" style="font-size: 13px; color: var(--muted); margin-bottom: 18px;">${safeEscapeHtml(err.message || "Failed to process verification query.")}</p>
          <button type="button" id="btnRetryReportVerification" class="solid-button" style="margin: 0 auto; justify-content: center;">
            🔄 ${isEn ? "Retry Verification" : "إعادة المحاولة"}
          </button>
        </div>
      `;

      const retryBtn = container.querySelector("#btnRetryReportVerification");
      if (retryBtn) {
        retryBtn.addEventListener("click", () => {
          if (typeof options.onRetry === "function") options.onRetry();
          renderVerificationView(container, cleanRef, options);
        });
      }

      if (typeof options.onStateChange === "function") {
        options.onStateChange("network_error", { error: err.message, status: "network_error" });
      }
      return { ok: false, status: "network_error", error: err.message };
    }
  }

  const ReportsUI = {
    triggerPrintReport,
    exportReportToPdf,
    renderReportSecurityBadge,
    openShareReportModal,
    renderVerificationView
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.ReportsUI = ReportsUI;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = ReportsUI;
  }
})(typeof window !== "undefined" ? window : globalThis);
