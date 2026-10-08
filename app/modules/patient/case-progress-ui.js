/**
 * Health Vibe AI - Patient-Facing Case Progress UI Component
 *
 * Renders an authoritative, responsive, bilingual (Arabic RTL / English LTR)
 * case progress view based on persisted workflow events.
 */

(function (global) {
  "use strict";

  const escapeHtml = (str) => {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  };

  /**
   * Formats an ISO timestamp or date into localized string with actual time.
   */
  function formatActualTimestamp(isoString, isEn = false) {
    if (!isoString) return isEn ? "Not recorded" : "غير مسجل";
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return String(isoString);
      return d.toLocaleString(isEn ? "en-US" : "ar-EG", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
      });
    } catch (e) {
      return String(isoString);
    }
  }

  /**
   * Formats relative elapsed time without invented countdowns.
   */
  function formatElapsedTime(isoString, isEn = false) {
    if (!isoString) return "";
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return "";
      const diffMs = Math.max(0, Date.now() - d.getTime());
      const mins = Math.floor(diffMs / 60000);
      if (mins < 1) return isEn ? "Just now" : "الآن";
      if (mins < 60) return isEn ? `${mins}m ago` : `منذ ${mins} دقيقة`;
      const hours = Math.floor(mins / 60);
      const remMins = mins % 60;
      if (hours < 24) {
        return isEn ? `${hours}h ${remMins}m ago` : `منذ ${hours} س و ${remMins} د`;
      }
      const days = Math.floor(hours / 24);
      return isEn ? `${days}d ago` : `منذ ${days} يوم`;
    } catch (e) {
      return "";
    }
  }

  /**
   * Gets visual status token details for canonical states.
   */
  function getStateVisuals(state, isEn = false) {
    const map = {
      unassigned: {
        pillClass: "hv-progress-pill-unassigned",
        icon: "⏳",
        labelAr: "في قائمة الفرز (غير مسند بعد)",
        labelEn: "In Triage Queue (Unassigned)",
        color: "#6366f1",
        bg: "rgba(99, 102, 241, 0.1)"
      },
      awaiting_review: {
        pillClass: "hv-progress-pill-review",
        icon: "🔍",
        labelAr: "قيد الفحص السريري من الطبيب",
        labelEn: "Under Physician Review",
        color: "#0ea5a4",
        bg: "rgba(14, 165, 164, 0.1)"
      },
      information_requested: {
        pillClass: "hv-progress-pill-info-req",
        icon: "❓",
        labelAr: "مطلوب إجراء / بيانات إضافية",
        labelEn: "Action Required / Info Requested",
        color: "#ea580c",
        bg: "rgba(234, 88, 12, 0.12)"
      },
      handed_over: {
        pillClass: "hv-progress-pill-handover",
        icon: "🔄",
        labelAr: "تم تسليم / نقل الرعاية",
        labelEn: "Handed Over / Transferred",
        color: "#8b5cf6",
        bg: "rgba(139, 92, 246, 0.1)"
      },
      approved: {
        pillClass: "hv-progress-pill-approved",
        icon: "✅",
        labelAr: "معتمد سريرياً وجاهز",
        labelEn: "Approved & Certified",
        color: "#16a34a",
        bg: "rgba(22, 163, 74, 0.12)"
      },
      closed: {
        pillClass: "hv-progress-pill-closed",
        icon: "🔒",
        labelAr: "مكتمل ومغلق",
        labelEn: "Consultation Closed",
        color: "#64748b",
        bg: "rgba(100, 116, 139, 0.12)"
      },
      escalated: {
        pillClass: "hv-progress-pill-escalated",
        icon: "🚨",
        labelAr: "تصعيد سريري عاجل",
        labelEn: "Urgent Escalation",
        color: "#dc2626",
        bg: "rgba(220, 38, 38, 0.12)"
      }
    };
    return map[state] || map.awaiting_review;
  }

  /**
   * Generates the complete HTML representation for the Case Progress View.
   * @param {Object} progress - Evaluated case progress model.
   * @param {Object} [options] - Options (isEn, showReplyForm, standalone).
   * @returns {string} HTML markup
   */
  function renderCaseProgressHTML(progress, options = {}) {
    if (!progress) return "";
    const isEn = Boolean(options.isEn);
    const visuals = getStateVisuals(progress.canonicalState, isEn);
    const stateLabel = isEn ? visuals.labelEn : visuals.labelAr;
    const careTeam = progress.careTeam || {};
    const nextAction = progress.nextAction || {};
    const stages = progress.stages || [];
    const events = progress.workflowEvents || [];
    const delay = progress.delayNotice || {};

    const submittedDateFormatted = formatActualTimestamp(progress.submittedAt, isEn);
    const submittedTimeFormatted = submittedDateFormatted;
    const submittedElapsed = formatElapsedTime(progress.submittedAt, isEn);

    // ─────────────────────────────────────────────────────────────────────────
    // 1. Critical Emergency Saturation Callout
    // ─────────────────────────────────────────────────────────────────────────
    let emergencyAlertHtml = "";
    if (progress.isCriticalO2) {
      emergencyAlertHtml = `
        <div class="hv-progress-emergency-alert" role="alert">
          <div class="hv-alert-icon">🚨</div>
          <div class="hv-alert-body">
            <strong>${isEn ? "Urgent Respiratory Warning: Low Oxygen Level" : "تنبيه سريري حرج: انخفاض حاد في نسبة الأكسجين"}</strong>
            <p>
              ${isEn
                ? `Recorded SpO2 (${progress.oxygenLevel}%) is critically low. If you experience severe breathlessness or blue lips, do not wait; call Emergency immediately.`
                : `نسبة تشبع الأكسجين المسجلة (${progress.oxygenLevel}%) منخفضة بصورة تستوجب الرعاية العاجلة. إذا كنت تعاني من ضيق تنفس حاد اتصل بالإسعاف فوراً.`}
            </p>
            <div class="hv-alert-actions">
              <a href="tel:123" class="hv-emergency-call-btn">
                <span>📞</span> <span>${isEn ? "Call Emergency (123)" : "اتصال بالإسعاف (123)"}</span>
              </a>
            </div>
          </div>
        </div>
      `;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 2. Escalation & External Handover Differentiation Banner
    // ─────────────────────────────────────────────────────────────────────────
    let escalationBannerHtml = "";
    if (progress.isConfirmedExternalHandover && progress.escalationDetails) {
      const ack = progress.escalationDetails.recordedAcknowledgment || {};
      const ackTimeFormatted = formatActualTimestamp(ack.acknowledgedAt || progress.escalationDetails.dispatchedAt, isEn);
      escalationBannerHtml = `
        <div class="hv-handover-card hv-handover-confirmed">
          <div class="hv-card-badge-row">
            <span class="hv-handover-badge confirmed">
              <span>🚑</span> ${isEn ? "Confirmed External Handover" : "تحويل خارجي مؤكد ومستلم سريرياً"}
            </span>
            <span class="hv-handover-timestamp">${ackTimeFormatted}</span>
          </div>
          <div class="hv-handover-content">
            <h4>${isEn ? "Care Successfully Transferred to External Services" : "تم تأكيد استلام الحالة لدى جهة الرعاية الخارجية"}</h4>
            <p>
              ${isEn
                ? `Authoritative clinical acknowledgment recorded by <strong>${escapeHtml(ack.acknowledgedByName || "Paramedic / ER Unit")}</strong> via ${escapeHtml(ack.ackMethod || "digital dispatch receipt")}.`
                : `تم تسجيل توثيق استلام الحالة رسمياً بواسطة <strong>${escapeHtml(ack.acknowledgedByName || "فريق الإسعاف والطوارئ")}</strong> عبر ${escapeHtml(ack.ackMethod || "إشعار التنسيق الميداني")}.`}
            </p>
            ${ack.ackReferenceId ? `<div class="hv-handover-meta"><code>REF: ${escapeHtml(ack.ackReferenceId)}</code></div>` : ""}
          </div>
        </div>
      `;
    } else if (progress.isExternalHandover && !progress.isConfirmedExternalHandover && progress.escalationDetails) {
      const dispTimeFormatted = formatActualTimestamp(progress.escalationDetails.dispatchedAt, isEn);
      escalationBannerHtml = `
        <div class="hv-handover-card hv-handover-pending">
          <div class="hv-card-badge-row">
            <span class="hv-handover-badge pending">
              <span>⏳</span> ${isEn ? "External Handover Dispatched (Pending Confirmation)" : "تحويل خارجي قيد الإرسال (بانتظار التأكيد)"}
            </span>
            <span class="hv-handover-timestamp">${dispTimeFormatted}</span>
          </div>
          <div class="hv-handover-content">
            <h4>${isEn ? "Dispatch in Progress - Awaiting Recipient Confirmation" : "جاري إبلاغ جهة الطوارئ - بانتظار إفادة الاستلام"}</h4>
            <p>
              ${isEn
                ? `Emergency dispatch alert has been sent. In strict accordance with medical safety rules, receipt is not claimed until authoritatively acknowledged by the external team.`
                : `تم إرسال بلاغ الطوارئ للجهة المعنية. التزاماً بالمعايير الطبية لا ندّعي اكتمال الاستلام حتى تسجيل إفادة تأكيد موثقة من الفريق المستلم.`}
            </p>
          </div>
        </div>
      `;
    } else if (progress.isInternalEscalation && progress.escalationDetails) {
      const escTimeFormatted = formatActualTimestamp(progress.escalationDetails.dispatchedAt, isEn);
      escalationBannerHtml = `
        <div class="hv-escalation-card">
          <div class="hv-card-badge-row">
            <span class="hv-escalation-badge">
              <span>🚨</span> ${isEn ? `Internal Escalation (${progress.escalationDetails.severity})` : `تصعيد سريري داخلي (${progress.escalationDetails.severity})`}
            </span>
            <span class="hv-escalation-timestamp">${escTimeFormatted}</span>
          </div>
          <div class="hv-escalation-content">
            <h4>${isEn ? "Priority Review by Senior Clinical Specialist Pool" : "فحص سريري عاجل من الفريق الاستشاري المتقدم"}</h4>
            <p>
              <strong>${isEn ? "Clinical Justification: " : "المبرر السريري: "}</strong>
              ${escapeHtml(progress.escalationDetails.reason)}
            </p>
            <div class="hv-escalation-meta">
              <span>👨‍⚕️ ${isEn ? "Originating Physician: " : "الطبيب القائم بالتصعيد: "} ${escapeHtml(progress.escalationDetails.originatingDoctorName)}</span>
            </div>
          </div>
        </div>
      `;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 3. 5-Stage Visual Stepper Pipeline
    // ─────────────────────────────────────────────────────────────────────────
    const stagesHtml = stages.map((stg) => {
      const isDone = stg.status === "completed";
      const isCurrent = stg.status === "current";
      const icon = isDone ? "✓" : (isCurrent ? "⏳" : stg.order);
      const title = isEn ? stg.titleEn : stg.titleAr;
      const desc = isEn ? stg.descriptionEn : stg.descriptionAr;
      const compTime = stg.completedAt ? formatActualTimestamp(stg.completedAt, isEn) : "";

      let statusBadgeText = isEn ? "Upcoming" : "قادم";
      if (isDone) statusBadgeText = isEn ? "Completed" : "مكتمل";
      if (isCurrent) statusBadgeText = isEn ? "In Progress" : "قيد التنفيذ";

      return `
        <div class="hv-stage-col ${stg.status}" data-stage-id="${stg.id}">
          <div class="hv-stage-node">
            <span class="hv-stage-icon">${icon}</span>
            <div class="hv-stage-line"></div>
          </div>
          <div class="hv-stage-details">
            <div class="hv-stage-header">
              <span class="hv-stage-pill ${stg.status}">${statusBadgeText}</span>
              ${compTime ? `<span class="hv-stage-time">${compTime}</span>` : ""}
            </div>
            <strong class="hv-stage-title">${escapeHtml(title)}</strong>
            <p class="hv-stage-desc">${escapeHtml(desc)}</p>
          </div>
        </div>
      `;
    }).join("");

    // ─────────────────────────────────────────────────────────────────────────
    // 4. Responsible Care Team Card
    // ─────────────────────────────────────────────────────────────────────────
    const careTeamTitle = isEn ? (careTeam.titleEn || "Care Team") : (careTeam.titleAr || "فريق الرعاية");
    const providerName = isEn ? (careTeam.providerNameEn || careTeam.providerName) : careTeam.providerName;
    const specialty = isEn ? (careTeam.specialtyEn || careTeam.specialtyAr) : careTeam.specialtyAr;
    const clinicName = careTeam.clinicName || "";
    const careNotes = isEn ? careTeam.notesEn : careTeam.notesAr;

    const careTeamCardHtml = `
      <div class="hv-progress-card hv-care-team-card">
        <div class="hv-card-head">
          <div class="hv-card-title-icon">🩺</div>
          <div>
            <h4 class="hv-card-title">${escapeHtml(careTeamTitle)}</h4>
            <span class="hv-card-subtitle">${careTeam.available ? (isEn ? "Designated Clinical Supervisor" : "المشرف السريري المعتمد") : (isEn ? "Clinical Triage Queue" : "مسار الفرز الطبي")}</span>
          </div>
        </div>
        <div class="hv-care-team-body">
          <div class="hv-care-provider-info">
            <div class="hv-provider-avatar">${careTeam.available ? "👨‍⚕️" : "🏥"}</div>
            <div>
              <strong class="hv-provider-name">${escapeHtml(providerName)}</strong>
              ${specialty ? `<div class="hv-provider-specialty">${escapeHtml(specialty)}</div>` : ""}
              ${clinicName ? `<div class="hv-provider-clinic">🏥 ${escapeHtml(clinicName)}</div>` : ""}
            </div>
          </div>
          ${careNotes ? `<p class="hv-care-notes">${escapeHtml(careNotes)}</p>` : ""}
        </div>
      </div>
    `;

    // ─────────────────────────────────────────────────────────────────────────
    // 5. Patient's Next Required Action Card
    // ─────────────────────────────────────────────────────────────────────────
    const actionTitle = isEn ? nextAction.titleEn : nextAction.titleAr;
    const actionBadge = isEn ? nextAction.badgeEn : nextAction.badgeAr;
    const actionInstructions = isEn ? nextAction.instructionsEn : nextAction.instructionsAr;

    let interactiveActionControls = "";
    if (nextAction.actionRequired && nextAction.type === "provide_information") {
      interactiveActionControls = `
        <div class="hv-action-reply-panel" id="caseProgressReplyPanel">
          <label for="hvProgressReplyInput" class="hv-field-label">
            ✍️ ${isEn ? "Your reply or symptom clarification:" : "إجابتك أو توضيحاتك للطبيب:"}
          </label>
          <textarea id="hvProgressReplyInput" class="hv-form-textarea" placeholder="${isEn ? "Describe your symptoms, latest test readings, or doctor answers..." : "اكتب إجابتك، أو آخر قراءة لأعراضك ونسبة الأكسجين..."}"></textarea>
          
          <div class="hv-action-reply-row">
            <div class="hv-input-group">
              <label for="hvProgressNewO2">${isEn ? "Updated SpO2 (%):" : "نسبة أكسجين محدثة (%):"}</label>
              <input type="number" id="hvProgressNewO2" min="50" max="100" placeholder="${progress.oxygenLevel || 98}" class="hv-form-number" />
            </div>
            <button type="button" class="hv-btn-primary" onclick="submitCaseProgressInformation('${progress.caseId}')">
              <span>📤</span> ${isEn ? "Send Reply to Physician" : "إرسال الرد للطبيب المعالج"}
            </button>
          </div>
        </div>
      `;
    } else if (progress.canonicalState === "approved") {
      interactiveActionControls = `
        <div class="hv-action-btn-row">
          <button type="button" class="hv-btn-success" onclick="openCaseReport('${progress.caseId}')">
            <span>📄</span> ${isEn ? "View Certified Medical Report" : "عرض التقرير الطبي المعتمد"}
          </button>
        </div>
      `;
    } else if (progress.canonicalState === "closed") {
      interactiveActionControls = `
        <div class="hv-action-btn-row">
          <button type="button" class="hv-btn-outline" onclick="showScreen('assessment')">
            <span>🫁</span> ${isEn ? "Start New Assessment" : "بدء فحص تنفسي جديد"}
          </button>
        </div>
      `;
    }

    const nextActionCardHtml = `
      <div class="hv-progress-card hv-next-action-card ${nextAction.actionRequired ? 'action-needed' : ''}">
        <div class="hv-card-head">
          <div class="hv-card-title-icon">${nextAction.actionRequired ? '⚡' : '📌'}</div>
          <div>
            <span class="hv-action-badge ${nextAction.actionRequired ? 'needed' : 'info'}">${escapeHtml(actionBadge)}</span>
            <h4 class="hv-card-title">${escapeHtml(actionTitle)}</h4>
          </div>
        </div>
        <p class="hv-action-instructions">${escapeHtml(actionInstructions)}</p>
        ${interactiveActionControls}
      </div>
    `;

    // ─────────────────────────────────────────────────────────────────────────
    // 6. Transparent Delay Notice (Without Simulated Countdowns)
    // ─────────────────────────────────────────────────────────────────────────
    const delayNoticeHtml = `
      <div class="hv-progress-card hv-delay-transparency-card">
        <div class="hv-delay-head">
          <span class="hv-delay-icon">ℹ️</span>
          <strong>${isEn ? delay.titleEn : delay.titleAr}</strong>
        </div>
        <p class="hv-delay-text">${isEn ? delay.noticeEn : delay.noticeAr}</p>
        <div class="hv-delay-warning">${isEn ? delay.safetyWarningEn : delay.safetyWarningAr}</div>
      </div>
    `;

    // ─────────────────────────────────────────────────────────────────────────
    // 7. Persisted Workflow Events Audit Trail
    // ─────────────────────────────────────────────────────────────────────────
    const eventsHtml = events.map((evt, idx) => {
      const eTitle = isEn ? evt.titleEn : evt.titleAr;
      const eDesc = isEn ? evt.descriptionEn : evt.descriptionAr;
      const eTime = formatActualTimestamp(evt.timestamp, isEn);
      const eElapsed = formatElapsedTime(evt.timestamp, isEn);
      const actorName = evt.actor?.name || "";

      return `
        <div class="hv-event-item" data-event-type="${evt.type}">
          <div class="hv-event-bullet"></div>
          <div class="hv-event-content">
            <div class="hv-event-header">
              <strong class="hv-event-title">${escapeHtml(eTitle)}</strong>
              <span class="hv-event-time" title="${eTime}">${eTime} ${eElapsed ? `(${eElapsed})` : ""}</span>
            </div>
            <p class="hv-event-desc">${escapeHtml(eDesc)}</p>
            ${actorName ? `<span class="hv-event-actor">👤 ${escapeHtml(actorName)}</span>` : ""}
          </div>
        </div>
      `;
    }).join("");

    const auditTrailHtml = `
      <details class="hv-progress-events-details" ${events.length <= 3 ? "open" : ""}>
        <summary class="hv-events-summary">
          <span>📜 ${isEn ? "Persisted Workflow Events Audit Trail" : "سجل أحداث سير العمل الموثقة (Audit Trail)"}</span>
          <span class="hv-events-count">${events.length} ${isEn ? "events" : "أحداث"}</span>
        </summary>
        <div class="hv-events-timeline">
          ${eventsHtml || `<div class="hv-empty-events">${isEn ? "No workflow events recorded yet." : "لا توجد أحداث مسجلة بعد."}</div>`}
        </div>
      </details>
    `;

    // ─────────────────────────────────────────────────────────────────────────
    // Assemble Master Layout (Responsive Arabic / English)
    // ─────────────────────────────────────────────────────────────────────────
    return `
      <div class="hv-case-progress-view ${isEn ? 'lang-en' : 'lang-ar'}" id="caseProgressView-${progress.caseId}">
        <!-- Top Status Banner -->
        <header class="hv-progress-header">
          <div class="hv-header-main">
            <div class="hv-header-meta">
              <span class="hv-case-ref">#${escapeHtml(progress.caseId.slice(-8).toUpperCase())}</span>
              ${progress.priority ? `<span class="hv-priority-badge priority-${progress.priority}">${isEn ? progress.priority.toUpperCase() : (progress.priority === 'urgent' ? 'عاجل' : 'عادي')}</span>` : ""}
              ${progress.oxygenLevel ? `<span class="hv-o2-badge">SpO2: ${escapeHtml(progress.oxygenLevel)}%</span>` : ""}
            </div>
            <h2 class="hv-progress-headline">
              ${isEn ? "Clinical Case Progress & Care Trajectory" : "مسار تقدم الحالة والمتابعة السريرية"}
            </h2>
            <div class="hv-header-sub">
              <span class="hv-primary-state-pill" style="color: ${visuals.color}; background: ${visuals.bg}; border: 1px solid ${visuals.color}33;">
                <span>${visuals.icon}</span> <strong>${stateLabel}</strong>
              </span>
              ${submittedTimeFormatted ? `<span class="hv-submitted-time">⏱️ ${isEn ? "Submitted: " : "تاريخ الإرسال: "}${submittedTimeFormatted} ${submittedElapsed ? `(${submittedElapsed})` : ""}</span>` : ""}
            </div>
          </div>
        </header>

        ${emergencyAlertHtml}
        ${escalationBannerHtml}

        <!-- 5-Stage Stepper -->
        <div class="hv-stepper-container">
          <h3 class="hv-section-title">${isEn ? "Case Progression Stages" : "مراحل سير الحالة السريرية"}</h3>
          <div class="hv-stages-stepper">
            ${stagesHtml}
          </div>
        </div>

        <!-- 2-Column Responsive Grid: Care Team & Next Action -->
        <div class="hv-progress-grid">
          ${careTeamCardHtml}
          ${nextActionCardHtml}
        </div>

        <!-- Delay Explanation & Safety Notice -->
        ${delayNoticeHtml}

        <!-- Persisted Workflow Events -->
        ${auditTrailHtml}
      </div>
    `;
  }

  /**
   * Renders the case progress view into a target DOM container.
   * @param {HTMLElement|string} target
   * @param {Object} caseOrProgress
   * @param {Object} [options]
   */
  async function renderCaseProgressView(target, caseOrProgress, options = {}) {
    const container = typeof target === "string" ? document.getElementById(target) : target;
    if (!container) return;

    const isEn = options.isEn !== undefined ? options.isEn : (global.currentLanguage === "en");
    let progress = caseOrProgress;

    // If a raw case object is passed, evaluate it using CaseProgressService
    if (!progress.canonicalState && global.HealthVibes?.CaseProgressService) {
      progress = global.HealthVibes.CaseProgressService.evaluateCaseProgress(caseOrProgress, options);
    }

    container.innerHTML = renderCaseProgressHTML(progress, { ...options, isEn });
  }

  /**
   * Handles submitting patient reply directly from the Case Progress View.
   */
  async function submitCaseProgressInformation(caseId) {
    const isEn = global.currentLanguage === "en";
    const replyInput = document.getElementById("hvProgressReplyInput");
    const o2Input = document.getElementById("hvProgressNewO2");
    const note = replyInput ? replyInput.value.trim() : "";
    const newO2 = o2Input && o2Input.value ? Number(o2Input.value) : null;

    if (!note && !newO2) {
      const msg = isEn ? "Please enter a response or updated measurement." : "يرجى كتابة الرد أو إدخال قياس الأكسجين المحدث.";
      if (typeof global.showToast === "function") global.showToast(msg);
      else alert(msg);
      return;
    }

    const payload = {
      caseId,
      patientNotes: note,
      measurements: newO2 ? [{ type: "oxygenLevel", value: newO2, unit: "%" }] : [],
      updatedAt: new Date().toISOString()
    };

    try {
      if (typeof global.submitPatientMoreInfo === "function") {
        if (replyInput) replyInput.value = note;
        if (o2Input) {
          const legacyO2 = document.getElementById("patientNewO2Input");
          if (legacyO2) legacyO2.value = newO2 || "";
        }
        const legacyText = document.getElementById("patientResponseInput");
        if (legacyText) legacyText.value = note;
        await global.submitPatientMoreInfo(caseId);
      } else if (global.authenticatedFetch) {
        const res = await global.authenticatedFetch(`/api/patient/reply-more-info`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        if (res && res.ok) {
          if (typeof global.showToast === "function") global.showToast(isEn ? "Response sent to doctor." : "تم إرسال الرد للطبيب بنجاح.");
          if (typeof global.renderPatientDashboard === "function") global.renderPatientDashboard();
        }
      }
    } catch (err) {
      console.error("[submitCaseProgressInformation] Error:", err);
      const errText = isEn ? "Failed to send response." : "تعذر إرسال الرد.";
      if (typeof global.showToast === "function") global.showToast(errText);
    }
  }

  // Bind to global for DOM onclick handlers
  global.submitCaseProgressInformation = submitCaseProgressInformation;

  const CaseProgressUI = {
    renderCaseProgressHTML,
    renderCaseProgressView,
    formatActualTimestamp,
    formatElapsedTime,
    getStateVisuals,
    submitCaseProgressInformation
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.CaseProgressUI = CaseProgressUI;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = CaseProgressUI;
  }
})(typeof window !== "undefined" ? window : globalThis);
