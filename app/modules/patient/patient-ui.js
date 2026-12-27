/**
 * Health Vibe AI - Patient UI Module & Explicit State Renderer
 * 
 * Manages patient dashboard rendering, timeline UI items, profile forms,
 * explicit empty/unavailable state cards (never fabricated data),
 * and validated data source displays.
 */

(function (global) {
  "use strict";

  /**
   * Renders patient greeting and hero metrics.
   * @param {object} profile
   * @param {boolean} isEn
   */
  function renderPatientHero(profile = {}, isEn = false) {
    const rawName = profile.name || profile.displayName || (profile.email ? profile.email.split("@")[0] : (isEn ? "Patient" : "مريض"));
    const firstName = String(rawName).split(" ")[0];
    const titleEl = document.getElementById("patientHeroTitle");
    if (titleEl) {
      titleEl.textContent = isEn ? `Welcome, ${firstName}` : `مرحبًا ${firstName}`;
    }
  }

  /**
   * Generates HTML card for a timeline event item.
   * @param {object} item
   * @param {boolean} isEn
   * @returns {string}
   */
  function renderTimelineCard(item, isEn = false) {
    const escape = global.HealthVibes?.Validation?.escapeHtml || (s => String(s ?? ""));
    const type = item.type || "assessment";
    const dateStr = item.date || item.formattedDate || "";
    const title = item.title || "";
    const summary = item.summary || "";
    const doctorName = item.doctorName || "";
    const clinicName = item.clinicName || "";

    const typeIcons = {
      assessment: "🩺",
      appointment: "📅",
      report: "📋",
      notification: "🔔",
      measurement: "📊",
      medication: "💊",
      attachment: "📎"
    };

    return `
      <div class="timeline-item timeline-type-${escape(type)}" data-id="${escape(item.id)}">
        <div class="timeline-badge">${typeIcons[type] || "•"}</div>
        <div class="timeline-content">
          <div class="timeline-header">
            <h4 class="timeline-title">${escape(title)}</h4>
            <span class="timeline-date">${escape(dateStr)}</span>
          </div>
          <p class="timeline-summary">${escape(summary)}</p>
          ${doctorName ? `<div class="timeline-meta"><span>👨‍⚕️ ${escape(doctorName)}</span>${clinicName ? ` • <span>🏥 ${escape(clinicName)}</span>` : ""}</div>` : ""}
        </div>
      </div>
    `;
  }

  /**
   * Generates an accessible, honest empty or unavailable state card.
   * STRICT POLICY: Never displays synthesized, guessed, or fabricated medical records.
   *
   * @param {object} emptyState
   * @param {boolean} isEn
   * @returns {string}
   */
  function renderEmptyStateCard(emptyState = {}, isEn = false) {
    const escape = global.HealthVibes?.Validation?.escapeHtml || (s => String(s ?? ""));
    const icon = emptyState.icon || "ℹ️";
    const title = isEn ? (emptyState.titleEn || "Data Unavailable") : (emptyState.titleAr || "البيانات غير متوفرة");
    const message = isEn ? (emptyState.messageEn || "No records on file.") : (emptyState.messageAr || "لا توجد سجلات مسجلة.");
    const actionText = emptyState.actionText || (emptyState.suggestedAction === "start_assessment"
      ? (isEn ? "Start Assessment" : "بدء التقييم")
      : emptyState.suggestedAction === "book_appointment"
      ? (isEn ? "Book Appointment" : "حجز موعد")
      : emptyState.suggestedAction === "record_measurement"
      ? (isEn ? "Log Measurement" : "تسجيل قياس")
      : emptyState.suggestedAction === "upload_file"
      ? (isEn ? "Upload File" : "رفع ملف")
      : null);
    const actionFn = emptyState.actionOnClick || (emptyState.suggestedAction ? `HealthVibes.PatientUI.handleEmptyStateAction('${escape(emptyState.suggestedAction)}')` : null);

    return `
      <div class="hv-empty-state-card" data-code="${escape(emptyState.code || 'EMPTY_STATE')}" style="padding: 24px; text-align: center; background: var(--card-bg, #ffffff); border: 1px dashed var(--border-color, #e2e8f0); border-radius: 12px; margin: 12px 0;">
        <div class="hv-empty-state-icon" style="font-size: 36px; margin-bottom: 8px;">${icon}</div>
        <h4 class="hv-empty-state-title" style="margin: 0 0 6px 0; font-size: 16px; font-weight: 700; color: var(--text-primary, #1e293b);">${escape(title)}</h4>
        <p class="hv-empty-state-message" style="margin: 0 0 16px 0; font-size: 13px; color: var(--text-secondary, #64748b); line-height: 1.5;">${escape(message)}</p>
        <div class="hv-empty-state-badge" style="display: inline-block; font-size: var(--font-size-label, 12px); padding: 2px 8px; border-radius: 999px; background: rgba(100, 116, 139, 0.1); color: var(--text-secondary, #64748b); margin-bottom: 12px;">
          ${isEn ? "Authentic Clinical Data Only • No Fabricated Placeholders" : "بيانات سريرية حقيقية فقط • خالية من البيانات الافتراضية"}
        </div>
        ${actionText && actionFn ? `
          <div>
            <button type="button" class="solid-button" onclick="${escape(actionFn)}" style="padding: 8px 16px; font-size: 13px; font-weight: 600; cursor: pointer; border-radius: 8px;">
              ${escape(actionText)}
            </button>
          </div>
        ` : ""}
      </div>
    `;
  }

  /**
   * Action handler for empty state button clicks.
   */
  function handleEmptyStateAction(actionKey) {
    if (typeof global.showScreen === "function") {
      if (actionKey === "start_assessment") global.showScreen("assessment");
      else if (actionKey === "book_appointment") global.showScreen("appointments");
      else if (actionKey === "edit_profile") global.showScreen("profile");
      else if (actionKey === "upload_file") global.showScreen("assessment");
      else if (actionKey === "record_measurement") global.showScreen("assessment");
    }
  }

  /**
   * Renders genuine physiological measurements list with provenance tags.
   * @param {Array<object>} measurements
   * @param {boolean} isEn
   * @returns {string}
   */
  function renderMeasurementsList(measurements = [], isEn = false) {
    const escape = global.HealthVibes?.Validation?.escapeHtml || (s => String(s ?? ""));
    if (!Array.isArray(measurements) || measurements.length === 0) {
      return renderEmptyStateCard(global.HealthVibes?.PatientService?.getDataSourceEmptyState("measurements") || {}, isEn);
    }

    return `
      <div class="measurements-grid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px;">
        ${measurements.map(m => {
          const type = m.type || "measurement";
          const val = m.value !== undefined && m.value !== null ? `${m.value} ${m.unit || ''}` : (isEn ? "Not recorded" : "غير مسجل");
          const dateStr = m.recordedAt ? new Date(m.recordedAt).toLocaleString(isEn ? "en-US" : "ar-EG") : "--";
          const src = m.provenance?.source || m.source || "patient_self_reported";
          const srcLabel = src === "device_synced" ? (isEn ? "📱 Device Synced" : "📱 مزامنة جهاز")
            : src === "clinician_measured" ? (isEn ? "👨‍⚕️ Clinician Measured" : "👨‍⚕️ قياس سريري")
            : (isEn ? "📝 Self Reported" : "📝 تسجيل ذاتي");

          return `
            <div class="measurement-card" style="padding: 12px; border: 1px solid var(--border-color, #e2e8f0); border-radius: 8px; background: var(--card-bg, #ffffff);">
              <div style="font-size: 12px; color: var(--text-secondary, #64748b); display: flex; justify-content: space-between;">
                <span>${escape(type.toUpperCase())}</span>
                <span style="font-size: var(--font-size-label, 12px);">${escape(srcLabel)}</span>
              </div>
              <div style="font-size: 20px; font-weight: 700; color: var(--text-primary, #0f172a); margin: 6px 0;">
                ${escape(val)}
              </div>
              <div style="font-size: var(--font-size-label, 12px); color: var(--text-muted, #94a3b8);">
                ⏱️ ${escape(dateStr)}
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  const PatientUI = {
    renderPatientHero,
    renderTimelineCard,
    renderEmptyStateCard,
    handleEmptyStateAction,
    renderMeasurementsList
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.PatientUI = PatientUI;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = PatientUI;
  }
})(typeof window !== "undefined" ? window : globalThis);
