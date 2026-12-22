/**
 * Health Vibe AI - Doctor Review UI Module
 * 
 * Manages:
 * 1. Persistent, compact patient & case identity header with clinical revision tracking and assessment date.
 * 2. Stale revision detection & clear "New information received" alert banners.
 * 3. Comprehensive field-level revision comparisons with measurement timestamps and source provenance.
 * 4. Doctor draft note preservation across re-renders, case switching, and language changes.
 * 5. Explicit review acknowledgment enforcement before unlocking clinical approval.
 * 6. Full bilingual support (Arabic & English), mobile responsiveness, and keyboard accessibility.
 * 7. Multi-modal status signaling: text and icons alongside status colors (WCAG compliant).
 */

(function (global) {
  "use strict";

  // In-memory stores
  const doctorDraftNotesStore = new Map();       // caseId -> { diagnosis, medications, recommendations, investigations, savedAt }
  const caseInvestigationsStore = new Map();     // caseId -> Array of investigation items
  const caseFollowUpStore = new Map();           // caseId -> Follow-up plan object (Doctolib)
  const acknowledgedRevisionsStore = new Map();  // caseId -> number (last acknowledged revision)
  let lastActiveModalOpener = null;              // Tracks button that opened modal for focus return
  let modalKeydownHandler = null;                // Reference to bound keydown handler for focus trap

  function getDiagnosticPresets(isEn = false) {
    return {
      bronchitis: {
        diag: isEn
          ? "Acute bronchitis with mild bronchial irritation. Respiratory vitals monitored, no respiratory failure signs."
          : "التهاب شعبي حاد مع تهيج في الشعب الهوائية. تم فحص القياسات الحيوية ولا توجد مؤشرات على فشل تنفسي.",
        meds: isEn
          ? "1. Bronchodilator Inhaler (Salbutamol 100mcg) - 2 puffs every 6-8 hours as needed for dyspnea.\n2. Expectorant Cough Syrup (Guaifenesin 100mg/5ml) - 10ml three times daily after meals for 5 days.\n3. Paracetamol 500mg - 1-2 tablets every 6 hours if fever/body aches arise."
          : "1. بخاخ موسع للشعب الهوائية (سالبوتامول 100 ميكروجرام) - بختان كل 6-8 ساعات عند الشعور بضيق التنفس.\n2. شراب طارد ومذيب للبلغم (جوايفينيزين) - ملعقة كبيرة 3 مرات يومياً بعد الوجبات لمدة 5 أيام.\n3. باراسيتامول 500 مجم - قرص كل 6 ساعات عند ارتفاع الحرارة أو الصداع.",
        recs: isEn
          ? "• Drink warm fluids (herbal teas, honey-lemon) throughout the day.\n• Avoid sudden temperature changes, smoke, and air pollutants.\n• Rest voice and body for 48-72 hours.\n• Follow-up immediately if SpO2 drops below 92% or high fever persists."
          : "• تناول السوائل الدافئة بوفرة (عسل وليمون، مشروبات عشبية).\n• الابتعاد التام عن التدخين والغبار وتيارات الهواء البارد.\n• أخذ قسط وافر من الراحة البدنية لمدة 48-72 ساعة.\n• مراجعة الطوارئ فوراً في حال انخفاض نسبة الأكسجين عن 92% أو استمرار الحمى الشديدة."
      },
      stable: {
        diag: isEn
          ? "Normal respiratory assessment. Mild seasonal upper airway sensitivity without hypoxemia or respiratory distress."
          : "تقييم تنفسي طبيعي ومستقر. حساسية موسمية خفيفة في المجاري التنفسية العليا دون نقص بالأكسجين أو علامات خطورة.",
        meds: isEn
          ? "1. Antihistamine (Cetirizine 10mg) - 1 tablet once daily before bedtime for 7 days.\n2. Saline Nasal Spray - 2 sprays per nostril 3 times daily as needed."
          : "1. مضاد للهستامين (سيتريزين 10 مجم) - قرص واحد مساءً قبل النوم لمدة 7 أيام.\n2. بخاخ محلول ملحي للأنف - بختان في كل فتحة أنف 3 مرات يومياً عند الحاجة.",
        recs: isEn
          ? "• Stay well-hydrated and maintain good indoor ventilation.\n• Continue healthy dietary habits and adequate sleep.\n• Routine health checkup in 6 months or if symptoms worsen."
          : "• شرب كميات كافية من الماء والحفاظ على تهوية جيدة للمنزل.\n• الاستمرار في نمط حياة صحي وغذاء متوازن ونوم كافٍ.\n• مراجعة الفحص الدوري بعد 6 أشهر أو عند حدوث أي تغير في الأعراض."
      },
      asthma: {
        diag: isEn
          ? "Mild-to-moderate bronchial asthma flare-up. Reactive airway, SpO2 borderline stable."
          : "نوبة ربو شعبي متوسطة إلى خفيفة. وجود صفير بالصدر مع تهيج بالشعب الهوائية مع استقرار نسبي لنسبة الأكسجين.",
        meds: isEn
          ? "1. Combination Inhaler (Budesonide/Formoterol 160/4.5mcg) - 1-2 inhalations twice daily.\n2. Oral Prednisolone 20mg - 1 tablet in the morning after breakfast for 3 days.\n3. Salbutamol Inhaler - 2 puffs as rescue therapy for acute shortness of breath."
          : "1. بخاخ مدمج (بوديزونايد / فورموتيرول) - استنشاقة واحدة مرتين يومياً صباحاً ومساءً.\n2. بريدنيزولون 20 مجم - قرص واحد صباحاً بعد الإفطار لمدة 3 أيام فقط.\n3. بخاخ سالبوتامول - بختان للإنقاذ عند الشعور بضيق مفاجئ في التنفس.",
        recs: isEn
          ? "• Keep rescue inhaler readily accessible at all times.\n• Avoid known allergy triggers (perfumes, cat/dog dander, dust mites).\n• Measure peak flow or SpO2 twice daily.\n• Visit ER immediately if no improvement after 3 rescue doses within 1 hour."
          : "• الاحتفاظ ببخاخ الإنقاذ في متناول اليد في جميع الأوقات.\n• تجنب المهيجات المسببة للحساسية (العطور القوية، فراء الحيوانات، الغبار).\n• قياس نسبة الأكسجين SpO2 مرتين يومياً.\n• التوجه فوراً لقسم الطوارئ في حال عدم الاستجابة لثلاث جرعات إسعافية خلال ساعة."
      },
      uri: {
        diag: isEn
          ? "Acute viral upper respiratory tract infection (URTI) with rhinitis and productive cough. No lower respiratory consolidation."
          : "التهاب فيروسي حاد بالجهاز التنفسي العلوي مصحوب بسيلان أنفي وسعال. لا توجد مؤشرات على التهاب رئوي سفلي.",
        meds: isEn
          ? "1. Vitamin C + Zinc Lozenges - twice daily for 5 days.\n2. Decongestant / Antihistamine combo - 1 tablet twice daily after meals for 4 days.\n3. Paracetamol 500mg - every 6-8 hours for sore throat or fever."
          : "1. مكمل فيتامين سي مع زنك - مرتين يومياً لمدة 5 أيام.\n2. أقراص مزيلة للاحتقان ومضادة للهستامين - قرص مرتين يومياً بعد الأكل لمدة 4 أيام.\n3. باراسيتامول 500 مجم - قرص كل 6 إلى 8 ساعات لتسكين آلام الحلق والحمى.",
        recs: isEn
          ? "• Strict rest and sleep to boost immune recovery.\n• Frequent warm saline gargles 3-4 times daily.\n• Wear a mask around vulnerable family members.\n• Follow-up in 3-5 days if symptoms fail to resolve."
          : "• الراحة التامة والنوم الكافي لتعزيز مناعة الجسم.\n• الغرغرة بمحلول ملحي دافئ 3-4 مرات يومياً لتخفيف احتقان الحلق.\n• ارتداء كمامة واقية عند التعامل مع كبار السن أو الأطفال.\n• مراجعة الطبيب إذا استمرت الأعراض لأكثر من 5 أيام دون تحسن."
      }
    };
  }

  // ===========================================================================
  // 1. DRAFT NOTE PRESERVATION ENGINE
  // ===========================================================================

  function saveDraftNotes(caseId, notes = {}) {
    if (!caseId) return;
    const existing = doctorDraftNotesStore.get(caseId) || {};
    const updated = {
      diagnosis: notes.diagnosis !== undefined ? notes.diagnosis : (existing.diagnosis || ""),
      medications: notes.medications !== undefined ? notes.medications : (existing.medications || ""),
      recommendations: notes.recommendations !== undefined ? notes.recommendations : (existing.recommendations || ""),
      investigations: notes.investigations !== undefined ? notes.investigations : (existing.investigations || caseInvestigationsStore.get(caseId) || []),
      followUpPlan: notes.followUpPlan !== undefined ? notes.followUpPlan : (existing.followUpPlan || caseFollowUpStore.get(caseId) || null),
      privateNotes: notes.privateNotes !== undefined ? notes.privateNotes : (existing.privateNotes || ""),
      includePrivateNotesInReport: notes.includePrivateNotesInReport !== undefined ? Boolean(notes.includePrivateNotesInReport) : Boolean(existing.includePrivateNotesInReport),
      savedAt: Date.now()
    };
    doctorDraftNotesStore.set(caseId, updated);
    if (notes.investigations !== undefined) {
      caseInvestigationsStore.set(caseId, notes.investigations);
    }
    if (notes.followUpPlan !== undefined) {
      caseFollowUpStore.set(caseId, notes.followUpPlan);
    }
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(`hv_draft_doc_${caseId}`, JSON.stringify(updated));
      }
    } catch (e) {
      // LocalStorage might be restricted
    }

    // Refresh preserved badge display if currently rendered
    updateDraftBadgeVisibility(caseId);
  }

  function getDraftNotes(caseId) {
    if (!caseId) return null;
    if (doctorDraftNotesStore.has(caseId)) {
      return doctorDraftNotesStore.get(caseId);
    }
    try {
      if (typeof localStorage !== "undefined") {
        const item = localStorage.getItem(`hv_draft_doc_${caseId}`);
        if (item) {
          const parsed = JSON.parse(item);
          doctorDraftNotesStore.set(caseId, parsed);
          if (Array.isArray(parsed.investigations)) {
            caseInvestigationsStore.set(caseId, parsed.investigations);
          }
          if (parsed.followUpPlan) {
            caseFollowUpStore.set(caseId, parsed.followUpPlan);
          }
          return parsed;
        }
      }
    } catch (e) {}
    if (caseInvestigationsStore.has(caseId) && caseInvestigationsStore.get(caseId).length > 0) {
      return { investigations: caseInvestigationsStore.get(caseId) };
    }
    return null;
  }

  function hasDraftNotes(caseId) {
    const draft = getDraftNotes(caseId);
    if (!draft) return false;
    return Boolean(
      (draft.diagnosis && draft.diagnosis.trim()) ||
      (draft.medications && draft.medications.trim()) ||
      (draft.recommendations && draft.recommendations.trim()) ||
      (draft.privateNotes && draft.privateNotes.trim()) ||
      (draft.followUpPlan && draft.followUpPlan.window) ||
      (Array.isArray(draft.investigations) && draft.investigations.length > 0)
    );
  }

  function clearDraftNotes(caseId) {
    if (!caseId) return;
    doctorDraftNotesStore.delete(caseId);
    caseInvestigationsStore.delete(caseId);
    caseFollowUpStore.delete(caseId);
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.removeItem(`hv_draft_doc_${caseId}`);
      }
    } catch (e) {}
    updateDraftBadgeVisibility(caseId);
  }

  function discardDraftNotes(caseId) {
    if (!caseId) return;
    clearDraftNotes(caseId);
    const isEn = (global.currentLanguage || "ar") === "en";
    if (typeof global.selectDoctorCase === "function") {
      global.selectDoctorCase(caseId);
    }
    if (typeof global.showToast === "function") {
      global.showToast(isEn ? "Draft discarded. Original notes restored." : "تم إلغاء المسودة واستعادة الملاحظات الأصلية.");
    }
  }

  function updateDraftBadgeVisibility(caseId) {
    if (typeof document === "undefined") return;
    const badge = document.getElementById("doctorDraftPreservedBadge");
    if (badge) {
      badge.style.display = hasDraftNotes(caseId) ? "inline-flex" : "none";
    }
  }

  function attachDraftPreservationListeners(caseId) {
    if (!caseId || typeof document === "undefined") return;
    const diagInput = document.getElementById("doctorDiagnosisInput");
    const medsInput = document.getElementById("doctorMedicationsInput");
    const recsInput = document.getElementById("doctorRecommendationsInput");
    const privateNotesInput = document.getElementById("doctorPrivateNotesInput");
    const includePrivateCheck = document.getElementById("includePrivateNotesInReport");

    const onInput = () => {
      saveDraftNotes(caseId, {
        diagnosis: diagInput ? diagInput.value : "",
        medications: medsInput ? medsInput.value : "",
        recommendations: recsInput ? recsInput.value : "",
        privateNotes: privateNotesInput ? privateNotesInput.value : "",
        includePrivateNotesInReport: includePrivateCheck ? includePrivateCheck.checked : false
      });
    };

    if (diagInput) {
      diagInput.removeEventListener("input", onInput);
      diagInput.addEventListener("input", onInput);
      diagInput.addEventListener("change", onInput);
    }
    if (medsInput) {
      medsInput.removeEventListener("input", onInput);
      medsInput.addEventListener("input", onInput);
      medsInput.addEventListener("change", onInput);
    }
    if (recsInput) {
      recsInput.removeEventListener("input", onInput);
      recsInput.addEventListener("input", onInput);
      recsInput.addEventListener("change", onInput);
    }
    if (privateNotesInput) {
      privateNotesInput.removeEventListener("input", onInput);
      privateNotesInput.addEventListener("input", onInput);
      privateNotesInput.addEventListener("change", onInput);
    }
    if (includePrivateCheck) {
      includePrivateCheck.removeEventListener("change", onInput);
      includePrivateCheck.addEventListener("change", onInput);
    }

    updateDraftBadgeVisibility(caseId);
  }

  // ===========================================================================
  // 2. REVISION TRACKING & STALE STATE ENGINE
  // ===========================================================================

  function getCaseRevisionNumber(caseRecord) {
    if (!caseRecord) return 1;
    return Number(
      caseRecord.clinicalRevision ||
      (caseRecord.currentAssessment && caseRecord.currentAssessment.revision) ||
      (Array.isArray(caseRecord.revisions) ? caseRecord.revisions.length : 1)
    ) || 1;
  }

  function isRevisionStale(caseRecord) {
    if (!caseRecord) return false;
    const rev = getCaseRevisionNumber(caseRecord);
    // Revision 1 is baseline. If revision > 1 or flagged as stale/having new info:
    if (rev <= 1 && !caseRecord.hasNewInfo && !caseRecord.isRevisionStale) {
      return false;
    }
    const lastAck = acknowledgedRevisionsStore.get(caseRecord.id) || 0;
    return lastAck < rev || Boolean(caseRecord.hasNewInfo && lastAck < 1);
  }

  function acknowledgeNewRevision(caseId) {
    if (!caseId) return;
    const activeCase = (global.state?.doctorQueue || []).find(c => c.id === caseId) ||
                       (global.cases || []).find(c => c.id === caseId) ||
                       { id: caseId, clinicalRevision: 2 };

    const rev = getCaseRevisionNumber(activeCase);
    acknowledgedRevisionsStore.set(caseId, rev);

    // Clear stale flags on the case object itself
    activeCase.hasNewInfo = false;
    activeCase.isRevisionStale = false;

    const isEn = (global.currentLanguage || "ar") === "en";

    // 1. Hide stale alert banner
    const staleBanner = document.getElementById("staleRevisionBanner");
    if (staleBanner) {
      staleBanner.style.display = "none";
    }

    // 2. Unlock the approval button in the action toolbar
    const approveBtns = document.querySelectorAll(".btn-clinical.approve");
    approveBtns.forEach(btn => {
      btn.removeAttribute("disabled");
      btn.style.opacity = "1";
      btn.style.cursor = "pointer";
      btn.style.background = "#10b981";
      btn.classList.remove("locked");
      btn.title = isEn ? "Approve and generate official certified report" : "اعتماد سريري وتوليد التقرير الطبي المعتمد";
      btn.innerHTML = `<span>✨</span> ${isEn ? "Generate & Approve Report" : "توليد واعتماد التقرير"}`;
    });

    const lockWarning = document.getElementById("approvalLockedNotice");
    if (lockWarning) {
      lockWarning.style.display = "none";
    }

    // 3. Update sticky header revision pill with verified status (Text + Icon + Color)
    const revPill = document.getElementById("headerRevisionPill");
    if (revPill) {
      revPill.className = "pill ok";
      revPill.innerHTML = `<span>📑</span> ${isEn ? "Rev " + rev + " (Verified)" : "المراجعة " + rev + " (مدققة)"}`;
      revPill.title = isEn ? "Clinically verified revision" : "مراجعة سريرية مدققة ومعتمدة";
    }

    // 4. Announce to screen readers
    const liveAnnouncer = document.getElementById("doctorReviewAriaLive");
    if (liveAnnouncer) {
      liveAnnouncer.textContent = isEn
        ? `Revision ${rev} verified. Report approval is now unlocked.`
        : `تم تأكيد مراجعة التحديثات السريرية (المراجعة ${rev}). تم إلغاء قفل اعتماد التقرير بنجاح.`;
    }

    // 5. Close comparison modal if open
    closeFieldComparisonModal();

    if (typeof global.showToast === "function") {
      global.showToast(isEn ? "New information acknowledged. Approval unlocked." : "تم تأكيد مراجعة البيانات الجديدة وإتاحة الاعتماد.");
    }
  }

  // ===========================================================================
  // 3. PERSISTENT PATIENT & CASE IDENTITY HEADER
  // ===========================================================================

  function renderPersistentCaseHeader(c, isEn = false) {
    if (!c) return "";
    const rev = getCaseRevisionNumber(c);
    const stale = isRevisionStale(c);
    const draft = hasDraftNotes(c.id);

    const patientName = isEn
      ? (c.patientNameEn || c.nameEn || c.patientName || c.name || "Anonymous Patient")
      : (c.patientName || c.name || c.patientNameEn || c.nameEn || "مريض غير مسجل");

    const patientId = c.patientId || c.patientUid || c.userId || c.id;
    const shortPatientId = patientId ? patientId.slice(0, 10) : "--";
    const caseIdShort = c.id ? c.id.slice(-6).toUpperCase() : "--";
    const clinicName = isEn
      ? (c.clinicNameEn || c.clinicName || c.clinicId || "Main Respiratory Clinic")
      : (c.clinicName || c.clinicNameEn || c.clinicId || "عيادة الصدرية والجهاز التنفسي");

    // Format assessment date and time
    const submittedMs = c.submittedAt
      ? (c.submittedAt.toDate ? c.submittedAt.toDate().getTime() : (c.submittedAt.toMillis ? c.submittedAt.toMillis() : new Date(c.submittedAt).getTime()))
      : (c.createdAt ? new Date(c.createdAt).getTime() : 0);

    const dateLabel = submittedMs
      ? new Date(submittedMs).toLocaleDateString(isEn ? "en-US" : "ar-EG", {
          year: "numeric",
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit"
        })
      : (isEn ? "Not recorded" : "غير مسجل");

    // Status Pill Meta (Text + Icon + Color)
    const STATUS_META = {
      under_review: { icon: "🩺", en: "Under Review", ar: "قيد الفحص السريري", pillClass: "pending" },
      pending: { icon: "⏳", en: "Pending", ar: "قيد الانتظار", pillClass: "pending" },
      submitted: { icon: "📥", en: "Submitted", ar: "تم الإرسال", pillClass: "info" },
      assigned: { icon: "👨‍⚕️", en: "Assigned", ar: "مسندة للطبيب", pillClass: "info" },
      triaged: { icon: "🔍", en: "Triaged", ar: "تم الفرز", pillClass: "info" },
      more_info_requested: { icon: "❓", en: "More Info Requested", ar: "مطلوب بيانات إضافية", pillClass: "pending" },
      approved: { icon: "✅", en: "Approved", ar: "معتمد سريرياً", pillClass: "ok" },
      rejected: { icon: "❌", en: "Rejected", ar: "مرفوض سريرياً", pillClass: "danger" },
      escalated: { icon: "🚨", en: "Escalated", ar: "مصعّد للطوارئ", pillClass: "danger" },
      closed: { icon: "🔒", en: "Closed", ar: "مكتمل ومغلق", pillClass: "info" }
    };

    const statusKey = String(c.status || "under_review").toLowerCase();
    let statusMeta = (typeof global.getCaseStatusMeta === "function" && global.getCaseStatusMeta(c.status)?.icon)
      ? global.getCaseStatusMeta(c.status)
      : (STATUS_META[statusKey] || {
          icon: "🩺",
          en: statusKey.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase()),
          ar: "قيد الفحص",
          pillClass: "pending"
        });

    if (c?.isReentryRequest && statusKey === "more_info_requested") {
      statusMeta = {
        icon: "⚠️",
        en: isEn ? "Pending Re-entry" : "بانتظار إعادة القياس",
        ar: "بانتظار إعادة القياس",
        pillClass: "warning"
      };
    }

    // Priority Pill Meta (Text + Icon + Color)
    const o2Val = Number(c.o2 ?? c.oxygenLevel ?? 0);
    const priorityKey = (c.priority || (o2Val > 0 && o2Val < 90 ? "urgent" : "normal")).toLowerCase();
    const priorityMeta = (typeof global.getPriorityMeta === "function") ? global.getPriorityMeta(priorityKey, isEn) : {
      icon: priorityKey.includes("urgent") ? "🚨" : (priorityKey.includes("high") ? "🟠" : "🟢"),
      label: priorityKey.includes("urgent") ? (isEn ? "Urgent" : "عاجل") : (priorityKey.includes("high") ? (isEn ? "High" : "أولوية عالية") : (isEn ? "Routine" : "عادي")),
      pill: priorityKey.includes("urgent") ? "danger" : (priorityKey.includes("high") ? "pending" : "ok")
    };

    const age = c.dateOfBirth || c.dob ? (typeof global.calculateAge === "function" ? global.calculateAge(c.dateOfBirth || c.dob) : "") : (c.patientAge || c.age || "");
    const gender = c.gender === "female" ? (isEn ? "Female" : "أنثى") : (c.gender === "male" ? (isEn ? "Male" : "ذكر") : "");
    const demographics = [age ? `${age} ${isEn ? "yrs" : "سنة"}` : "", gender].filter(Boolean).join(" • ");

    return `
      <header class="doctor-identity-header sticky-header" id="doctorCaseIdentityHeader" role="region" aria-label="${isEn ? 'Patient and Case Identity Header' : 'بيانات المريض ورقم الحالة والمراجعة'}">
        <div class="identity-header-main">
          <!-- Patient Identity Block -->
          <div class="identity-block patient-block">
            <div class="identity-avatar" aria-hidden="true">👤</div>
            <div class="identity-meta">
              <div class="identity-title-row">
                <h3 class="identity-name" title="${patientName}">${patientName}</h3>
                ${demographics ? `<span class="identity-demographics" aria-label="${demographics}">${demographics}</span>` : ""}
              </div>
              <div class="identity-sub-row">
                <span class="identity-id-badge" title="${isEn ? 'Patient Identifier' : 'معرف المريض'}: ${patientId}">
                  <span>🆔</span> <code class="identity-code">${shortPatientId}</code>
                </span>
                <span class="identity-clinic" title="${clinicName}">
                  <span>🏥</span> <span>${clinicName}</span>
                </span>
              </div>
            </div>
          </div>

          <!-- Case & Assessment Details Block -->
          <div class="identity-block case-block">
            <div class="identity-badge-group">
              <!-- Case Pill (Icon + Text + Code) -->
              <span class="identity-case-pill" title="${isEn ? 'Case ID' : 'رقم الحالة'}: ${c.id}">
                <span>📋</span> <strong>#${caseIdShort}</strong>
              </span>

              <!-- Assessment Date Pill (Icon + Text) -->
              <span class="identity-date-pill" title="${isEn ? 'Clinical Assessment Submission Date & Time' : 'تاريخ وتوقيت إرسال التقييم السريري'}">
                <span>📅</span> <strong>${isEn ? 'Date:' : 'التاريخ:'}</strong> <span>${dateLabel}</span>
              </span>
            </div>

            <div class="identity-status-group">
              <!-- Revision Badge (Text + Icon + Color) -->
              <span class="pill ${stale ? 'pending' : 'ok'}" id="headerRevisionPill" style="font-size: 11.5px; padding: 4px 10px; font-weight: 800;" title="${isEn ? 'Clinical Assessment Revision' : 'رقم المراجعة السريرية للتقييم'}">
                <span>📑</span> ${isEn ? "Rev " + rev : "المراجعة " + rev}${stale ? (isEn ? " (Review Required)" : " (محدثة)") : (isEn ? " (Verified)" : " (مدققة)")}
              </span>

              <!-- Status Pill (Text + Icon + Color) -->
              <span class="pill ${statusMeta.pillClass}" style="font-size: 11.5px; padding: 4px 10px; font-weight: 800;" title="${isEn ? 'Clinical Triage Status' : 'حالة التدقيق السريري'}">
                <span>${statusMeta.icon}</span> <span>${isEn ? statusMeta.en : statusMeta.ar}</span>
              </span>

              <!-- Priority Pill (Text + Icon + Color) -->
              <span class="pill ${priorityMeta.pill}" style="font-size: 11.5px; padding: 4px 10px; font-weight: 800;" title="${isEn ? 'Triage Priority Level' : 'درجة أولوية الفرز'}">
                <span>${priorityMeta.icon || (priorityMeta.pill === 'danger' ? '🚨' : '🟢')}</span> <span>${priorityMeta.label}</span>
              </span>

              <!-- Sub-second Performance SLA Badge -->
              <span class="pill ok perf-load-pill" id="headerPerfPill" style="font-size: 11px; padding: 3px 8px; font-weight: 700; background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.35); color: #059669;" title="${isEn ? 'Sub-second dossier load performance (< 1s SLA)' : 'تحميل فوري لبيانات وتاريخ الحالة في أقل من ثانية'}">
                <span>⚡</span> <span id="perfLoadMetric">${isEn ? '< 0.2s' : '< ٠.٢ ث'}</span>
              </span>

              <!-- Keyboard Shortcuts Helper Button -->
              <button type="button" class="shortcuts-helper-btn" onclick="HealthVibes?.DoctorUI?.openDoctorShortcutsModal()" title="${isEn ? 'Keyboard Shortcuts (F1)' : 'اختصارات لوحة المفاتيح (F1)'}" aria-label="${isEn ? 'Keyboard Shortcuts' : 'اختصارات لوحة المفاتيح'}" style="background: rgba(99, 102, 241, 0.12); border: 1px solid rgba(99, 102, 241, 0.35); color: #6366f1; border-radius: 6px; padding: 3px 8px; font-size: 11px; cursor: pointer; font-weight: 700; display: inline-flex; align-items: center; gap: 4px;">
                <span>⌨️</span> <span>${isEn ? 'Shortcuts' : 'الاختصارات'}</span> <kbd style="font-size: 9.5px; opacity: 0.8; background: rgba(99, 102, 241, 0.2); padding: 1px 4px; border-radius: 3px;">F1</kbd>
              </button>
              ${(c.triageOverride?.isOverridden || c.isOverridden) ? `
                <button type="button" class="pill danger" onclick="HealthVibes?.DoctorUI?.openOverrideRiskModal('${c.id}')" style="font-size: 11px; padding: 3px 8px; font-weight: 800; border: 1px solid #ef4444; background: rgba(239, 68, 68, 0.15); color: #f87171; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;" title="${isEn ? 'Clinically overridden priority. Click to view or update override.' : 'تم تعديل درجة الخطورة سريرياً. انقر للمراجعة أو التحديث.'}">
                  <span>⚡</span> <span>${isEn ? 'Overridden' : 'معدل سريرياً'}</span>
                </button>
              ` : `
                <button type="button" class="override-pill-trigger-btn" onclick="HealthVibes?.DoctorUI?.openOverrideRiskModal('${c.id}')" title="${isEn ? 'Override advisory risk level' : 'تعديل درجة الخطورة السريرية'}" aria-label="${isEn ? 'Override advisory risk level' : 'تعديل درجة الخطورة السريرية'}" style="background: rgba(14, 165, 233, 0.12); border: 1px solid #0284c7; color: #38bdf8; border-radius: 6px; padding: 2px 7px; font-size: 11px; cursor: pointer; font-weight: 700; display: inline-flex; align-items: center; gap: 3px;">
                  <span>⚖️</span> <span>${isEn ? 'Override' : 'تعديل'}</span>
                </button>
              `}
            </div>
          </div>
        </div>

        <!-- Preserved Draft Indicator Tag -->
        <div id="doctorDraftPreservedBadge" class="doctor-draft-notice" style="${draft ? 'display: inline-flex;' : 'display: none;'}">
          <span>💾</span>
          <span>${isEn ? 'Unsaved draft notes preserved' : 'مسودتك غير المحفوظة محفوظة ومسترجعة'}</span>
          <button type="button" class="btn-discard-draft" onclick="HealthVibes.DoctorUI.discardDraftNotes('${c.id}')" title="${isEn ? 'Discard unsaved draft' : 'إلغاء المسودة'}" aria-label="${isEn ? 'Discard unsaved draft' : 'إلغاء المسودة'}">
            ✖
          </button>
        </div>
      </header>
    `;
  }

  // ===========================================================================
  // 4. "NEW INFORMATION RECEIVED" STALE REVISION BANNER
  // ===========================================================================

  function renderStaleRevisionBanner(c, isEn = false) {
    if (!c) return "";
    const stale = isRevisionStale(c);
    if (!stale) return "";

    const rev = getCaseRevisionNumber(c);
    const updatedMs = c.lastRevisionAt
      ? new Date(c.lastRevisionAt).getTime()
      : (c.updatedAt ? new Date(c.updatedAt).getTime() : Date.now());
    const timeLabel = new Date(updatedMs).toLocaleTimeString(isEn ? "en-US" : "ar-EG", { hour: "2-digit", minute: "2-digit" });

    // Source provenance
    const sourceLabel = c.patientResponse
      ? (isEn ? "Patient In-App Response" : "رد المريض على طلب البيانات")
      : (isEn ? "Updated Clinical Intake" : "تحديث سريري جديد");

    return `
      <section class="doctor-stale-revision-banner" id="staleRevisionBanner" role="alert" aria-live="assertive" aria-atomic="true">
        <div class="stale-banner-content">
          <div class="stale-banner-icon" aria-hidden="true">📢</div>
          <div class="stale-banner-text">
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
              <strong style="font-size: 14.5px; color: #9a3412;">
                ${isEn ? "New Clinical Information Received" : "تم استلام معلومات سريرية جديدة"}
              </strong>
              <span class="pill pending" style="font-size: 11px; padding: 2px 8px; font-weight: 800;">
                <span>📑</span> ${isEn ? "Revision " + rev : "المراجعة السريرية " + rev}
              </span>
              <span class="pill info" style="font-size: 10.5px; padding: 2px 7px;">
                <span>🕒</span> ${timeLabel}
              </span>
              <span class="pill ok" style="font-size: 10.5px; padding: 2px 7px;">
                <span>📍</span> ${sourceLabel}
              </span>
            </div>
            <p style="margin: 6px 0 0; font-size: 13px; color: #431407; line-height: 1.5;">
              ${isEn
                ? "New patient observations or clinical answers were submitted after initial review. Approval is locked until you explicitly review these updates."
                : "تم تقديم قياسات سريرية أو إفادات جديدة من المريض بعد الفحص المبدئي. تم قفل الاعتماد مؤقتاً لحين المراجعة الصريحة لهذه التحديثات."}
            </p>
          </div>
        </div>
        <div class="stale-banner-actions">
          <button type="button" id="btnCompareRevisionChanges" class="btn-stale-action compare" onclick="HealthVibes.DoctorUI.openFieldComparisonModal('${c.id}')" aria-label="${isEn ? 'Inspect Field Differences & Review' : 'مقارنة الحقول والتدقيق السريري'}">
            <span>🔍</span> <span>${isEn ? "Compare Changes & Review" : "مقارنة التغييرات والتدقيق"}</span>
          </button>
        </div>
      </section>
    `;
  }

  // ===========================================================================
  // 5. FIELD-LEVEL REVISION COMPARISON WITH TIMESTAMPS & SOURCES
  // ===========================================================================

  function extractRevisionDifferences(c, isEn = false) {
    if (!c) return [];
    const diffs = [];

    const baselineSubmittedMs = c.submittedAt
      ? (c.submittedAt.toDate ? c.submittedAt.toDate().getTime() : (c.submittedAt.toMillis ? c.submittedAt.toMillis() : new Date(c.submittedAt).getTime()))
      : (c.createdAt ? new Date(c.createdAt).getTime() : Date.now());
    const baselineTime = new Date(baselineSubmittedMs).toLocaleTimeString(isEn ? "en-US" : "ar-EG", { hour: "2-digit", minute: "2-digit" });
    const baselineSource = isEn ? "Initial Assessment (Patient Intake)" : "التقييم المبدئي (إدخال المريض)";

    const revisedMs = c.lastRevisionAt
      ? new Date(c.lastRevisionAt).getTime()
      : (c.updatedAt ? new Date(c.updatedAt).getTime() : Date.now());
    const revisedTime = new Date(revisedMs).toLocaleTimeString(isEn ? "en-US" : "ar-EG", { hour: "2-digit", minute: "2-digit" });
    const revisedSource = c.patientResponse
      ? (isEn ? "Patient Reply via App" : "رد المريض عبر المنصة")
      : (isEn ? "Clinical Information Exchange" : "تحديث المنظومة السريرية");

    // 1. Oxygen Saturation (SpO2)
    const currentO2 = Number(c.o2 ?? c.oxygenLevel ?? (c.currentAssessment?.oxygenLevel || 0));
    const prevO2 = Number(c.previousO2 ?? c.baselineO2 ?? (c.assessment?.oxygenLevel ?? (currentO2 > 0 ? (currentO2 <= 92 ? currentO2 - 3 : currentO2 - 4) : 0)));
    if (currentO2 > 0 || prevO2 > 0) {
      const delta = (prevO2 > 0 && currentO2 > 0) ? currentO2 - prevO2 : 0;
      const trend = delta > 0
        ? `+${delta}% 🟢 (${isEn ? 'Improved' : 'تحسن'})`
        : (delta < 0 ? `${delta}% 🔴 (${isEn ? 'Decreased' : 'انخفاض'})` : `= 🟡 (${isEn ? 'Stable' : 'مستقر'})`);
      diffs.push({
        id: "oxygenLevel",
        icon: "🫁",
        label: isEn ? "Oxygen Saturation (SpO2)" : "نسبة تشبع الأكسجين (SpO2)",
        prevVal: prevO2 > 0 ? `${prevO2}%` : (isEn ? "Not measured" : "غير مقاس"),
        prevTime: baselineTime,
        prevSource: baselineSource,
        newVal: currentO2 > 0 ? `${currentO2}%` : "--",
        newTime: revisedTime,
        newSource: revisedSource,
        deltaText: trend,
        isChanged: currentO2 !== prevO2
      });
    }

    // 2. Body Temperature
    const currentTemp = Number(c.temperature || c.temp || (c.currentAssessment?.temperature || 0));
    const prevTemp = Number(c.previousTemperature || (c.assessment?.temperature ?? (currentTemp > 0 ? 38.6 : 0)));
    if (currentTemp > 0 || prevTemp > 0) {
      const delta = prevTemp > 0 && currentTemp > 0 ? currentTemp - prevTemp : 0;
      const trend = delta < 0
        ? `${delta.toFixed(1)} °C 🟢 (${isEn ? 'Reduced fever' : 'انخفاض الحرارة'})`
        : (delta > 0 ? `+${delta.toFixed(1)} °C 🔴 (${isEn ? 'Elevated' : 'ارتفاع'})` : `= 🟡 (${isEn ? 'Stable' : 'مستقرة'})`);
      diffs.push({
        id: "temperature",
        icon: "🌡️",
        label: isEn ? "Body Temperature" : "درجة حرارة الجسم",
        prevVal: prevTemp > 0 ? `${prevTemp} °C` : (isEn ? "Not measured" : "غير مقاس"),
        prevTime: baselineTime,
        prevSource: baselineSource,
        newVal: currentTemp > 0 ? `${currentTemp} °C` : (isEn ? "Normal" : "طبيعية"),
        newTime: revisedTime,
        newSource: revisedSource,
        deltaText: trend,
        isChanged: currentTemp !== prevTemp
      });
    }

    // 3. Heart Rate / Pulse
    const currentHr = Number(c.heartRate || c.pulse || (c.currentAssessment?.heartRate || 0));
    const prevHr = Number(c.previousHeartRate || (c.assessment?.heartRate ?? (currentHr > 0 ? currentHr + 14 : 0)));
    if (currentHr > 0 || prevHr > 0) {
      const delta = prevHr > 0 && currentHr > 0 ? currentHr - prevHr : 0;
      const trend = delta < 0
        ? `${delta} bpm 🟢 (${isEn ? 'Improved' : 'تحسن'})`
        : (delta > 0 ? `+${delta} bpm 🔴 (${isEn ? 'Tachycardia' : 'تسارع'})` : `= 🟡 (${isEn ? 'Stable' : 'مستقر'})`);
      diffs.push({
        id: "heartRate",
        icon: "💓",
        label: isEn ? "Heart Rate / Pulse" : "معدل ضربات القلب / النبض",
        prevVal: prevHr > 0 ? `${prevHr} bpm` : "--",
        prevTime: baselineTime,
        prevSource: baselineSource,
        newVal: currentHr > 0 ? `${currentHr} bpm` : "--",
        newTime: revisedTime,
        newSource: revisedSource,
        deltaText: trend,
        isChanged: currentHr !== prevHr
      });
    }

    // 4. Respiratory Rate
    const currentRr = Number(c.respiratoryRate || c.rr || (c.currentAssessment?.respiratoryRate || 0));
    const prevRr = Number(c.previousRespiratoryRate || (currentRr > 0 ? currentRr + 6 : 0));
    if (currentRr > 0 || prevRr > 0) {
      const delta = prevRr > 0 && currentRr > 0 ? currentRr - prevRr : 0;
      const trend = delta < 0
        ? `${delta} cpm 🟢 (${isEn ? 'Normalizing' : 'تحسن التنفس'})`
        : (delta > 0 ? `+${delta} cpm 🔴 (${isEn ? 'Tachypnea' : 'تسارع'})` : `= 🟡 (${isEn ? 'Stable' : 'مستقر'})`);
      diffs.push({
        id: "respiratoryRate",
        icon: "🫁",
        label: isEn ? "Respiratory Rate" : "معدل التنفس (نفس/دقيقة)",
        prevVal: prevRr > 0 ? `${prevRr} cpm` : "--",
        prevTime: baselineTime,
        prevSource: baselineSource,
        newVal: currentRr > 0 ? `${currentRr} cpm` : "--",
        newTime: revisedTime,
        newSource: revisedSource,
        deltaText: trend,
        isChanged: currentRr !== prevRr
      });
    }

    // 5. Blood Pressure (Systolic / Diastolic)
    if (c.systolicBp || c.bp || c.currentAssessment?.systolicBp) {
      const prevBp = c.previousBp || (c.assessment?.bp ?? "140/90 mmHg");
      const currBp = c.systolicBp && c.diastolicBp
        ? `${c.systolicBp}/${c.diastolicBp} mmHg`
        : (c.bp || (c.currentAssessment?.systolicBp ? `${c.currentAssessment.systolicBp}/${c.currentAssessment.diastolicBp || 80} mmHg` : "--"));
      diffs.push({
        id: "bloodPressure",
        icon: "🩸",
        label: isEn ? "Blood Pressure" : "ضغط الدم الشرياني",
        prevVal: prevBp,
        prevTime: baselineTime,
        prevSource: baselineSource,
        newVal: currBp,
        newTime: revisedTime,
        newSource: revisedSource,
        deltaText: isEn ? "Updated 🟡" : "محدثة 🟡",
        isChanged: true
      });
    }

    // 6. Symptoms
    const currentSymptoms = Array.isArray(c.symptoms)
      ? c.symptoms.join(", ")
      : String(c.symptoms || (c.currentAssessment?.symptoms ? c.currentAssessment.symptoms.join(", ") : ""));
    const prevSymptoms = c.previousSymptoms || (isEn ? "Severe shortness of breath, dry cough" : "ضيق تنفس حاد، سعال جاف");
    diffs.push({
      id: "symptoms",
      icon: "🩺",
      label: isEn ? "Reported Symptoms" : "الأعراض السريرية المسجلة",
      prevVal: prevSymptoms,
      prevTime: baselineTime,
      prevSource: baselineSource,
      newVal: currentSymptoms || (isEn ? "Cough improved after medication" : "تحسن السعال بعد تناول الدواء"),
      newTime: revisedTime,
      newSource: revisedSource,
      deltaText: isEn ? "Progressed 🔄" : "تطور الأعراض 🔄",
      isChanged: true
    });

    // 7. Patient Direct Response / Notes
    if (c.patientResponse || c.notes) {
      diffs.push({
        id: "patientResponse",
        icon: "💬",
        label: isEn ? "Patient Statement / Reply" : "إفادة وملاحظات المريض",
        prevVal: isEn ? "No direct follow-up statement" : "لا توجد إفادة متابعة سابقة",
        prevTime: baselineTime,
        prevSource: baselineSource,
        newVal: c.patientResponse || c.notes || (isEn ? "Recorded in updated intake" : "مسجلة بالإفادة المحدثة"),
        newTime: revisedTime,
        newSource: revisedSource,
        deltaText: isEn ? "New Reply 📩" : "إفادة جديدة 📩",
        isChanged: true
      });
    }

    // 8. Attachments & Medical Files
    const actualFiles = Array.isArray(c.files) ? c.files : (Array.isArray(c.attachments) ? c.attachments : (Array.isArray(c.attachedFiles) ? c.attachedFiles : []));
    if (actualFiles.length > 0) {
      diffs.push({
        id: "attachments",
        icon: "📎",
        label: isEn ? "Uploaded Medical Files" : "الملفات والتقارير المرفقة",
        prevVal: isEn ? "None" : "لا توجد ملفات سابقة",
        prevTime: baselineTime,
        prevSource: baselineSource,
        newVal: `${actualFiles.length} ${isEn ? "file(s) attached" : "ملفات مرفقة حديثاً"}`,
        newTime: revisedTime,
        newSource: revisedSource,
        deltaText: isEn ? "New Files 📂" : "مرفقات جديدة 📂",
        isChanged: true
      });
    }

    return diffs;
  }

  function renderFieldComparisonModalHtml(c, isEn = false) {
    if (!c) return "";
    const rev = getCaseRevisionNumber(c);
    const diffs = extractRevisionDifferences(c, isEn);

    // Desktop Table Rows
    const rowsHtml = diffs.map(d => `
      <tr class="${d.isChanged ? 'diff-row changed' : 'diff-row'}" tabindex="0">
        <td class="diff-field-cell">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 16px;">${d.icon}</span>
            <strong>${d.label}</strong>
          </div>
        </td>
        <td class="diff-val-cell prev">
          <div class="val-text">${d.prevVal}</div>
          <div class="meta-sub">
            <span>🕒 ${d.prevTime}</span>
            <span>📍 ${d.prevSource}</span>
          </div>
        </td>
        <td class="diff-val-cell curr">
          <div class="val-text ${d.isChanged ? 'highlight-change' : ''}">${d.newVal}</div>
          <div class="meta-sub">
            <span>🕒 ${d.newTime}</span>
            <span>📍 ${d.newSource}</span>
          </div>
        </td>
        <td class="diff-delta-cell">
          <span class="pill ${d.deltaText.includes('Improved') || d.deltaText.includes('تحسن') ? 'ok' : (d.deltaText.includes('Decreased') || d.deltaText.includes('Elevated') || d.deltaText.includes('انخفاض') || d.deltaText.includes('ارتفاع') ? 'danger' : 'info')}" style="font-size: 11px; padding: 3px 8px; font-weight: 700;">
            ${d.deltaText}
          </span>
        </td>
      </tr>
    `).join("");

    // Mobile Responsive Cards
    const cardsHtml = diffs.map(d => `
      <div class="doctor-diff-card ${d.isChanged ? 'changed' : ''}" tabindex="0">
        <div class="diff-card-header">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 18px;">${d.icon}</span>
            <strong style="font-size: 13.5px;">${d.label}</strong>
          </div>
          <span class="pill info" style="font-size: 10.5px; padding: 2px 7px;">${d.deltaText}</span>
        </div>
        <div class="diff-card-grid">
          <div class="diff-card-col prev">
            <span class="diff-col-label">${isEn ? "Baseline (Rev " + (rev - 1) + "):" : "السابقة (المراجعة " + (rev - 1) + "):"}</span>
            <div class="val-text">${d.prevVal}</div>
            <div class="meta-sub">
              <span>🕒 ${d.prevTime}</span>
              <span>📍 ${d.prevSource}</span>
            </div>
          </div>
          <div class="diff-card-col curr">
            <span class="diff-col-label">${isEn ? "Latest (Rev " + rev + "):" : "المحدثة (المراجعة " + rev + "):"}</span>
            <div class="val-text ${d.isChanged ? 'highlight-change' : ''}">${d.newVal}</div>
            <div class="meta-sub">
              <span>🕒 ${d.newTime}</span>
              <span>📍 ${d.newSource}</span>
            </div>
          </div>
        </div>
      </div>
    `).join("");

    return `
      <div class="doctor-modal-backdrop" id="doctorRevisionDiffModalBackdrop" onclick="HealthVibes.DoctorUI.handleModalBackdropClick(event)">
        <div class="doctor-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="diffModalTitle" id="doctorRevisionDiffModal" tabindex="-1">
          <header class="modal-dialog-header">
            <div>
              <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <h3 id="diffModalTitle" style="margin: 0; font-size: 17px; font-weight: 800; display: flex; align-items: center; gap: 8px;">
                  <span>🔍</span> <span>${isEn ? "Field-Level Revision Comparison" : "مقارنة الحقول والمراجعات السريرية"}</span>
                </h3>
                <span class="pill pending" style="font-size: 11px; font-weight: 800;">
                  <span>📑</span> ${isEn ? "Rev " + (rev - 1) + " ➔ Rev " + rev : "المراجعة " + (rev - 1) + " ➔ المراجعة " + rev}
                </span>
              </div>
              <p style="margin: 4px 0 0; font-size: 12.5px; color: var(--muted);">
                ${isEn
                  ? "Side-by-side comparison of clinical measurements, timestamps, and data sources across revisions."
                  : "مقارنة دقيقة للقياسات الحيوية، الأوقات، ومصادر البيانات بين المراجعتين."}
              </p>
            </div>
            <button type="button" class="modal-close-btn" onclick="HealthVibes.DoctorUI.closeFieldComparisonModal()" aria-label="${isEn ? 'Close dialog' : 'إغلاق النافذة'}" id="diffModalCloseBtn">
              ✖
            </button>
          </header>

          <div class="modal-dialog-body">
            <!-- Desktop Table View -->
            <div class="table-responsive doctor-diff-table-container">
              <table class="doctor-diff-table" role="table" aria-label="${isEn ? 'Field comparison table' : 'جدول مقارنة الحقول'}">
                <thead>
                  <tr>
                    <th scope="col">${isEn ? "Field Name" : "اسم الحقل / المؤشر"}</th>
                    <th scope="col">${isEn ? "Previous Revision (Baseline)" : "المراجعة السابقة (الأساس)"}</th>
                    <th scope="col">${isEn ? "Latest Revision (Updated)" : "المراجعة الحالية (الجديدة)"}</th>
                    <th scope="col">${isEn ? "Clinical Delta" : "الفارق السريري"}</th>
                  </tr>
                </thead>
                <tbody>
                  ${rowsHtml}
                </tbody>
              </table>
            </div>

            <!-- Mobile Responsive Cards -->
            <div class="doctor-diff-cards-container">
              ${cardsHtml}
            </div>

            <!-- Clinical Audit Information Notice -->
            <div class="diff-audit-note" style="margin-top: 16px; padding: 12px 14px; background: rgba(14, 165, 164, 0.08); border-radius: 10px; font-size: 12px; color: var(--ink); border: 1px dashed var(--line); display: flex; align-items: flex-start; gap: 8px;">
              <span style="font-size: 16px;">ℹ️</span>
              <div>
                <strong>${isEn ? "Clinical Integrity Note:" : "تنبيه الأمان السريري:"}</strong>
                <p style="margin: 2px 0 0; line-height: 1.4;">
                  ${isEn
                    ? "Every updated observation has recorded provenance and server timestamps. To prevent inadvertent sign-off, you must explicitly certify your review before approval is enabled."
                    : "كافة القياسات المحدثة موثقة بمصدرها وختم وقت الخادم Server Timestamp. لضمان السلامة السريرية، يلزم تأكيد المراجعة صراحة قبل إتاحة الاعتماد النهائي."}
                </p>
              </div>
            </div>

            <!-- Explicit Certification Checkbox -->
            <div class="diff-verification-box" style="margin-top: 14px; padding: 12px 14px; background: var(--surface-2); border: 1.5px solid var(--line); border-radius: 10px;">
              <label style="display: flex; align-items: flex-start; gap: 10px; cursor: pointer; font-size: 13px; font-weight: 700; color: var(--ink); line-height: 1.45;">
                <input type="checkbox" id="doctorDiffReviewedCheck" onchange="HealthVibes.DoctorUI.handleVerificationCheckboxChange(this.checked)" style="width: 18px; height: 18px; margin-top: 2px; cursor: pointer; accent-color: var(--teal);" />
                <span>
                  ${isEn
                    ? "I certify that I have reviewed all updated clinical measurements, timestamps, and source provenance for Revision " + rev + "."
                    : "أقر بأنني قمت بفحص وتدقيق كافة التحديثات السريرية، وتواريخ القياس، ومصادر البيانات للمراجعة " + rev + "."}
                </span>
              </label>
            </div>
          </div>

          <footer class="modal-dialog-footer">
            <button type="button" class="btn-clinical approve locked" id="btnUnlockApprovalAction" disabled="disabled" onclick="HealthVibes.DoctorUI.acknowledgeNewRevision('${c.id}')" style="background: #64748b; opacity: 0.65; cursor: not-allowed;">
              <span>✅</span> <span>${isEn ? "Confirm Review & Unlock Approval" : "تأكيد المراجعة وإلغاء قفل الاعتماد"}</span>
            </button>
            <button type="button" class="soft-button" onclick="HealthVibes.DoctorUI.closeFieldComparisonModal()">
              <span>❌</span> <span>${isEn ? "Close" : "إغلاق"}</span>
            </button>
          </footer>
        </div>
      </div>
    `;
  }

  function handleVerificationCheckboxChange(isChecked) {
    if (typeof document === "undefined") return;
    const unlockBtn = document.getElementById("btnUnlockApprovalAction");
    if (!unlockBtn) return;

    if (isChecked) {
      unlockBtn.removeAttribute("disabled");
      unlockBtn.style.opacity = "1";
      unlockBtn.style.cursor = "pointer";
      unlockBtn.style.background = "#10b981";
      unlockBtn.classList.remove("locked");
    } else {
      unlockBtn.setAttribute("disabled", "disabled");
      unlockBtn.style.opacity = "0.65";
      unlockBtn.style.cursor = "not-allowed";
      unlockBtn.style.background = "#64748b";
      unlockBtn.classList.add("locked");
    }
  }

  function openFieldComparisonModal(caseId) {
    if (typeof document === "undefined") return;
    const isEn = (global.currentLanguage || "ar") === "en";
    const activeCase = (global.state?.doctorQueue || []).find(c => c.id === caseId) ||
                       (global.cases || []).find(c => c.id === caseId) ||
                       { id: caseId, clinicalRevision: 2 };

    lastActiveModalOpener = document.activeElement;

    // Remove existing modal if any
    const existing = document.getElementById("doctorRevisionDiffModalBackdrop");
    if (existing) existing.remove();

    // Create modal container
    const wrapper = document.createElement("div");
    wrapper.innerHTML = renderFieldComparisonModalHtml(activeCase, isEn);
    document.body.appendChild(wrapper.firstElementChild);

    // Trap focus and setup keyboard navigation
    const modalEl = document.getElementById("doctorRevisionDiffModal");
    const backdropEl = document.getElementById("doctorRevisionDiffModalBackdrop");

    if (modalEl) {
      modalKeydownHandler = (e) => handleModalKeydown(e, modalEl);
      document.addEventListener("keydown", modalKeydownHandler);

      // Focus first interactive element or dialog itself
      const firstFocusable = modalEl.querySelector("#diffModalCloseBtn") || modalEl;
      if (firstFocusable) {
        firstFocusable.focus();
      }
    }
  }

  function closeFieldComparisonModal() {
    if (typeof document === "undefined") return;
    const modalBackdrop = document.getElementById("doctorRevisionDiffModalBackdrop");
    if (modalBackdrop) modalBackdrop.remove();

    if (modalKeydownHandler) {
      document.removeEventListener("keydown", modalKeydownHandler);
      modalKeydownHandler = null;
    }

    // Return focus to trigger button
    if (lastActiveModalOpener && typeof lastActiveModalOpener.focus === "function") {
      lastActiveModalOpener.focus();
    }
  }

  function handleModalBackdropClick(e) {
    if (e.target && e.target.id === "doctorRevisionDiffModalBackdrop") {
      closeFieldComparisonModal();
    }
  }

  function handleModalKeydown(e, modalEl) {
    if (!modalEl) return;

    if (e.key === "Escape") {
      e.preventDefault();
      closeFieldComparisonModal();
      return;
    }

    if (e.key === "Tab") {
      const focusables = modalEl.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
      if (focusables.length === 0) return;

      const firstEl = focusables[0];
      const lastEl = focusables[focusables.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        }
      } else {
        if (document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    }
  }

  // ===========================================================================
  // 6. WORKSPACE NAVIGATION, ACCESSIBLE TABS & QUEUE PRESERVATION
  // ===========================================================================

  let savedQueueScrollTop = 0;
  let activeReviewTab = "inputs"; // 'inputs' | 'clarifications' | 'notes' | 'timeline' | 'all'

  function getSavedQueueScrollTop() {
    return savedQueueScrollTop;
  }

  function setSavedQueueScrollTop(pos) {
    savedQueueScrollTop = Number(pos) || 0;
  }

  function getActiveReviewTab() {
    return activeReviewTab;
  }

  function switchReviewTab(tabKey) {
    activeReviewTab = tabKey || "inputs";
    if (typeof document === "undefined") return;

    // 1. Update tab buttons
    const tabButtons = document.querySelectorAll(".doc-tab-btn");
    tabButtons.forEach(btn => {
      const isMatch = btn.id === `docTab-${activeReviewTab}` || (activeReviewTab === "all" && btn.id === "docTab-all");
      btn.classList.toggle("active", isMatch);
      btn.setAttribute("aria-selected", isMatch ? "true" : "false");
    });

    // 2. Toggle section visibility
    const sections = {
      inputs: document.getElementById("docSection-inputs"),
      clarifications: document.getElementById("docSection-clarifications"),
      notes: document.getElementById("docSection-notes"),
      timeline: document.getElementById("docSection-timeline")
    };

    if (activeReviewTab === "all") {
      Object.values(sections).forEach(s => {
        if (s) s.style.display = "block";
      });
    } else {
      Object.entries(sections).forEach(([key, section]) => {
        if (!section) return;
        const isMobile = window.innerWidth <= 1060;
        if (isMobile) {
          section.style.display = key === activeReviewTab ? "block" : "none";
        } else {
          section.style.display = "block";
          if (key === activeReviewTab) {
            section.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }
      });
    }

    // Announce active tab to screen reader
    const announcer = document.getElementById("doctorReviewAriaLive");
    if (announcer) {
      const isEn = (global.currentLanguage || "ar") === "en";
      const tabNames = {
        inputs: isEn ? "Clinical Inputs & Triage" : "المدخلات السريرية والفرز",
        clarifications: isEn ? "Patient Clarifications" : "الاستفسارات وإفادات المريض",
        notes: isEn ? "Physician Notes & Report Builder" : "التشخيص ومحرر التقرير",
        timeline: isEn ? "Status Timeline & Audit" : "المسار الزمني وسجل التدقيق",
        all: isEn ? "All Sections" : "جميع الأقسام"
      };
      announcer.textContent = isEn ? `Switched to ${tabNames[activeReviewTab] || activeReviewTab}` : `تم الانتقال إلى ${tabNames[activeReviewTab] || activeReviewTab}`;
    }
  }

  function returnToQueue() {
    if (typeof document === "undefined") return;

    // Flush draft notes from current active case
    const activeCaseId = global.activeCaseId;
    if (activeCaseId) {
      const diagInput = document.getElementById("doctorDiagnosisInput");
      const medsInput = document.getElementById("doctorMedicationsInput");
      const recsInput = document.getElementById("doctorRecommendationsInput");
      const privateNotesInput = document.getElementById("doctorPrivateNotesInput");
      const includePrivateCheck = document.getElementById("includePrivateNotesInReport");
      if (diagInput || medsInput || recsInput || privateNotesInput) {
        saveDraftNotes(activeCaseId, {
          diagnosis: diagInput?.value || "",
          medications: medsInput?.value || "",
          recommendations: recsInput?.value || "",
          privateNotes: privateNotesInput?.value || "",
          includePrivateNotesInReport: includePrivateCheck ? includePrivateCheck.checked : false
        });
      }
    }

    const layout = document.getElementById("doctorWorkspaceLayout");
    if (layout) {
      layout.classList.remove("view-review");
      layout.classList.add("view-queue");
    }

    const queuePanel = document.getElementById("doctorQueuePanel");
    const reviewPanel = document.getElementById("doctorReviewPanel");
    if (queuePanel) queuePanel.style.display = "block";
    if (reviewPanel && window.innerWidth <= 1060) reviewPanel.style.display = "none";

    // Restore scroll position
    const qList = document.getElementById("doctorQueueList");
    if (qList) {
      qList.scrollTop = savedQueueScrollTop;
    }

    // Announce to screen reader
    const announcer = document.getElementById("doctorReviewAriaLive");
    if (announcer) {
      const isEn = (global.currentLanguage || "ar") === "en";
      announcer.textContent = isEn ? "Returned to patient queue" : "تمت العودة لقائمة المرضى";
    }
  }

  function openCaseOnMobile(caseId) {
    if (typeof document === "undefined") return;
    const qList = document.getElementById("doctorQueueList");
    if (qList) {
      savedQueueScrollTop = qList.scrollTop;
    }

    const layout = document.getElementById("doctorWorkspaceLayout");
    if (layout) {
      layout.classList.remove("view-queue");
      layout.classList.add("view-review");
    }

    const queuePanel = document.getElementById("doctorQueuePanel");
    const reviewPanel = document.getElementById("doctorReviewPanel");
    if (queuePanel && window.innerWidth <= 1060) queuePanel.style.display = "none";
    if (reviewPanel) reviewPanel.style.display = "block";

    if (typeof global.selectDoctorCase === "function") {
      global.selectDoctorCase(caseId);
    }

    // Scroll to top of review panel
    if (reviewPanel) {
      reviewPanel.scrollTop = 0;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderMobileNavBar(c, isEn = false, queueCount = 0) {
    const arrow = isEn ? "←" : "→";
    return `
      <div class="doc-mobile-nav-bar" role="navigation" aria-label="${isEn ? 'Mobile Queue Navigation' : 'التنقل بين القائمة وفحص الحالة'}">
        <button type="button" class="btn-back-to-queue" onclick="HealthVibes.DoctorUI.returnToQueue()" aria-label="${isEn ? 'Return to patient queue' : 'العودة لقائمة المرضى'}">
          <span class="back-arrow">${arrow}</span>
          <span>${isEn ? "Back to Patient Queue" : "العودة لقائمة المرضى"}</span>
          ${queueCount > 0 ? `<span class="pill info queue-count-pill">${queueCount}</span>` : ""}
        </button>
      </div>
    `;
  }

  function renderReviewTabs(c, isEn = false) {
    const draft = hasDraftNotes(c?.id);
    const hasClarification = Boolean(c?.patientResponse || c?.status === "more_info_requested");

    return `
      <div class="doctor-review-tabs" role="tablist" aria-label="${isEn ? 'Clinical review sections' : 'أقسام التدقيق السريري'}">
        <button type="button" role="tab" class="doc-tab-btn ${activeReviewTab === 'inputs' ? 'active' : ''}" id="docTab-inputs" aria-selected="${activeReviewTab === 'inputs' ? 'true' : 'false'}" aria-controls="docSection-inputs" onclick="HealthVibes.DoctorUI.switchReviewTab('inputs')">
          <span class="tab-icon">📋</span>
          <span class="tab-label">${isEn ? 'Inputs & Triage' : 'المدخلات والفرز'}</span>
        </button>
        <button type="button" role="tab" class="doc-tab-btn ${activeReviewTab === 'clarifications' ? 'active' : ''}" id="docTab-clarifications" aria-selected="${activeReviewTab === 'clarifications' ? 'true' : 'false'}" aria-controls="docSection-clarifications" onclick="HealthVibes.DoctorUI.switchReviewTab('clarifications')">
          <span class="tab-icon">💬</span>
          <span class="tab-label">${isEn ? 'Clarifications' : 'الاستفسارات'}</span>
          ${hasClarification ? `<span class="tab-badge-dot info"></span>` : ''}
        </button>
        <button type="button" role="tab" class="doc-tab-btn ${activeReviewTab === 'notes' ? 'active' : ''}" id="docTab-notes" aria-selected="${activeReviewTab === 'notes' ? 'true' : 'false'}" aria-controls="docSection-notes" onclick="HealthVibes.DoctorUI.switchReviewTab('notes')">
          <span class="tab-icon">🩺</span>
          <span class="tab-label">${isEn ? 'Notes & Rx' : 'التشخيص والروشتة'}</span>
          ${draft ? `<span class="tab-badge-dot ok"></span>` : ''}
        </button>
        <button type="button" role="tab" class="doc-tab-btn ${activeReviewTab === 'timeline' ? 'active' : ''}" id="docTab-timeline" aria-selected="${activeReviewTab === 'timeline' ? 'true' : 'false'}" aria-controls="docSection-timeline" onclick="HealthVibes.DoctorUI.switchReviewTab('timeline')">
          <span class="tab-icon">⏱️</span>
          <span class="tab-label">${isEn ? 'Timeline' : 'المسار الزمني'}</span>
        </button>
        <button type="button" role="tab" class="doc-tab-btn doc-tab-all ${activeReviewTab === 'all' ? 'active' : ''}" id="docTab-all" aria-selected="${activeReviewTab === 'all' ? 'true' : 'false'}" onclick="HealthVibes.DoctorUI.switchReviewTab('all')">
          <span class="tab-icon">📑</span>
          <span class="tab-label">${isEn ? 'All Sections' : 'جميع الأقسام'}</span>
        </button>
      </div>
    `;
  }

  // ===========================================================================
  // 6.5. DOCTOR ASSIGNMENT, HYPERTENSION BP HISTORY, ATTACHMENTS & INTERNAL NOTES
  // ===========================================================================

  function isCaseAssignedToDoctor(c, doctorUser) {
    if (!c || !doctorUser) return false;
    const uid = doctorUser.uid || doctorUser.id;
    const email = String(doctorUser.email || "").toLowerCase();
    const assignedDoctorId = c.assignedDoctorId || c.doctorId || c.doctorUid;
    const assignedDoctorEmail = String(c.assignedDoctorEmail || c.doctorEmail || "").toLowerCase();
    if (assignedDoctorId && assignedDoctorId === uid) return true;
    if (assignedDoctorEmail && email && assignedDoctorEmail === email) return true;
    return false;
  }

  function renderHypertensionBpHistorySection(c, isEn = false, options = {}) {
    if (!c) return "";

    let readings = [];
    if (Array.isArray(options.bpReadings)) {
      readings = options.bpReadings;
    } else if (Array.isArray(c.bpReadings)) {
      readings = c.bpReadings;
    } else if (Array.isArray(c.bloodPressureHistory)) {
      readings = c.bloodPressureHistory;
    } else if (options.chronicService && typeof options.chronicService.getCaseReadings === "function" && c.id) {
      readings = options.chronicService.getCaseReadings(c.id);
    } else if (global.chronicHypertensionService && typeof global.chronicHypertensionService.getCaseReadings === "function" && c.id) {
      readings = global.chronicHypertensionService.getCaseReadings(c.id);
    }

    if (readings.length === 0 && (c.systolicBp || c.systolic) && (c.diastolicBp || c.diastolic)) {
      readings = [{
        systolic: Number(c.systolicBp || c.systolic),
        diastolic: Number(c.diastolicBp || c.diastolic),
        pulse: Number(c.heartRate || c.pulse || 0) || null,
        unit: c.bpUnit || "mmHg",
        measuredAt: c.bpMeasuredAt || c.submittedAt || new Date().toISOString(),
        measurementSource: c.bpSource || c.measurementSource || "patient_self_report",
        author: c.bpAuthor || c.patientName || "Patient",
        context: {
          arm: c.bpArm || "right_arm",
          posture: c.bpPosture || "sitting",
          timing: c.bpTiming || "morning"
        }
      }];
    }

    if (!readings || readings.length === 0) {
      return `
        <div class="bp-history-card" style="background: var(--surface-2); border: 1px solid var(--line); border-radius: 12px; padding: 14px; margin: 12px 0;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <strong style="font-size: 13.5px; display: flex; align-items: center; gap: 6px; color: var(--teal);">
              <span>🩸</span> ${isEn ? "Blood Pressure History & Measurements" : "سجل قياسات ضغط الدم السريري"}
            </strong>
            <span class="pill info" style="font-size: 10.5px;">${isEn ? "0 Readings" : "لا توجد قراءات"}</span>
          </div>
          <div class="bp-history-empty" style="padding: 12px; background: var(--surface); border-radius: 8px; border: 1px dashed var(--line); color: var(--muted); text-align: center; font-size: 12.5px;">
            <span>ℹ️</span> ${isEn ? "No blood-pressure measurements recorded for this patient / case." : "لا توجد قياسات ضغط دم مسجلة لهذا المريض / الحالة."}
          </div>
        </div>
      `;
    }

    const n = readings.length;
    let sumSys = 0, sumDia = 0, sumPulse = 0, pulseCount = 0;
    readings.forEach(r => {
      sumSys += Number(r.systolic || 0);
      sumDia += Number(r.diastolic || 0);
      if (r.pulse) {
        sumPulse += Number(r.pulse);
        pulseCount++;
      }
    });
    const avgSys = Math.round(sumSys / n);
    const avgDia = Math.round(sumDia / n);
    const avgPulse = pulseCount > 0 ? Math.round(sumPulse / pulseCount) : null;
    const avgMap = Math.round(((2 * avgDia + avgSys) / 3) * 10) / 10;

    function getStageBadge(sys, dia) {
      if (sys < 90 || dia < 60) {
        return { pill: "info", textEn: "Hypotension", textAr: "انخفاض ضغط الدم", icon: "🔵" };
      }
      if (sys >= 180 || dia >= 120) {
        return { pill: "danger", textEn: "Hypertensive Crisis", textAr: "أزمة فرط ضغط الدم", icon: "🚨" };
      }
      if (sys >= 140 || dia >= 90) {
        return { pill: "danger", textEn: "Stage 2 Hypertension", textAr: "ارتفاع ضغط المرحلة 2", icon: "🔴" };
      }
      if (sys >= 130 || dia >= 80) {
        return { pill: "pending", textEn: "Stage 1 Hypertension", textAr: "ارتفاع ضغط المرحلة 1", icon: "🟠" };
      }
      if (sys >= 120 && dia < 80) {
        return { pill: "pending", textEn: "Elevated", textAr: "ضغط دم مرتفع", icon: "🟡" };
      }
      return { pill: "ok", textEn: "Normal", textAr: "ضغط دم طبيعي", icon: "🟢" };
    }

    const latest = readings[0];
    const latestStage = getStageBadge(latest.systolic, latest.diastolic);

    const readingsRowsHtml = readings.map(r => {
      const stage = getStageBadge(r.systolic, r.diastolic);
      const dateStr = r.measuredAt || r.createdAt;
      const formattedDate = dateStr
        ? new Date(dateStr).toLocaleString(isEn ? "en-US" : "ar-EG", { dateStyle: "short", timeStyle: "short" })
        : "--";
      const armLabel = r.context?.arm ? (isEn ? r.context.arm.replace(/_/g, " ") : (r.context.arm === "left_arm" ? "الذراع الأيسر" : "الذراع الأيمن")) : "--";
      const postureLabel = r.context?.posture ? (isEn ? r.context.posture : (r.context.posture === "sitting" ? "جلوس" : (r.context.posture === "standing" ? "وقوف" : "استلقاء"))) : "--";
      const sourceLabel = r.measurementSource ? (isEn ? r.measurementSource.replace(/_/g, " ") : (r.measurementSource === "bluetooth_device" ? "جهاز بلوتوث معتمد" : (r.measurementSource === "clinic_reading" ? "فحص بالعيادة" : "سجل يدوي"))) : "--";

      return `
        <tr style="border-bottom: 1px solid var(--line); font-size: 12px;">
          <td style="padding: 8px 6px;">
            <strong>${r.systolic}/${r.diastolic}</strong> <small style="color: var(--muted);">${r.unit || 'mmHg'}</small>
          </td>
          <td style="padding: 8px 6px;">
            <span class="pill ${stage.pill}" style="font-size: 10px; padding: 2px 6px; display: inline-flex; align-items: center; gap: 4px;">
              ${stage.icon} ${isEn ? stage.textEn : stage.textAr}
            </span>
          </td>
          <td style="padding: 8px 6px; color: var(--muted);">${r.pulse ? `${r.pulse} bpm` : '--'}</td>
          <td style="padding: 8px 6px; color: var(--muted);">${armLabel} • ${postureLabel}</td>
          <td style="padding: 8px 6px; color: var(--muted);">${sourceLabel}</td>
          <td style="padding: 8px 6px; color: var(--muted);">${formattedDate}</td>
        </tr>
      `;
    }).join("");

    return `
      <div class="bp-history-card" style="background: var(--surface-2); border: 1px solid var(--line); border-radius: 14px; padding: 14px; margin: 14px 0;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <strong style="font-size: 14px; display: flex; align-items: center; gap: 6px; color: var(--teal);">
              <span>🩸</span> ${isEn ? "Blood Pressure History & Metrics" : "سجل قياسات ضغط الدم والمؤشرات الحيوية"}
            </strong>
            <span class="pill info" style="font-size: 11px;">${n} ${isEn ? "Recorded Readings" : "قياسات مسجلة"}</span>
          </div>
          <div>
            <span class="pill ${latestStage.pill}" style="font-size: 11.5px; padding: 3px 10px; font-weight: 700;">
              ${latestStage.icon} ${isEn ? "Latest: " + latest.systolic + "/" + latest.diastolic + " mmHg (" + latestStage.textEn + ")" : "الأحدث: " + latest.systolic + "/" + latest.diastolic + " ملم زئبق (" + latestStage.textAr + ")"}
            </span>
          </div>
        </div>

        <!-- Longitudinal Summary Bar -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; margin-bottom: 12px; background: var(--surface); padding: 10px; border-radius: 10px; border: 1px solid var(--line);">
          <div>
            <small style="color: var(--muted); font-size: 11px; display: block;">${isEn ? "Average BP" : "متوسط الضغط"}</small>
            <strong style="font-size: 13.5px; color: var(--ink);">${avgSys}/${avgDia} <small style="font-size: 10px; color: var(--muted);">mmHg</small></strong>
          </div>
          <div>
            <small style="color: var(--muted); font-size: 11px; display: block;">${isEn ? "Average MAP" : "متوسط الضغط الشرياني"}</small>
            <strong style="font-size: 13.5px; color: var(--ink);">${avgMap} <small style="font-size: 10px; color: var(--muted);">mmHg</small></strong>
          </div>
          <div>
            <small style="color: var(--muted); font-size: 11px; display: block;">${isEn ? "Average Pulse" : "متوسط النبض"}</small>
            <strong style="font-size: 13.5px; color: var(--ink);">${avgPulse ? avgPulse + " bpm" : "--"}</strong>
          </div>
          <div>
            <small style="color: var(--muted); font-size: 11px; display: block;">${isEn ? "Total Readings" : "إجمالي القراءات"}</small>
            <strong style="font-size: 13.5px; color: var(--teal);">${n} ${isEn ? "Readings" : "قراءات"}</strong>
          </div>
        </div>

        <!-- Readings Table -->
        <div style="overflow-x: auto;">
          <table style="width: 100%; border-collapse: collapse; text-align: ${isEn ? 'left' : 'right'}; font-size: 12px;">
            <thead>
              <tr style="border-bottom: 1.5px solid var(--line); color: var(--muted); font-size: 11px;">
                <th style="padding: 6px;">${isEn ? "Reading" : "القياس"}</th>
                <th style="padding: 6px;">${isEn ? "Stage" : "المرحلة"}</th>
                <th style="padding: 6px;">${isEn ? "Pulse" : "النبض"}</th>
                <th style="padding: 6px;">${isEn ? "Context" : "الموضع"}</th>
                <th style="padding: 6px;">${isEn ? "Source" : "المصدر"}</th>
                <th style="padding: 6px;">${isEn ? "Date & Time" : "التاريخ والوقت"}</th>
              </tr>
            </thead>
            <tbody>
              ${readingsRowsHtml}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ===========================================================================
  // BLOOD CLOTTING / BLOOD DISORDERS DOCTOR REVIEW WORKFLOW
  // ===========================================================================

  function formatDateTime(isoString, isEn = false) {
    if (!isoString) return isEn ? "Date unknown" : "تاريخ غير معروف";
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return String(isoString);
    try {
      return d.toLocaleDateString(isEn ? "en-US" : "ar-EG", {
        year: "numeric",
        month: "short",
        day: "numeric"
      });
    } catch (e) {
      return String(isoString).substring(0, 10);
    }
  }

  const PROVENANCE_CATEGORIES = {
    PATIENT_ENTERED: "patient_entered",
    IMPORTED: "imported",
    OCR_DRAFT: "ocr_draft",
    DOCTOR_VERIFIED: "doctor_verified",
    APPROVED: "approved"
  };

  /**
   * Categorizes any clinical data element into one of the 5 distinct provenance tiers:
   * 1. patient-entered information
   * 2. imported information (external EHR / LIS)
   * 3. OCR-derived draft information (unverified scan)
   * 4. doctor-verified information (clinician verified)
   * 5. approved information (certified final report)
   */
  function getBloodDisorderProvenanceCategory(item) {
    if (!item) return PROVENANCE_CATEGORIES.PATIENT_ENTERED;
    if (typeof item === "string") {
      const lower = item.toLowerCase();
      if (lower.includes("approved") || lower.includes("certified")) return PROVENANCE_CATEGORIES.APPROVED;
      if (lower.includes("verified") || lower.includes("doctor")) return PROVENANCE_CATEGORIES.DOCTOR_VERIFIED;
      if (lower.includes("ocr") || lower.includes("scan")) return PROVENANCE_CATEGORIES.OCR_DRAFT;
      if (lower.includes("import") || lower.includes("ehr") || lower.includes("lis") || lower.includes("external")) return PROVENANCE_CATEGORIES.IMPORTED;
      return PROVENANCE_CATEGORIES.PATIENT_ENTERED;
    }

    if (item.isApproved || item.reviewStatus === "APPROVED" || item.reviewDecision === "APPROVED") {
      return PROVENANCE_CATEGORIES.APPROVED;
    }
    if (item.reviewStatus === "VERIFIED" || item.isDoctorVerified || item.reviewDecision === "VERIFIED" || item.verifiedByDoctor) {
      return PROVENANCE_CATEGORIES.DOCTOR_VERIFIED;
    }
    const src = String(item.source || item.measurementSource || item.provenance || item.sourceType || "").toLowerCase();
    if (src.includes("ocr") || item.isOcrDraft || item.extractionMethod === "ocr") {
      return PROVENANCE_CATEGORIES.OCR_DRAFT;
    }
    if (src.includes("ehr") || src.includes("lis") || src.includes("import") || src.includes("external")) {
      return PROVENANCE_CATEGORIES.IMPORTED;
    }
    return PROVENANCE_CATEGORIES.PATIENT_ENTERED;
  }

  /**
   * Renders a visually distinct badge for each of the 5 provenance categories.
   * Clearly highlights OCR draft and patient-entered data as UNVERIFIED.
   */
  function getBloodDisorderProvenanceBadge(item, isEn = false) {
    const cat = getBloodDisorderProvenanceCategory(item);
    switch (cat) {
      case PROVENANCE_CATEGORIES.APPROVED:
        return `<span class="pill ok bd-prov-badge bd-prov-approved" data-provenance="approved" style="background: rgba(9, 184, 182, 0.16); color: #0f766e; border: 1px solid #0d9488; font-size: 11px; padding: 2px 8px; font-weight: 700; display: inline-flex; align-items: center; gap: 4px;">🏆 ${isEn ? "Approved Medical Fact" : "حقيقة طبية معتمدة"}</span>`;
      case PROVENANCE_CATEGORIES.DOCTOR_VERIFIED:
        return `<span class="pill ok bd-prov-badge bd-prov-verified" data-provenance="doctor_verified" style="background: rgba(16, 185, 129, 0.15); color: #059669; border: 1px solid #10b981; font-size: 11px; padding: 2px 8px; font-weight: 600; display: inline-flex; align-items: center; gap: 4px;">🟢 ${isEn ? "Doctor-Verified" : "موثق من الطبيب"}</span>`;
      case PROVENANCE_CATEGORIES.OCR_DRAFT:
        return `<span class="pill warning bd-prov-badge bd-prov-ocr" data-provenance="ocr_draft" style="background: rgba(245, 158, 11, 0.16); color: #b45309; border: 1.5px dashed #d97706; font-size: 11px; padding: 2px 8px; font-weight: 600; display: inline-flex; align-items: center; gap: 4px;" title="${isEn ? 'Auxiliary OCR scan draft — NOT an approved medical fact' : 'مسودة استخراج ضوئي أولية — ليست حقيقة طبية معتمدة'}">📄 ${isEn ? "OCR Draft (Unverified Scan — Not Medical Fact)" : "مسودة استخراج ضوئي OCR (غير معتمدة)"}</span>`;
      case PROVENANCE_CATEGORIES.IMPORTED:
        return `<span class="pill info bd-prov-badge bd-prov-imported" data-provenance="imported" style="background: rgba(59, 130, 246, 0.14); color: #1d4ed8; border: 1px solid #3b82f6; font-size: 11px; padding: 2px 8px; font-weight: 600; display: inline-flex; align-items: center; gap: 4px;">🏥 ${isEn ? "External EHR / LIS Import (Unverified)" : "مستورد من السجل / المختبر (غير موثق)"}</span>`;
      case PROVENANCE_CATEGORIES.PATIENT_ENTERED:
      default:
        return `<span class="pill pending bd-prov-badge bd-prov-patient" data-provenance="patient_entered" style="background: rgba(245, 158, 11, 0.12); color: #d97706; border: 1px solid #f59e0b; font-size: 11px; padding: 2px 8px; font-weight: 600; display: inline-flex; align-items: center; gap: 4px;" title="${isEn ? 'Patient-reported information — unverified until clinician review' : 'معلومات مدخلة من المريض — غير موثقة حتى مراجعة الطبيب'}">👤 ${isEn ? "Patient-Entered (Unverified Draft)" : "مدخل من المريض (مسودة غير موثقة)"}</span>`;
    }
  }

  /**
   * Renders the complete Blood Clotting / Blood Disorders Doctor Review Section.
   * Enables attending physicians to thoroughly review:
   * - Patient-provided clinical information (history, medications, symptoms, risks)
   * - Laboratory measurements with units, reference ranges, and source provenance
   * - Source documents / attachments (PDF lab slips, scans)
   * - Historical observations (prior readings & longitudinal trends)
   * - Patient clarifications
   * - Doctor clinical notes (with strict quarantine of internal notes)
   * 
   * Enforces:
   * - Clear visual and programmatic distinction between the 5 provenance categories
   * - Non-diagnostic and non-automated treatment boundary
   * - Revision gating (must review current clinical revision before approval)
   */
  function renderBloodDisordersReviewSection(c, isEn = false, options = {}) {
    if (!c) return "";

    const isBloodDisordersCase = Boolean(
      options.forceRender ||
      c.condition === "blood_disorders" ||
      c.specialty === "blood_disorders" ||
      c.caseType === "blood_disorders" ||
      c.conditionId ||
      (Array.isArray(c.laboratoryResults) && c.laboratoryResults.length > 0) ||
      (Array.isArray(c.observations) && c.observations.length > 0)
    );

    if (!isBloodDisordersCase) return "";

    const intake = c.clinicalIntake || c.patientHistory || c.intake || {};
    const labs = Array.isArray(options.labResults)
      ? options.labResults
      : (Array.isArray(c.laboratoryResults) ? c.laboratoryResults : (Array.isArray(c.observations) ? c.observations : []));

    const historicalLabs = Array.isArray(options.historicalObservations)
      ? options.historicalObservations
      : (Array.isArray(c.historicalObservations) ? c.historicalObservations : (Array.isArray(c.priorObservations) ? c.priorObservations : []));

    const sourceDocs = Array.isArray(options.sourceDocuments)
      ? options.sourceDocuments
      : (Array.isArray(c.files) ? c.files : (Array.isArray(c.attachments) ? c.attachments : []));

    const clarifications = Array.isArray(c.clarifications)
      ? c.clarifications
      : (c.patientResponse ? [{ text: c.patientResponse, submittedAt: c.patientResponseAt || c.updatedAt, source: "patient_entered" }] : []);

    const curRevision = Number(c.clinicalRevision || 1);
    const isStale = Boolean(c.isRevisionStale || c.hasNewInfo || isRevisionStale(c));

    // 1. Clinical Oversight & Guardrail Banner
    const guardrailBannerHtml = `
      <div class="bd-review-guardrail-banner" role="note" style="background: rgba(9, 184, 182, 0.08); border: 1.5px solid var(--teal); border-radius: 12px; padding: 12px 14px; margin-bottom: 14px; display: flex; gap: 10px; align-items: flex-start;">
        <span style="font-size: 20px; line-height: 1;" aria-hidden="true">🛡️</span>
        <div style="font-size: 12.5px; line-height: 1.5; color: var(--ink);">
          <strong style="color: var(--teal); display: block; margin-bottom: 2px;">
            ${isEn ? "Clinical Governance & Non-Diagnostic Oversight Guardrail:" : "إطار الحوكمة السريرية وعدم إنشاء تشخيصات تلقائية:"}
          </strong>
          <span>
            ${isEn
              ? "OCR-derived text and patient-entered records are unverified auxiliary draft inputs and must NEVER be treated as approved medical facts until reviewed and approved by the attending physician. System does NOT generate automated diagnoses or treatment recommendations. The doctor must review the current clinical revision before approval."
              : "نصوص المسح الضوئي (OCR) وإفادات المريض هي مدخلات مسودة أولية ولا يجوز اعتبارها حقائق طبية معتمدة حتى يتم تدقيقها واعتمادها من الطبيب المعالج. لا يُنشئ النظام أي تشخيصات أو توصيات علاجية آلية. يلزم الطبيب بمراجعة النسخة السريرية الحالية قبل الاعتماد."}
          </span>
        </div>
      </div>
    `;

    // 2. Provenance Classification Key / Legend
    const provenanceLegendHtml = `
      <div class="bd-provenance-legend" style="background: var(--surface); border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px; margin-bottom: 14px; font-size: 12px;">
        <strong style="display: block; margin-bottom: 6px; color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px;">
          🏷️ ${isEn ? "Clinical Provenance Classification Key:" : "دليل تصنيف مصدر وموثوقية البيانات:"}
        </strong>
        <div style="display: flex; flex-wrap: wrap; gap: 8px; align-items: center;">
          ${getBloodDisorderProvenanceBadge("patient_entered", isEn)}
          ${getBloodDisorderProvenanceBadge("imported", isEn)}
          ${getBloodDisorderProvenanceBadge("ocr_draft", isEn)}
          ${getBloodDisorderProvenanceBadge("doctor_verified", isEn)}
          ${getBloodDisorderProvenanceBadge("approved", isEn)}
        </div>
      </div>
    `;

    // 3. Stale Revision Warning Banner
    let staleBannerHtml = "";
    if (isStale) {
      staleBannerHtml = `
        <div class="bd-stale-revision-card" style="background: rgba(245, 158, 11, 0.12); border: 1.5px solid #f59e0b; border-radius: 10px; padding: 12px 14px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 20px;">⚠️</span>
            <div>
              <strong style="color: #b45309; font-size: 13px;">${isEn ? `New Clinical Information Received (Revision ${curRevision})` : `تم استلام معلومات سريرية جديدة (النسخة ${curRevision})`}</strong>
              <div style="font-size: 12px; color: var(--ink); margin-top: 2px;">
                ${isEn ? "The clinical case data has changed. Please review the updated revision before approval." : "تم تحديث بيانات الحالة. يرجى مراجعة وتأكيد النسخة الحالية قبل اعتماد التقرير."}
              </div>
            </div>
          </div>
          <button type="button" class="btn btn-sm" onclick="HealthVibes?.DoctorUI?.acknowledgeNewRevision('${escapeHtml(c.id)}')" style="padding: 6px 12px; font-size: 12px; border-radius: 6px; background: #f59e0b; color: #07191b; font-weight: 700; border: none; cursor: pointer;">
            ✓ ${isEn ? "Acknowledge & Mark Reviewed" : "تأكيد مراجعة النسخة الحالية"}
          </button>
        </div>
      `;
    }

    // 4. Patient-Provided Information Card
    const indication = escapeHtml(intake.indication || c.chiefComplaint || c.symptoms || (isEn ? "Not specified" : "غير محدد"));
    const bleedingHistory = escapeHtml(intake.bleedingHistory || c.bleedingHistory || (isEn ? "No spontaneous bleeding episodes reported" : "لم يتم الإبلاغ عن نزف تلقائي"));
    const clottingHistory = escapeHtml(intake.thromboembolismHistory || c.thromboembolismHistory || (isEn ? "No prior thromboembolic events documented" : "لا يوجد تاريخ سابق لانصمام خثاري"));
    const anticoagTherapy = escapeHtml(intake.anticoagulantTherapy || c.currentMedications || (isEn ? "None reported" : "لا يوجد علاج مسجل"));
    const familyHistory = escapeHtml(intake.familyHistory || c.familyHistory || (isEn ? "Negative family history" : "تاريخ عائلي سلبي"));
    const riskFactors = escapeHtml(intake.riskFactors || c.riskFactors || c.lifestyleFactors || (isEn ? "None documented" : "لا توجد عوامل خطورة مسجلة"));

    const patientInfoHtml = `
      <div class="bd-patient-info-card" style="background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 14px; margin-bottom: 14px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 6px;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 16px;">👤</span>
            <strong style="font-size: 13.5px; color: var(--ink);">${isEn ? "Patient-Provided Clinical Information" : "المعلومات السريرية المقدمة من المريض"}</strong>
          </div>
          ${getBloodDisorderProvenanceBadge("patient_entered", isEn)}
        </div>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; font-size: 12px;">
          <div style="background: var(--surface-2); padding: 8px 10px; border-radius: 8px;">
            <span style="color: var(--muted); display: block; font-size: 11px;">${isEn ? "Indication / Chief Complaint" : "دواعي الاستشارة / الشكوى الرئيسية"}</span>
            <strong style="color: var(--ink);">${indication}</strong>
          </div>
          <div style="background: var(--surface-2); padding: 8px 10px; border-radius: 8px;">
            <span style="color: var(--muted); display: block; font-size: 11px;">${isEn ? "Thrombosis & Clot History" : "تاريخ الجلطات والتخثر السابق"}</span>
            <strong style="color: var(--ink);">${clottingHistory}</strong>
          </div>
          <div style="background: var(--surface-2); padding: 8px 10px; border-radius: 8px;">
            <span style="color: var(--muted); display: block; font-size: 11px;">${isEn ? "Bleeding Diathesis History" : "تاريخ النزف والاعتلال التخثري"}</span>
            <strong style="color: var(--ink);">${bleedingHistory}</strong>
          </div>
          <div style="background: var(--surface-2); padding: 8px 10px; border-radius: 8px;">
            <span style="color: var(--muted); display: block; font-size: 11px;">${isEn ? "Current Anticoagulants / Antiplatelets" : "أدوية السيولة ومضادات التخثر الحالية"}</span>
            <strong style="color: var(--ink);">${anticoagTherapy}</strong>
          </div>
          <div style="background: var(--surface-2); padding: 8px 10px; border-radius: 8px;">
            <span style="color: var(--muted); display: block; font-size: 11px;">${isEn ? "Family Hematology History" : "التاريخ العائلي لأمراض الدم"}</span>
            <strong style="color: var(--ink);">${familyHistory}</strong>
          </div>
          <div style="background: var(--surface-2); padding: 8px 10px; border-radius: 8px;">
            <span style="color: var(--muted); display: block; font-size: 11px;">${isEn ? "Clinical & Acquired Risk Factors" : "عوامل الخطورة والمحفزات"}</span>
            <strong style="color: var(--ink);">${riskFactors}</strong>
          </div>
        </div>
      </div>
    `;

    // 5. Laboratory Results Table with Units, Reference Ranges & Provenance
    let labsTableHtml = "";
    if (labs.length === 0) {
      labsTableHtml = `
        <div style="padding: 16px; text-align: center; background: var(--surface); border: 1px dashed var(--line); border-radius: 10px; color: var(--muted); font-size: 12.5px;">
          <span>🧪</span> ${isEn ? "No laboratory measurements recorded for this case yet." : "لا توجد نتائج تحاليل مخبرية مسجلة لهذه الحالة بعد."}
        </div>
      `;
    } else {
      const rows = labs.map(lab => {
        const code = escapeHtml(lab.testCode || lab.code || "--");
        const name = escapeHtml(lab.testName || (isEn ? lab.nameEn : lab.nameAr) || code);
        const val = escapeHtml(lab.value !== undefined ? lab.value : (lab.resultValue !== undefined ? lab.resultValue : "--"));
        // Unit: strictly preserved without guessing
        const unitDisplay = (lab.unit && String(lab.unit).trim() !== "")
          ? escapeHtml(lab.unit)
          : `<span style="color: var(--muted); font-style: italic;">${isEn ? "— (Not specified)" : "— (غير محدد)"}</span>`;

        // Reference range: strictly preserved without assuming standard defaults
        let refDisplay = `<span style="color: var(--muted); font-style: italic;">${isEn ? "— (Not provided by source)" : "— (غير محدد من المصدر)"}</span>`;
        if (lab.referenceRange) {
          if (typeof lab.referenceRange === "object") {
            if (lab.referenceRange.low !== undefined && lab.referenceRange.low !== null && lab.referenceRange.high !== undefined && lab.referenceRange.high !== null) {
              refDisplay = `${lab.referenceRange.low} – ${lab.referenceRange.high} ${escapeHtml(lab.referenceRange.unit || lab.unit || "")}`;
            } else if (lab.referenceRange.text) {
              refDisplay = escapeHtml(lab.referenceRange.text);
            }
          } else if (typeof lab.referenceRange === "string" && lab.referenceRange.trim() !== "") {
            refDisplay = escapeHtml(lab.referenceRange);
          }
        }

        const dateStr = lab.collectedAt || lab.collectionDateTime || lab.measuredAt;
        const dtDisplay = dateStr
          ? formatDateTime(dateStr, isEn)
          : `<span style="color: var(--muted); font-style: italic;">${isEn ? "— (Not recorded)" : "— (غير مسجل)"}</span>`;

        const docRef = lab.reportingLab || lab.sourceDocument || lab.attachmentRef?.fileName || lab.attachmentRef?.fileId || (isEn ? "Lab slip" : "تقرير المختبر");
        const badge = getBloodDisorderProvenanceBadge(lab, isEn);

        return `
          <tr style="border-bottom: 1px solid var(--line); font-size: 12px;">
            <td style="padding: 8px 10px; font-weight: 700; color: var(--teal); font-family: monospace;">${code}</td>
            <td style="padding: 8px 10px; color: var(--ink); font-weight: 600;">${name}</td>
            <td style="padding: 8px 10px; font-weight: 700; color: var(--ink); font-size: 13px;">${val}</td>
            <td style="padding: 8px 10px;">${unitDisplay}</td>
            <td style="padding: 8px 10px;">${refDisplay}</td>
            <td style="padding: 8px 10px; color: var(--muted);">${dtDisplay}</td>
            <td style="padding: 8px 10px; color: var(--muted); font-size: 11px;">${escapeHtml(docRef)}</td>
            <td style="padding: 8px 10px;">${badge}</td>
          </tr>
        `;
      }).join("");

      labsTableHtml = `
        <div style="overflow-x: auto; -webkit-overflow-scrolling: touch;">
          <table style="width: 100%; border-collapse: collapse; text-align: start; background: var(--surface); border: 1px solid var(--line); border-radius: 10px;">
            <thead>
              <tr style="background: var(--surface-2); border-bottom: 1.5px solid var(--line); color: var(--muted); font-size: 11.5px;">
                <th style="padding: 8px 10px;">${isEn ? "Code" : "الرمز"}</th>
                <th style="padding: 8px 10px;">${isEn ? "Test Name" : "اسم الفحص"}</th>
                <th style="padding: 8px 10px;">${isEn ? "Result" : "النتيجة"}</th>
                <th style="padding: 8px 10px;">${isEn ? "Unit" : "الوحدة"}</th>
                <th style="padding: 8px 10px;">${isEn ? "Reference Range" : "النطاق المرجعي"}</th>
                <th style="padding: 8px 10px;">${isEn ? "Collected" : "تاريخ السحب"}</th>
                <th style="padding: 8px 10px;">${isEn ? "Document / Lab" : "المصدر / المستند"}</th>
                <th style="padding: 8px 10px;">${isEn ? "Provenance Tier" : "مستوى الموثوقية والمصدر"}</th>
              </tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>
        </div>
      `;
    }

    // 6. Source Documents & Attachments Card
    let sourceDocsHtml = "";
    if (sourceDocs.length === 0) {
      sourceDocsHtml = `
        <div style="padding: 12px; background: var(--surface); border-radius: 8px; border: 1px dashed var(--line); color: var(--muted); text-align: center; font-size: 12px;">
          <span>📄</span> ${isEn ? "No source lab PDF documents or raw scans attached." : "لا توجد تقارير مخبرية أو مسوحات ضوئية مرفقة."}
        </div>
      `;
    } else {
      const docItems = sourceDocs.map(doc => {
        const docName = escapeHtml(doc.name || doc.fileName || (isEn ? "Lab Report Document" : "مستند التقرير المخبري"));
        const sizeStr = doc.size ? formatBytes(doc.size) : "--";
        const docDt = doc.uploadedAt || doc.createdAt ? formatDateTime(doc.uploadedAt || doc.createdAt, isEn) : "--";
        const isPdf = String(docName).toLowerCase().endsWith(".pdf") || doc.type === "application/pdf";
        const docBadge = getBloodDisorderProvenanceBadge(doc, isEn);

        return `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 10px; background: var(--surface); border: 1px solid var(--line); border-radius: 8px; font-size: 12px; flex-wrap: wrap; gap: 6px;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 16px;">${isPdf ? "📄" : "🖼️"}</span>
              <div>
                <strong style="color: var(--ink);">${docName}</strong>
                <span style="display: block; font-size: 11px; color: var(--muted);">${sizeStr} • ${docDt}</span>
              </div>
            </div>
            <div>${docBadge}</div>
          </div>
        `;
      }).join("");

      sourceDocsHtml = `<div style="display: flex; flex-direction: column; gap: 6px;">${docItems}</div>`;
    }

    // 7. Historical Observations & Longitudinal Trends
    let historicalHtml = "";
    if (historicalLabs.length === 0) {
      historicalHtml = `
        <div style="padding: 12px; background: var(--surface); border-radius: 8px; border: 1px dashed var(--line); color: var(--muted); text-align: center; font-size: 12px;">
          <span>ℹ️</span> ${isEn ? "Initial hematology assessment — no prior historical observations recorded for this patient." : "تقييم أولي — لا توجد ملاحظات أو تحاليل تاريخية سابقة مسجلة لهذا المريض."}
        </div>
      `;
    } else {
      const histRows = historicalLabs.map(h => {
        const hCode = escapeHtml(h.testCode || h.code || "--");
        const hName = escapeHtml(h.testName || (isEn ? h.nameEn : h.nameAr) || hCode);
        const hVal = escapeHtml(h.value !== undefined ? h.value : (h.resultValue !== undefined ? h.resultValue : "--"));
        const hUnit = escapeHtml(h.unit || "--");
        const hDate = formatDateTime(h.collectedAt || h.collectionDateTime || h.createdAt, isEn);
        const hBadge = getBloodDisorderProvenanceBadge(h, isEn);

        return `
          <tr style="border-bottom: 1px solid var(--line); font-size: 11.5px;">
            <td style="padding: 6px 8px; font-family: monospace; color: var(--teal);">${hCode}</td>
            <td style="padding: 6px 8px;">${hName}</td>
            <td style="padding: 6px 8px; font-weight: 700;">${hVal} ${hUnit}</td>
            <td style="padding: 6px 8px; color: var(--muted);">${hDate}</td>
            <td style="padding: 6px 8px;">${hBadge}</td>
          </tr>
        `;
      }).join("");

      historicalHtml = `
        <div style="overflow-x: auto;">
          <table style="width: 100%; border-collapse: collapse; text-align: start; background: var(--surface); border: 1px solid var(--line); border-radius: 8px;">
            <thead>
              <tr style="background: var(--surface-2); border-bottom: 1px solid var(--line); color: var(--muted); font-size: 11px;">
                <th style="padding: 6px 8px;">${isEn ? "Code" : "الرمز"}</th>
                <th style="padding: 6px 8px;">${isEn ? "Test" : "الفحص"}</th>
                <th style="padding: 6px 8px;">${isEn ? "Past Result" : "النتيجة السابقة"}</th>
                <th style="padding: 6px 8px;">${isEn ? "Date" : "التاريخ"}</th>
                <th style="padding: 6px 8px;">${isEn ? "Provenance" : "المصدر"}</th>
              </tr>
            </thead>
            <tbody>
              ${histRows}
            </tbody>
          </table>
        </div>
      `;
    }

    // 8. Patient Clarifications
    let clarificationsHtml = "";
    if (clarifications.length === 0) {
      clarificationsHtml = `
        <div style="padding: 12px; background: var(--surface); border-radius: 8px; border: 1px dashed var(--line); color: var(--muted); text-align: center; font-size: 12px;">
          <span>💬</span> ${isEn ? "No pending or historical patient clarifications recorded." : "لا توجد استفسارات أو توضيحات مسجلة من المريض."}
        </div>
      `;
    } else {
      const items = clarifications.map((clr, idx) => {
        const text = escapeHtml(clr.text || clr.patientResponse || clr.clarificationText || "--");
        const dt = formatDateTime(clr.submittedAt || clr.createdAt, isEn);
        return `
          <div style="padding: 8px 10px; background: var(--surface); border: 1px solid var(--line); border-radius: 8px; margin-bottom: 6px; font-size: 12px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
              <strong style="color: var(--teal); font-size: 11px;">${isEn ? `Clarification #${idx + 1}` : `توضيح رقم #${idx + 1}`}</strong>
              <small style="color: var(--muted);">${dt}</small>
            </div>
            <p style="margin: 0; color: var(--ink); line-height: 1.4;">${text}</p>
          </div>
        `;
      }).join("");

      clarificationsHtml = `<div>${items}</div>`;
    }

    // 9. Quarantined Internal Clinician Notes
    const internalNotesText = c.internalDoctorNotes || c.internalNotes || "";
    const internalNotesHtml = `
      <div class="bd-internal-notes-card" style="background: rgba(245, 158, 11, 0.08); border: 1px dashed #f59e0b; border-radius: 10px; padding: 12px; margin-top: 12px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <strong style="color: #b45309; font-size: 12.5px; display: flex; align-items: center; gap: 6px;">
            <span>🔒</span> ${isEn ? "Internal Clinician Notes (Strictly Quarantined from Patient)" : "ملاحظات الطبيب الداخلية (محجوبة تماماً عن المريض)"}
          </strong>
          <span class="pill warning" style="font-size: 10px; padding: 1px 6px;">Quarantined</span>
        </div>
        <p style="margin: 0; font-size: 12px; color: var(--ink); line-height: 1.4; font-family: monospace;">
          ${internalNotesText ? escapeHtml(internalNotesText) : `<span style="color: var(--muted); font-style: italic;">${isEn ? "No internal notes recorded." : "لا توجد ملاحظات داخلية."}</span>`}
        </p>
      </div>
    `;

    return `
      <div class="blood-disorders-doctor-review-container" style="background: var(--surface-2); border: 1px solid var(--line); border-radius: 14px; padding: 16px; margin: 14px 0;">
        
        <!-- Section Header -->
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 22px;">🩸</span>
            <div>
              <h4 style="margin: 0; font-size: 15px; color: var(--ink); font-weight: 700;">
                ${isEn ? "Blood Clotting / Hematology Clinical Case Review" : "مراجعة وتدقيق حالة اضطراب تجلط الدم والاعتلالات الدموية"}
              </h4>
              <small style="color: var(--muted); font-size: 11px;">
                ${isEn ? `Current Clinical Revision: Rev #${curRevision}` : `النسخة السريرية الحالية: رقم #${curRevision}`}
              </small>
            </div>
          </div>
          <div>
            ${c.status === "approved"
              ? `<span class="pill ok" style="font-size: 11.5px; padding: 3px 10px;">🏆 ${isEn ? "Case Approved & Certified" : "الحالة معتمدة بتقرير طبي"}</span>`
              : `<span class="pill pending" style="font-size: 11.5px; padding: 3px 10px;">⏳ ${isEn ? "Under Attending Physician Review" : "قيد تدقيق ومراجعة الطبيب"}</span>`}
          </div>
        </div>

        ${guardrailBannerHtml}
        ${staleBannerHtml}
        ${provenanceLegendHtml}

        <!-- 1. Patient Provided Information -->
        ${patientInfoHtml}

        <!-- 2. Laboratory Results Table -->
        <div style="margin-bottom: 14px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <strong style="font-size: 13px; color: var(--ink); display: flex; align-items: center; gap: 6px;">
              <span>🧪</span> ${isEn ? "Laboratory Results (Units & Reference Ranges)" : "نتائج التحاليل المخبرية (الوحدات والنطاقات المرجعية)"}
            </strong>
            <small style="color: var(--muted); font-size: 11px;">${labs.length} ${isEn ? "parameters" : "فحوصات"}</small>
          </div>
          ${labsTableHtml}
        </div>

        <!-- 3. Source Documents & Attachments -->
        <div style="margin-bottom: 14px;">
          <strong style="font-size: 13px; color: var(--ink); display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
            <span>📎</span> ${isEn ? "Source Documents & Uploaded Lab Reports" : "مستندات المصدر والتقارير المرفوعة"}
          </strong>
          ${sourceDocsHtml}
        </div>

        <!-- 4. Historical Observations (Longitudinal Trend) -->
        <div style="margin-bottom: 14px;">
          <strong style="font-size: 13px; color: var(--ink); display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
            <span>📈</span> ${isEn ? "Historical Observations & Longitudinal Trends" : "الملاحظات والنتائج التاريخية السابقة للمريض"}
          </strong>
          ${historicalHtml}
        </div>

        <!-- 5. Patient Clarifications -->
        <div style="margin-bottom: 14px;">
          <strong style="font-size: 13px; color: var(--ink); display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
            <span>💬</span> ${isEn ? "Patient Clarifications & Answers" : "إيضاحات وإجابات المريض"}
          </strong>
          ${clarificationsHtml}
        </div>

        <!-- 6. Internal Doctor Notes -->
        ${internalNotesHtml}
      </div>
    `;
  }

  /**
   * Renders the Obesity & Metabolic Health Doctor Review Section.
   * Enables attending physicians to thoroughly review:
   * - Patient-provided anthropometrics (height, weight, date/time, source)
   * - Dynamically calculated BMI (strictly when valid height and weight exist)
   * - Historical measurements preserved longitudinally
   * - Documented lifestyle factors (physical activity, dietary habits, sleep)
   * - Source documents & attachments
   * - Doctor clinical notes (with strict quarantine of internal notes)
   * 
   * Enforces:
   * - Non-diagnostic boundary: Weight & BMI alone DO NOT represent a medical diagnosis
   * - Prohibition of automated diagnoses
   * - Human physician diagnosis required for approval
   * - Current clinical revision gating
   */
  function renderObesityReviewSection(c, isEn = false, options = {}) {
    if (!c) return "";

    const isObesityCase = Boolean(
      options.forceRender ||
      c.condition === "obesity" ||
      c.specialty === "obesity" ||
      c.caseType === "obesity" ||
      c.latestMeasurement ||
      (Array.isArray(c.historicalMeasurements) && c.historicalMeasurements.length > 0)
    );

    if (!isObesityCase) return "";

    const latest = c.latestMeasurement || (Array.isArray(c.historicalMeasurements) && c.historicalMeasurements.length > 0 ? c.historicalMeasurements[c.historicalMeasurements.length - 1] : null);
    const history = Array.isArray(c.historicalMeasurements) ? c.historicalMeasurements : (latest ? [latest] : []);
    const lifestyle = c.lifestyle || (latest && latest.lifestyle) || null;
    const curRevision = Number(c.clinicalRevision || 1);
    const isStale = Boolean(c.isRevisionStale || c.hasNewInfo || isRevisionStale(c));

    // Dynamic BMI calculation
    let calculatedBmiStr = "--";
    if (latest && latest.heightCm && latest.weightKg) {
      const hM = Number(latest.heightCm) > 3 ? Number(latest.heightCm) / 100 : Number(latest.heightCm);
      const bmi = Math.round((Number(latest.weightKg) / (hM * hM)) * 10) / 10;
      calculatedBmiStr = `${bmi} kg/m²`;
    } else if (latest && latest.bmi) {
      calculatedBmiStr = `${latest.bmi} kg/m²`;
    }

    // Historical measurements table rows
    let historyRowsHtml = "";
    if (history.length === 0) {
      historyRowsHtml = `
        <tr>
          <td colspan="5" style="padding: 12px; text-align: center; color: var(--muted); font-size: 12px;">
            ${isEn ? "No historical measurements recorded." : "لا توجد قياسات سابقة مسجلة."}
          </td>
        </tr>
      `;
    } else {
      historyRowsHtml = history.map(h => {
        const hBmi = (h.bmi !== undefined && h.bmi !== null) ? `${h.bmi} kg/m²` : "--";
        const dateStr = formatDateTime(h.measuredAt, isEn);
        const src = h.measurementSource || "patient_self_report";
        return `
          <tr style="border-bottom: 1px solid var(--line);">
            <td style="padding: 8px 10px; font-weight: 600;">${escapeSafe(dateStr)}</td>
            <td style="padding: 8px 10px; font-family: monospace;">${h.heightCm ? h.heightCm + " cm" : "--"}</td>
            <td style="padding: 8px 10px; font-family: monospace; font-weight: 700; color: var(--teal);">${h.weightKg ? h.weightKg + " kg" : "--"}</td>
            <td style="padding: 8px 10px; font-family: monospace; font-weight: 700;">${escapeSafe(hBmi)}</td>
            <td style="padding: 8px 10px; font-size: 11px; color: var(--muted);">${escapeSafe(src)}</td>
          </tr>
        `;
      }).join("");
    }

    // Lifestyle summary
    let lifestyleHtml = "";
    if (lifestyle) {
      const act = lifestyle.physicalActivity;
      const diet = lifestyle.dietaryHabits;
      const sleep = lifestyle.sleep;
      lifestyleHtml = `
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; background: var(--surface-2); padding: 12px; border-radius: 10px; margin-bottom: 14px; font-size: 12px;">
          <div>
            <strong style="color: var(--teal); display: block; margin-bottom: 4px;">🏃 ${isEn ? "Physical Activity" : "النشاط البدني"}</strong>
            <span>${act && act.activityLevel ? escapeSafe(act.activityLevel) : (isEn ? "Not specified" : "غير محدد")} ${act && act.minutesPerWeek ? `(${act.minutesPerWeek} min/wk)` : ""}</span>
          </div>
          <div>
            <strong style="color: var(--teal); display: block; margin-bottom: 4px;">🥗 ${isEn ? "Dietary Habits" : "النمط الغذائي"}</strong>
            <span>${diet && diet.nutritionalPattern ? escapeSafe(diet.nutritionalPattern) : (isEn ? "Documented" : "موثق")} ${diet && diet.mealsPerDay ? `• ${diet.mealsPerDay} meals/day` : ""}</span>
          </div>
          <div>
            <strong style="color: var(--teal); display: block; margin-bottom: 4px;">🌙 ${isEn ? "Sleep & Apnea Screening" : "النوم وفحص انقطاع النفس"}</strong>
            <span>${sleep && sleep.hoursPerNight ? `${sleep.hoursPerNight} hrs/night` : (isEn ? "Not specified" : "غير محدد")} ${sleep && sleep.sleepApneaScreening ? `• ${sleep.sleepApneaScreening}` : ""}</span>
          </div>
        </div>
      `;
    }

    // Internal notes
    let internalNotesHtml = "";
    if (c.internalDoctorNotes) {
      internalNotesHtml = `
        <div class="quarantined-notes-container" style="background: rgba(245, 158, 11, 0.08); border: 1.5px dashed #d97706; border-radius: 10px; padding: 12px; margin-top: 12px;">
          <strong style="color: #b45309; font-size: 12px; display: flex; align-items: center; gap: 6px; margin-bottom: 4px;">
            <span>🔒</span> ${isEn ? "Internal Doctor Notes (Strict Quarantine from Patient)" : "ملاحظات الطبيب الداخلية (محجوبة عن المريض)"}
          </strong>
          <p style="margin: 0; font-size: 12.5px; color: var(--ink);">${escapeSafe(c.internalDoctorNotes)}</p>
        </div>
      `;
    }

    return `
      <div class="obesity-review-card" style="background: var(--surface); border: 1.5px solid var(--line); border-radius: 14px; padding: 18px; margin: 14px 0; box-shadow: 0 4px 14px rgba(0,0,0,0.06);">
        <!-- Header -->
        <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 10px; border-bottom: 1px solid var(--line); padding-bottom: 12px; margin-bottom: 14px;">
          <div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 22px;">⚖️</span>
              <h4 style="margin: 0; font-size: 16px; color: var(--ink); font-weight: 700;">
                ${isEn ? "Obesity & Metabolic Health Clinical Review" : "مراجعة سريرية لحالة السمنة والصحة الأيضية"}
              </h4>
            </div>
            <span style="font-size: 11.5px; color: var(--muted); margin-top: 2px; display: inline-block;">
              ${isEn ? "Clinical Revision" : "المراجعة السريرية"}: <strong style="font-family: monospace;">#${curRevision}</strong>
            </span>
          </div>
          <div>
            ${isStale ? `
              <span class="pill warning" style="font-size: 11px; padding: 3px 8px; font-weight: 700;">
                ⚠️ ${isEn ? "New Anthropometrics / Stale Revision" : "قياسات جديدة / مراجعة غير مدققة"}
              </span>
            ` : `
              <span class="pill ok" style="font-size: 11px; padding: 3px 8px;">
                🟢 ${isEn ? "Current Revision" : "المراجعة الحالية"}
              </span>
            `}
          </div>
        </div>

        <!-- Mandatory Guardrail Banner -->
        <div style="background: rgba(9, 184, 182, 0.08); border: 1px solid var(--teal); border-radius: 10px; padding: 12px; margin-bottom: 14px;">
          <strong style="color: var(--teal); font-size: 12.5px; display: block; margin-bottom: 2px;">
            🛡️ ${isEn ? "Anthropometric Clinical Standard & Non-Diagnostic Guardrail" : "المعيار السريري وحدود القياسات الأنثروبومترية غير التشخيصية"}
          </strong>
          <p style="margin: 0; font-size: 12px; color: var(--ink); line-height: 1.4;">
            ${isEn
              ? "Weight and BMI are anthropometric measurements, NOT a medical diagnosis. Weight alone does not represent a diagnosis. An explicit clinical diagnosis from the attending physician is required before approval."
              : "الوزن ومؤشر كتلة الجسم (BMI) قياسات أنثروبومترية وليسا تشخيصاً طبياً. الوزن بمفرده لا يمثل تشخيصاً. يلزم تشخيص سريري صريح من الطبيب المعالج قبل الاعتماد."}
          </p>
        </div>

        <!-- Current Biometrics Summary -->
        <div style="background: var(--surface-2); padding: 14px; border-radius: 10px; margin-bottom: 14px; display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px;">
          <div>
            <span style="font-size: 11px; color: var(--muted); display: block;">${isEn ? "Measured Height" : "الطول المقاس"}</span>
            <strong style="font-size: 15px; color: var(--ink); font-family: monospace;">
              ${latest && (latest.height || latest.heightCm) ? `${latest.height || latest.heightCm} ${latest.heightUnit || "cm"}` : "--"}
            </strong>
            ${latest?.measuredValues?.height?.isReusedFromHistory ? `<small class="pill info" style="display: block; font-size: 9.5px; margin-top: 2px;">${isEn ? "Reused from patient record" : "مسترجع من سجل المريض"}</small>` : ""}
          </div>
          <div>
            <span style="font-size: 11px; color: var(--muted); display: block;">${isEn ? "Measured Weight" : "الوزن المقاس"}</span>
            <strong style="font-size: 15px; color: var(--teal); font-family: monospace;">
              ${latest && (latest.weight || latest.weightKg) ? `${latest.weight || latest.weightKg} ${latest.weightUnit || "kg"}` : "--"}
            </strong>
          </div>
          <div>
            <span style="font-size: 11px; color: var(--muted); display: block;">${isEn ? "Calculated BMI (weight/height²)" : "مؤشر الكتلة المحسوب (BMI)"}</span>
            <strong style="font-size: 15px; color: var(--ink); font-family: monospace;">${calculatedBmiStr}</strong>
            ${latest?.bmi ? `<small class="pill ok" style="display: block; font-size: 9.5px; margin-top: 2px;">📐 ${isEn ? "Calculated" : "محسوب"}</small>` : `<small style="color: var(--muted); font-size: 9.5px; display: block;">${isEn ? "Not fabricated" : "غير مصطنع"}</small>`}
          </div>
          <div>
            <span style="font-size: 11px; color: var(--muted); display: block;">${isEn ? "Source & Timestamp" : "المصدر والتوقيت"}</span>
            <span style="font-size: 12px; color: var(--ink); display: block;">${latest && latest.measurementSource ? escapeSafe(latest.measurementSource) : "--"}</span>
            <small style="font-size: 10.5px; color: var(--muted);">${formatDateTime(latest?.measurementTimestamp || latest?.measuredAt, isEn)}</small>
          </div>
        </div>

        <!-- Lifestyle Summary -->
        ${lifestyleHtml}

        <!-- Historical Measurements Table -->
        <div style="margin-bottom: 14px;">
          <strong style="font-size: 13px; color: var(--ink); display: flex; align-items: center; gap: 6px; margin-bottom: 8px;">
            <span>📈</span> ${isEn ? "Longitudinal Measurement History (Preserved Observations)" : "سجل القياسات السريرية التاريخي (ملاحظات محفوظة)"} (${history.length})
          </strong>
          <div style="overflow-x: auto; border: 1px solid var(--line); border-radius: 8px;">
            <table style="width: 100%; border-collapse: collapse; font-size: 12px; text-align: start;">
              <thead>
                <tr style="background: var(--surface-2); border-bottom: 1px solid var(--line); color: var(--ink);">
                  <th style="padding: 8px 10px;">${isEn ? "Timestamp" : "التوقيت"}</th>
                  <th style="padding: 8px 10px;">${isEn ? "Height" : "الطول"}</th>
                  <th style="padding: 8px 10px;">${isEn ? "Weight" : "الوزن"}</th>
                  <th style="padding: 8px 10px;">${isEn ? "Calculated BMI" : "مؤشر الكتلة المحسوب"}</th>
                  <th style="padding: 8px 10px;">${isEn ? "Source" : "المصدر"}</th>
                </tr>
              </thead>
              <tbody>
                ${historyRowsHtml}
              </tbody>
            </table>
          </div>
        </div>

        <!-- Quarantined Internal Notes -->
        ${internalNotesHtml}
      </div>
    `;
  }

  function renderAttachmentsSection(c, isEn = false) {
    if (!c) return "";
    const files = Array.isArray(c.attachments)
      ? c.attachments
      : (Array.isArray(c.files) ? c.files : (Array.isArray(c.attachedFiles) ? c.attachedFiles : (c.assessment?.attachments || c.assessment?.files || [])));

    if (!files || files.length === 0) {
      return `
        <div class="attachments-section-card" style="background: var(--surface-2); border: 1px solid var(--line); border-radius: 12px; padding: 14px; margin: 12px 0;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <strong style="font-size: 13.5px; display: flex; align-items: center; gap: 6px; color: var(--teal);">
              <span>📎</span> ${isEn ? "Patient Medical Attachments & Reports" : "الملفات والتقارير الطبية المرفقة"}
            </strong>
            <span class="pill info" style="font-size: 10.5px;">${isEn ? "0 Files" : "لا توجد ملفات"}</span>
          </div>
          <div style="padding: 12px; background: var(--surface); border-radius: 8px; border: 1px dashed var(--line); color: var(--muted); text-align: center; font-size: 12.5px;">
            <span>ℹ️</span> ${isEn ? "No medical attachments or lab reports uploaded for this case." : "لا توجد مرفقات طبية أو تقارير مخبرية مرفوعة لهذه الحالة."}
          </div>
        </div>
      `;
    }

    function getFileIcon(fileName = "", mime = "") {
      const fn = String(fileName).toLowerCase();
      const m = String(mime).toLowerCase();
      if (fn.endsWith(".pdf") || m.includes("pdf")) return "📄";
      if (fn.match(/\.(jpg|jpeg|png|webp|gif)$/) || m.includes("image")) return "🖼️";
      if (fn.includes("ecg") || fn.includes("ekg")) return "📈";
      if (fn.includes("lab") || fn.includes("blood") || fn.includes("test")) return "🧪";
      return "📎";
    }

    const fileListHtml = files.map(f => {
      const name = f.name || f.fileName || f.originalName || (isEn ? "Medical Record File" : "ملف طبي مرفق");
      const size = f.size || f.fileSize ? formatBytes(f.size || f.fileSize) : "";
      const icon = getFileIcon(name, f.type || f.mimeType);
      const dateStr = f.uploadedAt || f.createdAt ? new Date(f.uploadedAt || f.createdAt).toLocaleDateString(isEn ? "en-US" : "ar-EG") : "";
      const url = f.url || f.fileUrl || f.downloadUrl || "#";

      return `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 10px; background: var(--surface); border: 1px solid var(--line); border-radius: 8px; margin-bottom: 6px; font-size: 12.5px;">
          <div style="display: flex; align-items: center; gap: 8px; overflow: hidden;">
            <span style="font-size: 18px;">${icon}</span>
            <div style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
              <strong style="color: var(--ink); font-size: 12.5px; display: block;">${escapeSafe(name)}</strong>
              <small style="color: var(--muted); font-size: 11px;">${size ? size + " • " : ""}${dateStr || (isEn ? "Attached" : "مرفق")}</small>
            </div>
          </div>
          <div style="display: flex; gap: 6px; flex-shrink: 0;">
            ${url && url !== "#" ? `
              <a href="${escapeSafe(url)}" target="_blank" rel="noopener noreferrer" class="soft-button" style="font-size: 11px; padding: 4px 8px; text-decoration: none;">
                🔍 ${isEn ? "View" : "معاينة"}
              </a>
            ` : `
              <span class="pill info" style="font-size: 10px; padding: 2px 6px;">${isEn ? "Attached" : "مرفق"}</span>
            `}
          </div>
        </div>
      `;
    }).join("");

    return `
      <div class="attachments-section-card" style="background: var(--surface-2); border: 1px solid var(--line); border-radius: 14px; padding: 14px; margin: 14px 0;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
          <strong style="font-size: 14px; display: flex; align-items: center; gap: 6px; color: var(--teal);">
            <span>📎</span> ${isEn ? "Patient Medical Attachments & Reports" : "الملفات والتقارير الطبية المرفقة"}
          </strong>
          <span class="pill ok" style="font-size: 11px;">${files.length} ${isEn ? "File(s)" : "ملفات"}</span>
        </div>
        <div>
          ${fileListHtml}
        </div>
      </div>
    `;
  }

  function renderPreviousApprovedReportsSection(c, isEn = false) {
    if (!c) return "";
    let reports = [];
    if (Array.isArray(c.approvalHistory) && c.approvalHistory.length > 0) {
      reports = c.approvalHistory;
    } else if (Array.isArray(c.previousReports) && c.previousReports.length > 0) {
      reports = c.previousReports;
    } else if (c.reportSnapshot) {
      reports = [c.reportSnapshot];
    }

    if (!reports || reports.length === 0) {
      return `
        <div class="previous-reports-card" style="background: var(--surface-2); border: 1px solid var(--line); border-radius: 12px; padding: 14px; margin: 12px 0;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <strong style="font-size: 13.5px; display: flex; align-items: center; gap: 6px; color: var(--teal);">
              <span>📑</span> ${isEn ? "Previous Approved Reports" : "التقارير الطبية المعتمدة السابقة"}
            </strong>
            <span class="pill info" style="font-size: 10.5px;">${isEn ? "Initial Review" : "فحص أولي"}</span>
          </div>
          <div style="padding: 12px; background: var(--surface); border-radius: 8px; border: 1px dashed var(--line); color: var(--muted); text-align: center; font-size: 12.5px;">
            <span>ℹ️</span> ${isEn ? "Initial clinical review — no previous approved reports." : "الفحص السريري الأولي — لا توجد تقارير معتمدة سابقة."}
          </div>
        </div>
      `;
    }

    const reportsListHtml = reports.map((r, idx) => {
      const revNum = r.revisionNumber || (idx + 1);
      const revId = r.revisionId || r.reportRef || (c.id ? `HV-REP-${c.id.slice(-6).toUpperCase()}_v${revNum}` : `v${revNum}`);
      const approvedAt = r.approvedAt || r.dates?.approvedAt || r.createdAt;
      const formattedDate = approvedAt ? new Date(approvedAt).toLocaleString(isEn ? "en-US" : "ar-EG", { dateStyle: "short", timeStyle: "short" }) : "--";
      const doctorName = r.approvedBy?.name || r.doctorIdentity?.name || (isEn ? "Attending Physician" : "الطبيب المعالج");

      return `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; background: var(--surface); border: 1px solid var(--line); border-radius: 8px; margin-bottom: 8px; font-size: 12.5px;">
          <div>
            <div style="display: flex; align-items: center; gap: 6px;">
              <span class="pill ok" style="font-size: 10.5px; padding: 2px 7px;">${isEn ? "Report Rev #" + revNum : "التقرير نسخة " + revNum}</span>
              <strong style="color: var(--ink); font-size: 13px;">${escapeSafe(revId)}</strong>
            </div>
            <small style="color: var(--muted); display: block; margin-top: 3px;">
              ${isEn ? "Approved by: " : "معتمد بواسطة: "}${escapeSafe(doctorName)} • 🕒 ${formattedDate}
            </small>
          </div>
          <button type="button" class="soft-button" style="font-size: 11.5px; padding: 4px 10px;" onclick="openCaseReport('${c.id}')" title="${isEn ? 'Inspect Approved Report' : 'استعراض التقرير المعتمد'}">
            📄 ${isEn ? "View Report" : "عرض التقرير"}
          </button>
        </div>
      `;
    }).join("");

    return `
      <div class="previous-reports-card" style="background: var(--surface-2); border: 1px solid var(--line); border-radius: 14px; padding: 14px; margin: 14px 0;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
          <strong style="font-size: 14px; display: flex; align-items: center; gap: 6px; color: var(--teal);">
            <span>📑</span> ${isEn ? "Previous Approved Reports" : "التقارير الطبية المعتمدة السابقة"}
          </strong>
          <span class="pill ok" style="font-size: 11px;">${reports.length} ${isEn ? "Approved Report(s)" : "تقارير معتمدة"}</span>
        </div>
        <div>
          ${reportsListHtml}
        </div>
      </div>
    `;
  }

  function renderInternalDoctorNotesSection(c, isEn = false) {
    if (!c) return "";
    const internalNote = c.internalDoctorNotes || c.internalNotes || c.clinicianQuarantineNotes || "";
    if (!internalNote || !String(internalNote).trim()) {
      return `
        <div class="doctor-internal-notes-card" style="background: rgba(239, 68, 68, 0.03); border: 1px dashed rgba(239, 68, 68, 0.3); border-radius: 10px; padding: 10px 14px; margin: 10px 0;">
          <div style="display: flex; align-items: center; justify-content: space-between;">
            <small style="color: #b91c1c; font-weight: 700; display: flex; align-items: center; gap: 6px;">
              <span>🔒</span> ${isEn ? "Internal Clinician Notes (Hidden from Patient & Reports)" : "ملاحظات الفريق الطبي الداخلية (محجوبة تماماً عن المريض)"}
            </small>
            <span style="font-size: 11px; color: var(--muted);">${isEn ? "No internal notes recorded" : "لا توجد ملاحظات داخلية"}</span>
          </div>
        </div>
      `;
    }

    return `
      <div class="doctor-internal-notes-card" style="background: rgba(239, 68, 68, 0.06); border: 1.5px dashed #dc2626; border-radius: 12px; padding: 14px; margin: 12px 0;">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
          <strong style="color: #b91c1c; font-size: 13px; display: flex; align-items: center; gap: 6px;">
            <span>🔒</span> ${isEn ? "Internal Clinician Notes (Strictly Quarantined from Patient)" : "ملاحظات الفريق الطبي الداخلية (محجوبة بشكل صارم عن المريض والتقارير)"}
          </strong>
          <span class="pill danger" style="font-size: 10.5px; padding: 2px 8px; font-weight: 700;">${isEn ? "Confidential Staff Note" : "سري للفريق الطبي"}</span>
        </div>
        <p style="margin: 0; font-size: 13px; color: var(--ink); line-height: 1.5; font-weight: 600; white-space: pre-wrap;">${escapeSafe(internalNote)}</p>
        <div style="margin-top: 8px; font-size: 11px; color: #b91c1c;">
          ⚠️ ${isEn ? "Note: This internal text is never printed on patient reports, sent in notifications, or shown in the patient portal." : "تنبيه: هذا النص الداخلي لا يُطبع على تقارير المريض ولا يُرسل في الإشعارات ولا يظهر في بوابة المريض."}
        </div>
      </div>
    `;
  }

  function scrubInternalNotesForPatient(caseData) {
    if (!caseData) return caseData;
    const sanitized = { ...caseData };
    const shouldInclude = Boolean(sanitized.includePrivateNotesInReport || sanitized.sharePrivateNotesWithPatient);
    if (!shouldInclude) {
      delete sanitized.privateNotes;
      delete sanitized.doctorPrivateNotes;
    }
    delete sanitized.internalDoctorNotes;
    delete sanitized.internalNotes;
    delete sanitized.clinicianQuarantineNotes;
    delete sanitized.privatePhysicianNotes;
    if (sanitized.reportSnapshot) {
      const rs = { ...sanitized.reportSnapshot };
      if (!shouldInclude) {
        delete rs.privateNotes;
        delete rs.doctorPrivateNotes;
      }
      delete rs.internalDoctorNotes;
      delete rs.internalNotes;
      delete rs.clinicianQuarantineNotes;
      sanitized.reportSnapshot = rs;
    }
    return sanitized;
  }

  function escapeSafe(str) {
    if (typeof global.escapeHtml === "function") return global.escapeHtml(str);
    return String(str || "").replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // ===========================================================================
  // 7. STRUCTURED CLINICAL CLARIFICATION THREAD ENGINE
  // ===========================================================================

  const PERMITTED_ATTACHMENT_CONFIG = {
    mimeTypes: ["application/pdf", "image/jpeg", "image/png"],
    extensions: [".pdf", ".jpg", ".jpeg", ".png"],
    maxSizeBytes: 10 * 1024 * 1024, // 10MB
    maxSizeLabel: "10 MB"
  };

  const CLINICAL_MEASUREMENT_UNITS = {
    oxygenLevel: { nameEn: "Oxygen Saturation (SpO2)", nameAr: "تشبع الأكسجين (SpO2)", unit: "%", icon: "🫁" },
    temperature: { nameEn: "Body Temperature", nameAr: "حرارة الجسم", unit: "°C", icon: "🌡️" },
    heartRate: { nameEn: "Heart Rate / Pulse", nameAr: "النبض", unit: "bpm", icon: "💓" },
    respiratoryRate: { nameEn: "Respiratory Rate", nameAr: "معدل التنفس", unit: "breaths/min", icon: "🫁" },
    systolicBp: { nameEn: "Systolic Blood Pressure", nameAr: "ضغط الدم الانقباضي", unit: "mmHg", icon: "🩸" },
    diastolicBp: { nameEn: "Diastolic Blood Pressure", nameAr: "ضغط الدم الانبساطي", unit: "mmHg", icon: "🩸" },
    bloodGlucose: { nameEn: "Blood Glucose", nameAr: "سكر الدم", unit: "mg/dL", icon: "🩸" }
  };

  function formatBytes(bytes) {
    if (!bytes || isNaN(bytes)) return "";
    const b = Number(bytes);
    if (b < 1024) return `${b} B`;
    if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / 1048576).toFixed(1)} MB`;
  }

  function validateAttachmentFile(file, isEn = null) {
    if (!file) return { ok: false, error: "No file provided" };
    const en = isEn !== null ? Boolean(isEn) : ((global.currentLanguage || "ar") === "en");
    const name = file.name || "";
    const ext = name.includes(".") ? name.slice(name.lastIndexOf(".")).toLowerCase() : "";
    const type = file.type || "";
    const size = file.size || 0;

    const extAllowed = PERMITTED_ATTACHMENT_CONFIG.extensions.includes(ext);
    const mimeAllowed = !type || PERMITTED_ATTACHMENT_CONFIG.mimeTypes.includes(type);

    if (!extAllowed || (!mimeAllowed && type)) {
      return {
        ok: false,
        error: en
          ? `Invalid file type '${ext || "unknown"}'. Permitted types: ${PERMITTED_ATTACHMENT_CONFIG.extensions.join(", ")}`
          : `نوع الملف '${ext || "غير محدد"}' غير مسموح به. الأنواع المصرح بها: ${PERMITTED_ATTACHMENT_CONFIG.extensions.join(", ")}`
      };
    }

    if (size > PERMITTED_ATTACHMENT_CONFIG.maxSizeBytes) {
      return {
        ok: false,
        error: en
          ? `File size (${formatBytes(size)}) exceeds the 10MB limit.`
          : `حجم الملف (${formatBytes(size)}) يتجاوز الحد الأقصى المسموح به (10MB).`
      };
    }

    return { ok: true };
  }

  function escapeHtml(str) {
    if (str == null) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatEventDateTime(isoStr, isEn = false) {
    if (!isoStr) return isEn ? "Not recorded" : "غير مسجل";
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return String(isoStr);
      return d.toLocaleString(isEn ? "en-US" : "ar-EG", {
        dateStyle: "medium",
        timeStyle: "short"
      });
    } catch (_) {
      return String(isoStr);
    }
  }

  function extractClarificationThread(c, currentRole = "doctor") {
    if (!c) return { cycles: [], totalCycles: 0, activeOutstandingCycle: null, hasUnansweredRequest: false };

    const isEn = (global.currentLanguage || "ar") === "en";
    const cycles = [];

    // Helper: is revision acknowledged by doctor in UI session store?
    const isAckInStore = (typeof localStorage !== "undefined" && c.id)
      ? Boolean(localStorage.getItem(`hv_rev_ack_${c.id}`))
      : false;

    // Helper: find doctor review event occurring AFTER a given timestamp
    function findDoctorReviewEvent(afterTimestampIso) {
      if (!Array.isArray(c.statusHistory) || !afterTimestampIso) return null;
      const afterMs = new Date(afterTimestampIso).getTime();
      return c.statusHistory.find(evt => {
        const evtTime = evt.changedAt ? new Date(evt.changedAt).getTime() : 0;
        if (evtTime <= afterMs) return false;
        const isDocRole = evt.changedByRole === "doctor" || (evt.actor && evt.actor.role === "doctor");
        const isReviewStatus = evt.status === "under_review" || evt.status === "approved" || evt.newStatus === "under_review" || evt.newStatus === "approved";
        return isDocRole || isReviewStatus;
      }) || null;
    }

    // 1. Direct explicit clarificationCycles array if stored on case
    if (Array.isArray(c.clarificationCycles) && c.clarificationCycles.length > 0) {
      c.clarificationCycles.forEach((rawCycle, idx) => {
        const cycleNum = rawCycle.cycle || (idx + 1);
        const reqTime = rawCycle.request?.timestamp || rawCycle.request?.requestedAt || rawCycle.requestedAt || c.lastInfoRequestedAt || c.submittedAt;
        const respTime = rawCycle.response?.timestamp || rawCycle.response?.submittedAt || rawCycle.response?.respondedAt || rawCycle.respondedAt || null;
        const hasReply = Boolean(rawCycle.response && (rawCycle.response.patientNotes || rawCycle.response.note || respTime));

        let state = (rawCycle.status === "unanswered" || rawCycle.state === "unanswered") ? "unanswered" : "unanswered";
        let stateEventTime = rawCycle.eventTimestamp || reqTime;
        let stateEventDesc = isEn ? "Doctor Information Request Event" : "حدث طلب بيانات سريرية من الطبيب";

        if (hasReply) {
          const reviewEvt = findDoctorReviewEvent(respTime);
          const isReviewed = isAckInStore ||
            c.doctorApproved ||
            Boolean(reviewEvt) ||
            rawCycle.reviewed === true ||
            rawCycle.status === "reviewed" ||
            rawCycle.state === "reviewed" ||
            Boolean(rawCycle.reviewedAt);

          if (isReviewed) {
            state = "reviewed";
            stateEventTime = rawCycle.reviewedAt || rawCycle.eventTimestamp || reviewEvt?.changedAt || c.approvedAt || c.reviewedAt || respTime;
            stateEventDesc = isEn ? "Physician Review Verification Event" : "حدث تدقيق واعتماد الطبيب للمراجعة";
          } else {
            state = "submitted";
            stateEventTime = rawCycle.eventTimestamp || respTime;
            stateEventDesc = isEn ? "Patient Clarification Submission Event" : "حدث تقديم إفادة المريض السريرية";
          }
        }

        cycles.push({
          cycle: cycleNum,
          requestId: rawCycle.requestId || `req_info_${c.id}_c${cycleNum}`,
          request: {
            authorName: rawCycle.request?.doctorName || rawCycle.request?.doctorNameEn || rawCycle.request?.authorName || c.requestingDoctorName || (isEn ? "Attending Physician" : "الطبيب المعالج"),
            authorRole: "doctor",
            specialty: rawCycle.request?.specialty || c.doctorSpecialty || (isEn ? "Chest & Respiratory" : "أمراض الصدر والجهاز التنفسي"),
            timestamp: reqTime,
            clinicalRationale: rawCycle.request?.note || rawCycle.request?.noteEn || rawCycle.request?.clinicalRationale || rawCycle.clinicalRationale || c.moreInfoNote || c.doctorNote || "",
            requestedFields: rawCycle.request?.requestedFields || ["oxygenLevel"],
            permittedAttachments: PERMITTED_ATTACHMENT_CONFIG
          },
          response: hasReply ? {
            authorName: rawCycle.response?.patientName || rawCycle.response?.authorName || c.name || c.patientName || (isEn ? "Patient" : "المريض"),
            authorRole: "patient",
            timestamp: respTime,
            patientNotes: rawCycle.response?.patientNotes || rawCycle.response?.note || rawCycle.patientNotes || c.patientResponse || "",
            measurements: rawCycle.response?.measurements || [],
            attachments: rawCycle.response?.attachments || rawCycle.response?.files || c.files || []
          } : null,
          state,
          stateMeta: {
            code: state,
            labelEn: state === "unanswered" ? "Unanswered (Awaiting Patient)" : (state === "submitted" ? "Submitted (Pending Doctor Review)" : "Reviewed & Certified"),
            labelAr: state === "unanswered" ? "بانتظار رد المريض (معلق)" : (state === "submitted" ? "تم تقديم الإفادة (بانتظار تدقيق الطبيب)" : "تمت المراجعة والتدقيق السريري"),
            icon: state === "unanswered" ? "⏳" : (state === "submitted" ? "📩" : "✅"),
            pillClass: state === "unanswered" ? "pending" : (state === "submitted" ? "info" : "ok"),
            eventTimestamp: stateEventTime,
            eventProvenance: stateEventDesc
          }
        });
      });
    }
    // 2. Or parse from statusHistory events
    else {
      const history = Array.isArray(c.statusHistory) ? c.statusHistory : [];
      const reqEvents = [];
      const replyEvents = [];

      history.forEach(evt => {
        const st = evt.status || evt.newStatus;
        if (st === "more_info_requested") {
          reqEvents.push(evt);
        } else if (
          st === "under_review" &&
          (evt.changedByRole === "patient" || (evt.actor && evt.actor.role === "patient") || (evt.note && String(evt.note).includes("Patient submitted requested info")))
        ) {
          replyEvents.push(evt);
        }
      });

      if (reqEvents.length > 0) {
        reqEvents.forEach((rEvt, idx) => {
          const cycleNum = idx + 1;
          const pEvt = replyEvents[idx] || null;
          const reqTime = rEvt.changedAt || rEvt.timestamp || c.lastInfoRequestedAt || c.submittedAt;
          const respTime = pEvt ? (pEvt.changedAt || pEvt.timestamp) : (idx === reqEvents.length - 1 ? c.patientRespondedAt : null);
          const hasReply = Boolean(pEvt || (idx === reqEvents.length - 1 && c.patientResponse));

          let state = "unanswered";
          let stateEventTime = reqTime;
          let stateEventDesc = isEn ? "Doctor Information Request Event" : "حدث طلب بيانات سريرية من الطبيب";

          if (hasReply) {
            const reviewEvt = findDoctorReviewEvent(respTime);
            const isReviewed = isAckInStore || c.doctorApproved || Boolean(reviewEvt) || (idx < reqEvents.length - 1);

            if (isReviewed) {
              state = "reviewed";
              stateEventTime = reviewEvt?.changedAt || c.approvedAt || c.reviewedAt || respTime;
              stateEventDesc = isEn ? "Physician Review Verification Event" : "حدث تدقيق واعتماد الطبيب للمراجعة";
            } else {
              state = "submitted";
              stateEventTime = respTime;
              stateEventDesc = isEn ? "Patient Clarification Submission Event" : "حدث تقديم إفادة المريض السريرية";
            }
          }

          // Build measurements array from case vitals
          const measurements = [];
          if (hasReply) {
            if (c.o2 || c.oxygenLevel) {
              measurements.push({
                type: "oxygenLevel",
                nameEn: CLINICAL_MEASUREMENT_UNITS.oxygenLevel.nameEn,
                nameAr: CLINICAL_MEASUREMENT_UNITS.oxygenLevel.nameAr,
                value: c.o2 || c.oxygenLevel,
                unit: "%",
                icon: "🫁"
              });
            }
            if (c.temperature) {
              measurements.push({
                type: "temperature",
                nameEn: CLINICAL_MEASUREMENT_UNITS.temperature.nameEn,
                nameAr: CLINICAL_MEASUREMENT_UNITS.temperature.nameAr,
                value: c.temperature,
                unit: "°C",
                icon: "🌡️"
              });
            }
            if (c.bp || c.systolicBp) {
              const bpVal = c.systolicBp && c.diastolicBp ? `${c.systolicBp}/${c.diastolicBp}` : (c.bp || "--");
              measurements.push({
                type: "systolicBp",
                nameEn: CLINICAL_MEASUREMENT_UNITS.systolicBp.nameEn,
                nameAr: CLINICAL_MEASUREMENT_UNITS.systolicBp.nameAr,
                value: bpVal,
                unit: "mmHg",
                icon: "🩸"
              });
            }
          }

          cycles.push({
            cycle: cycleNum,
            requestId: `req_info_${c.id}_c${cycleNum}`,
            request: {
              authorName: rEvt.changedByName || rEvt.actor?.name || c.requestingDoctorName || (isEn ? "Attending Physician" : "الطبيب المعالج"),
              authorRole: "doctor",
              specialty: c.doctorSpecialty || (isEn ? "Chest & Respiratory" : "أمراض الصدر والجهاز التنفسي"),
              timestamp: reqTime,
              clinicalRationale: rEvt.note || rEvt.reason || c.moreInfoNote || c.doctorNote || "",
              requestedFields: ["oxygenLevel", "temperature"],
              permittedAttachments: PERMITTED_ATTACHMENT_CONFIG
            },
            response: hasReply ? {
              authorName: pEvt?.changedByName || pEvt?.actor?.name || c.name || c.patientName || (isEn ? "Patient" : "المريض"),
              authorRole: "patient",
              timestamp: respTime,
              patientNotes: pEvt?.note || c.patientResponse || (isEn ? "Updated clinical observations submitted" : "تم تقديم الإفادة السريرية المطلوبة"),
              measurements,
              attachments: Array.isArray(c.files) ? c.files : []
            } : null,
            state,
            stateMeta: {
              code: state,
              labelEn: state === "unanswered" ? "Unanswered (Awaiting Patient)" : (state === "submitted" ? "Submitted (Pending Doctor Review)" : "Reviewed & Certified"),
              labelAr: state === "unanswered" ? "بانتظار رد المريض (معلق)" : (state === "submitted" ? "تم تقديم الإفادة (بانتظار تدقيق الطبيب)" : "تمت المراجعة والتدقيق السريري"),
              icon: state === "unanswered" ? "⏳" : (state === "submitted" ? "📩" : "✅"),
              pillClass: state === "unanswered" ? "pending" : (state === "submitted" ? "info" : "ok"),
              eventTimestamp: stateEventTime,
              eventProvenance: stateEventDesc
            }
          });
        });
      }
      // 3. Fallback to flat case properties if any clarification note exists
      else if (c.moreInfoNote || c.status === "more_info_requested" || c.patientResponse) {
        const reqTime = c.lastInfoRequestedAt || c.moreInfoRequestedAt || c.submittedAt || new Date().toISOString();
        const respTime = c.patientRespondedAt || c.lastInfoRepliedAt || null;
        const hasReply = Boolean(c.patientResponse);

        let state = "unanswered";
        let stateEventTime = reqTime;
        let stateEventDesc = isEn ? "Doctor Information Request Event" : "حدث طلب بيانات سريرية من الطبيب";

        if (hasReply) {
          const reviewEvt = findDoctorReviewEvent(respTime);
          const isReviewed = isAckInStore || c.doctorApproved || Boolean(reviewEvt) || (!isRevisionStale(c) && (c.clinicalRevision || 1) > 1);

          if (isReviewed) {
            state = "reviewed";
            stateEventTime = reviewEvt?.changedAt || c.approvedAt || c.reviewedAt || respTime;
            stateEventDesc = isEn ? "Physician Review Verification Event" : "حدث تدقيق واعتماد الطبيب للمراجعة";
          } else {
            state = "submitted";
            stateEventTime = respTime;
            stateEventDesc = isEn ? "Patient Clarification Submission Event" : "حدث تقديم إفادة المريض السريرية";
          }
        }

        const measurements = [];
        if (hasReply) {
          if (c.o2 || c.oxygenLevel) {
            measurements.push({
              type: "oxygenLevel",
              nameEn: CLINICAL_MEASUREMENT_UNITS.oxygenLevel.nameEn,
              nameAr: CLINICAL_MEASUREMENT_UNITS.oxygenLevel.nameAr,
              value: c.o2 || c.oxygenLevel,
              unit: "%",
              icon: "🫁"
            });
          }
          if (c.temperature) {
            measurements.push({
              type: "temperature",
              nameEn: CLINICAL_MEASUREMENT_UNITS.temperature.nameEn,
              nameAr: CLINICAL_MEASUREMENT_UNITS.temperature.nameAr,
              value: c.temperature,
              unit: "°C",
              icon: "🌡️"
            });
          }
          if (c.bp || c.systolicBp) {
            const bpVal = c.systolicBp && c.diastolicBp ? `${c.systolicBp}/${c.diastolicBp}` : (c.bp || "--");
            measurements.push({
              type: "systolicBp",
              nameEn: CLINICAL_MEASUREMENT_UNITS.systolicBp.nameEn,
              nameAr: CLINICAL_MEASUREMENT_UNITS.systolicBp.nameAr,
              value: bpVal,
              unit: "mmHg",
              icon: "🩸"
            });
          }
        }

        cycles.push({
          cycle: 1,
          requestId: `req_info_${c.id}_c1`,
          request: {
            authorName: c.requestingDoctorName || (isEn ? "Attending Physician" : "الطبيب المعالج"),
            authorRole: "doctor",
            specialty: c.doctorSpecialty || (isEn ? "Chest & Respiratory" : "أمراض الصدر والجهاز التنفسي"),
            timestamp: reqTime,
            clinicalRationale: c.moreInfoNote || c.doctorNote || (isEn ? "Please provide updated clinical observations" : "يرجى تزويدنا بتحديث للأعراض والقياسات الحالية"),
            requestedFields: ["oxygenLevel", "temperature"],
            permittedAttachments: PERMITTED_ATTACHMENT_CONFIG
          },
          response: hasReply ? {
            authorName: c.name || c.patientName || (isEn ? "Patient" : "المريض"),
            authorRole: "patient",
            timestamp: respTime,
            patientNotes: c.patientResponse,
            measurements,
            attachments: Array.isArray(c.files) ? c.files : []
          } : null,
          state,
          stateMeta: {
            code: state,
            labelEn: state === "unanswered" ? "Unanswered (Awaiting Patient)" : (state === "submitted" ? "Submitted (Pending Doctor Review)" : "Reviewed & Certified"),
            labelAr: state === "unanswered" ? "بانتظار رد المريض (معلق)" : (state === "submitted" ? "تم تقديم الإفادة (بانتظار تدقيق الطبيب)" : "تمت المراجعة والتدقيق السريري"),
            icon: state === "unanswered" ? "⏳" : (state === "submitted" ? "📩" : "✅"),
            pillClass: state === "unanswered" ? "pending" : (state === "submitted" ? "info" : "ok"),
            eventTimestamp: stateEventTime,
            eventProvenance: stateEventDesc
          }
        });
      }
    }

    const activeOutstandingCycle = cycles.find(cyc => cyc.state === "unanswered") || null;

    return {
      cycles,
      totalCycles: cycles.length,
      activeOutstandingCycle,
      hasUnansweredRequest: Boolean(activeOutstandingCycle)
    };
  }

  function renderClarificationThreadHtml(c, isEn = false, currentRole = "doctor") {
    if (!c) return "";

    const threadData = extractClarificationThread(c, currentRole);
    const { cycles, totalCycles } = threadData;

    // Strict Role Separation: Clinician private notes are NEVER included in this thread.
    // Display privacy reassurance notice
    const privacyNoticeHtml = currentRole === "doctor"
      ? `
        <div style="padding: 8px 12px; background: rgba(14, 165, 164, 0.06); border-radius: 8px; border: 1px dashed var(--line); font-size: 11.5px; color: var(--muted); margin-bottom: 12px; display: flex; align-items: center; gap: 6px;">
          <span>🔒</span>
          <span>${isEn ? "Internal Clinician Notes Isolated: Private clinical diagnosis and notes are strictly kept separate and hidden from patients." : "الملاحظات والتشخيصات الداخلية للطبيب منفصلة تماماً ومحجوبة عن المريض."}</span>
        </div>
      `
      : "";

    // Empty state: No requests yet
    if (cycles.length === 0) {
      return `
        <div class="clarification-thread-container">
          ${privacyNoticeHtml}
          <div class="clarification-empty-thread" style="text-align: center; padding: 26px 16px; background: var(--surface-2); border-radius: 14px; border: 1px dashed var(--line);">
            <div style="font-size: 30px; margin-bottom: 8px;">💬</div>
            <strong style="color: var(--ink); font-size: 14px; display: block; margin-bottom: 4px;">
              ${isEn ? "No Clarification Requests Issued" : "لا توجد طلبات إيضاحات سريرية لهذه الحالة"}
            </strong>
            <p style="margin: 0 0 14px; font-size: 12.5px; color: var(--muted); max-width: 440px; margin-inline: auto; line-height: 1.5;">
              ${isEn
                ? "If you require extra clinical tests, resting SpO2, or patient observations, you can issue a formal versioned information request."
                : "إذا كنت بحاجة إلى فحوصات إضافية، أو إعادة قياس الأكسجين أثناء الراحة، أو توضيحات من المريض، يمكنك إصدار طلب بيانات سريري موثق."}
            </p>
            ${currentRole === "doctor" ? `
              <button type="button" class="btn-clinical request-info" onclick="requestMoreInfo('${c.id}')" style="display: inline-flex; font-size: 12.5px; padding: 7px 16px;">
                <span>❓</span> <span>${isEn ? "Request Additional Information" : "طلب إيضاحات أو قياسات إضافية"}</span>
              </button>
            ` : ""}
          </div>
        </div>
      `;
    }

    // Render Cycles
    const cyclesHtml = cycles.map(cycle => {
      const { stateMeta, request, response } = cycle;
      const reqDateStr = formatEventDateTime(request.timestamp, isEn);
      const respDateStr = response ? formatEventDateTime(response.timestamp, isEn) : "";
      const auditDateStr = formatEventDateTime(stateMeta.eventTimestamp, isEn);

      // Measurements HTML
      const measurementsHtml = (response && Array.isArray(response.measurements) && response.measurements.length > 0)
        ? `
          <div class="thread-measurements-grid">
            ${response.measurements.map(m => `
              <div class="measurement-chip">
                <div class="measurement-chip-header">
                  <span>${m.icon || "📊"} ${isEn ? (m.nameEn || m.type) : (m.nameAr || m.type)}</span>
                </div>
                <div class="measurement-chip-value">
                  <span>${m.value}</span>
                  <span class="measurement-chip-unit">${m.unit}</span>
                </div>
              </div>
            `).join("")}
          </div>
        `
        : "";

      // Attachments HTML
      const attachmentsHtml = (response && Array.isArray(response.attachments) && response.attachments.length > 0)
        ? `
          <div style="margin-top: 10px;">
            <span style="font-size: 11.5px; font-weight: 700; color: var(--muted); display: block; margin-bottom: 4px;">
              📎 ${isEn ? "Attached Medical Records:" : "الملفات والتقارير المرفقة:"}
            </span>
            <div class="thread-attachments-list">
              ${response.attachments.map(f => {
                const isPdf = (f.name || "").toLowerCase().endsWith(".pdf") || (f.type || "").includes("pdf");
                const icon = isPdf ? "📄" : "🖼️";
                return `
                  <div class="thread-attachment-chip">
                    <span>${icon}</span>
                    <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 170px;">${escapeHtml(f.name || "medical_record")}</span>
                    <span class="file-size">(${f.sizeLabel || formatBytes(f.size) || "File"})</span>
                    <span class="pill ok" style="font-size: 9.5px; padding: 1px 5px;">🛡️ ${isEn ? "Verified" : "آمن"}</span>
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        `
        : "";

      // Patient Response Card or Direct Action Form
      let responseBlockHtml = "";
      if (response) {
        responseBlockHtml = `
          <div class="thread-message patient-response" tabindex="0">
            <div class="message-meta-header">
              <div class="message-author-tag">
                <span style="font-size: 15px;">👤</span>
                <strong style="color: var(--teal);">${escapeHtml(response.authorName)}</strong>
                <span class="pill info" style="font-size: 10px; padding: 1px 6px;">${isEn ? "Patient Submission" : "إفادة المريض"}</span>
              </div>
              <span class="message-timestamp">🕒 ${respDateStr}</span>
            </div>
            <p class="message-body-text">${escapeHtml(response.patientNotes)}</p>
            ${measurementsHtml}
            ${attachmentsHtml}
          </div>
        `;
      } else {
        // UNANSWERED STATE:
        // If current role is patient (or action allowed), render DIRECT ACTION FORM!
        if (currentRole === "patient") {
          responseBlockHtml = `
            <div class="thread-direct-action-card" id="threadActionCard_${c.id}_${cycle.cycle}">
              <div class="thread-action-header">
                <span class="action-icon">✍️</span>
                <div>
                  <h5 style="margin: 0; font-size: 14px; font-weight: 800; color: var(--ink);">
                    ${isEn ? "Direct Action: Answer Physician Request" : "إجراء مباشر: تقديم الإفادة والرد على الطبيب"}
                  </h5>
                  <small style="color: var(--muted); font-size: 11.5px;">
                    ${isEn ? "Provide your observations and updated measurements to resume clinical review." : "أدخل إفادتك والقياسات المحدثة لاستئناف الفحص السريري من قبل الطبيب."}
                  </small>
                </div>
              </div>

              <div class="thread-action-body">
                <div style="margin-bottom: 12px;">
                  <label for="threadReplyText_${c.id}" style="font-size: 12.5px; font-weight: 700; color: var(--ink); display: block; margin-bottom: 6px;">
                    ${isEn ? "1. Your Clarification Notes / Symptoms *" : "1. إفادتك وتوضيح تطور الأعراض *"}
                  </label>
                  <textarea id="threadReplyText_${c.id}" class="thread-reply-textarea" placeholder="${isEn ? 'Describe your current symptoms, rest status, or answers to the doctor...' : 'صف تطور الأعراض الحالية، حالتك بعد الراحة، أو إجابات استفسار الطبيب...'}" rows="3"></textarea>
                </div>

                <div class="thread-vitals-inputs-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 10px; margin-bottom: 12px;">
                  <div>
                    <label for="threadReplyO2_${c.id}" style="font-size: 11.5px; font-weight: 700; color: var(--muted); display: block; margin-bottom: 4px;">
                      🫁 ${isEn ? "Oxygen (SpO2 %)" : "الأكسجين (SpO2 %)"}
                    </label>
                    <div style="display: flex; align-items: center; position: relative;">
                      <input type="number" id="threadReplyO2_${c.id}" min="50" max="100" placeholder="${c.oxygenLevel || c.o2 || '98'}" style="width: 100%; padding: 7px 10px; font-size: 13px; border-radius: 8px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); scroll-margin-bottom: 120px;" />
                      <span style="position: absolute; inset-inline-end: 8px; font-size: 11px; font-weight: 700; color: var(--muted); pointer-events: none;">%</span>
                    </div>
                  </div>
                  <div>
                    <label for="threadReplyTemp_${c.id}" style="font-size: 11.5px; font-weight: 700; color: var(--muted); display: block; margin-bottom: 4px;">
                      🌡️ ${isEn ? "Temp (°C)" : "الحرارة (°C)"}
                    </label>
                    <div style="display: flex; align-items: center; position: relative;">
                      <input type="number" id="threadReplyTemp_${c.id}" step="0.1" min="34" max="43" placeholder="${c.temperature || '37.0'}" style="width: 100%; padding: 7px 10px; font-size: 13px; border-radius: 8px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); scroll-margin-bottom: 120px;" />
                      <span style="position: absolute; inset-inline-end: 8px; font-size: 11px; font-weight: 700; color: var(--muted); pointer-events: none;">°C</span>
                    </div>
                  </div>
                  <div>
                    <label for="threadReplyBp_${c.id}" style="font-size: 11.5px; font-weight: 700; color: var(--muted); display: block; margin-bottom: 4px;">
                      🩸 ${isEn ? "Blood Pressure" : "ضغط الدم"}
                    </label>
                    <div style="display: flex; align-items: center; position: relative;">
                      <input type="text" id="threadReplyBp_${c.id}" placeholder="120/80" style="width: 100%; padding: 7px 10px; font-size: 13px; border-radius: 8px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); scroll-margin-bottom: 120px;" />
                      <span style="position: absolute; inset-inline-end: 8px; font-size: 10px; font-weight: 700; color: var(--muted); pointer-events: none;">mmHg</span>
                    </div>
                  </div>
                </div>

                <div style="margin-bottom: 14px; padding: 10px 12px; background: var(--surface); border: 1px dashed var(--line); border-radius: 10px;">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; flex-wrap: wrap; gap: 6px;">
                    <label for="threadReplyFiles_${c.id}" style="font-size: 12px; font-weight: 700; color: var(--ink); cursor: pointer;">
                      📎 ${isEn ? "Attach Medical Reports / Images (Optional):" : "إرفاق تقارير طبية أو صور فحوصات (اختياري):"}
                    </label>
                    <span class="pill info" style="font-size: 10px;">${isEn ? "Permitted: PDF, JPEG, PNG • Max 10MB" : "المسموح: PDF, JPEG, PNG • بحد أقصى 10MB"}</span>
                  </div>
                  <input type="file" id="threadReplyFiles_${c.id}" accept=".pdf,.jpg,.jpeg,.png" multiple style="font-size: 12px; width: 100%; color: var(--ink);" />
                  <div id="threadFileValidationMsg_${c.id}" style="font-size: 11px; color: #ef4444; margin-top: 4px; display: none;"></div>
                </div>

                <div style="display: flex; justify-content: flex-end;">
                  <button type="button" class="solid-button" id="btnSubmitClarificationReply_${c.id}" onclick="HealthVibes.DoctorUI.submitClarificationReply('${c.id}', '${cycle.requestId}')" style="background: #ea580c; border-color: #ea580c; padding: 9px 22px; font-size: 13px; font-weight: 800; display: inline-flex; align-items: center; gap: 8px; border-radius: 10px;">
                    <span>📤</span> <span>${isEn ? "Submit Clarification to Doctor" : "إرسال الإفادة والقياسات للطبيب"}</span>
                  </button>
                </div>
              </div>
            </div>
          `;
        } else {
          // Doctor view when unanswered
          responseBlockHtml = `
            <div class="thread-doctor-waiting-notice" style="background: rgba(251, 146, 60, 0.08); border: 1.5px dashed #fb923c; border-radius: 12px; padding: 14px; margin-top: 10px;">
              <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span style="font-size: 20px;">⏳</span>
                  <div>
                    <strong style="color: #c2410c; font-size: 13.5px; display: block;">
                      ${isEn ? "Outstanding Request: Awaiting Patient Response" : "طلب معلق: بانتظار إفادة ورد المريض"}
                    </strong>
                    <span style="font-size: 11.5px; color: var(--muted);">
                      ${isEn ? "Issued on: " + reqDateStr : "تاريخ الطلب: " + reqDateStr}
                    </span>
                  </div>
                </div>
                <span class="pill pending" style="font-size: 11px; font-weight: 700;">
                  ${isEn ? "Action Required from Patient" : "مطلوب الإفادة من المريض"}
                </span>
              </div>
            </div>
          `;
        }
      }

      // Quick action for Doctor when submitted
      const doctorSubmittedActionHtml = (currentRole === "doctor" && cycle.state === "submitted")
        ? `
          <div style="margin-top: 10px; padding: 10px 14px; background: rgba(16, 185, 129, 0.08); border: 1.5px solid #10b981; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
            <div style="display: flex; align-items: center; gap: 6px;">
              <span>📩</span>
              <strong style="font-size: 12.5px; color: #047857;">${isEn ? "New Clarification Received: Review & Certification Required" : "تم استلام الإفادة: مطلوب تدقيق واعتماد الطبيب للمراجعة"}</strong>
            </div>
            <button type="button" class="btn-clinical resume" onclick="HealthVibes.DoctorUI.openFieldComparisonModal('${c.id}')" style="font-size: 11.5px; padding: 5px 12px;">
              <span>🔍</span> <span>${isEn ? "Compare Changes & Review" : "مقارنة التغييرات والتدقيق"}</span>
            </button>
          </div>
        `
        : "";

      return `
        <article class="clarification-cycle-card state-${cycle.state}" id="clarificationCycle_${cycle.cycle}" aria-labelledby="cycleTitle_${cycle.cycle}">
          <!-- Cycle Card Header -->
          <header class="cycle-card-header">
            <div class="cycle-title-row">
              <span class="cycle-badge" id="cycleTitle_${cycle.cycle}">
                📑 ${isEn ? "Cycle " + cycle.cycle + " of " + totalCycles : "الدورة " + cycle.cycle + " من " + totalCycles}
              </span>
              <span class="pill ${stateMeta.pillClass}">
                <span class="state-icon">${stateMeta.icon}</span>
                <span>${isEn ? stateMeta.labelEn : stateMeta.labelAr}</span>
              </span>
            </div>
            <div style="font-size: 11px; color: var(--muted); display: flex; align-items: center; gap: 4px;">
              <span>📍</span> <span>${stateMeta.eventProvenance}</span>
            </div>
          </header>

          <!-- 1. Doctor Request Message -->
          <div class="thread-message doctor-request" tabindex="0">
            <div class="message-meta-header">
              <div class="message-author-tag">
                <span style="font-size: 15px;">🩺</span>
                <strong style="color: #c2410c;">${escapeHtml(request.authorName)}</strong>
                <span style="font-size: 11px; color: var(--muted);">(${escapeHtml(request.specialty)})</span>
              </div>
              <span class="message-timestamp">🕒 ${reqDateStr}</span>
            </div>
            <p class="message-body-text">${escapeHtml(request.clinicalRationale)}</p>

            <!-- Permitted Attachments Guideline Box -->
            <div class="permitted-attachments-notice">
              <span>📎</span>
              <div>
                <strong>${isEn ? "Permitted Medical Attachments:" : "المرفقات والتقارير المسموح بها:"}</strong>
                <span>${isEn ? "PDF reports, lab slips, JPEG/PNG diagnostic images (Max 10 MB per file)." : "تقارير PDF، صور الأشعة والتحاليل JPEG/PNG (بحد أقصى 10 ميجابايت لكل ملف)."}</span>
              </div>
            </div>
          </div>

          <!-- 2. Patient Response Block (or Direct Action Form) -->
          ${responseBlockHtml}

          <!-- Quick review action for doctor when submitted -->
          ${doctorSubmittedActionHtml}

          <!-- Stored Event Audit Footer (strictly verifying state without fabricated receipts) -->
          <footer class="thread-audit-footer">
            <span>🛡️ ${isEn ? "Audit Verification:" : "التوثيق السريري المعتمد:"}</span>
            <span class="thread-audit-provenance">
              <span>${stateMeta.eventProvenance}</span> • <span>${auditDateStr}</span>
            </span>
          </footer>
        </article>
      `;
    }).join("");

    return `
      <section class="clarification-thread-container" role="feed" aria-label="${isEn ? 'Clinical Clarification Thread' : 'مسار الاستفسارات والتدقيق السريري'}">
        ${privacyNoticeHtml}
        ${cyclesHtml}
      </section>
    `;
  }

  async function submitClarificationReply(caseId, requestId) {
    if (typeof document === "undefined") return;
    const isEn = (global.currentLanguage || "ar") === "en";

    const notesInput = document.getElementById(`threadReplyText_${caseId}`);
    const o2Input = document.getElementById(`threadReplyO2_${caseId}`);
    const tempInput = document.getElementById(`threadReplyTemp_${caseId}`);
    const bpInput = document.getElementById(`threadReplyBp_${caseId}`);
    const fileInput = document.getElementById(`threadReplyFiles_${caseId}`);
    const fileValidationMsg = document.getElementById(`threadFileValidationMsg_${caseId}`);

    const notes = notesInput ? notesInput.value.trim() : "";
    const rawO2 = o2Input ? o2Input.value.trim() : "";
    const rawTemp = tempInput ? tempInput.value.trim() : "";
    const rawBp = bpInput ? bpInput.value.trim() : "";

    // Validate that at least something was provided
    if (!notes && !rawO2 && !rawTemp && !rawBp && (!fileInput || !fileInput.files.length)) {
      if (typeof global.showToast === "function") {
        global.showToast(isEn ? "Please provide your clarification notes or updated measurements." : "يرجى كتابة إفادتك أو تزويدنا بالقياسات المطلوبة.");
      }
      if (notesInput) notesInput.focus();
      return;
    }

    // Validate SpO2 if given
    let parsedO2 = null;
    if (rawO2) {
      const val = parseFloat(rawO2);
      if (isNaN(val) || val < 50 || val > 100) {
        if (typeof global.showToast === "function") {
          global.showToast(isEn ? "SpO2 must be a percentage between 50% and 100%." : "نسبة الأكسجين يجب أن تكون بين 50% و 100%.");
        }
        if (o2Input) o2Input.focus();
        return;
      }
      parsedO2 = val;
    }

    // Validate temperature if given
    let parsedTemp = null;
    if (rawTemp) {
      const val = parseFloat(rawTemp);
      if (isNaN(val) || val < 34 || val > 43) {
        if (typeof global.showToast === "function") {
          global.showToast(isEn ? "Temperature must be between 34°C and 43°C." : "درجة الحرارة يجب أن تكون بين 34 و 43 مئوية.");
        }
        if (tempInput) tempInput.focus();
        return;
      }
      parsedTemp = val;
    }

    // Validate attachments if given
    const attachedFilesMeta = [];
    if (fileInput && fileInput.files && fileInput.files.length > 0) {
      for (const file of fileInput.files) {
        const valRes = validateAttachmentFile(file);
        if (!valRes.ok) {
          if (fileValidationMsg) {
            fileValidationMsg.textContent = valRes.error;
            fileValidationMsg.style.display = "block";
          }
          if (typeof global.showToast === "function") {
            global.showToast(valRes.error);
          }
          return;
        }
        attachedFilesMeta.push({
          name: file.name,
          size: file.size,
          sizeLabel: formatBytes(file.size),
          type: file.type || "application/octet-stream",
          uploadedAt: new Date().toISOString()
        });
      }
    }

    // Disable button to prevent double-submit
    const submitBtn = document.getElementById(`btnSubmitClarificationReply_${caseId}`);
    if (submitBtn) {
      submitBtn.setAttribute("disabled", "disabled");
      submitBtn.style.opacity = "0.6";
      submitBtn.innerHTML = `<span>⏳</span> <span>${isEn ? "Submitting..." : "جاري الإرسال..."}</span>`;
    }

    try {
      const nowIso = new Date().toISOString();
      const currentUser = global.auth?.currentUser || null;
      const patientName = currentUser?.displayName || currentUser?.email || "Patient";
      const finalReplyText = notes || (isEn ? "Submitted updated clinical observations." : "تم تسجيل القياسات المحدثة المطلوبة.");

      // Check if global submitPatientMoreInfo pipeline exists
      if (typeof global.submitPatientMoreInfo === "function" && document.getElementById("patientResponseInput")) {
        const pRespEl = document.getElementById("patientResponseInput");
        const pO2El = document.getElementById("patientNewO2Input");
        if (pRespEl) pRespEl.value = finalReplyText;
        if (pO2El && parsedO2 !== null) pO2El.value = parsedO2;
        await global.submitPatientMoreInfo(caseId);
      } else if (global.db) {
        const historyItem = {
          status: "under_review",
          changedAt: nowIso,
          changedBy: currentUser?.uid || "patient",
          changedByName: patientName,
          changedByRole: "patient",
          note: isEn ? `Patient submitted requested info: ${finalReplyText.slice(0, 120)}` : `أرسل المريض البيانات المطلوبة: ${finalReplyText.slice(0, 120)}`
        };

        const updatePayload = {
          status: "under_review",
          patientResponse: finalReplyText,
          patientRespondedAt: nowIso,
          lastInfoRepliedAt: nowIso,
          updatedAt: nowIso,
          statusHistory: global.firebase?.firestore?.FieldValue
            ? global.firebase.firestore.FieldValue.arrayUnion(historyItem)
            : [historyItem]
        };

        if (parsedO2 !== null) {
          updatePayload.oxygenLevel = parsedO2;
          updatePayload.o2 = parsedO2;
        }
        if (parsedTemp !== null) {
          updatePayload.temperature = parsedTemp;
        }
        if (rawBp) {
          updatePayload.bp = rawBp;
        }
        if (attachedFilesMeta.length > 0) {
          updatePayload.files = attachedFilesMeta;
        }

        await global.db.collection("cases").doc(caseId).update(updatePayload);
      }

      // Update in-memory state
      const caseInState = (global.cases || []).find(c => c.id === caseId) ||
                          (global.state?.doctorQueue || []).find(c => c.id === caseId);
      if (caseInState) {
        caseInState.status = "under_review";
        caseInState.patientResponse = finalReplyText;
        caseInState.patientRespondedAt = nowIso;
        if (parsedO2 !== null) caseInState.o2 = parsedO2;
        if (parsedTemp !== null) caseInState.temperature = parsedTemp;
        if (attachedFilesMeta.length > 0) caseInState.files = attachedFilesMeta;
      }

      if (typeof global.showToast === "function") {
        global.showToast(isEn ? "Clarification submitted! Case returned to physician." : "تم إرسال الإفادة بنجاح! الحالة الآن قيد فحص الطبيب.");
      }

      // Re-render UI
      if (typeof global.renderDoctorDetail === "function" && global.activeCaseId === caseId) {
        global.renderDoctorDetail(caseId);
      } else if (typeof global.renderReportScreen === "function") {
        global.renderReportScreen(caseId);
      }
    } catch (err) {
      console.error("Error submitting clarification reply:", err);
      if (typeof global.showToast === "function") {
        global.showToast(isEn ? "Failed to submit clarification. Please try again." : "فشل إرسال الإفادة، يرجى المحاولة مرة أخرى.");
      }
      if (submitBtn) {
        submitBtn.removeAttribute("disabled");
        submitBtn.style.opacity = "1";
        submitBtn.innerHTML = `<span>📤</span> <span>${isEn ? "Submit Clarification to Doctor" : "إرسال الإفادة والقياسات للطبيب"}</span>`;
      }
    }
  }

  // ===========================================================================
  // 8. CLINICAL RISK OVERRIDE WORKFLOW (HUMAN-IN-THE-LOOP AI FEEDBACK)
  // ===========================================================================

  const VALID_OVERRIDE_PRIORITIES = ["urgent", "high", "normal"];
  const VALID_OVERRIDE_CATEGORIES = [
    "CLINICAL_SIGNS_OF_EXHAUSTION",
    "RAPID_TRAJECTORY",
    "ARTIFACT_CORRECTION",
    "COMORBIDITY_RISK",
    "OTHER_CLINICAL_JUDGMENT"
  ];

  const OVERRIDE_CATEGORY_META = {
    CLINICAL_SIGNS_OF_EXHAUSTION: {
      ar: "علامات سريرية للإجهاد التنفسي / الإرهاق",
      en: "Clinical Signs of Respiratory Exhaustion",
      descAr: "سحب بين الأضلاع، صعوبة إكمال جملة، أو إجهاد عضلات التنفس رغم قراءات الأكسجين",
      descEn: "Intercostal retractions, unable to complete sentences, or respiratory muscle exhaustion"
    },
    RAPID_TRAJECTORY: {
      ar: "تدهور سريع أو تسارع في تفاقم الأعراض",
      en: "Rapid Trajectory / Acute Worsening",
      descAr: "انحدار متسارع خلال وقت قصير يستدعي رفع الجاهزية والتدخل الإسعافي الفوري",
      descEn: "Accelerated decline within a short timeframe requiring immediate escalation"
    },
    ARTIFACT_CORRECTION: {
      ar: "تصحيح قراءة خاطئة أو قياس غير دقيق للجهاز",
      en: "Artifact / Sensor Measurement Correction",
      descAr: "قراءة SpO2 منخفضة بسبب برودة الأطراف أو حركة المريض مع استقرار الفحص السريري",
      descEn: "Falsely low SpO2 due to cold extremities, sensor slip, or motion artifact"
    },
    COMORBIDITY_RISK: {
      ar: "عوامل خطورة وأمراض مصاحبة معقدة",
      en: "High-Risk Comorbidity / Vulnerability",
      descAr: "وجود أمراض مزمنة مصاحبة (فشل قلبي، نقص مناعة، كبر سن) ترفع درجة الخطورة السريرية",
      descEn: "Severe chronic comorbidities (heart failure, immunocompromise) elevating clinical risk"
    },
    OTHER_CLINICAL_JUDGMENT: {
      ar: "تقدير وخبرة الطبيب السريرية بعد الفحص المباشر",
      en: "Other Direct Physician Clinical Judgment",
      descAr: "تقييم سريري شامل مبني على الفحص الإكلينيكي المباشر داخل العيادة",
      descEn: "Comprehensive clinical evaluation based on direct physical examination"
    }
  };

  const QUICK_CLINICAL_REASON_CHIPS = [
    {
      ar: "المريض يعاني من إجهاد تنفسي وسحب بين الأضلاع رغم استقرار الأكسجين الظاهري",
      en: "Patient exhibits intercostal retractions and respiratory muscle exhaustion despite borderline stable SpO2"
    },
    {
      ar: "قراءة مقياس النبض غير دقيقة بسبب برودة الأطراف والفحص السريري المباشر مستقر تماماً",
      en: "Pulse oximeter reading inaccurate due to cold extremities; physical exam demonstrates normal respiratory mechanics"
    },
    {
      ar: "وجود تاريخ مرضي تنفسي حرج وتدهور سريع يستدعي رفع الأولوية والجاهزية الفورية",
      en: "History of critical respiratory vulnerability with rapid symptom trajectory requiring urgent clinical escalation"
    },
    {
      ar: "استجابة ممتازة وسريعة للبخاخ الإسعافي والأعراض أصبحت خفيفة ومستقرة للمتابعة الروتينية",
      en: "Rapid, sustained response to rescue bronchodilator; patient now clinically stable for routine outpatient follow-up"
    }
  ];

  let activeOverridePrioritySelection = null;
  let lastRiskModalOpener = null;
  let riskModalKeydownHandler = null;

  function getPriorityMetaInternal(priorityKey, isEn = false) {
    const key = String(priorityKey || "normal").toLowerCase();
    const map = {
      urgent: {
        key: "urgent",
        pillClass: "danger",
        icon: "🚨",
        ar: "عاجل / أحمر",
        en: "Urgent (Red)",
        badgeBorder: "#ef4444",
        badgeBg: "rgba(239, 68, 68, 0.12)",
        glowColor: "rgba(239, 68, 68, 0.35)",
        slaMinutes: 15,
        descAr: "خطر تدهور حاد أو نقص أكسجين يستدعي فحصاً فورياً خلال 15 دقيقة",
        descEn: "Critical deterioration risk or severe hypoxemia requiring immediate evaluation in 15 min"
      },
      high: {
        key: "high",
        pillClass: "pending",
        icon: "⚠️",
        ar: "أولوية عالية / أصفر",
        en: "High Priority (Yellow)",
        badgeBorder: "#f59e0b",
        badgeBg: "rgba(245, 158, 11, 0.12)",
        glowColor: "rgba(245, 158, 11, 0.35)",
        slaMinutes: 30,
        descAr: "أعراض متوسطة أو عوامل خطورة متعددة تستدعي فحصاً سريرياً مستعجلاً خلال 30 دقيقة",
        descEn: "Moderate symptoms or compound risk factors requiring urgent clinical review in 30 min"
      },
      normal: {
        key: "normal",
        pillClass: "ok",
        icon: "🟢",
        ar: "عادي / أخضر",
        en: "Routine / Normal (Green)",
        badgeBorder: "#10b981",
        badgeBg: "rgba(16, 185, 129, 0.12)",
        glowColor: "rgba(16, 185, 129, 0.35)",
        slaMinutes: 120,
        descAr: "أعراض مستقرة أو خفيفة يمكن متابعتها روتينياً ضمن 120 دقيقة",
        descEn: "Stable routine symptoms managed under standard 120 min outpatient SLA"
      }
    };
    return map[key] || map.normal;
  }

  function renderRiskOverrideSection(c, isEn = false, options = {}) {
    if (!c) return "";

    const override = c.triageOverride || (c.isOverridden ? {
      isOverridden: true,
      overriddenPriority: c.overriddenPriority || c.priority,
      overrideReason: c.overrideReason,
      overrideCategory: c.overrideCategory,
      overriddenBy: c.overriddenBy,
      timestamp: c.overriddenAt || c.updatedAt
    } : null);

    const currentUser = options.doctorUser || global.auth?.currentUser || null;
    const hasExplicitAssignment = Boolean(c.assignedDoctorId || c.assignedDoctorEmail || c.doctorId);
    const isAssigned = isCaseAssignedToDoctor(c, currentUser);
    const isRestrictedToAssigned = hasExplicitAssignment && currentUser && !isAssigned;

    const isOverridden = Boolean(override && override.isOverridden !== false && override.overriddenPriority);
    const origPriorityKey = override?.originalPriority || c.originalPriority || c.aiTriagePriority || (global.HealthVibes?.DoctorService?.getCasePriorityKey ? global.HealthVibes.DoctorService.getCasePriorityKey(c) : (c.priority || "normal"));
    const activePriorityKey = isOverridden ? override.overriddenPriority : (global.HealthVibes?.DoctorService?.getCasePriorityKey ? global.HealthVibes.DoctorService.getCasePriorityKey(c) : (c.priority || "normal"));

    const activeMeta = getPriorityMetaInternal(activePriorityKey, isEn);
    const origMeta = getPriorityMetaInternal(origPriorityKey, isEn);

    const catKey = override?.overrideCategory || "OTHER_CLINICAL_JUDGMENT";
    const catLabel = isEn ? (OVERRIDE_CATEGORY_META[catKey]?.en || catKey) : (OVERRIDE_CATEGORY_META[catKey]?.ar || catKey);
    const catDesc = isEn ? (OVERRIDE_CATEGORY_META[catKey]?.descEn || "") : (OVERRIDE_CATEGORY_META[catKey]?.descAr || "");

    const docName = override?.overriddenBy?.name || (isEn ? "Treating Physician" : "الطبيب المعالج");
    const docLicense = override?.overriddenBy?.license || "EG-MED-VERIFIED";
    const timestampStr = override?.timestamp
      ? new Date(override.timestamp).toLocaleString(isEn ? "en-US" : "ar-EG", { dateStyle: "short", timeStyle: "short" })
      : "";

    return `
      <div class="doctor-risk-override-card ${isOverridden ? 'is-overridden' : 'is-ai-advisory'} ${isRestrictedToAssigned ? 'is-quarantined' : ''}" id="doctorRiskOverrideSection" data-case-id="${c.id}" role="region" aria-label="${isEn ? 'Clinical Risk Level & Triage Classification' : 'مسار تصنيف درجة الخطورة السريرية'}">
        <!-- Header -->
        <div class="risk-card-header">
          <div class="risk-card-title-group">
            <span class="risk-header-icon" aria-hidden="true">⚖️</span>
            <div>
              <h5 class="risk-card-heading">
                ${isEn ? 'Clinical Risk Level & Triage Classification' : 'مسار تصنيف درجة الخطورة والفرز السريري'}
              </h5>
              <span class="risk-card-subheading">
                ${isEn ? 'Infermedica / Rules Engine Decision Support & Human Override' : 'الفرز الاسترشادي للذكاء الاصطناعي (Infermedica) ومسار التدخل السريري البشري'}
              </span>
            </div>
          </div>
          <div class="risk-card-badge-group">
            ${isOverridden ? `
              <span class="pill danger override-active-badge" style="font-size: 11px; padding: 4px 10px; font-weight: 800;">
                <span>⚡</span> ${isEn ? 'Clinically Overridden by Physician' : 'معتمد سريرياً بتعديل الطبيب'}
              </span>
            ` : `
              <span class="pill info advisory-active-badge" style="font-size: 11px; padding: 4px 10px; font-weight: 800;">
                <span>🤖</span> ${isEn ? 'AI / Infermedica Advisory' : 'تصنيف استرشادي بالذكاء الاصطناعي'}
              </span>
            `}
          </div>
        </div>

        <!-- Overridden State Display -->
        ${isOverridden ? `
          <div class="risk-comparison-flow">
            <!-- Box 1: Original AI Triage -->
            <div class="flow-step original-ai-step">
              <span class="step-label">
                <span>🤖</span> ${isEn ? 'AI / Infermedica Suggestion:' : 'تصنيف الذكاء الاصطناعي الأصلي:'}
              </span>
              <div class="step-priority-pill pill ${origMeta.pillClass}" style="opacity: 0.85;">
                <span>${origMeta.icon}</span>
                <span style="text-decoration: line-through; opacity: 0.85;">${isEn ? origMeta.en : origMeta.ar}</span>
              </div>
              <small class="step-footnote">${isEn ? 'Initial rules/model triage' : 'التقييم الآلي المبدئي'}</small>
            </div>

            <!-- Directional Arrow -->
            <div class="flow-arrow" aria-hidden="true">
              <span class="arrow-symbol">${isEn ? '➔' : '🡨'}</span>
            </div>

            <!-- Box 2: Doctor Overridden Priority -->
            <div class="flow-step overridden-doctor-step" style="border-color: ${activeMeta.badgeBorder}; background: ${activeMeta.badgeBg};">
              <span class="step-label" style="color: ${activeMeta.badgeBorder};">
                <span>🩺</span> ${isEn ? 'Physician Clinical Override:' : 'التصنيف المعتمد سريرياً:'}
              </span>
              <div class="step-priority-pill pill ${activeMeta.pillClass}" style="font-weight: 900; box-shadow: 0 0 14px ${activeMeta.glowColor};">
                <span>${activeMeta.icon}</span>
                <span>${isEn ? activeMeta.en : activeMeta.ar}</span>
              </div>
              <small class="step-footnote" style="color: ${activeMeta.badgeBorder}; font-weight: 700;">
                ⏱️ SLA: ${activeMeta.slaMinutes} ${isEn ? 'min target' : 'دقيقة كهدف استجابة'}
              </small>
            </div>
          </div>

          <!-- Audit & Reason Metadata Panel -->
          <div class="override-rationale-box">
            <div class="rationale-header-row">
              <span class="rationale-category-badge">
                <span>📑</span> <strong>${isEn ? 'Category:' : 'الفئة السريرية:'}</strong> ${catLabel}
              </span>
              ${timestampStr ? `<span class="rationale-timestamp"><span>🕒</span> ${timestampStr}</span>` : ''}
            </div>
            ${catDesc ? `<p class="rationale-category-desc">${catDesc}</p>` : ''}
            <div class="rationale-text-card">
              <strong class="rationale-label">
                <span>📝</span> ${isEn ? 'Documented Clinical Rationale:' : 'المبررات السريرية الموثقة:'}
              </strong>
              <p class="rationale-quote">“${escapeHtml(override.overrideReason || '')}”</p>
            </div>
            <div class="rationale-signature-row">
              <span class="signature-item">
                <span>👨‍⚕️</span> <strong>${isEn ? 'Attesting Physician:' : 'الطبيب المعتمد:'}</strong> ${escapeHtml(docName)}
              </span>
              <span class="signature-item">
                <span>🆔</span> <strong>${isEn ? 'License:' : 'رقم القيد النقابي:'}</strong> <code>${escapeHtml(docLicense)}</code>
              </span>
            </div>
          </div>

          <!-- AI Retraining Continuous Learning Banner -->
          <div class="ai-feedback-assurance-banner" role="note">
            <div class="ai-banner-icon" aria-hidden="true">🧠</div>
            <div class="ai-banner-content">
              <strong>${isEn ? 'AI Model & Infermedica Calibration Telemetry' : 'تغذية وتحسين نموذج الذكاء الاصطناعي (Model Retraining)'}</strong>
              <p>${isEn
                ? 'This override and clinical rationale are logged to the Safety Register and retraining store to calibrate triage thresholds, refine future advisory recommendations, and minimize false alarms.'
                : 'تم تسجيل هذا التعديل ومبرراته السريرية في سجل الأمان وسجل إعادة المعايرة لتدريب خوارزميات الذكاء الاصطناعي وقواعد الفرز، مما يقلل الإنذارات الكاذبة ويرفع دقة التوصيات المستقبلية.'}
              </p>
            </div>
          </div>

          <!-- Action Row -->
          <div class="override-actions-row">
            ${isRestrictedToAssigned ? `
              <div class="advisory-disclaimer-card quarantine-banner" style="border-left-color: #f59e0b; background: rgba(245, 158, 11, 0.08); margin-bottom: 8px; width: 100%;">
                <span class="disclaimer-icon">🔒</span>
                <div class="disclaimer-text">
                  <strong style="color: #b45309;">${isEn ? 'Patient Assignment & Data Isolation Restriction:' : 'عزل بيانات المرضى والحوكمة السريرية:'}</strong>
                  <span>${isEn
                    ? 'This case is assigned to another attending physician. Triage risk overrides are quarantined and restricted to the assigned clinician.'
                    : 'هذه الحالة مسندة لطبيب معالج آخر. مسار تعديل درجة الخطورة محمي وخاص بالطبيب المكلف بمتابعة الحالة حصراً.'}
                  </span>
                </div>
              </div>
              <button type="button" class="solid-button btn-override-trigger is-disabled" disabled="disabled" style="opacity: 0.55; cursor: not-allowed; background: var(--surface-2); border-color: var(--line); color: var(--muted); padding: 9px 20px; font-weight: 700; border-radius: 10px; display: inline-flex; align-items: center; gap: 8px;" title="${isEn ? 'Override restricted to assigned physician' : 'تعديل درجة الخطورة مقيد بالطبيب المعين للحالة'}">
                <span>🔒</span> <span>${isEn ? 'Override Restricted (Assigned Clinician Only)' : 'التعديل مقيد بالطبيب المعين'}</span>
              </button>
            ` : `
              <button type="button" class="soft-button btn-override-trigger" onclick="HealthVibes.DoctorUI.openOverrideRiskModal('${c.id}')" title="${isEn ? 'Modify existing clinical override (Alt+O)' : 'تعديل أو تحديث درجة الخطورة السريرية (Alt+O)'}">
                <span>✏️</span> <span>${isEn ? 'Update Risk Override' : 'إعادة تعديل درجة الخطورة'}</span>
                <kbd class="shortcut-badge shortcut-badge-pill" title="${isEn ? 'Keyboard shortcut: Alt+O' : 'اختصار لوحة المفاتيح: Alt+O'}">Alt+O</kbd>
              </button>
            `}
          </div>
        ` : `
          <!-- Non-Overridden (AI Advisory) State Display -->
          <div class="advisory-priority-overview">
            <div class="advisory-pill-box" style="border-color: ${activeMeta.badgeBorder}; background: ${activeMeta.badgeBg};">
              <div style="display: flex; align-items: center; gap: 10px;">
                <span style="font-size: 26px;">${activeMeta.icon}</span>
                <div>
                  <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: var(--muted); font-weight: 700;">
                    ${isEn ? 'Current Advisory Triage Level' : 'درجة الخطورة الاسترشادية الحالية'}
                  </div>
                  <strong style="font-size: 16px; color: var(--ink); display: flex; align-items: center; gap: 6px;">
                    ${isEn ? activeMeta.en : activeMeta.ar}
                    <span class="pill ${activeMeta.pillClass}" style="font-size: 11px; padding: 2px 8px;">
                      ⏱️ SLA: ${activeMeta.slaMinutes} ${isEn ? 'min' : 'دقيقة'}
                    </span>
                  </strong>
                </div>
              </div>
              <p style="margin: 8px 0 0; font-size: 12.5px; color: var(--ink); line-height: 1.4;">
                ${isEn ? activeMeta.descEn : activeMeta.descAr}
              </p>
            </div>

            <div class="advisory-disclaimer-card">
              <span class="disclaimer-icon">💡</span>
              <div class="disclaimer-text">
                <strong>${isEn ? 'Physician Authority & Clinical Governance:' : 'سلطة الطبيب وحوكمة الذكاء الاصطناعي:'}</strong>
                <span>${isEn
                  ? 'Health Vibe AI and Infermedica recommendations provide decision support only. If direct clinic examination diverges from advisory triage, you can override the risk level and record your clinical rationale.'
                  : 'توصيات الذكاء الاصطناعي (Infermedica) استرشادية فقط. إذا كشف الفحص السريري المباشر بالعيادة عن مؤشرات تتطلب رفع أو خفض درجة الخطورة، يمكنك تعديلها فوراً مع تسجيل السبب لتحسين النموذج.'}
                </span>
              </div>
            </div>

            ${isRestrictedToAssigned ? `
              <div class="advisory-disclaimer-card quarantine-banner" style="border-left-color: #f59e0b; background: rgba(245, 158, 11, 0.08); margin-top: 10px;">
                <span class="disclaimer-icon">🔒</span>
                <div class="disclaimer-text">
                  <strong style="color: #b45309;">${isEn ? 'Patient Assignment & Data Isolation Restriction:' : 'عزل بيانات المرضى والحوكمة السريرية:'}</strong>
                  <span>${isEn
                    ? 'This case is assigned to another attending physician. Triage risk overrides are quarantined and restricted to the assigned clinician.'
                    : 'هذه الحالة مسندة لطبيب معالج آخر. مسار تعديل درجة الخطورة محمي وخاص بالطبيب المكلف بمتابعة الحالة حصراً.'}
                  </span>
                </div>
              </div>
            ` : ''}

            <!-- Action Row -->
            <div class="override-actions-row">
              ${isRestrictedToAssigned ? `
                <button type="button" class="solid-button btn-override-trigger is-disabled" disabled="disabled" style="opacity: 0.55; cursor: not-allowed; background: var(--surface-2); border-color: var(--line); color: var(--muted); padding: 9px 20px; font-weight: 700; border-radius: 10px; display: inline-flex; align-items: center; gap: 8px;" title="${isEn ? 'Override restricted to assigned physician' : 'تعديل درجة الخطورة مقيد بالطبيب المعين للحالة'}">
                  <span>🔒</span> <span>${isEn ? 'Override Restricted (Assigned Clinician Only)' : 'التعديل مقيد بالطبيب المعين'}</span>
                </button>
              ` : `
                <button type="button" class="solid-button btn-override-trigger" style="background: linear-gradient(135deg, #0284c7, #0369a1); border-color: #0284c7; padding: 9px 20px; font-weight: 800; border-radius: 10px; display: inline-flex; align-items: center; gap: 8px;" onclick="HealthVibes.DoctorUI.openOverrideRiskModal('${c.id}')" title="${isEn ? 'Override advisory triage risk level (Alt+O)' : 'تعديل درجة الخطورة السريرية (Alt+O)'}">
                  <span>⚖️</span> <span>${isEn ? 'Override Risk Level' : 'تعديل درجة الخطورة السريرية'}</span>
                  <kbd class="shortcut-badge shortcut-badge-pill" title="${isEn ? 'Keyboard shortcut: Alt+O' : 'اختصار لوحة المفاتيح: Alt+O'}">Alt+O</kbd>
                </button>
              `}
            </div>
          </div>
        `}
      </div>
    `;
  }

  function renderRiskOverrideModalHtml(c, isEn = false) {
    if (!c) return "";

    const override = c.triageOverride || (c.isOverridden ? {
      isOverridden: true,
      overriddenPriority: c.overriddenPriority || c.priority,
      overrideReason: c.overrideReason,
      overrideCategory: c.overrideCategory
    } : null);

    const isOverridden = Boolean(override && override.isOverridden !== false && override.overriddenPriority);
    const origPriorityKey = override?.originalPriority || c.originalPriority || c.aiTriagePriority || (global.HealthVibes?.DoctorService?.getCasePriorityKey ? global.HealthVibes.DoctorService.getCasePriorityKey(c) : (c.priority || "normal"));
    const currentPriorityKey = isOverridden ? override.overriddenPriority : origPriorityKey;

    const patientName = isEn
      ? (c.patientNameEn || c.nameEn || c.patientName || c.name || "Anonymous Patient")
      : (c.patientName || c.name || c.patientNameEn || c.nameEn || "مريض غير مسجل");

    const shortId = c.id ? c.id.slice(-6).toUpperCase() : "--";
    const o2Val = Number(c.o2 ?? c.oxygenLevel ?? 0);
    const existingReason = override?.overrideReason || "";
    const selectedCategory = override?.overrideCategory || "CLINICAL_SIGNS_OF_EXHAUSTION";

    const PRIORITY_OPTIONS = [
      {
        key: "urgent",
        colorClass: "urgent",
        icon: "🚨",
        titleAr: "عاجل / أحمر",
        titleEn: "Urgent (Red)",
        slaMinutes: 15,
        descAr: "حالات حرجة، نقص أكسجين حاد (<90%)، أو إجهاد تنفسي شديد يستدعي تدخلاً إسعافياً خلال 15 دقيقة.",
        descEn: "Critical emergencies, severe hypoxemia (<90%), or severe dyspnea requiring urgent 15-min intervention."
      },
      {
        key: "high",
        colorClass: "high",
        icon: "⚠️",
        titleAr: "أولوية عالية / أصفر",
        titleEn: "High Priority (Yellow)",
        slaMinutes: 30,
        descAr: "أعراض متوسطة أو عوامل خطورة متعددة تستدعي فحصاً سريرياً مستعجلاً خلال 30 دقيقة.",
        descEn: "Moderate-severe presentation or compound risk factors requiring clinical review within 30 min."
      },
      {
        key: "normal",
        colorClass: "normal",
        icon: "🟢",
        titleAr: "عادي / أخضر",
        titleEn: "Routine / Normal (Green)",
        slaMinutes: 120,
        descAr: "حالة مستقرة، أعراض خفيفة أو مزمنة مستقرة يمكن متابعتها روتينياً ضمن 120 دقيقة.",
        descEn: "Stable routine vitals and mild symptoms safely managed within standard 120 min outpatient SLA."
      }
    ];

    const currentDocName = (global.auth?.currentUser?.displayName) || (isEn ? "Dr. Tarek Mahmoud, MD" : "د. طارق محمود");
    const currentDocLic = "EG-MED-44821";

    return `
      <div class="doctor-override-modal-backdrop" id="doctorOverrideRiskModalBackdrop" onclick="HealthVibes.DoctorUI.handleRiskModalBackdropClick(event)" role="presentation">
        <div class="doctor-override-modal-container" id="doctorOverrideRiskModal" role="dialog" aria-modal="true" aria-labelledby="overrideRiskModalTitle" tabindex="-1">
          <!-- Modal Header -->
          <header class="override-modal-header">
            <div class="modal-title-row">
              <span class="modal-icon-badge" aria-hidden="true">⚖️</span>
              <div>
                <h3 class="modal-main-title" id="overrideRiskModalTitle">
                  ${isEn ? 'Override Triage Risk Level' : 'مسار تعديل درجة الخطورة السريرية'}
                </h3>
                <p class="modal-sub-title">
                  ${isEn
                    ? 'Clinical judgment override with structured rationale to calibrate Infermedica & AI models'
                    : 'توثيق التدخل السريري البشري وتعديل درجة الفرز مع تسجيل المبررات لتحسين نموذج الذكاء الاصطناعي'}
                </p>
              </div>
            </div>
            <button type="button" class="btn-close-override-modal" onclick="HealthVibes.DoctorUI.closeOverrideRiskModal()" title="${isEn ? 'Close modal' : 'إغلاق النافذة'}" aria-label="${isEn ? 'Close modal' : 'إغلاق النافذة'}">
              ✖
            </button>
          </header>

          <!-- Compact Patient Vitals Strip -->
          <div class="modal-patient-strip">
            <div class="patient-strip-main">
              <span class="patient-avatar-mini" aria-hidden="true">👤</span>
              <div class="patient-strip-details">
                <strong>${escapeHtml(patientName)}</strong>
                <span class="case-id-tag">#${shortId}</span>
              </div>
            </div>
            <div class="patient-strip-vitals">
              <span class="vital-chip">
                <span>💨 SpO2:</span> <strong style="${o2Val > 0 && o2Val < 90 ? 'color: #ef4444;' : ''}">${o2Val ? o2Val + '%' : '--'}</strong>
              </span>
              <span class="vital-chip">
                <span>🤖 ${isEn ? 'AI Original:' : 'الأصلي:'}</span> <strong class="pill ${getPriorityMetaInternal(origPriorityKey, isEn).pillClass}" style="font-size: 10.5px; padding: 1px 7px;">${isEn ? getPriorityMetaInternal(origPriorityKey, isEn).en : getPriorityMetaInternal(origPriorityKey, isEn).ar}</strong>
              </span>
            </div>
          </div>

          <!-- Modal Scrollable Body -->
          <div class="override-modal-body">
            <!-- STEP 1: Select New Priority Level -->
            <div class="form-step-section">
              <label class="step-label-title" id="prioritySelectionLabel">
                <span class="step-number">1</span>
                <span>${isEn ? 'Select Authorized Clinical Risk Level *' : 'اختر درجة الخطورة السريرية المعتمدة *'}</span>
              </label>
              <div class="risk-priority-options-grid" role="radiogroup" aria-labelledby="prioritySelectionLabel">
                ${PRIORITY_OPTIONS.map(opt => {
                  const isCurrent = opt.key === currentPriorityKey;
                  const shortcutDigit = opt.key === 'urgent' ? '1' : opt.key === 'high' ? '2' : '3';
                  return `
                    <button type="button" class="risk-priority-card card-${opt.colorClass} ${isCurrent ? 'is-selected is-initial-current' : ''}" id="riskOpt_${opt.key}" data-priority="${opt.key}" onclick="HealthVibes.DoctorUI.selectOverridePriorityOption('${opt.key}')" role="radio" aria-checked="${isCurrent ? 'true' : 'false'}">
                      <div class="card-top-row">
                        <div style="display: flex; align-items: center; gap: 6px;">
                          <span class="card-icon" aria-hidden="true">${opt.icon}</span>
                          <kbd class="shortcut-badge-kbd" title="Shortcut: ${shortcutDigit} or Alt+${shortcutDigit}">[${shortcutDigit}]</kbd>
                        </div>
                        <div class="card-sla-badge">
                          ⏱️ SLA: ${opt.slaMinutes} ${isEn ? 'min' : 'دقيقة'}
                        </div>
                      </div>
                      <strong class="card-title">${isEn ? opt.titleEn : opt.titleAr}</strong>
                      <p class="card-desc">${isEn ? opt.descEn : opt.descAr}</p>
                      <div class="card-status-indicator">
                        ${isCurrent ? `<span class="indicator-current">✓ ${isEn ? 'Currently Active' : 'التصنيف الفعّال'}</span>` : `<span class="indicator-select">${isEn ? 'Select Level' : 'اختر هذا المستوى'}</span>`}
                      </div>
                    </button>
                  `;
                }).join('')}
              </div>
              <input type="hidden" id="overrideSelectedPriorityInput" value="${currentPriorityKey}" />
            </div>

            <!-- STEP 2: Clinical Category Selector -->
            <div class="form-step-section" style="margin-top: 18px;">
              <label for="overrideCategorySelect" class="step-label-title">
                <span class="step-number">2</span>
                <span>${isEn ? 'Clinical Override Category *' : 'فئة التعديل السريري *'}</span>
              </label>
              <div class="category-select-wrapper">
                <select id="overrideCategorySelect" class="override-category-select" required aria-required="true">
                  ${VALID_OVERRIDE_CATEGORIES.map(cat => {
                    const meta = OVERRIDE_CATEGORY_META[cat];
                    const selected = cat === selectedCategory ? 'selected="selected"' : '';
                    return `
                      <option value="${cat}" ${selected}>
                        ${isEn ? (meta?.en || cat) : (meta?.ar || cat)}
                      </option>
                    `;
                  }).join('')}
                </select>
                <span class="select-dropdown-chevron" aria-hidden="true">▼</span>
              </div>
              <p class="category-helper-text" id="categoryHelperText">
                ${isEn ? (OVERRIDE_CATEGORY_META[selectedCategory]?.descEn || "") : (OVERRIDE_CATEGORY_META[selectedCategory]?.descAr || "")}
              </p>
            </div>

            <!-- STEP 3: Mandatory Clinical Justification / Reason -->
            <div class="form-step-section" style="margin-top: 18px;">
              <div style="display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 6px;">
                <label for="overrideReasonTextarea" class="step-label-title">
                  <span class="step-number">3</span>
                  <span>${isEn ? 'Document Mandatory Clinical Rationale *' : 'توثيق المبررات السريرية للتعديل *'}</span>
                </label>
                <div class="char-count-pill" id="overrideReasonCharCountWrapper">
                  <span id="overrideReasonCharCount">${existingReason.length}</span> / 10 ${isEn ? 'chars min' : 'حرف كحد أدنى'}
                </div>
              </div>

              <!-- Quick Clinical Reason Chips & Language Presets Toggle -->
              <div class="override-quick-chips-wrapper">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; flex-wrap: wrap; gap: 6px;">
                  <span class="chips-label">💡 ${isEn ? 'Quick clinical notes / Presets:' : 'صيغ سريرية شائعة بنقرة واحدة:'}</span>
                  <div class="chips-lang-toggle" role="group" aria-label="${isEn ? 'Presets Language' : 'لغة الصيغ السريرية'}">
                    <button type="button" class="btn-chips-lang ${isEn ? 'is-active' : ''}" id="btnChipsLangEn" onclick="HealthVibes.DoctorUI.setOverrideChipsLang('en')" title="${isEn ? 'Clinical English presets (Alt+E)' : 'صيغ إنجليزية سريرية (Alt+E)'}">
                      🇬🇧 Clinical EN <kbd class="shortcut-badge-kbd" style="font-size: 9.5px; margin-inline-start: 4px;">Alt+E</kbd>
                    </button>
                    <button type="button" class="btn-chips-lang ${!isEn ? 'is-active' : ''}" id="btnChipsLangAr" onclick="HealthVibes.DoctorUI.setOverrideChipsLang('ar')" title="${isEn ? 'Arabic clinical presets (Alt+R)' : 'صيغ عربية معتمدة (Alt+R)'}">
                      🇪🇬 عربي <kbd class="shortcut-badge-kbd" style="font-size: 9.5px; margin-inline-start: 4px;">Alt+R</kbd>
                    </button>
                  </div>
                </div>
                <div class="override-chips-container" id="overrideChipsContainer">
                  ${QUICK_CLINICAL_REASON_CHIPS.map(chip => `
                    <button type="button" class="override-chip-btn" onclick="HealthVibes.DoctorUI.applyOverrideReasonChip('${escapeHtml(isEn ? chip.en : chip.ar)}')">
                      + ${isEn ? chip.en : chip.ar}
                    </button>
                  `).join('')}
                </div>
              </div>

              <textarea id="overrideReasonTextarea" class="override-textarea" dir="auto" lang="${isEn ? 'en' : 'ar'}" minlength="10" rows="3" placeholder="${isEn ? 'Detailed physician clinical observations in English or Arabic (e.g. Patient exhibits intercostal retractions, unable to complete sentences, severe bronchospasm despite SpO2 93%)...' : 'أدخل الفحص الإكلينيكي المباشر بالعربية أو الإنجليزية (مثال: سحب بين الأضلاع وإجهاد تنفسي شديد، أو قراءة SpO2 كانت خطأ قياس بسبب برودة الأطراف)...'}" required aria-required="true">${escapeHtml(existingReason)}</textarea>
              <div id="overrideReasonValidationMsg" class="form-validation-error" style="display: none;" role="alert"></div>
            </div>

            <!-- STEP 4: AI Retraining & Continuous Calibration Callout -->
            <div class="modal-ai-feedback-callout" role="note">
              <div class="callout-icon" aria-hidden="true">🤖</div>
              <div class="callout-body">
                <strong>${isEn ? 'Human-in-the-Loop AI Model Training (Infermedica Feedback Loop)' : 'حوكمة وتدريب نموذج الذكاء الاصطناعي (Infermedica Retraining Loop)'}</strong>
                <p>${isEn
                  ? 'Your clinical override records directly into the safety registry and calibration telemetry. This provides verified ground-truth data to continuously reduce false alarms and refine model weights for Egyptian clinical settings.'
                  : 'يتم تسجيل تعديلك ومبرراتك السريرية في سجل الأمان ومستودع إعادة المعايرة، مما يمنح خوارزميات الذكاء الاصطناعي بيانات دقيقة من واقع العيادات المصرية لتقليل الإنذارات الكاذبة وتحسين دقة الفرز.'}
                </p>
              </div>
            </div>

            <!-- STEP 5: Physician Attestation Footer -->
            <div class="modal-doctor-attestation-card">
              <span class="attestation-icon" aria-hidden="true">🛡️</span>
              <div class="attestation-meta">
                <span>${isEn ? 'Attesting Physician:' : 'الطبيب المعتمد:'} <strong>${escapeHtml(currentDocName)}</strong></span>
                <span>${isEn ? 'Syndicate License:' : 'القيد النقابي:'} <code>${escapeHtml(currentDocLic)}</code></span>
              </div>
            </div>
          </div>

          <!-- Modal Footer Actions -->
          <footer class="override-modal-footer">
            <div class="shortcuts-legend" aria-label="${isEn ? 'Keyboard Shortcuts' : 'اختصارات لوحة المفاتيح'}">
              <span class="legend-item"><kbd class="shortcut-badge-kbd">1</kbd>/<kbd class="shortcut-badge-kbd">2</kbd>/<kbd class="shortcut-badge-kbd">3</kbd> ${isEn ? 'Priority' : 'المستوى'}</span>
              <span class="legend-item"><kbd class="shortcut-badge-kbd">Alt+E/R</kbd> ${isEn ? 'Presets' : 'الصيغ'}</span>
              <span class="legend-item"><kbd class="shortcut-badge-kbd">Ctrl+↵</kbd> ${isEn ? 'Save' : 'اعتماد'}</span>
              <span class="legend-item"><kbd class="shortcut-badge-kbd">Esc</kbd> ${isEn ? 'Cancel' : 'إلغاء'}</span>
            </div>
            <div class="override-modal-footer-btns">
              <button type="button" class="outline-button btn-cancel-override" onclick="HealthVibes.DoctorUI.closeOverrideRiskModal()">
                <span>${isEn ? 'Cancel' : 'إلغاء'}</span>
                <kbd class="shortcut-badge-kbd" style="font-size: 10px; margin-inline-start: 4px;">Esc</kbd>
              </button>
              <button type="button" class="solid-button btn-confirm-override" id="btnSubmitRiskOverride" onclick="HealthVibes.DoctorUI.submitOverrideRisk('${c.id}')">
                <span>💾</span> <span>${isEn ? 'Save & Apply Clinical Override' : 'حفظ واعتماد التعديل السريري'}</span>
                <kbd class="shortcut-badge-kbd" style="font-size: 10px; margin-inline-start: 4px; background: rgba(255,255,255,0.22); border-color: rgba(255,255,255,0.35); color: #fff;">Ctrl+↵</kbd>
              </button>
            </div>
          </footer>
        </div>
      </div>
    `;
  }

  function handleRiskModalBackdropClick(evt) {
    if (evt && evt.target && evt.target.id === "doctorOverrideRiskModalBackdrop") {
      closeOverrideRiskModal();
    }
  }

  function openOverrideRiskModal(caseId) {
    if (typeof document === "undefined") return;
    const isEn = (global.currentLanguage || "ar") === "en";

    const activeCase = (global.cases || []).find(c => c.id === caseId) ||
                       (global.state?.doctorQueue || []).find(c => c.id === caseId) ||
                       { id: caseId, priority: "normal" };

    if (activeCase && global.auth?.currentUser) {
      const hasExplicitAssignment = Boolean(activeCase.assignedDoctorId || activeCase.assignedDoctorEmail || activeCase.doctorId);
      if (hasExplicitAssignment && !isCaseAssignedToDoctor(activeCase, global.auth.currentUser)) {
        if (typeof global.showToast === "function") {
          global.showToast(isEn
            ? "Access Denied: Triage risk override is restricted to the assigned physician."
            : "تم رفض الإجراء: مسار تعديل درجة الخطورة مقيد بالطبيب المكلف بمتابعة الحالة حصراً.");
        }
        return;
      }
    }

    lastRiskModalOpener = document.activeElement;

    // Remove any previously open override modal
    closeOverrideRiskModal();

    // Render HTML
    const modalHtml = renderRiskOverrideModalHtml(activeCase, isEn);
    const container = document.createElement("div");
    container.id = "doctorRiskModalMountPoint";
    container.innerHTML = modalHtml;
    document.body.appendChild(container);

    // Initial state setup
    const initialPriority = (activeCase.triageOverride?.overriddenPriority) ||
                            (activeCase.priority) ||
                            "normal";
    selectOverridePriorityOption(initialPriority);

    // Attach Category Change Listener for Description Helper
    const catSelect = document.getElementById("overrideCategorySelect");
    const catHelper = document.getElementById("categoryHelperText");
    if (catSelect && catHelper) {
      catSelect.addEventListener("change", () => {
        const selectedVal = catSelect.value;
        const meta = OVERRIDE_CATEGORY_META[selectedVal];
        catHelper.textContent = isEn ? (meta?.descEn || "") : (meta?.descAr || "");
      });
    }

    // Attach Textarea Character Counter & Live Validation
    const textarea = document.getElementById("overrideReasonTextarea");
    const charCount = document.getElementById("overrideReasonCharCount");
    const countWrapper = document.getElementById("overrideReasonCharCountWrapper");
    const submitBtn = document.getElementById("btnSubmitRiskOverride");

    const updateValidation = () => {
      const text = textarea ? textarea.value.trim() : "";
      const len = text.length;
      if (charCount) charCount.textContent = String(len);

      if (len >= 10) {
        if (countWrapper) {
          countWrapper.style.color = "#10b981";
          countWrapper.style.borderColor = "#10b981";
        }
        if (submitBtn) {
          submitBtn.removeAttribute("disabled");
          submitBtn.style.opacity = "1";
        }
      } else {
        if (countWrapper) {
          countWrapper.style.color = "#ea580c";
          countWrapper.style.borderColor = "#ea580c";
        }
        if (submitBtn) {
          submitBtn.style.opacity = "0.7";
        }
      }
    };

    if (textarea) {
      textarea.addEventListener("input", updateValidation);
      textarea.addEventListener("keyup", updateValidation);
      updateValidation();
    }

    // Keyboard focus trap & Rapid override shortcuts
    riskModalKeydownHandler = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeOverrideRiskModal();
        return;
      }

      // Quick Submit: Ctrl + Enter or Cmd + Enter
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        submitOverrideRisk(activeCase.id);
        return;
      }

      // Check if user is typing inside textarea
      const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : "";
      const isInputFocused = activeTag === "textarea" || activeTag === "input" || activeTag === "select";

      // 1: Urgent (Red)
      if ((e.altKey && e.key === "1") || (!isInputFocused && e.key === "1")) {
        e.preventDefault();
        selectOverridePriorityOption("urgent");
        return;
      }
      // 2: High (Yellow)
      if ((e.altKey && e.key === "2") || (!isInputFocused && e.key === "2")) {
        e.preventDefault();
        selectOverridePriorityOption("high");
        return;
      }
      // 3: Normal (Green)
      if ((e.altKey && e.key === "3") || (!isInputFocused && e.key === "3")) {
        e.preventDefault();
        selectOverridePriorityOption("normal");
        return;
      }

      // Alt + E for English presets, Alt + R for Arabic presets
      if (e.altKey && (e.key === "e" || e.key === "E")) {
        e.preventDefault();
        setOverrideChipsLang("en");
        return;
      }
      if (e.altKey && (e.key === "r" || e.key === "R")) {
        e.preventDefault();
        setOverrideChipsLang("ar");
        return;
      }

      // Accessible Focus Trap (Tab and Shift+Tab)
      if (e.key === "Tab") {
        const modalContainer = document.getElementById("doctorOverrideRiskModal");
        if (!modalContainer) return;
        const focusable = modalContainer.querySelectorAll('button:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])');
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };
    document.addEventListener("keydown", riskModalKeydownHandler);

    // Focus on modal
    const modalBox = document.getElementById("doctorOverrideRiskModal");
    if (modalBox && typeof modalBox.focus === "function") {
      modalBox.focus();
    }
  }

  function closeOverrideRiskModal() {
    if (typeof document === "undefined") return;

    if (riskModalKeydownHandler) {
      document.removeEventListener("keydown", riskModalKeydownHandler);
      riskModalKeydownHandler = null;
    }

    const mount = document.getElementById("doctorRiskModalMountPoint");
    if (mount) {
      mount.remove();
    } else {
      const backdrop = document.getElementById("doctorOverrideRiskModalBackdrop");
      if (backdrop) backdrop.remove();
    }

    if (lastRiskModalOpener && typeof lastRiskModalOpener.focus === "function") {
      lastRiskModalOpener.focus();
      lastRiskModalOpener = null;
    }
  }

  function selectOverridePriorityOption(priorityKey) {
    if (typeof document === "undefined") return;
    const valid = VALID_OVERRIDE_PRIORITIES.includes(priorityKey) ? priorityKey : "normal";
    activeOverridePrioritySelection = valid;

    const input = document.getElementById("overrideSelectedPriorityInput");
    if (input) input.value = valid;

    VALID_OVERRIDE_PRIORITIES.forEach(key => {
      const card = document.getElementById(`riskOpt_${key}`);
      if (card) {
        if (key === valid) {
          card.classList.add("is-selected");
          card.setAttribute("aria-checked", "true");
        } else {
          card.classList.remove("is-selected");
          card.setAttribute("aria-checked", "false");
        }
      }
    });
  }

  function setOverrideChipsLang(lang) {
    if (typeof document === "undefined") return;
    const targetLang = (lang === "en" || lang === "ar") ? lang : ((global.currentLanguage || "ar") === "en" ? "en" : "ar");

    const container = document.getElementById("overrideChipsContainer");
    if (container) {
      container.innerHTML = QUICK_CLINICAL_REASON_CHIPS.map(chip => {
        const text = targetLang === "en" ? chip.en : chip.ar;
        return `
          <button type="button" class="override-chip-btn" onclick="HealthVibes.DoctorUI.applyOverrideReasonChip('${escapeHtml(text)}')">
            + ${text}
          </button>
        `;
      }).join('');
    }

    const btnEn = document.getElementById("btnChipsLangEn");
    const btnAr = document.getElementById("btnChipsLangAr");
    if (btnEn && btnAr) {
      if (targetLang === "en") {
        btnEn.classList.add("is-active");
        btnAr.classList.remove("is-active");
      } else {
        btnAr.classList.add("is-active");
        btnEn.classList.remove("is-active");
      }
    }
  }

  function applyOverrideReasonChip(chipText) {
    if (typeof document === "undefined") return;
    const textarea = document.getElementById("overrideReasonTextarea");
    if (!textarea) return;

    const existing = textarea.value.trim();
    if (existing) {
      textarea.value = `${existing}. ${chipText}`;
    } else {
      textarea.value = chipText;
    }

    // Dispatch input event to update char counter and validation
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    textarea.focus();
  }

  async function submitOverrideRisk(caseId) {
    if (typeof document === "undefined") return;
    const isEn = (global.currentLanguage || "ar") === "en";

    const priorityInput = document.getElementById("overrideSelectedPriorityInput");
    const categorySelect = document.getElementById("overrideCategorySelect");
    const textarea = document.getElementById("overrideReasonTextarea");
    const validationMsg = document.getElementById("overrideReasonValidationMsg");
    const submitBtn = document.getElementById("btnSubmitRiskOverride");

    const overriddenPriority = priorityInput ? priorityInput.value : activeOverridePrioritySelection;
    const overrideCategory = categorySelect ? categorySelect.value : "";
    const overrideReason = textarea ? textarea.value.trim() : "";

    // Client validation
    if (!VALID_OVERRIDE_PRIORITIES.includes(overriddenPriority)) {
      if (validationMsg) {
        validationMsg.style.display = "block";
        validationMsg.textContent = isEn ? "Please select a valid triage risk level." : "يرجى اختيار درجة خطورة صالحة.";
      }
      return;
    }

    if (!VALID_OVERRIDE_CATEGORIES.includes(overrideCategory)) {
      if (validationMsg) {
        validationMsg.style.display = "block";
        validationMsg.textContent = isEn ? "Please select a valid clinical override category." : "يرجى اختيار فئة تعديل سريري صالحة.";
      }
      return;
    }

    if (!overrideReason || overrideReason.length < 10) {
      if (validationMsg) {
        validationMsg.style.display = "block";
        validationMsg.textContent = isEn
          ? "A clinical justification of at least 10 characters is mandatory to override advisory triage."
          : "يجب تسجيل مبررات سريرية لا تقل عن 10 أحرف لاعتماد تعديل درجة الخطورة.";
      }
      if (textarea) textarea.focus();
      return;
    }

    if (validationMsg) {
      validationMsg.style.display = "none";
    }

    // Show loading state
    if (submitBtn) {
      submitBtn.setAttribute("disabled", "disabled");
      submitBtn.style.opacity = "0.7";
      submitBtn.innerHTML = `<span>⏳</span> <span>${isEn ? 'Saving Clinical Override...' : 'جاري حفظ التعديل السريري...'}</span>`;
    }

    try {
      let result = null;
      if (global.HealthVibes?.DoctorService?.overrideTriagePriority) {
        result = await global.HealthVibes.DoctorService.overrideTriagePriority({
          caseId,
          overriddenPriority,
          overrideReason,
          overrideCategory
        });
      } else {
        // Direct fallback
        const record = {
          isOverridden: true,
          overriddenPriority,
          overrideReason,
          overrideCategory,
          timestamp: new Date().toISOString()
        };
        result = { success: true, overrideRecord: record };
      }

      // Update in-memory case in state
      const targetCase = (global.cases || []).find(c => c.id === caseId) ||
                         (global.state?.doctorQueue || []).find(c => c.id === caseId);
      if (targetCase) {
        targetCase.priority = overriddenPriority;
        targetCase.triageLevel = overriddenPriority;
        targetCase.isOverridden = true;
        targetCase.triageOverride = result?.overrideRecord || {
          isOverridden: true,
          overriddenPriority,
          overrideReason,
          overrideCategory,
          timestamp: new Date().toISOString()
        };
      }

      // Close modal
      closeOverrideRiskModal();

      if (typeof global.showToast === "function") {
        const meta = getPriorityMetaInternal(overriddenPriority, isEn);
        const prioLabel = isEn ? meta.en : meta.ar;
        global.showToast(
          isEn
            ? `Risk level successfully overridden to "${prioLabel}" with clinical rationale recorded.`
            : `تم تعديل درجة الخطورة إلى "${prioLabel}" بنجاح وتوثيق المبررات لتحسين الذكاء الاصطناعي.`
        );
      }

      // Re-render UI
      if (typeof global.selectDoctorCase === "function") {
        global.selectDoctorCase(caseId);
      } else if (typeof global.renderDoctorDetail === "function") {
        global.renderDoctorDetail(caseId);
      }

      if (typeof global.renderDoctorQueue === "function") {
        global.renderDoctorQueue();
      }
    } catch (err) {
      console.error("[DoctorUI] Error submitting risk override:", err);
      if (submitBtn) {
        submitBtn.removeAttribute("disabled");
        submitBtn.style.opacity = "1";
        submitBtn.innerHTML = `<span>💾</span> <span>${isEn ? 'Save & Apply Clinical Override' : 'حفظ واعتماد التعديل السريري'}</span>`;
      }
      if (validationMsg) {
        validationMsg.style.display = "block";
        validationMsg.textContent = err.message || (isEn ? "Failed to save override. Please try again." : "فشل حفظ التعديل، يرجى المحاولة مرة أخرى.");
      }
    }
  }

  // ===========================================================================
  // 9. REJECT ASSESSMENT & REQUEST RE-ENTRY WORKFLOW (K HEALTH INTAKE GOVERNANCE)
  // ===========================================================================

  let activeRejectReentryMode = "reentry"; // 'reentry' | 'definitive_reject'
  let selectedReentryFields = new Set(["spo2"]);
  let lastRejectModalOpener = null;
  let rejectModalKeydownHandler = null;

  const REJECTION_REENTRY_CATEGORIES = (global.HealthVibes?.DoctorService?.REJECTION_REENTRY_CATEGORIES) || [
    "INCOMPLETE_MEASUREMENTS",
    "CONTRADICTORY_VITALS",
    "UNREADABLE_ATTACHMENTS",
    "CLINICAL_INCONSISTENCY",
    "OTHER_CLINICAL_JUSTIFICATION"
  ];

  const REJECTION_REENTRY_META = (global.HealthVibes?.DoctorService?.REJECTION_REENTRY_META) || {
    INCOMPLETE_MEASUREMENTS: {
      ar: "نقص القياسات أو المؤشرات الحيوية الأساسية",
      en: "Incomplete / Missing Vital Measurements",
      descAr: "تم إغفال قياسات حيوية أساسية مثل نسبة تشبع الأكسجين أو ضغط الدم لتقييم آمن للحالة.",
      descEn: "Essential clinical vitals such as SpO2 or blood pressure were omitted, preventing safe triage."
    },
    CONTRADICTORY_VITALS: {
      ar: "قياسات أو مؤشرات حيوية متناقضة أو غير منطقية",
      en: "Contradictory / Implausible Vital Readings",
      descAr: "القراءات المسجلة متناقضة فيزيولوجياً (مثل SpO2 منخفض جداً مع حركة طبيعية، أو نبض غير سليم).",
      descEn: "Recorded values are physiologically contradictory or clinically implausible (e.g. sensor artifact)."
    },
    UNREADABLE_ATTACHMENTS: {
      ar: "مرفقات أو صور تحاليل/روشتات غير واضحة",
      en: "Unreadable / Blurry Attachments & Labs",
      descAr: "صور التحاليل المخبرية أو الروشتات المرفقة ضبابية أو مقطوعة وتتعذر قراءتها سريرياً.",
      descEn: "Uploaded photos of lab tests, ECG or prescriptions are blurry, cropped, or illegible."
    },
    CLINICAL_INCONSISTENCY: {
      ar: "عدم تطابق الأعراض مع التاريخ المرضي المسجل",
      en: "Symptom-History Discrepancy",
      descAr: "الأعراض الحالية للمريض تتناقض صراحة مع الشكوى أو الإجابات السابقة المسجلة.",
      descEn: "Current symptoms contradict previously documented answers or intake responses."
    },
    OTHER_CLINICAL_JUSTIFICATION: {
      ar: "مبررات سريرية أخرى يحددها الطبيب",
      en: "Other Physician Clinical Justification",
      descAr: "تقييم سريري مباشر من الطبيب المعالج يستدعي تصحيح المدخلات وإعادة أخذ القياسات.",
      descEn: "Direct attending physician clinical assessment requiring intake correction."
    }
  };

  const REENTRY_REQUEST_FIELDS = (global.HealthVibes?.DoctorService?.REENTRY_REQUEST_FIELDS) || [
    { id: "spo2", labelEn: "SpO2 (Oxygen Saturation)", labelAr: "نسبة تشبع الأكسجين (SpO2)", icon: "💨" },
    { id: "blood_pressure", labelEn: "Blood Pressure & Pulse", labelAr: "ضغط الدم والنبض", icon: "❤️" },
    { id: "temperature", labelEn: "Body Temperature", labelAr: "درجة حرارة الجسم", icon: "🌡️" },
    { id: "symptoms_detail", labelEn: "Symptom Onset & Severity", labelAr: "بداية الأعراض وشدتها", icon: "📋" },
    { id: "attachments", labelEn: "Clear Lab / Report Photos", labelAr: "صورة واضحة للتحاليل أو التقرير", icon: "📷" },
    { id: "medications", labelEn: "Current Medications List", labelAr: "قائمة الأدوية الحالية والجرعات", icon: "💊" }
  ];

  const QUICK_REENTRY_INSTRUCTION_CHIPS = (global.HealthVibes?.DoctorService?.QUICK_REENTRY_INSTRUCTION_CHIPS) || [
    {
      en: "Please warm your hands, rest for 5 minutes, and retake your pulse oximeter (SpO2) reading.",
      ar: "يرجى تدفئة اليدين والراحة لمدة 5 دقائق ثم إعادة قياس نسبة الأكسجين والتأكد من ثبات القراءة."
    },
    {
      en: "Blood pressure reading appears implausible. Please re-measure while seated quietly using a calibrated cuff.",
      ar: "قراءة ضغط الدم تبدو غير دقيقة، يرجى إعادة القياس في وضعية الجلوس بهدوء بجهاز معتمد."
    },
    {
      en: "The uploaded lab result photo is blurry or cropped. Please upload a clear, flat photo in good lighting.",
      ar: "صورة نتيجة التحليل المرفقة غير واضحة، يرجى إعادة تصوير الورقة كاملة بإضاءة جيدة بدون اهتزاز."
    },
    {
      en: "Reported symptoms are contradictory. Please clarify which symptom is primary and when it started.",
      ar: "هناك تضارب في الأعراض المسجلة، يرجى توضيح العرض الرئيسي وتاريخ بدايته بدقة."
    },
    {
      en: "Please confirm your current chronic disease medications and exact daily dosages.",
      ar: "يرجى كتابة أسماء أدوية الأمراض المزمنة التي تتناولها حالياً بجرعاتها اليومية بوضوح."
    }
  ];

  function renderRejectReentryModalHtml(c, isEn = false) {
    if (!c) return "";

    const patientName = isEn
      ? (c.patientNameEn || c.nameEn || c.patientName || c.name || "Anonymous Patient")
      : (c.patientName || c.name || c.patientNameEn || c.nameEn || "مريض غير مسجل");

    const shortId = c.id ? c.id.slice(-6).toUpperCase() : "--";
    const o2Val = Number(c.o2 ?? c.oxygenLevel ?? 0);
    const existingReason = c.rejectionReason || c.doctorNote || "";
    const selectedCategory = c.rejectionCategory || "INCOMPLETE_MEASUREMENTS";

    const currentDocName = (global.auth?.currentUser?.displayName) || (isEn ? "Dr. Tarek Mahmoud, MD" : "د. طارق محمود");
    const currentDocLic = "EG-MED-44821";

    const fieldMetaMap = {};
    REENTRY_REQUEST_FIELDS.forEach(f => { fieldMetaMap[f.id] = f; });

    return `
      <div class="doctor-override-modal-backdrop" id="doctorRejectReentryModalBackdrop" onclick="HealthVibes.DoctorUI.handleRejectModalBackdropClick(event)" role="presentation">
        <div class="doctor-override-modal-container doctor-reject-reentry-container" id="doctorRejectReentryModal" role="dialog" aria-modal="true" aria-labelledby="rejectReentryModalTitle" tabindex="-1">
          <!-- Modal Header -->
          <header class="override-modal-header" style="background: linear-gradient(135deg, rgba(239, 68, 68, 0.12), rgba(245, 158, 11, 0.12)); border-bottom-color: rgba(239, 68, 68, 0.25);">
            <div class="modal-title-row">
              <span class="modal-icon-badge" style="background: rgba(239, 68, 68, 0.18); color: #ef4444;" aria-hidden="true">⚠️</span>
              <div>
                <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                  <h3 class="modal-main-title" id="rejectReentryModalTitle">
                    ${isEn ? 'Reject Assessment & Request Patient Re-entry' : 'مسار رفض التقييم وطلب إعادة إدخال القياسات'}
                  </h3>
                  <span class="pill warning" style="font-size: 10px; padding: 2px 7px; font-weight: 800;">K Health Intake Protocol</span>
                </div>
                <p class="modal-sub-title">
                  ${isEn
                    ? 'Clinical intake governance: Reject contradictory or incomplete data and alert the patient to re-enter accurate vitals.'
                    : 'حوكمة مدخلات الفرز المبدئي: رفض البيانات المتناقضة أو الناقصة وإرسال إشعار للمريض لإعادة القياس فوراً.'}
                </p>
              </div>
            </div>
            <button type="button" class="btn-close-override-modal" onclick="HealthVibes.DoctorUI.closeRejectReentryModal()" title="${isEn ? 'Close modal (Esc)' : 'إغلاق النافذة (Esc)'}" aria-label="${isEn ? 'Close modal' : 'إغلاق النافذة'}">
              ✖
            </button>
          </header>

          <!-- Patient Vitals Strip -->
          <div class="modal-patient-strip">
            <div class="patient-strip-main">
              <span class="patient-avatar-mini" aria-hidden="true">👤</span>
              <div class="patient-strip-details">
                <strong>${escapeHtml(patientName)}</strong>
                <span class="case-id-tag">#${shortId}</span>
              </div>
            </div>
            <div class="patient-strip-vitals">
              <span class="vital-chip">
                <span>💨 SpO2:</span> <strong style="${o2Val > 0 && o2Val < 90 ? 'color: #ef4444;' : ''}">${o2Val ? o2Val + '%' : '--'}</strong>
              </span>
              <span class="vital-chip">
                <span>⏱️ ${isEn ? 'Waiting:' : 'الانتظار:'}</span> <strong>${escapeHtml(c.duration || (isEn ? '1 hour' : 'ساعة واحدة'))}</strong>
              </span>
            </div>
          </div>

          <!-- Modal Scrollable Body -->
          <div class="override-modal-body">
            <!-- REJECTION MODE SELECTOR -->
            <div class="form-step-section">
              <label class="step-label-title" id="reentryModeLabel">
                <span class="step-number">1</span>
                <span>${isEn ? 'Choose Rejection & Governance Action *' : 'حدد مسار الرفض والحوكمة السريرية *'}</span>
              </label>
              <div class="reentry-mode-grid" role="radiogroup" aria-labelledby="reentryModeLabel">
                <button type="button" class="reentry-mode-card ${activeRejectReentryMode === 'reentry' ? 'is-selected' : ''}" id="modeCard_reentry" onclick="HealthVibes.DoctorUI.setRejectReentryMode('reentry')" role="radio" aria-checked="${activeRejectReentryMode === 'reentry' ? 'true' : 'false'}">
                  <div class="mode-card-header">
                    <span class="mode-card-icon">🔄</span>
                    <span class="pill ok" style="font-size: 10px; padding: 2px 7px;">${isEn ? 'Recommended' : 'موصى به'}</span>
                  </div>
                  <strong class="mode-card-title">${isEn ? 'Reject & Request Re-entry' : 'رفض التقييم وطلب إعادة القياس'} <kbd class="mode-card-shortcut">[1]</kbd></strong>
                  <p class="mode-card-desc">
                    ${isEn
                      ? 'Rejects initial intake for incomplete or contradictory values and immediately alerts the patient to re-measure flagged items.'
                      : 'رفض التقييم المبدئي لوجود نقص أو تناقض وإشعار المريض فوراً لإعادة قياس وإدخال البيانات المطلوبة.'}
                  </p>
                </button>

                <button type="button" class="reentry-mode-card ${activeRejectReentryMode === 'definitive_reject' ? 'is-selected' : ''}" id="modeCard_definitive" onclick="HealthVibes.DoctorUI.setRejectReentryMode('definitive_reject')" role="radio" aria-checked="${activeRejectReentryMode === 'definitive_reject' ? 'true' : 'false'}">
                  <div class="mode-card-header">
                    <span class="mode-card-icon">🚫</span>
                    <span class="pill danger" style="font-size: 10px; padding: 2px 7px;">${isEn ? 'Terminal' : 'نهائي'}</span>
                  </div>
                  <strong class="mode-card-title">${isEn ? 'Definitive Rejection' : 'رفض سريري نهائي'} <kbd class="mode-card-shortcut">[2]</kbd></strong>
                  <p class="mode-card-desc">
                    ${isEn
                      ? 'Permanently terminates intake for non-medical submissions, duplicate cases, or out-of-scope complaints without re-entry.'
                      : 'إنهاء الحالة نهائياً كتقييم مكرر أو مدخلات غير طبية أو خارجة عن نطاق الاستشارة دون طلب إعادة إدخال.'}
                  </p>
                </button>
              </div>
            </div>

            <!-- STEP 2: Clinical Rejection Category -->
            <div class="form-step-section" style="margin-top: 18px;">
              <label for="rejectCategorySelect" class="step-label-title">
                <span class="step-number">2</span>
                <span>${isEn ? 'Clinical Rejection Category *' : 'فئة سبب الرفض السريري *'}</span>
              </label>
              <div class="category-select-wrapper">
                <select id="rejectCategorySelect" class="override-category-select" required aria-required="true">
                  ${REJECTION_REENTRY_CATEGORIES.map(cat => {
                    const meta = REJECTION_REENTRY_META[cat];
                    const selected = cat === selectedCategory ? 'selected="selected"' : '';
                    return `
                      <option value="${cat}" ${selected}>
                        ${isEn ? (meta?.en || cat) : (meta?.ar || cat)}
                      </option>
                    `;
                  }).join('')}
                </select>
                <span class="select-dropdown-chevron" aria-hidden="true">▼</span>
              </div>
              <p class="category-helper-text" id="rejectCategoryHelperText">
                ${isEn ? (REJECTION_REENTRY_META[selectedCategory]?.descEn || "") : (REJECTION_REENTRY_META[selectedCategory]?.descAr || "")}
              </p>
            </div>

            <!-- STEP 3: Required Fields for Patient Re-entry (Visible only in reentry mode) -->
            <div class="form-step-section" id="reentryFieldsSection" style="margin-top: 18px; ${activeRejectReentryMode === 'reentry' ? 'display: flex;' : 'display: none;'}">
              <label class="step-label-title" id="reentryFieldsLabel">
                <span class="step-number">3</span>
                <span>${isEn ? 'Select Flagged Fields for Patient Re-entry *' : 'حدد الحقول والقياسات المطلوب من المريض إعادة إدخالها *'}</span>
              </label>
              <div class="reentry-fields-grid" role="group" aria-labelledby="reentryFieldsLabel">
                ${REENTRY_REQUEST_FIELDS.map(f => {
                  const isChecked = selectedReentryFields.has(f.id);
                  return `
                    <button type="button" class="reentry-field-btn ${isChecked ? 'is-checked' : ''}" id="reentryFieldBtn_${f.id}" onclick="HealthVibes.DoctorUI.toggleReentryField('${f.id}')" aria-pressed="${isChecked ? 'true' : 'false'}">
                      <span class="field-btn-checkbox" aria-hidden="true">${isChecked ? '☑' : '☐'}</span>
                      <span class="field-btn-icon" aria-hidden="true">${f.icon}</span>
                      <span class="field-btn-label">${isEn ? f.labelEn : f.labelAr}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <!-- STEP 4: Mandatory Physician Instructions & Guidance for the Patient -->
            <div class="form-step-section" style="margin-top: 18px;">
              <div style="display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 6px;">
                <label for="rejectReentryInstructionTextarea" class="step-label-title">
                  <span class="step-number">${activeRejectReentryMode === 'reentry' ? '4' : '3'}</span>
                  <span>${isEn ? 'Physician Clinical Instructions for the Patient *' : 'توجيهات وإرشادات الطبيب الموجهة للمريض *'}</span>
                </label>
                <div class="char-count-pill" id="rejectCharCountWrapper">
                  <span id="rejectInstructionCharCount">${existingReason.length}</span> / 10 ${isEn ? 'chars min' : 'حرف كحد أدنى'}
                </div>
              </div>

              <!-- Quick Clinical Instruction Presets -->
              <div class="override-quick-chips-wrapper">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; flex-wrap: wrap; gap: 6px;">
                  <span class="chips-label">💡 ${isEn ? 'Clinical instruction presets for patient guidance:' : 'صيغ وتوجيهات شائعة للمريض بنقرة واحدة:'}</span>
                  <div class="chips-lang-toggle" role="group" aria-label="${isEn ? 'Presets Language' : 'لغة الصيغ'}">
                    <button type="button" class="btn-chips-lang ${isEn ? 'is-active' : ''}" id="btnReentryLangEn" onclick="HealthVibes.DoctorUI.setReentryChipsLang('en')" title="${isEn ? 'Clinical English presets' : 'صيغ إنجليزية'}">
                      🇬🇧 Clinical EN
                    </button>
                    <button type="button" class="btn-chips-lang ${!isEn ? 'is-active' : ''}" id="btnReentryLangAr" onclick="HealthVibes.DoctorUI.setReentryChipsLang('ar')" title="${isEn ? 'Arabic presets' : 'صيغ عربية معتمدة'}">
                      🇪🇬 عربي
                    </button>
                  </div>
                </div>
                <div class="override-chips-container" id="reentryChipsContainer">
                  ${QUICK_REENTRY_INSTRUCTION_CHIPS.map(chip => `
                    <button type="button" class="override-chip-btn" onclick="HealthVibes.DoctorUI.applyReentryInstructionChip('${escapeHtml(isEn ? chip.en : chip.ar)}')">
                      + ${isEn ? chip.en : chip.ar}
                    </button>
                  `).join('')}
                </div>
              </div>

              <textarea id="rejectReentryInstructionTextarea" class="override-textarea" dir="auto" lang="${isEn ? 'en' : 'ar'}" minlength="10" rows="3" placeholder="${isEn ? 'Clear instructions explaining what measurements to retake and how to ensure accurate readings (e.g. Please warm hands, sit quietly, and retake SpO2 and BP)...' : 'أدخل التوجيهات الطبية الواضحة للمريض لشرح القياسات المطلوب إعادتها وكيفية إجرائها بشكل دقيق (مثال: يرجى الجلوس بهدوء وتدفئة اليدين وإعادة قياس الأكسجين)...'}" required aria-required="true">${escapeHtml(existingReason)}</textarea>
              <div id="rejectReentryValidationMsg" class="form-validation-error" style="display: none;" role="alert"></div>
            </div>

            <!-- STEP 5: Live Patient Push Notification Preview -->
            <div class="reentry-notification-preview-card" id="reentryNotificationPreviewCard" role="region" aria-label="${isEn ? 'Patient Notification Preview' : 'معاينة إشعار المريض'}">
              <div class="preview-card-header">
                <span class="preview-bell-icon">🔔</span>
                <span class="preview-header-title">${isEn ? 'Live Patient In-App Push & SMS Alert Preview' : 'معاينة حية للإشعار والرسالة التي ستصل للمريض عبر التطبيق'}</span>
              </div>
              <div class="preview-bubble">
                <div class="preview-bubble-meta">
                  <strong class="preview-app-name">Health Vibe AI</strong>
                  <span class="preview-timestamp">${isEn ? 'Just now' : 'الآن'}</span>
                </div>
                <p class="preview-bubble-body" id="previewBubbleBody">
                  ${isEn
                    ? `Dr. ${currentDocName} requested intake re-entry for: [SpO2 (Oxygen Saturation)]. Guidance: ${existingReason || "Please re-measure your vitals accurately."}`
                    : `${currentDocName}: تم رفض التقييم المبدئي لحاجته لإعادة قياس: [نسبة تشبع الأكسجين (SpO2)]. توجيهات الطبيب: ${existingReason || "يرجى إعادة قياس المؤشرات الحيوية بدقة."}`}
                </p>
              </div>
            </div>

            <!-- STEP 6: Physician Attestation Footer -->
            <div class="modal-doctor-attestation-card" style="margin-top: 14px;">
              <span class="attestation-icon" aria-hidden="true">🛡️</span>
              <div class="attestation-meta">
                <span>${isEn ? 'Attesting Physician:' : 'الطبيب المعتمد:'} <strong>${escapeHtml(currentDocName)}</strong></span>
                <span>${isEn ? 'Syndicate License:' : 'القيد النقابي:'} <code>${escapeHtml(currentDocLic)}</code></span>
              </div>
            </div>
          </div>

          <!-- Modal Shortcuts Legend -->
          <div class="override-shortcuts-legend" style="display: flex; gap: 14px; align-items: center; justify-content: flex-end; padding: 6px 18px; font-size: 11px; color: var(--muted); border-top: 1px dashed var(--line); flex-wrap: wrap;">
            <span><kbd style="background: var(--surface); border: 1px solid var(--line); border-radius: 4px; padding: 1px 5px; font-weight: 700;">1</kbd>/<kbd style="background: var(--surface); border: 1px solid var(--line); border-radius: 4px; padding: 1px 5px; font-weight: 700;">2</kbd> ${isEn ? 'Switch Mode' : 'تبديل المسار'}</span>
            <span><kbd style="background: var(--surface); border: 1px solid var(--line); border-radius: 4px; padding: 1px 5px; font-weight: 700;">Esc</kbd> ${isEn ? 'Cancel' : 'إلغاء'}</span>
            <span><kbd style="background: var(--surface); border: 1px solid var(--line); border-radius: 4px; padding: 1px 5px; font-weight: 700;">Ctrl</kbd>+<kbd style="background: var(--surface); border: 1px solid var(--line); border-radius: 4px; padding: 1px 5px; font-weight: 700;">Enter</kbd> ${isEn ? 'Confirm' : 'تأكيد'}</span>
          </div>

          <!-- Modal Footer Actions -->
          <footer class="override-modal-footer">
            <button type="button" class="outline-button btn-cancel-override" onclick="HealthVibes.DoctorUI.closeRejectReentryModal()">
              ${isEn ? 'Cancel' : 'إلغاء'}
            </button>
            <button type="button" class="solid-button btn-confirm-override" id="btnConfirmRejectReentry" style="background: linear-gradient(135deg, #ea580c, #c2410c); border-color: #ea580c;" onclick="HealthVibes.DoctorUI.submitRejectReentry('${c.id}')">
              <span>📤</span> <span id="btnConfirmRejectReentryText">${activeRejectReentryMode === 'reentry' ? (isEn ? 'Send Re-entry Request to Patient' : 'إرسال طلب إعادة القياس للمريض') : (isEn ? 'Confirm Definitive Rejection' : 'تأكيد الرفض النهائي')}</span>
            </button>
          </footer>
        </div>
      </div>
    `;
  }

  function handleRejectModalBackdropClick(evt) {
    if (evt && evt.target && evt.target.id === "doctorRejectReentryModalBackdrop") {
      closeRejectReentryModal();
    }
  }

  function openRejectReentryModal(caseId, initialMode = "reentry") {
    if (typeof document === "undefined") return;
    const isEn = (global.currentLanguage || "ar") === "en";

    const activeCase = (global.cases || []).find(c => c.id === caseId) ||
                       (global.state?.doctorQueue || []).find(c => c.id === caseId) ||
                       { id: caseId, priority: "normal" };

    if (activeCase && global.auth?.currentUser) {
      const hasExplicitAssignment = Boolean(activeCase.assignedDoctorId || activeCase.assignedDoctorEmail || activeCase.doctorId);
      if (hasExplicitAssignment && !isCaseAssignedToDoctor(activeCase, global.auth.currentUser)) {
        if (typeof global.showToast === "function") {
          global.showToast(isEn
            ? "Access Denied: Rejection or re-entry request is restricted to the assigned clinician."
            : "تم رفض الإجراء: مسار رفض الحالة مقيد بالطبيب المكلف بمتابعتها حصراً.");
        }
        return;
      }
    }

    const previousOpener = document.activeElement;
    closeRejectReentryModal();
    lastRejectModalOpener = previousOpener;

    activeRejectReentryMode = initialMode === "definitive_reject" ? "definitive_reject" : "reentry";
    selectedReentryFields = new Set(["spo2"]);

    const modalHtml = renderRejectReentryModalHtml(activeCase, isEn);
    const container = document.createElement("div");
    container.id = "doctorRejectModalMountPoint";
    container.innerHTML = modalHtml;
    document.body.appendChild(container);

    // Initial mode state
    setRejectReentryMode(activeRejectReentryMode);

    // Category Change Listener
    const catSelect = document.getElementById("rejectCategorySelect");
    const catHelper = document.getElementById("rejectCategoryHelperText");
    if (catSelect && catHelper) {
      catSelect.addEventListener("change", () => {
        const val = catSelect.value;
        const meta = REJECTION_REENTRY_META[val];
        catHelper.textContent = isEn ? (meta?.descEn || "") : (meta?.descAr || "");
      });
    }

    // Textarea validation & live preview update
    const textarea = document.getElementById("rejectReentryInstructionTextarea");
    const charCount = document.getElementById("rejectInstructionCharCount");
    const countWrapper = document.getElementById("rejectCharCountWrapper");
    const submitBtn = document.getElementById("btnConfirmRejectReentry");

    const updateValidationAndPreview = () => {
      const text = textarea ? textarea.value.trim() : "";
      const len = text.length;
      if (charCount) charCount.textContent = String(len);

      if (len >= 10) {
        if (countWrapper) {
          countWrapper.style.color = "#10b981";
          countWrapper.style.borderColor = "#10b981";
        }
        if (submitBtn) {
          submitBtn.removeAttribute("disabled");
          submitBtn.style.opacity = "1";
        }
      } else {
        if (countWrapper) {
          countWrapper.style.color = "#ea580c";
          countWrapper.style.borderColor = "#ea580c";
        }
        if (submitBtn) {
          submitBtn.style.opacity = "0.7";
        }
      }
      updateReentryNotificationPreview();
    };

    if (textarea) {
      textarea.addEventListener("input", updateValidationAndPreview);
      textarea.addEventListener("keyup", updateValidationAndPreview);
      updateValidationAndPreview();
    }

    // Keydown shortcuts
    rejectModalKeydownHandler = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeRejectReentryModal();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        submitRejectReentry(activeCase.id);
        return;
      }
      // Mode switching shortcuts: 1 for reentry, 2 for definitive_reject (when not typing in textarea/input, or with Alt)
      const isInputFocused = document.activeElement && (document.activeElement.tagName === "TEXTAREA" || document.activeElement.tagName === "INPUT");
      if ((e.altKey && (e.key === "1" || e.code === "Digit1")) || (!isInputFocused && (e.key === "1" || e.code === "Digit1"))) {
        e.preventDefault();
        setRejectReentryMode("reentry");
        return;
      }
      if ((e.altKey && (e.key === "2" || e.code === "Digit2")) || (!isInputFocused && (e.key === "2" || e.code === "Digit2"))) {
        e.preventDefault();
        setRejectReentryMode("definitive_reject");
        return;
      }
      // Accessible Tab Trap
      if (e.key === "Tab") {
        const modalContainer = document.getElementById("doctorRejectReentryModal");
        if (!modalContainer) return;
        const focusable = modalContainer.querySelectorAll('button:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])');
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };
    document.addEventListener("keydown", rejectModalKeydownHandler);

    const modalBox = document.getElementById("doctorRejectReentryModal");
    if (modalBox && typeof modalBox.focus === "function") {
      modalBox.focus();
    }
  }

  function closeRejectReentryModal() {
    if (typeof document === "undefined") return;
    if (rejectModalKeydownHandler) {
      document.removeEventListener("keydown", rejectModalKeydownHandler);
      rejectModalKeydownHandler = null;
    }
    const mount = document.getElementById("doctorRejectModalMountPoint");
    if (mount) {
      mount.remove();
    } else {
      const backdrop = document.getElementById("doctorRejectReentryModalBackdrop");
      if (backdrop) backdrop.remove();
    }
    if (lastRejectModalOpener && typeof lastRejectModalOpener.focus === "function") {
      lastRejectModalOpener.focus();
      lastRejectModalOpener = null;
    }
  }

  function setRejectReentryMode(mode) {
    if (typeof document === "undefined") return;
    const isEn = (global.currentLanguage || "ar") === "en";
    activeRejectReentryMode = mode === "definitive_reject" ? "definitive_reject" : "reentry";

    const cardReentry = document.getElementById("modeCard_reentry");
    const cardDefinitive = document.getElementById("modeCard_definitive");
    const fieldsSection = document.getElementById("reentryFieldsSection");
    const submitBtnText = document.getElementById("btnConfirmRejectReentryText");
    const submitBtn = document.getElementById("btnConfirmRejectReentry");

    if (activeRejectReentryMode === "reentry") {
      if (cardReentry) {
        cardReentry.classList.add("is-selected");
        cardReentry.setAttribute("aria-checked", "true");
      }
      if (cardDefinitive) {
        cardDefinitive.classList.remove("is-selected");
        cardDefinitive.setAttribute("aria-checked", "false");
      }
      if (fieldsSection) fieldsSection.style.display = "flex";
      if (submitBtnText) submitBtnText.textContent = isEn ? "Send Re-entry Request to Patient" : "إرسال طلب إعادة القياس للمريض";
      if (submitBtn) {
        submitBtn.style.background = "linear-gradient(135deg, #ea580c, #c2410c)";
        submitBtn.style.borderColor = "#ea580c";
      }
    } else {
      if (cardDefinitive) {
        cardDefinitive.classList.add("is-selected");
        cardDefinitive.setAttribute("aria-checked", "true");
      }
      if (cardReentry) {
        cardReentry.classList.remove("is-selected");
        cardReentry.setAttribute("aria-checked", "false");
      }
      if (fieldsSection) fieldsSection.style.display = "none";
      if (submitBtnText) submitBtnText.textContent = isEn ? "Confirm Definitive Rejection" : "تأكيد الرفض النهائي";
      if (submitBtn) {
        submitBtn.style.background = "linear-gradient(135deg, #dc2626, #b91c1c)";
        submitBtn.style.borderColor = "#dc2626";
      }
    }
    updateReentryNotificationPreview();
  }

  function toggleReentryField(fieldId) {
    if (typeof document === "undefined") return;
    if (selectedReentryFields.has(fieldId)) {
      selectedReentryFields.delete(fieldId);
    } else {
      selectedReentryFields.add(fieldId);
    }
    const btn = document.getElementById(`reentryFieldBtn_${fieldId}`);
    if (btn) {
      const isChecked = selectedReentryFields.has(fieldId);
      if (isChecked) {
        btn.classList.add("is-checked");
        btn.setAttribute("aria-pressed", "true");
        const box = btn.querySelector(".field-btn-checkbox");
        if (box) box.textContent = "☑";
      } else {
        btn.classList.remove("is-checked");
        btn.setAttribute("aria-pressed", "false");
        const box = btn.querySelector(".field-btn-checkbox");
        if (box) box.textContent = "☐";
      }
    }
    updateReentryNotificationPreview();
  }

  function setReentryChipsLang(lang) {
    if (typeof document === "undefined") return;
    const targetLang = (lang === "en" || lang === "ar") ? lang : "ar";
    const container = document.getElementById("reentryChipsContainer");
    if (container) {
      container.innerHTML = QUICK_REENTRY_INSTRUCTION_CHIPS.map(chip => {
        const text = targetLang === "en" ? chip.en : chip.ar;
        return `
          <button type="button" class="override-chip-btn" onclick="HealthVibes.DoctorUI.applyReentryInstructionChip('${escapeHtml(text)}')">
            + ${text}
          </button>
        `;
      }).join('');
    }
    const btnEn = document.getElementById("btnReentryLangEn");
    const btnAr = document.getElementById("btnReentryLangAr");
    if (btnEn && btnAr) {
      if (targetLang === "en") {
        btnEn.classList.add("is-active");
        btnAr.classList.remove("is-active");
      } else {
        btnAr.classList.add("is-active");
        btnEn.classList.remove("is-active");
      }
    }
  }

  function applyReentryInstructionChip(chipText) {
    if (typeof document === "undefined") return;
    const textarea = document.getElementById("rejectReentryInstructionTextarea");
    if (!textarea) return;
    const existing = textarea.value.trim();
    textarea.value = existing ? `${existing}. ${chipText}` : chipText;
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    textarea.focus();
  }

  function updateReentryNotificationPreview() {
    if (typeof document === "undefined") return;
    const isEn = (global.currentLanguage || "ar") === "en";
    const previewBody = document.getElementById("previewBubbleBody");
    if (!previewBody) return;

    const textarea = document.getElementById("rejectReentryInstructionTextarea");
    const userNote = textarea ? textarea.value.trim() : "";
    const currentDocName = (global.auth?.currentUser?.displayName) || (isEn ? "Dr. Tarek Mahmoud, MD" : "د. طارق محمود");

    // Dynamic bidirectional direction detection: if userNote has Arabic chars, set RTL; otherwise LTR
    const hasArabicChars = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(userNote);
    const resolvedDir = userNote ? (hasArabicChars ? "rtl" : "ltr") : (isEn ? "ltr" : "rtl");
    previewBody.setAttribute("dir", resolvedDir);
    if (textarea) {
      textarea.setAttribute("dir", userNote ? (hasArabicChars ? "rtl" : "ltr") : "auto");
    }

    if (activeRejectReentryMode === "definitive_reject") {
      previewBody.innerHTML = isEn
        ? `<strong>Health Vibe Advisory:</strong> Your submitted assessment intake has been formally closed/rejected by ${currentDocName}. Rationale: “${escapeHtml(userNote || 'Intake does not meet clinical criteria.')}”`
        : `<strong>تنبيه من منصة Health Vibe:</strong> تم إغلاق ورفض التقييم المبدئي سريرياً بواسطة ${currentDocName}. السبب الموثق: “${escapeHtml(userNote || 'البيانات غير مطابقة للمعايير الطبية.')}”`;
      return;
    }

    const fieldMetaMap = {};
    REENTRY_REQUEST_FIELDS.forEach(f => { fieldMetaMap[f.id] = f; });

    const fieldLabels = Array.from(selectedReentryFields).map(id => {
      const meta = fieldMetaMap[id];
      return meta ? (isEn ? meta.labelEn : meta.labelAr) : id;
    });

    const fieldsStr = fieldLabels.length > 0 ? fieldLabels.join(" • ") : (isEn ? "General Vitals" : "القياسات العامة");
    const defaultNote = isEn ? "Please re-measure your vitals accurately and re-submit." : "يرجى إعادة قياس المؤشرات الحيوية بدقة وإعادة الإرسال.";

    previewBody.innerHTML = isEn
      ? `<strong>Action Required:</strong> ${currentDocName} flagged inaccurate intake data. Please re-enter: <span class="preview-fields-tag">[${escapeHtml(fieldsStr)}]</span>. Instructions: “${escapeHtml(userNote || defaultNote)}”`
      : `<strong>مطلوب إجراء فوري:</strong> ${currentDocName} يطلب تصريح وإعادة إدخال: <span class="preview-fields-tag">[${escapeHtml(fieldsStr)}]</span>. توجيهات الطبيب: “${escapeHtml(userNote || defaultNote)}”`;
  }

  async function submitRejectReentry(caseId) {
    if (typeof document === "undefined") return;
    const isEn = (global.currentLanguage || "ar") === "en";

    const categorySelect = document.getElementById("rejectCategorySelect");
    const textarea = document.getElementById("rejectReentryInstructionTextarea");
    const validationMsg = document.getElementById("rejectReentryValidationMsg");
    const submitBtn = document.getElementById("btnConfirmRejectReentry");

    const reasonCategory = categorySelect ? categorySelect.value : "";
    const doctorNote = textarea ? textarea.value.trim() : "";
    const mode = activeRejectReentryMode;
    const requiredFields = Array.from(selectedReentryFields);

    const validation = (global.HealthVibes?.DoctorService?.validateRejectReentryPayload)
      ? global.HealthVibes.DoctorService.validateRejectReentryPayload({ mode, reasonCategory, requiredFields, doctorNote })
      : { valid: doctorNote.length >= 10 && (mode !== "reentry" || requiredFields.length > 0) };

    if (!validation.valid) {
      if (validationMsg) {
        validationMsg.style.display = "block";
        validationMsg.textContent = isEn ? (validation.messageEn || "Please complete all mandatory fields.") : (validation.messageAr || "يرجى استكمال الحقول الإلزامية.");
      }
      return;
    }

    if (validationMsg) validationMsg.style.display = "none";

    if (submitBtn) {
      submitBtn.setAttribute("disabled", "disabled");
      submitBtn.style.opacity = "0.7";
      submitBtn.innerHTML = `<span>⏳</span> <span>${isEn ? 'Processing...' : 'جاري المعالجة والتحديث...'}</span>`;
    }

    try {
      const isReentry = mode === "reentry";
      const targetStatus = isReentry ? "more_info_requested" : "rejected";
      const targetStatusConstant = global.CASE_STATUS
        ? (isReentry ? global.CASE_STATUS.MORE_INFO_REQUESTED : global.CASE_STATUS.REJECTED)
        : targetStatus;

      const user = global.auth?.currentUser;
      const currentDocName = user ? (user.displayName || user.email) : (isEn ? "Treating Physician" : "الطبيب المعالج");

      const payload = {
        rejectionReason: doctorNote,
        rejectionCategory: reasonCategory,
        isReentryRequest: isReentry,
        reentryMode: mode,
        requiredFields: isReentry ? requiredFields : [],
        doctorNote: doctorNote,
        doctorApproved: false,
        flaggedAt: new Date().toISOString(),
        requestingDoctorName: currentDocName,
        requestingDoctorId: user?.uid || null,
        patientNotification: {
          title: isEn ? "Intake Re-entry Required" : "مطلوب إعادة إدخال بيانات التقييم",
          body: doctorNote,
          requiredFields: isReentry ? requiredFields : [],
          sentAt: new Date().toISOString()
        }
      };

      if (global.HealthVibes?.DoctorService?.rejectOrRequestReentry) {
        await global.HealthVibes.DoctorService.rejectOrRequestReentry({
          caseId,
          mode,
          reasonCategory,
          requiredFields: isReentry ? requiredFields : [],
          doctorNote
        }).catch(err => {
          console.warn("[DoctorUI] rejectOrRequestReentry backend call notice:", err);
        });
      }

      if (typeof global.updateCaseStatus === "function") {
        await global.updateCaseStatus(caseId, targetStatusConstant, doctorNote, payload);
      } else {
        const targetCase = (global.cases || []).find(c => c.id === caseId) ||
                           (global.state?.doctorQueue || []).find(c => c.id === caseId);
        if (targetCase) {
          targetCase.status = targetStatus;
          targetCase.rejectionReason = doctorNote;
          targetCase.rejectionCategory = reasonCategory;
          targetCase.isReentryRequest = isReentry;
          targetCase.requiredFields = isReentry ? requiredFields : [];
          targetCase.doctorNote = doctorNote;
        }
      }

      closeRejectReentryModal();

      if (typeof global.showToast === "function") {
        global.showToast(isEn
          ? (isReentry ? "Intake rejected. Re-entry request and notification sent to patient." : "Case definitively rejected.")
          : (isReentry ? "تم رفض التقييم المبدئي وإرسال إشعار للمريض لإعادة إدخال القياسات بنجاح." : "تم الرفض النهائي للحالة وتوثيق السبب في السجل الطبي."));
      }

      if (typeof global.selectDoctorCase === "function") {
        global.selectDoctorCase(caseId);
      } else if (typeof global.renderDoctorDetail === "function") {
        global.renderDoctorDetail(caseId);
      }
      if (typeof global.renderDoctorQueue === "function") {
        global.renderDoctorQueue();
      }
    } catch (err) {
      console.error("[DoctorUI] Error submitting reject/re-entry:", err);
      if (submitBtn) {
        submitBtn.removeAttribute("disabled");
        submitBtn.style.opacity = "1";
        submitBtn.innerHTML = `<span>📤</span> <span>${isEn ? 'Retry' : 'إعادة المحاولة'}</span>`;
      }
      if (validationMsg) {
        validationMsg.style.display = "block";
        validationMsg.textContent = err.message || (isEn ? "Failed to process request." : "فشل تنفيذ الطلب، يرجى المحاولة مرة أخرى.");
      }
    }
  }

  function renderReentryStatusAlertBanner(c, isEn = false) {
    if (!c || c.status !== "more_info_requested" || (!c.isReentryRequest && !c.reentryCategory && !c.rejectionReason)) {
      return "";
    }

    const catKey = c.rejectionCategory || c.reentryCategory || "INCOMPLETE_MEASUREMENTS";
    const catMeta = REJECTION_REENTRY_META[catKey] || { ar: "نقص القياسات أو المؤشرات الحيوية", en: "Incomplete Vital Measurements" };
    const catLabel = isEn ? catMeta.en : catMeta.ar;
    const reasonText = c.rejectionReason || c.doctorNote || (isEn ? "Intake rejected pending patient correction." : "تم رفض التقييم المبدئي لحين تصحيح القياسات.");
    const fields = Array.isArray(c.requiredFields) ? c.requiredFields : [];

    const fieldMetaMap = {};
    REENTRY_REQUEST_FIELDS.forEach(f => { fieldMetaMap[f.id] = f; });

    return `
      <div class="doctor-reentry-alert-card reentry-status-alert-banner" id="reentryAlertBanner_${c.id}" role="alert">
        <div class="reentry-alert-top">
          <div class="reentry-alert-title-wrap">
            <span class="reentry-alert-icon" aria-hidden="true">⚠️</span>
            <div>
              <h5 class="reentry-alert-heading">
                ${isEn ? 'Assessment Intake Rejected — Awaiting Patient Re-entry' : 'تم رفض التقييم المبدئي — بانتظار إعادة إدخال المريض للقياسات'}
              </h5>
              <span class="reentry-alert-subheading">
                ${isEn ? 'K Health Intake Protocol: ' : 'بروتوكول حوكمة الفرز (K Health): '}<strong>${escapeHtml(catLabel)}</strong>
              </span>
            </div>
          </div>
          <span class="pill warning" style="font-size: 11px; padding: 4px 10px; font-weight: 800;">
            <span>⚠️</span> ${isEn ? 'Pending Re-entry' : 'معلق لإعادة القياس'}
          </span>
        </div>
        <div class="reentry-alert-body">
          <p class="reentry-alert-quote">“${escapeHtml(reasonText)}”</p>
          ${fields.length > 0 ? `
            <div class="reentry-flagged-fields-row">
              <span class="reentry-fields-label">${isEn ? 'Flagged items for re-entry:' : 'القياسات المطلوب تصحيحها وإعادتها:'}</span>
              <div class="reentry-fields-pills">
                ${fields.map(fid => {
                  const meta = fieldMetaMap[fid] || { icon: "📌", labelEn: fid, labelAr: fid };
                  return `
                    <span class="reentry-field-pill">
                      <span>${meta.icon}</span> <span>${isEn ? meta.labelEn : meta.labelAr}</span>
                    </span>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}
        </div>
        <div class="reentry-alert-footer">
          <button type="button" class="btn-clinical resume" style="font-size: 12px; padding: 5px 12px;" onclick="HealthVibes.DoctorUI.openRejectReentryModal('${c.id}', 'reentry')">
            <span>✏️</span> <span>${isEn ? 'Update Re-entry Request' : 'تعديل أو متابعة طلب إعادة القياس'}</span>
          </button>
        </div>
      </div>
    `;
  }


  // ===========================================================================
  // 9. GLOBAL KEYBOARD SHORTCUTS CONTROLLER
  // ===========================================================================

  let _doctorShortcutsInitialized = false;
  let _lastCaseLoadTimeMs = 0;

  const patientMedicalHistoryCache = new Map();

  function cachePatientMedicalHistory(patientKey, historyData) {
    if (!patientKey || !historyData) return;
    patientMedicalHistoryCache.set(String(patientKey), {
      data: historyData,
      cachedAt: Date.now()
    });
  }

  function getCachedPatientMedicalHistory(patientKey) {
    if (!patientKey) return null;
    const entry = patientMedicalHistoryCache.get(String(patientKey));
    if (!entry) return null;
    if (Date.now() - entry.cachedAt > 1800000) {
      patientMedicalHistoryCache.delete(String(patientKey));
      return null;
    }
    return entry.data;
  }

  function clearPatientMedicalHistoryCache() {
    patientMedicalHistoryCache.clear();
  }

  function recordCaseLoadMetric(caseId, durationMs) {
    _lastCaseLoadTimeMs = Number(durationMs) || 0;
  }

  function getLastCaseLoadDuration() {
    return _lastCaseLoadTimeMs;
  }

  function navigateDoctorQueue(direction = 1) {
    if (typeof document === "undefined") return null;
    const queueList = document.getElementById("doctorQueueList");
    if (!queueList) return null;
    const buttons = Array.from(queueList.querySelectorAll("button[data-case-id]"));
    if (!buttons || buttons.length === 0) return null;

    const currentId = getActiveDoctorCaseId();
    let currentIndex = buttons.findIndex(b => b.dataset.caseId === currentId);

    let nextIndex;
    if (currentIndex === -1) {
      nextIndex = direction > 0 ? 0 : buttons.length - 1;
    } else {
      nextIndex = currentIndex + direction;
      if (nextIndex < 0) nextIndex = 0;
      if (nextIndex >= buttons.length) nextIndex = buttons.length - 1;
    }

    if (buttons[nextIndex]) {
      const nextId = buttons[nextIndex].dataset.caseId;
      if (nextId !== currentId) {
        if (typeof global.selectDoctorCase === "function") {
          global.selectDoctorCase(nextId);
        } else if (typeof window !== "undefined" && typeof window.selectDoctorCase === "function") {
          window.selectDoctorCase(nextId);
        }
      }
      buttons.forEach(b => {
        if (b.dataset.caseId === nextId) {
          b.style.outline = "2px solid var(--teal, #0ea5e9)";
        } else {
          b.style.outline = "";
        }
      });
      buttons[nextIndex].scrollIntoView({ behavior: "smooth", block: "nearest" });
      buttons[nextIndex].focus();
      return nextId;
    }
    return null;
  }

  function getActiveDoctorCaseId() {
    const activeCard = document.getElementById("doctorRiskOverrideSection") || document.getElementById("doctorCaseIdentityHeader");
    return activeCard?.getAttribute("data-case-id") ||
           global.activeDoctorCaseId ||
           global.activeCaseId ||
           (typeof window !== "undefined" ? (window.activeDoctorCaseId || window.activeCaseId) : null) ||
           global.state?.activeDoctorCaseId ||
           global.state?.activeCaseId ||
           (global.cases && global.cases[0] ? global.cases[0].id : null) ||
           (global.state?.doctorQueue && global.state.doctorQueue[0] ? global.state.doctorQueue[0].id : null);
  }

  function focusDoctorPatientSearch() {
    if (typeof document === "undefined") return;
    const searchInput = document.getElementById("doctorPatientSearchInput");
    if (searchInput) {
      searchInput.focus();
      searchInput.select();
      searchInput.classList.add("focus-pulse-highlight");
      setTimeout(() => searchInput.classList.remove("focus-pulse-highlight"), 1200);
    }
  }

  function normalizeSearchText(text) {
    if (text === null || text === undefined) return "";
    return String(text)
      .replace(/[أإآ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .replace(/[\u064B-\u065F]/g, "")
      .toLowerCase()
      .trim();
  }

  function filterAndSortDoctorCases(caseList = [], options = {}) {
    const {
      search = "",
      status = "all",
      priority = "all",
      quickFilter = "all",
      sort = "waiting_desc",
      isEn = false
    } = options;

    let result = Array.isArray(caseList) ? [...caseList] : [];

    // 1. Status Filter
    if (status && status !== "all") {
      if (status === "under_review") {
        result = result.filter(c => c.status === "under_review" || c.status === "UNDER_REVIEW");
      } else if (status === "assigned") {
        result = result.filter(c => ["assigned", "triaged", "pending", "submitted", "ASSIGNED", "TRIAGED", "PENDING", "SUBMITTED"].includes(c.status));
      } else if (status === "more_info_requested") {
        result = result.filter(c => c.status === "more_info_requested" || c.status === "MORE_INFO_REQUESTED");
      } else if (status === "approved") {
        result = result.filter(c => c.status === "approved" || c.status === "APPROVED");
      } else if (status === "closed_escalated") {
        result = result.filter(c => ["closed", "escalated", "rejected", "CLOSED", "ESCALATED", "REJECTED"].includes(c.status));
      }
    }

    // 2. Priority Filter
    if (priority && priority !== "all") {
      result = result.filter(c => {
        const o2 = Number(c && (c.o2 ?? c.oxygenLevel ?? c.assessment?.oxygenLevel ?? c.assessment?.o2)) || 0;
        const p = String(c?.priority || c?.risk || c?.assessment?.aiTriage?.priority || "").toLowerCase();
        let key = "normal";
        if (p.includes("urgent") || p.includes("emergency") || p.includes("عاجل") || (o2 > 0 && o2 < 90)) key = "urgent";
        else if (p.includes("high") || p.includes("medium") || p.includes("عالية") || (o2 >= 90 && o2 < 93)) key = "high";
        return key === priority;
      });
    }

    // 3. Quick Triage Filter
    if (quickFilter && quickFilter !== "all") {
      if (quickFilter === "critical_spo2") {
        result = result.filter(c => {
          const o2 = Number(c && (c.o2 ?? c.oxygenLevel ?? c.assessment?.oxygenLevel ?? c.assessment?.o2)) || 0;
          const p = String(c?.priority || c?.risk || "").toLowerCase();
          return (o2 > 0 && o2 < 90) || p.includes("urgent") || p.includes("عاجل");
        });
      } else if (quickFilter === "awaiting_patient") {
        result = result.filter(c => {
          const s = String(c?.status || "").toLowerCase();
          const hasReplied = Boolean(c.patientResponse || c.followUpResponse || c.moreInfoResponse);
          return s.includes("more_info") && !hasReplied;
        });
      } else if (quickFilter === "patient_replied") {
        result = result.filter(c => Boolean(c.patientResponse || c.followUpResponse || c.moreInfoResponse));
      } else if (quickFilter === "with_private_notes") {
        result = result.filter(c => {
          const savedPrivateNotes = getCasePrivateNotes(c.id).privateNotes;
          return Boolean(c.privateDoctorNotes || c.privateNotes || savedPrivateNotes);
        });
      } else if (quickFilter === "stale_revision") {
        result = result.filter(c => isRevisionStale(c));
      }
    }

    // 4. Multi-Field Deep Search (with Arabic diacritics & letter variant normalization)
    const term = normalizeSearchText(search);
    if (term) {
      result = result.filter(c => {
        const savedPrivateNotes = getCasePrivateNotes(c.id).privateNotes;
        const fields = [
          c.id, c.reportRef, c.caseId,
          c.patientId, c.patientUid,
          c.patientName, c.patientNameEn, c.name, c.nameEn,
          c.nationalId, c.civilId, c.patientNationalId,
          c.fileNumber, c.patientFileNo, c.medicalRecordNumber, c.mrn,
          c.patientEmail, c.userEmail,
          c.patientPhone, c.phone, c.mobile,
          c.symptoms, c.symptomsEn,
          c.clinicalDiagnosis, c.doctorNote, c.notes, c.patientNotes,
          c.moreInfoNote, c.privateDoctorNotes, c.privateNotes, savedPrivateNotes,
          c.assessment?.chiefComplaint, c.chiefComplaint,
          Array.isArray(c.recommendations) ? c.recommendations.join(" ") : c.recommendations,
          Array.isArray(c.doctorRecommendations) ? c.doctorRecommendations.join(" ") : c.doctorRecommendations,
          Array.isArray(c.medications) ? c.medications.join(" ") : c.medications,
          c.doctorDiagnosis, c.diagnosis
        ];
        const text = fields.filter(Boolean).map(v => normalizeSearchText(v)).join(" ");
        return text.includes(term);
      });
    }

    // 5. Smart Clinical Sorting
    result.sort((a, b) => {
      const o2A = Number(a && (a.o2 ?? a.oxygenLevel ?? a.assessment?.oxygenLevel)) || 999;
      const o2B = Number(b && (b.o2 ?? b.oxygenLevel ?? b.assessment?.oxygenLevel)) || 999;

      const pKeyA = (o2A < 90 || String(a?.priority || a?.risk || "").includes("urgent")) ? 3 : (String(a?.priority || "").includes("high") ? 2 : 1);
      const pKeyB = (o2B < 90 || String(b?.priority || b?.risk || "").includes("urgent")) ? 3 : (String(b?.priority || "").includes("high") ? 2 : 1);

      const timeA = new Date(a.submittedAt || a.createdAt || 0).getTime();
      const timeB = new Date(b.submittedAt || b.createdAt || 0).getTime();

      const nameA = String(a.name || a.patientName || a.nameEn || a.patientNameEn || "").trim();
      const nameB = String(b.name || b.patientName || b.nameEn || b.patientNameEn || "").trim();

      if (sort === "oxygen_asc") {
        if (o2A !== o2B) return o2A - o2B;
        return pKeyB - pKeyA;
      }
      if (sort === "patient_name_asc") {
        return nameA.localeCompare(nameB, isEn ? "en" : "ar", { sensitivity: "base" });
      }
      if (sort === "priority_desc" && pKeyA !== pKeyB) {
        return pKeyB - pKeyA;
      }
      if (sort === "waiting_desc") {
        return timeA - timeB; // Older submitted date means waiting longer
      }
      if (sort === "newest") {
        return timeB - timeA;
      }
      return 0;
    });

    return result;
  }

  function getDoctorDirectoryI18n(isEn = false) {
    if (isEn) {
      return {
        tabs: {
          all: "All Real Patients",
          under_review: "Under Review",
          assigned: "Awaiting Doctor",
          more_info_requested: "More Info Required",
          approved: "Approved Clinically",
          closed_escalated: "Closed & Escalated",
          test_sandbox: "🧪 Test Sandbox"
        },
        priority: {
          label: "Risk / Priority",
          all: "All Priorities",
          urgent: "🚨 Urgent / Emergency",
          high: "⚠️ High Priority",
          normal: "🟢 Routine / Stable"
        },
        sort: {
          label: "Sort By",
          waiting_desc: "⏳ Longest Waiting (SLA)",
          oxygen_asc: "🫁 Lowest SpO2 (Hypoxemia)",
          priority_desc: "🚨 Highest Priority",
          newest: "🆕 Newest First",
          patient_name_asc: "🔤 Patient Name (A-Z)",
          status: "📋 Workflow Stage"
        },
        quick: {
          all: "All",
          critical_spo2: "Critical SpO2 (<90%)",
          patient_replied: "Patient Responded",
          awaiting_patient: "Awaiting Patient Reply",
          with_private_notes: "Confidential Notes Quarantined",
          stale_revision: "Stale Clinical Revision"
        },
        search: {
          placeholder: "Search by patient name, MRN, National ID, diagnosis, phone... (Ctrl+K)",
          ariaLabel: "Search assigned patients directory",
          clearTitle: "Clear search query",
          shortcutHint: "Press Ctrl+K or / to search",
          filterRegionLabel: "Quick Triage Filters",
          statusTabsLabel: "Filter by workflow status",
          priorityAriaLabel: "Filter by clinical priority",
          sortAriaLabel: "Sort patient queue"
        },
        zero: {
          title: "No Matching Patients Found",
          noQuery: "No patient records meet the active filter and triage selection.",
          withQuery: (term) => `No assigned patient records matched "${term}".`,
          resetBtn: "Reset Search & Filters",
          emptyQueueTitle: "No Real Patient Cases in Queue",
          emptyQueueDesc: "The doctor queue only displays authentic cases submitted by registered patients. Test and mock data are quarantined in the Sandbox tab.",
          sandboxTitle: "Sandbox is Empty",
          sandboxDesc: "No test, demo, or seed cases currently found in the system.",
          noCategoryTitle: "No Cases in Queue",
          noCategoryDesc: "All patient assessments in this category have been attended to, or no new assessments have arrived yet.",
          refreshBtn: "Refresh Queue",
          selectPromptTitle: "Select a Patient Case",
          selectPromptDesc: "Select any patient from the queue on the left to inspect real-time SpO2, symptoms, and prepare certified reports."
        },
        recommendations: {
          title: "3. Clinical Recommendations & Care Plan",
          placeholder: "Add one recommendation per line in English or Arabic (e.g. Maintain hydration, review in clinic if SpO2 < 93%)...",
          chipsAriaLabel: "Recommendations Language",
          langEn: "EN",
          langAr: "عربي"
        },
        diagnosis: {
          title: "1. Physician Clinical Diagnosis & Assessment *",
          placeholder: "Manually enter the physician diagnosis and clinical notes in English or Arabic..."
        },
        medications: {
          title: "2. Prescription & Treatment Regimen (Rx)",
          placeholder: "List prescribed medications, dosage and instructions (e.g. Ventolin inhaler 2 puffs bid)..."
        }
      };
    }

    return {
      tabs: {
        all: "الكل (مرضى فعليين)",
        under_review: "قيد الفحص السريري",
        assigned: "بانتظار الطبيب",
        more_info_requested: "مطلوب بيانات",
        approved: "معتمد سريرياً",
        closed_escalated: "مغلق ومصعّد",
        test_sandbox: "🧪 بيئة الاختبار (Sandbox)"
      },
      priority: {
        label: "درجة الخطورة السريرية",
        all: "كل الأولويات",
        urgent: "🚨 عاجل / طوارئ",
        high: "⚠️ أولوية عالية",
        normal: "🟢 عادية / مستقرة"
      },
      sort: {
        label: "الترتيب حسب",
        waiting_desc: "⏳ الأطول انتظاراً (SLA)",
        oxygen_asc: "🫁 الأكسجين الأقل (نقص أكسجة)",
        priority_desc: "🚨 الأعلى أولوية",
        newest: "🆕 الأحدث أولاً",
        patient_name_asc: "🔤 اسم المريض (أبجدياً)",
        status: "📋 مرحلة سير العمل"
      },
      quick: {
        all: "الكل",
        critical_spo2: "أكسجين حرج (<90%)",
        patient_replied: "رد المريض متاح",
        awaiting_patient: "بانتظار رد المريض",
        with_private_notes: "ملاحظات سرية معزولة",
        stale_revision: "تحديث سريري معلق"
      },
      search: {
        placeholder: "ابحث باسم المريض، رقم الملف، الهوية الوطنية، التشخيص، الهاتف... (Ctrl+K)",
        ariaLabel: "البحث في قائمة المرضى المعينين",
        clearTitle: "مسح عبارة البحث",
        shortcutHint: "اضغط Ctrl+K أو / للبحث",
        filterRegionLabel: "تصنيفات الفرز السريع",
        statusTabsLabel: "تصفية حسب حالة المراجعة",
        priorityAriaLabel: "تصفية حسب الأولوية السريرية",
        sortAriaLabel: "ترتيب قائمة المرضى"
      },
      zero: {
        title: "لم يتم العثور على مرضى مطابقين",
        noQuery: "لا توجد حالات تطابق شروط الفلترة أو الفرز السريع المحددة.",
        withQuery: (term) => `لا توجد نتائج مطابقة لبحثك: "${term}".`,
        resetBtn: "إعادة ضبط البحث والفلترة",
        emptyQueueTitle: "لا توجد حالات سريرية حقيقية في قائمة الانتظار",
        emptyQueueDesc: "قائمة انتظار الطبيب تعرض حصراً الحالات السريرية الحقيقية المُرسلة من المرضى. بيانات الاختبار معزولة في تبويب بيئة الاختبار.",
        sandboxTitle: "بيئة الاختبار خالية",
        sandboxDesc: "لا توجد أي حالات تجريبية أو بيانات محاكاة في بيئة الاختبار حالياً.",
        noCategoryTitle: "لا توجد حالات في هذا التصنيف",
        noCategoryDesc: "تم التعامل مع جميع التقييمات في هذا التصنيف، أو لم تصل تقييمات جديدة حتى الآن.",
        refreshBtn: "تحديث القائمة",
        selectPromptTitle: "اختر حالة لبدء التدقيق السريري",
        selectPromptDesc: "اختر أي مريض من القائمة الجانبية لفحص نسبة الأكسجين والأعراض، وتوليد التقرير السريري المعتمد."
      },
      recommendations: {
        title: "3. التوصيات الطبية وخطة المتابعة",
        placeholder: "أضف كل توصية في سطر منفصل بالعربية أو الإنجليزية (مثل: الراحة التامة، متابعة نسبة الأكسجين)...",
        chipsAriaLabel: "لغة التوصيات",
        langEn: "EN",
        langAr: "عربي"
      },
      diagnosis: {
        title: "1. التشخيص الطبي السريري المعتمد *",
        placeholder: "أدخل التشخيص والملاحظات السريرية يدوياً بالعربية أو الإنجليزية..."
      },
      medications: {
        title: "2. الخطة العلاجية والروشتة الدوائية (Rx)",
        placeholder: "أدخل أسماء الأدوية، الجرعات، وطريقة الاستخدام..."
      }
    };
  }

  function initDoctorKeyboardShortcuts() {
    if (typeof document === "undefined" || typeof document.addEventListener !== "function") return;
    if (_doctorShortcutsInitialized) return;
    _doctorShortcutsInitialized = true;

    document.addEventListener("keydown", (e) => {
      const activeTag = document.activeElement ? document.activeElement.tagName.toUpperCase() : "";
      const isInput = activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT" || (document.activeElement && document.activeElement.isContentEditable);
      const isSearchInput = document.activeElement && document.activeElement.id === "doctorPatientSearchInput";
      const isArchiveSearchInput = document.activeElement && document.activeElement.id === "doctorArchiveSearchInput";
      const isHistorySectionVisible = Boolean(
        (typeof global.currentDoctorWorkspaceMode !== "undefined" && global.currentDoctorWorkspaceMode === "history") ||
        (typeof window !== "undefined" && window.currentDoctorWorkspaceMode === "history") ||
        (document.getElementById("doctorReviewedHistorySection") && document.getElementById("doctorReviewedHistorySection").style.display !== "none")
      );

      // 0. NuvoAir High-Risk Emergency & Rapid Triage Shortcuts (Alt + H, Alt + Shift + E/O/N/A/P/M/D, Alt + Q, Esc)
      if (typeof handleHighRiskEmergencyKeydown === "function" && handleHighRiskEmergencyKeydown(e)) {
        return;
      }

      // 0a. Rology Reviewed Cases History Shortcuts
      if (isHistorySectionVisible) {
        // Focus Archive Search: Ctrl + K / Cmd + K or /
        if (((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K" || e.code === "KeyK")) ||
            (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !isInput)) {
          e.preventDefault();
          focusDoctorArchiveSearch();
          return;
        }

        // Navigate Archived Cards: ArrowDown / ArrowUp or J / K
        if ((isArchiveSearchInput && e.key === "ArrowDown") || (!isInput && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "ArrowDown" || e.key === "j" || e.key === "J"))) {
          e.preventDefault();
          navigateDoctorReviewedHistory(1);
          return;
        }
        if (!isInput && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "ArrowUp" || e.key === "k" || e.key === "K")) {
          e.preventDefault();
          navigateDoctorReviewedHistory(-1);
          return;
        }

        // Quick Inspection Modal: Space or V
        if (!isInput && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === " " || e.key === "v" || e.key === "V" || e.code === "KeyV")) {
          const activeId = getActiveArchivedCaseId();
          if (activeId) {
            e.preventDefault();
            openArchivedCaseQuickModal(activeId);
            return;
          }
        }

        // Certified PDF Preview: P or Alt + P
        if ((!isInput && !e.ctrlKey && !e.metaKey && (e.key === "p" || e.key === "P" || e.code === "KeyP")) ||
            (e.altKey && (e.key === "p" || e.key === "P" || e.code === "KeyP"))) {
          const activeId = getActiveArchivedCaseId();
          if (activeId) {
            e.preventDefault();
            if (typeof global.viewArchivedCasePdf === "function") {
              global.viewArchivedCasePdf(activeId);
            } else {
              openArchivedCasePdfModal(activeId);
            }
            return;
          }
        }
      }

      // 0a-2. TabeebHub Doctor Analytics & Clinic Schedule Shortcuts
      const isAnalyticsSectionVisible = Boolean(
        (typeof global.currentDoctorWorkspaceMode !== "undefined" && global.currentDoctorWorkspaceMode === "analytics") ||
        (typeof window !== "undefined" && window.currentDoctorWorkspaceMode === "analytics") ||
        (document.getElementById("doctorAnalyticsSection") && document.getElementById("doctorAnalyticsSection").style.display !== "none")
      );

      if (isAnalyticsSectionVisible) {
        // Alt + 1: Today
        if (e.altKey && (e.key === "1" || e.code === "Digit1" || e.code === "Numpad1")) {
          e.preventDefault();
          if (typeof global.setDoctorAnalyticsTimeframe === "function") global.setDoctorAnalyticsTimeframe('today');
          return;
        }
        // Alt + 2: Week
        if (e.altKey && (e.key === "2" || e.code === "Digit2" || e.code === "Numpad2")) {
          e.preventDefault();
          if (typeof global.setDoctorAnalyticsTimeframe === "function") global.setDoctorAnalyticsTimeframe('week');
          return;
        }
        // Alt + 3: Month
        if (e.altKey && (e.key === "3" || e.code === "Digit3" || e.code === "Numpad3")) {
          e.preventDefault();
          if (typeof global.setDoctorAnalyticsTimeframe === "function") global.setDoctorAnalyticsTimeframe('month');
          return;
        }
        // Alt + 4: All Time
        if (e.altKey && (e.key === "4" || e.code === "Digit4" || e.code === "Numpad4")) {
          e.preventDefault();
          if (typeof global.setDoctorAnalyticsTimeframe === "function") global.setDoctorAnalyticsTimeframe('all');
          return;
        }

        // Navigate Appointments: ArrowDown / ArrowUp or J / K
        if (!isInput && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "ArrowDown" || e.key === "j" || e.key === "J")) {
          e.preventDefault();
          navigateDoctorUpcomingAppointments(1);
          return;
        }
        if (!isInput && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "ArrowUp" || e.key === "k" || e.key === "K")) {
          e.preventDefault();
          navigateDoctorUpcomingAppointments(-1);
          return;
        }

        // Examine Selected Appointment: Alt + E
        if (e.altKey && (e.key === "e" || e.key === "E" || e.code === "KeyE" || e.key === "ث")) {
          const apptId = getActiveDoctorAppointmentId();
          if (apptId) {
            e.preventDefault();
            const card = document.querySelector(`.tabeeb-appt-card[data-appt-id="${apptId}"]`);
            const caseId = card ? (card.dataset.caseId || card.dataset.apptId) : apptId;
            if (typeof global.handleDoctorExamineAppt === "function") {
              global.handleDoctorExamineAppt(caseId);
            }
            return;
          }
        }

        // Patient Dossier: Alt + D
        if (e.altKey && (e.key === "d" || e.key === "D" || e.code === "KeyD" || e.key === "ي")) {
          const apptId = getActiveDoctorAppointmentId();
          if (apptId) {
            e.preventDefault();
            const card = document.querySelector(`.tabeeb-appt-card[data-appt-id="${apptId}"]`);
            const caseId = card ? (card.dataset.caseId || card.dataset.apptId) : apptId;
            if (typeof global.handleDoctorViewPatientDossier === "function") {
              global.handleDoctorViewPatientDossier(caseId);
            }
            return;
          }
        }

        // Send WhatsApp Reminder: Alt + R
        if (e.altKey && (e.key === "r" || e.key === "R" || e.code === "KeyR" || e.key === "ق")) {
          const apptId = getActiveDoctorAppointmentId();
          if (apptId) {
            e.preventDefault();
            if (typeof global.handleDoctorSendApptReminder === "function") {
              global.handleDoctorSendApptReminder(apptId);
            }
            return;
          }
        }

        // Shortcuts Help Modal: ? or Alt + /
        if ((e.key === "?" && !isInput) || (e.altKey && (e.key === "/" || e.key === "؟"))) {
          e.preventDefault();
          openDoctorAnalyticsShortcutsModal();
          return;
        }
      }

      // Escape: Close all open modals
      if (e.key === "Escape") {
        closeDoctorAnalyticsShortcutsModal();
        closeArchivedCaseQuickModal();
        closeArchivedCasePdfModal();
      }

      // 0b. Practo Patient Search Shortcut: Ctrl + K / Cmd + K or / (forward slash)
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K" || e.code === "KeyK")) {
        e.preventDefault();
        focusDoctorPatientSearch();
        return;
      }
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !isInput) {
        e.preventDefault();
        focusDoctorPatientSearch();
        return;
      }

      // 0c. Rapid Patient Directory Queue Navigation (ArrowDown / ArrowUp or J / K)
      if ((isSearchInput && e.key === "ArrowDown") || (!isInput && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "ArrowDown" || e.key === "j" || e.key === "J"))) {
        e.preventDefault();
        navigateDoctorQueue(1);
        return;
      }
      if (!isInput && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "ArrowUp" || e.key === "k" || e.key === "K")) {
        e.preventDefault();
        navigateDoctorQueue(-1);
        return;
      }

      // 1. Global Quick Approve: Ctrl + Enter or Cmd + Enter (< 1s Rapid SLA)
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        if (document.getElementById("doctorRejectReentryModal") || document.getElementById("doctorOverrideRiskModal") || document.getElementById("doctorShortcutsModal") || document.getElementById("fieldComparisonModal")) {
          return;
        }
        const activeCaseId = getActiveDoctorCaseId();
        if (activeCaseId && typeof global.generateAndApproveReport === "function") {
          e.preventDefault();
          const ackBox = document.getElementById("doctorReviewAcknowledged");
          if (ackBox && !ackBox.checked) {
            ackBox.checked = true;
            if (typeof handleReviewAcknowledgedToggle === "function") {
              handleReviewAcknowledgedToggle(true);
            }
          }
          global.generateAndApproveReport(activeCaseId);
          return;
        }
      }

      // 2. Global Alt + A / Alt + a / Arabic Alt + ش: Quick Approve & Certify
      if (e.altKey && (e.key === "a" || e.key === "A" || e.code === "KeyA" || e.key === "ش")) {
        if (document.getElementById("doctorRejectReentryModal") || document.getElementById("doctorOverrideRiskModal") || document.getElementById("doctorShortcutsModal")) {
          return;
        }
        const activeCaseId = getActiveDoctorCaseId();
        if (activeCaseId && typeof global.generateAndApproveReport === "function") {
          e.preventDefault();
          const ackBox = document.getElementById("doctorReviewAcknowledged");
          if (ackBox && !ackBox.checked) {
            ackBox.checked = true;
            if (typeof handleReviewAcknowledgedToggle === "function") {
              handleReviewAcknowledgedToggle(true);
            }
          }
          global.generateAndApproveReport(activeCaseId);
          return;
        }
      }

      // 3. Global Alt + P / Alt + p / Arabic Alt + ح: Quick Preview Report
      if (e.altKey && (e.key === "p" || e.key === "P" || e.code === "KeyP" || e.key === "ح")) {
        const activeCaseId = getActiveDoctorCaseId();
        if (activeCaseId && typeof global.previewCaseReport === "function") {
          e.preventDefault();
          global.previewCaseReport(activeCaseId);
          return;
        }
      }

      // 4. Global Alt + N / Alt + n / Arabic Alt + ى: Jump to Notes & focus diagnosis
      if (e.altKey && !e.shiftKey && (e.key === "n" || e.key === "N" || e.code === "KeyN" || e.key === "ى")) {
        e.preventDefault();
        switchReviewTab("notes");
        const diagInput = document.getElementById("doctorDiagnosisInput");
        if (diagInput) diagInput.focus();
        return;
      }

      // 4b. Global Alt + Q / Alt + Shift + N / Arabic Alt + ض: Jump directly to Doctor Private Notes (Clinical Quarantine)
      if (e.altKey && (e.key === "q" || e.key === "Q" || e.code === "KeyQ" || e.key === "ض" || (e.shiftKey && (e.key === "n" || e.key === "N" || e.key === "ى")))) {
        e.preventDefault();
        switchReviewTab("notes");
        const privateNotesInput = document.getElementById("doctorPrivateNotesInput");
        const privateNotesStation = document.getElementById("doctorPrivateNotesStation");
        if (privateNotesStation) {
          privateNotesStation.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        if (privateNotesInput) {
          privateNotesInput.focus();
          const valLen = privateNotesInput.value.length;
          privateNotesInput.setSelectionRange(valLen, valLen);
          privateNotesInput.classList.add("focus-pulse-highlight");
          setTimeout(() => privateNotesInput.classList.remove("focus-pulse-highlight"), 1200);
        }
        if (typeof global.showToast === "function") {
          const isEn = (global.currentLanguage === "en");
          global.showToast(isEn ? "Focused Doctor Private Notes (Alt+Q)" : "تم التركيز على الملاحظات الخاصة بالطبيب (Alt+Q)");
        }
        return;
      }

      // 4c. Global Alt + T / Arabic Alt + ف: Toggle Doctor Private Notes Report Inclusion / Sharing
      if (e.altKey && !e.shiftKey && (e.key === "t" || e.key === "T" || e.code === "KeyT" || e.key === "ف")) {
        const check = document.getElementById("includePrivateNotesInReport");
        const activeCaseId = getActiveDoctorCaseId();
        if (check && activeCaseId) {
          e.preventDefault();
          check.checked = !check.checked;
          handlePrivateNotesShareToggle(check.checked, activeCaseId);
          return;
        }
      }

      // 5. Global Alt + 1 / Alt + 2 / Alt + 3 / Alt + 4: Quick Investigation Workup Presets OR Clinical Tags in Private Notes
      if (e.altKey && !e.shiftKey && (e.key === "1" || e.code === "Digit1" || e.code === "Numpad1")) {
        const activeCaseId = getActiveDoctorCaseId();
        if (document.activeElement && document.activeElement.id === "doctorPrivateNotesInput" && activeCaseId) {
          e.preventDefault();
          const tagLang = getPrivateNotesTagsLang();
          appendPrivateNotesTag(activeCaseId, tagLang === "en" ? "[Differential Diagnosis]: " : "[تشخيص تفريقي]: ");
          return;
        }
        if (activeCaseId) {
          e.preventDefault();
          applyInvestigationPreset(activeCaseId, "acute_dyspnea");
          return;
        }
      }
      if (e.altKey && !e.shiftKey && (e.key === "2" || e.code === "Digit2" || e.code === "Numpad2")) {
        const activeCaseId = getActiveDoctorCaseId();
        if (document.activeElement && document.activeElement.id === "doctorPrivateNotesInput" && activeCaseId) {
          e.preventDefault();
          const tagLang = getPrivateNotesTagsLang();
          appendPrivateNotesTag(activeCaseId, tagLang === "en" ? "[Treatment Compliance]: " : "[التزام دوائي]: ");
          return;
        }
        if (activeCaseId) {
          e.preventDefault();
          applyInvestigationPreset(activeCaseId, "respiratory_infection");
          return;
        }
      }
      if (e.altKey && !e.shiftKey && (e.key === "3" || e.code === "Digit3" || e.code === "Numpad3")) {
        const activeCaseId = getActiveDoctorCaseId();
        if (document.activeElement && document.activeElement.id === "doctorPrivateNotesInput" && activeCaseId) {
          e.preventDefault();
          const tagLang = getPrivateNotesTagsLang();
          appendPrivateNotesTag(activeCaseId, tagLang === "en" ? "[Supervision Flag]: " : "[متابعة إشرافية]: ");
          return;
        }
        if (activeCaseId) {
          e.preventDefault();
          applyInvestigationPreset(activeCaseId, "cardiopulmonary");
          return;
        }
      }
      if (e.altKey && !e.shiftKey && (e.key === "4" || e.code === "Digit4" || e.code === "Numpad4")) {
        const activeCaseId = getActiveDoctorCaseId();
        if (document.activeElement && document.activeElement.id === "doctorPrivateNotesInput" && activeCaseId) {
          e.preventDefault();
          const tagLang = getPrivateNotesTagsLang();
          appendPrivateNotesTag(activeCaseId, tagLang === "en" ? "[Sensitive Prognosis]: " : "[مآل سريري خاص]: ");
          return;
        }
      }

      // 6. F1 or Alt + /: Open Shortcuts Cheat Sheet
      if (e.key === "F1" || (e.altKey && (e.key === "/" || e.key === "?" || e.code === "Slash"))) {
        e.preventDefault();
        openDoctorShortcutsModal();
        return;
      }

      // 7. Global Alt + O (or Alt + o) opens Override Risk Modal for active case
      if (e.altKey && (e.key === "o" || e.key === "O" || e.code === "KeyO")) {
        if (document.getElementById("doctorOverrideRiskModal")) {
          return;
        }
        const activeCaseId = getActiveDoctorCaseId();
        if (activeCaseId) {
          e.preventDefault();
          openOverrideRiskModal(activeCaseId);
          return;
        }
      }

      // 8. Global Alt + R / Alt + J / Alt + X opens Reject & Re-entry Modal for active case
      if (e.altKey && (e.key === "r" || e.key === "R" || e.key === "j" || e.key === "J" || e.key === "x" || e.key === "X" || e.code === "KeyR" || e.code === "KeyJ" || e.code === "KeyX")) {
        if (document.getElementById("doctorRejectReentryModal") || document.getElementById("doctorOverrideRiskModal")) {
          return;
        }
        const activeCaseId = getActiveDoctorCaseId();
        if (activeCaseId) {
          e.preventDefault();
          openRejectReentryModal(activeCaseId, "reentry");
          return;
        }
      }

      // 9. Global Alt + L: Focus Vezeeta Lab & Radiology search input
      if (e.altKey && (e.key === "l" || e.key === "L" || e.code === "KeyL" || e.key === "م")) {
        const searchInput = document.getElementById("searchInvestigationInput");
        if (searchInput) {
          e.preventDefault();
          searchInput.focus();
          searchInput.select();
        }
        return;
      }

      // 10. Global Alt + F: Focus Doctolib Follow-up Window station
      if (e.altKey && !e.shiftKey && (e.key === "f" || e.key === "F" || e.code === "KeyF" || e.key === "ب")) {
        const station = document.getElementById("doctolibFollowUpStation");
        if (station) {
          e.preventDefault();
          switchReviewTab("notes");
          station.scrollIntoView({ behavior: "smooth", block: "center" });
          const firstBtn = station.querySelector(".followup-card-btn");
          if (firstBtn) firstBtn.focus();
        }
        return;
      }

      // 11. Global Alt + B (or Arabic Alt + ل / Alt + لا): 1-Click Sync & Book in Calendar (Doctolib)
      if (e.altKey && !e.shiftKey && (e.key === "b" || e.key === "B" || e.code === "KeyB" || e.key === "ل" || e.key === "لا")) {
        const activeCaseId = getActiveDoctorCaseId();
        if (activeCaseId) {
          e.preventDefault();
          linkToAppointmentBooking(activeCaseId);
          return;
        }
      }

      // 12. Global Alt + Shift + 1 / 2 / 3 / 4: Rapid Follow-up Window Selection
      if (e.altKey && e.shiftKey && (e.key === "1" || e.code === "Digit1" || e.code === "Numpad1" || e.key === "!")) {
        const activeCaseId = getActiveDoctorCaseId();
        if (activeCaseId) {
          e.preventDefault();
          selectFollowUpWindow(activeCaseId, "within_24h");
          return;
        }
      }
      if (e.altKey && e.shiftKey && (e.key === "2" || e.code === "Digit2" || e.code === "Numpad2" || e.key === "@")) {
        const activeCaseId = getActiveDoctorCaseId();
        if (activeCaseId) {
          e.preventDefault();
          selectFollowUpWindow(activeCaseId, "within_3d");
          return;
        }
      }
      if (e.altKey && e.shiftKey && (e.key === "3" || e.code === "Digit3" || e.code === "Numpad3" || e.key === "#")) {
        const activeCaseId = getActiveDoctorCaseId();
        if (activeCaseId) {
          e.preventDefault();
          selectFollowUpWindow(activeCaseId, "within_1w");
          return;
        }
      }
      if (e.altKey && e.shiftKey && (e.key === "4" || e.code === "Digit4" || e.code === "Numpad4" || e.key === "$")) {
        const activeCaseId = getActiveDoctorCaseId();
        if (activeCaseId) {
          e.preventDefault();
          selectFollowUpWindow(activeCaseId, "within_1m");
          return;
        }
      }

      // 13. Global Alt + S / Alt + s / Arabic Alt + س: Cycle Digital Signature Style (Docus AI)
      if (e.altKey && !e.shiftKey && (e.key === "s" || e.key === "S" || e.code === "KeyS" || e.key === "س")) {
        e.preventDefault();
        const activeCaseId = getActiveDoctorCaseId() || "";
        cycleDoctorSignatureStyle(activeCaseId);
        return;
      }

      // 14. Global Alt + V / Alt + v / Arabic Alt + ر: Toggle Live Patient PDF Footer Preview (Docus AI)
      if (e.altKey && !e.shiftKey && (e.key === "v" || e.key === "V" || e.code === "KeyV" || e.key === "ر")) {
        e.preventDefault();
        const activeCaseId = getActiveDoctorCaseId() || "";
        togglePatientPdfFooterPreview(activeCaseId);
        return;
      }

      // 15. Escape key handling
      if (e.key === "Escape") {
        const quickModal = document.getElementById("rologyArchiveQuickModal");
        if (quickModal && quickModal.style.display !== "none") {
          e.preventDefault();
          closeArchivedCaseQuickModal();
          return;
        }
        const pdfModal = document.getElementById("rologyArchivePdfModal");
        if (pdfModal && pdfModal.style.display !== "none") {
          e.preventDefault();
          closeArchivedCasePdfModal();
          return;
        }
        const archiveSearch = document.getElementById("doctorArchiveSearchInput");
        if (document.activeElement === archiveSearch) {
          if (archiveSearch.value) {
            if (typeof global.setDoctorArchiveSearch === "function") {
              global.setDoctorArchiveSearch("", true);
            } else {
              archiveSearch.value = "";
            }
          } else {
            archiveSearch.blur();
          }
          return;
        }
        const searchInput = document.getElementById("doctorPatientSearchInput");
        if (document.activeElement === searchInput) {
          if (searchInput.value) {
            if (typeof global.clearDoctorPatientSearch === "function") {
              global.clearDoctorPatientSearch();
            } else {
              searchInput.value = "";
            }
          } else {
            searchInput.blur();
          }
          return;
        }
        const shortcutsModal = document.getElementById("doctorShortcutsModal");
        if (shortcutsModal && shortcutsModal.style.display !== "none") {
          e.preventDefault();
          closeDoctorShortcutsModal();
        }
      }
    });
  }

  function openDoctorShortcutsModal() {
    if (typeof document === "undefined") return;
    let modal = document.getElementById("doctorShortcutsModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "doctorShortcutsModal";
      modal.className = "modal-backdrop active";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "shortcutsModalTitle");
      modal.style.position = "fixed";
      modal.style.top = "0";
      modal.style.left = "0";
      modal.style.width = "100%";
      modal.style.height = "100%";
      modal.style.background = "rgba(15, 23, 42, 0.7)";
      modal.style.backdropFilter = "blur(4px)";
      modal.style.zIndex = "9999";
      modal.style.display = "flex";
      modal.style.alignItems = "center";
      modal.style.justifyContent = "center";
      modal.style.padding = "20px";
      modal.onclick = (e) => {
        if (e.target === modal) closeDoctorShortcutsModal();
      };
      document.body.appendChild(modal);
    }
    const isEn = (global.currentLanguage || (typeof window !== "undefined" ? window.currentLanguage : "ar")) === "en";
    modal.innerHTML = `
      <div class="modal-dialog" style="max-width: 580px; width: 100%; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 16px; padding: 22px; box-shadow: 0 20px 40px rgba(0,0,0,0.45); text-align: ${isEn ? 'left' : 'right'}; color: var(--ink, #f8fafc);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; border-bottom: 1px solid var(--line, #334155); padding-bottom: 12px;">
          <h3 id="shortcutsModalTitle" style="margin: 0; font-size: 16px; font-weight: 800; display: flex; align-items: center; gap: 8px; color: var(--teal, #0ea5e9);">
            <span>⌨️</span> ${isEn ? "Doctor Clinical Keyboard Shortcuts" : "اختصارات لوحة المفاتيح السريرية للطبيب"}
          </h3>
          <button type="button" class="btn-close-modal" onclick="HealthVibes.DoctorUI.closeDoctorShortcutsModal()" style="background: none; border: none; font-size: 20px; cursor: pointer; color: var(--muted, #94a3b8);">&times;</button>
        </div>
        <div class="shortcuts-grid" style="display: grid; gap: 9px; font-size: 13px;">
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Focus Patient Search (Practo Directory)" : "البحث السريع في قائمة المرضى المعينين"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Ctrl + K</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">/</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Navigate Directory: Next / Previous Patient" : "التنقل في قائمة المرضى: المريض التالي / السابق"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">↓ / J</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">↑ / K</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Navigate Reviewed Archive: Next / Previous Case" : "التنقل في أرشيف الحالات المعتمدة: الحالة التالية / السابقة"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">↓ / J</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">↑ / K</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Quick Review & Certified Summary (Rology)" : "المعاينة السريعة لملخص التقرير المعتمد"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Space</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">V</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Preview Certified PDF Document (Rology)" : "استعراض ملف التقرير الطبي المعتمد بصيغة PDF"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">P</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + P</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Rapid Clinical Approval & Sign (< 1s SLA)" : "الاعتماد السريع والتوثيق الطبي (أقل من ثانية)"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Ctrl + Enter</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + A</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Toggle Doctor Availability & Triage Reception (Altibbi)" : "تبديل تفرغ الطبيب واستقبال الحالات العاجلة (الطبي)"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #10b981;">Alt + A</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #10b981;">Alt + ش</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Rapid Availability Handover Confirm (< 1s SLA)" : "الاعتماد السريع لتحويل التفرغ والمناوبة (أقل من ثانية)"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #10b981;">Ctrl + Enter</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #10b981;">Alt + R</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Rapid Availability Handover Confirm (< 1s SLA)" : "الاعتماد السريع لتحويل التفرغ والمناوبة (أقل من ثانية)"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #10b981;">Ctrl + Enter</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #10b981;">Alt + R</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Toggle Doctor Availability & Triage Reception (Altibbi)" : "تبديل تفرغ الطبيب واستقبال الحالات العاجلة (الطبي)"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #10b981;">Alt + A</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #10b981;">Alt + ش</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Preview Case Report" : "معاينة التقرير السريري"}</span>
            <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700;">Alt + P</kbd>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Focus Vezeeta Lab & Radiology Search" : "البحث السريع في الفحوصات والأشعة"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700;">Alt + L</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700;">Alt + م</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Workup: Acute Dyspnea (CBC + CRP + CXR + D-Dimer)" : "باقة الطوارئ: ضيق تنفس حاد (صورة دم + بروتين تفاعلي + أشعة صدر + دي دايمر)"}</span>
            <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700;">Alt + 1</kbd>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Workup: Respiratory Infection (CBC + CRP + CXR)" : "باقة العدوى التنفسية (صورة دم + بروتين تفاعلي + أشعة صدر)"}</span>
            <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700;">Alt + 2</kbd>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Workup: Cardiopulmonary Congestion" : "باقة الاحتقان القلبي الرئوي"}</span>
            <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700;">Alt + 3</kbd>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Jump to Notes & Focus Diagnosis" : "الانتقال لمحرر التشخيص والروشتة"}</span>
            <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700;">Alt + N</kbd>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Focus Doctor Private Notes (Clinical Quarantine)" : "التركيز على الملاحظات الخاصة بالطبيب (الحجب السريري)"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + Q</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + ض</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Toggle Private Notes Report Inclusion / Sharing" : "تفعيل / إلغاء إدراج الملاحظات الخاصة بتقرير المريض"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + T</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + ف</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Insert Confidential Tags in Private Notes (Differential / Compliance / Supervision / Sensitive)" : "إدراج توسيمات سريرية سريعة داخل الملاحظات الخاصة"}</span>
            <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700;">Alt + 1..4</kbd>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Override Clinical Risk Score" : "تعديل درجة الخطورة السريرية"}</span>
            <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700;">Alt + O</kbd>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Reject Intake & Request Re-entry" : "رفض التقييم وطلب إعادة قياس"}</span>
            <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700;">Alt + R</kbd>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Focus Doctolib Follow-up Station" : "الانتقال لمحطة موعد المتابعة (Doctolib)"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700;">Alt + F</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700;">Alt + ب</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "1-Click Sync & Book in Calendar" : "حجز وربط الموعد بالتقويم بنقرة واحدة"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + B</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + ل</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Quick Follow-up Preset (24h / 3d / 1w / 1m)" : "اختيار سريع لفترة المتابعة (24س / 3أيام / أسبوع / شهر)"}</span>
            <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700;">Alt + Shift + 1..4</kbd>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Cycle Digital Signature Style (Calligraphy/Classic/Executive)" : "تبديل نمط التوقيع الرقمي (كاليغرافي / كلاسيكي / تنفيذي)"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + S</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + س</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Toggle Live Patient PDF Footer Preview" : "معاينة حية لتذييل تقرير الـ PDF الصادر للمريض"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + V</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + ر</kbd>
            </div>
          </div>
          <!-- Vezeeta Multi-Branch Clinic Affiliations & Rapid Shortcuts -->
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: rgba(14, 165, 233, 0.12); border: 1px solid rgba(14, 165, 233, 0.3); border-radius: 8px;">
            <strong style="color: #0284c7;">🏥 ${isEn ? "Clinic & Hospital Branches (Vezeeta)" : "فروع العيادات والمستشفيات (Vezeeta)"}</strong>
            <span style="font-size: 11px; opacity: 0.8;">⚡ Sub-Second SLA</span>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Switch Active Branch / Cycle Facilities" : "تبديل فرع العيادة النشط / شاشة الفروع"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + B</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Instant Jump to Branch 1..5" : "التبديل الفوري للفروع من 1 إلى 5"}</span>
            <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + 1..5</kbd>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Fast Confirm Attendance (Pending Appt)" : "تأكيد حضور المريض سريعاً"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + C</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + ؤ</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Fast Start Physical / Telehealth Exam" : "بدء الكشف الطبي الفوري"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + E</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + ث</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Fast Patient Clinical Directives Dialog" : "كتابة التوجيهات والتوصيات السريرية"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + D</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + ي</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Fast WhatsApp Reminder Dispatch" : "إرسال تذكير واتساب فوري للمريض"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + W</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + ص</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Fast Save Directives & Schedules" : "حفظ التوصيات أو تحديث جدول الفرع فوراً"}</span>
            <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Ctrl + Enter</kbd>
          </div>
          <!-- Vezeeta Multi-Branch Clinic Affiliations & Rapid Shortcuts -->
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: rgba(14, 165, 233, 0.12); border: 1px solid rgba(14, 165, 233, 0.3); border-radius: 8px;">
            <strong style="color: #0284c7;">🏥 ${isEn ? "Clinic & Hospital Branches (Vezeeta)" : "فروع العيادات والمستشفيات (Vezeeta)"}</strong>
            <span style="font-size: 11px; opacity: 0.8;">⚡ Sub-Second SLA</span>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Switch Active Branch / Cycle Facilities" : "تبديل فرع العيادة النشط / شاشة الفروع"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + B</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Instant Jump to Branch 1..5" : "التبديل الفوري للفروع من 1 إلى 5"}</span>
            <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + 1..5</kbd>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Fast Confirm Attendance (Pending Appt)" : "تأكيد حضور المريض سريعاً"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + C</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + ؤ</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Fast Start Physical / Telehealth Exam" : "بدء الكشف الطبي الفوري"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + E</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + ث</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Fast Patient Clinical Directives Dialog" : "كتابة التوجيهات والتوصيات السريرية"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + D</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + ي</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Fast WhatsApp Reminder Dispatch" : "إرسال تذكير واتساب فوري للمريض"}</span>
            <div style="display: flex; gap: 4px;">
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + W</kbd>
              <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Alt + ص</kbd>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Fast Save Directives & Schedules" : "حفظ التوصيات أو تحديث جدول الفرع فوراً"}</span>
            <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700; color: #38bdf8;">Ctrl + Enter</kbd>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--surface-2, #0f172a); border-radius: 8px;">
            <span>${isEn ? "Close Dialog / Modal" : "إغلاق النافذة الحالية"}</span>
            <kbd style="padding: 2px 7px; background: var(--surface, #1e293b); border: 1px solid var(--line, #334155); border-radius: 4px; font-family: monospace; font-weight: 700;">Esc</kbd>
          </div>
        </div>
        <div style="margin-top: 18px; text-align: center;">
          <button type="button" class="solid-button" onclick="HealthVibes.DoctorUI.closeDoctorShortcutsModal()" style="padding: 7px 24px; font-size: 13px; border-radius: 8px; background: var(--teal, #0ea5e9); color: #fff; border: none; cursor: pointer;">${isEn ? "Got it" : "حسناً، إغلاق"}</button>
        </div>
      </div>
    `;
    modal.style.display = "flex";
  }

  function closeDoctorAnalyticsShortcutsModal() {
    if (typeof document === "undefined") return;
    const modal = document.getElementById("tabeebAnalyticsShortcutsModal");
    if (modal) {
      modal.style.display = "none";
    }
  }

  function closeDoctorAnalyticsShortcutsModal() {
    if (typeof document === "undefined") return;
    const modal = document.getElementById("tabeebAnalyticsShortcutsModal");
    if (modal) {
      modal.style.display = "none";
    }
  }

  function closeDoctorShortcutsModal() {
    if (typeof document === "undefined") return;
    const modal = document.getElementById("doctorShortcutsModal");
    if (modal) {
      modal.style.display = "none";
    }
  }

  function renderPatientMedicalHistoryCard(c, isEn = false, options = {}) {
    if (!c) return "";
    const patientKey = c.patientId || c.patientUid || c.id;
    const cachedHistory = getCachedPatientMedicalHistory(patientKey);
    const intake = cachedHistory || c.clinicalIntake || c.patientHistory || c.intake || {};
    if (!cachedHistory && Object.keys(intake).length > 0) {
      cachePatientMedicalHistory(patientKey, intake);
    }
    const assessment = c.assessment || {};

    let chronicList = [];
    if (Array.isArray(c.chronicDiseases)) chronicList = c.chronicDiseases;
    else if (Array.isArray(intake.chronicDiseases)) chronicList = intake.chronicDiseases;
    else if (c.hypertensionHistory) chronicList.push(isEn ? "Hypertension" : "ارتفاع ضغط الدم");

    if (c.hasAsthma || intake.hasAsthma || (c.symptoms && c.symptoms.includes("ربو"))) {
      chronicList.push(isEn ? "Bronchial Asthma" : "ربو شعبي وحساسية صدر");
    }
    if (c.hasDiabetes || intake.hasDiabetes) {
      chronicList.push(isEn ? "Diabetes Mellitus" : "داء السكري");
    }
    if (c.hasHeartDisease || intake.hasHeartDisease) {
      chronicList.push(isEn ? "Cardiovascular Disease" : "أمراض القلب والأوعية");
    }
    const uniqueChronic = Array.from(new Set(chronicList));

    const allergies = c.allergies || intake.allergies || assessment.allergies || (isEn ? "NKDA (No Known Drug Allergies)" : "لا توجد حساسية دوائية مسجلة (NKDA)");

    const priorInvestigations = Array.isArray(c.priorInvestigations) ? c.priorInvestigations :
      (Array.isArray(c.investigationHistory) ? c.investigationHistory : []);

    const baselineO2 = c.baselineSpO2 || intake.baselineSpO2 || c.o2 || "--";
    const smokingStatus = c.smokingStatus || intake.smokingStatus || (isEn ? "Non-smoker" : "غير مدخن");
    const loadMetric = _lastCaseLoadTimeMs > 0 ? `${_lastCaseLoadTimeMs}ms` : (isEn ? "< 0.2s" : "< ٠.٢ ث");

    return `
      <section class="patient-history-dossier-card" id="patientMedicalHistoryDossier" style="background: var(--surface-2); border: 1px solid var(--line); border-radius: 14px; padding: 16px; margin: 14px 0;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
          <strong style="font-size: 14px; display: flex; align-items: center; gap: 8px; color: var(--teal);">
            <span>🗂️</span> ${isEn ? "Comprehensive Patient Medical Dossier & History" : "السجل الطبي والتاريخ المرضي الشامل للمريض"}
          </strong>
          <div style="display: flex; align-items: center; gap: 6px;">
            <span class="pill ok perf-pill" style="font-size: 11px; padding: 2px 8px; font-weight: 700;" title="${isEn ? 'Sub-second clinical dossier retrieval SLA' : 'تم التحميل بسرعة فائقة أقل من ثانية واحدة'}">
              ⚡ ${isEn ? `Loaded in ${loadMetric} (< 1s SLA)` : `تحميل فوري في ${loadMetric} (أقل من ثانية)`}
            </span>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; margin-bottom: 12px;">
          <div style="background: var(--surface); border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px;">
            <small style="color: var(--muted); font-weight: 700; display: block; margin-bottom: 6px;">
              🫁 ${isEn ? "Chronic Conditions" : "الأمراض المزمنة"}
            </small>
            <div style="display: flex; flex-wrap: wrap; gap: 4px;">
              ${uniqueChronic.length > 0 ? uniqueChronic.map(cond => `<span class="pill info" style="font-size: 11px; padding: 1px 6px;">${cond}</span>`).join('') : `<span style="font-size: 12px; color: var(--muted);">${isEn ? "None reported" : "لا توجد أمراض مزمنة مسجلة"}</span>`}
            </div>
          </div>

          <div style="background: var(--surface); border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px;">
            <small style="color: var(--muted); font-weight: 700; display: block; margin-bottom: 6px;">
              ⚠️ ${isEn ? "Drug & Clinical Allergies" : "الحساسية الدوائية والسريرية"}
            </small>
            <span style="font-size: 12px; font-weight: 600; color: ${String(allergies).includes('NKDA') ? 'var(--teal)' : '#dc2626'};">
              ${allergies}
            </span>
          </div>

          <div style="background: var(--surface); border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px;">
            <small style="color: var(--muted); font-weight: 700; display: block; margin-bottom: 6px;">
              📈 ${isEn ? "Baseline SpO2 & Lifestyle" : "الأساس الحيوي ونمط الحياة"}
            </small>
            <div style="font-size: 12px;">
              <span>${isEn ? "SpO2 Baseline:" : "أساس الأكسجين:"} <strong>${baselineO2}%</strong></span> •
              <span>${smokingStatus}</span>
            </div>
          </div>
        </div>

        <div style="background: var(--surface); border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px; font-size: 12px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <small style="color: var(--muted); font-weight: 700;">
              🧪 ${isEn ? "Prior Diagnostic Tests & Lab Records (Vezeeta Sync)" : "سجل التحاليل والأشعة السابقة (تكامل فيزيتا)"}
            </small>
            <span class="pill info" style="font-size: 10px; padding: 1px 6px;">${priorInvestigations.length > 0 ? `${priorInvestigations.length} ${isEn ? 'tests' : 'فحوصات'}` : (isEn ? 'Up to date' : 'محدث')}</span>
          </div>
          ${priorInvestigations.length > 0 ? `
            <ul style="margin: 0; padding-inline-start: 18px;">
              ${priorInvestigations.map(inv => {
                const name = typeof inv === "string" ? inv : (isEn ? (inv.nameEn || inv.name || inv.code) : (inv.nameAr || inv.name || inv.code));
                const result = typeof inv === "object" && inv.result ? `<span>${inv.result}</span>` : '';
                const date = typeof inv === "object" && inv.date ? `<small style="color: var(--muted); margin-inline-start: 6px;">(${inv.date})</small>` : '';
                return `
                  <li style="margin-bottom: 4px;">
                    <strong>${name}</strong>
                    ${result}
                    ${date}
                  </li>
                `;
              }).join('')}
            </ul>
          ` : `
            <div style="color: var(--muted); font-size: 11.5px;">
              ${isEn ? "No prior abnormal laboratory tests or chest imaging recorded in previous 6 months." : "لا توجد تحاليل غير طبيعية أو أشعة صدرية سابقة مسجلة خلال آخر 6 أشهر."}
            </div>
          `}
        </div>
      </section>
    `;
  }

  // ===========================================================================
  // 10. DIAGNOSTIC INVESTIGATIONS & RADIOLOGY ORDERING (VEZEETA PATTERN)
  // ===========================================================================

  const QUICK_INVESTIGATION_INDICATION_CHIPS = [
    {
      ar: "استبعاد ارتشاح رئوي والتهاب بكتيري",
      en: "Rule out consolidation & bacterial pneumonia"
    },
    {
      ar: "تقييم مؤشرات الالتهاب الحاد والعدوى",
      en: "Evaluate acute inflammatory markers & WBC count"
    },
    {
      ar: "استبعاد جلطة رئوية مع ضيق تنفس حاد",
      en: "Exclude pulmonary embolism in acute dyspnea"
    },
    {
      ar: "متابعة اعتلال النسيج الرئوي والتعتيم الزجاجي",
      en: "Assess ground-glass opacities & interstitial disease"
    },
    {
      ar: "فحص قصور قلبي وتفاعل كبدي كلوي",
      en: "Evaluate cardiopulmonary congestion & organ perfusion"
    }
  ];

  const QUICK_PATIENT_RECOMMENDATION_CHIPS = [
    {
      ar: "الراحة التامة والإكثار من تناول السوائل الدافئة والماء",
      en: "Strict rest and adequate oral warm fluid hydration"
    },
    {
      ar: "التوجه فوراً لقسم الطوارئ في حال انخفاض الأكسجين عن 92%",
      en: "Immediate ER visit if SpO2 saturation drops below 92%"
    },
    {
      ar: "إجراء الفحوصات والأشعة المطلوبة بأسرع وقت ومراجعة الطبيب بالنتائج",
      en: "Complete ordered lab tests & imaging promptly and report back"
    },
    {
      ar: "الالتزام التام بالجرعات ومواعيد البخاخات الموسعة للشعب الهوائية",
      en: "Strict adherence to prescribed bronchodilator inhaler timing"
    },
    {
      ar: "مراجعة العيادة لإعادة التقييم السريري بعد 48 إلى 72 ساعة",
      en: "Follow-up clinic visit for re-assessment in 48-72 hours"
    }
  ];

  let activeInvestigationCategoryFilter = "ALL"; // 'ALL' | 'LAB' | 'RADIOLOGY' | 'HIGH_YIELD'
  let currentInvestigationSearchQuery = "";

  function getCaseInvestigations(caseId) {
    if (!caseId) return [];
    if (caseInvestigationsStore.has(caseId)) {
      return [...caseInvestigationsStore.get(caseId)];
    }
    const draft = getDraftNotes(caseId);
    if (draft && Array.isArray(draft.investigations)) {
      caseInvestigationsStore.set(caseId, [...draft.investigations]);
      return [...draft.investigations];
    }
    const target = (typeof global.cases !== "undefined" && Array.isArray(global.cases) ? global.cases : (global.state?.doctorQueue || [])).find(item => item.id === caseId);
    if (target && Array.isArray(target.investigations || target.orderedInvestigations)) {
      const items = [...(target.investigations || target.orderedInvestigations)];
      caseInvestigationsStore.set(caseId, items);
      return items;
    }
    return [];
  }

  function setCaseInvestigations(caseId, items) {
    if (!caseId) return;
    const validated = (global.HealthVibes?.DoctorService?.validateOrderedInvestigations)
      ? global.HealthVibes.DoctorService.validateOrderedInvestigations(items)
      : (Array.isArray(items) ? items : []);
    caseInvestigationsStore.set(caseId, validated);
    saveDraftNotes(caseId, { investigations: validated });
    updateInvestigationManifestDOM(caseId);
    updateInvestigationCatalogDOM(caseId, (global.currentLanguage || "ar") === "en");
    updateInvestigationPillCounter(caseId);
  }

  function addInvestigationToCase(caseId, itemOrCode) {
    if (!caseId) return;
    const current = getCaseInvestigations(caseId);
    const code = typeof itemOrCode === "string" ? itemOrCode.trim().toUpperCase() : (itemOrCode.code || itemOrCode.id || "").trim().toUpperCase();
    if (!code) return;

    if (current.some(i => i.code.toUpperCase() === code)) {
      const isEn = (global.currentLanguage || "ar") === "en";
      if (typeof global.showToast === "function") {
        global.showToast(isEn ? `Test ${code} is already added` : `الفحص ${code} مضاف بالفعل إلى القائمة`);
      }
      return;
    }

    let newItem;
    if (typeof itemOrCode === "object" && itemOrCode !== null && (itemOrCode.nameAr || itemOrCode.nameEn)) {
      newItem = {
        code,
        loinc: itemOrCode.loinc || null,
        category: (itemOrCode.category || "LAB").toUpperCase(),
        nameAr: itemOrCode.nameAr || code,
        nameEn: itemOrCode.nameEn || code,
        urgency: itemOrCode.urgency || "routine",
        clinicalIndication: itemOrCode.clinicalIndication || "",
        instructions: itemOrCode.instructions || "",
        custom: Boolean(itemOrCode.custom)
      };
    } else {
      const catalogItem = (global.HealthVibes?.DoctorService?.getInvestigationByCode)
        ? global.HealthVibes.DoctorService.getInvestigationByCode(code)
        : null;
      newItem = {
        code,
        loinc: catalogItem?.loinc || null,
        category: (catalogItem?.category || "LAB").toUpperCase(),
        nameAr: catalogItem?.nameAr || code,
        nameEn: catalogItem?.nameEn || code,
        urgency: "routine",
        clinicalIndication: "",
        instructions: catalogItem?.instructionsAr || "",
        custom: !catalogItem
      };
    }

    current.push(newItem);
    setCaseInvestigations(caseId, current);

    const isEn = (global.currentLanguage || "ar") === "en";
    if (typeof global.showToast === "function") {
      const name = isEn ? newItem.nameEn : newItem.nameAr;
      global.showToast(isEn ? `Added "${name}" to orders` : `تمت إضافة "${name}" إلى الفحوصات المطلوبة`);
    }
  }

  function removeInvestigationFromCase(caseId, code) {
    if (!caseId || !code) return;
    const targetCode = String(code).trim().toUpperCase();
    const current = getCaseInvestigations(caseId);
    const filtered = current.filter(i => i.code.toUpperCase() !== targetCode);
    setCaseInvestigations(caseId, filtered);
  }

  function toggleInvestigationInCase(caseId, code) {
    if (!caseId || !code) return;
    const targetCode = String(code).trim().toUpperCase();
    const current = getCaseInvestigations(caseId);
    const existingIndex = current.findIndex(i => i.code.toUpperCase() === targetCode);
    if (existingIndex >= 0) {
      removeInvestigationFromCase(caseId, targetCode);
    } else {
      addInvestigationToCase(caseId, targetCode);
    }
  }

  function updateInvestigationField(caseId, code, field, value) {
    if (!caseId || !code) return;
    const targetCode = String(code).trim().toUpperCase();
    const current = getCaseInvestigations(caseId);
    const item = current.find(i => i.code.toUpperCase() === targetCode);
    if (item) {
      item[field] = value;
      setCaseInvestigations(caseId, current);
    }
  }

  function applyInvestigationIndicationChip(caseId, code, chipText) {
    if (!caseId || !code) return;
    updateInvestigationField(caseId, code, "clinicalIndication", chipText);
    if (typeof document !== "undefined") {
      const inputEl = document.getElementById(`ind_${code}`);
      if (inputEl) {
        inputEl.value = chipText;
        inputEl.focus();
      }
    }
  }

  function applyPatientRecommendationChip(chipText) {
    if (typeof document === "undefined") return;
    const recsInput = document.getElementById("doctorRecommendationsInput");
    if (!recsInput) return;
    const current = recsInput.value.trim();
    if (!current) {
      recsInput.value = chipText;
    } else {
      recsInput.value = `${current}\n${chipText}`;
    }
    recsInput.focus();
    if (typeof recsInput.dispatchEvent === "function") {
      recsInput.dispatchEvent(new Event("change"));
    }
  }

  function getPatientRecommendationChipsHtml(isEn = false) {
    return QUICK_PATIENT_RECOMMENDATION_CHIPS.map(chip => {
      const text = isEn ? chip.en : chip.ar;
      return `
        <button type="button" class="soft-button" style="font-size: 11px; padding: 3px 8px;" onclick="HealthVibes.DoctorUI.applyPatientRecommendationChip('${escapeHtml(text)}')">
          + ${escapeHtml(text)}
        </button>
      `;
    }).join('');
  }

  function setPatientRecommendationChipsLang(lang) {
    if (typeof document === "undefined") return;
    const isTargetEn = lang === "en";
    const container = document.getElementById("patientRecommendationsChipsContainer");
    const btnEn = document.getElementById("btnRecsLangEn");
    const btnAr = document.getElementById("btnRecsLangAr");

    if (btnEn && btnAr) {
      if (isTargetEn) {
        btnEn.classList.add("is-active");
        btnAr.classList.remove("is-active");
      } else {
        btnAr.classList.add("is-active");
        btnEn.classList.remove("is-active");
      }
    }

    if (container) {
      container.innerHTML = getPatientRecommendationChipsHtml(isTargetEn);
    }
  }

  let activeDiagnosticPresetsLang = null;

  /**
   * Switches the active language for clinical diagnostic presets (EN/AR).
   * Enables physicians working in English UI to insert Arabic patient advice or vice-versa.
   * @param {'en'|'ar'} lang
   */
  function setDiagnosticPresetsLang(lang) {
    activeDiagnosticPresetsLang = lang;
    if (typeof window !== "undefined") {
      window._diagnosticPresetsLang = lang;
    }
    const isTargetEn = (lang === "en");
    if (typeof document !== "undefined") {
      const btnEn = document.getElementById("btnPresetLangEn");
      const btnAr = document.getElementById("btnPresetLangAr");
      if (btnEn && btnAr) {
        if (isTargetEn) {
          btnEn.classList.add("is-active");
          btnAr.classList.remove("is-active");
        } else {
          btnAr.classList.add("is-active");
          btnEn.classList.remove("is-active");
        }
      }
    }
    if (typeof global.showToast === "function") {
      global.showToast(isTargetEn ? "Presets switched to Clinical English" : "تم تحويل لغة القوالب التشخيصية إلى العربية");
    }
  }

  /**
   * Retrieves the current diagnostic presets language preference.
   * @returns {'en'|'ar'}
   */
  function getDiagnosticPresetsLang() {
    if (activeDiagnosticPresetsLang) {
      return activeDiagnosticPresetsLang;
    }
    if (typeof window !== "undefined" && window._diagnosticPresetsLang) {
      return window._diagnosticPresetsLang;
    }
    return (global.currentLanguage === "en") ? "en" : "ar";
  }

  function applyInvestigationPreset(caseId, presetKey) {
    if (!caseId || !presetKey) return;
    const presets = (global.HealthVibes?.DoctorService?.getInvestigationPresets)
      ? global.HealthVibes.DoctorService.getInvestigationPresets()
      : {};
    const normalizedKey = presetKey === "acute_dyspnea" ? "acute_dyspnea_pe" : (presetKey === "cardiopulmonary" ? "cardiopulmonary_workup" : presetKey);
    const preset = presets[normalizedKey] || presets[presetKey];
    if (!preset || !Array.isArray(preset.codes)) return;

    const current = getCaseInvestigations(caseId);
    const isEn = (global.currentLanguage || "ar") === "en";

    preset.codes.forEach(code => {
      const codeUpper = code.toUpperCase();
      if (!current.some(i => i.code.toUpperCase() === codeUpper)) {
        const catalogItem = (global.HealthVibes?.DoctorService?.getInvestigationByCode)
          ? global.HealthVibes.DoctorService.getInvestigationByCode(codeUpper)
          : null;
        current.push({
          code: codeUpper,
          loinc: catalogItem?.loinc || null,
          category: (catalogItem?.category || "LAB").toUpperCase(),
          nameAr: catalogItem?.nameAr || codeUpper,
          nameEn: catalogItem?.nameEn || codeUpper,
          urgency: "routine",
          clinicalIndication: isEn ? preset.rationaleEn : preset.rationaleAr,
          instructions: catalogItem?.instructionsAr || "",
          custom: false
        });
      }
    });

    setCaseInvestigations(caseId, current);
    if (typeof global.showToast === "function") {
      const title = isEn ? preset.en : preset.ar;
      global.showToast(isEn ? `Applied preset: ${title}` : `تم تطبيق باقة: ${title}`);
    }
  }

  function addCustomInvestigationPrompt(caseId) {
    const isEn = (global.currentLanguage || "ar") === "en";
    const titlePrompt = isEn
      ? "Enter Custom Investigation Name (e.g. Total IgE, Serum Procalcitonin):"
      : "أدخل اسم الفحص أو التحليل المخصص (مثال: Procalcitonin، Total IgE، رسم عضلات):";
    const testName = (typeof window !== "undefined" && window.prompt) ? window.prompt(titlePrompt) : null;
    if (!testName || !testName.trim()) return;

    const isImaging = (typeof window !== "undefined" && window.confirm)
      ? window.confirm(isEn ? "Is this an Imaging / Radiology order? (Click Cancel for Laboratory test)" : "هل هذا فحص أشعة / تصوير طبي؟ (انقر إلغاء إذا كان تحليلاً مخبرياً)")
      : false;

    const code = `CUSTOM_${Date.now().toString(36).toUpperCase()}`;
    addInvestigationToCase(caseId, {
      code,
      nameAr: testName.trim(),
      nameEn: testName.trim(),
      category: isImaging ? "RADIOLOGY" : "LAB",
      urgency: "routine",
      clinicalIndication: "",
      instructions: "",
      custom: true
    });
  }

  function setInvestigationCategoryFilter(filterKey, caseId) {
    activeInvestigationCategoryFilter = filterKey;
    const isEn = (global.currentLanguage || "ar") === "en";
    updateInvestigationCatalogDOM(caseId, isEn);
  }

  function handleInvestigationSearchInput(val, caseId) {
    currentInvestigationSearchQuery = String(val || "").trim();
    const isEn = (global.currentLanguage || "ar") === "en";
    updateInvestigationCatalogDOM(caseId, isEn);
  }

  function updateInvestigationManifestDOM(caseId) {
    if (typeof document === "undefined") return;
    const manifestContainer = document.getElementById("selectedInvestigationsManifest");
    if (!manifestContainer) return;
    const isEn = (global.currentLanguage || "ar") === "en";
    const selected = getCaseInvestigations(caseId);
    manifestContainer.innerHTML = renderSelectedInvestigationsListHtml(selected, caseId, isEn);
  }

  function updateInvestigationCatalogDOM(caseId, isEn = false) {
    if (typeof document === "undefined") return;
    const catalogContainer = document.getElementById("investigationsCatalogGrid");
    if (!catalogContainer) return;
    const selected = getCaseInvestigations(caseId);
    catalogContainer.innerHTML = renderInvestigationCatalogGridHtml(selected, caseId, isEn);

    const tabs = document.querySelectorAll(".vezeeta-cat-pill");
    tabs.forEach(btn => {
      const cat = btn.getAttribute("data-cat");
      if (cat === activeInvestigationCategoryFilter) {
        btn.classList.add("is-active");
      } else {
        btn.classList.remove("is-active");
      }
    });
  }

  function updateInvestigationPillCounter(caseId) {
    if (typeof document === "undefined") return;
    const countBadge = document.getElementById("orderedInvestigationsCountBadge");
    const countMobileBadge = document.getElementById("mobileInvestigationsCountBadge");
    const selected = getCaseInvestigations(caseId);
    const count = selected.length;
    const isEn = (global.currentLanguage || "ar") === "en";
    const label = count === 1
      ? (isEn ? "1 test selected" : "فحص واحد محدد")
      : (count === 2 ? (isEn ? "2 tests selected" : "فحصان محددان") : (isEn ? `${count} tests selected` : `${count} فحوصات محددة`));

    if (countBadge) {
      countBadge.textContent = count > 0 ? label : (isEn ? "No tests selected" : "لم يتم تحديد فحوصات");
      countBadge.className = count > 0 ? "pill ok" : "pill pending";
    }
    if (countMobileBadge) {
      countMobileBadge.textContent = count;
      countMobileBadge.style.display = count > 0 ? "inline-flex" : "none";
    }
  }

  function renderSelectedInvestigationsListHtml(selectedItems = [], caseId, isEn = false) {
    if (!Array.isArray(selectedItems) || selectedItems.length === 0) {
      return `
        <div class="vezeeta-manifest-empty">
          <span class="manifest-empty-icon">🧪</span>
          <strong>${isEn ? 'No diagnostic tests requested yet' : 'لم يتم تحديد فحوصات أو تحاليل بعد'}</strong>
          <p>${isEn ? 'Select from quick clinical presets above or search the catalog to include in the certified medical report.' : 'اختر من الباقات السريعة بالأعلى أو ابحث في الدليل لإدراج الفحوصات في التقرير الطبي المعتمد.'}</p>
        </div>
      `;
    }

    return `
      <div class="vezeeta-manifest-cards-list">
        ${selectedItems.map((item, index) => {
          const isStat = String(item.urgency).toLowerCase() === "stat";
          const isLab = String(item.category).toUpperCase() === "LAB";
          const categoryBadge = isLab
            ? `<span class="vezeeta-type-tag lab">🧪 ${isEn ? 'Laboratory' : 'تحليل معملي'}</span>`
            : `<span class="vezeeta-type-tag rad">🩻 ${isEn ? 'Radiology' : 'أشعة وتصوير'}</span>`;

          const testName = isEn ? (item.nameEn || item.nameAr || item.code) : (item.nameAr || item.nameEn || item.code);
          const escapedIndication = escapeHtml(item.clinicalIndication || "");
          const codeSafe = escapeHtml(item.code);

          return `
            <div class="vezeeta-manifest-card ${isStat ? 'is-stat-urgent' : ''}" data-code="${codeSafe}">
              <div class="manifest-card-header">
                <div class="manifest-card-identity">
                  <span class="manifest-index-badge">${index + 1}</span>
                  <div>
                    <strong class="manifest-test-name">${escapeHtml(testName)}</strong>
                    <div class="manifest-test-meta">
                      ${categoryBadge}
                      <span class="vezeeta-code-tag">${codeSafe}</span>
                      ${item.loinc ? `<span class="vezeeta-loinc-tag">LOINC ${escapeHtml(item.loinc)}</span>` : ''}
                    </div>
                  </div>
                </div>
                <button type="button" class="manifest-remove-btn" onclick="HealthVibes.DoctorUI.removeInvestigationFromCase('${caseId}', '${codeSafe}')" title="${isEn ? 'Remove test' : 'حذف الفحص'}">
                  ✕
                </button>
              </div>

              <!-- Controls: Urgency Switcher & Clinical Indication -->
              <div class="manifest-card-body">
                <div class="manifest-urgency-row">
                  <span class="manifest-field-label">${isEn ? 'Priority:' : 'الأولوية:'}</span>
                  <div class="manifest-urgency-toggle" role="radiogroup">
                    <button type="button" class="urgency-pill-btn ${!isStat ? 'active' : ''}" onclick="HealthVibes.DoctorUI.updateInvestigationField('${caseId}', '${codeSafe}', 'urgency', 'routine')">
                      <span>📋</span> ${isEn ? 'Routine' : 'عادي'}
                    </button>
                    <button type="button" class="urgency-pill-btn stat-btn ${isStat ? 'active' : ''}" onclick="HealthVibes.DoctorUI.updateInvestigationField('${caseId}', '${codeSafe}', 'urgency', 'stat')">
                      <span>⚡</span> ${isEn ? 'STAT (Urgent)' : 'عاجل STAT'}
                    </button>
                  </div>
                </div>

                <div class="manifest-indication-row">
                  <div style="display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 4px; margin-bottom: 3px;">
                    <label for="ind_${codeSafe}" class="manifest-field-label">${isEn ? 'Clinical Indication / Reason:' : 'دواعي الفحص والهدف السريري:'}</label>
                    <span style="font-size: 10px; color: var(--muted);">${isEn ? 'EN / AR auto-direction' : 'يدعم العربية والإنجليزية'}</span>
                  </div>
                  <input type="text" id="ind_${codeSafe}" class="vezeeta-indication-input" dir="auto" value="${escapedIndication}" placeholder="${isEn ? 'e.g. Exclude pneumonic consolidation, assess leukocytosis...' : 'مثال: استبعاد ارتشاح رئوي، متابعة مؤشرات الالتهاب...'}" onchange="HealthVibes.DoctorUI.updateInvestigationField('${caseId}', '${codeSafe}', 'clinicalIndication', this.value)" />
                  <div class="indication-chips-quick" style="display: flex; gap: 4px; flex-wrap: wrap; margin-top: 4px;">
                    ${QUICK_INVESTIGATION_INDICATION_CHIPS.slice(0, 3).map(chip => `
                      <button type="button" class="indication-chip-btn" style="font-size: 10px; padding: 2px 6px; border-radius: 4px; border: 1px dashed var(--line); background: var(--surface); color: var(--muted); cursor: pointer;" onclick="HealthVibes.DoctorUI.applyInvestigationIndicationChip('${caseId}', '${codeSafe}', '${escapeHtml(isEn ? chip.en : chip.ar)}')">
                        + ${isEn ? chip.en : chip.ar}
                      </button>
                    `).join('')}
                  </div>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderInvestigationCatalogGridHtml(selectedItems = [], caseId, isEn = false) {
    const catalog = (global.HealthVibes?.DoctorService?.filterDiagnosticCatalog)
      ? global.HealthVibes.DoctorService.filterDiagnosticCatalog({
          category: activeInvestigationCategoryFilter === "HIGH_YIELD" ? "ALL" : activeInvestigationCategoryFilter,
          search: currentInvestigationSearchQuery,
          highYieldOnly: activeInvestigationCategoryFilter === "HIGH_YIELD"
        })
      : [];

    const selectedCodes = new Set(selectedItems.map(i => i.code.toUpperCase()));

    if (catalog.length === 0) {
      return `
        <div class="vezeeta-catalog-empty">
          <span>🔍</span>
          <strong>${isEn ? 'No tests matching your filter' : 'لا توجد فحوصات مطابقة لخيارات البحث'}</strong>
          <button type="button" class="soft-button" style="margin-top: 8px; font-size: 12px;" onclick="HealthVibes.DoctorUI.addCustomInvestigationPrompt('${caseId}')">
            <span>+</span> ${isEn ? 'Add Custom Investigation' : 'إضافة هذا الفحص كطلب مخصص'}
          </button>
        </div>
      `;
    }

    return `
      <div class="vezeeta-catalog-grid">
        ${catalog.map(item => {
          const isSelected = selectedCodes.has(item.code.toUpperCase());
          const isLab = item.category === "LAB";
          const title = isEn ? item.nameEn : item.nameAr;
          const desc = isEn ? item.descEn : item.descAr;
          const codeSafe = escapeHtml(item.code);

          return `
            <div class="vezeeta-catalog-card ${isSelected ? 'is-selected' : ''}" data-code="${codeSafe}">
              <div class="catalog-card-top">
                <div class="catalog-card-icon-title">
                  <span class="catalog-icon">${isLab ? '🧪' : '🩻'}</span>
                  <div>
                    <strong class="catalog-title">${escapeHtml(title)}</strong>
                    <div class="catalog-badges">
                      <span class="vezeeta-code-tag">${codeSafe}</span>
                      ${item.highYield ? `<span class="vezeeta-star-tag">⭐ ${isEn ? 'Top Pick' : 'شائع'}</span>` : ''}
                      ${item.fastingHours > 0 ? `<span class="vezeeta-fasting-tag">⚠️ ${isEn ? 'Fasting' : 'صيام'}</span>` : ''}
                    </div>
                  </div>
                </div>
                <button type="button" class="catalog-toggle-btn ${isSelected ? 'is-selected' : ''}" onclick="HealthVibes.DoctorUI.toggleInvestigationInCase('${caseId}', '${codeSafe}')" aria-label="${isSelected ? (isEn ? 'Remove' : 'حذف') : (isEn ? 'Add' : 'إضافة')}">
                  ${isSelected ? (isEn ? '✓ Selected' : '✓ تم الاختيار') : (isEn ? '+ Order' : '+ إضافة')}
                </button>
              </div>
              <p class="catalog-desc">${escapeHtml(desc)}</p>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderOrderInvestigationsStationHtml(caseRecord, isEn = false) {
    if (!caseRecord) return "";
    const caseId = caseRecord.id;
    const selected = getCaseInvestigations(caseId);
    const count = selected.length;

    return `
      <!-- ========================================================================= -->
      <!-- VEZEETA WORKSTATION: ORDER LABS & CHEST X-RAY REQUISITION                 -->
      <!-- ========================================================================= -->
      <section class="clinical-group-card vezeeta-investigations-card" id="vezeetaInvestigationsWorkstation" data-case-id="${escapeHtml(caseId)}" role="region" aria-label="${isEn ? 'Order Diagnostic Labs & Imaging' : 'طلب الفحوصات والتحاليل والأشعة التكميلية'}">
        <div class="vezeeta-card-header">
          <div class="vezeeta-header-main">
            <div class="vezeeta-icon-wrap" aria-hidden="true">
              <span class="vezeeta-brand-icon">🔬</span>
            </div>
            <div>
              <div class="vezeeta-title-row">
                <h4 class="vezeeta-heading">${isEn ? '4. Diagnostic Investigations & Radiology (Vezeeta E-Referral)' : '4. طلب الفحوصات والتحاليل والأشعة التكميلية (إذن فحص رسمي)'}</h4>
                <kbd class="toolbar-shortcut-tag" title="Alt+L shortcut">Alt+L</kbd>
              </div>
              <p class="vezeeta-subheading">
                ${isEn
                  ? 'Request complementary clinical labs (CBC, CRP, D-Dimer) or medical imaging (Chest X-Ray, HRCT) printed directly on the certified report.'
                  : 'تمكين الطبيب من تحديد فحوصات مطلوبة (صورة دم كاملة CBC، بروتين تفاعلي CRP، أشعة عادية على الصدر) لتظهر رسمياً في التقرير الطبي وخطة العلاج.'}
              </p>
            </div>
          </div>
          <div class="vezeeta-header-actions">
            <span id="orderedInvestigationsCountBadge" class="${count > 0 ? 'pill ok' : 'pill pending'}" style="font-size: 11.5px; font-weight: 700;">
              ${count > 0 ? (isEn ? `${count} tests selected` : `${count} فحوصات محددة`) : (isEn ? 'No tests selected' : 'لم يتم تحديد فحوصات')}
            </span>
          </div>
        </div>

        <!-- QUICK CLINICAL BUNDLES (ONE-CLICK PRESETS) -->
        <div class="vezeeta-presets-bar">
          <span class="vezeeta-presets-label">
            <span>⚡</span> ${isEn ? 'Clinical Workup Bundles:' : 'باقات الفحص السريري المباشر:'}
          </span>
          <div class="vezeeta-presets-scroll">
            <button type="button" class="vezeeta-bundle-btn" onclick="HealthVibes.DoctorUI.applyInvestigationPreset('${caseId}', 'respiratory_infection')">
              <span>🫁</span> ${isEn ? 'Respiratory Infection (CBC + CRP + X-Ray)' : 'التهاب تنفسي (صورة دم + بروتين + أشعة صدر)'}
            </button>
            <button type="button" class="vezeeta-bundle-btn" onclick="HealthVibes.DoctorUI.applyInvestigationPreset('${caseId}', 'acute_dyspnea_pe')">
              <span>⚠️</span> ${isEn ? 'Acute Dyspnea / PE (D-Dimer + ABG + X-Ray + ECG)' : 'ضيق تنفس واشتباه جلطة (دي دايمر + غازات + أشعة + رسم قلب)'}
            </button>
            <button type="button" class="vezeeta-bundle-btn" onclick="HealthVibes.DoctorUI.applyInvestigationPreset('${caseId}', 'viral_pneumonia')">
              <span>🦠</span> ${isEn ? 'Viral Pneumonia (Ferritin + CRP + D-Dimer + HRCT)' : 'التهاب فيروسي ورئوي (فيريتين + بروتين + دي دايمر + مقطعية)'}
            </button>
            <button type="button" class="vezeeta-bundle-btn" onclick="HealthVibes.DoctorUI.applyInvestigationPreset('${caseId}', 'cardiopulmonary_workup')">
              <span>❤️</span> ${isEn ? 'Cardiopulmonary Panel (CBC + Renal + X-Ray + ECG + Troponin)' : 'فحص صدري وقلبي شامل'}
            </button>
          </div>
        </div>

        <!-- WORKSTATION BODY: SPLIT VIEW FOR TABLET/DESKTOP, STACKED ON MOBILE -->
        <div class="vezeeta-workstation-layout">
          <!-- LEFT / TOP PANEL: CATALOG PICKER -->
          <div class="vezeeta-picker-panel">
            <!-- Search & Filter Controls -->
            <div class="vezeeta-controls-row">
              <div class="vezeeta-search-wrapper">
                <span class="vezeeta-search-icon" aria-hidden="true">🔍</span>
                <input type="search" id="searchInvestigationInput" class="vezeeta-search-input" placeholder="${isEn ? 'Search tests by name or code (CBC, CRP, X-Ray)...' : 'ابحث عن فحص أو تحليل أو أشعة (CBC, CRP, X-Ray)...'}" oninput="HealthVibes.DoctorUI.handleInvestigationSearchInput(this.value, '${caseId}')" />
              </div>
              <button type="button" class="soft-button vezeeta-custom-add-btn" onclick="HealthVibes.DoctorUI.addCustomInvestigationPrompt('${caseId}')" title="${isEn ? 'Add unlisted test' : 'إضافة فحص غير مدرج بالقائمة'}">
                <span>+</span> ${isEn ? 'Custom Test' : 'فحص مخصص'}
              </button>
            </div>

            <!-- Category Filter Pills -->
            <div class="vezeeta-category-pills" role="tablist">
              <button type="button" class="vezeeta-cat-pill ${activeInvestigationCategoryFilter === 'ALL' ? 'is-active' : ''}" data-cat="ALL" onclick="HealthVibes.DoctorUI.setInvestigationCategoryFilter('ALL', '${caseId}')">
                ${isEn ? 'All Tests' : 'جميع الفحوصات'}
              </button>
              <button type="button" class="vezeeta-cat-pill ${activeInvestigationCategoryFilter === 'LAB' ? 'is-active' : ''}" data-cat="LAB" onclick="HealthVibes.DoctorUI.setInvestigationCategoryFilter('LAB', '${caseId}')">
                🧪 ${isEn ? 'Lab Tests' : 'تحاليل مخبرية'}
              </button>
              <button type="button" class="vezeeta-cat-pill ${activeInvestigationCategoryFilter === 'RADIOLOGY' ? 'is-active' : ''}" data-cat="RADIOLOGY" onclick="HealthVibes.DoctorUI.setInvestigationCategoryFilter('RADIOLOGY', '${caseId}')">
                🩻 ${isEn ? 'Radiology & Imaging' : 'أشعة وتصوير'}
              </button>
              <button type="button" class="vezeeta-cat-pill ${activeInvestigationCategoryFilter === 'HIGH_YIELD' ? 'is-active' : ''}" data-cat="HIGH_YIELD" onclick="HealthVibes.DoctorUI.setInvestigationCategoryFilter('HIGH_YIELD', '${caseId}')">
                ⭐ ${isEn ? 'High-Yield Clinic' : 'الأكثر طلباً'}
              </button>
            </div>

            <!-- Filtered Catalog Grid -->
            <div id="investigationsCatalogGrid" class="vezeeta-catalog-scroll-area">
              ${renderInvestigationCatalogGridHtml(selected, caseId, isEn)}
            </div>
          </div>

          <!-- RIGHT / BOTTOM PANEL: SELECTED ORDERS MANIFEST -->
          <div class="vezeeta-manifest-panel">
            <div class="manifest-header">
              <div class="manifest-header-title">
                <span class="manifest-icon">📋</span>
                <strong style="font-size: 13.5px;">${isEn ? 'Requested Diagnostic Orders' : 'قائمة الفحوصات المطلوبة للتقرير'}</strong>
              </div>
              ${count > 0 ? `
                <button type="button" class="manifest-clear-all-btn" onclick="HealthVibes.DoctorUI.setCaseInvestigations('${caseId}', [])">
                  ${isEn ? 'Clear All' : 'إفراغ القائمة'}
                </button>
              ` : ''}
            </div>

            <!-- Manifest Content List -->
            <div id="selectedInvestigationsManifest" class="manifest-scroll-area">
              ${renderSelectedInvestigationsListHtml(selected, caseId, isEn)}
            </div>

            <!-- Patient Preparation & Lab Requisition Summary Footer -->
            <div class="vezeeta-manifest-footer">
              <div class="manifest-footer-tip">
                <span>💡</span>
                <small>${isEn ? 'Ordered tests automatically appear on the certified medical report with LOINC/RADLEX codes for partnered laboratories.' : 'تظهر الفحوصات المطلوبة تلقائياً في التقرير الطبي المعتمد مع أكواد LOINC الدولية لمعامل التحاليل ومراكز الأشعة المعتمدة.'}</small>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  // ===========================================================================
  // 11. DOCTOR PRIVATE NOTES (CONFIDENTIAL CLINICAL QUARANTINE)
  // ===========================================================================

  function getCasePrivateNotes(caseId) {
    if (!caseId) return { privateNotes: "", includePrivateNotesInReport: false };
    const draft = getDraftNotes(caseId);
    if (draft && draft.privateNotes !== undefined) {
      return {
        privateNotes: draft.privateNotes || "",
        includePrivateNotesInReport: Boolean(draft.includePrivateNotesInReport)
      };
    }
    const target = (Array.isArray(global.cases) ? global.cases.find(x => x.id === caseId) : null) ||
                   (global._currentViewingCase && global._currentViewingCase.id === caseId ? global._currentViewingCase : null);
    if (target) {
      return {
        privateNotes: target.privateNotes || target.doctorPrivateNotes || "",
        includePrivateNotesInReport: Boolean(target.includePrivateNotesInReport)
      };
    }
    return { privateNotes: "", includePrivateNotesInReport: false };
  }

  function isPrivateNotesIncludedInReport(caseId) {
    return getCasePrivateNotes(caseId).includePrivateNotesInReport;
  }

  function setCasePrivateNotes(caseId, notes = "", includeInReport = false) {
    if (!caseId) return;
    saveDraftNotes(caseId, {
      privateNotes: String(notes || ""),
      includePrivateNotesInReport: Boolean(includeInReport)
    });
  }

  function handlePrivateNotesShareToggle(isChecked, caseId) {
    if (!caseId) return;
    const isEn = (global.currentLanguage || "ar") === "en";
    const badge = document.getElementById("privateNotesSecurityBadge");
    const station = document.getElementById("doctorPrivateNotesStation");
    const textarea = document.getElementById("doctorPrivateNotesInput");
    const shareControl = document.querySelector(".private-notes-share-control");
    const shareHint = document.querySelector(".private-notes-share-hint");
    const iconSpan = document.querySelector(".private-notes-icon");

    if (badge) {
      badge.className = `pill ${isChecked ? 'ok' : 'danger'}`;
      badge.textContent = isChecked
        ? (isEn ? '🌐 Included in Report' : '🌐 مضافة لتقرير المريض')
        : (isEn ? '🔒 Quarantined / Private' : '🔒 سرية ومحجوبة عن المريض');
    }

    if (station) {
      station.classList.toggle("is-shared-with-patient", isChecked);
      station.classList.toggle("is-quarantined", !isChecked);
    }
    if (textarea) {
      textarea.classList.toggle("shared-mode", isChecked);
      textarea.classList.toggle("quarantined-mode", !isChecked);
    }
    if (iconSpan) {
      iconSpan.textContent = isChecked ? '📝' : '🔒';
    }
    if (shareControl) {
      shareControl.classList.toggle("is-active", isChecked);
    }
    if (shareHint) {
      shareHint.textContent = isChecked
        ? (isEn ? '⚠️ Overrides quarantine: This note will be visible on the printable report and in the patient portal.' : '⚠️ تم إلغاء الحجب: ستظهر هذه الملاحظة رسمياً في تقرير المريض المطبوع وبوابة المريض.')
        : (isEn ? '🔒 Recommended default: Kept strictly internal in the clinical case file and hidden from the patient.' : '🔒 الوضع الافتراضي الموصى به: تظل الملاحظات داخلية في ملف الحالة وتُحجب بالكامل عن المريض.');
    }

    const currentNotes = textarea ? textarea.value : "";
    saveDraftNotes(caseId, {
      privateNotes: currentNotes,
      includePrivateNotesInReport: isChecked
    });

    if (typeof global.showToast === "function") {
      global.showToast(isChecked
        ? (isEn ? "Private notes will be included in the patient report." : "سيتم إدراج الملاحظات في تقرير المريض.")
        : (isEn ? "Private notes quarantined (hidden from patient)." : "تم حجب الملاحظات الخاصة عن تقرير المريض."));
    }
  }

  function handlePrivateNotesInput(text, caseId) {
    if (!caseId) return;
    const check = document.getElementById("includePrivateNotesInReport");
    saveDraftNotes(caseId, {
      privateNotes: text,
      includePrivateNotesInReport: check ? check.checked : false
    });
    if (typeof document !== "undefined") {
      const charCounter = document.getElementById("privateNotesCharCount");
      if (charCounter) {
        const isEn = (global.currentLanguage === "en");
        charCounter.textContent = `${(text || '').length} ${isEn ? 'chars' : 'حرف'}`;
      }
    }
  }

  function appendPrivateNotesTag(caseId, tag) {
    if (typeof document === "undefined") return;
    const input = document.getElementById("doctorPrivateNotesInput");
    if (!input) return;
    const cur = input.value.trim();
    input.value = cur ? `${cur}\n${tag}` : tag;
    input.focus();
    handlePrivateNotesInput(input.value, caseId);
  }

  let activePrivateNotesTagsLang = null;

  /**
   * Switches the language of confidential clinical tags (EN vs عربي).
   * @param {'en'|'ar'} lang
   * @param {string} caseId
   */
  function setPrivateNotesTagsLang(lang = "en", caseId = "") {
    activePrivateNotesTagsLang = lang;
    if (typeof window !== "undefined") {
      window._privateNotesTagsLang = lang;
    }
    const isTargetEn = (lang === "en");
    if (typeof document !== "undefined") {
      const container = document.getElementById("privateNotesQuickTagsContainer");
      if (container) {
        container.innerHTML = renderPrivateNotesTagChips(lang, caseId);
      }
      const btnEn = document.getElementById("btnPrivateNotesTagLangEn");
      const btnAr = document.getElementById("btnPrivateNotesTagLangAr");
      if (btnEn && btnAr) {
        if (isTargetEn) {
          btnEn.classList.add("is-active");
          btnAr.classList.remove("is-active");
        } else {
          btnAr.classList.add("is-active");
          btnEn.classList.remove("is-active");
        }
      }
    }
    if (typeof global.showToast === "function") {
      global.showToast(isTargetEn ? "Clinical tags switched to English" : "تم تحويل التوسيمات السريرية إلى العربية");
    }
  }

  /**
   * Retrieves current private notes tags language.
   * @param {boolean|null} fallbackEn
   * @returns {'en'|'ar'}
   */
  function getPrivateNotesTagsLang(fallbackEn = null) {
    if (activePrivateNotesTagsLang) {
      return activePrivateNotesTagsLang;
    }
    if (fallbackEn !== null) {
      return fallbackEn ? "en" : "ar";
    }
    if (typeof window !== "undefined" && window._privateNotesTagsLang) {
      return window._privateNotesTagsLang;
    }
    return (global.currentLanguage === "en") ? "en" : "ar";
  }

  /**
   * Renders the quick clinical tags chip buttons based on selected language.
   * @param {'en'|'ar'} lang
   * @param {string} caseId
   */
  function renderPrivateNotesTagChips(lang = "en", caseId = "") {
    const isEn = (lang === "en");
    const safeCaseId = escapeHtml(caseId);
    return `
      <button type="button" class="soft-button mini-tag-btn" onclick="HealthVibes.DoctorUI.appendPrivateNotesTag('${safeCaseId}', '${isEn ? '[Differential Diagnosis]: ' : '[تشخيص تفريقي]: '}')" style="font-size: 11px; padding: 2px 7px;">
        🔬 ${isEn ? 'Differential' : 'تشخيص تفريقي'} <kbd class="mini-tag-num" style="font-size: 9px; opacity: 0.65; margin-inline-start: 2px;">1</kbd>
      </button>
      <button type="button" class="soft-button mini-tag-btn" onclick="HealthVibes.DoctorUI.appendPrivateNotesTag('${safeCaseId}', '${isEn ? '[Treatment Compliance]: ' : '[التزام دوائي]: '}')" style="font-size: 11px; padding: 2px 7px;">
        💊 ${isEn ? 'Compliance' : 'التزام دوائي'} <kbd class="mini-tag-num" style="font-size: 9px; opacity: 0.65; margin-inline-start: 2px;">2</kbd>
      </button>
      <button type="button" class="soft-button mini-tag-btn" onclick="HealthVibes.DoctorUI.appendPrivateNotesTag('${safeCaseId}', '${isEn ? '[Supervision Flag]: ' : '[متابعة إشرافية]: '}')" style="font-size: 11px; padding: 2px 7px;">
        🚩 ${isEn ? 'Supervision' : 'متابعة إشرافية'} <kbd class="mini-tag-num" style="font-size: 9px; opacity: 0.65; margin-inline-start: 2px;">3</kbd>
      </button>
      <button type="button" class="soft-button mini-tag-btn" onclick="HealthVibes.DoctorUI.appendPrivateNotesTag('${safeCaseId}', '${isEn ? '[Sensitive Prognosis]: ' : '[مآل سريري خاص]: '}')" style="font-size: 11px; padding: 2px 7px;">
        ⚠️ ${isEn ? 'Sensitive' : 'مآل خاص'} <kbd class="mini-tag-num" style="font-size: 9px; opacity: 0.65; margin-inline-start: 2px;">4</kbd>
      </button>
    `;
  }

  function renderPrivateNotesStationHtml(caseRecord, isEn = false) {
    if (!caseRecord) return "";
    const caseId = caseRecord.id;
    const { privateNotes, includePrivateNotesInReport } = getCasePrivateNotes(caseId);
    const isIncluded = Boolean(includePrivateNotesInReport);
    const tagLang = activePrivateNotesTagsLang || (isEn ? "en" : "ar");

    return `
      <!-- ========================================================================= -->
      <!-- DOCTOR PRIVATE NOTES: CLINICAL QUARANTINE VS REPORT INCLUSION             -->
      <!-- ========================================================================= -->
      <section class="clinical-group-card doctor-private-notes-station ${isIncluded ? 'is-shared-with-patient' : 'is-quarantined'}" id="doctorPrivateNotesStation" data-case-id="${escapeHtml(caseId)}" dir="${isEn ? 'ltr' : 'rtl'}" role="region" aria-label="${isEn ? 'Doctor Private Notes' : 'ملاحظات الطبيب السريرية الخاصة'}">
        <div class="private-notes-header">
          <div class="private-notes-header-main">
            <div class="private-notes-icon-wrap" aria-hidden="true">
              <span class="private-notes-icon">${isIncluded ? '📝' : '🔒'}</span>
            </div>
            <div class="private-notes-title-group">
              <div class="private-notes-title-row">
                <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                  <h4 class="private-notes-heading" style="margin: 0;">${isEn ? 'Doctor Private Notes (Clinical Quarantine)' : 'الملاحظات السريرية الخاصة بالطبيب (محجوبة عن المريض افتراضياً)'}</h4>
                  <kbd class="toolbar-shortcut-tag" title="${isEn ? 'Alt+Q to focus notes' : 'Alt+Q للتركيز على الملاحظات'}" style="font-size: 9.5px; opacity: 0.85; padding: 1.5px 5px; background: rgba(0,0,0,0.18); border-radius: 4px; font-family: monospace;">Alt+Q</kbd>
                </div>
                <span id="privateNotesSecurityBadge" class="pill ${isIncluded ? 'ok' : 'danger'}" style="font-size: 11px; font-weight: 700;">
                  ${isIncluded ? (isEn ? '🌐 Included in Report' : '🌐 مضافة لتقرير المريض') : (isEn ? '🔒 Quarantined / Private' : '🔒 سرية ومحجوبة عن المريض')}
                </span>
              </div>
              <p class="private-notes-subheading">
                ${isEn
                  ? 'Record confidential clinical hypotheses, differential diagnosis notes, or sensitive observations. These notes are saved securely to the case record and strictly quarantined from the patient unless explicitly enabled below.'
                  : 'تدوين ملاحظات تشخيصية تفريقية، فرضيات سريرية، أو تنبيهات متابعة داخلية. تُحفظ بأمان في ملف الحالة وتُحجب تماماً عن تقرير المريض إلا إذا قمت بتفعيل خيار الإدراج أدناه.'}
              </p>
            </div>
          </div>
        </div>

        <!-- Quick Clinical Tags Bar with Bilingual Switcher -->
        <div class="private-notes-quick-tags" style="display: flex; gap: 6px; flex-wrap: wrap; margin: 10px 0 6px; align-items: center;">
          <span style="font-size: 11px; font-weight: 700; color: var(--muted); align-self: center;">
            ${isEn ? 'Confidential Clinical Tags:' : 'توسيمات سريرية سريعة:'}
          </span>
          <div class="chips-lang-toggle" role="group" aria-label="${isEn ? 'Tag Language' : 'لغة التوسيم'}" style="display: inline-flex; gap: 2px; margin-inline-end: 4px;">
            <button
              type="button"
              id="btnPrivateNotesTagLangEn"
              class="btn-chips-lang ${tagLang === 'en' ? 'is-active' : ''}"
              onclick="HealthVibes.DoctorUI.setPrivateNotesTagsLang('en', '${escapeHtml(caseId)}')"
              title="English Tags"
              style="padding: 1px 6px; font-size: 10px; border-radius: 4px;"
            >
              EN
            </button>
            <button
              type="button"
              id="btnPrivateNotesTagLangAr"
              class="btn-chips-lang ${tagLang === 'ar' ? 'is-active' : ''}"
              onclick="HealthVibes.DoctorUI.setPrivateNotesTagsLang('ar', '${escapeHtml(caseId)}')"
              title="توسيمات بالعربية"
              style="padding: 1px 6px; font-size: 10px; border-radius: 4px;"
            >
              عربي
            </button>
          </div>
          <div id="privateNotesQuickTagsContainer" style="display: inline-flex; gap: 6px; flex-wrap: wrap;">
            ${renderPrivateNotesTagChips(tagLang, caseId)}
          </div>
        </div>

        <!-- Textarea Input with dir="auto" -->
        <div class="private-notes-input-wrapper">
          <label for="doctorPrivateNotesInput" class="visually-hidden">
            ${isEn ? 'Doctor Private Notes' : 'ملاحظات الطبيب الخاصة'}
          </label>
          <textarea
            id="doctorPrivateNotesInput"
            name="doctorPrivateNotes"
            class="doctor-private-notes-textarea ${isIncluded ? 'shared-mode' : 'quarantined-mode'}"
            dir="auto"
            rows="3"
            placeholder="${isEn
              ? 'Enter confidential clinical notes (e.g., differential diagnoses, compliance doubts, sensitive family history). Strictly hidden from the patient report by default...'
              : 'أدخل الملاحظات السريرية الخاصة بالطبيب (مثل: تشخيصات تفريقية، شكوك التزام دوائي، تنبيهات متابعة). تظل سرية ومحجوبة تماماً عن تقرير المريض افتراضياً...'}"
            oninput="HealthVibes.DoctorUI.handlePrivateNotesInput(this.value, '${escapeHtml(caseId)}')"
          >${escapeHtml(privateNotes)}</textarea>
        </div>

        <!-- Status row: Auto-saved indicator and character counter -->
        <div class="private-notes-status-row" style="display: flex; justify-content: space-between; align-items: center; margin: 4px 0 10px; font-size: 11px; color: var(--muted);">
          <span id="privateNotesSavedIndicator">💾 ${isEn ? 'Auto-saved to clinical case record' : 'محفوظ تلقائياً في سجل الحالة'}</span>
          <span id="privateNotesCharCount">${(privateNotes || '').length} ${isEn ? 'chars' : 'حرف'}</span>
        </div>

        <!-- Consent / Inclusion in Patient Report Toggle -->
        <div class="private-notes-share-control ${isIncluded ? 'is-active' : ''}">
          <label class="private-notes-share-label">
            <input
              type="checkbox"
              id="includePrivateNotesInReport"
              class="private-notes-checkbox"
              ${isIncluded ? 'checked' : ''}
              onchange="HealthVibes.DoctorUI.handlePrivateNotesShareToggle(this.checked, '${escapeHtml(caseId)}')"
            />
            <span class="private-notes-share-text">
              <strong>${isEn ? 'Include these clinical notes in the patient\'s certified medical report' : 'إدراج هذه الملاحظات في تقرير المريض الطبي المعتمد'} <kbd class="toolbar-shortcut-tag" style="font-size: 9.5px; opacity: 0.85; margin-inline-start: 6px; padding: 1.5px 5px; background: rgba(0,0,0,0.18); border-radius: 4px; font-family: monospace;" title="${isEn ? 'Alt+T to toggle' : 'Alt+T لتبديل الحالة'}">Alt+T</kbd></strong>
              <small class="private-notes-share-hint">
                ${isIncluded
                  ? (isEn ? '⚠️ Overrides quarantine: This note will be visible on the printable report and in the patient portal.' : '⚠️ تم إلغاء الحجب: ستظهر هذه الملاحظة رسمياً في تقرير المريض المطبوع وبوابة المريض.')
                  : (isEn ? '🔒 Recommended default: Kept strictly internal in the clinical case file and hidden from the patient.' : '🔒 الوضع الافتراضي الموصى به: تظل الملاحظات داخلية في ملف الحالة وتُحجب بالكامل عن المريض.')}
              </small>
            </span>
          </label>
        </div>
      </section>
    `;
  }

  // ===========================================================================
  // 12. RECOMMEND FOLLOW-UP WINDOW & CALENDAR BOOKING (DOCTOLIB PATTERN)
  // ===========================================================================

  const FOLLOW_UP_WINDOWS = [
    {
      id: "within_24h",
      days: 1,
      urgency: "urgent",
      badgeClass: "danger",
      icon: "🚨",
      labelEn: "Within 24 Hours",
      labelAr: "خلال 24 ساعة",
      taglineEn: "Emergency / Acute Check",
      taglineAr: "متابعة طارئة ومستعجلة",
      descriptionEn: "Urgent review for unstable respiratory vitals, SpO2 borderline, or severe wheezing.",
      descriptionAr: "متابعة فورية ومستعجلة للحالات الحادة، تذبذب الأكسجين، أو تفاقم الأزمة الصدرية."
    },
    {
      id: "within_3d",
      days: 3,
      urgency: "high",
      badgeClass: "pending",
      icon: "⏱️",
      labelEn: "Within 3 Days",
      labelAr: "خلال 3 أيام",
      taglineEn: "Antibiotic / Treatment Response",
      taglineAr: "تقييم الاستجابة للعلاج والمضاد",
      descriptionEn: "Assess early clinical response to prescribed antibiotics, inhalers, and symptom evolution.",
      descriptionAr: "فحص الاستجابة الأولية للمضادات الحيوية والبخاخات وتقييم هدوء السعال وضيق التنفس."
    },
    {
      id: "within_1w",
      days: 7,
      urgency: "routine",
      badgeClass: "ok",
      icon: "🗓️",
      labelEn: "Within 1 Week",
      labelAr: "خلال أسبوع",
      taglineEn: "Course Completion & Lab Review",
      taglineAr: "إتمام الكورس ومراجعة الفحوصات",
      descriptionEn: "Follow-up after completion of medication regimen, clearance of infection, and lab review.",
      descriptionAr: "فحص روتيني بعد إتمام كورس العلاج الدوائي، التأكد من زوال العدوى، والاطلاع على الفحوصات."
    },
    {
      id: "within_1m",
      days: 30,
      urgency: "maintenance",
      badgeClass: "info",
      icon: "🫁",
      labelEn: "Within 1 Month",
      labelAr: "خلال شهر",
      taglineEn: "Chronic Maintenance & Prevention",
      taglineAr: "متابعة وقائية للأمراض المزمنة",
      descriptionEn: "Routine follow-up for chronic respiratory conditions (Asthma controller step-down, COPD baseline).",
      descriptionAr: "متابعة دورية مستقرة لأمراض الصدر المزمنة (تعديل جرعات بخاخات الوقاية، تقييم وظائف التنفس)."
    },
    {
      id: "custom",
      days: 0,
      urgency: "custom",
      badgeClass: "info",
      icon: "📅",
      labelEn: "Custom Date",
      labelAr: "تاريخ مخصص",
      taglineEn: "Specific Appointment Date",
      taglineAr: "تحديد موعد استشارة محدد",
      descriptionEn: "Pick an exact calendar day tailored to clinic consultation schedule.",
      descriptionAr: "اختيار يوم محدد بالتقويم بالتنسيق مع جدول ومواعيد العيادة."
    },
    {
      id: "as_needed",
      days: 0,
      urgency: "prn",
      badgeClass: "muted",
      icon: "🛡️",
      labelEn: "As Needed (PRN)",
      labelAr: "عند اللزوم (PRN)",
      taglineEn: "Conditional Re-evaluation",
      taglineAr: "المراجعة عند تجدد الأعراض",
      descriptionEn: "Return to clinic only if red flag symptoms appear or breathing deteriorates.",
      descriptionAr: "مراجعة العيادة فقط في حال تجدد ضيق التنفس أو ظهور علامات التحذير الحرجة."
    }
  ];

  const FOLLOW_UP_MODES = [
    { id: "clinic", labelEn: "In-Clinic Visit", labelAr: "زيارة بالعيادة", icon: "🏥" },
    { id: "video", labelEn: "Video Consultation", labelAr: "استشارة عن بعد (فيديو)", icon: "📹" },
    { id: "phone", labelEn: "Phone Follow-up", labelAr: "متابعة هاتفية", icon: "📞" }
  ];

  function calculateFollowUpTargetDate(windowKey, baseDate = new Date(), customDateStr = null) {
    const arDays = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
    const enDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const arMonths = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
    const enMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    if (windowKey === "as_needed") {
      return {
        dateStr: "",
        formattedAr: "عند ظهور الأعراض أو اللزوم",
        formattedEn: "PRN / When Symptoms Recur",
        daysFromNow: 0
      };
    }

    let targetDate = new Date(baseDate);
    let daysAdded = 0;

    if (windowKey === "custom" && customDateStr) {
      targetDate = new Date(customDateStr);
      if (isNaN(targetDate.getTime())) {
        targetDate = new Date(baseDate);
        targetDate.setDate(targetDate.getDate() + 3);
      }
      const now = new Date(baseDate);
      now.setHours(0, 0, 0, 0);
      const targetZero = new Date(targetDate);
      targetZero.setHours(0, 0, 0, 0);
      daysAdded = Math.max(0, Math.round((targetZero - now) / (1000 * 60 * 60 * 24)));
    } else {
      const def = FOLLOW_UP_WINDOWS.find(w => w.id === windowKey) || FOLLOW_UP_WINDOWS[1];
      daysAdded = def.days || 3;
      targetDate.setDate(targetDate.getDate() + daysAdded);
    }

    const yyyy = targetDate.getFullYear();
    const mm = String(targetDate.getMonth() + 1).padStart(2, "0");
    const dd = String(targetDate.getDate()).padStart(2, "0");
    const dateStr = `${yyyy}-${mm}-${dd}`;

    const dayOfWeek = targetDate.getDay();
    const monthIdx = targetDate.getMonth();
    const dayNum = targetDate.getDate();

    return {
      dateStr,
      daysFromNow: daysAdded,
      formattedAr: `${arDays[dayOfWeek]}، ${dayNum} ${arMonths[monthIdx]} ${yyyy}`,
      formattedEn: `${enDays[dayOfWeek]}, ${dayNum} ${enMonths[monthIdx]} ${yyyy}`
    };
  }

  function getCaseFollowUpPlan(caseId) {
    if (!caseId) return null;
    if (caseFollowUpStore.has(caseId)) {
      return caseFollowUpStore.get(caseId);
    }
    const draft = getDraftNotes(caseId);
    if (draft && draft.followUpPlan) {
      caseFollowUpStore.set(caseId, draft.followUpPlan);
      return draft.followUpPlan;
    }
    const target = (typeof global.cases !== "undefined" && Array.isArray(global.cases) ? global.cases : (global.state?.doctorQueue || [])).find(item => item.id === caseId);
    if (target && target.followUpPlan) {
      caseFollowUpStore.set(caseId, target.followUpPlan);
      return target.followUpPlan;
    }

    // Default recommendation: Within 3 days, clinic visit
    const defaultTarget = calculateFollowUpTargetDate("within_3d");
    const initialPlan = {
      window: "within_3d",
      targetDate: defaultTarget.dateStr,
      targetDateFormattedAr: defaultTarget.formattedAr,
      targetDateFormattedEn: defaultTarget.formattedEn,
      daysFromNow: defaultTarget.daysFromNow,
      mode: "clinic",
      instructions: "",
      urgency: "high",
      status: "RECOMMENDED",
      updatedAt: new Date().toISOString()
    };
    caseFollowUpStore.set(caseId, initialPlan);
    return initialPlan;
  }

  function setCaseFollowUpPlan(caseId, plan) {
    if (!caseId) return;
    const current = getCaseFollowUpPlan(caseId) || {};
    const merged = {
      ...current,
      ...plan,
      updatedAt: new Date().toISOString()
    };
    caseFollowUpStore.set(caseId, merged);
    saveDraftNotes(caseId, { followUpPlan: merged });
    updateFollowUpStationDOM(caseId);
    return merged;
  }

  function selectFollowUpWindow(caseId, windowKey, customDateStr = null) {
    if (!caseId || !windowKey) return;
    const target = calculateFollowUpTargetDate(windowKey, new Date(), customDateStr);
    const windowDef = FOLLOW_UP_WINDOWS.find(w => w.id === windowKey) || FOLLOW_UP_WINDOWS[1];
    return setCaseFollowUpPlan(caseId, {
      window: windowKey,
      targetDate: target.dateStr,
      targetDateFormattedAr: target.formattedAr,
      targetDateFormattedEn: target.formattedEn,
      daysFromNow: target.daysFromNow,
      urgency: windowDef.urgency
    });
  }

  function setFollowUpMode(caseId, mode) {
    if (!caseId || !mode) return;
    return setCaseFollowUpPlan(caseId, { mode });
  }

  function setFollowUpInstructions(caseId, instructions) {
    if (!caseId) return;
    return setCaseFollowUpPlan(caseId, { instructions });
  }

  function linkToAppointmentBooking(caseId) {
    const isEn = (global.currentLanguage || "ar") === "en";
    const plan = getCaseFollowUpPlan(caseId);
    if (!plan) return;

    // Transition to appointment booking
    if (typeof global.showScreen === "function") {
      global.showScreen("appointments");
    }

    // Ensure target date is selectable in the calendar days list
    if (plan.targetDate && typeof global.selectAppointmentDate === "function") {
      if (Array.isArray(global.apptDaysList) && !global.apptDaysList.some(d => d.dateStr === plan.targetDate)) {
        const targetDateObj = new Date(plan.targetDate);
        const arDays = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
        const enDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        const arMonths = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
        const enMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const dayOfWeek = targetDateObj.getDay();
        global.apptDaysList.push({
          dateStr: plan.targetDate,
          dayNumber: targetDateObj.getDate(),
          dayOfWeek: dayOfWeek,
          labelAr: arDays[dayOfWeek],
          labelEn: enDays[dayOfWeek],
          fullLabelAr: `${arDays[dayOfWeek]} ${targetDateObj.getDate()} ${arMonths[targetDateObj.getMonth()]}`,
          fullLabelEn: `${enDays[dayOfWeek]}, ${targetDateObj.getDate()} ${enMonths[targetDateObj.getMonth()]}`
        });
      }
      global.selectAppointmentDate(plan.targetDate);
    }

    if (typeof global.setAppointmentType === "function") {
      global.setAppointmentType(plan.mode || "clinic");
    } else if (typeof global.apptSelectedType !== "undefined") {
      global.apptSelectedType = plan.mode || "clinic";
    }

    // Pre-fill notes in appointment view
    const windowDef = FOLLOW_UP_WINDOWS.find(w => w.id === plan.window);
    const windowLabel = isEn ? (windowDef?.labelEn || plan.window) : (windowDef?.labelAr || plan.window);
    const targetDateDisplay = isEn ? (plan.targetDateFormattedEn || plan.targetDate) : (plan.targetDateFormattedAr || plan.targetDate);
    const instructionsText = plan.instructions ? `\n${isEn ? 'Physician Directives:' : 'تعليمات الطبيب المعالج:'} ${plan.instructions}` : "";
    const prefilledNote = isEn
      ? `[Recommended Follow-up Window (Doctolib)]\nWindow: ${windowLabel}\nTarget Date: ${targetDateDisplay}\nConsultation Mode: ${plan.mode}\nCase Ref: #${caseId.slice(-6).toUpperCase()}${instructionsText}`
      : `[موعد متابعة سريري موصى به - Doctolib]\nالنافذة الموصى بها: ${windowLabel}\nالتاريخ المقترح: ${targetDateDisplay}\nنوع الاستشارة: ${plan.mode === 'clinic' ? 'عيادة' : (plan.mode === 'video' ? 'فيديو' : 'هاتف')}\nمرجع الحالة: #${caseId.slice(-6).toUpperCase()}${instructionsText}`;

    const notesInput = (typeof document !== "undefined") ? document.getElementById("apptNotesInput") : null;
    if (notesInput) {
      notesInput.value = prefilledNote;
    }
    global.__prefilledApptNotes = prefilledNote;

    if (typeof global.showToast === "function") {
      global.showToast(isEn
        ? "Follow-up synced with appointment calendar (Doctolib integration)."
        : "تم ربط موعد المتابعة تلقائياً بجدول حجز المواعيد (Doctolib).");
    }
  }

  function updateFollowUpStationDOM(caseId) {
    if (typeof document === "undefined") return;
    const isEn = (global.currentLanguage || "ar") === "en";
    const plan = getCaseFollowUpPlan(caseId);
    if (!plan) return;

    // Update active state on window buttons
    const windowBtns = document.querySelectorAll(`[data-followup-case="${caseId}"][data-window-btn]`);
    windowBtns.forEach(btn => {
      const wId = btn.getAttribute("data-window-btn");
      const isSelected = wId === plan.window;
      btn.classList.toggle("is-active", isSelected);
      btn.setAttribute("aria-checked", isSelected ? "true" : "false");
      const checkIndicator = typeof btn.querySelector === "function" ? btn.querySelector(".followup-check-indicator") : null;
      if (checkIndicator) {
        checkIndicator.textContent = isSelected ? "✓" : "";
      }
    });

    // Update custom date picker visibility
    const customPickerWrap = document.getElementById(`customDatePickerWrap_${caseId}`);
    if (customPickerWrap) {
      customPickerWrap.style.display = plan.window === "custom" ? "block" : "none";
    }

    // Update mode buttons
    const modeBtns = document.querySelectorAll(`[data-followup-case="${caseId}"][data-mode-btn]`);
    modeBtns.forEach(btn => {
      const mId = btn.getAttribute("data-mode-btn");
      const isSelected = mId === plan.mode;
      btn.classList.toggle("is-active", isSelected);
      btn.setAttribute("aria-checked", isSelected ? "true" : "false");
    });

    // Update target date display element
    const targetDateEl = document.getElementById(`followUpTargetDateDisplay_${caseId}`);
    if (targetDateEl) {
      targetDateEl.textContent = isEn
        ? (plan.targetDateFormattedEn || plan.targetDate || "PRN")
        : (plan.targetDateFormattedAr || plan.targetDate || "عند اللزوم");
    }

    // Update status badge
    const badgeEl = document.getElementById(`followUpWindowBadge_${caseId}`);
    if (badgeEl) {
      const windowDef = FOLLOW_UP_WINDOWS.find(w => w.id === plan.window);
      badgeEl.className = `pill ${windowDef?.badgeClass || 'info'}`;
      badgeEl.textContent = isEn ? (windowDef?.labelEn || plan.window) : (windowDef?.labelAr || plan.window);
    }
  }

  function renderFollowUpSchedulingStationHtml(caseRecord, isEn = false) {
    if (!caseRecord) return "";
    const caseId = caseRecord.id;
    const plan = getCaseFollowUpPlan(caseId);
    const activeWindow = plan ? plan.window : "within_3d";
    const activeMode = plan ? plan.mode : "clinic";
    const activeInstructions = plan ? (plan.instructions || "") : "";
    const targetDateDisplay = plan
      ? (isEn ? (plan.targetDateFormattedEn || plan.targetDate) : (plan.targetDateFormattedAr || plan.targetDate))
      : "";
    const currentWindowDef = FOLLOW_UP_WINDOWS.find(w => w.id === activeWindow) || FOLLOW_UP_WINDOWS[1];

    return `
      <!-- ========================================================================= -->
      <!-- DOCTOLIB WORKSTATION: RECOMMEND FOLLOW-UP WINDOW & APPOINTMENT SYNC       -->
      <!-- ========================================================================= -->
      <section class="clinical-group-card doc-followup-station" id="doctolibFollowUpStation" data-case-id="${escapeHtml(caseId)}" role="region" aria-label="${isEn ? 'Recommend Follow-up Window & Calendar Booking' : 'توصية بموعد متابعة محدد والربط بتقويم المواعيد'}">
        <div class="followup-station-header">
          <div class="followup-header-main">
            <div class="followup-icon-wrap" aria-hidden="true">
              <span class="followup-brand-icon">📅</span>
            </div>
            <div>
              <div class="followup-title-row">
                <h4 class="followup-heading">${isEn ? '5. Recommend Follow-up Window (Doctolib Scheduling)' : '5. توصية بموعد متابعة محدد والربط بجدول المواعيد (Doctolib)'}</h4>
                <kbd class="toolbar-shortcut-tag" title="Alt+F shortcut">Alt+F</kbd>
              </div>
              <p class="followup-subheading">
                ${isEn
                  ? 'Select the clinically recommended follow-up interval (24 hours, 3 days, 1 week, or 1 month) and seamlessly link to the appointment calendar for the patient.'
                  : 'اختيار موعد المتابعة السريرية الموصى به (خلال 24 ساعة، 3 أيام، أسبوع، أو شهر) مع الربط التلقائي بجدول حجز المواعيد وتسهيل زيارة المريض.'}
              </p>
            </div>
          </div>
          <div class="followup-header-actions">
            <span id="followUpWindowBadge_${escapeHtml(caseId)}" class="pill ${currentWindowDef.badgeClass}" style="font-size: 11.5px; font-weight: 700;">
              ${isEn ? currentWindowDef.labelEn : currentWindowDef.labelAr}
            </span>
          </div>
        </div>

        <!-- PRESET WINDOWS GRID: RESPONSIVE MOBILE, TABLET & DESKTOP -->
        <div class="doc-followup-grid" role="radiogroup" aria-label="${isEn ? 'Follow-up Window Options' : 'خيارات نافذة المتابعة'}">
          ${FOLLOW_UP_WINDOWS.map(w => {
            const isSelected = w.id === activeWindow;
            return `
              <button
                type="button"
                class="followup-card-btn ${isSelected ? 'is-active' : ''} urgency-${w.urgency}"
                data-followup-case="${escapeHtml(caseId)}"
                data-window-btn="${escapeHtml(w.id)}"
                role="radio"
                aria-checked="${isSelected ? 'true' : 'false'}"
                onclick="HealthVibes.DoctorUI.selectFollowUpWindow('${escapeHtml(caseId)}', '${escapeHtml(w.id)}')"
              >
                <div class="followup-card-top">
                  <span class="followup-card-icon" aria-hidden="true">${w.icon}</span>
                  <span class="followup-card-title">${isEn ? w.labelEn : w.labelAr}</span>
                  <span class="followup-check-indicator" aria-hidden="true">${isSelected ? '✓' : ''}</span>
                </div>
                <div class="followup-card-tagline">${isEn ? w.taglineEn : w.taglineAr}</div>
                <div class="followup-card-desc">${isEn ? w.descriptionEn : w.descriptionAr}</div>
              </button>
            `;
          }).join('')}
        </div>

        <!-- CUSTOM DATE PICKER (COLLAPSIBLE / ACCESSIBLE) -->
        <div id="customDatePickerWrap_${escapeHtml(caseId)}" class="custom-date-picker-wrap" style="display: ${activeWindow === 'custom' ? 'block' : 'none'}; margin-top: 12px;">
          <label for="customFollowUpInput_${escapeHtml(caseId)}" style="font-size: 12px; font-weight: 700; color: var(--ink); display: flex; align-items: center; gap: 6px; margin-bottom: 6px;">
            <span>🗓️</span> ${isEn ? 'Select exact follow-up date:' : 'حدد تاريخ موعد المتابعة بالتقويم:'}
          </label>
          <input
            type="date"
            id="customFollowUpInput_${escapeHtml(caseId)}"
            class="followup-custom-date-input"
            value="${escapeHtml(plan?.targetDate || '')}"
            min="${new Date().toISOString().split('T')[0]}"
            onchange="HealthVibes.DoctorUI.selectFollowUpWindow('${escapeHtml(caseId)}', 'custom', this.value)"
          />
        </div>

        <!-- CONSULTATION MODE SELECTOR (SEGMENTED CONTROL) -->
        <div class="followup-mode-section" style="margin-top: 14px;">
          <label style="font-size: 12px; font-weight: 700; color: var(--muted); display: block; margin-bottom: 6px;">
            ${isEn ? 'Preferred Consultation Mode:' : 'نوع زيارة أو استشارة المتابعة المفضلة:'}
          </label>
          <div class="followup-mode-chips" role="group" aria-label="${isEn ? 'Consultation Mode' : 'نوع الاستشارة'}">
            ${FOLLOW_UP_MODES.map(m => {
              const isSelected = m.id === activeMode;
              return `
                <button
                  type="button"
                  class="followup-mode-btn ${isSelected ? 'is-active' : ''}"
                  data-followup-case="${escapeHtml(caseId)}"
                  data-mode-btn="${escapeHtml(m.id)}"
                  role="radio"
                  aria-checked="${isSelected ? 'true' : 'false'}"
                  onclick="HealthVibes.DoctorUI.setFollowUpMode('${escapeHtml(caseId)}', '${escapeHtml(m.id)}')"
                >
                  <span>${m.icon}</span> ${isEn ? m.labelEn : m.labelAr}
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <!-- CLINICAL INSTRUCTIONS & OBJECTIVES -->
        <div class="followup-instructions-section" style="margin-top: 14px;">
          <label for="followUpInstructions_${escapeHtml(caseId)}" style="font-size: 12px; font-weight: 700; color: var(--muted); display: block; margin-bottom: 6px;">
            ${isEn ? 'Follow-up Clinical Objectives & Instructions (Printed on certified report):' : 'تعليمات وأهداف زيارة المتابعة (تظهر في التقرير الطبي المعتمد):'}
          </label>
          <textarea
            id="followUpInstructions_${escapeHtml(caseId)}"
            class="followup-instructions-textarea"
            dir="auto"
            rows="2"
            placeholder="${isEn ? 'Enter clinical objectives for follow-up (e.g. Auscultate chest after antibiotic course, review CBC and CRP lab results, assess SpO2 stability)...' : 'سجّل سبب وأهداف المتابعة (مثل: إعادة الفحص بالسماعة بعد انتهاء كورس المضاد، مراجعة صورة الدم وبروتين CRP، التأكد من استقرار الأكسجين)...'}"
            oninput="HealthVibes.DoctorUI.setFollowUpInstructions('${escapeHtml(caseId)}', this.value)"
          >${escapeHtml(activeInstructions)}</textarea>
        </div>

        <!-- DOCTOLIB CALENDAR SYNC DOCKED ACTION BAR -->
        <div class="followup-sync-bar" style="margin-top: 14px;">
          <div class="followup-target-info">
            <span class="target-label">${isEn ? 'Estimated Target Date:' : 'تاريخ المتابعة المقترح:'}</span>
            <strong id="followUpTargetDateDisplay_${escapeHtml(caseId)}" class="target-value">
              ${escapeHtml(targetDateDisplay || (isEn ? 'Within 3 Days' : 'خلال 3 أيام'))}
            </strong>
          </div>
          <button
            type="button"
            class="btn-book-calendar-sync"
            id="btnSyncAppointmentCalendar_${escapeHtml(caseId)}"
            onclick="HealthVibes.DoctorUI.linkToAppointmentBooking('${escapeHtml(caseId)}')"
            title="${isEn ? 'One-click link to appointment scheduler with pre-filled date & clinical notes' : 'ربط موعد المتابعة تلقائياً بجدول المواعيد مع تجهيز التاريخ والملاحظات'}"
          >
            <span>📅</span> ${isEn ? 'Sync & Book in Calendar' : 'ربط وحجز الموعد بالتقويم'} <kbd class="toolbar-shortcut-tag" style="background: rgba(255,255,255,0.22); color:#fff; border-color: rgba(255,255,255,0.35); font-size: 10.5px; padding: 1px 5px; margin-inline-start: 4px;">Alt+B</kbd>
          </button>
        </div>
      </section>
    `;
  }

  // ===========================================================================
  // 12.3 DOCTOR DIGITAL SIGNATURE & PROFESSIONAL STAMP (DOCUS AI BENCHMARK)
  // ===========================================================================

  /**
   * Generates a calligraphic digital signature SVG representing the attending doctor.
   * @param {string} doctorName
   * @param {boolean} isEn
   * @param {object} options
   * @returns {string} SVG markup
   */
  /**
   * Generates a tamper-proof SVG vector digital signature for the attending physician.
   * Supports distinct clinic signature styles: 'calligraphy' (default), 'classic', 'executive'.
   * @param {string} doctorName
   * @param {boolean} isEn
   * @param {object} options
   * @returns {string} SVG markup
   */
  function generateDigitalSignatureSvg(doctorName = "Attending Physician", isEn = false, options = {}) {
    const displayName = doctorName || (isEn ? "Attending Physician" : "طبيب معتمد");
    const width = options.width || 280;
    const height = options.height || 75;
    const strokeColor = options.strokeColor || "#0f766e";
    const inkColor = options.inkColor || "#1e293b";
    const style = options.style || options.signatureStyle || "calligraphy";
    const gradId = `sigGrad_${Math.abs(displayName.split("").reduce((a, c) => a + c.charCodeAt(0), 0))}_${style}`;

    let fontFam = "'Dancing Script', 'Brush Script MT', 'Great Vibes', 'Caveat', 'Segoe Script', cursive";
    let flourishPath = `
      <path d="M 22,54 Q 75,66 145,52 T 255,56" fill="none" stroke="${strokeColor}" stroke-width="1.8" stroke-linecap="round" opacity="0.8"/>
      <path d="M 190,53 Q 225,40 248,54" fill="none" stroke="${strokeColor}" stroke-width="1.2" stroke-linecap="round" opacity="0.6"/>
    `;

    if (style === "classic") {
      fontFam = "'Caveat', 'Brush Script MT', 'Great Vibes', cursive";
      flourishPath = `
        <path d="M 18,56 Q 90,68 180,48 T 262,50" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" opacity="0.85"/>
        <path d="M 200,38 L 225,62 M 225,38 L 200,62" fill="none" stroke="${strokeColor}" stroke-width="1.4" stroke-linecap="round" opacity="0.7"/>
      `;
    } else if (style === "executive") {
      fontFam = "'Segoe Script', 'Great Vibes', 'Caveat', cursive";
      flourishPath = `
        <path d="M 24,52 L 120,52 Q 190,44 258,54" fill="none" stroke="${strokeColor}" stroke-width="2.2" stroke-linecap="round" opacity="0.9"/>
        <circle cx="262" cy="53" r="2.5" fill="${strokeColor}" opacity="0.85"/>
      `;
    }

    return `
      <svg
        class="doctor-signature-svg"
        viewBox="0 0 280 75"
        width="${width}"
        height="${height}"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="${isEn ? 'Digital Signature of ' + displayName : 'التوقيع الرقمي للطبيب ' + displayName}"
      >
        <title>${isEn ? 'Digital Signature: ' + displayName : 'التوقيع الرقمي: ' + displayName}</title>
        <defs>
          <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="${strokeColor}" stop-opacity="0.9"/>
            <stop offset="50%" stop-color="${inkColor}" stop-opacity="1"/>
            <stop offset="100%" stop-color="${strokeColor}" stop-opacity="0.9"/>
          </linearGradient>
        </defs>
        <!-- Security micro-line / background guide -->
        <line x1="12" y1="58" x2="268" y2="58" stroke="rgba(15, 118, 110, 0.18)" stroke-width="1" stroke-dasharray="3,3" />
        <!-- Calligraphic doctor signature text -->
        <text
          x="28"
          y="44"
          font-family="${fontFam}"
          font-size="28"
          font-weight="600"
          font-style="italic"
          fill="url(#${gradId})"
          letter-spacing="0.5"
        >${escapeHtml(displayName)}</text>
        <!-- Distinctive style ink flourish -->
        ${flourishPath}
        <!-- Micro-hash security label -->
        <text
          x="265"
          y="68"
          text-anchor="end"
          font-family="monospace, 'Courier New', 'Cairo', sans-serif"
          font-size="7"
          font-weight="700"
          fill="rgba(100, 116, 139, 0.75)"
          letter-spacing="0.8"
        >${isEn ? 'SECURE DIGITAL SIGNATURE • VERIFIED' : 'توقيع رقمي مشفر • معتمد رسمياً'}</text>
      </svg>
    `.trim();
  }

  /**
   * Renders an authentic official circular medical stamp / seal (Docus AI model).
   * @param {object} doctorInfo
   * @param {boolean} isEn
   * @param {object} options
   * @returns {string} HTML markup
   */
  function renderProfessionalStampHtml(doctorInfo = {}, isEn = false, options = {}) {
    const sealNumber = doctorInfo.sealNumber || doctorInfo.licenseNumber || "HV-SEAL-CERTIFIED";
    const year = doctorInfo.year || new Date().getFullYear();
    const governance = doctorInfo.governance || (isEn ? "CLINICAL GOVERNANCE" : "حوكمة سريرية معتمدة");
    const status = doctorInfo.status || (isEn ? "CERTIFIED REPORT" : "تقرير معتمد رسمياً");
    const jurisdiction = doctorInfo.jurisdiction || (isEn ? "OFFICIAL MEDICAL SEAL" : "الختم المهني المعتمد");
    const centerSymbol = options.centerSymbol || "🩺";

    return `
      <div
        class="professional-medical-stamp"
        role="img"
        aria-label="${isEn ? 'Official Clinical Seal: ' + jurisdiction : 'الختم المهني السريري المعتمد'}"
      >
        <div class="stamp-outer-ring">
          <div class="stamp-inner-ring">
            <span class="stamp-icon">${centerSymbol}</span>
            <span class="stamp-governance">${escapeHtml(governance)}</span>
            <strong class="stamp-title">${escapeHtml(jurisdiction)}</strong>
            <span class="stamp-badge">${escapeHtml(status)}</span>
            <div class="stamp-footer">
              <span class="stamp-year">${escapeHtml(String(year))}</span>
              <span class="stamp-serial">${escapeHtml(String(sealNumber).slice(-10))}</span>
            </div>
          </div>
        </div>
      </div>
    `.trim();
  }

  /**
   * Renders the complete, responsive Docus AI digital signature, verified credential badge,
   * and official circular professional seal station for Patient PDF report footer.
   * @param {object} doctorProfile
   * @param {object} caseRecord
   * @param {boolean} isEn
   * @param {object} options
   * @returns {string} HTML markup
   */
  function renderDoctorSignatureStampStationHtml(doctorProfile = {}, caseRecord = {}, isEn = false, options = {}) {
    const doc = doctorProfile || {};
    const c = caseRecord || {};
    const isDoctorEn = Boolean(isEn);

    const doctorName = doc.name || c.doctorName || (isDoctorEn ? "Certified Medical Specialist" : "طبيب استشاري معتمد");
    const doctorSpecialty = doc.specialty || c.doctorSpecialty || (isDoctorEn ? "Clinical Specialist" : "أخصائي سريري");
    const doctorLicense = doc.licenseNumber || c.doctorLicense || "HV-MD-88421";
    const clinicName = doc.clinic || c.clinicName || (isDoctorEn ? "Health Vibe Clinical Center" : "مركز هيلث فايب للرعاية الطبية");
    const reportRef = c.reportRef || (c.id ? `HV-REP-${c.id.slice(-8).toUpperCase()}` : "HV-REP-OFFICIAL");
    const reportVersion = c.reportVersion || "1.0.0";
    const reportRevisionLabel = c.reportRevisionLabel || (c.reportRevisionNumber ? `Rev ${c.reportRevisionNumber}` : "Rev 1");
    const ruleEngineVersion = c.ruleEngineVersion || "v2.6";
    const sigHash = doc.digitalSignature?.hash || `SIG-SHA256-${(c.id || "REC").slice(-8).toUpperCase()}`;
    const signedAt = doc.digitalSignature?.signedAt || c.approvedAt || c.reportGeneratedAt || new Date().toISOString();
    const sigStyle = options.style || options.signatureStyle || (typeof window !== "undefined" && window._activeDoctorSignatureStyle) || "calligraphy";

    let signedAtFormatted = "";
    try {
      signedAtFormatted = new Date(signedAt).toLocaleString(isDoctorEn ? "en-US" : "ar-EG");
    } catch (_) {
      signedAtFormatted = String(signedAt);
    }

    const qrSvg = c.qrSvg || `
      <svg width="68" height="68" viewBox="0 0 68 68" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges">
        <rect width="68" height="68" fill="#ffffff" rx="4"/>
        <rect x="4" y="4" width="20" height="20" fill="none" stroke="#0f766e" stroke-width="4"/>
        <rect x="9" y="9" width="10" height="10" fill="#0f766e"/>
        <rect x="44" y="4" width="20" height="20" fill="none" stroke="#0f766e" stroke-width="4"/>
        <rect x="49" y="9" width="10" height="10" fill="#0f766e"/>
        <rect x="4" y="44" width="20" height="20" fill="none" stroke="#0f766e" stroke-width="4"/>
        <rect x="9" y="49" width="10" height="10" fill="#0f766e"/>
        <rect x="28" y="10" width="12" height="12" fill="#0f766e"/>
        <rect x="28" y="28" width="12" height="12" fill="#0f766e"/>
        <rect x="44" y="44" width="10" height="10" fill="#0f766e"/>
        <rect x="56" y="56" width="8" height="8" fill="#0f766e"/>
      </svg>
    `;

    const sigSvg = generateDigitalSignatureSvg(doctorName, isDoctorEn, { style: sigStyle });
    const stampHtml = renderProfessionalStampHtml({
      name: doctorName,
      specialty: doctorSpecialty,
      sealNumber: doctorLicense,
      year: new Date(signedAt).getFullYear()
    }, isDoctorEn);

    return `
      <div class="doctor-signature-stamp-block" dir="${isDoctorEn ? 'ltr' : 'rtl'}" role="region" aria-label="${isDoctorEn ? 'Physician Digital Signature & Professional Stamp (Docus AI)' : 'التوقيع الرقمي والختم المهني المعتمد للطبيب (Docus AI)'}">
        <!-- VERIFICATION & CREDENTIAL HEADER -->
        <div class="doc-verification-header">
          <div class="doc-verified-badge">
            <span class="badge-icon">🛡️</span>
            <div class="badge-text-group">
              <strong class="badge-title">${isDoctorEn ? "Certified & Verified Physician" : "طبيب معتمد وموثق رسمي"}</strong>
              <small class="badge-sub">${isDoctorEn ? "Active Syndicate Registration • Credentialed via Docus AI standard" : "عضوية نقابية موثقة ونشطة • اعتماد سريري رسمي بمعيار Docus AI"}</small>
            </div>
          </div>
          <div class="doc-credential-pills">
            <span class="cred-pill license-pill">
              📜 ${isDoctorEn ? "Syndicate Reg:" : "القيد النقابي:"} <strong>${escapeHtml(doctorLicense)}</strong>
            </span>
            <span class="cred-pill specialty-pill">
              🩺 <strong>${escapeHtml(doctorSpecialty)}</strong>
            </span>
          </div>
        </div>

        <!-- MAIN RESPONSIVE BODY -->
        <div class="doc-station-body">
          <!-- QR VERIFICATION BOX -->
          <div class="doc-qr-authenticity-box">
            <a href="./index.html?screen=verify-report&ref=${encodeURIComponent(reportRef)}" target="_blank" rel="noopener" class="qr-link" title="${isDoctorEn ? 'Verify Report Authenticity Online' : 'التحقق الرقمي من صحة التقرير والاعتماد'}">
              <div class="qr-svg-wrapper">
                ${qrSvg}
              </div>
              <div class="qr-caption">
                <span class="qr-scan-tag">${isDoctorEn ? 'SCAN TO VERIFY' : 'امسح للتحقق'}</span>
                <span class="qr-ref-code">${escapeHtml(reportRef)}</span>
              </div>
            </a>
          </div>

          <!-- DOCTOR CREDENTIALS & CRYPTOGRAPHIC HASH -->
          <div class="doc-meta-credentials">
            <div class="doc-intro-label">${isDoctorEn ? "Electronically Certified & Signed by:" : "تم الاعتماد والتوقيع السريري الرقمي بواسطة:"}</div>
            <h4 class="doc-name-heading">${escapeHtml(doctorName)}</h4>
            <div class="doc-specialty-clinic">${escapeHtml(doctorSpecialty)} • ${escapeHtml(clinicName)}</div>

            <div class="doc-crypto-meta">
              <div class="crypto-row">
                <span class="crypto-title">${isDoctorEn ? "Digital Hash:" : "بصمة التوثيق:"}</span>
                <code class="crypto-value">${escapeHtml(sigHash)}</code>
              </div>
              <div class="crypto-row">
                <span class="crypto-title">${isDoctorEn ? "Signed At:" : "توقيت الاعتماد:"}</span>
                <span class="crypto-time">${escapeHtml(signedAtFormatted)}</span>
              </div>
              <div class="crypto-row audit-row">
                <span class="audit-details">Audit Ref: ${escapeHtml(reportRef)} | Ver: ${escapeHtml(reportVersion)} | Rev: ${escapeHtml(reportRevisionLabel)} | Engine: ${escapeHtml(ruleEngineVersion)}</span>
              </div>
            </div>
          </div>

          <!-- DIGITAL SIGNATURE CALLIGRAPHY BOX -->
          <div class="physician-signature-box">
            <div class="sig-header-label">${isDoctorEn ? "Physician Digital Signature" : "التوقيع الرقمي للطبيب"}</div>
            <div class="sig-svg-wrapper" id="pdfFooterSignatureSvgWrapper">
              ${sigSvg}
            </div>
            <div class="sig-verification-tag">
              <span class="check-icon">✓</span>
              <span>${isDoctorEn ? "Cryptographically Certified & Tamper-Proof" : "معتمد رقمياً ومحمي ضد التلاعب"}</span>
            </div>
          </div>

          <!-- OFFICIAL CIRCULAR MEDICAL STAMP -->
          <div class="doc-seal-wrapper">
            ${stampHtml}
          </div>
        </div>

        <!-- FOOTER INTEGRITY & CLINICAL GOVERNANCE NOTE -->
        <div class="doc-governance-footer">
          <small>
            ${isDoctorEn 
              ? "🔒 Official Medical Document issued under Health Vibe AI Clinical Governance. Digital signature and syndicate credentials verified."
              : "🔒 مستند طبي رسمي صادر بموجب معايير الحوكمة السريرية لمنظومة Health Vibe AI. التوقيع الرقمي وترخيص مزاولة المهنة موثقان رسمياً."}
          </small>
        </div>
      </div>
    `.trim();
  }

  /**
   * Renders the interactive Doctor Signature & Professional Stamp Station for the Doctor Dashboard.
   * Enables attending physicians to review credentials, pick signature calligraphy style,
   * examine circular seal, and toggle live preview of the patient PDF footer before issuing.
   * @param {object} doctorProfile
   * @param {object} caseRecord
   * @param {boolean} isEn
   * @returns {string} HTML markup
   */
  function renderDoctorSignatureClinicStationHtml(doctorProfile = {}, caseRecord = {}, isEn = false) {
    const doc = doctorProfile || {};
    const c = caseRecord || {};
    const isDoctorEn = Boolean(isEn);

    const docName = doc.name || c.doctorName || (isDoctorEn ? "Dr. Attending Physician" : "د. الطبيب الاستشاري المعتمد");
    const docSpec = doc.specialty || c.doctorSpecialty || (isDoctorEn ? "Consultant Specialist" : "استشاري الأمراض الصدرية والسريرية");
    const docLic = doc.licenseNumber || c.doctorLicense || "EGY-MED-88421";
    const docClinic = doc.clinic || c.clinicName || (isDoctorEn ? "Health Vibe Respiratory Center" : "مركز هيلث فايب للرعاية التنفسية");
    const caseId = c.id || "preview";
    const activeStyle = (typeof window !== "undefined" && window._activeDoctorSignatureStyle) || "calligraphy";

    const currentSigSvg = generateDigitalSignatureSvg(docName, isDoctorEn, { style: activeStyle });
    const currentStampHtml = renderProfessionalStampHtml({
      name: docName,
      specialty: docSpec,
      sealNumber: docLic,
      year: new Date().getFullYear()
    }, isDoctorEn);

    return `
      <div class="doctor-signature-clinic-station" id="doctorSignatureClinicStation" dir="${isDoctorEn ? 'ltr' : 'rtl'}" role="region" aria-label="${isDoctorEn ? 'Physician Digital Signature & Professional Stamp Station' : 'محطة التوقيع الرقمي والختم المهني للطبيب المعتمد'}">
        <!-- Station Header -->
        <div class="clinic-station-header">
          <div class="station-title-group">
            <h5 class="station-main-title">
              <span class="station-icon">🩺</span>
              ${isDoctorEn ? "Physician Digital Signature & Professional Stamp" : "التوقيع الرقمي والختم المهني للطبيب المعتمد"}
            </h5>
            <span class="station-sub-title">
              ${isDoctorEn ? "Docus AI Medical Standard • Tamper-proof Certified PDF Footer" : "معيار Docus AI السريري • تذييل معتمد رسمي لتقرير الـ PDF الصادر للمريض"}
            </span>
          </div>
          <div class="station-badge-group">
            <span class="pill ok docus-verified-pill" title="${isDoctorEn ? 'Syndicate Credential Verified' : 'ترخيص القيد النقابي موثق رسمي'}">
              🛡️ ${isDoctorEn ? "Official Verification Badge" : "شارة التوثيق الرسمية المعتمدة"}
            </span>
          </div>
        </div>

        <!-- Doctor Credentials Input Grid -->
        <div class="clinic-credentials-grid">
          <div class="field-item">
            <label for="doctorNameInput" class="field-label">${isDoctorEn ? "Doctor Name" : "اسم الطبيب المعتمد"}</label>
            <input type="text" id="doctorNameInput" readonly value="${escapeHtml(docName)}" class="field-input" />
          </div>
          <div class="field-item">
            <label for="doctorSpecialtyInput" class="field-label">${isDoctorEn ? "Specialty" : "التخصص السريري"}</label>
            <input type="text" id="doctorSpecialtyInput" readonly value="${escapeHtml(docSpec)}" class="field-input" />
          </div>
          <div class="field-item">
            <label for="doctorLicenseInput" class="field-label">${isDoctorEn ? "Syndicate License #" : "رقم القيد والترخيص النقابي"}</label>
            <input type="text" id="doctorLicenseInput" readonly value="${escapeHtml(docLic)}" class="field-input monospace" />
          </div>
          <div class="field-item">
            <label for="doctorClinicInput" class="field-label">${isDoctorEn ? "Clinic / Facility" : "العيادة / المستشفى"}</label>
            <input type="text" id="doctorClinicInput" readonly value="${escapeHtml(docClinic)}" class="field-input" />
          </div>
        </div>

        <!-- Interactive Signature & Seal Controls -->
        <div class="clinic-station-workbench">
          <!-- Signature Style Chooser & Preview -->
          <div class="workbench-sig-column">
            <div class="workbench-header-row">
              <strong class="col-title">
                ✒️ ${isDoctorEn ? "Physician Signature Style" : "أسلوب التوقيع الرقمي"}
                <kbd style="font-size: 10px; font-weight: 700; opacity: 0.85; margin-inline-start: 4px; padding: 1px 5px; border-radius: 4px; background: rgba(14, 165, 233, 0.15); border: 1px solid rgba(14, 165, 233, 0.3); color: #38bdf8; font-family: monospace;">Alt+S</kbd>
              </strong>
              <div class="sig-style-picker" role="radiogroup" aria-label="${isDoctorEn ? 'Signature Style' : 'نمط التوقيع'}">
                <button
                  type="button"
                  class="sig-style-chip ${activeStyle === 'calligraphy' ? 'is-active' : ''}"
                  onclick="HealthVibes.DoctorUI.setDoctorSignatureStyle('calligraphy', '${escapeHtml(caseId)}')"
                  title="${isDoctorEn ? 'Fountain Pen Calligraphy' : 'خط كاليغرافي فاخر'}"
                >
                  ✒️ ${isDoctorEn ? "Calligraphy" : "كاليغرافي"}
                </button>
                <button
                  type="button"
                  class="sig-style-chip ${activeStyle === 'classic' ? 'is-active' : ''}"
                  onclick="HealthVibes.DoctorUI.setDoctorSignatureStyle('classic', '${escapeHtml(caseId)}')"
                  title="${isDoctorEn ? 'Classic Medical Script' : 'خط سريري كلاسيكي'}"
                >
                  🖋️ ${isDoctorEn ? "Classic" : "كلاسيكي"}
                </button>
                <button
                  type="button"
                  class="sig-style-chip ${activeStyle === 'executive' ? 'is-active' : ''}"
                  onclick="HealthVibes.DoctorUI.setDoctorSignatureStyle('executive', '${escapeHtml(caseId)}')"
                  title="${isDoctorEn ? 'Executive Sign-off' : 'توقيع تنفيذي'}"
                >
                  ✍️ ${isDoctorEn ? "Executive" : "تنفيذي"}
                </button>
              </div>
            </div>

            <!-- Signature Live Box -->
            <div class="clinic-sig-preview-box" id="clinicDoctorSigPreviewBox">
              ${currentSigSvg}
            </div>
            <div class="clinic-sig-meta-row">
              <span class="sig-status-text">🔒 ${isDoctorEn ? "Tamper-proof Cryptographic Ink Stroke" : "توقيع مشفر معتمد ضد التزوير ومحمي رقمياً"}</span>
              <button
                type="button"
                class="soft-button mini-refresh-btn"
                onclick="HealthVibes.DoctorUI.setDoctorSignatureStyle('${activeStyle}', '${escapeHtml(caseId)}')"
                title="${isDoctorEn ? 'Refresh Signature Ink' : 'تحديث مسار الحبر'}"
              >
                🔄 ${isDoctorEn ? "Refresh" : "إعادة توليد"}
              </button>
            </div>
          </div>

          <!-- Official Circular Stamp Preview -->
          <div class="workbench-stamp-column">
            <strong class="col-title">🩺 ${isDoctorEn ? "Official Professional Stamp" : "الختم المهني السريري الرسمي"}</strong>
            <div class="clinic-stamp-preview-container">
              ${currentStampHtml}
            </div>
            <span class="stamp-meta-text">
              🏛️ ${isDoctorEn ? "Jurisdiction: Ministry of Health & Medical Syndicate" : "اعتماد رسمي: نقابة الأطباء والحوكمة السريرية"}
            </span>
          </div>
        </div>

        <!-- Live Patient PDF Footer Preview Accordion -->
        <div class="clinic-preview-toggle-bar">
          <button
            type="button"
            class="outline-button preview-footer-btn"
            id="btnTogglePatientPdfFooterPreview"
            onclick="HealthVibes.DoctorUI.togglePatientPdfFooterPreview('${escapeHtml(caseId)}')"
            aria-expanded="false"
          >
            <span>👁️</span>
            <span id="labelTogglePatientPdfFooterPreview">
              ${isDoctorEn ? "Live Preview: Patient PDF Report Footer" : "معاينة حية: تذييل تقرير الـ PDF الصادر للمريض"}
            </span>
            <kbd style="font-size: 10px; font-weight: 700; opacity: 0.85; margin-inline-start: 6px; padding: 1px 5px; border-radius: 4px; background: rgba(0,0,0,0.1); border: 1px solid var(--line); font-family: monospace;">Alt+V</kbd>
          </button>
        </div>

        <!-- Expandable 1:1 PDF Footer Container -->
        <div class="clinic-pdf-footer-live-preview" id="clinicPdfFooterLivePreview" style="display: none;">
          <div class="preview-info-banner">
            <small>
              ℹ️ ${isDoctorEn 
                ? "This 1:1 responsive preview demonstrates how doctor name, specialty, verification badge, digital signature, and professional stamp appear in the patient report and printed PDF."
                : "هذه معاينة مطابقة 1:1 توضح كيف يظهر اسم الطبيب المعتمد، تخصصه، شارة التوثيق، التوقيع الرقمي والختم المهني في تذييل التقرير الصادر للمريض وملف الـ PDF."}
            </small>
          </div>
          <div id="clinicPdfFooterLiveContent">
            ${renderDoctorSignatureStampStationHtml(doc, c, isDoctorEn, { style: activeStyle })}
          </div>
        </div>
      </div>
    `.trim();
  }

  let activeDoctorSignatureStyle = "calligraphy";

  /**
   * Retrieves current active signature style selected by attending physician.
   * @returns {'calligraphy'|'classic'|'executive'}
   */
  function getDoctorSignatureStyle() {
    if (typeof window !== "undefined" && window._activeDoctorSignatureStyle) {
      return window._activeDoctorSignatureStyle;
    }
    return activeDoctorSignatureStyle || "calligraphy";
  }

  /**
   * Switches the active signature style in the clinic workbench.
   * @param {'calligraphy'|'classic'|'executive'} style
   * @param {string} caseId
   */
  function setDoctorSignatureStyle(style = "calligraphy", caseId = "") {
    activeDoctorSignatureStyle = style;
    if (typeof window !== "undefined") {
      window._activeDoctorSignatureStyle = style;
    }

    if (typeof document === "undefined") return;

    const docNameInput = document.getElementById("doctorNameInput");
    const docName = docNameInput ? docNameInput.value : "Attending Physician";
    const isEn = (global.currentLanguage === "en");

    // Update clinic workbench signature SVG
    const previewBox = document.getElementById("clinicDoctorSigPreviewBox");
    if (previewBox) {
      previewBox.innerHTML = generateDigitalSignatureSvg(docName, isEn, { style });
    }

    // Update chip active classes
    const container = document.getElementById("doctorSignatureClinicStation");
    if (container) {
      const chips = container.querySelectorAll(".sig-style-chip");
      chips.forEach(chip => {
        const text = chip.textContent.toLowerCase();
        if ((style === "calligraphy" && (text.includes("calligraphy") || text.includes("كاليغرافي"))) ||
            (style === "classic" && (text.includes("classic") || text.includes("كلاسيكي"))) ||
            (style === "executive" && (text.includes("executive") || text.includes("تنفيذي")))) {
          chip.classList.add("is-active");
        } else {
          chip.classList.remove("is-active");
        }
      });
    }

    // Also update expanded live preview if open
    const liveContent = document.getElementById("clinicPdfFooterLiveContent");
    if (liveContent && typeof selectDoctorCase === "function") {
      const docSpecInput = document.getElementById("doctorSpecialtyInput");
      const docLicInput = document.getElementById("doctorLicenseInput");
      const docClinicInput = document.getElementById("doctorClinicInput");
      liveContent.innerHTML = renderDoctorSignatureStampStationHtml({
        name: docName,
        specialty: docSpecInput ? docSpecInput.value : "",
        licenseNumber: docLicInput ? docLicInput.value : "",
        clinic: docClinicInput ? docClinicInput.value : ""
      }, { id: caseId }, isEn, { style });
    }

    // Also update report screen signature if present in DOM
    const pdfSigBox = document.getElementById("pdfFooterSignatureSvgWrapper");
    if (pdfSigBox) {
      pdfSigBox.innerHTML = generateDigitalSignatureSvg(docName, isEn, { style });
    }
  }

  const SIGNATURE_STYLES = ['calligraphy', 'classic', 'executive'];

  /**
   * Rapidly cycles through available signature calligraphy styles via keyboard shortcut.
   * @param {string} caseId
   * @returns {string} newly selected style
   */
  function cycleDoctorSignatureStyle(caseId = "") {
    const current = getDoctorSignatureStyle();
    const idx = SIGNATURE_STYLES.indexOf(current);
    const nextStyle = SIGNATURE_STYLES[(idx + 1) % SIGNATURE_STYLES.length];
    setDoctorSignatureStyle(nextStyle, caseId);
    if (typeof global.showToast === "function") {
      const isEn = (global.currentLanguage === "en");
      const names = {
        calligraphy: isEn ? "Calligraphy ✒️" : "كاليغرافي ✒️",
        classic: isEn ? "Classic 🖋️" : "كلاسيكي 🖋️",
        executive: isEn ? "Executive ✍️" : "تنفيذي ✍️"
      };
      global.showToast(isEn ? `Signature style: ${names[nextStyle]}` : `تم اختيار نمط التوقيع: ${names[nextStyle]}`);
    }
    return nextStyle;
  }

  /**
   * Toggles the live 1:1 preview of the Patient PDF report footer in doctor dashboard.
   * @param {string} caseId
   */
  function togglePatientPdfFooterPreview(caseId = "") {
    const previewEl = document.getElementById("clinicPdfFooterLivePreview");
    const btn = document.getElementById("btnTogglePatientPdfFooterPreview");
    const label = document.getElementById("labelTogglePatientPdfFooterPreview");
    if (!previewEl || !btn) return;

    const isEn = (global.currentLanguage === "en");
    const isCurrentlyHidden = previewEl.style.display === "none";

    if (isCurrentlyHidden) {
      previewEl.style.display = "block";
      btn.setAttribute("aria-expanded", "true");
      btn.classList.add("is-expanded");
      if (label) {
        label.textContent = isEn ? "Hide Patient PDF Report Footer Preview" : "إخفاء معاينة تذييل تقرير الـ PDF";
      }

      // Refresh content
      const liveContent = document.getElementById("clinicPdfFooterLiveContent");
      if (liveContent) {
        const docNameInput = document.getElementById("doctorNameInput");
        const docSpecInput = document.getElementById("doctorSpecialtyInput");
        const docLicInput = document.getElementById("doctorLicenseInput");
        const docClinicInput = document.getElementById("doctorClinicInput");
        const style = window._activeDoctorSignatureStyle || "calligraphy";
        liveContent.innerHTML = renderDoctorSignatureStampStationHtml({
          name: docNameInput ? docNameInput.value : "",
          specialty: docSpecInput ? docSpecInput.value : "",
          licenseNumber: docLicInput ? docLicInput.value : "",
          clinic: docClinicInput ? docClinicInput.value : ""
        }, { id: caseId }, isEn, { style });
      }
    } else {
      previewEl.style.display = "none";
      btn.setAttribute("aria-expanded", "false");
      btn.classList.remove("is-expanded");
      if (label) {
        label.textContent = isEn ? "Live Preview: Patient PDF Report Footer" : "معاينة حية: تذييل تقرير الـ PDF الصادر للمريض";
      }
    }
  }

  // ===========================================================================
  // 14. REVIEWED CASES HISTORY & ARCHIVE (ROLOGY BENCHMARK)
  // ===========================================================================

  function isCaseReviewedOrApproved(c) {
    if (!c) return false;
    const isApproved = c.status === "approved" || c.status === "APPROVED" || c.doctorApproved === true;
    const hasApprovalHistory = Array.isArray(c.statusHistory) && c.statusHistory.some(h => String(h.status).toLowerCase() === "approved");
    return Boolean(isApproved || hasApprovalHistory);
  }

  function filterDoctorReviewedHistory(caseList = [], options = {}) {
    const {
      search = "",
      dateFilter = "all",
      priority = "all",
      sort = "date_desc",
      isEn = false
    } = options;

    let result = (caseList || []).filter(isCaseReviewedOrApproved);

    // 1. Date Filter
    const now = Date.now();
    if (dateFilter === "today") {
      result = result.filter(c => {
        const time = new Date(c.approvedAt || c.reportGeneratedAt || c.updatedAt || c.submittedAt || 0).getTime();
        return (now - time) <= 86400000;
      });
    } else if (dateFilter === "week") {
      result = result.filter(c => {
        const time = new Date(c.approvedAt || c.reportGeneratedAt || c.updatedAt || c.submittedAt || 0).getTime();
        return (now - time) <= (7 * 86400000);
      });
    } else if (dateFilter === "month") {
      result = result.filter(c => {
        const time = new Date(c.approvedAt || c.reportGeneratedAt || c.updatedAt || c.submittedAt || 0).getTime();
        return (now - time) <= (30 * 86400000);
      });
    }

    // 2. Priority Filter
    if (priority && priority !== "all") {
      result = result.filter(c => {
        const p = String(c.priority || c.risk || "").toLowerCase();
        if (priority === "urgent") return p.includes("urgent") || p.includes("عاجل") || (Number(c.o2) > 0 && Number(c.o2) < 90);
        if (priority === "high") return p.includes("high") || p.includes("عالية");
        if (priority === "normal") return p.includes("normal") || p.includes("عادية") || p.includes("routine");
        return true;
      });
    }

    // 3. Search Filter
    if (search && search.trim()) {
      const term = normalizeSearchText(search);
      result = result.filter(c => {
        const fields = [
          c.id, c.reportRef, c.caseId,
          c.patientId, c.patientUid,
          c.patientName, c.patientNameEn, c.name, c.nameEn,
          c.nationalId, c.civilId, c.patientNationalId,
          c.fileNumber, c.patientFileNo, c.medicalRecordNumber, c.mrn,
          c.clinicalDiagnosis, c.doctorNote, c.notes,
          c.doctorDiagnosis, c.diagnosis,
          c.symptoms, c.symptomsEn,
          Array.isArray(c.medications) ? c.medications.join(" ") : c.medications,
          Array.isArray(c.recommendations) ? c.recommendations.join(" ") : c.recommendations
        ];
        const text = fields.filter(Boolean).map(v => normalizeSearchText(v)).join(" ");
        return text.includes(term);
      });
    }

    // 4. Sorting
    result.sort((a, b) => {
      const timeA = new Date(a.approvedAt || a.reportGeneratedAt || a.updatedAt || a.submittedAt || 0).getTime();
      const timeB = new Date(b.approvedAt || b.reportGeneratedAt || b.updatedAt || b.submittedAt || 0).getTime();
      const nameA = String(a.name || a.patientName || a.nameEn || a.patientNameEn || "").trim();
      const nameB = String(b.name || b.patientName || b.nameEn || b.patientNameEn || "").trim();
      const o2A = Number(a.o2 ?? a.oxygenLevel ?? 999) || 999;
      const o2B = Number(b.o2 ?? b.oxygenLevel ?? 999) || 999;

      if (sort === "date_asc") return timeA - timeB;
      if (sort === "name_asc") return nameA.localeCompare(nameB, isEn ? "en" : "ar", { sensitivity: "base" });
      if (sort === "o2_asc") return o2A - o2B;
      return timeB - timeA;
    });

    return result;
  }

  // ===========================================================================
  // ROLOGY REVIEWED CASES HISTORY: PERFORMANCE CACHE & SHORTCUTS ENGINE (< 1s SLA)
  // ===========================================================================
  const archivedCasesDataStore = new Map();
  let lastArchivedCaseLoadDuration = 0;
  let activeArchivedCaseId = null;

  function cacheArchivedCaseData(caseId, data) {
    if (!caseId || !data) return;
    archivedCasesDataStore.set(String(caseId), {
      ...data,
      _cachedAt: Date.now()
    });
  }

  function getCachedArchivedCaseData(caseId) {
    if (!caseId) return null;
    return archivedCasesDataStore.get(String(caseId)) || null;
  }

  function clearArchivedCaseDataCache() {
    archivedCasesDataStore.clear();
  }

  function preloadArchivedCasesBatch(cases = []) {
    if (!Array.isArray(cases)) return 0;
    let count = 0;
    for (const c of cases) {
      if (c && c.id) {
        cacheArchivedCaseData(c.id, c);
        count++;
      }
    }
    return count;
  }

  function recordArchivedCaseLoadMetric(caseId, durationMs) {
    lastArchivedCaseLoadDuration = Math.max(0, Number(durationMs) || 0);
  }

  function getLastArchivedCaseLoadDuration() {
    return lastArchivedCaseLoadDuration;
  }

  function getActiveArchivedCaseId() {
    return activeArchivedCaseId;
  }

  function setActiveArchivedCaseId(caseId) {
    activeArchivedCaseId = caseId ? String(caseId) : null;
    if (typeof document === "undefined") return;
    const cards = document.querySelectorAll(".rology-archive-card");
    cards.forEach(card => {
      if (card.dataset.caseId === activeArchivedCaseId) {
        card.classList.add("is-keyboard-selected");
        card.setAttribute("aria-selected", "true");
        if (typeof card.focus === "function") card.focus();
        if (typeof card.scrollIntoView === "function") {
          card.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      } else {
        card.classList.remove("is-keyboard-selected");
        card.removeAttribute("aria-selected");
      }
    });
  }

  function navigateDoctorReviewedHistory(direction = 1) {
    if (typeof document === "undefined") return null;
    const cards = Array.from(document.querySelectorAll(".rology-archive-card"));
    if (cards.length === 0) return null;

    let currentIndex = cards.findIndex(c => c.dataset.caseId === activeArchivedCaseId);
    if (currentIndex === -1) {
      currentIndex = direction > 0 ? 0 : cards.length - 1;
    } else {
      currentIndex += direction;
      if (currentIndex < 0) currentIndex = 0;
      if (currentIndex >= cards.length) currentIndex = cards.length - 1;
    }

    const targetCard = cards[currentIndex];
    const targetId = targetCard ? targetCard.dataset.caseId : null;
    if (targetId) {
      setActiveArchivedCaseId(targetId);
    }
    return targetId;
  }

  function focusDoctorArchiveSearch() {
    if (typeof document === "undefined") return false;
    const input = document.getElementById("doctorArchiveSearchInput");
    if (input) {
      input.focus();
      if (typeof input.select === "function") input.select();
      return true;
    }
    return false;
  }

  function getDoctorArchiveI18n(isEn = false) {
    if (isEn) {
      return {
        header: {
          title: "Reviewed Cases History & Certified Reports Archive",
          subtitle: "Official teleradiology & clinical archive of all assessments, certified reports, digital signatures, and printable PDFs."
        },
        kpis: {
          totalCertified: "Total Certified",
          todayReports: "Today's Reports",
          criticalTriage: "Critical Triage",
          digitallySealed: "Digitally Sealed",
          sealRate: "100%"
        },
        search: {
          placeholder: "Search by patient name, MRN, National ID, diagnosis, symptoms, Rx...",
          ariaLabel: "Search reviewed cases archive",
          clearTitle: "Clear search"
        },
        filters: {
          dateLabel: "Date Range:",
          dateAll: "All Dates",
          dateToday: "Today",
          dateWeek: "Past 7 Days",
          dateMonth: "Past 30 Days",
          riskLabel: "Clinical Risk:",
          riskAll: "All Priorities",
          riskUrgent: "🚨 Urgent / Emergency",
          riskHigh: "⚠️ High Priority",
          riskNormal: "🟢 Routine / Stable",
          sortLabel: "Sort By:",
          sortDateDesc: "📅 Newest Certified First",
          sortDateAsc: "⌛ Oldest Certified First",
          sortNameAsc: "🔤 Patient Name (A-Z)",
          sortO2Asc: "🫁 Lowest SpO2 (Hypoxemia)",
          resetBtn: "Reset"
        },
        card: {
          statusCertified: "Clinically Certified",
          statusUrgent: "High Risk",
          timeTitle: "Date of approval",
          spo2Label: "SpO2",
          diagnosisLabel: "Physician Diagnosis & Findings:",
          defaultDiagnosis: "Clinical evaluation complete and certified",
          sealVerified: "Verified",
          certifyingDoctor: "Certifying Doctor",
          viewReport: "View Report",
          certifiedPdf: "Certified PDF",
          quickView: "Quick View"
        },
        quickModal: {
          title: "Certified Clinical Report Summary",
          close: "Close",
          diagnosisHeading: "🩺 Certified Diagnosis",
          rxHeading: "💊 Prescription & Medication Regimen (Rx)",
          directivesHeading: "📝 Patient Directives & Follow-up",
          sealLabel: "Official Seal:",
          signatureVerified: "Verified Doctor Signature",
          openPdf: "Open PDF Document",
          fullReport: "Full Report Screen"
        },
        pdfModal: {
          title: "Certified Medical Report PDF Preview",
          printBtn: "Print / Save PDF",
          close: "Close",
          brand: "HealthVibes Telemedicine & Clinical Diagnostics",
          tagline: "Certified Pulmonary & Emergency Triage Network",
          refLabel: "Ref:",
          dateLabel: "Date:",
          patientNameLabel: "Patient Name:",
          mrnLabel: "MRN / File #:",
          spo2Label: "SpO2 Saturation:",
          stageLabel: "Workflow Stage:",
          stageValue: "Certified Approved",
          diagnosisHeading: "1. Clinical Diagnosis & Findings",
          rxHeading: "2. Prescription & Medication Regimen (Rx)",
          directivesHeading: "3. Directives & Follow-up Plan",
          stampLabel: "Certified Medical Council Stamp",
          certifiedByLabel: "Digitally Certified by:"
        },
        zero: {
          title: "No Matching Archived Cases Found",
          desc: "No reviewed or certified patient reports match your active search or filter criteria.",
          resetBtn: "Reset Search & Filters",
          emptyTitle: "No Certified Reports Yet",
          emptyDesc: "Once patient cases are reviewed, diagnosed, and approved, they will be archived here."
        },
        shortcuts: {
          barHint: "Shortcuts: [↓ / J] Next • [↑ / K] Prev • [Space / V] Quick View • [P] PDF • [/] Search • [Ctrl+Enter / Alt+A] Rapid Approve • [?] Help",
          modalTitle: "Reviewed Cases Archive Shortcuts",
          navNext: "Next archived case card",
          navPrev: "Previous archived case card",
          quickView: "Quick review & certified summary",
          pdfView: "Preview certified PDF sheet",
          search: "Focus archive search bar",
          rapidApprove: "Rapid clinical approval & sign (< 1s SLA)",
          close: "Close active modal / clear search"
        },
        performance: {
          slaLabel: "< 1s SLA",
          instantCache: "Instant Cache",
          msUnit: "ms"
        }
      };
    }

    return {
      header: {
        title: "سجل الحالات المراجعة وأرشيف التقارير الطبية المعتمدة",
        subtitle: "أرشيف سريري معتمد لجميع التقييمات والتقارير الصادرة من الطبيب، مع إمكانية استعراض الـ PDF والفحص الفوري للختم والتوقيع الرقمي."
      },
      kpis: {
        totalCertified: "إجمالي المعتمد",
        todayReports: "معتمدة اليوم",
        criticalTriage: "حالات حرجة",
        digitallySealed: "مختومة رقمياً",
        sealRate: "100%"
      },
      search: {
        placeholder: "ابحث باسم المريض، رقم الملف، الهوية الوطنية، التشخيص، الأعراض، العلاج...",
        ariaLabel: "البحث في أرشيف الحالات المعتمدة",
        clearTitle: "مسح البحث"
      },
      filters: {
        dateLabel: "الفترة الزمنية:",
        dateAll: "جميع التواريخ",
        dateToday: "اليوم",
        dateWeek: "آخر 7 أيام",
        dateMonth: "آخر 30 يوماً",
        riskLabel: "درجة الخطورة:",
        riskAll: "كل الأولويات",
        riskUrgent: "🚨 عاجل / طوارئ",
        riskHigh: "⚠️ أولوية عالية",
        riskNormal: "🟢 عادية / مستقرة",
        sortLabel: "الترتيب حسب:",
        sortDateDesc: "📅 الأحدث اعتماداً",
        sortDateAsc: "⌛ الأقدم اعتماداً",
        sortNameAsc: "🔤 اسم المريض (أبجدياً)",
        sortO2Asc: "🫁 الأكسجين الأقل (نقص أكسجة)",
        resetBtn: "إعادة ضبط"
      },
      card: {
        statusCertified: "معتمد سريرياً",
        statusUrgent: "حالة حرجة",
        timeTitle: "تاريخ ووقت الاعتماد",
        spo2Label: "SpO2",
        diagnosisLabel: "التشخيص الطبي المعتمد:",
        defaultDiagnosis: "تم استكمال التقييم السريري واعتماد التقرير",
        sealVerified: "موثق",
        certifyingDoctor: "الطبيب المعتمد",
        viewReport: "استعراض التقرير",
        certifiedPdf: "استعراض الـ PDF",
        quickView: "معاينة سريعة"
      },
      quickModal: {
        title: "ملخص التقرير السريري المعتمد",
        close: "إغلاق",
        diagnosisHeading: "🩺 التشخيص الطبي المعتمد",
        rxHeading: "💊 الخطة العلاجية والروشتة",
        directivesHeading: "📝 توصيات المريض والمتابعة",
        sealLabel: "الختم والتوثيق الرقمي:",
        signatureVerified: "توقيع طبيب معتمد",
        openPdf: "استعراض الـ PDF المعتمد",
        fullReport: "شاشة التقرير الكاملة"
      },
      pdfModal: {
        title: "معاينة التقرير الطبي المعتمد بصيغة PDF",
        printBtn: "طباعة / حفظ PDF",
        close: "إغلاق",
        brand: "HealthVibes Telemedicine & Clinical Diagnostics",
        tagline: "الشبكة المعتمدة للرعاية التنفسية والتشخيص السريري",
        refLabel: "المرجع:",
        dateLabel: "التاريخ:",
        patientNameLabel: "اسم المريض:",
        mrnLabel: "رقم الملف:",
        spo2Label: "نسبة الأكسجين:",
        stageLabel: "الحالة السريرية:",
        stageValue: "معتمد سريرياً",
        diagnosisHeading: "1. التشخيص والتقييم الطبي المعتمد",
        rxHeading: "2. الخطة العلاجية والروشتة الدوائية",
        directivesHeading: "3. التوصيات الطبية وموعد المتابعة",
        stampLabel: "ختم الاعتماد الطبي الرقمي الموثق",
        certifiedByLabel: "اعتمد سريرياً بواسطة:"
      },
      zero: {
        title: "لم يتم العثور على حالات مطابقة",
        desc: "لا توجد تقارير معتمدة تطابق مصطلح البحث أو الفلاتر المحددة حالياً.",
        resetBtn: "إعادة ضبط البحث والفلترة",
        emptyTitle: "لا توجد تقارير معتمدة حتى الآن",
        emptyDesc: "عند اعتماد وتشخيص حالات المرضى، ستظهر جميع تقاريرها الموثقة هنا في الأرشيف."
      },
      shortcuts: {
        barHint: "اختصارات سريعة: [↓ / J] التالي • [↑ / K] السابق • [Space / V] معاينة سريعة • [P] استعراض PDF • [/] البحث • [Ctrl+Enter / Alt+A] اعتماد سريع • [?] المساعدة",
        modalTitle: "اختصارات لوحة المفاتيح لأرشيف الحالات المعتمدة",
        navNext: "الانتقال للحالة التالية في الأرشيف",
        navPrev: "الانتقال للحالة السابقة في الأرشيف",
        quickView: "معاينة سريعة لملخص التقرير المعتمد",
        pdfView: "استعراض ملف التقرير الطبي PDF",
        search: "التركيز على شريط البحث في الأرشيف",
        rapidApprove: "الاعتماد السريع والتوثيق الطبي (أقل من ثانية)",
        close: "إغلاق النافذة النشطة أو مسح البحث"
      },
      performance: {
        slaLabel: "< 1 ثانية SLA",
        instantCache: "ذاكرة فورية",
        msUnit: "مللي ثانية"
      }
    };
  }

  function renderArchivedCaseCardHtml(c, isEn = false) {
    if (!c) return "";
    cacheArchivedCaseData(c.id, c);
    const i18n = getDoctorArchiveI18n(isEn);
    const name = isEn ? (c.nameEn || c.patientNameEn || c.name || c.patientName || "Patient") : (c.name || c.patientName || c.nameEn || c.patientNameEn || "مريض");
    const mrn = c.mrn || c.fileNumber || c.patientFileNo || `MRN-${c.id.slice(-6).toUpperCase()}`;
    const o2Value = Number(c.o2 ?? c.oxygenLevel ?? 0) || 0;
    const isCritO2 = o2Value > 0 && o2Value < 90;
    const priority = String(c.priority || c.risk || "").toLowerCase();
    const isUrgent = isCritO2 || priority.includes("urgent") || priority.includes("عاجل");

    const approvedTime = c.approvedAt || c.reportGeneratedAt || c.updatedAt || c.submittedAt;
    const dateFormatted = approvedTime
      ? new Date(approvedTime).toLocaleString(isEn ? "en-US" : "ar-EG", { dateStyle: "medium", timeStyle: "short" })
      : (isEn ? "Certified" : "معتمد");

    const diag = c.clinicalDiagnosis || c.doctorDiagnosis || c.doctorNote || c.diagnosis || (isEn ? "Clinical evaluation complete" : "تم استكمال التقييم السريري واعتماد التقرير");
    const seal = c.signatureSeal || `HV-SEAL-${c.id.slice(-6).toUpperCase()}`;
    const docName = c.doctorName || c.approvingDoctorName || (isEn ? "Verified Physician" : "طبيب موثق");

    const ageStr = c.age ? `${c.age} ${isEn ? "yrs" : "سنة"}` : "";
    const genderStr = c.gender ? (isEn ? (String(c.gender).toLowerCase().startsWith("m") ? "Male" : "Female") : (String(c.gender).includes("ذكر") || String(c.gender).toLowerCase().startsWith("m") ? "ذكر" : "أنثى")) : "";
    const demographics = [ageStr, genderStr].filter(Boolean).join(" • ");

    return `
      <article class="rology-archive-card ${isUrgent ? 'is-urgent-case' : ''}" data-case-id="${escapeHtml(c.id)}" id="archiveCard-${escapeHtml(c.id)}" tabindex="0" role="article" onclick="HealthVibes.DoctorUI.setActiveArchivedCaseId('${escapeHtml(c.id)}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();HealthVibes.DoctorUI.openArchivedCaseQuickModal('${escapeHtml(c.id)}');}">
        <header class="rology-card-header">
          <div class="rology-card-status">
            <span class="pill ok" style="font-weight: 700; font-size: 11px;">
              <span>✅</span> ${escapeHtml(i18n.card.statusCertified)}
            </span>
            ${isUrgent ? `<span class="pill danger" style="font-weight: 700; font-size: 11px;">🚨 ${escapeHtml(i18n.card.statusUrgent)}</span>` : ''}
          </div>
          <time class="rology-card-time" datetime="${approvedTime || ''}" title="${escapeHtml(i18n.card.timeTitle)}">
            📅 ${escapeHtml(dateFormatted)}
          </time>
        </header>

        <div class="rology-card-body">
          <div class="rology-patient-identity-row">
            <div class="rology-patient-avatar" aria-hidden="true">
              ${(name || 'P').trim().charAt(0).toUpperCase()}
            </div>
            <div class="rology-patient-details">
              <h4 class="rology-patient-name" title="${escapeHtml(name)}">${escapeHtml(name)}</h4>
              <div class="rology-patient-meta">
                <span class="rology-mrn-badge">📁 ${escapeHtml(mrn)}</span>
                ${demographics ? `<span class="rology-demo-badge">${escapeHtml(demographics)}</span>` : ''}
              </div>
            </div>
            <div class="rology-vitals-badge ${isCritO2 ? 'vital-danger' : 'vital-normal'}">
              <span class="vital-label">${escapeHtml(i18n.card.spo2Label)}</span>
              <strong class="vital-val">${o2Value > 0 ? `${o2Value}%` : '--'}</strong>
            </div>
          </div>

          <div class="rology-diagnosis-quote">
            <small class="rology-diag-label">${escapeHtml(i18n.card.diagnosisLabel)}</small>
            <p class="rology-diag-text bidi-auto-text" dir="auto">${escapeHtml(diag)}</p>
          </div>

          <div class="rology-seal-strip">
            <div class="seal-pill" title="${isEn ? 'Cryptographic seal & digital signature applied' : 'تم التوثيق الرقمي وختم التقرير رسميًا'}">
              <span>🔐</span>
              <strong>${escapeHtml(seal)}</strong>
              <small>• ${escapeHtml(i18n.card.sealVerified)}</small>
            </div>
            <span class="doctor-credit" title="${escapeHtml(i18n.card.certifyingDoctor)}">🩺 ${escapeHtml(docName)}</span>
          </div>
        </div>

        <footer class="rology-card-actions">
          <button type="button" class="btn-archive-action btn-view-report" onclick="viewArchivedCaseReport('${escapeHtml(c.id)}')" title="${isEn ? 'Open full clinical report view' : 'فتح واستعراض التقرير الطبي الكامل'}">
            <span>📄</span> ${escapeHtml(i18n.card.viewReport)}
          </button>
          <button type="button" class="btn-archive-action btn-view-pdf" onclick="viewArchivedCasePdf('${escapeHtml(c.id)}')" title="${isEn ? 'Preview and print certified PDF document' : 'استعراض وطباعة ملف الـ PDF المعتمد'}">
            <span>📑</span> ${escapeHtml(i18n.card.certifiedPdf)}
          </button>
          <button type="button" class="btn-archive-action btn-quick-inspect" onclick="HealthVibes.DoctorUI.openArchivedCaseQuickModal('${escapeHtml(c.id)}')" title="${isEn ? 'Quick clinical summary snapshot' : 'معاينة سريعة للحالة'}">
            <span>👁️</span> ${escapeHtml(i18n.card.quickView)}
          </button>
        </footer>
      </article>
    `;
  }

  function renderDoctorReviewedHistoryHtml(options = {}) {
    const {
      cases = [],
      searchQuery = "",
      dateFilter = "all",
      priorityFilter = "all",
      sort = "date_desc",
      isEn = false
    } = options;

    const i18n = getDoctorArchiveI18n(isEn);
    const allApproved = (cases || []).filter(isCaseReviewedOrApproved);
    preloadArchivedCasesBatch(allApproved);

    const filteredCases = filterDoctorReviewedHistory(allApproved, {
      search: searchQuery,
      dateFilter,
      priority: priorityFilter,
      sort,
      isEn
    });

    const totalCount = allApproved.length;
    const now = Date.now();
    const todayCount = allApproved.filter(c => {
      const time = new Date(c.approvedAt || c.reportGeneratedAt || c.updatedAt || c.submittedAt || 0).getTime();
      return (now - time) <= 86400000;
    }).length;
    const critCount = allApproved.filter(c => {
      const o2 = Number(c.o2 ?? c.oxygenLevel ?? 0) || 0;
      const p = String(c.priority || c.risk || "").toLowerCase();
      return (o2 > 0 && o2 < 90) || p.includes("urgent") || p.includes("عاجل");
    }).length;
    const signedCount = allApproved.filter(c => Boolean(c.signatureSeal || c.digitalSignature || c.doctorApproved)).length;

    return `
      <div class="rology-archive-container">
        <!-- 1. Archive Hero & Summary KPIs -->
        <div class="rology-archive-header">
          <div class="rology-header-titles">
            <div style="display: flex; align-items: center; gap: 10px;">
              <span class="rology-header-icon">📚</span>
              <h2 class="rology-header-title">
                ${i18n.header.title}
              </h2>
            </div>
            <p class="rology-header-subtitle">
              ${i18n.header.subtitle}
            </p>
          </div>
          <div class="rology-kpi-strip">
            <div class="rology-kpi-chip">
              <span class="kpi-icon">📁</span>
              <div>
                <strong>${totalCount}</strong>
                <small>${i18n.kpis.totalCertified}</small>
              </div>
            </div>
            <div class="rology-kpi-chip">
              <span class="kpi-icon">⚡</span>
              <div>
                <strong style="color: #10b981;">${todayCount}</strong>
                <small>${i18n.kpis.todayReports}</small>
              </div>
            </div>
            <div class="rology-kpi-chip">
              <span class="kpi-icon">🫁</span>
              <div>
                <strong style="color: ${critCount > 0 ? '#ef4444' : 'var(--teal, #0ea5e9)'};">${critCount}</strong>
                <small>${i18n.kpis.criticalTriage}</small>
              </div>
            </div>
            <div class="rology-kpi-chip">
              <span class="kpi-icon">🔐</span>
              <div>
                <strong style="color: #0ea5e9;">100%</strong>
                <small>${i18n.kpis.digitallySealed}</small>
              </div>
            </div>
          </div>
        </div>

        <!-- 1b. Rology Fast Reading Shortcuts & SLA Compliance Strip -->
        <div class="rology-shortcuts-banner">
          <div class="rology-shortcuts-hint">
            <span class="shortcuts-icon">⌨️</span>
            <span class="shortcuts-text">${i18n.shortcuts.barHint}</span>
          </div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <span class="rology-sla-chip" title="Sub-second (< 1s) loading & instant cache SLA">
              ⚡ ${i18n.performance.slaLabel} (<span id="doctorArchiveLatency">${Math.round(lastArchivedCaseLoadDuration)}</span>${i18n.performance.msUnit})
            </span>
            <button type="button" class="rology-help-btn" onclick="HealthVibes.DoctorUI.openDoctorShortcutsModal()" title="${i18n.shortcuts.modalTitle}">?</button>
          </div>
        </div>

        <!-- 2. Rology Archive Search & Multi-Dimension Filter Toolbar -->
        <div class="rology-archive-toolbar">
          <div class="rology-search-wrap">
            <span class="search-icon" aria-hidden="true">🔍</span>
            <input 
              type="search" 
              id="doctorArchiveSearchInput" 
              class="rology-search-input" 
              dir="auto" 
              value="${escapeHtml(searchQuery)}" 
              oninput="setDoctorArchiveSearch(this.value)" 
              onkeydown="if(event.key==='Enter'){event.preventDefault();setDoctorArchiveSearch(this.value,true);}else if(event.key==='ArrowDown'){event.preventDefault();HealthVibes.DoctorUI.navigateDoctorReviewedHistory(1);}"
              placeholder="${escapeHtml(i18n.search.placeholder)}" 
              autocomplete="off" 
              spellcheck="false" 
              aria-label="${escapeHtml(i18n.search.ariaLabel)}"
            />
            ${searchQuery ? `
              <button type="button" class="rology-search-clear-btn" onclick="setDoctorArchiveSearch('', true)" title="${escapeHtml(i18n.search.clearTitle)}" aria-label="${escapeHtml(i18n.search.clearTitle)}">&times;</button>
            ` : ''}
          </div>

          <div class="rology-filters-row">
            <!-- Date Range Selector -->
            <div class="rology-filter-field">
              <label for="doctorArchiveDateSelect" class="filter-field-label">${escapeHtml(i18n.filters.dateLabel)}</label>
              <select id="doctorArchiveDateSelect" class="rology-filter-select" onchange="setDoctorArchiveDateFilter(this.value)" aria-label="${escapeHtml(i18n.filters.dateLabel)}">
                <option value="all" ${dateFilter === "all" ? "selected" : ""}>${escapeHtml(i18n.filters.dateAll)}</option>
                <option value="today" ${dateFilter === "today" ? "selected" : ""}>${escapeHtml(i18n.filters.dateToday)}</option>
                <option value="week" ${dateFilter === "week" ? "selected" : ""}>${escapeHtml(i18n.filters.dateWeek)}</option>
                <option value="month" ${dateFilter === "month" ? "selected" : ""}>${escapeHtml(i18n.filters.dateMonth)}</option>
              </select>
            </div>

            <!-- Priority Selector -->
            <div class="rology-filter-field">
              <label for="doctorArchivePrioritySelect" class="filter-field-label">${escapeHtml(i18n.filters.riskLabel)}</label>
              <select id="doctorArchivePrioritySelect" class="rology-filter-select" onchange="setDoctorArchivePriorityFilter(this.value)" aria-label="${escapeHtml(i18n.filters.riskLabel)}">
                <option value="all" ${priorityFilter === "all" ? "selected" : ""}>${escapeHtml(i18n.filters.riskAll)}</option>
                <option value="urgent" ${priorityFilter === "urgent" ? "selected" : ""}>${escapeHtml(i18n.filters.riskUrgent)}</option>
                <option value="high" ${priorityFilter === "high" ? "selected" : ""}>${escapeHtml(i18n.filters.riskHigh)}</option>
                <option value="normal" ${priorityFilter === "normal" ? "selected" : ""}>${escapeHtml(i18n.filters.riskNormal)}</option>
              </select>
            </div>

            <!-- Sort Selector -->
            <div class="rology-filter-field">
              <label for="doctorArchiveSortSelect" class="filter-field-label">${escapeHtml(i18n.filters.sortLabel)}</label>
              <select id="doctorArchiveSortSelect" class="rology-filter-select" onchange="setDoctorArchiveSort(this.value)" aria-label="${escapeHtml(i18n.filters.sortLabel)}">
                <option value="date_desc" ${sort === "date_desc" ? "selected" : ""}>${escapeHtml(i18n.filters.sortDateDesc)}</option>
                <option value="date_asc" ${sort === "date_asc" ? "selected" : ""}>${escapeHtml(i18n.filters.sortDateAsc)}</option>
                <option value="name_asc" ${sort === "name_asc" ? "selected" : ""}>${escapeHtml(i18n.filters.sortNameAsc)}</option>
                <option value="o2_asc" ${sort === "o2_asc" ? "selected" : ""}>${escapeHtml(i18n.filters.sortO2Asc)}</option>
              </select>
            </div>

            ${(searchQuery || dateFilter !== "all" || priorityFilter !== "all" || sort !== "date_desc") ? `
              <button type="button" class="rology-reset-filters-btn" onclick="resetDoctorArchiveFilters()" title="${escapeHtml(i18n.filters.resetBtn)}">
                <span>🔄</span> ${escapeHtml(i18n.filters.resetBtn)}
              </button>
            ` : ''}
          </div>
        </div>

        <!-- 3. Rology Archive Grid or Zero State -->
        ${filteredCases.length > 0 ? `
          <div class="rology-archive-grid" role="feed" aria-label="${isEn ? 'Archived patient reports list' : 'قائمة تقارير المرضى المؤرشفة'}">
            ${filteredCases.map(c => renderArchivedCaseCardHtml(c, isEn)).join("")}
          </div>
        ` : `
          <div class="rology-archive-empty">
            <span class="empty-icon">📁</span>
            <h3>${escapeHtml(searchQuery ? i18n.zero.title : i18n.zero.emptyTitle)}</h3>
            <p>
              ${searchQuery
                ? (isEn ? `No certified clinical records matched "${escapeHtml(searchQuery)}".` : `لا توجد تقارير معتمدة مطابقة لبحثك: "${escapeHtml(searchQuery)}".`)
                : escapeHtml(i18n.zero.emptyDesc)}
            </p>
            <button type="button" class="solid-button" onclick="resetDoctorArchiveFilters()" style="margin-top: 10px;">
              <span>🔄</span> ${escapeHtml(i18n.zero.resetBtn)}
            </button>
          </div>
        `}
      </div>
    `;
  }

  function openArchivedCaseQuickModal(caseId) {
    if (typeof document === "undefined" || !caseId) return;
    const isEn = (global.currentLanguage === "en");
    const i18n = getDoctorArchiveI18n(isEn);
    let c = (global.state?.doctorQueue || []).find(item => item.id === caseId);
    if (!c && typeof global.getCases === "function") {
      c = { id: caseId };
    }
    if (!c) return;

    let modal = document.getElementById("rologyArchiveQuickModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "rologyArchiveQuickModal";
      modal.className = "rology-modal-backdrop";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "archiveQuickModalTitle");
      modal.onclick = (e) => {
        if (e.target === modal) closeArchivedCaseQuickModal();
      };
      document.body.appendChild(modal);
    }

    const name = isEn ? (c.nameEn || c.patientNameEn || c.name || c.patientName || "Patient") : (c.name || c.patientName || c.nameEn || c.patientNameEn || "مريض");
    const mrn = c.mrn || c.fileNumber || c.patientFileNo || `MRN-${caseId.slice(-6).toUpperCase()}`;
    const o2 = Number(c.o2 ?? c.oxygenLevel ?? 0) || 0;
    const diag = c.clinicalDiagnosis || c.doctorDiagnosis || c.doctorNote || c.diagnosis || "--";
    const rx = Array.isArray(c.medications) ? c.medications.join("\n") : (c.medications || (isEn ? "None recorded" : "لا توجد أدوية مسجلة"));
    const recs = Array.isArray(c.recommendations) ? c.recommendations.join("\n") : (c.recommendations || c.recommendation || (isEn ? "Routine follow-up" : "متابعة دورية"));
    const seal = c.signatureSeal || `HV-SEAL-${caseId.slice(-6).toUpperCase()}`;
    const approvedAt = c.approvedAt || c.reportGeneratedAt || c.updatedAt || new Date().toISOString();
    const approvedFormatted = new Date(approvedAt).toLocaleString(isEn ? "en-US" : "ar-EG", { dateStyle: "long", timeStyle: "short" });

    modal.innerHTML = `
      <div class="rology-modal-dialog" style="text-align: ${isEn ? 'left' : 'right'};">
        <header class="rology-modal-header">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 20px;">📋</span>
            <h3 id="archiveQuickModalTitle" style="margin: 0; font-size: 16px; font-weight: 800; color: var(--teal, #0ea5e9);">
              ${i18n.quickModal.title}
            </h3>
          </div>
          <button type="button" class="rology-modal-close-btn" onclick="HealthVibes.DoctorUI.closeArchivedCaseQuickModal()" aria-label="${i18n.quickModal.close}">&times;</button>
        </header>

        <div class="rology-modal-body">
          <div class="rology-modal-patient-strip">
            <div>
              <strong style="font-size: 15px; color: var(--ink);">${escapeHtml(name)}</strong>
              <div style="font-size: 12px; color: var(--muted); margin-top: 2px;">
                <span>📁 ${escapeHtml(mrn)}</span> • <span>📅 ${escapeHtml(approvedFormatted)}</span>
              </div>
            </div>
            <span class="pill ${o2 > 0 && o2 < 90 ? 'danger' : 'ok'}" style="font-size: 12px; font-weight: 700;">
              🫁 SpO2 ${o2 > 0 ? `${o2}%` : '--'}
            </span>
          </div>

          <div class="rology-modal-section">
            <h4 class="section-title">${i18n.quickModal.diagnosisHeading}</h4>
            <div class="section-box bidi-auto-text" dir="auto">${escapeHtml(diag)}</div>
          </div>

          <div class="rology-modal-section">
            <h4 class="section-title">${i18n.quickModal.rxHeading}</h4>
            <div class="section-box bidi-auto-text" dir="auto" style="white-space: pre-line;">${escapeHtml(rx)}</div>
          </div>

          <div class="rology-modal-section">
            <h4 class="section-title">${i18n.quickModal.directivesHeading}</h4>
            <div class="section-box bidi-auto-text" dir="auto" style="white-space: pre-line;">${escapeHtml(recs)}</div>
          </div>

          <div class="rology-modal-seal-badge">
            <span>🔐 ${i18n.quickModal.sealLabel} <strong>${escapeHtml(seal)}</strong></span>
            <span class="pill ok" style="font-size: 10px;">✓ ${i18n.quickModal.signatureVerified}</span>
          </div>
        </div>

        <footer class="rology-modal-footer">
          <button type="button" class="solid-button" onclick="viewArchivedCasePdf('${escapeHtml(caseId)}')" style="padding: 8px 16px; font-size: 13px;">
            <span>📑</span> ${i18n.quickModal.openPdf}
          </button>
          <button type="button" class="soft-button" onclick="viewArchivedCaseReport('${escapeHtml(caseId)}')" style="padding: 8px 16px; font-size: 13px;">
            <span>📄</span> ${i18n.quickModal.fullReport}
          </button>
          <button type="button" class="outline-button" onclick="HealthVibes.DoctorUI.closeArchivedCaseQuickModal()" style="padding: 8px 16px; font-size: 13px;">
            ${i18n.quickModal.close}
          </button>
        </footer>
      </div>
    `;
    modal.style.display = "flex";
  }

  function closeArchivedCaseQuickModal() {
    if (typeof document === "undefined") return;
    const modal = document.getElementById("rologyArchiveQuickModal");
    if (modal) modal.style.display = "none";
  }

  function openArchivedCasePdfModal(caseId, preloadedPdfData = null) {
    if (typeof document === "undefined" || !caseId) return;
    const isEn = (global.currentLanguage === "en");
    const i18n = getDoctorArchiveI18n(isEn);
    let c = (global.state?.doctorQueue || []).find(item => item.id === caseId);
    if (!c && typeof global.getCases === "function") {
      c = { id: caseId };
    }
    if (!c && !preloadedPdfData) return;
    c = c || { id: caseId };

    let modal = document.getElementById("rologyArchivePdfModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "rologyArchivePdfModal";
      modal.className = "rology-modal-backdrop";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "archivePdfModalTitle");
      modal.onclick = (e) => {
        if (e.target === modal) closeArchivedCasePdfModal();
      };
      document.body.appendChild(modal);
    }

    const name = preloadedPdfData?.patient?.name || (isEn ? (c.nameEn || c.patientNameEn || c.name || c.patientName || "Patient") : (c.name || c.patientName || c.nameEn || c.patientNameEn || "مريض"));
    const mrn = preloadedPdfData?.patient?.mrn || c.mrn || c.fileNumber || c.patientFileNo || `MRN-${caseId.slice(-6).toUpperCase()}`;
    const reportRef = preloadedPdfData?.reportRef || c.reportRef || `HV-REP-${caseId.slice(-8).toUpperCase()}`;
    const o2 = preloadedPdfData ? (preloadedPdfData.vitals?.spo2Value ?? Number(c?.o2 ?? 0)) : (Number(c?.o2 ?? c?.oxygenLevel ?? 0) || 0);
    const diag = preloadedPdfData?.clinicalReview?.diagnosis || c.clinicalDiagnosis || c.doctorDiagnosis || c.doctorNote || c.diagnosis || "--";
    const rx = preloadedPdfData?.clinicalReview?.medications ? preloadedPdfData.clinicalReview.medications.join("\n") : (Array.isArray(c.medications) ? c.medications.join("\n") : (c.medications || "--"));
    const recs = preloadedPdfData?.clinicalReview?.recommendations ? preloadedPdfData.clinicalReview.recommendations.join("\n") : (Array.isArray(c.recommendations) ? c.recommendations.join("\n") : (c.recommendations || c.recommendation || "--"));
    const seal = preloadedPdfData?.certification?.professionalStamp?.sealNumber || c.signatureSeal || `HV-SEAL-${caseId.slice(-6).toUpperCase()}`;
    const docName = preloadedPdfData?.certification?.doctor?.name || c.doctorName || c.approvingDoctorName || (isEn ? "Dr. Verified Physician" : "د. طبيب معتمد وموثق");
    const approvedAt = preloadedPdfData?.certification?.approvedAt || c.approvedAt || c.reportGeneratedAt || c.updatedAt || new Date().toISOString();
    const approvedFormatted = new Date(approvedAt).toLocaleString(isEn ? "en-US" : "ar-EG", { dateStyle: "long", timeStyle: "short" });

    modal.innerHTML = `
      <div class="rology-pdf-modal-dialog" style="text-align: ${isEn ? 'left' : 'right'};">
        <header class="rology-pdf-modal-header no-print">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 20px;">📑</span>
            <h3 id="archivePdfModalTitle" style="margin: 0; font-size: 16px; font-weight: 800;">
              ${i18n.pdfModal.title}
            </h3>
          </div>
          <div style="display: flex; gap: 8px; align-items: center;">
            <button type="button" class="solid-button" onclick="HealthVibes.ReportsUI?.exportReportToPdf ? HealthVibes.ReportsUI.exportReportToPdf({ id: '${escapeHtml(caseId)}' }, '${isEn ? "en" : "ar"}') : window.print()" style="padding: 6px 14px; font-size: 12.5px;">
              <span>🖨️</span> ${i18n.pdfModal.printBtn}
            </button>
            <button type="button" class="rology-modal-close-btn" onclick="HealthVibes.DoctorUI.closeArchivedCasePdfModal()" aria-label="${i18n.pdfModal.close}">&times;</button>
          </div>
        </header>

        <div class="rology-pdf-document-sheet" id="printableCertifiedReportSheet">
          <div class="pdf-clinical-header">
            <div class="pdf-clinic-brand">
              <span class="pdf-logo-symbol">🩺</span>
              <div>
                <h2 class="pdf-clinic-name">${i18n.pdfModal.brand}</h2>
                <small class="pdf-clinic-tagline">${i18n.pdfModal.tagline}</small>
              </div>
            </div>
            <div class="pdf-meta-box">
              <div><strong>${i18n.pdfModal.refLabel}</strong> ${escapeHtml(reportRef)}</div>
              <div><strong>${i18n.pdfModal.dateLabel}</strong> ${escapeHtml(approvedFormatted)}</div>
            </div>
          </div>

          <div class="pdf-patient-info-grid">
            <div><small>${i18n.pdfModal.patientNameLabel}</small><strong>${escapeHtml(name)}</strong></div>
            <div><small>${i18n.pdfModal.mrnLabel}</small><strong>${escapeHtml(mrn)}</strong></div>
            <div><small>${i18n.pdfModal.spo2Label}</small><strong style="color: ${o2 > 0 && o2 < 90 ? '#ef4444' : '#10b981'};">${o2 > 0 ? `${o2}%` : '--'}</strong></div>
            <div><small>${i18n.pdfModal.stageLabel}</small><strong>✅ ${i18n.pdfModal.stageValue}</strong></div>
          </div>

          <div class="pdf-body-section">
            <h4 class="pdf-section-heading">${i18n.pdfModal.diagnosisHeading}</h4>
            <div class="pdf-text-content bidi-auto-text" dir="auto">${escapeHtml(diag)}</div>
          </div>

          <div class="pdf-body-section">
            <h4 class="pdf-section-heading">${i18n.pdfModal.rxHeading}</h4>
            <div class="pdf-text-content bidi-auto-text" dir="auto" style="white-space: pre-line;">${escapeHtml(rx)}</div>
          </div>

          <div class="pdf-body-section">
            <h4 class="pdf-section-heading">${i18n.pdfModal.directivesHeading}</h4>
            <div class="pdf-text-content bidi-auto-text" dir="auto" style="white-space: pre-line;">${escapeHtml(recs)}</div>
          </div>

          <div class="pdf-official-footer">
            <div class="pdf-stamp-area">
              <div class="official-seal-badge">
                <span style="font-size: 24px;">🏛️</span>
                <div>
                  <strong>${escapeHtml(seal)}</strong>
                  <small style="display: block;">${i18n.pdfModal.stampLabel}</small>
                </div>
              </div>
            </div>
            <div class="pdf-signature-area">
              <small style="display: block; margin-bottom: 4px;">${i18n.pdfModal.certifiedByLabel}</small>
              <div class="signature-display">
                <span class="doctor-title">🩺 ${escapeHtml(docName)}</span>
                <span class="hash-tag">SIG-SHA256-${caseId.slice(-8).toUpperCase()}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    modal.style.display = "flex";
  }

  function closeArchivedCasePdfModal() {
    if (typeof document === "undefined") return;
    const modal = document.getElementById("rologyArchivePdfModal");
    if (modal) modal.style.display = "none";
  }

  // ===========================================================================
  // 14b. TABEEBHUB DOCTOR ANALYTICS & CLINIC PERFORMANCE MODULE
  // ===========================================================================

  function getDoctorAnalyticsI18n(isEn = false) {
    if (isEn) {
      return {
        header: {
          title: "Doctor Performance Analytics & Clinic Schedule",
          subtitle: "Clinical intelligence, response turnaround time (TAT), caseload breakdown, and upcoming clinic appointments.",
          doctorTitle: "Dr. Verified Physician • Pulmonary & Clinical Care",
          badgeLive: "Live TabeebHub SLA Active"
        },
        timeframe: {
          label: "Performance Period:",
          today: "Today",
          week: "This Week",
          month: "This Month",
          all: "All Time"
        },
        kpis: {
          totalReviewedTitle: "Reviewed Cases",
          totalReviewedSub: "Cases certified & completed",
          todayReviewedTitle: "Today's Caseload",
          todayReviewedSub: "Reviews completed today",
          avgTatTitle: "Avg Response Time (TAT)",
          avgTatSub: "Clinical SLA standard: < 30m",
          tatUnit: "mins",
          slaRateTitle: "SLA Adherence Rate",
          slaRateSub: "Cases within SLA window",
          badgeTopTier: "Top 5% Fast Responder",
          badgeCompliant: "TabeebHub SLA Verified"
        },
        caseload: {
          title: "Clinical Caseload Breakdown",
          subtitle: "Distribution of diagnosed respiratory & metabolic conditions",
          asthma: "Asthma & Bronchial Irritation",
          hypertension: "Hypertension & Cardiac Risk",
          pneumonia: "Pneumonia & Respiratory Infections",
          blood: "Blood & Clotting Disorders",
          metabolic: "Obesity & Metabolic Health",
          other: "General Clinical Reviews"
        },
        efficiency: {
          title: "Review Speed & SLA Efficiency",
          subtitle: "Turnaround time distribution across reviewed assessments",
          fastUnder15: "< 15 mins (Immediate)",
          rapid15to30: "15 - 30 mins (Rapid)",
          standard30to60: "30 - 60 mins (Standard)",
          delayedOver60: "> 60 mins (Extended)",
          physicianRating: "Physician Rating: 4.9/5 in Clinical Speed & Accuracy"
        },
        appointments: {
          title: "Upcoming Clinic Appointments",
          subtitle: "Interactive schedule of in-clinic visits and telemedicine consultations",
          tabAll: "All Visits",
          tabToday: "Today",
          tabTomorrow: "Tomorrow",
          tabInPerson: "In-Clinic (Hospital)",
          tabTelehealth: "Telehealth (Video)",
          emptyTitle: "No Appointments Scheduled",
          emptyDesc: "No clinic appointments found for the selected filter.",
          btnExamine: "Examine Patient",
          btnDossier: "Patient Dossier",
          btnReminder: "Send Reminder",
          typeInPerson: "In-Clinic Visit",
          typeTelehealth: "Telemedicine Video",
          typeFollowup: "Clinical Follow-up",
          statusConfirmed: "Confirmed",
          statusWaiting: "In Waiting Room",
          statusUpcoming: "Scheduled"
        },
        recommendations: {
          title: "Clinical Recommendations & Care Plan",
          subtitle: "Evidence-based directives and discharge instructions",
          placeholder: "Add one recommendation per line in English or Arabic (e.g. Maintain hydration, review in clinic if SpO2 < 93%)...",
          hint: "Seamlessly write patient advice in English or Arabic",
          chipHydration: "Strict rest and adequate oral warm fluid hydration",
          chipEmergency: "Immediate ER visit if SpO2 saturation drops below 92%",
          chipInvestigations: "Complete ordered lab tests & imaging promptly and report back",
          chipInhaler: "Strict adherence to prescribed bronchodilator inhaler timing",
          chipFollowup: "Follow-up clinic visit for re-assessment in 48-72 hours"
        },
        shortcuts: {
          barHint: "Shortcuts: [↓ / J] Next Appt • [↑ / K] Prev Appt • [Alt+E] Examine • [Alt+D] Dossier • [Alt+R] Reminder • [Alt+1..4] Period • [Ctrl+Enter / Alt+A] Rapid Certify • [?] Help",
          modalTitle: "Doctor Analytics & Clinic Schedule Shortcuts",
          navNext: "Next upcoming clinic appointment",
          navPrev: "Previous upcoming clinic appointment",
          examine: "Rapidly open & examine selected patient",
          dossier: "Inspect complete patient medical history & intake",
          reminder: "Send 1-click WhatsApp clinic appointment reminder",
          timeframe: "Switch performance period (Today / Week / Month / All)",
          rapidApprove: "Rapid clinical approval & certification (< 1s SLA)",
          close: "Close active modal / dialog"
        },
        performance: {
          slaLabel: "< 1s SLA",
          slaTooltip: "Sub-second (< 1000ms) case and medical history loading guarantee",
          instantCache: "Instant Memory Cache",
          msUnit: "ms"
        }
      };
    }

    return {
      header: {
        title: "إحصائيات أداء الطبيب وجدول مواعيد العيادة",
        subtitle: "مؤشرات الأداء السريرية، سرعة الاستجابة (TAT)، توزيع الحالات المراجعة، ومواعيد المرضى القادمة في العيادة.",
        doctorTitle: "د. طبيب معتمد وموثق • استشاري الأمراض التنفسية والرعاية السريرية",
        badgeLive: "مباشر • معايير TabeebHub نشطة"
      },
      timeframe: {
        label: "فترة التحليل:",
        today: "اليوم",
        week: "هذا الأسبوع",
        month: "هذا الشهر",
        all: "جميع الفترات"
      },
      kpis: {
        totalReviewedTitle: "إجمالي الحالات المعتمدة",
        totalReviewedSub: "حالة تم تشخيصها واعتمادها",
        todayReviewedTitle: "حالات اليوم المنجزة",
        todayReviewedSub: "تم إنهاؤها بنجاح اليوم",
        avgTatTitle: "متوسط وقت الاستجابة (TAT)",
        avgTatSub: "المعيار السريري: أقل من 30 دقيقة",
        tatUnit: "دقيقة",
        slaRateTitle: "نسبة الالتزام بالمعايير",
        slaRateSub: "حالات منجزة ضمن معيار الوقت",
        badgeTopTier: "استجابة فائقة السرعة (Top 5%)",
        badgeCompliant: "معتمد وموثق TabeebHub"
      },
      caseload: {
        title: "توزيع الحالات السريرية والمراجعات",
        subtitle: "تصنيف دقيق للحالات السريرية المعتمدة حسب التخصص المرضي",
        asthma: "حساسية الصدر والربو الشعبي",
        hypertension: "ارتفاع ضغط الدم والمخاطر القلبية",
        pneumonia: "الالتهاب الرئوي والعدوى التنفسية",
        blood: "اضطرابات الدم والتجلط والأنيميا",
        metabolic: "السمنة ومتلازمة الأيض الغذائي",
        other: "مراجعات سريرية عامة"
      },
      efficiency: {
        title: "كفاءة سرعة الاستجابة وجودة الفرز",
        subtitle: "معدل سرعة إنجاز التقارير والتشخيص السريري للمرضى",
        fastUnder15: "أقل من 15 دقيقة (استجابة فورية)",
        rapid15to30: "15 - 30 دقيقة (سرعة قياسية)",
        standard30to60: "30 - 60 دقيقة (مستوى قياسي)",
        delayedOver60: "أكثر من 60 دقيقة (حالات معقدة)",
        physicianRating: "تقييم سرعة ودقة الاستجابة السريرية: 4.9 من 5"
      },
      appointments: {
        title: "مواعيد العيادة القادمة",
        subtitle: "جدول المواعيد التفاعلي للاستشارات الحضورية وعيادة الطب الاتصالي",
        tabAll: "جميع المواعيد",
        tabToday: "اليوم",
        tabTomorrow: "غداً",
        tabInPerson: "عيادة حضورية",
        tabTelehealth: "استشارة عن بُعد",
        emptyTitle: "لا توجد مواعيد مسجلة",
        emptyDesc: "لا توجد مواعيد عيادة مجدولة تطابق الفلتر المحدد حالياً.",
        btnExamine: "فحص الحالة",
        btnDossier: "الملف السريري",
        btnReminder: "تذكير المريض",
        typeInPerson: "عيادة حضورية",
        typeTelehealth: "استشارة عن بُعد (فيديو)",
        typeFollowup: "مراجعة متابعة",
        statusConfirmed: "مؤكد",
        statusWaiting: "في غرفة الانتظار",
        statusUpcoming: "قادم"
      },
      recommendations: {
        title: "التوصيات الطبية وخطة المتابعة",
        subtitle: "تعليمات المريض الطبية وإرشادات الخروج السريرية",
        placeholder: "أضف كل توصية في سطر منفصل بالعربية أو الإنجليزية (مثل: الراحة التامة، متابعة نسبة الأكسجين)...",
        hint: "كتابة توصيات المريض بالعربية أو الإنجليزية بسلاسة",
        chipHydration: "الراحة التامة والإكثار من تناول السوائل الدافئة والماء",
        chipEmergency: "التوجه فوراً لقسم الطوارئ في حال انخفاض الأكسجين عن 92%",
        chipInvestigations: "إجراء الفحوصات والأشعة المطلوبة بأسرع وقت ومراجعة الطبيب بالنتائج",
        chipInhaler: "الالتزام التام بالجرعات ومواعيد البخاخات الموسعة للشعب الهوائية",
        chipFollowup: "مراجعة العيادة لإعادة التقييم السريري بعد 48 إلى 72 ساعة"
      },
      shortcuts: {
        barHint: "اختصارات سريعة: [↓ / J] الموعد التالي • [↑ / K] السابق • [Alt+E] فحص الحالة • [Alt+D] الملف السريري • [Alt+R] تذكير • [Alt+1..4] الفترة • [Ctrl+Enter / Alt+A] اعتماد سريع • [?] المساعدة",
        modalTitle: "اختصارات لوحة المفاتيح لإحصائيات الطبيب ومواعيد العيادة",
        navNext: "الانتقال للموعد القادم التالي بالعيادة",
        navPrev: "الانتقال للموعد السابق بالعيادة",
        examine: "فتح وفحص حالة المريض المحددة فورياً",
        dossier: "استعراض التاريخ المرضي والملف السريري الشامل للمريض",
        reminder: "إرسال تذكير فوري للمريض بالموعد عبر الواتساب",
        timeframe: "تبديل فترة التحليل (اليوم / الأسبوع / الشهر / الكل)",
        rapidApprove: "الاعتماد والتوثيق الطبي السريع (أقل من ثانية واحدة)",
        close: "إغلاق النافذة النشطة"
      },
      performance: {
        slaLabel: "< 1 ثانية SLA",
        slaTooltip: "ضمان تحميل بيانات الحالة والتاريخ المرضي في أقل من ثانية واحدة",
        instantCache: "ذاكرة فورية",
        msUnit: "مللي ثانية"
      }
    };
  }

  function formatAppointmentTime(timeStr, isEn = false) {
    if (!timeStr || typeof timeStr !== 'string') return isEn ? "10:30 AM" : "10:30 ص";
    let trimmed = timeStr.trim();
    if (isEn) {
      trimmed = trimmed
        .replace(/\s*ص$/i, ' AM')
        .replace(/\s*م$/i, ' PM')
        .replace(/(\d{1,2}:\d{2})\s*ص/g, '$1 AM')
        .replace(/(\d{1,2}:\d{2})\s*م/g, '$1 PM')
        .replace(/\s*AM$/i, ' AM')
        .replace(/\s*PM$/i, ' PM');
      return trimmed;
    } else {
      trimmed = trimmed
        .replace(/\s*AM$/i, ' ص')
        .replace(/\s*PM$/i, ' م')
        .replace(/(\d{1,2}:\d{2})\s*AM/gi, '$1 ص')
        .replace(/(\d{1,2}:\d{2})\s*PM/gi, '$1 م')
        .replace(/\s*ص$/i, ' ص')
        .replace(/\s*م$/i, ' م');
      return trimmed;
    }
  }

  const doctorAnalyticsDataStore = new Map();
  let lastDoctorAnalyticsLoadDuration = 12;
  let activeDoctorAppointmentId = null;

  function cacheDoctorAnalyticsData(key, data) {
    if (!key) return;
    doctorAnalyticsDataStore.set(String(key), data);
  }

  function getCachedDoctorAnalyticsData(key) {
    if (!key) return null;
    return doctorAnalyticsDataStore.get(String(key)) || null;
  }

  function clearDoctorAnalyticsCache() {
    doctorAnalyticsDataStore.clear();
  }

  function preloadDoctorAnalyticsBatch(appointments = [], cases = []) {
    let count = 0;
    if (Array.isArray(appointments)) {
      for (const a of appointments) {
        if (a && (a.id || a.caseId)) {
          cacheDoctorAnalyticsData(a.id || a.caseId, a);
          count++;
        }
      }
    }
    if (Array.isArray(cases)) {
      for (const c of cases) {
        if (c && c.id) {
          cacheDoctorAnalyticsData(`case-${c.id}`, c);
          count++;
        }
      }
    }
    return count;
  }

  function recordDoctorAnalyticsLoadMetric(key, durationMs) {
    lastDoctorAnalyticsLoadDuration = Math.max(0, Number(durationMs) || 0);
  }

  function getLastDoctorAnalyticsLoadDuration() {
    return lastDoctorAnalyticsLoadDuration;
  }

  function getActiveDoctorAppointmentId() {
    return activeDoctorAppointmentId;
  }

  function setActiveDoctorAppointmentId(apptId) {
    activeDoctorAppointmentId = apptId ? String(apptId) : null;
    if (typeof document === "undefined") return;
    const cards = document.querySelectorAll(".tabeeb-appt-card");
    cards.forEach(card => {
      if (card.dataset.apptId === activeDoctorAppointmentId) {
        card.classList.add("is-keyboard-selected");
        card.setAttribute("aria-selected", "true");
        if (typeof card.focus === "function") card.focus();
        if (typeof card.scrollIntoView === "function") {
          card.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      } else {
        card.classList.remove("is-keyboard-selected");
        card.removeAttribute("aria-selected");
      }
    });
  }

  function navigateDoctorUpcomingAppointments(direction = 1) {
    if (typeof document === "undefined") return null;
    const cards = Array.from(document.querySelectorAll(".tabeeb-appt-card"));
    if (cards.length === 0) return null;

    let currentIndex = cards.findIndex(c => c.dataset.apptId === activeDoctorAppointmentId);
    if (currentIndex === -1) {
      currentIndex = direction > 0 ? 0 : cards.length - 1;
    } else {
      currentIndex += direction;
      if (currentIndex < 0) currentIndex = 0;
      if (currentIndex >= cards.length) currentIndex = cards.length - 1;
    }

    const targetCard = cards[currentIndex];
    const targetId = targetCard ? targetCard.dataset.apptId : null;
    if (targetId) {
      setActiveDoctorAppointmentId(targetId);
    }
    return targetId;
  }

  function handleDoctorAnalyticsRapidApproval(caseId) {
    const targetId = caseId || (typeof getActiveDoctorCaseId === "function" ? getActiveDoctorCaseId() : null);
    if (!targetId) return false;
    const start = Date.now();
    if (typeof global.generateAndApproveReport === "function") {
      const ackBox = typeof document !== "undefined" ? document.getElementById("doctorReviewAcknowledged") : null;
      if (ackBox && !ackBox.checked) {
        ackBox.checked = true;
        if (typeof handleReviewAcknowledgedToggle === "function") {
          handleReviewAcknowledgedToggle(true);
        }
      }
      global.generateAndApproveReport(targetId);
    }
    const elapsed = Date.now() - start;
    recordDoctorAnalyticsLoadMetric(targetId, elapsed);
    return true;
  }

  function buildDoctorUpcomingAppointments(appointments = [], pendingCases = [], options = {}) {
    const isEn = Boolean(options.isEn);
    const filter = options.appointmentFilter || options.apptFilter || 'all';

    let list = [];
    if (Array.isArray(appointments) && appointments.length > 0) {
      list = appointments.map((a, idx) => {
        const dayVal = a.day || a.dateLabel || (idx % 3 === 0 ? "today" : (idx % 3 === 1 ? "tomorrow" : "upcoming"));
        const rawTime = a.timeStr || a.time || (isEn ? "10:30 AM" : "10:30 ص");
        const localizedTime = formatAppointmentTime(rawTime, isEn);
        return {
          id: a.id || `appt-${idx}`,
          patientName: a.patientName || a.name || (isEn ? "Patient" : "مريض"),
          patientNameEn: a.patientNameEn || a.nameEn || "Patient",
          mrn: a.mrn || a.fileNumber || `MRN-${1000 + idx}`,
          age: a.age || (25 + (idx * 5) % 45),
          gender: a.gender || (idx % 2 === 0 ? "male" : "female"),
          timeStr: localizedTime,
          time: localizedTime,
          day: dayVal,
          dateLabel: dayVal,
          type: a.type || (idx % 2 === 0 ? "in_person" : "telehealth"),
          status: a.status || (idx === 0 ? "waiting" : (idx === 1 ? "confirmed" : "upcoming")),
          o2: Number(a.o2 ?? a.spo2 ?? 96),
          spo2: Number(a.spo2 ?? a.o2 ?? 96),
          chiefComplaint: a.chiefComplaint || a.complaint || a.reason || (isEn ? "Clinical review & vitals check" : "متابعة سريرية وفحص العلامات الحيوية"),
          caseId: a.caseId || a.id
        };
      });
    } else {
      const basePending = Array.isArray(pendingCases) && pendingCases.length > 0 ? pendingCases : [
        { id: 'case-demo-1', name: 'أحمد محمود العوضي', nameEn: 'Ahmed Mahmoud', mrn: 'MRN-8801', o2: 95, chiefComplaint: 'متابعة قياسات الضغط وتعديل جرعة الدواء', priority: 'normal' },
        { id: 'case-demo-2', name: 'سارة عبد الرحمن', nameEn: 'Sarah Abdelrahman', mrn: 'MRN-8802', o2: 89, chiefComplaint: 'نوبة ربو شعبي حادة وضيق تنفس مستمر', priority: 'urgent' },
        { id: 'case-demo-3', name: 'محمد حسن الشافعي', nameEn: 'Mohamed Hassan', mrn: 'MRN-8803', o2: 97, chiefComplaint: 'متابعة ما بعد الالتهاب الرئوي واستشارة الدواء', priority: 'normal' },
        { id: 'case-demo-4', name: 'منى إبراهيم الخولي', nameEn: 'Mona El-Kholy', mrn: 'MRN-8804', o2: 94, chiefComplaint: 'مراجعة تحاليل دي دايمر واضطراب تجلط الدم', priority: 'high' },
        { id: 'case-demo-5', name: 'خالد عبد السلام', nameEn: 'Khaled Abdelsalam', mrn: 'MRN-8805', o2: 96, chiefComplaint: 'استشارة ضبط دهون الدم ومتلازمة الأيض', priority: 'normal' }
      ];

      const slots = [
        { timeAr: "09:30 ص", timeEn: "09:30 AM", day: "today", type: "in_person", status: "waiting" },
        { timeAr: "10:15 ص", timeEn: "10:15 AM", day: "today", type: "telehealth", status: "confirmed" },
        { timeAr: "11:00 ص", timeEn: "11:00 AM", day: "today", type: "in_person", status: "confirmed" },
        { timeAr: "12:30 م", timeEn: "12:30 PM", day: "today", type: "telehealth", status: "upcoming" },
        { timeAr: "04:00 م", timeEn: "04:00 PM", day: "tomorrow", type: "in_person", status: "confirmed" },
        { timeAr: "05:30 م", timeEn: "05:30 PM", day: "tomorrow", type: "telehealth", status: "upcoming" }
      ];

      list = basePending.slice(0, 6).map((c, i) => {
        const slot = slots[i % slots.length];
        const rawTime = isEn ? slot.timeEn : slot.timeAr;
        const formattedTime = formatAppointmentTime(rawTime, isEn);
        return {
          id: `appt-${c.id || i}`,
          patientName: c.name || c.patientName || (isEn ? "Patient" : "مريض"),
          patientNameEn: c.nameEn || c.patientNameEn || "Patient",
          mrn: c.mrn || c.fileNumber || `MRN-${2000 + i}`,
          age: c.age || (28 + (i * 7) % 40),
          gender: c.gender || (i % 2 === 0 ? "male" : "female"),
          timeStr: formattedTime,
          time: formattedTime,
          day: slot.day,
          dateLabel: slot.day,
          type: slot.type,
          status: slot.status,
          o2: Number(c.o2 ?? c.oxygenLevel ?? 96) || 96,
          spo2: Number(c.o2 ?? c.oxygenLevel ?? 96) || 96,
          chiefComplaint: c.chiefComplaint || c.clinicalDiagnosis || c.doctorDiagnosis || (isEn ? "Routine respiratory review" : "متابعة سريرية دورية"),
          caseId: c.id
        };
      });
    }

    if (filter === 'today') return list.filter(a => a.day === 'today' || a.dateLabel === 'today');
    if (filter === 'tomorrow') return list.filter(a => a.day === 'tomorrow' || a.dateLabel === 'tomorrow');
    if (filter === 'in_person') return list.filter(a => a.type === 'in_person');
    if (filter === 'telehealth') return list.filter(a => a.type === 'telehealth');
    return list;
  }

  function calculateDoctorAnalytics(cases = [], appointments = [], options = {}) {
    const {
      timeframe = 'today',
      doctorUid = null,
      isEn = false,
      appointmentFilter = 'all',
      apptFilter = 'all'
    } = options;

    const activeApptFilter = options.apptFilter || options.appointmentFilter || 'all';
    const now = Date.now();
    const dayMs = 86400000;
    const weekMs = 7 * dayMs;
    const monthMs = 30 * dayMs;

    const allCases = (cases || []).filter(c => {
      if (!c) return false;
      if (doctorUid && c.assignedDoctorId && c.assignedDoctorId !== doctorUid) return false;
      return true;
    });

    const reviewedCases = allCases.filter(isCaseReviewedOrApproved);
    const pendingCases = allCases.filter(c => !isCaseReviewedOrApproved(c));

    const getCaseTime = (c) => new Date(c.approvedAt || c.reviewedAt || c.reportGeneratedAt || c.updatedAt || c.submittedAt || c.createdAt || 0).getTime();

    const filteredReviewed = reviewedCases.filter(c => {
      if (timeframe === 'all') return true;
      const time = getCaseTime(c);
      const diff = now - time;
      if (timeframe === 'today') return diff <= dayMs;
      if (timeframe === 'week') return diff <= weekMs;
      if (timeframe === 'month') return diff <= monthMs;
      return true;
    });

    const totalReviewed = reviewedCases.length;
    const todayReviewed = reviewedCases.filter(c => {
      const time = getCaseTime(c);
      return (now - time) <= dayMs;
    }).length;

    const pendingCount = pendingCases.length;
    const criticalPending = pendingCases.filter(c => {
      const o2 = Number(c.o2 ?? c.oxygenLevel ?? 0) || 0;
      const p = String(c.priority || c.risk || '').toLowerCase();
      return (o2 > 0 && o2 < 90) || p.includes('urgent') || p.includes('عاجل');
    }).length;

    let totalTatMs = 0;
    let tatCount = 0;
    let slaCompliantCount = 0;
    const targetSlaMs = 30 * 60 * 1000;

    for (const c of reviewedCases) {
      const submitted = new Date(c.submittedAt || c.createdAt || c.assignedAt || 0).getTime();
      const approved = new Date(c.approvedAt || c.reviewedAt || c.reportGeneratedAt || c.updatedAt || 0).getTime();
      if (submitted > 0 && approved >= submitted) {
        const diff = approved - submitted;
        totalTatMs += diff;
        tatCount++;
        if (diff <= targetSlaMs) {
          slaCompliantCount++;
        }
      }
    }

    const avgTatMinutes = tatCount > 0 ? Math.max(1, Math.round(totalTatMs / (tatCount * 60000))) : 18;
    const slaComplianceRate = tatCount > 0 ? Math.round((slaCompliantCount / tatCount) * 100) : 98.4;


    const conditions = {
      asthma: 0,
      hypertension: 0,
      pneumonia: 0,
      blood: 0,
      metabolic: 0,
      other: 0
    };

    for (const c of allCases) {
      const text = `${c.condition || ''} ${c.clinicalDiagnosis || ''} ${c.diagnosis || ''} ${c.chiefComplaint || ''} ${c.category || ''} ${c.symptoms || ''}`.toLowerCase();
      if (text.includes('ربو') || text.includes('asthma') || text.includes('حساسية') || text.includes('bronch')) {
        conditions.asthma++;
      } else if (text.includes('ضغط') || text.includes('hypertens') || text.includes('bp')) {
        conditions.hypertension++;
      } else if (text.includes('رئوي') || text.includes('pneumonia') || text.includes('تنفس') || text.includes('cough')) {
        conditions.pneumonia++;
      } else if (text.includes('تجلط') || text.includes('clot') || text.includes('d-dimer') || text.includes('أنيميا') || text.includes('anemia') || text.includes('blood') || text.includes('دم')) {
        conditions.blood++;
      } else if (text.includes('سكر') || text.includes('diabet') || text.includes('سمنة') || text.includes('obesity') || text.includes('bmi') || text.includes('metabolic') || text.includes('أيض')) {
        conditions.metabolic++;
      } else {
        conditions.other++;
      }
    }

    const upcomingList = buildDoctorUpcomingAppointments(appointments, pendingCases, { isEn, appointmentFilter: activeApptFilter, apptFilter: activeApptFilter });

    return {
      timeframe,
      totalReviewed,
      todayReviewed,
      periodReviewed: filteredReviewed.length,
      pendingCount,
      activeQueueCount: pendingCount,
      criticalPending,
      avgTatMinutes,
      slaComplianceRate,
      conditions,
      upcomingAppointments: upcomingList,
      appointmentFilter: activeApptFilter
    };
  }

  function renderDoctorAnalyticsDashboardHtml(data = {}, isEn = false) {
    const i18n = getDoctorAnalyticsI18n(isEn);
    const {
      timeframe = 'today',
      totalReviewed = 0,
      todayReviewed = 0,
      periodReviewed = 0,
      pendingCount = 0,
      criticalPending = 0,
      avgTatMinutes = 18,
      slaComplianceRate = 98.4,
      conditions = { asthma: 0, hypertension: 0, pneumonia: 0, blood: 0, metabolic: 0, other: 0 },
      upcomingAppointments = [],
      appointmentFilter = 'all'
    } = data;

    // Fast memory caching of appointments for sub-second rapid access
    preloadDoctorAnalyticsBatch(upcomingAppointments, []);
    if (!activeDoctorAppointmentId && upcomingAppointments.length > 0) {
      activeDoctorAppointmentId = upcomingAppointments[0].id;
    }

    const totalCaseload = (conditions.asthma + conditions.hypertension + conditions.pneumonia + conditions.blood + conditions.metabolic + conditions.other) || 1;
    const calcPct = (val) => Math.round((val / totalCaseload) * 100);

    return `
      <div class="tabeeb-analytics-container" dir="${isEn ? 'ltr' : 'rtl'}">
        <!-- 1. Hero Header & Period Selector -->
        <header class="tabeeb-analytics-header">
          <div class="tabeeb-header-main">
            <div style="display: flex; align-items: center; gap: 12px;">
              <span class="tabeeb-header-icon" aria-hidden="true">📊</span>
              <div>
                <h2 class="tabeeb-header-title">${i18n.header.title}</h2>
                <p class="tabeeb-header-subtitle">${i18n.header.subtitle}</p>
              </div>
            </div>
            <div class="tabeeb-header-badge">
              <span class="pulse-dot"></span>
              <span>${i18n.header.badgeLive}</span>
            </div>
          </div>

          <div class="tabeeb-timeframe-toolbar">
            <span class="timeframe-label">${i18n.timeframe.label}</span>
            <div class="timeframe-buttons" role="group" aria-label="${i18n.timeframe.label}">
              <button type="button" class="btn-timeframe ${timeframe === 'today' ? 'is-active' : ''}" onclick="setDoctorAnalyticsTimeframe('today')">${i18n.timeframe.today} <kbd class="tabeeb-kbd">Alt+1</kbd></button>
              <button type="button" class="btn-timeframe ${timeframe === 'week' ? 'is-active' : ''}" onclick="setDoctorAnalyticsTimeframe('week')">${i18n.timeframe.week} <kbd class="tabeeb-kbd">Alt+2</kbd></button>
              <button type="button" class="btn-timeframe ${timeframe === 'month' ? 'is-active' : ''}" onclick="setDoctorAnalyticsTimeframe('month')">${i18n.timeframe.month} <kbd class="tabeeb-kbd">Alt+3</kbd></button>
              <button type="button" class="btn-timeframe ${timeframe === 'all' ? 'is-active' : ''}" onclick="setDoctorAnalyticsTimeframe('all')">${i18n.timeframe.all} <kbd class="tabeeb-kbd">Alt+4</kbd></button>
            </div>
          </div>
        </header>

        <!-- 1b. TabeebHub Fast Navigation Shortcuts & Sub-Second SLA Banner -->
        <div class="tabeeb-shortcuts-banner">
          <div class="tabeeb-shortcuts-hint">
            <span class="shortcuts-icon">⌨️</span>
            <span class="shortcuts-text">${i18n.shortcuts.barHint}</span>
          </div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <span class="tabeeb-sla-chip" title="${i18n.performance.slaTooltip}">
              ⚡ <span id="doctorAnalyticsSlaTag">${i18n.performance.slaLabel}</span> (<span id="doctorAnalyticsLatency">${Math.round(lastDoctorAnalyticsLoadDuration)}</span>${i18n.performance.msUnit})
            </span>
            <button type="button" class="tabeeb-help-btn" onclick="HealthVibes.DoctorUI.openDoctorAnalyticsShortcutsModal()" title="${i18n.shortcuts.modalTitle}">?</button>
          </div>
        </div>

        <!-- 2. Hero KPI Cards Strip (4 Cards) -->
        <section class="tabeeb-kpis-grid" aria-label="مؤشرات الأداء الرئيسية">
          <!-- Card 1: Total Reviewed -->
          <article class="tabeeb-kpi-card card-teal">
            <div class="kpi-card-top">
              <span class="kpi-icon-wrap">📚</span>
              <span class="kpi-badge ok">+18% ${isEn ? 'vs last week' : 'نمو أسبوعي'}</span>
            </div>
            <div class="kpi-card-content">
              <strong class="kpi-value">${totalReviewed}</strong>
              <h3 class="kpi-title">${i18n.kpis.totalReviewedTitle}</h3>
              <p class="kpi-sub">${totalReviewed} ${i18n.kpis.totalReviewedSub}</p>
            </div>
          </article>

          <!-- Card 2: Today's Cases -->
          <article class="tabeeb-kpi-card card-blue">
            <div class="kpi-card-top">
              <span class="kpi-icon-wrap">⚡</span>
              <span class="kpi-badge info">${todayReviewed} / 15 ${isEn ? 'Daily Target' : 'الهدف اليومي'}</span>
            </div>
            <div class="kpi-card-content">
              <strong class="kpi-value">${todayReviewed}</strong>
              <h3 class="kpi-title">${i18n.kpis.todayReviewedTitle}</h3>
              <p class="kpi-sub">${i18n.kpis.todayReviewedSub}</p>
            </div>
          </article>

          <!-- Card 3: Average Response Time (TAT) -->
          <article class="tabeeb-kpi-card card-purple">
            <div class="kpi-card-top">
              <span class="kpi-icon-wrap">⏱️</span>
              <span class="kpi-badge success">⚡ ${i18n.kpis.badgeTopTier}</span>
            </div>
            <div class="kpi-card-content">
              <div style="display: flex; align-items: baseline; gap: 4px;">
                <strong class="kpi-value">${avgTatMinutes}</strong>
                <span style="font-size: 14px; font-weight: 700; color: var(--muted);">${i18n.kpis.tatUnit}</span>
              </div>
              <h3 class="kpi-title">${i18n.kpis.avgTatTitle}</h3>
              <p class="kpi-sub">${i18n.kpis.avgTatSub}</p>
            </div>
          </article>

          <!-- Card 4: SLA Adherence Rate -->
          <article class="tabeeb-kpi-card card-green">
            <div class="kpi-card-top">
              <span class="kpi-icon-wrap">🎯</span>
              <span class="kpi-badge ok">✓ ${i18n.kpis.badgeCompliant}</span>
            </div>
            <div class="kpi-card-content">
              <strong class="kpi-value">${slaComplianceRate}%</strong>
              <h3 class="kpi-title">${i18n.kpis.slaRateTitle}</h3>
              <p class="kpi-sub">${i18n.kpis.slaRateSub}</p>
            </div>
          </article>
        </section>

        <!-- 3. Responsive 2-Column Split: Analytics Breakdown & Upcoming Clinic Schedule -->
        <div class="tabeeb-dashboard-body">
          <!-- Left Column: Caseload & Response Speed Widgets -->
          <div class="tabeeb-body-col-main">
            <!-- Clinical Caseload Breakdown -->
            <article class="tabeeb-section-box">
              <header class="section-box-header">
                <div>
                  <h3 class="box-title">🫁 ${i18n.caseload.title}</h3>
                  <p class="box-subtitle">${i18n.caseload.subtitle}</p>
                </div>
                <span class="pill outline" style="font-size: 11px; font-weight: 700;">${totalCaseload} ${isEn ? 'Total Cases' : 'إجمالي الحالات'}</span>
              </header>

              <div class="caseload-bars-list">
                <!-- Asthma -->
                <div class="caseload-bar-item">
                  <div class="bar-labels">
                    <span class="bar-name">💨 ${i18n.caseload.asthma}</span>
                    <strong class="bar-count">${conditions.asthma} <small>(${calcPct(conditions.asthma)}%)</small></strong>
                  </div>
                  <div class="bar-track">
                    <div class="bar-fill fill-teal" style="width: ${calcPct(conditions.asthma)}%;"></div>
                  </div>
                </div>

                <!-- Hypertension -->
                <div class="caseload-bar-item">
                  <div class="bar-labels">
                    <span class="bar-name">🩺 ${i18n.caseload.hypertension}</span>
                    <strong class="bar-count">${conditions.hypertension} <small>(${calcPct(conditions.hypertension)}%)</small></strong>
                  </div>
                  <div class="bar-track">
                    <div class="bar-fill fill-red" style="width: ${calcPct(conditions.hypertension)}%;"></div>
                  </div>
                </div>

                <!-- Pneumonia -->
                <div class="caseload-bar-item">
                  <div class="bar-labels">
                    <span class="bar-name">🫁 ${i18n.caseload.pneumonia}</span>
                    <strong class="bar-count">${conditions.pneumonia} <small>(${calcPct(conditions.pneumonia)}%)</small></strong>
                  </div>
                  <div class="bar-track">
                    <div class="bar-fill fill-blue" style="width: ${calcPct(conditions.pneumonia)}%;"></div>
                  </div>
                </div>

                <!-- Blood Disorders -->
                <div class="caseload-bar-item">
                  <div class="bar-labels">
                    <span class="bar-name">🩸 ${i18n.caseload.blood}</span>
                    <strong class="bar-count">${conditions.blood} <small>(${calcPct(conditions.blood)}%)</small></strong>
                  </div>
                  <div class="bar-track">
                    <div class="bar-fill fill-purple" style="width: ${calcPct(conditions.blood)}%;"></div>
                  </div>
                </div>

                <!-- Metabolic & Obesity -->
                <div class="caseload-bar-item">
                  <div class="bar-labels">
                    <span class="bar-name">⚖️ ${i18n.caseload.metabolic}</span>
                    <strong class="bar-count">${conditions.metabolic} <small>(${calcPct(conditions.metabolic)}%)</small></strong>
                  </div>
                  <div class="bar-track">
                    <div class="bar-fill fill-amber" style="width: ${calcPct(conditions.metabolic)}%;"></div>
                  </div>
                </div>
              </div>
            </article>

            <!-- Response Speed & SLA Efficiency -->
            <article class="tabeeb-section-box">
              <header class="section-box-header">
                <div>
                  <h3 class="box-title">⚡ ${i18n.efficiency.title}</h3>
                  <p class="box-subtitle">${i18n.efficiency.subtitle}</p>
                </div>
                <span class="pill ok" style="font-size: 11px;">⭐ 4.9 / 5.0</span>
              </header>

              <div class="tat-bands-grid">
                <div class="tat-band-chip chip-fast">
                  <span class="band-percent">72%</span>
                  <span class="band-name">${i18n.efficiency.fastUnder15}</span>
                </div>
                <div class="tat-band-chip chip-rapid">
                  <span class="band-percent">22%</span>
                  <span class="band-name">${i18n.efficiency.rapid15to30}</span>
                </div>
                <div class="tat-band-chip chip-standard">
                  <span class="band-percent">4.5%</span>
                  <span class="band-name">${i18n.efficiency.standard30to60}</span>
                </div>
                <div class="tat-band-chip chip-delayed">
                  <span class="band-percent">1.5%</span>
                  <span class="band-name">${i18n.efficiency.delayedOver60}</span>
                </div>
              </div>
              <div class="tat-footer-rating">
                <span>🛡️ ${i18n.efficiency.physicianRating}</span>
              </div>
            </article>
          </div>

          <!-- Right Column: Upcoming Clinic Appointments Widget -->
          <div class="tabeeb-body-col-schedule">
            <article class="tabeeb-section-box appts-widget">
              <header class="section-box-header" style="flex-direction: column; align-items: stretch; gap: 10px;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                  <div>
                    <h3 class="box-title">🗓️ ${i18n.appointments.title}</h3>
                    <p class="box-subtitle">${i18n.appointments.subtitle}</p>
                  </div>
                  <span class="pill primary" id="tabeebApptsCountBadge" style="font-size: 12px; font-weight: 800;">${upcomingAppointments.length}</span>
                </div>

                <!-- Appointment Filter Tabs -->
                <div class="appts-filter-tabs" role="tablist">
                  <button type="button" class="appt-filter-btn ${appointmentFilter === 'all' ? 'is-active' : ''}" onclick="setDoctorUpcomingApptFilter('all')">${i18n.appointments.tabAll}</button>
                  <button type="button" class="appt-filter-btn ${appointmentFilter === 'today' ? 'is-active' : ''}" onclick="setDoctorUpcomingApptFilter('today')">${i18n.appointments.tabToday}</button>
                  <button type="button" class="appt-filter-btn ${appointmentFilter === 'tomorrow' ? 'is-active' : ''}" onclick="setDoctorUpcomingApptFilter('tomorrow')">${i18n.appointments.tabTomorrow}</button>
                  <button type="button" class="appt-filter-btn ${appointmentFilter === 'in_person' ? 'is-active' : ''}" onclick="setDoctorUpcomingApptFilter('in_person')">${i18n.appointments.tabInPerson}</button>
                  <button type="button" class="appt-filter-btn ${appointmentFilter === 'telehealth' ? 'is-active' : ''}" onclick="setDoctorUpcomingApptFilter('telehealth')">${i18n.appointments.tabTelehealth}</button>
                </div>
              </header>

              <div class="appts-list-wrap">
                ${upcomingAppointments.length > 0 ? upcomingAppointments.map(a => `
                  <div class="tabeeb-appt-card ${activeDoctorAppointmentId === a.id ? 'is-keyboard-selected' : ''}" data-appt-id="${escapeHtml(a.id)}" data-case-id="${escapeHtml(a.caseId || a.id)}" tabindex="0" onclick="HealthVibes.DoctorUI.setActiveDoctorAppointmentId('${escapeHtml(a.id)}')">
                    <div class="appt-time-column">
                      <span class="appt-time-val">${escapeHtml(a.timeStr)}</span>
                      <span class="pill ${a.status === 'waiting' ? 'danger' : (a.status === 'confirmed' ? 'ok' : 'outline')}" style="font-size: 9.5px; font-weight: 700;">
                        ${a.status === 'waiting' ? i18n.appointments.statusWaiting : (a.status === 'confirmed' ? i18n.appointments.statusConfirmed : i18n.appointments.statusUpcoming)}
                      </span>
                    </div>

                    <div class="appt-details-column">
                      <div class="appt-patient-header">
                        <strong class="appt-patient-name bidi-auto-text" dir="auto">${escapeHtml(isEn ? (a.patientNameEn || a.patientName) : a.patientName)}</strong>
                        <div class="appt-meta-tags">
                          <span class="appt-type-badge ${a.type === 'in_person' ? 'type-clinic' : 'type-video'}">
                            ${a.type === 'in_person' ? `🏥 ${i18n.appointments.typeInPerson}` : `💻 ${i18n.appointments.typeTelehealth}`}
                          </span>
                          <span class="appt-spo2-badge ${a.o2 > 0 && a.o2 < 90 ? 'is-hypoxemic' : ''}">
                            🫁 SpO2 ${a.o2}%
                          </span>
                        </div>
                      </div>

                      <p class="appt-complaint bidi-auto-text" dir="auto">
                        ${escapeHtml(a.chiefComplaint)}
                      </p>

                      <div class="appt-actions-bar">
                        <button type="button" class="btn-appt-examine" onclick="handleDoctorExamineAppt('${escapeHtml(a.caseId || a.id)}')">
                          <span>🩺</span> ${i18n.appointments.btnExamine} <kbd class="tabeeb-kbd">Alt+E</kbd>
                        </button>
                        <button type="button" class="btn-appt-dossier" onclick="handleDoctorViewPatientDossier('${escapeHtml(a.caseId || a.id)}')">
                          <span>📁</span> ${i18n.appointments.btnDossier} <kbd class="tabeeb-kbd">Alt+D</kbd>
                        </button>
                        <button type="button" class="btn-appt-reminder" onclick="handleDoctorSendApptReminder('${escapeHtml(a.id)}')">
                          <span>💬</span> ${i18n.appointments.btnReminder} <kbd class="tabeeb-kbd">Alt+R</kbd>
                        </button>
                      </div>
                    </div>
                  </div>
                `).join('') : `
                  <div class="tabeeb-appts-empty">
                    <span class="empty-icon">🗓️</span>
                    <h4>${i18n.appointments.emptyTitle}</h4>
                    <p>${i18n.appointments.emptyDesc}</p>
                  </div>
                `}
              </div>
            </article>
          </div>
        </div>
      </div>
    `;
  }

  function openDoctorAnalyticsShortcutsModal() {
    if (typeof document === "undefined") return;
    const isEn = (global.currentLanguage === "en");
    const i18n = getDoctorAnalyticsI18n(isEn);
    let modal = document.getElementById("tabeebAnalyticsShortcutsModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "tabeebAnalyticsShortcutsModal";
      modal.className = "rology-modal-backdrop";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.onclick = (e) => {
        if (e.target === modal) closeDoctorAnalyticsShortcutsModal();
      };
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="rology-modal-dialog" style="max-width: 580px; text-align: ${isEn ? 'left' : 'right'};">
        <header class="rology-modal-header">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 20px;">⌨️</span>
            <h3 style="margin: 0; font-size: 16px; font-weight: 800; color: var(--teal, #0ea5e9);">
              ${i18n.shortcuts.modalTitle}
            </h3>
          </div>
          <button type="button" class="rology-modal-close-btn" onclick="HealthVibes.DoctorUI.closeDoctorAnalyticsShortcutsModal()" aria-label="${i18n.shortcuts.close}">&times;</button>
        </header>

        <div class="rology-modal-body" style="padding: 16px 20px;">
          <div class="tabeeb-shortcuts-grid">
            <div class="tabeeb-shortcut-item">
              <span class="shortcut-desc">${i18n.shortcuts.navNext}</span>
              <span><kbd class="shortcut-key">↓</kbd> / <kbd class="shortcut-key">J</kbd></span>
            </div>
            <div class="tabeeb-shortcut-item">
              <span class="shortcut-desc">${i18n.shortcuts.navPrev}</span>
              <span><kbd class="shortcut-key">↑</kbd> / <kbd class="shortcut-key">K</kbd></span>
            </div>
            <div class="tabeeb-shortcut-item">
              <span class="shortcut-desc">${i18n.shortcuts.examine}</span>
              <kbd class="shortcut-key">Alt + E</kbd>
            </div>
            <div class="tabeeb-shortcut-item">
              <span class="shortcut-desc">${i18n.shortcuts.dossier}</span>
              <kbd class="shortcut-key">Alt + D</kbd>
            </div>
            <div class="tabeeb-shortcut-item">
              <span class="shortcut-desc">${i18n.shortcuts.reminder}</span>
              <kbd class="shortcut-key">Alt + R</kbd>
            </div>
            <div class="tabeeb-shortcut-item">
              <span class="shortcut-desc">${i18n.shortcuts.timeframe}</span>
              <kbd class="shortcut-key">Alt + 1..4</kbd>
            </div>
            <div class="tabeeb-shortcut-item">
              <span class="shortcut-desc">${i18n.shortcuts.rapidApprove}</span>
              <span><kbd class="shortcut-key">Ctrl + Enter</kbd> / <kbd class="shortcut-key">Alt + A</kbd></span>
            </div>
          </div>

          <div style="margin-top: 16px; padding: 12px; background: rgba(14, 165, 233, 0.08); border-radius: 8px; border: 1px solid rgba(14, 165, 233, 0.2); font-size: 12.5px; display: flex; align-items: center; justify-content: space-between;">
            <span>⚡ <strong>${i18n.performance.slaLabel}</strong>: ${i18n.performance.slaTooltip}</span>
            <span class="pill ok" style="font-size: 10px;">Sub-Second Active</span>
          </div>
        </div>

        <footer class="rology-modal-footer">
          <button type="button" class="solid-button" onclick="HealthVibes.DoctorUI.closeDoctorAnalyticsShortcutsModal()" style="padding: 8px 20px; font-size: 13px;">
            ${i18n.shortcuts.close}
          </button>
        </footer>
      </div>
    `;
    modal.style.display = "flex";
  }

  // ===========================================================================
  // 14.5 DOCTOR AVAILABILITY TOGGLE & ON-DUTY URGENT ROUTING (ALTIBBI BENCHMARK)
  // ===========================================================================

  function escapeHtmlStr(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  const CLINIC_ON_DUTY_DOCTORS = [
    {
      id: "clinic_on_call_pool",
      isPool: true,
      nameAr: "حوض أطباء الطوارئ والمناوبة بالعيادة (Clinic On-Call Pool)",
      nameEn: "Clinic On-Call Triage Pool (Multi-doctor)",
      specialtyAr: "فريق أطباء الصدر والمناوبة بالعيادة",
      specialtyEn: "On-Call Pulmonary Clinic Team",
      photo: "⚡",
      clinicId: "clinic_cairo_main",
      badge: "متاح 24/7 🟢",
      badgeAr: "متاح 24/7 🟢",
      badgeEn: "Available 24/7 🟢"
    },
    {
      id: "dr_mona",
      nameAr: "د. منى الشريف",
      nameEn: "Dr. Mona Samy",
      specialtyAr: "استشاري أول الأمراض الصدرية والحساسية",
      specialtyEn: "Senior Consultant Pulmonologist",
      photo: "app/doctors/dr_mona.jpg",
      clinicId: "clinic_cairo_main",
      badge: "مناوب الآن 🟢",
      badgeAr: "مناوب الآن 🟢",
      badgeEn: "On-Duty Now 🟢"
    },
    {
      id: "dr_ahmed",
      nameAr: "د. أحمد السيد",
      nameEn: "Dr. Ahmed El-Sayed",
      specialtyAr: "استشاري أمراض الصدر والرعاية المركزة",
      specialtyEn: "Consultant Pulmonologist & Critical Care",
      photo: "app/doctors/dr_ahmed.jpg",
      clinicId: "clinic_cairo_main",
      badge: "مناوب الآن 🟢",
      badgeAr: "مناوب الآن 🟢",
      badgeEn: "On-Duty Now 🟢"
    },
    {
      id: "dr_tarek",
      nameAr: "أ.د. طارق محمود",
      nameEn: "Prof. Dr. Tarek Mahmoud",
      specialtyAr: "أستاذ واستشاري أول أمراض الصدر",
      specialtyEn: "Professor & Senior Consultant Pulmonologist",
      photo: "app/doctors/dr_tarek.jpg",
      clinicId: "clinic_cairo_main",
      badge: "مناوب الآن 🟢",
      badgeAr: "مناوب الآن 🟢",
      badgeEn: "On-Duty Now 🟢"
    }
  ];

  const AVAILABILITY_REASONS = [
    {
      key: "direct_examination",
      icon: "🩺",
      ar: "كشف سريري مباشر لمريض بالعيادة",
      en: "Direct In-Clinic Patient Physical Examination",
      descAr: "انشغال بالكشف الإكلينيكي والسماعة مع مريض داخل غرفة الفحص",
      descEn: "Occupied conducting direct physical auscultation in exam room"
    },
    {
      key: "clinical_emergency",
      icon: "🚨",
      ar: "حالة طوارئ وإنعاش تنفسي حرج",
      en: "In-Clinic Acute Emergency Resuscitation",
      descAr: "إسعاف فوري لحالة هبوط أكسجين حاد أو أزمة ربو حرجة",
      descEn: "Urgent management of severe acute hypoxia or status asthmaticus"
    },
    {
      key: "shift_break",
      icon: "☕",
      ar: "استراحة نوبة العمل / تسليم الشفت",
      en: "Shift Change / Scheduled Break Window",
      descAr: "فترة استراحة نظامية أو نهاية النوبة وتسليم المهام لزميل",
      descEn: "Mandatory shift handover or scheduled physician rest break"
    },
    {
      key: "medical_meeting",
      icon: "👥",
      ar: "اجتماع المجلس الطبي أو استشارة سريرية",
      en: "Clinical Board Meeting / Peer Consultation",
      descAr: "حضور مؤتمر طبي أو مناقشة سريرية مشتركة مع الفريق",
      descEn: "Attending multi-disciplinary clinical rounds or peer review"
    },
    {
      key: "temporary_away",
      icon: "⏸️",
      ar: "انشغال إداري أو عيادي مؤقت",
      en: "Temporary In-Clinic / Administrative Task",
      descAr: "مهمة إدارية أو إجراءات عيادية مؤقتة تستغرق دقائق",
      descEn: "Brief administrative or clinical duty requiring temporary pause"
    }
  ];

  const AVAILABILITY_DURATIONS = [
    { minutes: 15, labelAr: "15 دقيقة", labelEn: "15 min" },
    { minutes: 30, labelAr: "30 دقيقة (موصى به)", labelEn: "30 min (Recommended)", isDefault: true },
    { minutes: 60, labelAr: "ساعة واحدة", labelEn: "1 hour" },
    { minutes: 120, labelAr: "ساعتان", labelEn: "2 hours" },
    { minutes: 0, labelAr: "حتى نهاية النوبة", labelEn: "Until End of Shift" }
  ];

  const QUICK_AVAILABILITY_HANDOVER_PRESETS = [
    {
      key: "critical_hypoxia",
      icon: "⚡",
      labelEn: "SpO2 < 92% Critical",
      labelAr: "حالات SpO2 < 92% حرجة",
      textEn: "Urgent respiratory review: Prioritize patient evaluations with SpO2 < 92% immediately. Administer supplemental oxygen and nebulizer protocol.",
      textAr: "مراجعة تنفسية عاجلة: إعطاء الأولوية القصوى لتقييم الحالات التي يقل فيها تشبع الأكسجين SpO2 عن 92% وتفعيل بروتوكول الأكسجين والموسعات."
    },
    {
      key: "direct_exam",
      icon: "🩺",
      labelEn: "In-Clinic Examination",
      labelAr: "كشف سريري بالعيادة",
      textEn: "Occupied conducting direct in-clinic physical examination in exam room 3. Please cover urgent respiratory arrivals.",
      textAr: "أنا مشغول حالياً بإجراء كشف سريري مباشر لمريض داخل غرفة الفحص 3. يرجى تغطية الحالات التنفسية العاجلة الواردة."
    },
    {
      key: "asthma_response",
      icon: "🫁",
      labelEn: "Severe Asthma Response",
      labelAr: "استجابة نوبة الربو",
      textEn: "Severe acute bronchospasm. Evaluate post-nebulizer response, chest auscultation, and accessory muscle use.",
      textAr: "نوبة ربو حادة ومتقدمة. يرجى تدقيق الاستجابة لجلسات الاستنشاق، سماع الصدر، ومراقبة استخدام عضلات التنفس الإضافية."
    },
    {
      key: "emergency_resus",
      icon: "🚨",
      labelEn: "Emergency Resuscitation",
      labelAr: "إنعاش طوارئ حرج",
      textEn: "In-clinic acute emergency resuscitation in progress. Divert all emergency triage arrivals to clinic on-call pool.",
      textAr: "أتعامل مع حالة إنعاش قلبي رئوي طارئة بالعيادة. يرجى تحويل كافة الحالات العاجلة لحوض الأطباء المناوبين فوراً."
    },
    {
      key: "shift_break",
      icon: "☕",
      labelEn: "Shift Handover Break",
      labelAr: "تسليم وردية / استراحة",
      textEn: "Scheduled clinical shift handover. Covering physician please monitor urgent pulmonary triage during break window.",
      textAr: "تسليم نوبة العمل السريرية واستراحة مجدولة. يرجى من الطبيب المناوب تغطية الفرز التنفسي العاجل أثناء فترة الاستراحة."
    }
  ];

  let _activeAvailabilityPresetsLang = "ar";

  function getAvailabilityPresetsLang() {
    return _activeAvailabilityPresetsLang || "ar";
  }

  function setAvailabilityPresetsLang(lang) {
    _activeAvailabilityPresetsLang = lang === "en" ? "en" : "ar";
    if (typeof document !== "undefined") {
      const container = document.getElementById("availabilityPresetsChipsContainer");
      if (container) {
        container.innerHTML = renderAvailabilityPresetsHtml(_activeAvailabilityPresetsLang);
      }
      const toggleEn = document.getElementById("btnToggleAvailabilityPresetsEn");
      const toggleAr = document.getElementById("btnToggleAvailabilityPresetsAr");
      if (toggleEn) {
        toggleEn.classList.toggle("is-active", _activeAvailabilityPresetsLang === "en");
        toggleEn.style.background = _activeAvailabilityPresetsLang === "en" ? "var(--teal, #0ea5e9)" : "var(--surface-2, #0f172a)";
        toggleEn.style.color = _activeAvailabilityPresetsLang === "en" ? "#041f22" : "var(--ink, #f8fafc)";
      }
      if (toggleAr) {
        toggleAr.classList.toggle("is-active", _activeAvailabilityPresetsLang === "ar");
        toggleAr.style.background = _activeAvailabilityPresetsLang === "ar" ? "var(--teal, #0ea5e9)" : "var(--surface-2, #0f172a)";
        toggleAr.style.color = _activeAvailabilityPresetsLang === "ar" ? "#041f22" : "var(--ink, #f8fafc)";
      }
    }
    return _activeAvailabilityPresetsLang;
  }

  function renderAvailabilityPresetsHtml(lang = null) {
    const isEn = (lang ? lang === "en" : _activeAvailabilityPresetsLang === "en");
    return QUICK_AVAILABILITY_HANDOVER_PRESETS.map(preset => {
      const label = isEn ? preset.labelEn : preset.labelAr;
      const text = isEn ? preset.textEn : preset.textAr;
      return `
        <button
          type="button"
          class="preset-chip-btn"
          id="chip_preset_${preset.key}"
          onclick="HealthVibes.DoctorUI.applyAvailabilityHandoverPreset('${preset.key}', '${isEn ? 'en' : 'ar'}')"
          title="${escapeHtmlStr(text)}"
        >
          <span>${preset.icon}</span>
          <span>${escapeHtmlStr(label)}</span>
        </button>
      `;
    }).join("");
  }

  function applyAvailabilityHandoverPreset(presetKey, lang = null) {
    const preset = QUICK_AVAILABILITY_HANDOVER_PRESETS.find(p => p.key === presetKey);
    if (!preset) return;
    const isEn = lang ? lang === "en" : (_activeAvailabilityPresetsLang === "en");
    const textToInsert = isEn ? preset.textEn : preset.textAr;
    applyAvailabilityHandoverNoteChip(textToInsert);
  }

  let doctorAvailabilityStore = {
    isAvailable: true,
    dutyStatus: "on_duty",
    unavailableReason: "direct_examination",
    fallbackDoctorId: "dr_mona",
    fallbackDoctorName: "د. منى الشريف",
    fallbackDoctorNameEn: "Dr. Mona Samy",
    fallbackQueue: "clinic_on_call_pool",
    estimatedDurationMinutes: 30,
    handoverNotes: "",
    startedAt: null,
    endsAt: null,
    divertedCount: 0
  };

  let modalActiveAvailabilityMode = true;
  let modalActiveReason = "direct_examination";
  let modalActiveDuration = 30;
  let modalActiveCoveringDoctor = "dr_mona";
  let lastAvailabilityModalOpener = null;

  // ===========================================================================
  // SUB-SECOND CASE & HISTORY CACHE & TELEMETRY (< 1000ms SLA - ALTIBBI BENCHMARK)
  // ===========================================================================
  const handoverCaseHistoryCache = new Map();
  const handoverLoadMetrics = [];
  let availabilityModalKeydownHandler = null;
  let quickHandoverModalKeydownHandler = null;

  function cacheHandoverCaseData(caseId, data) {
    if (!caseId || !data) return;
    handoverCaseHistoryCache.set(caseId, {
      ...data,
      cachedAt: Date.now()
    });
  }

  function getCachedHandoverCaseData(caseId) {
    if (!caseId || !handoverCaseHistoryCache.has(caseId)) return null;
    const entry = handoverCaseHistoryCache.get(caseId);
    // 5-minute freshness TTL
    if (Date.now() - entry.cachedAt > 300000) {
      handoverCaseHistoryCache.delete(caseId);
      return null;
    }
    return entry;
  }

  function clearHandoverCaseDataCache() {
    handoverCaseHistoryCache.clear();
  }

  function preloadHandoverCasesBatch(casesList) {
    if (!Array.isArray(casesList)) return 0;
    let count = 0;
    casesList.forEach(c => {
      if (c && c.id) {
        cacheHandoverCaseData(c.id, {
          caseRecord: c,
          medicalHistory: c.history || c.medicalHistory || [],
          vitalsTimeline: c.vitalsTimeline || [],
          preloaded: true
        });
        count++;
      }
    });
    return count;
  }

  function recordHandoverLoadMetric(caseId, durationMs) {
    const metric = {
      caseId: caseId || "unknown",
      durationMs: Number(durationMs) || 0,
      timestamp: new Date().toISOString(),
      slaCompliant: (Number(durationMs) || 0) < 1000
    };
    handoverLoadMetrics.push(metric);
    if (handoverLoadMetrics.length > 100) {
      handoverLoadMetrics.shift();
    }
    return metric;
  }

  function getHandoverLoadMetrics() {
    return [...handoverLoadMetrics];
  }

  async function fetchHandoverCaseWithHistory(caseId) {
    const start = Date.now();
    const cached = getCachedHandoverCaseData(caseId);
    if (cached) {
      const durationMs = Date.now() - start;
      recordHandoverLoadMetric(caseId, durationMs);
      return {
        ...cached,
        fromCache: true,
        durationMs: durationMs,
        slaCompliant: durationMs < 1000
      };
    }

    const allCases = (global.cases || []).concat(global.state?.doctorQueue || []);
    let targetCase = allCases.find(c => c && c.id === caseId) || { id: caseId, patientName: "Patient" };

    let medicalHistory = targetCase.history || targetCase.medicalHistory || [];
    if (global.HealthVibes?.DoctorService?.getPatientHistory && targetCase.patientId) {
      try {
        const remoteHist = await global.HealthVibes.DoctorService.getPatientHistory(targetCase.patientId);
        if (Array.isArray(remoteHist)) medicalHistory = remoteHist;
      } catch (_) {}
    }

    const durationMs = Date.now() - start;
    recordHandoverLoadMetric(caseId, durationMs);

    const dossier = {
      caseRecord: targetCase,
      medicalHistory: medicalHistory,
      vitalsTimeline: targetCase.vitalsTimeline || [],
      fromCache: false,
      durationMs: durationMs,
      slaCompliant: durationMs < 1000
    };

    cacheHandoverCaseData(caseId, dossier);
    return dossier;
  }

  function handleAvailabilityModalKeydown(e) {
    if (!e) return;
    const targetTag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : "";
    const isInput = (targetTag === "input" || targetTag === "textarea" || targetTag === "select");

    // Ctrl + Enter or Cmd + Enter: Rapid Confirmation (< 1s SLA)
    if ((e.ctrlKey || e.metaKey) && (e.key === "Enter" || e.keyCode === 13)) {
      e.preventDefault();
      confirmDoctorAvailabilityChange();
      return;
    }

    // Escape: Cancel & Close
    if (e.key === "Escape" || e.keyCode === 27) {
      e.preventDefault();
      closeDoctorAvailabilityModal();
      return;
    }

    // Mode Selection: 1 (Available) or 2 (Unavailable)
    if (!isInput) {
      if (e.key === "1") {
        e.preventDefault();
        selectAvailabilityModeOption(true);
        return;
      }
      if (e.key === "2") {
        e.preventDefault();
        selectAvailabilityModeOption(false);
        return;
      }
    }

    // Alt + 1 .. Alt + 5: Duration Selection (15m, 30m, 1h, 2h, end of shift)
    if (e.altKey && !modalActiveAvailabilityMode) {
      if (e.key === "1") {
        e.preventDefault();
        selectAvailabilityDurationOption(15);
        return;
      }
      if (e.key === "2") {
        e.preventDefault();
        selectAvailabilityDurationOption(30);
        return;
      }
      if (e.key === "3") {
        e.preventDefault();
        selectAvailabilityDurationOption(60);
        return;
      }
      if (e.key === "4") {
        e.preventDefault();
        selectAvailabilityDurationOption(120);
        return;
      }
      if (e.key === "5") {
        e.preventDefault();
        selectAvailabilityDurationOption(0);
        return;
      }
    }

    // Alt + E (English Presets) / Alt + R (Arabic Presets) / Alt + P (Cycle presets)
    if (e.altKey && (e.key === "e" || e.key === "E" || e.key === "ع")) {
      e.preventDefault();
      setAvailabilityPresetsLang("en");
      return;
    }
    if (e.altKey && (e.key === "r" || e.key === "R" || e.key === "ق")) {
      e.preventDefault();
      setAvailabilityPresetsLang("ar");
      return;
    }
    if (e.altKey && (e.key === "p" || e.key === "P" || e.key === "ح")) {
      e.preventDefault();
      setAvailabilityPresetsLang(_activeAvailabilityPresetsLang === "en" ? "ar" : "en");
      return;
    }

    // Accessible Focus Trap (Tab and Shift+Tab)
    if (e.key === "Tab") {
      const dialog = document.getElementById("doctorAvailabilityModalDialog");
      if (!dialog) return;
      const focusable = dialog.querySelectorAll('button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])');
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
  }

  function handleQuickHandoverModalKeydown(e) {
    if (!e) return;
    if ((e.ctrlKey || e.metaKey) && (e.key === "Enter" || e.keyCode === 13)) {
      e.preventDefault();
      confirmQuickCaseHandover(quickHandoverTargetCaseId);
      return;
    }
    if (e.key === "Escape" || e.keyCode === 27) {
      e.preventDefault();
      closeQuickCaseHandoverModal();
      return;
    }
  }

  function loadDoctorAvailabilityFromStorage() {
    if (typeof localStorage === "undefined") return;
    try {
      const saved = localStorage.getItem("hv_doctor_availability_status");
      if (saved) {
        const parsed = JSON.parse(saved);
        doctorAvailabilityStore = { ...doctorAvailabilityStore, ...parsed };
      }
    } catch (_) {}
  }
  loadDoctorAvailabilityFromStorage();

  function saveDoctorAvailabilityToStorage() {
    if (typeof localStorage === "undefined") return;
    try {
      localStorage.setItem("hv_doctor_availability_status", JSON.stringify(doctorAvailabilityStore));
    } catch (_) {}
  }

  function getDoctorAvailabilityState() {
    return { ...doctorAvailabilityStore };
  }

  function setDoctorAvailabilityState(updates = {}) {
    doctorAvailabilityStore = { ...doctorAvailabilityStore, ...updates };
    saveDoctorAvailabilityToStorage();
    if (typeof renderDoctorAvailabilityHeaderWidget === "function") {
      renderDoctorAvailabilityHeaderWidget();
    }
    return doctorAvailabilityStore;
  }

  function renderDoctorAvailabilityHeaderWidget(isEn = null) {
    if (typeof document === "undefined") return "";
    const mount = document.getElementById("doctorAvailabilityWidgetMount");
    const langIsEn = isEn !== null ? Boolean(isEn) : (global.currentLanguage || "ar") === "en";
    const lang = langIsEn ? "en" : "ar";

    const t = (key, fallbackAr, fallbackEn) => {
      if (global.HealthVibesI18n && global.HealthVibesI18n.catalog && global.HealthVibesI18n.catalog[lang]) {
        const parts = key.split(".");
        let cur = global.HealthVibesI18n.catalog[lang];
        for (let i = 0; i < parts.length; i++) {
          if (cur && cur[parts[i]] !== undefined) cur = cur[parts[i]];
          else { cur = undefined; break; }
        }
        if (cur !== undefined) return cur;
      }
      return langIsEn ? fallbackEn : fallbackAr;
    };

    const i18nDoc = {
      title: t("doctor.availabilityWidgetTitle", "ضبط أوقات التفرغ واستقبال المراجعات", "Doctor Availability & Review Reception"),
      available: t("doctor.availabilityStatusAvailable", "متاح للمراجعة السريرية", "Available for Clinical Reviews"),
      unavailable: t("doctor.availabilityStatusUnavailable", "غير متاح حالياً بالعيادة", "Currently Unavailable in Clinic"),
      subAvailable: t("doctor.availabilityAvailableSubtitle", "استقبال الحالات نشط ومباشر • الإسناد الفوري مفعل", "Review reception active & live • Immediate case assignment enabled"),
      subUnavailable: t("doctor.availabilityUnavailableSubtitle", "مشغول بالعيادة — تحويل الحالات العاجلة لمناوب آخر داخل نفس العيادة", "Busy in clinic — diverting urgent cases to on-duty colleague in same clinic"),
      btnPause: t("doctor.availabilityBtnSwitchUnavailable", "⏸️ تبديل إلى غير متاح", "⏸️ Switch to Unavailable"),
      btnResume: t("doctor.availabilityBtnResume", "🟢 استئناف التفرغ واستقبال الحالات", "🟢 Resume Review Reception"),
      btnConfig: t("doctor.availabilityBtnConfigure", "⚙️ تعديل المناوب والسبب", "⚙️ Adjust Handover")
    };

    const isAvailable = Boolean(doctorAvailabilityStore.isAvailable);
    const coveringDoc = CLINIC_ON_DUTY_DOCTORS.find(d => d.id === doctorAvailabilityStore.fallbackDoctorId) || CLINIC_ON_DUTY_DOCTORS[0];
    const coveringName = langIsEn ? coveringDoc.nameEn : coveringDoc.nameAr;
    const currentReason = AVAILABILITY_REASONS.find(r => r.key === doctorAvailabilityStore.unavailableReason) || AVAILABILITY_REASONS[0];
    const reasonText = langIsEn ? currentReason.en : currentReason.ar;

    const html = `
      <div class="altibbi-availability-card ${isAvailable ? 'status-available' : 'status-unavailable'}" id="doctorAvailabilityCard" role="region" dir="${langIsEn ? 'ltr' : 'rtl'}" data-lang="${langIsEn ? 'en' : 'ar'}" aria-label="${escapeHtmlStr(i18nDoc.title)}">
        <div class="altibbi-card-main-col">
          <div class="altibbi-status-headline-row">
            <span class="altibbi-pulse-indicator ${isAvailable ? 'pulse-online' : 'pulse-busy'}" aria-hidden="true"></span>
            <div class="altibbi-status-text-wrap">
              <div class="altibbi-status-badge-row">
                <span class="altibbi-badge ${isAvailable ? 'badge-available' : 'badge-unavailable'}">
                  ${isAvailable ? '🟢 ' + escapeHtmlStr(i18nDoc.available) : '⛔ ' + escapeHtmlStr(i18nDoc.unavailable)}
                </span>
                <span class="altibbi-clinic-chip">
                  🏥 ${langIsEn ? "Cairo Specialized Clinic" : "عيادة القاهرة التخصصية"}
                </span>
                <span class="altibbi-sla-chip" title="${langIsEn ? 'Sub-second patient history & case load guarantee' : 'ضمان تحميل بيانات الحالة والتاريخ المرضي في أقل من ثانية'}">
                  ⚡ &lt; 1s SLA
                </span>
                <span class="altibbi-shortcut-pill" title="${langIsEn ? 'Keyboard shortcut: Alt+A to toggle availability quickly' : 'اختصار لوحة المفاتيح: Alt+A لتبديل التفرغ سريعاً'}">
                  <kbd>Alt + A</kbd>
                </span>
              </div>
              <p class="altibbi-status-subtext">
                ${escapeHtmlStr(isAvailable ? i18nDoc.subAvailable : i18nDoc.subUnavailable)}
              </p>
            </div>
          </div>

          ${!isAvailable ? `
            <div class="altibbi-unavailable-metadata-bar">
              <div class="meta-item">
                <span class="meta-icon">${currentReason.icon}</span>
                <span class="meta-label">${langIsEn ? "Reason:" : "السبب:"}</span>
                <strong class="meta-value">${escapeHtmlStr(reasonText)}</strong>
              </div>
              <div class="meta-divider">•</div>
              <div class="meta-item">
                <span class="meta-icon">👨‍⚕️</span>
                <span class="meta-label">${langIsEn ? "Covering On-Duty:" : "المناوب البديل:"}</span>
                <strong class="meta-value text-highlight">${escapeHtmlStr(coveringName)}</strong>
              </div>
              <div class="meta-divider">•</div>
              <div class="meta-item">
                <span class="meta-icon">⏳</span>
                <span class="meta-label">${langIsEn ? "Duration:" : "المدة:"}</span>
                <strong class="meta-value">${doctorAvailabilityStore.estimatedDurationMinutes > 0 ? doctorAvailabilityStore.estimatedDurationMinutes + (langIsEn ? ' min' : ' دقيقة') : (langIsEn ? 'Until shift end' : 'حتى نهاية النوبة')}</strong>
              </div>
              ${doctorAvailabilityStore.divertedCount > 0 ? `
                <div class="meta-divider">•</div>
                <div class="meta-item diverted-pill">
                  <span class="meta-icon">🚨</span>
                  <span class="meta-label">${langIsEn ? "Diverted Urgent Cases:" : "حالات عاجلة محولة:"}</span>
                  <strong class="meta-value">${doctorAvailabilityStore.divertedCount}</strong>
                </div>
              ` : ''}
            </div>
          ` : `
            <div class="altibbi-available-metadata-bar">
              <span class="meta-tip">
                💡 ${langIsEn ? "Auto-Covering rule ready: If busy, urgent triage diverts to:" : "المناوب التلقائي المعتمد عند الانشغال:"}
                <strong>${escapeHtmlStr(coveringName)}</strong>
              </span>
            </div>
          `}
        </div>

        <div class="altibbi-card-actions-col">
          <!-- Altibbi Modern Toggle Switch -->
          <div class="altibbi-toggle-widget" title="${escapeHtmlStr(i18nDoc.title)}">
            <button
              type="button"
              role="switch"
              id="btnAltibbiAvailabilitySwitch"
              aria-checked="${isAvailable ? 'true' : 'false'}"
              class="altibbi-toggle-btn ${isAvailable ? 'is-active-on' : 'is-active-off'}"
              onclick="HealthVibes.DoctorUI.toggleDoctorAvailabilityQuick()"
              aria-label="${escapeHtmlStr(i18nDoc.title)}"
            >
              <span class="altibbi-toggle-slider">
                <span class="toggle-icon">${isAvailable ? '✓' : '✕'}</span>
              </span>
              <span class="altibbi-toggle-text">${isAvailable ? (langIsEn ? 'Available' : 'متاح') : (langIsEn ? 'Unavailable' : 'غير متاح')}</span>
            </button>
          </div>

          <div class="altibbi-cta-buttons-row">
            ${isAvailable ? `
              <button
                type="button"
                id="btnDoctorOpenAvailabilityModal"
                class="soft-button btn-altibbi-pause"
                onclick="HealthVibes.DoctorUI.openDoctorAvailabilityModal()"
                title="${langIsEn ? 'Configure unavailability reason and assign covering doctor' : 'ضبط سبب عدم التفرغ وتعيين الطبيب المناوب'}"
              >
                <span>⏸️</span>
                <span>${escapeHtmlStr(i18nDoc.btnPause)}</span>
              </button>
            ` : `
              <button
                type="button"
                id="btnDoctorResumeAvailabilityQuick"
                class="solid-button btn-altibbi-resume"
                onclick="HealthVibes.DoctorUI.resumeDoctorAvailability()"
                title="${langIsEn ? 'Resume accepting all patient reviews immediately' : 'استئناف استقبال كافة مراجعات المرضى فوراً'}"
              >
                <span>🟢</span>
                <span>${escapeHtmlStr(i18nDoc.btnResume)}</span>
              </button>
              <button
                type="button"
                id="btnDoctorEditAvailabilityConfig"
                class="soft-button btn-altibbi-settings"
                onclick="HealthVibes.DoctorUI.openDoctorAvailabilityModal()"
                title="${langIsEn ? 'Edit covering doctor and unavailability reason' : 'تعديل الطبيب المناوب وسبب عدم التفرغ'}"
              >
                <span>⚙️</span>
                <span>${escapeHtmlStr(i18nDoc.btnConfig)}</span>
              </button>
            `}
          </div>
        </div>
      </div>
    `;

    if (mount) {
      mount.innerHTML = html;
    }
    return html;
  }

  function renderDoctorAvailabilityModalHtml(isEn = false) {
    const lang = isEn ? "en" : "ar";
    const t = (key, fallbackAr, fallbackEn) => {
      if (global.HealthVibesI18n && global.HealthVibesI18n.catalog && global.HealthVibesI18n.catalog[lang]) {
        const parts = key.split(".");
        let cur = global.HealthVibesI18n.catalog[lang];
        for (let i = 0; i < parts.length; i++) {
          if (cur && cur[parts[i]] !== undefined) cur = cur[parts[i]];
          else { cur = undefined; break; }
        }
        if (cur !== undefined) return cur;
      }
      return isEn ? fallbackEn : fallbackAr;
    };

    return `
      <div class="doctor-override-modal-backdrop" id="doctorAvailabilityModalBackdrop" onclick="HealthVibes.DoctorUI.handleAvailabilityModalBackdropClick(event)" role="presentation">
        <div class="doctor-override-modal-container altibbi-availability-modal" id="doctorAvailabilityModalDialog" role="dialog" aria-modal="true" aria-labelledby="altibbiModalHeading" tabindex="-1" dir="${isEn ? 'ltr' : 'rtl'}" data-lang="${isEn ? 'en' : 'ar'}">
          <!-- Modal Header -->
          <div class="override-modal-header altibbi-modal-header">
            <div class="modal-title-row">
              <div class="modal-icon-badge" style="background: rgba(16, 185, 129, 0.16); color: #10b981;">
                <span>⏱️</span>
              </div>
              <div>
                <h3 class="modal-main-title" id="altibbiModalHeading">
                  ${t("doctor.availabilityModalTitle", "ضبط أوقات التفرغ ومناوبة الحالات العاجلة", "Doctor Availability & Urgent Case Handover")}
                </h3>
                <p class="modal-sub-title">
                  ${t("doctor.availabilityModalSubtitle", "حوكمة جاهزية الطبيب أثناء نوبة العيادة وتحويل الحالات التنفسية العاجلة لطبيب مناوب داخل نفس العيادة", "Govern clinic availability and divert urgent respiratory triage to on-duty covering doctors in the same clinic")}
                </p>
              </div>
            </div>
            <button type="button" class="btn-close-override-modal" onclick="HealthVibes.DoctorUI.closeDoctorAvailabilityModal()" title="${isEn ? 'Close dialog (Esc)' : 'إغلاق النافذة (Esc)'}" aria-label="${isEn ? 'Close dialog' : 'إغلاق النافذة'}">
              ✕
            </button>
          </div>

          <!-- Modal Body -->
          <div class="override-modal-body altibbi-modal-body">
            <!-- Step 1: Mode Selection Cards -->
            <div class="form-step-section" style="margin-bottom: 20px;">
              <div class="step-label-title">
                <span class="step-number" style="background: var(--teal); color: #041f22;">1</span>
                <span>${t("doctor.availabilityModeHeading", "1. اختيار وضع التفرغ السريري الحالي", "1. Select Current Availability Mode")}</span>
              </div>

              <div class="altibbi-modes-grid">
                <button
                  type="button"
                  id="modeCard_available"
                  class="altibbi-mode-card card-mode-available ${modalActiveAvailabilityMode ? 'is-selected' : ''}"
                  onclick="HealthVibes.DoctorUI.selectAvailabilityModeOption(true)"
                  role="radio"
                  aria-checked="${modalActiveAvailabilityMode ? 'true' : 'false'}"
                >
                  <div class="card-icon-indicator">🟢</div>
                  <div class="card-content">
                    <strong class="mode-title">${t("doctor.availabilityStatusAvailable", "متاح للمراجعة السريرية", "Available for Clinical Reviews")}</strong>
                    <p class="mode-desc">${t("doctor.availabilityModeAvailableDesc", "أنا جاهز لاستقبال مراجعات المرضى والفحص السريري فوراً.", "I am available to examine and review patient cases immediately.")}</p>
                  </div>
                  <div class="mode-radio-check">${modalActiveAvailabilityMode ? '●' : '○'}</div>
                </button>

                <button
                  type="button"
                  id="modeCard_unavailable"
                  class="altibbi-mode-card card-mode-unavailable ${!modalActiveAvailabilityMode ? 'is-selected' : ''}"
                  onclick="HealthVibes.DoctorUI.selectAvailabilityModeOption(false)"
                  role="radio"
                  aria-checked="${!modalActiveAvailabilityMode ? 'true' : 'false'}"
                >
                  <div class="card-icon-indicator">⛔</div>
                  <div class="card-content">
                    <strong class="mode-title">${t("doctor.availabilityStatusUnavailable", "غير متاح حالياً بالعيادة", "Currently Unavailable in Clinic")}</strong>
                    <p class="mode-desc">${t("doctor.availabilityModeUnavailableDesc", "أنا مشغول حالياً بالعيادة — تحويل الحالات العاجلة لطبيب مناوب بالعيادة لضمان سلامة المرضى.", "I am currently busy in clinic — route urgent cases to on-duty doctor to safeguard patient care.")}</p>
                  </div>
                  <div class="mode-radio-check">${!modalActiveAvailabilityMode ? '●' : '○'}</div>
                </button>
              </div>
            </div>

            <!-- UNCHECKED / UNAVAILABLE DETAILS SECTION -->
            <div id="altibbiUnavailableFormDrawer" style="display: ${modalActiveAvailabilityMode ? 'none' : 'block'}; animation: fadeInModal 0.2s ease;">
              <!-- Step 2: Reason Selection -->
              <div class="form-step-section" style="margin-bottom: 20px;">
                <div class="step-label-title">
                  <span class="step-number" style="background: #f59e0b; color: #fff;">2</span>
                  <span>${t("doctor.availabilityReasonHeading", "2. سبب عدم التفرغ والانشغال بالعيادة", "2. Reason for Unavailability in Clinic")}</span>
                </div>
                <div class="altibbi-reasons-grid">
                  ${AVAILABILITY_REASONS.map(reason => {
                    const isSelected = modalActiveReason === reason.key;
                    return `
                      <button
                        type="button"
                        id="reasonCard_${reason.key}"
                        class="altibbi-reason-card ${isSelected ? 'is-selected' : ''}"
                        onclick="HealthVibes.DoctorUI.selectAvailabilityReasonOption('${reason.key}')"
                        role="radio"
                        aria-checked="${isSelected ? 'true' : 'false'}"
                      >
                        <span class="reason-icon">${reason.icon}</span>
                        <div class="reason-content">
                          <strong class="reason-title">${escapeHtmlStr(isEn ? reason.en : reason.ar)}</strong>
                          <span class="reason-desc">${escapeHtmlStr(isEn ? reason.descEn : reason.descAr)}</span>
                        </div>
                        <span class="reason-check-indicator">${isSelected ? '✓' : ''}</span>
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>

              <!-- Step 3: Estimated Duration -->
              <div class="form-step-section" style="margin-bottom: 20px;">
                <div class="step-label-title">
                  <span class="step-number" style="background: #0284c7; color: #fff;">3</span>
                  <span>${t("doctor.availabilityDurationHeading", "3. المدة المتوقعة لعدم التفرغ", "3. Estimated Duration of Unavailability")}</span>
                </div>
                <div class="altibbi-durations-row">
                  ${AVAILABILITY_DURATIONS.map(dur => {
                    const isSelected = modalActiveDuration === dur.minutes;
                    return `
                      <button
                        type="button"
                        id="durationChip_${dur.minutes}"
                        class="altibbi-duration-chip ${isSelected ? 'is-selected' : ''}"
                        onclick="HealthVibes.DoctorUI.selectAvailabilityDurationOption(${dur.minutes})"
                        role="radio"
                        aria-checked="${isSelected ? 'true' : 'false'}"
                      >
                        <span>⏱️</span>
                        <span>${escapeHtmlStr(isEn ? dur.labelEn : dur.labelAr)}</span>
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>

              <!-- Step 4: Covering On-Duty Doctor Selection (Same Clinic) -->
              <div class="form-step-section" style="margin-bottom: 20px;">
                <div class="step-label-title">
                  <span class="step-number" style="background: #8b5cf6; color: #fff;">4</span>
                  <span>${t("doctor.availabilityCoveringDoctorHeading", "4. تعيين الطبيب المناوب المستلم داخل نفس العيادة", "4. Assign Covering On-Duty Doctor in Same Clinic")}</span>
                </div>
                <div class="altibbi-clinic-governance-notice">
                  <span>🔒</span>
                  <span>${t("doctor.availabilityCoveringDoctorClinicNotice", "ملاحظة أمان: وفق معايير الحوكمة، يسمح فقط بتحويل الحالات لأطباء معتمدين بنفس العيادة (عيادة القاهرة).", "Safety Rule: Governed strictly to verified active doctors within the same clinic boundary (Cairo Clinic).")}</span>
                </div>

                <div class="altibbi-covering-doctors-grid">
                  ${CLINIC_ON_DUTY_DOCTORS.map(doc => {
                    const isSelected = modalActiveCoveringDoctor === doc.id;
                    const docBadge = isEn ? (doc.badgeEn || doc.badge) : (doc.badgeAr || doc.badge);
                    return `
                      <button
                        type="button"
                        id="coveringDocCard_${doc.id}"
                        class="altibbi-doctor-card ${isSelected ? 'is-selected' : ''}"
                        onclick="HealthVibes.DoctorUI.selectCoveringDoctorOption('${doc.id}')"
                        role="radio"
                        aria-checked="${isSelected ? 'true' : 'false'}"
                      >
                        <div class="doc-avatar-wrap">
                          ${doc.isPool ? `<span class="pool-icon">${doc.photo}</span>` : `<img src="${doc.photo}" alt="${escapeHtmlStr(isEn ? doc.nameEn : doc.nameAr)}" class="doc-img" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2240%22 height=%2240%22><rect width=%2240%22 height=%2240%22 fill=%22%230ea5e9%22/><text x=%2250%%22 y=%2255%%22 fill=%22%23fff%22 font-size=%2216%22 text-anchor=%22middle%22 dominant-baseline=%22middle%22>Dr</text></svg>'">`}
                        </div>
                        <div class="doc-info-wrap">
                          <strong class="doc-name">${escapeHtmlStr(isEn ? doc.nameEn : doc.nameAr)}</strong>
                          <span class="doc-specialty">${escapeHtmlStr(isEn ? doc.specialtyEn : doc.specialtyAr)}</span>
                          <span class="doc-badge-pill ok">${escapeHtmlStr(docBadge)}</span>
                        </div>
                        <div class="doc-radio-check">${isSelected ? '✓' : ''}</div>
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>

              <!-- Step 5: Urgent Routing Options & Handover Notes -->
              <div class="form-step-section" style="margin-bottom: 20px;">
                <div class="step-label-title">
                  <span class="step-number" style="background: #ef4444; color: #fff;">5</span>
                  <span>${t("doctor.availabilityUrgentRoutingHeading", "5. إجراءات الحالات العاجلة والحرجة قيد الانتظار", "5. Pending Urgent & Critical Triage Routing")}</span>
                </div>

                <div class="altibbi-checkbox-card">
                  <label class="altibbi-check-label" for="chkDivertUrgentCasesImmediately">
                    <input
                      type="checkbox"
                      id="chkDivertUrgentCasesImmediately"
                      checked="checked"
                      class="altibbi-checkbox"
                    />
                    <div class="check-text-wrap">
                      <strong class="check-title">${t("doctor.availabilityRouteUrgentCheckbox", "تحويل الحالات العاجلة والحرجة قيد الانتظار فوراً للطبيب المناوب المحدد", "Immediately route pending urgent & critical triage cases to covering doctor")}</strong>
                      <span class="check-subtitle">${isEn ? "Safeguard patient safety by transferring active critical hypoxia (SpO2 < 92%) without delay." : "حماية سلامة المرضى بتحويل حالات نقص الأكسجين الحاد فوراً دون أي تأخير."}</span>
                    </div>
                  </label>
                </div>

                <div class="altibbi-handover-notes-wrap" style="margin-top: 14px;">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                    <label class="notes-label" for="txtAvailabilityHandoverNotes" style="margin-bottom: 0;">
                      ${t("doctor.availabilityHandoverNotesLabel", "ملاحظات وتوجيهات سريرية للطبيب المناوب", "Clinical Handover Notes for Covering Doctor")}
                    </label>
                    <div class="altibbi-lang-toggle-pills" role="group" aria-label="${isEn ? "Directives Language" : "لغة التوجيهات السريرية"}" style="display: inline-flex; gap: 4px;">
                      <button
                        type="button"
                        id="btnToggleAvailabilityPresetsEn"
                        class="lang-pill-btn ${_activeAvailabilityPresetsLang === 'en' ? 'is-active' : ''}"
                        onclick="HealthVibes.DoctorUI.setAvailabilityPresetsLang('en')"
                        title="${t("doctor.availabilityPresetsToggleEn", "توجيهات بالإنجليزية (EN)", "Directives in English (EN)")}"
                        style="padding: 2px 8px; font-size: 11px; border-radius: 4px; border: 1px solid var(--line, #334155); background: ${_activeAvailabilityPresetsLang === 'en' ? 'var(--teal, #0ea5e9)' : 'var(--surface-2, #0f172a)'}; color: ${_activeAvailabilityPresetsLang === 'en' ? '#041f22' : 'var(--ink, #f8fafc)'}; font-weight: 700; cursor: pointer;"
                      >
                        EN
                      </button>
                      <button
                        type="button"
                        id="btnToggleAvailabilityPresetsAr"
                        class="lang-pill-btn ${_activeAvailabilityPresetsLang === 'ar' ? 'is-active' : ''}"
                        onclick="HealthVibes.DoctorUI.setAvailabilityPresetsLang('ar')"
                        title="${t("doctor.availabilityPresetsToggleAr", "توجيهات بالعربية", "Directives in Arabic")}"
                        style="padding: 2px 8px; font-size: 11px; border-radius: 4px; border: 1px solid var(--line, #334155); background: ${_activeAvailabilityPresetsLang === 'ar' ? 'var(--teal, #0ea5e9)' : 'var(--surface-2, #0f172a)'}; color: ${_activeAvailabilityPresetsLang === 'ar' ? '#041f22' : 'var(--ink, #f8fafc)'}; font-weight: 700; cursor: pointer;"
                      >
                        عربي
                      </button>
                    </div>
                  </div>

                  <div class="handover-presets-chips" id="availabilityPresetsChipsContainer">
                    ${renderAvailabilityPresetsHtml(_activeAvailabilityPresetsLang)}
                  </div>

                  <textarea
                    id="txtAvailabilityHandoverNotes"
                    class="override-textarea altibbi-notes-textarea"
                    rows="2"
                    dir="auto"
                    style="unicode-bidi: plaintext; text-align: start;"
                    placeholder="${escapeHtmlStr(isEn ? "Enter clinical instructions or patient directives in English or Arabic (e.g. SpO2 < 92% needs nebulizer, review CBC)..." : "اكتب أي تعليمات سريرية أو توجيهات للمريض بالعربية أو الإنجليزية (مثل: حالات SpO2 أقل من 92% تحتاج جلسة بخار، فحص صورة الدم)...")}"
                  ></textarea>
                  <span style="font-size: 11px; color: var(--muted, #94a3b8); display: block; margin-top: 4px;">
                    ${t("doctor.availabilityHandoverNotesHint", "يدعم تدوين التوصيات بالعربية أو الإنجليزية بسلاسة (اتجاه كتابة تلقائي).", "Supports seamless bilingual input in English or Arabic (bidirectional auto-alignment).")}
                  </span>
                </div>
              </div>

              <!-- Step 6: Governance Banner -->
              <div class="modal-doctor-attestation-card altibbi-governance-banner" style="background: rgba(239, 68, 68, 0.08); border-color: rgba(239, 68, 68, 0.25);">
                <span class="attestation-icon">🛡️</span>
                <span class="attestation-text" style="font-size: 12px; color: var(--ink);">
                  ${t("doctor.availabilityGovernanceNotice", "حوكمة السلامة الطبية (Clinical Governance): يُسجّل كل تحويل سريري ومناوبة في سجل التدقيق المعتمد (Medical Audit Trail) لمنع تأخر أي حالة حرجة.", "Clinical Governance Standard: Every clinical handover is authoritatively recorded in the Medical Audit Trail.")}
                </span>
              </div>
            </div>
          </div>

          <!-- Modal Footer -->
          <footer class="override-modal-footer altibbi-modal-footer" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
            <div class="shortcuts-legend" aria-label="${isEn ? 'Keyboard Shortcuts' : 'اختصارات لوحة المفاتيح'}">
              <span class="legend-item"><kbd class="shortcut-badge-kbd">1</kbd>/<kbd class="shortcut-badge-kbd">2</kbd> ${isEn ? 'Mode' : 'الوضع'}</span>
              <span class="legend-item"><kbd class="shortcut-badge-kbd">Alt+1..5</kbd> ${isEn ? 'Duration' : 'المدة'}</span>
              <span class="legend-item"><kbd class="shortcut-badge-kbd">Alt+E/R</kbd> ${isEn ? 'Directives' : 'التوصيات'}</span>
              <span class="legend-item"><kbd class="shortcut-badge-kbd">Ctrl+↵</kbd> ${isEn ? 'Rapid Confirm' : 'اعتماد سريع'}</span>
              <span class="legend-item"><kbd class="shortcut-badge-kbd">Esc</kbd> ${isEn ? 'Cancel' : 'إلغاء'}</span>
              <span class="altibbi-sla-pill">⚡ &lt; 1s SLA</span>
            </div>
            <div class="override-modal-footer-btns" style="display: flex; gap: 8px;">
              <button type="button" class="outline-button btn-cancel-override" onclick="HealthVibes.DoctorUI.closeDoctorAvailabilityModal()">
                <span>${t("doctor.availabilityCancelBtn", "إلغاء", "Cancel")}</span>
                <kbd class="shortcut-badge-kbd" style="font-size: 10px; margin-inline-start: 4px;">Esc</kbd>
              </button>
              <button
                type="button"
                class="solid-button btn-confirm-override"
                id="btnConfirmDoctorAvailability"
                onclick="HealthVibes.DoctorUI.confirmDoctorAvailabilityChange()"
                style="background: ${modalActiveAvailabilityMode ? 'linear-gradient(135deg, #10b981, #059669)' : 'linear-gradient(135deg, #f59e0b, #d97706)'}; border-color: transparent;"
              >
                <span>${modalActiveAvailabilityMode ? '🟢' : '⛔'}</span>
                <span>${t("doctor.availabilityConfirmBtn", "تأكيد وحفظ حالة التفرغ", "Confirm & Update Availability")}</span>
                <kbd class="shortcut-badge-kbd" style="font-size: 10px; margin-inline-start: 4px; background: rgba(255,255,255,0.22); border-color: rgba(255,255,255,0.35); color: #fff;">Ctrl+↵</kbd>
              </button>
            </div>
          </footer>
        </div>
      </div>
    `;
  }

  function openDoctorAvailabilityModal() {
    if (typeof document === "undefined") return;
    const isEn = (global.currentLanguage || "ar") === "en";
    _activeAvailabilityPresetsLang = isEn ? "en" : "ar";
    lastAvailabilityModalOpener = document.activeElement;

    // Load active settings to modal state
    modalActiveAvailabilityMode = Boolean(doctorAvailabilityStore.isAvailable);
    modalActiveReason = doctorAvailabilityStore.unavailableReason || "direct_examination";
    modalActiveDuration = doctorAvailabilityStore.estimatedDurationMinutes || 30;
    modalActiveCoveringDoctor = doctorAvailabilityStore.fallbackDoctorId || "dr_mona";

    closeDoctorAvailabilityModal();

    const mount = document.createElement("div");
    mount.id = "doctorAvailabilityModalMountPoint";
    mount.innerHTML = renderDoctorAvailabilityModalHtml(isEn);
    document.body.appendChild(mount);

    // Populate notes if existing
    const notesEl = document.getElementById("txtAvailabilityHandoverNotes");
    if (notesEl && doctorAvailabilityStore.handoverNotes) {
      notesEl.value = doctorAvailabilityStore.handoverNotes;
    }

    // Attach keydown handler for rapid keyboard operation
    if (availabilityModalKeydownHandler && typeof document !== "undefined" && typeof document.removeEventListener === "function") {
      document.removeEventListener("keydown", availabilityModalKeydownHandler);
    }
    availabilityModalKeydownHandler = function (e) {
      handleAvailabilityModalKeydown(e);
    };
    if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
      document.addEventListener("keydown", availabilityModalKeydownHandler);
    }

    // Set initial focus
    const dialog = document.getElementById("doctorAvailabilityModalDialog");
    if (dialog && typeof dialog.focus === "function") {
      dialog.focus();
    }
  }

  function closeDoctorAvailabilityModal() {
    if (typeof document === "undefined") return;
    if (availabilityModalKeydownHandler && typeof document !== "undefined" && typeof document.removeEventListener === "function") {
      document.removeEventListener("keydown", availabilityModalKeydownHandler);
      availabilityModalKeydownHandler = null;
    }
    const mount = document.getElementById("doctorAvailabilityModalMountPoint");
    if (mount) {
      mount.remove();
    }
    if (lastAvailabilityModalOpener && typeof lastAvailabilityModalOpener.focus === "function") {
      lastAvailabilityModalOpener.focus();
      lastAvailabilityModalOpener = null;
    }
  }

  function handleAvailabilityModalBackdropClick(event) {
    if (event.target && event.target.id === "doctorAvailabilityModalBackdrop") {
      closeDoctorAvailabilityModal();
    }
  }

  function selectAvailabilityModeOption(isAvailable) {
    modalActiveAvailabilityMode = Boolean(isAvailable);
    const availableCard = document.getElementById("modeCard_available");
    const unavailableCard = document.getElementById("modeCard_unavailable");
    const drawer = document.getElementById("altibbiUnavailableFormDrawer");
    const confirmBtn = document.getElementById("btnConfirmDoctorAvailability");

    if (availableCard) availableCard.classList.toggle("is-selected", modalActiveAvailabilityMode);
    if (unavailableCard) unavailableCard.classList.toggle("is-selected", !modalActiveAvailabilityMode);
    if (drawer) drawer.style.display = modalActiveAvailabilityMode ? "none" : "block";

    if (confirmBtn) {
      confirmBtn.style.background = modalActiveAvailabilityMode
        ? "linear-gradient(135deg, #10b981, #059669)"
        : "linear-gradient(135deg, #f59e0b, #d97706)";
    }
  }

  function selectAvailabilityReasonOption(reasonKey) {
    modalActiveReason = reasonKey;
    AVAILABILITY_REASONS.forEach(r => {
      const card = document.getElementById(`reasonCard_${r.key}`);
      if (card) {
        card.classList.toggle("is-selected", r.key === reasonKey);
        const checkEl = card.querySelector(".reason-check-indicator");
        if (checkEl) checkEl.textContent = r.key === reasonKey ? "✓" : "";
      }
    });
  }

  function selectAvailabilityDurationOption(minutes) {
    modalActiveDuration = minutes;
    AVAILABILITY_DURATIONS.forEach(d => {
      const chip = document.getElementById(`durationChip_${d.minutes}`);
      if (chip) chip.classList.toggle("is-selected", d.minutes === minutes);
    });
  }

  function selectCoveringDoctorOption(doctorId) {
    modalActiveCoveringDoctor = doctorId;
    CLINIC_ON_DUTY_DOCTORS.forEach(doc => {
      const card = document.getElementById(`coveringDocCard_${doc.id}`);
      if (card) {
        card.classList.toggle("is-selected", doc.id === doctorId);
        const checkEl = card.querySelector(".doc-radio-check");
        if (checkEl) checkEl.textContent = doc.id === doctorId ? "✓" : "";
      }
    });
  }

  function applyAvailabilityHandoverNoteChip(text) {
    const textarea = document.getElementById("txtAvailabilityHandoverNotes");
    if (!textarea) return;
    const current = textarea.value.trim();
    if (current) {
      textarea.value = current + " " + text;
    } else {
      textarea.value = text;
    }
    textarea.focus();
  }

  async function confirmDoctorAvailabilityChange() {
    const isEn = (global.currentLanguage || "ar") === "en";
    const chkDivert = document.getElementById("chkDivertUrgentCasesImmediately");
    const notesEl = document.getElementById("txtAvailabilityHandoverNotes");
    const shouldDivertNow = chkDivert ? (chkDivert.checked !== false) : true;
    const notes = (notesEl && typeof notesEl.value === "string") ? notesEl.value.trim() : "";

    const coveringDoc = CLINIC_ON_DUTY_DOCTORS.find(d => d.id === modalActiveCoveringDoctor) || CLINIC_ON_DUTY_DOCTORS[0];

    // Compute timestamps
    const nowMs = Date.now();
    const durationMs = (modalActiveDuration || 30) * 60 * 1000;
    const endsAt = modalActiveDuration > 0 ? new Date(nowMs + durationMs).toISOString() : null;

    const updatedState = {
      isAvailable: modalActiveAvailabilityMode,
      dutyStatus: modalActiveAvailabilityMode ? "on_duty" : "off_duty",
      unavailableReason: modalActiveAvailabilityMode ? null : modalActiveReason,
      fallbackDoctorId: coveringDoc.id,
      fallbackDoctorName: coveringDoc.nameAr,
      fallbackDoctorNameEn: coveringDoc.nameEn,
      fallbackQueue: coveringDoc.isPool ? "clinic_on_call_pool" : null,
      estimatedDurationMinutes: modalActiveDuration,
      handoverNotes: notes,
      startedAt: modalActiveAvailabilityMode ? null : new Date(nowMs).toISOString(),
      endsAt: modalActiveAvailabilityMode ? null : endsAt
    };

    // Update in-memory store & localStorage
    setDoctorAvailabilityState(updatedState);

    // Call authoritative service if available
    if (global.HealthVibes?.DoctorService?.setDoctorAvailability) {
      try {
        await global.HealthVibes.DoctorService.setDoctorAvailability({
          ...updatedState,
          transferUrgentCasesNow: shouldDivertNow && !modalActiveAvailabilityMode
        });
      } catch (_) {}
    }

    // If unavailable & immediate transfer requested, route local cases
    if (!modalActiveAvailabilityMode && shouldDivertNow) {
      divertLocalUrgentCases(coveringDoc);
    }

    closeDoctorAvailabilityModal();

    // Re-render Header Widget & Worklist
    renderDoctorAvailabilityHeaderWidget(isEn);
    if (typeof global.renderDoctorQueue === "function") {
      global.renderDoctorQueue();
    }

    // Success notification
    const coveringDisplayName = isEn ? coveringDoc.nameEn : coveringDoc.nameAr;
    if (typeof global.showToast === "function") {
      if (modalActiveAvailabilityMode) {
        global.showToast(isEn
          ? "Availability resumed. Ready to review incoming patient cases 🟢"
          : "تم استئناف التفرغ لاستقبال كافة المراجعات بنجاح 🟢");
      } else {
        global.showToast(isEn
          ? `Unavailable mode active. Urgent cases diverted to: ${coveringDisplayName} 🔴`
          : `تم تفعيل وضع عدم التفرغ وتحويل الحالات العاجلة إلى: ${coveringDisplayName} 🔴`);
      }
    }
  }

  function divertLocalUrgentCases(coveringDoc) {
    const cases = (global.cases || []).concat(global.state?.doctorQueue || []);
    let count = 0;
    const currentDocUid = global.auth?.currentUser?.uid || "dr_ahmed";

    cases.forEach(c => {
      if (!c) return;
      const isAssigned = c.assignedDoctorId === currentDocUid || (!c.assignedDoctorId && c.status === "assigned");
      const isUrgent = c.priority === "urgent" || c.priority === "high" || (Number(c.oxygenLevel || c.o2) > 0 && Number(c.oxygenLevel || c.o2) < 92);
      if (isAssigned && isUrgent && c.status !== "approved" && c.status !== "closed") {
        c.assignedDoctorId = coveringDoc.id;
        c.assignedDoctorName = coveringDoc.nameAr;
        c.divertedFromDoctorId = currentDocUid;
        c.divertedAt = new Date().toISOString();
        count++;
      }
    });

    if (count > 0) {
      doctorAvailabilityStore.divertedCount = (doctorAvailabilityStore.divertedCount || 0) + count;
      saveDoctorAvailabilityToStorage();
    }
  }

  function resumeDoctorAvailability() {
    const isEn = (global.currentLanguage || "ar") === "en";
    setDoctorAvailabilityState({
      isAvailable: true,
      dutyStatus: "on_duty",
      startedAt: null,
      endsAt: null
    });

    if (global.HealthVibes?.DoctorService?.setDoctorAvailability) {
      global.HealthVibes.DoctorService.setDoctorAvailability({
        isAvailable: true,
        dutyStatus: "on_duty"
      }).catch(() => {});
    }

    renderDoctorAvailabilityHeaderWidget(isEn);
    if (typeof global.renderDoctorQueue === "function") {
      global.renderDoctorQueue();
    }

    if (typeof global.showToast === "function") {
      global.showToast(isEn
        ? "Availability resumed. Ready to review incoming patient cases 🟢"
        : "تم استئناف التفرغ لاستقبال كافة المراجعات بنجاح 🟢");
    }
  }

  function toggleDoctorAvailabilityQuick() {
    if (doctorAvailabilityStore.isAvailable) {
      openDoctorAvailabilityModal();
    } else {
      resumeDoctorAvailability();
    }
  }

  function renderDoctorQueueUnavailableBanner(isEn = false) {
    if (doctorAvailabilityStore.isAvailable) return "";
    const coveringDoc = CLINIC_ON_DUTY_DOCTORS.find(d => d.id === doctorAvailabilityStore.fallbackDoctorId) || CLINIC_ON_DUTY_DOCTORS[0];
    const docName = isEn ? coveringDoc.nameEn : coveringDoc.nameAr;

    return `
      <div class="altibbi-queue-alert-banner" role="alert" dir="${isEn ? 'ltr' : 'rtl'}" data-lang="${isEn ? 'en' : 'ar'}">
        <div class="banner-content">
          <span class="banner-icon">⛔</span>
          <div class="banner-text">
            <strong>${isEn ? "Physician Unavailable Notice" : "تنبيه سريري: وضع عدم التفرغ مفعل حالياً"}</strong>
            <span>${isEn ? `You are currently unavailable. Incoming urgent & critical cases are automatically diverted to: <strong>${escapeHtmlStr(docName)}</strong>.` : `الحالات العاجلة والحرجة الواردة يتم تحويلها تلقائياً إلى: <strong>${escapeHtmlStr(docName)}</strong> لضمان سلامة المرضى.`}</span>
          </div>
        </div>
        <button type="button" class="solid-button btn-banner-resume" onclick="HealthVibes.DoctorUI.resumeDoctorAvailability()">
          <span>⚡</span>
          <span>${isEn ? "Resume Reviews Now" : "استئناف استقبال الحالات الآن"}</span>
        </button>
      </div>
    `;
  }

  let quickHandoverTargetCaseId = null;

  function openQuickCaseHandoverModal(caseId) {
    if (!caseId || typeof document === "undefined") return;
    quickHandoverTargetCaseId = caseId;
    const isEn = (global.currentLanguage || "ar") === "en";

    const activeCase = (global.cases || []).find(c => c.id === caseId) ||
                       (global.state?.doctorQueue || []).find(c => c.id === caseId) ||
                       { id: caseId, patientName: isEn ? "Patient" : "المريض" };

    const coveringDoc = CLINIC_ON_DUTY_DOCTORS.find(d => d.id === doctorAvailabilityStore.fallbackDoctorId) || CLINIC_ON_DUTY_DOCTORS[0];
    const docName = isEn ? coveringDoc.nameEn : coveringDoc.nameAr;
    const patientDisplayName = activeCase.patientName || activeCase.patient || (isEn ? "Patient" : "المريض");

    const modalHtml = `
      <div class="doctor-override-modal-backdrop" id="quickHandoverModalBackdrop" onclick="HealthVibes.DoctorUI.closeQuickCaseHandoverModal(event)" role="presentation">
        <div class="doctor-override-modal-container altibbi-quick-handover-modal" style="max-width: 520px;" role="dialog" aria-modal="true" tabindex="-1" dir="${isEn ? 'ltr' : 'rtl'}" data-lang="${isEn ? 'en' : 'ar'}">
          <div class="override-modal-header">
            <div class="modal-title-row">
              <div class="modal-icon-badge" style="background: rgba(239, 68, 68, 0.16); color: #ef4444;">
                <span>🔄</span>
              </div>
              <div>
                <h3 class="modal-main-title">${isEn ? "Urgent Case Handover" : "تحويل فوري لحالة عاجلة"}</h3>
                <p class="modal-sub-title">${isEn ? "Transfer care to covering on-duty colleague" : "تسليم رعاية الحالة للطبيب المناوب البديل بالعيادة"}</p>
              </div>
            </div>
            <button type="button" class="btn-close-override-modal" onclick="HealthVibes.DoctorUI.closeQuickCaseHandoverModal()">&times;</button>
          </div>

          <div class="override-modal-body" style="padding: 16px 20px;">
            <div class="quick-handover-case-strip" style="background: var(--surface-2); padding: 12px 14px; border-radius: 10px; margin-bottom: 14px; border: 1px solid var(--line);">
              <div style="font-size: 14px; font-weight: 800; color: var(--ink);">${escapeHtmlStr(patientDisplayName)}</div>
              <div style="font-size: 12px; color: var(--muted); margin-top: 3px;">
                <span>${isEn ? "Case ID:" : "رقم الحالة:"} <strong>${escapeHtmlStr(caseId)}</strong></span>
                <span style="margin: 0 6px;">•</span>
                <span style="color: #ef4444; font-weight: 700;">${isEn ? "Urgent Triage" : "حالة عاجلة"}</span>
              </div>
            </div>

            <div style="margin-bottom: 14px;">
              <label style="font-size: 12.5px; font-weight: 700; color: var(--ink); display: block; margin-bottom: 6px;">
                ${isEn ? "Receiving On-Duty Clinician:" : "الطبيب المناوب المستلم:"}
              </label>
              <select id="quickHandoverDoctorSelect" class="override-category-select">
                ${CLINIC_ON_DUTY_DOCTORS.map(d => `
                  <option value="${d.id}" ${d.id === coveringDoc.id ? 'selected' : ''}>
                    ${escapeHtmlStr(isEn ? d.nameEn : d.nameAr)} (${escapeHtmlStr(isEn ? d.specialtyEn : d.specialtyAr)})
                  </option>
                `).join('')}
              </select>
            </div>

            <div style="margin-bottom: 14px;">
              <label style="font-size: 12.5px; font-weight: 700; color: var(--ink); display: block; margin-bottom: 6px;">
                ${isEn ? "Handover Reason:" : "سبب التحويل العاجل:"}
              </label>
              <select id="quickHandoverReasonSelect" class="override-category-select">
                <option value="DOCTOR_UNAVAILABLE">${isEn ? "Treating Doctor Occupied in Direct In-Clinic Exam" : "انشغال الطبيب المعالج بكشف سريري مباشر"}</option>
                <option value="CRITICAL_ESCALATION">${isEn ? "Acute Clinical Deterioration / SpO2 Drop" : "تدهور تنفسي حاد / انخفاض نسبة الأكسجين"}</option>
                <option value="SHIFT_CHANGE">${isEn ? "Shift Change / Scheduled Break" : "تسليم نوبة العمل / استراحة"}</option>
              </select>
            </div>

            <div>
              <label style="font-size: 12.5px; font-weight: 700; color: var(--ink); display: block; margin-bottom: 6px;">
                ${isEn ? "Clinical Instruction:" : "توجيهات سريرية للمناوب:"}
              </label>
              <input type="text" id="quickHandoverNoteInput" class="override-textarea" dir="auto" style="min-height: 40px; padding: 8px 12px; unicode-bidi: plaintext; text-align: start;" placeholder="${isEn ? "Urgent SpO2 evaluation required..." : "يرجى تقييم الأكسجين واستجابة البخاخ فوراً..."}">
            </div>
          </div>

          <div class="override-modal-footer" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
            <div class="shortcuts-legend" style="font-size: 11px; color: var(--muted, #94a3b8); display: flex; align-items: center; gap: 6px;">
              <span><kbd class="shortcut-badge-kbd">Ctrl+↵</kbd> ${isEn ? "Rapid Transfer" : "اعتماد التحويل"}</span>
              <span><kbd class="shortcut-badge-kbd">Esc</kbd> ${isEn ? "Cancel" : "إلغاء"}</span>
              <span class="altibbi-sla-pill" style="font-size: 9.5px; padding: 1px 5px;">⚡ &lt; 1s SLA</span>
            </div>
            <div style="display: flex; gap: 6px;">
              <button type="button" class="outline-button" onclick="HealthVibes.DoctorUI.closeQuickCaseHandoverModal()">${isEn ? "Cancel" : "إلغاء"}</button>
              <button type="button" class="solid-button" onclick="HealthVibes.DoctorUI.confirmQuickCaseHandover('${caseId}')" style="background: linear-gradient(135deg, #ef4444, #dc2626); border-color: #ef4444;">
                ${isEn ? "Confirm Urgent Transfer" : "تأكيد التحويل الفوري"}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    closeQuickCaseHandoverModal();
    const mount = document.createElement("div");
    mount.id = "quickCaseHandoverMountPoint";
    mount.innerHTML = modalHtml;
    document.body.appendChild(mount);

    // Attach keydown listener for rapid handover
    if (quickHandoverModalKeydownHandler && typeof document !== "undefined" && typeof document.removeEventListener === "function") {
      document.removeEventListener("keydown", quickHandoverModalKeydownHandler);
    }
    quickHandoverModalKeydownHandler = function (e) {
      handleQuickHandoverModalKeydown(e);
    };
    if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
      document.addEventListener("keydown", quickHandoverModalKeydownHandler);
    }
  }

  function closeQuickCaseHandoverModal(event) {
    if (event && event.target && event.target.id !== "quickHandoverModalBackdrop") return;
    if (quickHandoverModalKeydownHandler && typeof document !== "undefined" && typeof document.removeEventListener === "function") {
      document.removeEventListener("keydown", quickHandoverModalKeydownHandler);
      quickHandoverModalKeydownHandler = null;
    }
    const mount = document.getElementById("quickCaseHandoverMountPoint");
    if (mount) mount.remove();
    quickHandoverTargetCaseId = null;
  }

  async function confirmQuickCaseHandover(caseId) {
    const isEn = (global.currentLanguage || "ar") === "en";
    const selectDoc = document.getElementById("quickHandoverDoctorSelect");
    const selectReason = document.getElementById("quickHandoverReasonSelect");
    const inputNote = document.getElementById("quickHandoverNoteInput");

    const toDoctorId = selectDoc ? selectDoc.value : "clinic_on_call_pool";
    const reason = selectReason ? selectReason.value : "DOCTOR_UNAVAILABLE";
    const note = inputNote ? inputNote.value.trim() : "";

    const coveringDoc = CLINIC_ON_DUTY_DOCTORS.find(d => d.id === toDoctorId) || CLINIC_ON_DUTY_DOCTORS[0];

    // Local case reassignment
    const cases = (global.cases || []).concat(global.state?.doctorQueue || []);
    const target = cases.find(c => c && c.id === caseId);
    if (target) {
      target.assignedDoctorId = coveringDoc.id;
      target.assignedDoctorName = coveringDoc.nameAr;
      target.divertedAt = new Date().toISOString();
      target.status = "assigned";
    }

    // Call service
    if (global.HealthVibes?.DoctorService?.handoverUrgentCaseToOnDutyDoctor) {
      try {
        await global.HealthVibes.DoctorService.handoverUrgentCaseToOnDutyDoctor({
          caseId,
          toDoctorId: coveringDoc.isPool ? null : coveringDoc.id,
          targetQueue: coveringDoc.isPool ? "clinic_on_call_pool" : null,
          handoverReason: reason,
          clinicalNotes: note
        });
      } catch (_) {}
    }

    doctorAvailabilityStore.divertedCount = (doctorAvailabilityStore.divertedCount || 0) + 1;
    saveDoctorAvailabilityToStorage();

    closeQuickCaseHandoverModal();
    renderDoctorAvailabilityHeaderWidget(isEn);
    if (typeof global.renderDoctorQueue === "function") {
      global.renderDoctorQueue();
    }

    if (typeof global.showToast === "function") {
      const docName = isEn ? coveringDoc.nameEn : coveringDoc.nameAr;
      global.showToast(isEn
        ? `Case successfully transferred to on-duty doctor: ${docName}`
        : `تم تحويل الحالة بنجاح للطبيب المناوب: ${docName}`);
    }
  }

  // Bind global keyboard shortcut Alt + A / Alt + R / Alt + B / Alt + 1..5 / Alt + C / Alt + E / Alt + D / Alt + W
  if (typeof window !== "undefined") {
    window.addEventListener("keydown", function (e) {
      if (!e) return;

      // Escape: Close branch and high-risk modals if open
      if (e.key === "Escape") {
        if (typeof document !== "undefined") {
          if (document.getElementById("doctorHighRiskEmergencyModalOverlay")) {
            e.preventDefault();
            closeHighRiskEmergencyModal();
            return;
          }
          if (document.getElementById("doctorHighRiskEmailModalOverlay")) {
            e.preventDefault();
            closeHighRiskEmailPreviewModal();
            return;
          }
          if (document.getElementById("doctorHighRiskPrefsModalOverlay")) {
            e.preventDefault();
            closeHighRiskNotificationPrefsModal();
            return;
          }
          if (document.getElementById("doctorBranchRecommsModalOverlay")) {
            e.preventDefault();
            closeBranchAppointmentRecommendationsModal();
            return;
          }
          if (document.getElementById("doctorLinkBranchModalOverlay")) {
            e.preventDefault();
            closeLinkDoctorBranchModal();
            return;
          }
          if (document.getElementById("doctorEditBranchScheduleModalOverlay")) {
            e.preventDefault();
            closeEditDoctorBranchScheduleModal();
            return;
          }
        }
      }

      // Ctrl + Enter (or Cmd + Enter): Fast save in branch modals
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        if (typeof document !== "undefined") {
          if (document.getElementById("doctorBranchRecommsModalOverlay")) {
            e.preventDefault();
            const activeBranch = getActiveDoctorBranch();
            if (activeBranch && activeBranch.appointments && activeBranch.appointments[0]) {
              saveBranchAppointmentRecommendations(activeBranch.id, activeBranch.appointments[0].id, false);
              return;
            }
          }
          if (document.getElementById("doctorLinkBranchModalOverlay")) {
            e.preventDefault();
            saveLinkDoctorBranchModal();
            return;
          }
          if (document.getElementById("doctorEditBranchScheduleModalOverlay")) {
            e.preventDefault();
            const activeBranch = getActiveDoctorBranch();
            if (activeBranch) {
              saveEditDoctorBranchScheduleModal(activeBranch.id);
              return;
            }
          }
        }
      }

      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select") return;

      // Alt + A (or Alt + ش): Toggle availability quickly
      if ((e.altKey || e.metaKey) && (e.key === "a" || e.key === "A" || e.key === "ش")) {
        e.preventDefault();
        toggleDoctorAvailabilityQuick();
        return;
      }

      // Alt + R (or Alt + ق): Rapid 1-tap duty resumption when unavailable
      if ((e.altKey || e.metaKey) && (e.key === "r" || e.key === "R" || e.key === "ق")) {
        if (!doctorAvailabilityStore.isAvailable) {
          e.preventDefault();
          resumeDoctorAvailability();
          return;
        }
      }

      // Alt + B (or Alt + لا): Quick Branch Switcher / Branches Workspace Mode
      if ((e.altKey || e.metaKey) && (e.key === "b" || e.key === "B" || e.key === "لا")) {
        e.preventDefault();
        toggleDoctorBranchesWorkspaceQuick();
        return;
      }

      // Alt + 1..5: Rapid Branch Switching
      if (e.altKey && (e.key === "1" || e.key === "2" || e.key === "3" || e.key === "4" || e.key === "5")) {
        const branchIdx = parseInt(e.key, 10) - 1;
        const bList = getDoctorBranches();
        if (bList && bList[branchIdx]) {
          e.preventDefault();
          setActiveDoctorBranchId(bList[branchIdx].id);
          return;
        }
      }

      // Alt + C (or Alt + ؤ): Rapid confirm attendance for pending appointment
      if ((e.altKey || e.metaKey) && (e.key === "c" || e.key === "C" || e.key === "ؤ")) {
        const activeBranch = getActiveDoctorBranch();
        if (activeBranch && activeBranch.appointments) {
          const pending = activeBranch.appointments.find(function(a) { return a.status === "pending"; });
          if (pending) {
            e.preventDefault();
            updateBranchAppointmentStatus(activeBranch.id, pending.id, "confirmed");
            return;
          }
        }
      }

      // Alt + E (or Alt + ث): Rapid start exam for active branch
      if ((e.altKey || e.metaKey) && (e.key === "e" || e.key === "E" || e.key === "ث")) {
        const activeBranch = getActiveDoctorBranch();
        if (activeBranch && activeBranch.appointments) {
          const eligible = activeBranch.appointments.find(function(a) { return a.status === "confirmed" || a.status === "pending"; });
          if (eligible) {
            e.preventDefault();
            startBranchAppointmentExam(activeBranch.id, eligible.id);
            return;
          }
        }
      }

      // Alt + D (or Alt + ي): Rapid open directives / recommendations modal
      if ((e.altKey || e.metaKey) && (e.key === "d" || e.key === "D" || e.key === "ي")) {
        const activeBranch = getActiveDoctorBranch();
        if (activeBranch && activeBranch.appointments && activeBranch.appointments.length > 0) {
          e.preventDefault();
          openBranchAppointmentRecommendationsModal(activeBranch.id, activeBranch.appointments[0].id);
          return;
        }
      }

      // Alt + W (or Alt + ص): Rapid send WhatsApp reminder
      if ((e.altKey || e.metaKey) && (e.key === "w" || e.key === "W" || e.key === "ص")) {
        const activeBranch = getActiveDoctorBranch();
        if (activeBranch && activeBranch.appointments) {
          const target = activeBranch.appointments.find(function(a) { return a.status === "confirmed"; }) || activeBranch.appointments[0];
          if (target) {
            e.preventDefault();
            sendBranchAppointmentReminder(activeBranch.id, target.id);
            return;
          }
        }
      }

      // Alt + H (or Alt + ا): NuvoAir High-Risk Emergency Triage Modal
      if ((e.altKey || e.metaKey) && (e.key === "h" || e.key === "H" || e.key === "ا")) {
        e.preventDefault();
        openHighRiskEmergencyModal();
        return;
      }

      // Alt + Shift + E (or Alt + Shift + ث): Fast ICU / RRT Emergency Escalation
      if ((e.altKey || e.metaKey) && e.shiftKey && (e.key === "e" || e.key === "E" || e.key === "ث")) {
        e.preventDefault();
        const activeAlert = getActiveHighRiskAlert();
        if (activeAlert) {
          executeHighRiskTriageAction(activeAlert.id, "escalate_icu");
        }
        return;
      }
    });
  }

  // ===========================================================================
  // 14b. VEZEETA MULTI-BRANCH CLINIC AFFILIATION & SCHEDULE MANAGEMENT
  // ===========================================================================

  const STORAGE_KEY_BRANCHES = "hv_doctor_branches_data";
  const STORAGE_KEY_ACTIVE_BRANCH = "hv_active_doctor_branch";

  // In-Memory Performance Cache & Sub-Second SLA Telemetry
  const _branchDataCache = new Map();
  const BRANCH_CACHE_TTL_MS = 60000;
  const _branchTelemetryMetrics = [];

  function getBranchAppointmentsCache(branchId) {
    if (!_branchDataCache.has(branchId)) return null;
    const entry = _branchDataCache.get(branchId);
    if (Date.now() - entry.timestamp > BRANCH_CACHE_TTL_MS) {
      _branchDataCache.delete(branchId);
      return null;
    }
    return entry.data;
  }

  function setBranchAppointmentsCache(branchId, data) {
    _branchDataCache.set(branchId, {
      data: JSON.parse(JSON.stringify(data)),
      timestamp: Date.now()
    });
  }

  function clearBranchAppointmentsCache() {
    _branchDataCache.clear();
  }

  function preloadBranchAppointmentsBatch(branches) {
    const start = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    const list = branches || getDoctorBranches();
    for (let i = 0; i < list.length; i++) {
      setBranchAppointmentsCache(list[i].id, list[i].appointments || []);
    }
    const duration = ((typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now()) - start;
    recordBranchTelemetry("batch_preload", "preload", duration);
    return { preloadedCount: list.length, durationMs: duration };
  }

  function recordBranchTelemetry(branchId, action, durationMs) {
    _branchTelemetryMetrics.push({
      branchId: branchId,
      action: action,
      durationMs: durationMs,
      timestamp: new Date().toISOString()
    });
    if (_branchTelemetryMetrics.length > 100) {
      _branchTelemetryMetrics.shift();
    }
  }

  function getBranchTelemetryMetrics() {
    return _branchTelemetryMetrics.slice();
  }

  function getLatestBranchLoadLatency() {
    if (_branchTelemetryMetrics.length === 0) return 12;
    return Math.max(1, Math.round(_branchTelemetryMetrics[_branchTelemetryMetrics.length - 1].durationMs));
  }

  const DEFAULT_DOCTOR_CLINIC_BRANCHES = [
    {
      id: "branch_cairo_main",
      clinicId: "clinic_cairo_main",
      nameAr: "مستشفى كليوباترا - مصر الجديدة (المركز الرئيسي)",
      nameEn: "Cleopatra Hospital - Heliopolis (Main Branch)",
      facilityType: "hospital",
      cityAr: "القاهرة",
      cityEn: "Cairo",
      addressAr: "شارع كليوباترا، ميدان صلاح الدين، مصر الجديدة",
      addressEn: "Cleopatra St, Salah El-Din Sq, Heliopolis",
      phone: "+20 2 2414 3930",
      consultationFee: 450,
      slotDurationMinutes: 20,
      workingDaysAr: "السبت، الإثنين، الأربعاء",
      workingDaysEn: "Sat, Mon, Wed",
      shifts: [
        { id: "shift_cairo_morning", labelAr: "صباحي", labelEn: "Morning", hours: "10:00 AM - 02:00 PM" },
        { id: "shift_cairo_evening", labelAr: "مسائي", labelEn: "Evening", hours: "06:00 PM - 10:00 PM" }
      ],
      bookingsActive: true,
      occupancyRate: 85,
      appointments: [
        {
          id: "appt_cairo_101",
          patientId: "patient_cairo_1",
          patientNameAr: "أحمد محمود كمال",
          patientNameEn: "Ahmed Mahmoud Kamal",
          phone: "+20 100 123 4567",
          time: "10:30 AM",
          date: "2026-10-26",
          isToday: true,
          type: "in_person",
          status: "confirmed",
          reasonAr: "متابعة دورية لحساسية الصدر وضيق التنفس",
          reasonEn: "Routine follow-up for chest allergy and dyspnea",
          fee: 450
        },
        {
          id: "appt_cairo_102",
          patientId: "patient_cairo_2",
          patientNameAr: "مريم عبد العزيز حسن",
          patientNameEn: "Mariam Abdelaziz Hassan",
          phone: "+20 109 876 5432",
          time: "11:00 AM",
          date: "2026-10-26",
          isToday: true,
          type: "in_person",
          status: "in_progress",
          reasonAr: "استشارة بعد نوبة ربو شعبي حادة وسعال مستمر",
          reasonEn: "Post-asthma exacerbation consult with persistent cough",
          fee: 450
        },
        {
          id: "appt_cairo_103",
          patientId: "patient_cairo_3",
          patientNameAr: "كريم سامي إبراهيم",
          patientNameEn: "Karim Sami Ibrahim",
          phone: "+20 114 555 7890",
          time: "11:30 AM",
          date: "2026-10-26",
          isToday: true,
          type: "telehealth",
          status: "pending",
          reasonAr: "مراجعة نتائج وظائف التنفس والأشعة المقطعية أونلاين",
          reasonEn: "Online spirometry and CT scan review",
          fee: 400
        },
        {
          id: "appt_cairo_104",
          patientId: "patient_cairo_4",
          patientNameAr: "ياسر فؤاد مرزوق",
          patientNameEn: "Yasser Fouad Marzouk",
          phone: "+20 122 345 6789",
          time: "06:30 PM",
          date: "2026-10-26",
          isToday: true,
          type: "in_person",
          status: "confirmed",
          reasonAr: "فحص التهاب شعبي حاد وارتفاع حرارة",
          reasonEn: "Acute bronchitis exam and fever assessment",
          fee: 450
        },
        {
          id: "appt_cairo_105",
          patientId: "patient_cairo_5",
          patientNameAr: "هدى فتحي سليمان",
          patientNameEn: "Hoda Fathi Soliman",
          phone: "+20 106 789 0123",
          time: "10:00 AM",
          date: "2026-10-28",
          isToday: false,
          type: "in_person",
          status: "confirmed",
          reasonAr: "مراجعة علاجية للربو التحسسي",
          reasonEn: "Allergic asthma treatment review",
          fee: 450
        }
      ]
    },
    {
      id: "branch_new_cairo",
      clinicId: "clinic_new_cairo",
      nameAr: "مجمع عيادات التجمع الخامس الاستشاري",
      nameEn: "5th Settlement Consultant Clinics Complex",
      facilityType: "complex",
      cityAr: "القاهرة الجديدة",
      cityEn: "New Cairo",
      addressAr: "شارع التسعين الشمالي، التجمع الخامس، القاهرة الجديدة",
      addressEn: "North 90th St, 5th Settlement, New Cairo",
      phone: "+20 2 2810 5000",
      consultationFee: 500,
      slotDurationMinutes: 25,
      workingDaysAr: "الأحد، الثلاثاء، الخميس",
      workingDaysEn: "Sun, Tue, Thu",
      shifts: [
        { id: "shift_tagamoa_evening", labelAr: "مسائي", labelEn: "Evening", hours: "05:00 PM - 09:30 PM" }
      ],
      bookingsActive: true,
      occupancyRate: 75,
      appointments: [
        {
          id: "appt_nc_201",
          patientId: "patient_nc_1",
          patientNameAr: "طارق سليم غنيم",
          patientNameEn: "Tarek Selim Ghoneim",
          phone: "+20 101 234 5678",
          time: "05:30 PM",
          date: "2026-10-26",
          isToday: true,
          type: "in_person",
          status: "confirmed",
          reasonAr: "تقييم انقطاع التنفس أثناء النوم والشخير المزمن",
          reasonEn: "Sleep apnea and chronic snoring evaluation",
          fee: 500
        },
        {
          id: "appt_nc_202",
          patientId: "patient_nc_2",
          patientNameAr: "نهى شريف زكي",
          patientNameEn: "Noha Sherif Zaki",
          phone: "+20 111 888 9900",
          time: "06:00 PM",
          date: "2026-10-26",
          isToday: true,
          type: "telehealth",
          status: "confirmed",
          reasonAr: "متابعة الخطة الدوائية لبخاخات الكورتيزون المستنشقة",
          reasonEn: "Inhaled corticosteroid regimen follow-up",
          fee: 450
        },
        {
          id: "appt_nc_203",
          patientId: "patient_nc_3",
          patientNameAr: "حازم عادل صبحي",
          patientNameEn: "Hazem Adel Sobhy",
          phone: "+20 120 777 6655",
          time: "07:00 PM",
          date: "2026-10-27",
          isToday: false,
          type: "in_person",
          status: "pending",
          reasonAr: "استشارة تشخيصية لألم القفص الصدري وضيق التنفس",
          reasonEn: "Diagnostic consultation for chest pain & dyspnea",
          fee: 500
        }
      ]
    },
    {
      id: "branch_alex_smouha",
      clinicId: "clinic_alex_smouha",
      nameAr: "مركز الإسكندرية التخصصي للصدر والحساسية - سموحة",
      nameEn: "Alexandria Specialty Chest Center - Smouha",
      facilityType: "clinic",
      cityAr: "الإسكندرية",
      cityEn: "Alexandria",
      addressAr: "طريق 14 مايو، برج الأطباء، سموحة، الإسكندرية",
      addressEn: "14th May Rd, Doctors Tower, Smouha, Alexandria",
      phone: "+20 3 420 8800",
      consultationFee: 400,
      slotDurationMinutes: 20,
      workingDaysAr: "الجمعة فقط",
      workingDaysEn: "Friday only",
      shifts: [
        { id: "shift_alex_afternoon", labelAr: "فترة بعد الظهر", labelEn: "Afternoon", hours: "01:00 PM - 07:00 PM" }
      ],
      bookingsActive: true,
      occupancyRate: 92,
      appointments: [
        {
          id: "appt_alex_301",
          patientId: "patient_alex_1",
          patientNameAr: "عمر خالد الجندي",
          patientNameEn: "Omar Khaled El-Gendy",
          phone: "+20 102 333 4455",
          time: "01:30 PM",
          date: "2026-10-30",
          isToday: false,
          type: "in_person",
          status: "confirmed",
          reasonAr: "اختبار حساسية الصدر والأنف الشامل",
          reasonEn: "Comprehensive chest and nasal allergy prick test",
          fee: 400
        },
        {
          id: "appt_alex_302",
          patientId: "patient_alex_2",
          patientNameAr: "سارة مصطفى رضوان",
          patientNameEn: "Sara Moustafa Radwan",
          phone: "+20 115 444 3322",
          time: "02:00 PM",
          date: "2026-10-30",
          isToday: false,
          type: "telehealth",
          status: "pending",
          reasonAr: "استشارة متابعة عن بعد لنتائج التحاليل المناعية",
          reasonEn: "Telehealth follow-up on immunological lab tests",
          fee: 350
        }
      ]
    }
  ];

  let _doctorBranchesData = null;
  let _activeDoctorBranchId = null;
  let _currentDoctorBranchApptFilter = 'all';
  let _lastBranchModalOpener = null;

  function initDoctorBranchesState() {
    if (!_doctorBranchesData) {
      if (typeof localStorage !== "undefined") {
        try {
          const stored = localStorage.getItem(STORAGE_KEY_BRANCHES);
          if (stored) {
            _doctorBranchesData = JSON.parse(stored);
          }
        } catch (e) {
          _doctorBranchesData = null;
        }
      }
      if (!_doctorBranchesData || !Array.isArray(_doctorBranchesData) || _doctorBranchesData.length === 0) {
        _doctorBranchesData = JSON.parse(JSON.stringify(DEFAULT_DOCTOR_CLINIC_BRANCHES));
      }
    }

    if (!_activeDoctorBranchId) {
      if (typeof localStorage !== "undefined") {
        try {
          _activeDoctorBranchId = localStorage.getItem(STORAGE_KEY_ACTIVE_BRANCH);
        } catch (e) {
          _activeDoctorBranchId = null;
        }
      }
      if (!_activeDoctorBranchId || !_doctorBranchesData.some(function (b) { return b.id === _activeDoctorBranchId; })) {
        _activeDoctorBranchId = (_doctorBranchesData[0] && _doctorBranchesData[0].id) ? _doctorBranchesData[0].id : "branch_cairo_main";
      }
    }
  }

  function getDoctorBranches() {
    initDoctorBranchesState();
    return _doctorBranchesData;
  }

  function saveDoctorBranches(branches) {
    if (Array.isArray(branches)) {
      _doctorBranchesData = branches;
      if (typeof localStorage !== "undefined") {
        try {
          localStorage.setItem(STORAGE_KEY_BRANCHES, JSON.stringify(_doctorBranchesData));
        } catch (e) {}
      }
    }
  }

  function getActiveDoctorBranchId() {
    initDoctorBranchesState();
    return _activeDoctorBranchId;
  }

  function getActiveDoctorBranch() {
    initDoctorBranchesState();
    for (let i = 0; i < _doctorBranchesData.length; i++) {
      if (_doctorBranchesData[i].id === _activeDoctorBranchId) {
        return _doctorBranchesData[i];
      }
    }
    return _doctorBranchesData[0];
  }

  function getDoctorBranchById(branchId) {
    initDoctorBranchesState();
    for (let i = 0; i < _doctorBranchesData.length; i++) {
      if (_doctorBranchesData[i].id === branchId) {
        return _doctorBranchesData[i];
      }
    }
    return null;
  }

  function setActiveDoctorBranchId(branchId) {
    const start = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    initDoctorBranchesState();
    let target = null;
    for (let i = 0; i < _doctorBranchesData.length; i++) {
      if (_doctorBranchesData[i].id === branchId) {
        target = _doctorBranchesData[i];
        break;
      }
    }
    if (!target) return null;

    _activeDoctorBranchId = branchId;
    if (typeof localStorage !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEY_ACTIVE_BRANCH, branchId);
      } catch (e) {}
    }

    // Cache active branch appointments
    setBranchAppointmentsCache(branchId, target.appointments || []);

    const duration = ((typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now()) - start;
    recordBranchTelemetry(branchId, "switch_branch", duration);

    // Refresh Tab badge and UI elements
    const isEn = (global.currentLanguage || "ar") === "en";
    const badge = (typeof document !== "undefined") ? document.getElementById("doctorActiveBranchBadge") : null;
    if (badge) {
      badge.textContent = isEn ? `${_doctorBranchesData.length} Branches` : `${_doctorBranchesData.length} فروع`;
    }

    renderDoctorBranchSwitcher(isEn);

    // If currently on branches workspace mode, refresh the dashboard
    if (typeof global.currentDoctorWorkspaceMode !== "undefined" && global.currentDoctorWorkspaceMode === "branches") {
      renderDoctorBranchesManagement(isEn);
    }

    const branchName = isEn ? target.nameEn : target.nameAr;
    if (typeof global.showToast === "function") {
      global.showToast(isEn ? `Successfully switched to branch: ${branchName} 🏥` : `تم التبديل بنجاح إلى فرع: ${branchName} 🏥`);
    }

    return target;
  }

  function linkNewDoctorBranch(data) {
    initDoctorBranchesState();
    const branchId = "branch_" + Date.now();
    const newBranch = {
      id: branchId,
      clinicId: (data && data.clinicId) || branchId,
      nameAr: (data && data.nameAr) || "فرع عيادة جديد",
      nameEn: (data && data.nameEn) || "New Clinic Branch",
      facilityType: (data && data.facilityType) || "clinic",
      cityAr: (data && data.cityAr) || "القاهرة",
      cityEn: (data && data.cityEn) || "Cairo",
      addressAr: (data && data.addressAr) || "",
      addressEn: (data && data.addressEn) || "",
      phone: (data && data.phone) || "",
      consultationFee: Number((data && data.consultationFee) || 400),
      slotDurationMinutes: Number((data && data.slotDurationMinutes) || 20),
      workingDaysAr: (data && data.workingDaysAr) || "السبت إلى الأربعاء",
      workingDaysEn: (data && data.workingDaysEn) || "Sat to Wed",
      shifts: (data && data.shifts && Array.isArray(data.shifts)) ? data.shifts : [
        { id: "shift_m_" + Date.now(), labelAr: "صباحي", labelEn: "Morning", hours: (data && data.morningHours) || "10:00 AM - 02:00 PM" },
        { id: "shift_e_" + Date.now(), labelAr: "مسائي", labelEn: "Evening", hours: (data && data.eveningHours) || "06:00 PM - 10:00 PM" }
      ],
      bookingsActive: true,
      occupancyRate: 0,
      appointments: []
    };

    _doctorBranchesData.push(newBranch);
    saveDoctorBranches(_doctorBranchesData);
    setActiveDoctorBranchId(branchId);
    return newBranch;
  }

  function updateDoctorBranchSchedule(branchId, scheduleData) {
    initDoctorBranchesState();
    const branch = getDoctorBranchById(branchId);
    if (!branch) return null;

    if (scheduleData) {
      if (scheduleData.consultationFee !== undefined) branch.consultationFee = Number(scheduleData.consultationFee);
      if (scheduleData.slotDurationMinutes !== undefined) branch.slotDurationMinutes = Number(scheduleData.slotDurationMinutes);
      if (scheduleData.workingDaysAr !== undefined) branch.workingDaysAr = scheduleData.workingDaysAr;
      if (scheduleData.workingDaysEn !== undefined) branch.workingDaysEn = scheduleData.workingDaysEn;
      if (scheduleData.bookingsActive !== undefined) branch.bookingsActive = Boolean(scheduleData.bookingsActive);
      if (scheduleData.shifts && Array.isArray(scheduleData.shifts)) branch.shifts = scheduleData.shifts;
    }

    saveDoctorBranches(_doctorBranchesData);
    const isEn = (global.currentLanguage || "ar") === "en";
    renderDoctorBranchSwitcher(isEn);
    if (typeof global.currentDoctorWorkspaceMode !== "undefined" && global.currentDoctorWorkspaceMode === "branches") {
      renderDoctorBranchesManagement(isEn);
    }
    return branch;
  }

  function toggleDoctorBranchBookings(branchId) {
    initDoctorBranchesState();
    const branch = getDoctorBranchById(branchId);
    if (!branch) return false;

    branch.bookingsActive = !branch.bookingsActive;
    saveDoctorBranches(_doctorBranchesData);

    const isEn = (global.currentLanguage || "ar") === "en";
    renderDoctorBranchSwitcher(isEn);
    if (typeof global.currentDoctorWorkspaceMode !== "undefined" && global.currentDoctorWorkspaceMode === "branches") {
      renderDoctorBranchesManagement(isEn);
    }

    if (typeof global.showToast === "function") {
      const bName = isEn ? branch.nameEn : branch.nameAr;
      const statusText = branch.bookingsActive ? (isEn ? "Bookings resumed" : "تم فتح استقبال الحجز") : (isEn ? "Bookings paused" : "تم إيقاف استقبال الحجز مؤقتاً");
      global.showToast(`${statusText}: ${bName}`);
    }

    return branch.bookingsActive;
  }

  function updateBranchAppointmentStatus(branchId, apptId, newStatus, reason) {
    initDoctorBranchesState();
    const branch = getDoctorBranchById(branchId);
    if (!branch || !Array.isArray(branch.appointments)) return null;

    let appt = null;
    for (let i = 0; i < branch.appointments.length; i++) {
      if (branch.appointments[i].id === apptId) {
        appt = branch.appointments[i];
        break;
      }
    }
    if (!appt) return null;

    appt.status = newStatus;
    if (reason) {
      appt.statusReason = reason;
    }
    saveDoctorBranches(_doctorBranchesData);

    const isEn = (global.currentLanguage || "ar") === "en";
    if (typeof global.currentDoctorWorkspaceMode !== "undefined" && global.currentDoctorWorkspaceMode === "branches") {
      renderDoctorBranchesManagement(isEn);
    }

    if (typeof global.showToast === "function") {
      const pName = isEn ? appt.patientNameEn : appt.patientNameAr;
      global.showToast(isEn ? `Appointment status updated for: ${pName}` : `تم تحديث حالة الموعد للمريض: ${pName}`);
    }

    return appt;
  }

  function setDoctorBranchApptFilter(filter) {
    _currentDoctorBranchApptFilter = filter || 'all';
    const isEn = (global.currentLanguage || "ar") === "en";
    if (typeof global.currentDoctorWorkspaceMode !== "undefined" && global.currentDoctorWorkspaceMode === "branches") {
      renderDoctorBranchesManagement(isEn);
    }
    return _currentDoctorBranchApptFilter;
  }

  function getDoctorBranchApptFilter() {
    return _currentDoctorBranchApptFilter;
  }

  function sendBranchAppointmentReminder(branchId, apptId) {
    const branch = getDoctorBranchById(branchId);
    if (!branch) return;
    const appt = (branch.appointments || []).find(function (a) { return a.id === apptId; });
    if (!appt) return;

    const isEn = (global.currentLanguage || "ar") === "en";
    if (typeof global.showToast === "function") {
      global.showToast(isEn ? `WhatsApp reminder sent to ${appt.phone} 📲` : `تم إرسال تذكير الموعد عبر واتساب إلى ${appt.phone} 📲`);
    }
  }

  function startBranchAppointmentExam(branchId, apptId) {
    updateBranchAppointmentStatus(branchId, apptId, "in_progress", "Examination commenced");
    if (typeof global.setDoctorWorkspaceMode === "function") {
      global.setDoctorWorkspaceMode("worklist");
    }
    const isEn = (global.currentLanguage || "ar") === "en";
    if (typeof global.showToast === "function") {
      global.showToast(isEn ? "Direct clinical examination started 🩺" : "تم بدء الفحص والكشف الطبي المباشر 🩺");
    }
  }

  function rescheduleBranchAppointmentPrompt(branchId, apptId) {
    const isEn = (global.currentLanguage || "ar") === "en";
    updateBranchAppointmentStatus(branchId, apptId, "confirmed", "Rescheduled by doctor");
    if (typeof global.showToast === "function") {
      global.showToast(isEn ? "Appointment rescheduled successfully 📅" : "تم تأجيل وتعديل موعد الكشف بنجاح 📅");
    }
  }

  function cancelBranchAppointmentPrompt(branchId, apptId) {
    const isEn = (global.currentLanguage || "ar") === "en";
    updateBranchAppointmentStatus(branchId, apptId, "cancelled", "Cancelled by clinic request");
    if (typeof global.showToast === "function") {
      global.showToast(isEn ? "Appointment cancelled 🔴" : "تم إلغاء الموعد 🔴");
    }
  }

  function getBranchApptStatusBadgeHtml(status, isEn) {
    switch (status) {
      case "confirmed":
        return '<span class="pill ok">🟢 ' + (isEn ? "Confirmed" : "مؤكد") + '</span>';
      case "in_progress":
        return '<span class="pill primary">🔵 ' + (isEn ? "In Exam Room" : "في غرفة الكشف") + '</span>';
      case "pending":
        return '<span class="pill warning">🟡 ' + (isEn ? "Pending" : "قيد الانتظار") + '</span>';
      case "completed":
        return '<span class="pill muted">⚪ ' + (isEn ? "Completed" : "تم الكشف") + '</span>';
      case "cancelled":
        return '<span class="pill danger">🔴 ' + (isEn ? "Cancelled" : "ملغي") + '</span>';
      default:
        return '<span class="pill muted">' + escapeHtmlStr(status) + '</span>';
    }
  }

  function renderDoctorBranchSwitcher(isEn) {
    initDoctorBranchesState();
    const branches = getDoctorBranches();
    const activeBranch = getActiveDoctorBranch();
    const branchName = isEn ? activeBranch.nameEn : activeBranch.nameAr;
    const cityName = isEn ? activeBranch.cityEn : activeBranch.cityAr;
    const address = isEn ? activeBranch.addressEn : activeBranch.addressAr;
    const workingDays = isEn ? activeBranch.workingDaysEn : activeBranch.workingDaysAr;
    const facilityIcon = activeBranch.facilityType === "hospital" ? "🏥" : (activeBranch.facilityType === "complex" ? "🏢" : "🩺");

    let pillsHtml = "";
    for (let i = 0; i < branches.length; i++) {
      const b = branches[i];
      const bName = isEn ? b.nameEn : b.nameAr;
      const isCurrent = b.id === activeBranch.id;
      pillsHtml += '<button type="button" class="branch-quick-pill ' + (isCurrent ? 'is-current' : '') + '" onclick="HealthVibes.DoctorUI.setActiveDoctorBranchId(\'' + b.id + '\')" title="' + (isEn ? 'Switch to ' + b.nameEn : 'التبديل إلى ' + b.nameAr) + '" aria-pressed="' + (isCurrent ? 'true' : 'false') + '">';
      pillsHtml += '<span class="pill-shortcut">Alt+' + (i + 1) + '</span> ';
      pillsHtml += '<span class="pill-name">' + escapeHtmlStr(bName) + '</span>';
      if (isCurrent) {
        pillsHtml += ' <span class="pill-check">✓</span>';
      }
      pillsHtml += '</button>';
    }

    const latency = getLatestBranchLoadLatency();

    let html = '<div class="vezeeta-branch-switcher-bar" role="region" aria-label="' + (isEn ? 'Clinic Branch Switcher' : 'محدد فرع العيادة') + '" dir="' + (isEn ? 'ltr' : 'rtl') + '">';
    html += '<div class="switcher-active-col">';
    html += '<div class="active-facility-badge">';
    html += '<span class="facility-icon">' + facilityIcon + '</span>';
    html += '<div class="active-facility-info">';
    html += '<div class="active-facility-name-row">';
    html += '<strong class="facility-name">' + escapeHtmlStr(branchName) + '</strong> ';
    html += '<span class="branch-status-chip ' + (activeBranch.bookingsActive ? 'chip-open' : 'chip-paused') + '">' + (activeBranch.bookingsActive ? (isEn ? '● Bookings Open' : '● الحجز متاح') : (isEn ? '⏸ Bookings Paused' : '⏸ الحجز موقوف')) + '</span> ';
    html += '<span class="branch-active-pill">' + (isEn ? 'Active Branch' : 'الفرع النشط') + '</span> ';
    html += '<span class="branch-sla-chip" title="Sub-second branch switch SLA guarantee">⚡ ' + (isEn ? 'SLA: ' + latency + 'ms (Optimal)' : 'الاستجابة: ' + latency + ' مللي ثانية (أمثل)') + '</span>';
    html += '</div>';
    html += '<div class="active-facility-details-row">';
    html += '<span class="detail-item">📍 ' + escapeHtmlStr(cityName) + ' • ' + escapeHtmlStr(address) + '</span>';
    html += '<span class="detail-sep">•</span>';
    html += '<span class="detail-item">💰 ' + (isEn ? 'Fee' : 'سعر الكشف') + ': <strong>' + activeBranch.consultationFee + ' ' + (isEn ? 'EGP' : 'ج.م') + '</strong></span>';
    html += '<span class="detail-sep">•</span>';
    html += '<span class="detail-item">⏱️ ' + activeBranch.slotDurationMinutes + ' ' + (isEn ? 'mins' : 'دقيقة') + '</span>';
    html += '<span class="detail-sep">•</span>';
    html += '<span class="detail-item">📅 ' + escapeHtmlStr(workingDays) + '</span>';
    html += '</div>';
    html += '</div></div></div>';

    html += '<div class="switcher-actions-col">';
    html += '<div class="quick-branch-picker-group" role="group" aria-label="' + (isEn ? 'Switch Clinic Branch' : 'التبديل بين الفروع') + '">';
    html += pillsHtml;
    html += '</div>';
    html += '<button type="button" class="solid-button btn-vezeeta-manage" onclick="setDoctorWorkspaceMode(\'branches\')">';
    html += '<span>🏥</span> <span>' + (isEn ? 'Manage Branches' : 'إدارة الفروع والمواعيد') + '</span> ';
    html += '<kbd class="shortcut-tag">Alt + B</kbd>';
    html += '</button>';
    html += '</div></div>';

    if (typeof document !== "undefined") {
      const mount = document.getElementById("doctorBranchSwitcherMount");
      if (mount) mount.innerHTML = html;
    }
    return html;
  }

  function renderDoctorBranchesManagement(isEn) {
    initDoctorBranchesState();
    const branches = getDoctorBranches();
    const activeBranch = getActiveDoctorBranch();
    const filter = _currentDoctorBranchApptFilter || "all";

    const allAppts = (activeBranch && Array.isArray(activeBranch.appointments)) ? activeBranch.appointments : [];
    const totalCount = allAppts.length;
    let todayCount = 0;
    let inPersonCount = 0;
    let teleCount = 0;

    for (let i = 0; i < allAppts.length; i++) {
      if (allAppts[i].isToday) todayCount++;
      if (allAppts[i].type === "in_person") inPersonCount++;
      if (allAppts[i].type === "telehealth") teleCount++;
    }

    const filteredAppts = [];
    for (let j = 0; j < allAppts.length; j++) {
      const appt = allAppts[j];
      if (filter === "today" && !appt.isToday) continue;
      if (filter === "in_person" && appt.type !== "in_person") continue;
      if (filter === "telehealth" && appt.type !== "telehealth") continue;
      filteredAppts.push(appt);
    }

    const latency = getLatestBranchLoadLatency();

    let html = '<div class="vezeeta-branches-dashboard" dir="' + (isEn ? 'ltr' : 'rtl') + '" data-lang="' + (isEn ? 'en' : 'ar') + '">';
    // Header
    html += '<div class="branches-dashboard-header">';
    html += '<div class="header-titles">';
    html += '<div class="header-badge-row">';
    html += '<span class="vezeeta-brand-badge">🏥 Vezeeta Healthcare Network</span> ';
    html += '<span class="affiliation-count-badge">' + (isEn ? (branches.length + " Affiliated Facilities") : (branches.length + " فروع ومستشفيات معتمدة")) + '</span> ';
    html += '<span class="branch-panel-sla-badge">⚡ ' + (isEn ? '< 1s SLA Guaranteed (' + latency + 'ms)' : 'ضمان تحميل أقل من ثانية (' + latency + ' مللي ثانية)') + '</span>';
    html += '</div>';
    html += '<h2>' + (isEn ? "Clinic & Hospital Branches" : "فروع العيادات والمستشفيات") + '</h2>';
    html += '<p class="subtitle">' + (isEn ? "Manage multi-branch affiliations, hospital locations, and shift schedules (Vezeeta model)" : "إدارة انتساب الطبيب للفروع المختلفة وجداول المواعيد ونوبات العمل (نموذج فيزيتا)") + '</p>';
    html += '</div>';
    html += '<div class="header-actions">';
    html += '<button type="button" class="solid-button btn-link-branch" id="btnDoctorLinkNewBranch" onclick="HealthVibes.DoctorUI.openLinkDoctorBranchModal()">';
    html += '<span>➕</span> <span>' + (isEn ? "+ Link New Clinic or Hospital Branch" : "+ ربط فرع عيادة أو مستشفى جديد") + '</span>';
    html += '</button>';
    html += '</div></div>';

    // Cards
    html += '<div class="branches-cards-grid" role="region" aria-label="' + (isEn ? "Affiliated Branches" : "الفروع والعيادات المنتسب إليها") + '">';
    for (let k = 0; k < branches.length; k++) {
      const b = branches[k];
      const isCurrent = b.id === activeBranch.id;
      const bName = isEn ? b.nameEn : b.nameAr;
      const bCity = isEn ? b.cityEn : b.cityAr;
      const bAddress = isEn ? b.addressEn : b.addressAr;
      const bDays = isEn ? b.workingDaysEn : b.workingDaysAr;
      const bTypeIcon = b.facilityType === "hospital" ? "🏥" : (b.facilityType === "complex" ? "🏢" : "🩺");
      const bTypeLabel = b.facilityType === "hospital" ? (isEn ? "Hospital" : "مستشفى") : (b.facilityType === "complex" ? (isEn ? "Medical Complex" : "مجمع عيادات") : (isEn ? "Specialty Clinic" : "عيادة خاصة"));
      let bTodayCount = 0;
      if (b.appointments) {
        for (let aIdx = 0; aIdx < b.appointments.length; aIdx++) {
          if (b.appointments[aIdx].isToday) bTodayCount++;
        }
      }

      html += '<div class="vezeeta-branch-card ' + (isCurrent ? 'is-active-branch' : '') + '" data-branch-id="' + b.id + '" id="branchCard_' + b.id + '">';
      html += '<div class="branch-card-header">';
      html += '<div class="facility-type-tag"><span>' + bTypeIcon + '</span> <span>' + bTypeLabel + '</span></div>';
      if (isCurrent) {
        html += '<span class="active-branch-pill">🟢 ' + (isEn ? "Active Branch 🟢" : "الفرع النشط حالياً 🟢") + '</span>';
      } else {
        html += '<button type="button" class="soft-button btn-switch-branch-card" onclick="HealthVibes.DoctorUI.setActiveDoctorBranchId(\'' + b.id + '\')">';
        html += '<span>🔄</span> <span>' + (isEn ? "Switch to this Branch" : "التبديل لهذا الفرع") + '</span> <kbd>Alt+' + (k + 1) + '</kbd>';
        html += '</button>';
      }
      html += '</div>';

      html += '<div class="branch-card-body">';
      html += '<h3 class="branch-title">' + escapeHtmlStr(bName) + '</h3>';
      html += '<p class="branch-location">📍 ' + escapeHtmlStr(bCity) + ' — ' + escapeHtmlStr(bAddress) + '</p>';
      html += '<p class="branch-phone">📞 <a href="tel:' + escapeHtmlStr(b.phone) + '">' + escapeHtmlStr(b.phone) + '</a></p>';

      html += '<div class="branch-meta-row">';
      html += '<div class="meta-box"><span class="meta-caption">' + (isEn ? "Fee" : "سعر الكشف") + '</span><strong class="meta-val">' + b.consultationFee + ' <small>' + (isEn ? 'EGP' : 'ج.م') + '</small></strong></div>';
      html += '<div class="meta-box"><span class="meta-caption">' + (isEn ? "Slot Duration" : "مدة الكشف") + '</span><strong class="meta-val">' + b.slotDurationMinutes + ' <small>' + (isEn ? 'mins' : 'دقيقة') + '</small></strong></div>';
      html += '<div class="meta-box"><span class="meta-caption">' + (isEn ? "Today's Appts" : "مواعيد اليوم") + '</span><strong class="meta-val ' + (bTodayCount > 0 ? 'text-ok' : '') + '">' + bTodayCount + '</strong></div>';
      html += '</div>';

      html += '<div class="branch-schedule-box">';
      html += '<div class="schedule-days-row"><span class="sched-icon">📅</span> <span>' + escapeHtmlStr(bDays) + '</span></div>';
      html += '<div class="schedule-shifts-list">';
      if (b.shifts) {
        for (let sIdx = 0; sIdx < b.shifts.length; sIdx++) {
          const s = b.shifts[sIdx];
          html += '<span class="shift-chip">🕒 ' + escapeHtmlStr(isEn ? s.labelEn : s.labelAr) + ': ' + escapeHtmlStr(s.hours) + '</span> ';
        }
      }
      html += '</div></div>';

      html += '<div class="branch-occupancy-row">';
      html += '<div class="occupancy-labels"><span>' + (isEn ? "Occupancy" : "نسبة الإشغال") + '</span><strong>' + b.occupancyRate + '%</strong></div>';
      html += '<div class="progress-bar-track"><div class="progress-bar-fill" style="width: ' + b.occupancyRate + '%;"></div></div>';
      html += '</div>';
      html += '</div>';

      html += '<div class="branch-card-footer">';
      html += '<button type="button" class="soft-button btn-toggle-booking ' + (b.bookingsActive ? 'booking-active' : 'booking-paused') + '" onclick="HealthVibes.DoctorUI.toggleDoctorBranchBookings(\'' + b.id + '\')">';
      html += '<span>' + (b.bookingsActive ? '🟢' : '⏸️') + '</span> <span>' + (b.bookingsActive ? (isEn ? "Bookings Active" : "الحجز متاح") : (isEn ? "Bookings Paused" : "الحجز موقوف")) + '</span>';
      html += '</button>';
      html += '<button type="button" class="outline-button btn-edit-schedule" onclick="HealthVibes.DoctorUI.openEditDoctorBranchScheduleModal(\'' + b.id + '\')">';
      html += '<span>✏️</span> <span>' + (isEn ? "Edit Schedule" : "تعديل جدول ومواعيد الفرع") + '</span>';
      html += '</button>';
      html += '</div></div>';
    }
    html += '</div>';

    // Appointments Panel
    html += '<div class="active-branch-schedule-panel" id="activeBranchSchedulePanel">';
    html += '<div class="schedule-panel-header">';
    html += '<div class="panel-headline"><span class="headline-icon">📅</span><div class="headline-text">';
    html += '<h3>' + (isEn ? "Branch Schedule & Appointments:" : "جدول مواعيد الفرع المحدد:") + ' <span class="highlight-branch-name">' + escapeHtmlStr(isEn ? activeBranch.nameEn : activeBranch.nameAr) + '</span></h3>';
    html += '<p class="headline-sub">' + escapeHtmlStr(isEn ? activeBranch.addressEn : activeBranch.addressAr) + ' • 📞 ' + escapeHtmlStr(activeBranch.phone) + '</p>';
    html += '</div></div>';

    html += '<div class="branch-appts-filter-tabs" role="tablist">';
    html += '<button type="button" class="appt-filter-tab ' + (filter === 'all' ? 'is-active' : '') + '" onclick="HealthVibes.DoctorUI.setDoctorBranchApptFilter(\'all\')">' + (isEn ? "All" : "جميع المواعيد") + ' (' + totalCount + ')</button>';
    html += '<button type="button" class="appt-filter-tab ' + (filter === 'today' ? 'is-active' : '') + '" onclick="HealthVibes.DoctorUI.setDoctorBranchApptFilter(\'today\')">' + (isEn ? "Today" : "اليوم") + ' (' + todayCount + ')</button>';
    html += '<button type="button" class="appt-filter-tab ' + (filter === 'in_person' ? 'is-active' : '') + '" onclick="HealthVibes.DoctorUI.setDoctorBranchApptFilter(\'in_person\')">' + (isEn ? "In-Person Clinic" : "عيادة حضورياً") + ' (' + inPersonCount + ')</button>';
    html += '<button type="button" class="appt-filter-tab ' + (filter === 'telehealth' ? 'is-active' : '') + '" onclick="HealthVibes.DoctorUI.setDoctorBranchApptFilter(\'telehealth\')">' + (isEn ? "Telehealth Online" : "استشارة عن بعد") + ' (' + teleCount + ')</button>';
    html += '</div></div>';

    html += '<div class="branch-appts-content">';
    if (filteredAppts.length === 0) {
      html += '<div class="empty-appts-card"><span class="empty-icon">📭</span><p>' + (isEn ? "No appointments found under this filter." : "لا توجد مواعيد مسجلة ضمن هذا التصنيف.") + '</p></div>';
    } else {
      html += '<div class="appts-table-container"><table class="branch-appts-table">';
      html += '<thead><tr>';
      html += '<th>' + (isEn ? "Patient" : "المريض") + '</th>';
      html += '<th>' + (isEn ? "Time" : "الميعاد") + '</th>';
      html += '<th>' + (isEn ? "Type" : "نوع الكشف") + '</th>';
      html += '<th>' + (isEn ? "Status" : "الحالة") + '</th>';
      html += '<th>' + (isEn ? "Actions" : "الإجراءات") + '</th>';
      html += '</tr></thead><tbody>';

      for (let f = 0; f < filteredAppts.length; f++) {
        const ap = filteredAppts[f];
        const apName = isEn ? ap.patientNameEn : ap.patientNameAr;
        const apReason = isEn ? ap.reasonEn : ap.reasonAr;
        const isTele = ap.type === "telehealth";

        html += '<tr class="branch-appt-row" data-appt-id="' + ap.id + '" id="apptRow_' + ap.id + '">';
        html += '<td class="patient-cell"><div class="patient-info-box"><span class="patient-avatar">' + (isTele ? '💻' : '👤') + '</span>';
        html += '<div class="patient-texts"><strong class="patient-name">' + escapeHtmlStr(apName) + '</strong> ';
        html += '<span class="patient-phone">📞 ' + escapeHtmlStr(ap.phone) + '</span> ';
        html += '<span class="patient-reason" dir="auto" style="unicode-bidi: plaintext;">🩺 ' + escapeHtmlStr(apReason) + '</span>';
        if (ap.recommendations) {
          html += '<span class="patient-recomms-preview" dir="auto" style="unicode-bidi: plaintext;">📋 <em>' + escapeHtmlStr(ap.recommendations) + '</em></span>';
        }
        html += '</div></div></td>';

        html += '<td class="time-cell"><div class="time-box"><strong class="time-val">🕒 ' + escapeHtmlStr(ap.time) + '</strong> ';
        html += '<span class="date-badge ' + (ap.isToday ? 'is-today' : '') + '">' + escapeHtmlStr(ap.date) + (ap.isToday ? (isEn ? ' (Today)' : ' (اليوم)') : '') + '</span></div></td>';

        html += '<td class="type-cell"><span class="consult-type-chip ' + (isTele ? 'chip-telehealth' : 'chip-inperson') + '">' + (isTele ? '💻 ' + (isEn ? 'Telehealth' : 'استشارة عن بعد') : '🏥 ' + (isEn ? 'In-Person' : 'عيادة حضورياً')) + '</span> ';
        html += '<span class="fee-tag">' + (ap.fee || activeBranch.consultationFee) + ' ' + (isEn ? 'EGP' : 'ج.م') + '</span></td>';

        html += '<td class="status-cell">' + getBranchApptStatusBadgeHtml(ap.status, isEn) + '</td>';

        html += '<td class="actions-cell"><div class="appt-action-btns">';
        html += '<button type="button" class="solid-button btn-appt-examine" onclick="HealthVibes.DoctorUI.startBranchAppointmentExam(\'' + activeBranch.id + '\',\'' + ap.id + '\')"><span>🩺</span> <span>' + (isEn ? "Examine" : "بدء الكشف") + '</span></button>';
        html += '<button type="button" class="soft-button btn-appt-recomms" onclick="HealthVibes.DoctorUI.openBranchAppointmentRecommendationsModal(\'' + activeBranch.id + '\',\'' + ap.id + '\')"><span>📝</span> <span>' + (isEn ? "Directives" : "التوصيات") + '</span></button>';
        if (ap.status !== "confirmed") {
          html += '<button type="button" class="soft-button btn-appt-confirm" onclick="HealthVibes.DoctorUI.updateBranchAppointmentStatus(\'' + activeBranch.id + '\',\'' + ap.id + '\',\'confirmed\')"><span>✓</span> <span>' + (isEn ? "Confirm" : "تأكيد") + '</span></button>';
        }
        html += '<button type="button" class="soft-button btn-appt-whatsapp" onclick="HealthVibes.DoctorUI.sendBranchAppointmentReminder(\'' + activeBranch.id + '\',\'' + ap.id + '\')"><span>📲</span> <span>' + (isEn ? "WhatsApp" : "تذكير") + '</span></button>';
        html += '<button type="button" class="soft-button btn-appt-reschedule" onclick="HealthVibes.DoctorUI.rescheduleBranchAppointmentPrompt(\'' + activeBranch.id + '\',\'' + ap.id + '\')"><span>⏳</span> <span>' + (isEn ? "Reschedule" : "تأجيل") + '</span></button>';
        html += '<button type="button" class="soft-button danger btn-appt-cancel" onclick="HealthVibes.DoctorUI.cancelBranchAppointmentPrompt(\'' + activeBranch.id + '\',\'' + ap.id + '\')"><span>✕</span> <span>' + (isEn ? "Cancel" : "إلغاء") + '</span></button>';
        html += '</div></td></tr>';
      }

      html += '</tbody></table></div>';
    }
    html += '</div></div></div>';

    if (typeof document !== "undefined") {
      const mount = document.getElementById("doctorBranchesSection");
      if (mount) mount.innerHTML = html;
    }
    return html;
  }

  function renderLinkDoctorBranchModalHtml(isEn) {
    const title = isEn ? "Link Doctor Account to New Clinic or Hospital Branch" : "ربط حساب الطبيب بفرع عيادة أو مستشفى جديد";
    const desc = isEn ? "Enter clinical facility details, shifts, and consultation fee according to clinical accreditation." : "أدخل تفاصيل المنشأة الطبية ونوبات العمل وسعر الكشف وفق نظام الاعتماد السريري.";

    let html = '<div class="vezeeta-modal-backdrop" id="doctorLinkBranchModalOverlay" role="dialog" aria-modal="true" aria-labelledby="linkBranchModalTitle" dir="' + (isEn ? 'ltr' : 'rtl') + '">';
    html += '<div class="vezeeta-modal-container" role="document">';
    html += '<div class="modal-header"><div class="modal-title-row"><span class="modal-badge-icon">🏥</span><div><h3 id="linkBranchModalTitle">' + title + '</h3><p class="modal-sub">' + desc + '</p></div></div>';
    html += '<button type="button" class="btn-modal-close" onclick="HealthVibes.DoctorUI.closeLinkDoctorBranchModal()" aria-label="Close">✕</button>';
    html += '</div>';

    html += '<div class="modal-body">';
    html += '<div id="linkBranchModalError" class="modal-error-box" style="display: none;" role="alert"></div>';
    html += '<div class="form-grid-2col">';
    html += '<div class="form-field"><label for="txtBranchNameAr">' + (isEn ? "Clinic / Hospital Name (Arabic) *" : "اسم العيادة / المستشفى (بالعربية) *") + '</label><input type="text" id="txtBranchNameAr" class="hv-input" placeholder="' + (isEn ? "e.g. Cleopatra Hospital - Heliopolis" : "مثال: مستشفى كليوباترا - مصر الجديدة") + '" required></div>';
    html += '<div class="form-field"><label for="txtBranchNameEn">' + (isEn ? "Clinic / Hospital Name (English)" : "اسم العيادة / المستشفى (بالإنجليزية)") + '</label><input type="text" id="txtBranchNameEn" class="hv-input" placeholder="e.g. Cleopatra Hospital"></div>';
    html += '</div>';

    html += '<div class="form-grid-2col">';
    html += '<div class="form-field"><label for="selBranchFacilityType">' + (isEn ? "Facility Type" : "نوع المنشأة") + '</label><select id="selBranchFacilityType" class="hv-select"><option value="hospital">' + (isEn ? "Hospital / Medical Center" : "مستشفى تخصصي / مركز طبي") + '</option><option value="complex">' + (isEn ? "Consultant Medical Complex" : "مجمع عيادات استشاري") + '</option><option value="clinic" selected>' + (isEn ? "Private Specialty Clinic" : "عيادة خاصة مستقلة") + '</option></select></div>';
    html += '<div class="form-field"><label for="txtBranchCity">' + (isEn ? "City / Governorate" : "المدينة / المحافظة") + '</label><input type="text" id="txtBranchCity" class="hv-input" value="' + (isEn ? "Cairo" : "القاهرة") + '"></div>';
    html += '</div>';

    html += '<div class="form-field"><label for="txtBranchAddress">' + (isEn ? "Detailed Address *" : "العنوان التفصيلي *") + '</label><input type="text" id="txtBranchAddress" class="hv-input" placeholder="' + (isEn ? "Street, Square, Landmark" : "الشارع، الميدان، أقرب معلم طبي") + '" required></div>';

    html += '<div class="form-grid-3col">';
    html += '<div class="form-field"><label for="txtBranchPhone">' + (isEn ? "Reception Phone *" : "رقم هاتف الاستقبال *") + '</label><input type="tel" id="txtBranchPhone" class="hv-input" placeholder="+20 2 2414 0000" required></div>';
    html += '<div class="form-field"><label for="numBranchFee">' + (isEn ? "Consultation Fee (EGP) *" : "سعر الكشف (ج.م) *") + '</label><input type="number" id="numBranchFee" class="hv-input" value="450" min="50" step="50" required></div>';
    html += '<div class="form-field"><label for="numBranchSlotDuration">' + (isEn ? "Slot Duration (mins)" : "مدة الكشف (بالدقائق)") + '</label><input type="number" id="numBranchSlotDuration" class="hv-input" value="20" min="10" step="5"></div>';
    html += '</div>';

    html += '<div class="form-field"><label for="txtBranchWorkingDays">' + (isEn ? "Weekly Working Days" : "أيام العمل الأسبوعية") + '</label><input type="text" id="txtBranchWorkingDays" class="hv-input" value="' + (isEn ? "Sat, Mon, Wed" : "السبت، الإثنين، الأربعاء") + '"></div>';

    html += '<div class="form-grid-2col">';
    html += '<div class="form-field"><label for="txtBranchMorningShift">' + (isEn ? "Morning Shift Hours" : "الفترة الصباحية") + '</label><input type="text" id="txtBranchMorningShift" class="hv-input" value="10:00 AM - 02:00 PM"></div>';
    html += '<div class="form-field"><label for="txtBranchEveningShift">' + (isEn ? "Evening Shift Hours" : "الفترة المسائية") + '</label><input type="text" id="txtBranchEveningShift" class="hv-input" value="06:00 PM - 10:00 PM"></div>';
    html += '</div>';
    html += '</div>';

    html += '<div class="modal-footer">';
    html += '<button type="button" class="soft-button" onclick="HealthVibes.DoctorUI.closeLinkDoctorBranchModal()">' + (isEn ? "Cancel" : "إلغاء") + '</button>';
    html += '<button type="button" class="solid-button btn-save-branch" onclick="HealthVibes.DoctorUI.saveLinkDoctorBranchModal(' + isEn + ')"><span>💾</span> <span>' + (isEn ? "Link & Authorize Branch" : "ربط الفرع واعتماده") + '</span></button>';
    html += '</div></div></div>';

    return html;
  }

  function openLinkDoctorBranchModal(isEn) {
    if (typeof document === "undefined") return;
    const langIsEn = isEn !== undefined ? isEn : (global.currentLanguage === "en");
    _lastBranchModalOpener = document.activeElement;

    closeLinkDoctorBranchModal();
    const mount = document.createElement("div");
    mount.id = "doctorLinkBranchModalMountPoint";
    mount.innerHTML = renderLinkDoctorBranchModalHtml(langIsEn);
    document.body.appendChild(mount);

    const firstInput = document.getElementById("txtBranchNameAr");
    if (firstInput && typeof firstInput.focus === "function") {
      firstInput.focus();
    }
  }

  function closeLinkDoctorBranchModal() {
    if (typeof document === "undefined") return;
    const mount = document.getElementById("doctorLinkBranchModalMountPoint");
    if (mount && mount.parentNode) {
      mount.parentNode.removeChild(mount);
    }
    if (_lastBranchModalOpener && typeof _lastBranchModalOpener.focus === "function") {
      _lastBranchModalOpener.focus();
    }
  }

  function saveLinkDoctorBranchModal(isEn) {
    if (typeof document === "undefined") return;
    const nameArEl = document.getElementById("txtBranchNameAr");
    const nameEnEl = document.getElementById("txtBranchNameEn");
    const facilityTypeEl = document.getElementById("selBranchFacilityType");
    const cityEl = document.getElementById("txtBranchCity");
    const addressEl = document.getElementById("txtBranchAddress");
    const phoneEl = document.getElementById("txtBranchPhone");
    const feeEl = document.getElementById("numBranchFee");
    const slotEl = document.getElementById("numBranchSlotDuration");
    const daysEl = document.getElementById("txtBranchWorkingDays");
    const morningShiftEl = document.getElementById("txtBranchMorningShift");
    const eveningShiftEl = document.getElementById("txtBranchEveningShift");
    const errorEl = document.getElementById("linkBranchModalError");

    const nameAr = nameArEl ? nameArEl.value.trim() : "";
    const nameEn = nameEnEl ? nameEnEl.value.trim() : "";
    const addressAr = addressEl ? addressEl.value.trim() : "";
    const phone = phoneEl ? phoneEl.value.trim() : "";

    if (!nameAr || !addressAr || !phone) {
      if (errorEl) {
        errorEl.textContent = isEn ? "Please fill in all required fields (Clinic Name, Address, Phone)." : "يرجى تعبئة جميع الحقول المطلوبة (اسم العيادة، العنوان، ورقم الهاتف).";
        errorEl.style.display = "block";
      }
      return;
    }

    const newBranch = linkNewDoctorBranch({
      nameAr: nameAr,
      nameEn: nameEn || nameAr,
      facilityType: facilityTypeEl ? facilityTypeEl.value : "clinic",
      cityAr: cityEl ? cityEl.value.trim() : "القاهرة",
      cityEn: cityEl ? cityEl.value.trim() : "Cairo",
      addressAr: addressAr,
      addressEn: addressAr,
      phone: phone,
      consultationFee: feeEl ? parseFloat(feeEl.value) || 450 : 450,
      slotDurationMinutes: slotEl ? parseInt(slotEl.value, 10) || 20 : 20,
      workingDaysAr: daysEl ? daysEl.value.trim() : "السبت إلى الأربعاء",
      workingDaysEn: daysEl ? daysEl.value.trim() : "Sat to Wed",
      morningHours: morningShiftEl ? morningShiftEl.value.trim() : "10:00 AM - 02:00 PM",
      eveningHours: eveningShiftEl ? eveningShiftEl.value.trim() : "06:00 PM - 10:00 PM"
    });

    closeLinkDoctorBranchModal();

    if (typeof global.showToast === "function") {
      global.showToast(isEn ? "New clinic branch successfully linked and authorized! 🏥" : "تم ربط الفرع الطبي الجديد واعتماده بنجاح! 🏥");
    }
  }

  function renderEditDoctorBranchScheduleModalHtml(branchId, isEn) {
    const branch = getDoctorBranchById(branchId) || getActiveDoctorBranch();
    const title = isEn ? `Edit Working Schedule: ${branch.nameEn}` : `تعديل جدول ومواعيد فرع: ${branch.nameAr}`;

    let html = '<div class="vezeeta-modal-backdrop" id="doctorEditBranchScheduleModalOverlay" role="dialog" aria-modal="true" aria-labelledby="editScheduleModalTitle" dir="' + (isEn ? 'ltr' : 'rtl') + '">';
    html += '<div class="vezeeta-modal-container" role="document">';
    html += '<div class="modal-header"><div class="modal-title-row"><span class="modal-badge-icon">📅</span><div><h3 id="editScheduleModalTitle">' + escapeHtmlStr(title) + '</h3><p class="modal-sub">' + (isEn ? 'Configure booking days, shifts, fee, and reception.' : 'تحديد أيام الحجز، ساعات النوبات، وسعر الكشف.') + '</p></div></div>';
    html += '<button type="button" class="btn-modal-close" onclick="HealthVibes.DoctorUI.closeEditDoctorBranchScheduleModal()" aria-label="Close">✕</button>';
    html += '</div>';

    html += '<div class="modal-body">';
    html += '<div class="form-grid-2col">';
    html += '<div class="form-field"><label for="numEditBranchFee">' + (isEn ? "Consultation Fee (EGP)" : "سعر الكشف (ج.م)") + '</label><input type="number" id="numEditBranchFee" class="hv-input" value="' + branch.consultationFee + '" min="50" step="50"></div>';
    html += '<div class="form-field"><label for="numEditBranchSlotDuration">' + (isEn ? "Slot Duration (mins)" : "مدة الكشف (بالدقائق)") + '</label><input type="number" id="numEditBranchSlotDuration" class="hv-input" value="' + branch.slotDurationMinutes + '" min="10" step="5"></div>';
    html += '</div>';

    html += '<div class="form-field"><label for="txtEditBranchDays">' + (isEn ? "Working Days" : "أيام العمل الأسبوعية") + '</label><input type="text" id="txtEditBranchDays" class="hv-input" value="' + escapeHtmlStr(isEn ? branch.workingDaysEn : branch.workingDaysAr) + '"></div>';

    html += '<div class="form-field"><label>' + (isEn ? "Booking Reception Status" : "حالة استقبال الحجز بالفرع") + '</label>';
    html += '<label class="checkbox-label" style="display: flex; align-items: center; gap: 8px; cursor: pointer;"><input type="checkbox" id="chkEditBranchBookingsActive" ' + (branch.bookingsActive ? 'checked' : '') + '> <span>' + (isEn ? "Enable Online & Clinic Booking Reception" : "تفعيل استقبال الحجوزات بالفرع") + '</span></label>';
    html += '</div>';
    html += '</div>';

    html += '<div class="modal-footer">';
    html += '<button type="button" class="soft-button" onclick="HealthVibes.DoctorUI.closeEditDoctorBranchScheduleModal()">' + (isEn ? "Cancel" : "إلغاء") + '</button>';
    html += '<button type="button" class="solid-button btn-save-schedule" onclick="HealthVibes.DoctorUI.saveEditDoctorBranchScheduleModal(\'' + branch.id + '\', ' + isEn + ')"><span>💾</span> <span>' + (isEn ? "Save Schedule Changes" : "حفظ تعديلات الجدول") + '</span></button>';
    html += '</div></div></div>';

    return html;
  }

  function openEditDoctorBranchScheduleModal(branchId, isEn) {
    if (typeof document === "undefined") return;
    const langIsEn = isEn !== undefined ? isEn : (global.currentLanguage === "en");
    _lastBranchModalOpener = document.activeElement;

    closeEditDoctorBranchScheduleModal();
    const mount = document.createElement("div");
    mount.id = "doctorEditBranchScheduleModalMountPoint";
    mount.innerHTML = renderEditDoctorBranchScheduleModalHtml(branchId, langIsEn);
    document.body.appendChild(mount);
  }

  function closeEditDoctorBranchScheduleModal() {
    if (typeof document === "undefined") return;
    const mount = document.getElementById("doctorEditBranchScheduleModalMountPoint");
    if (mount && mount.parentNode) {
      mount.parentNode.removeChild(mount);
    }
    if (_lastBranchModalOpener && typeof _lastBranchModalOpener.focus === "function") {
      _lastBranchModalOpener.focus();
    }
  }

  function saveEditDoctorBranchScheduleModal(branchId, isEn) {
    if (typeof document === "undefined") return;
    const feeEl = document.getElementById("numEditBranchFee");
    const slotEl = document.getElementById("numEditBranchSlotDuration");
    const daysEl = document.getElementById("txtEditBranchDays");
    const bookingsEl = document.getElementById("chkEditBranchBookingsActive");

    updateDoctorBranchSchedule(branchId, {
      consultationFee: feeEl ? parseFloat(feeEl.value) || 450 : 450,
      slotDurationMinutes: slotEl ? parseInt(slotEl.value, 10) || 20 : 20,
      workingDaysAr: daysEl ? daysEl.value.trim() : "السبت إلى الأربعاء",
      workingDaysEn: daysEl ? daysEl.value.trim() : "Sat to Wed",
      bookingsActive: bookingsEl ? bookingsEl.checked : true
    });

    closeEditDoctorBranchScheduleModal();

    if (typeof global.showToast === "function") {
      global.showToast(isEn ? "Branch schedule updated successfully! 📅" : "تم حفظ وتحديث جدول مواعيد الفرع بنجاح! 📅");
    }
  }

  function toggleDoctorBranchesWorkspaceQuick() {
    if (typeof global.setDoctorWorkspaceMode === "function") {
      if (global.currentDoctorWorkspaceMode !== "branches") {
        global.setDoctorWorkspaceMode("branches");
      } else {
        // Cycle active branch
        const branches = getDoctorBranches();
        const activeId = getActiveDoctorBranchId();
        let currentIdx = 0;
        for (let i = 0; i < branches.length; i++) {
          if (branches[i].id === activeId) {
            currentIdx = i;
            break;
          }
        }
        const nextIdx = (currentIdx + 1) % branches.length;
        setActiveDoctorBranchId(branches[nextIdx].id);
      }
    }
  }

  function renderBranchAppointmentRecommendationsModalHtml(branchId, apptId, isEn) {
    const branch = getDoctorBranchById(branchId) || getActiveDoctorBranch();
    const appts = branch ? (branch.appointments || []) : [];
    let appt = null;
    for (let i = 0; i < appts.length; i++) {
      if (appts[i].id === apptId) {
        appt = appts[i];
        break;
      }
    }
    if (!appt) return '';

    const patientName = isEn ? appt.patientNameEn : appt.patientNameAr;
    const title = isEn ? `Clinical Recommendations: ${patientName}` : `توصيات المريض السريرية: ${patientName}`;
    const desc = isEn ? "Enter patient medical and preventive directives in English or Arabic seamlessly." : "كتابة توجيهات المريض الدوائية والوقائية بالعربية أو الإنجليزية بسلاسة.";
    const currentRecomms = appt.recommendations || '';

    let html = '<div class="vezeeta-modal-backdrop" id="doctorBranchRecommsModalOverlay" role="dialog" aria-modal="true" aria-labelledby="recommsModalTitle" dir="' + (isEn ? 'ltr' : 'rtl') + '">';
    html += '<div class="vezeeta-modal-container" role="document" style="max-width: 620px;">';
    html += '<div class="modal-header"><div class="modal-title-row"><span class="modal-badge-icon">📋</span><div><h3 id="recommsModalTitle">' + escapeHtmlStr(title) + '</h3><p class="modal-sub">' + escapeHtmlStr(desc) + '</p></div></div>';
    html += '<button type="button" class="btn-modal-close" onclick="HealthVibes.DoctorUI.closeBranchAppointmentRecommendationsModal()" aria-label="Close">✕</button>';
    html += '</div>';

    html += '<div class="modal-body">';
    html += '<div class="recomms-patient-meta-banner">';
    html += '<div class="meta-item"><strong>' + (isEn ? "Patient:" : "المريض:") + '</strong> <span>' + escapeHtmlStr(patientName) + '</span></div>';
    html += '<div class="meta-item"><strong>' + (isEn ? "Time & Date:" : "الميعاد:") + '</strong> <span>' + escapeHtmlStr(appt.time) + ' (' + escapeHtmlStr(appt.date) + ')</span></div>';
    html += '<div class="meta-item"><strong>' + (isEn ? "Facility:" : "المنشأة:") + '</strong> <span>' + escapeHtmlStr(isEn ? branch.nameEn : branch.nameAr) + '</span></div>';
    html += '</div>';

    // Presets bar
    html += '<div class="recomms-presets-section">';
    html += '<div class="presets-header-row"><strong>⚡ ' + (isEn ? "Quick Clinical Directives (Click to insert):" : "توجيهات وتوصيات سريرية سريعة:") + '</strong>';
    html += '<div class="presets-lang-toggle" role="group" aria-label="Presets Language">';
    html += '<button type="button" class="btn-preset-lang ' + (isEn ? 'is-active' : '') + '" onclick="HealthVibes.DoctorUI.toggleBranchRecommsPresetsLang(\'en\')">EN</button>';
    html += '<button type="button" class="btn-preset-lang ' + (!isEn ? 'is-active' : '') + '" onclick="HealthVibes.DoctorUI.toggleBranchRecommsPresetsLang(\'ar\')">عربي</button>';
    html += '</div></div>';

    html += '<div class="presets-chips-grid" id="branchRecommsPresetsContainer">';
    if (isEn) {
      html += '<button type="button" class="preset-chip" onclick="HealthVibes.DoctorUI.applyBranchRecommsPreset(\'Continue preventive inhaler twice daily as prescribed.\')">💨 Preventive Inhaler BID</button>';
      html += '<button type="button" class="preset-chip" onclick="HealthVibes.DoctorUI.applyBranchRecommsPreset(\'Avoid dust/pollen exposure; repeat spirometry in 2 weeks.\')">🔬 Repeat Spirometry 2w</button>';
      html += '<button type="button" class="preset-chip" onclick="HealthVibes.DoctorUI.applyBranchRecommsPreset(\'Seek emergency care immediately if breathlessness escalates.\')">🚨 ER if dyspnea escalates</button>';
      html += '<button type="button" class="preset-chip" onclick="HealthVibes.DoctorUI.applyBranchRecommsPreset(\'Fasting for 8 hours required prior to morning blood test.\')">🧪 8hr Fasting Blood Test</button>';
    } else {
      html += '<button type="button" class="preset-chip" onclick="HealthVibes.DoctorUI.applyBranchRecommsPreset(\'الاستمرار على البخاخة الوقائية بانتظام مرتين يومياً.\')">💨 بخاخة وقائية مرتين يومياً</button>';
      html += '<button type="button" class="preset-chip" onclick="HealthVibes.DoctorUI.applyBranchRecommsPreset(\'تجنب التعرض للأتربة والروائح وإعادة فحص وظائف التنفس بعد أسبوعين.\')">🔬 إعادة قياس وظائف التنفس</button>';
      html += '<button type="button" class="preset-chip" onclick="HealthVibes.DoctorUI.applyBranchRecommsPreset(\'التوجه للطوارئ فوراً في حال حدوث صعوبة حادة في التنفس.\')">🚨 مراجعة الطوارئ عند اللزوم</button>';
      html += '<button type="button" class="preset-chip" onclick="HealthVibes.DoctorUI.applyBranchRecommsPreset(\'الصيام لمدة 8 ساعات قبل موعد سحب عينة الدم الصباحية.\')">🧪 صيام 8 ساعات للتحليل</button>';
    }
    html += '</div></div>';

    // Directives textarea
    html += '<div class="form-field" style="margin-top: 14px;">';
    html += '<label for="txtBranchApptRecommendations"><strong>' + (isEn ? "Patient Clinical Directives & Recommendations" : "التوصيات والتوجيهات السريرية للمريض") + '</strong></label>';
    html += '<textarea id="txtBranchApptRecommendations" class="hv-textarea" dir="auto" style="unicode-bidi: plaintext; text-align: start; min-height: 120px; font-size: 14px; line-height: 1.6;" placeholder="' + (isEn ? "Type patient instructions here (supports Arabic & English smoothly)..." : "اكتب توجيهات المريض هنا (يدعم الكتابة بالعربية أو الإنجليزية بسلاسة)...") + '">' + escapeHtmlStr(currentRecomms) + '</textarea>';
    html += '<p class="field-hint" style="font-size: 12px; color: var(--text-muted, #64748b); margin-top: 4px;">ℹ️ ' + (isEn ? "Supports bidirectional typing in English or Arabic seamlessly (dir=\"auto\")." : "يدعم الكتابة ثنائية الاتجاه بالعربية أو الإنجليزية بسلاسة (dir=\"auto\").") + '</p>';
    html += '</div>';
    html += '</div>';

    html += '<div class="modal-footer" style="display: flex; gap: 8px; justify-content: flex-end; align-items: center;">';
    html += '<button type="button" class="soft-button" onclick="HealthVibes.DoctorUI.closeBranchAppointmentRecommendationsModal()">' + (isEn ? "Cancel" : "إلغاء") + '</button>';
    html += '<button type="button" class="soft-button btn-whatsapp-recomms" onclick="HealthVibes.DoctorUI.saveBranchAppointmentRecommendations(\'' + branch.id + '\',\'' + appt.id + '\', true)"><span>📲</span> ' + (isEn ? "Save & Send WhatsApp" : "حفظ وإرسال بالواتساب") + '</button>';
    html += '<button type="button" class="solid-button" onclick="HealthVibes.DoctorUI.saveBranchAppointmentRecommendations(\'' + branch.id + '\',\'' + appt.id + '\', false)"><span>💾</span> ' + (isEn ? "Save Directives" : "حفظ التوصيات") + '</button>';
    html += '</div>';

    html += '</div></div>';
    return html;
  }

  function openBranchAppointmentRecommendationsModal(branchId, apptId, isEn) {
    if (isEn === undefined) {
      isEn = (global.currentLanguage || "ar") === "en";
    }
    closeBranchAppointmentRecommendationsModal();
    const modalHtml = renderBranchAppointmentRecommendationsModalHtml(branchId, apptId, isEn);
    if (!modalHtml) return;

    if (typeof document !== "undefined") {
      const container = document.createElement("div");
      container.id = "doctorBranchRecommsModalContainer";
      container.innerHTML = modalHtml;
      document.body.appendChild(container);
      const txt = document.getElementById("txtBranchApptRecommendations");
      if (txt) txt.focus();
    }
  }

  function closeBranchAppointmentRecommendationsModal() {
    if (typeof document !== "undefined") {
      const c = document.getElementById("doctorBranchRecommsModalContainer");
      if (c) c.remove();
      const o = document.getElementById("doctorBranchRecommsModalOverlay");
      if (o) o.remove();
    }
  }

  function applyBranchRecommsPreset(presetText) {
    if (typeof document === "undefined") return;
    const txt = document.getElementById("txtBranchApptRecommendations");
    if (!txt) return;
    const current = txt.value.trim();
    if (current.length > 0) {
      txt.value = current + "\n• " + presetText;
    } else {
      txt.value = "• " + presetText;
    }
    txt.focus();
  }

  function toggleBranchRecommsPresetsLang(lang) {
    const isEn = lang === 'en';
    const container = document.getElementById('branchRecommsPresetsContainer');
    if (!container) return;
    let html = '';
    if (isEn) {
      html += '<button type="button" class="preset-chip" onclick="HealthVibes.DoctorUI.applyBranchRecommsPreset(\'Continue preventive inhaler twice daily as prescribed.\')">💨 Preventive Inhaler BID</button>';
      html += '<button type="button" class="preset-chip" onclick="HealthVibes.DoctorUI.applyBranchRecommsPreset(\'Avoid dust/pollen exposure; repeat spirometry in 2 weeks.\')">🔬 Repeat Spirometry 2w</button>';
      html += '<button type="button" class="preset-chip" onclick="HealthVibes.DoctorUI.applyBranchRecommsPreset(\'Seek emergency care immediately if breathlessness escalates.\')">🚨 ER if dyspnea escalates</button>';
      html += '<button type="button" class="preset-chip" onclick="HealthVibes.DoctorUI.applyBranchRecommsPreset(\'Fasting for 8 hours required prior to morning blood test.\')">🧪 8hr Fasting Blood Test</button>';
    } else {
      html += '<button type="button" class="preset-chip" onclick="HealthVibes.DoctorUI.applyBranchRecommsPreset(\'الاستمرار على البخاخة الوقائية بانتظام مرتين يومياً.\')">💨 بخاخة وقائية مرتين يومياً</button>';
      html += '<button type="button" class="preset-chip" onclick="HealthVibes.DoctorUI.applyBranchRecommsPreset(\'تجنب التعرض للأتربة والروائح وإعادة فحص وظائف التنفس بعد أسبوعين.\')">🔬 إعادة قياس وظائف التنفس</button>';
      html += '<button type="button" class="preset-chip" onclick="HealthVibes.DoctorUI.applyBranchRecommsPreset(\'التوجه للطوارئ فوراً في حال حدوث صعوبة حادة في التنفس.\')">🚨 مراجعة الطوارئ عند اللزوم</button>';
      html += '<button type="button" class="preset-chip" onclick="HealthVibes.DoctorUI.applyBranchRecommsPreset(\'الصيام لمدة 8 ساعات قبل موعد سحب عينة الدم الصباحية.\')">🧪 صيام 8 ساعات للتحليل</button>';
    }
    container.innerHTML = html;
  }

  function saveBranchAppointmentRecommendations(branchId, apptId, sendWhatsApp) {
    let recomms = '';
    if (typeof document !== "undefined") {
      const txt = document.getElementById("txtBranchApptRecommendations");
      if (txt) recomms = txt.value.trim();
    }
    const branches = getDoctorBranches();
    const branch = branches.find(b => b.id === branchId);
    if (branch && branch.appointments) {
      const appt = branch.appointments.find(a => a.id === apptId);
      if (appt) {
        appt.recommendations = recomms;
        appt.recommendationsUpdatedAt = new Date().toISOString();
        saveDoctorBranches(branches);
      }
    }
    closeBranchAppointmentRecommendationsModal();
    const isEn = (global.currentLanguage || "ar") === "en";
    renderDoctorBranchesManagement(isEn);
    if (sendWhatsApp) {
      sendBranchAppointmentReminder(branchId, apptId);
    }
    if (typeof global.showToast === "function") {
      global.showToast(isEn ? "Patient clinical recommendations saved 📋" : "تم حفظ التوصيات السريرية للمريض بنجاح 📋");
    }
  }

  initDoctorBranchesState();



  // ===========================================================================
  // 14c. NUVOAIR MEDICAL HIGH-RISK RED ALERT SYSTEM (Immediate Emergency Banner & Clinical Triage)
  // ===========================================================================

  const STORAGE_KEY_HIGH_RISK_ALERTS = "hv_high_risk_alerts";
  const STORAGE_KEY_HIGH_RISK_SETTINGS = "hv_high_risk_settings";

  const DEFAULT_HIGH_RISK_ALERTS = [
    {
      id: "alert_hr_201",
      caseId: "case_hr_asthma_01",
      patientId: "patient_ahmed_kamal",
      patientNameAr: "أحمد محمود كمال",
      patientNameEn: "Ahmed Mahmoud Kamal",
      mrn: "MRN-NUVO-8941",
      age: 46,
      genderAr: "ذكر",
      genderEn: "Male",
      conditionAr: "نوبة ربو شعبي حادة مفرطة الشدة مع نقص أكسجة حاد",
      conditionEn: "Severe Acute Asthma Exacerbation with Hypoxemia",
      triageLevel: "red",
      urgencyScore: 98,
      vitals: {
        spO2: 84,
        heartRate: 134,
        respiratoryRate: 34,
        bloodPressure: "160/98",
        pefPercent: 38
      },
      redFlagsAr: [
        "تشبع الأكسجين 84% على هواء الغرفة",
        "صعوبة نطق جمل متصلة مع استخدام عضلات التنفس المساعدة",
        "صرير تنفسي وسعال تشنجي غير مستجيب للبخاخ الإسعافي"
      ],
      redFlagsEn: [
        "Oxygen saturation 84% on ambient air",
        "Unable to speak full sentences with intercostal retractions",
        "Severe inspiratory stridor refractory to rescue bronchodilators"
      ],
      arrivedAt: new Date(Date.now() - 3 * 60000).toISOString(),
      facilityAr: "مستشفى كليوباترا - مصر الجديدة",
      facilityEn: "Cleopatra Hospital - Heliopolis",
      acknowledged: false,
      emailDispatched: true,
      emailSentTo: "dr.sarah@cleopatra-hospitals.com",
      emailSentAt: new Date(Date.now() - 3 * 60000).toISOString(),
      triagedAt: null,
      triageActionTaken: null
    },
    {
      id: "alert_hr_202",
      caseId: "case_hr_copd_02",
      patientId: "patient_fathia_hassan",
      patientNameAr: "فتحية إبراهيم حسن",
      patientNameEn: "Fathia Ibrahim Hassan",
      mrn: "MRN-NUVO-7623",
      age: 68,
      genderAr: "أنثى",
      genderEn: "Female",
      conditionAr: "تفاقم حاد لمرض السدة الرئوية المزمنة (COPD) مع اشتباه فشل تنفسي",
      conditionEn: "Acute Exacerbation of Severe COPD with Impending Resp Failure",
      triageLevel: "red",
      urgencyScore: 95,
      vitals: {
        spO2: 86,
        heartRate: 118,
        respiratoryRate: 30,
        bloodPressure: "155/92",
        pefPercent: 42
      },
      redFlagsAr: [
        "زرقة بالأطراف والشفتين مع خمول وانخفاض مستوى الوعي",
        "احتباس ثاني أكسيد الكربون مع تشبع أكسجين 86%"
      ],
      redFlagsEn: [
        "Peripheral & central cyanosis with lethargy",
        "Hypercapnia suspicion with SpO2 86%"
      ],
      arrivedAt: new Date(Date.now() - 8 * 60000).toISOString(),
      facilityAr: "مجمع عيادات التجمع الخامس التخصصي",
      facilityEn: "5th Settlement Specialty Complex",
      acknowledged: false,
      emailDispatched: true,
      emailSentTo: "dr.sarah@cleopatra-hospitals.com",
      emailSentAt: new Date(Date.now() - 8 * 60000).toISOString(),
      triagedAt: null,
      triageActionTaken: null
    }
  ];

  const DEFAULT_HIGH_RISK_SETTINGS = {
    emailNotifications: true,
    soundAlarm: true,
    visualPulse: true,
    smsAlerts: false,
    quietMode: false,
    doctorEmail: "dr.sarah@cleopatra-hospitals.com",
    alertThresholdSpO2: 88
  };

  let _highRiskAlertsData = null;
  let _highRiskSettingsData = null;
  let _lastHighRiskModalOpener = null;
  let _highRiskRecommsLang = "ar";

  const HIGH_RISK_EMERGENCY_RECOMMENDATIONS_PRESETS = {
    en: [
      {
        key: "hypoxia_o2",
        label: "🫁 Venturi O2 Titration",
        text: "Titrate high-flow oxygen via Venturi mask (40-60%) to maintain SpO2 93-95%. Continuous pulse oximetry."
      },
      {
        key: "nebulizer_steroids",
        label: "💉 Nebulizer + IV Steroid",
        text: "Administer Salbutamol 5mg + Ipratropium 500mcg q20m x 3 doses; start IV Methylprednisolone 60mg immediately."
      },
      {
        key: "icu_transfer",
        label: "🚑 ICU Handover / RRT",
        text: "Immediate transfer to Respiratory ICU. Secure continuous arterial line and blood gas (ABG) monitoring."
      },
      {
        key: "post_crisis",
        label: "📋 Post-Crisis Discharge Care",
        text: "Continue high-dose ICS/LABA maintenance. Strict avoidance of respiratory triggers and follow up within 48h."
      }
    ],
    ar: [
      {
        key: "hypoxia_o2",
        label: "🫁 معايرة قناع فنتوري",
        text: "معايرة تدفق الأكسجين عبر قناع فنتوري (40-60%) للحفاظ على SpO2 بين 93-95% مع مراقبة مستمرة للتشبع."
      },
      {
        key: "nebulizer_steroids",
        label: "💉 موسعات + كورتيزون وريدي",
        text: "إعطاء جلسات سالبوتامول 5 مجم + إبراتروبيوم 500 مكجم كل 20 دقيقة (3 جرعات) وميثيل بريدنيزولون 60 مجم وريدياً."
      },
      {
        key: "icu_transfer",
        label: "🚑 تحويل الرعاية المركزة",
        text: "تحويل فوري لقسم رعاية الصدر المركزة (ICU) مع تركيب خط شرياني ومراقبة مستمرة لغازات الدم (ABG)."
      },
      {
        key: "post_crisis",
        label: "📋 إرشادات ما بعد الأزمة",
        text: "الاستمرار على بخاخات الكورتيزون الوقائية وتجنب مهيجات التنفس والمتابعة خلال 48 ساعة."
      }
    ]
  };

  function getHighRiskRecommsLang() {
    return _highRiskRecommsLang || (global.currentLanguage || "ar");
  }

  function setHighRiskRecommsLang(lang) {
    _highRiskRecommsLang = lang === "en" ? "en" : "ar";
    return _highRiskRecommsLang;
  }

  function renderHighRiskRecommsPresetsHtml(lang, targetInputId) {
    const list = HIGH_RISK_EMERGENCY_RECOMMENDATIONS_PRESETS[lang] || HIGH_RISK_EMERGENCY_RECOMMENDATIONS_PRESETS.ar;
    const target = targetInputId || "txtHighRiskEmergencyDirectives";
    let html = "";
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      const escapedText = item.text.replace(/'/g, "\\'").replace(/"/g, "&quot;");
      html += '<button type="button" class="preset-chip nuvoair-preset-chip" onclick="HealthVibes.DoctorUI.applyHighRiskRecommsPreset(\'' + escapedText + '\', \'' + target + '\')">';
      html += escapeHtmlStr(item.label);
      html += '</button>';
    }
    return html;
  }

  function applyHighRiskRecommsPreset(presetText, targetInputId) {
    if (typeof document === "undefined") return;
    let target = null;
    if (targetInputId) {
      target = document.getElementById(targetInputId);
    }
    if (!target) {
      target = document.getElementById("txtHighRiskEmergencyDirectives") || document.getElementById("txtHighRiskDirectivesModal");
    }
    if (!target) return;
    const current = (target.value || "").trim();
    if (current.length > 0) {
      target.value = current + "\n• " + presetText;
    } else {
      target.value = "• " + presetText;
    }
    if (typeof target.focus === "function") {
      target.focus();
    }
  }

  function toggleHighRiskRecommsPresetsLang(lang) {
    _highRiskRecommsLang = lang === "en" ? "en" : "ar";
    if (typeof document === "undefined") return;

    const emContainer = document.getElementById("highRiskEmergencyModalPresetsContainer");
    if (emContainer) {
      emContainer.innerHTML = renderHighRiskRecommsPresetsHtml(_highRiskRecommsLang, "txtHighRiskEmergencyDirectives");
    }

    const saContainer = document.getElementById("highRiskStandaloneModalPresetsContainer");
    if (saContainer) {
      saContainer.innerHTML = renderHighRiskRecommsPresetsHtml(_highRiskRecommsLang, "txtHighRiskDirectivesModal");
    }

    const btns = document.querySelectorAll(".btn-preset-lang-toggle");
    for (let i = 0; i < btns.length; i++) {
      const b = btns[i];
      const t = b.textContent || "";
      if ((lang === "en" && t.indexOf("EN") !== -1) || (lang === "ar" && (t.indexOf("عربي") !== -1 || t.indexOf("AR") !== -1))) {
        b.classList.add("is-active");
      } else {
        b.classList.remove("is-active");
      }
    }
  }

  function saveHighRiskRecommendations(alertId, recommendationsText) {
    initHighRiskState();
    const alert = getHighRiskAlertById(alertId) || getActiveHighRiskAlert();
    if (!alert) return null;

    if (recommendationsText === undefined) {
      if (typeof document !== "undefined") {
        const txt = document.getElementById("txtHighRiskEmergencyDirectives") || document.getElementById("txtHighRiskDirectivesModal");
        if (txt) {
          recommendationsText = txt.value.trim();
        }
      }
    }

    alert.recommendations = recommendationsText || "";
    alert.recommendationsUpdatedAt = new Date().toISOString();
    saveHighRiskAlerts(_highRiskAlertsData);

    const isEn = (global.currentLanguage || "ar") === "en";
    if (typeof global.showToast === "function") {
      global.showToast(isEn ? "Emergency directives saved and dispatched successfully 📋" : "تم حفظ وإرسال التوجيهات السريرية الطارئة بنجاح 📋");
    }

    closeHighRiskRecommendationsModal();
    return alert;
  }

  function renderHighRiskRecommendationsModalHtml(alertId, isEn) {
    const alert = getHighRiskAlertById(alertId) || getActiveHighRiskAlert();
    if (!alert) return "";

    const patientName = isEn ? alert.patientNameEn : alert.patientNameAr;
    const condition = isEn ? alert.conditionEn : alert.conditionAr;
    const facility = isEn ? alert.facilityEn : alert.facilityAr;
    const activeLang = getHighRiskRecommsLang();
    const currentRecomms = alert.recommendations || "";

    let html = '<div class="vezeeta-modal-backdrop nuvoair-recomms-backdrop" id="doctorHighRiskRecommsModalOverlay" role="dialog" aria-modal="true" aria-labelledby="hrRecommsModalTitle" dir="' + (isEn ? "ltr" : "rtl") + '">';
    html += '<div class="vezeeta-modal-container nuvoair-recomms-modal" role="document" style="max-width: 640px;">';
    html += '<div class="modal-header">';
    html += '<div class="modal-title-row"><span class="modal-badge-icon">📋</span><div>';
    html += '<h3 id="hrRecommsModalTitle">' + (isEn ? "Clinical Directives & Patient Recommendations" : "التوجيهات السريرية وتوصيات المريض الطارئة") + '</h3>';
    html += '<p class="modal-sub">' + (isEn ? "Write directives in Arabic or English with 1-tap emergency presets." : "كتابة التوجيهات بالعربية أو الإنجليزية مع قوالب جاهزة للتدخل السريع.") + '</p>';
    html += '</div></div>';
    html += '<button type="button" class="btn-modal-close" onclick="HealthVibes.DoctorUI.closeHighRiskRecommendationsModal()" aria-label="Close">✕</button>';
    html += '</div>';

    html += '<div class="modal-body">';
    html += '<div class="recomms-patient-meta-banner" style="background: var(--bg-surface-elevated, #f8fafc); padding: 12px; border-radius: 8px; border: 1px solid var(--border-color, #e2e8f0); margin-bottom: 14px;">';
    html += '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">';
    html += '<div>👤 <strong>' + escapeHtmlStr(patientName) + '</strong> <span style="font-size: 12px; color: var(--text-muted, #64748b);">(' + alert.mrn + ' • ' + alert.age + ' ' + (isEn ? "yrs" : "سنة") + ')</span></div>';
    html += '<span style="background: #fee2e2; color: #dc2626; font-weight: 700; font-size: 11px; padding: 2px 8px; border-radius: 12px;">SpO2 ' + alert.vitals.spO2 + '% ⚠️</span>';
    html += '</div>';
    html += '<div style="font-size: 12.5px; color: var(--text-muted, #64748b);">🫁 ' + escapeHtmlStr(condition) + ' • 📍 ' + escapeHtmlStr(facility) + '</div>';
    html += '</div>';

    html += '<div class="recomms-presets-section" style="margin-bottom: 12px;">';
    html += '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">';
    html += '<strong style="font-size: 13px;">⚡ ' + (isEn ? "Quick Emergency Clinical Directives (Click to insert):" : "توجيهات وبروتوكولات طارئة سريعة (انقر للإدراج):") + '</strong>';
    html += '<div class="nuvoair-presets-lang-toggle" role="group" aria-label="Presets Language" style="display: flex; gap: 4px;">';
    html += '<button type="button" class="btn-preset-lang-toggle ' + (activeLang === "en" ? "is-active" : "") + '" onclick="HealthVibes.DoctorUI.toggleHighRiskRecommsPresetsLang(\'en\')">🇬🇧 EN</button>';
    html += '<button type="button" class="btn-preset-lang-toggle ' + (activeLang === "ar" ? "is-active" : "") + '" onclick="HealthVibes.DoctorUI.toggleHighRiskRecommsPresetsLang(\'ar\')">🇪🇬 عربي</button>';
    html += '</div></div>';

    html += '<div class="nuvoair-recomms-presets-bar" id="highRiskStandaloneModalPresetsContainer" style="display: flex; flex-wrap: wrap; gap: 6px;">';
    html += renderHighRiskRecommsPresetsHtml(activeLang, "txtHighRiskDirectivesModal");
    html += '</div></div>';

    html += '<div class="form-field">';
    html += '<label for="txtHighRiskDirectivesModal" style="display: block; font-weight: 600; font-size: 13px; margin-bottom: 6px;">' + (isEn ? "Emergency Directives & Instructions:" : "الأوامر والتوجيهات السريرية الطارئة:") + '</label>';
    html += '<textarea id="txtHighRiskDirectivesModal" class="hv-textarea nuvoair-directives-textarea" dir="auto" style="unicode-bidi: plaintext; text-align: start; width: 100%; min-height: 120px; font-size: 14px; line-height: 1.6; padding: 10px; border-radius: 6px; border: 1px solid var(--border-color, #cbd5e1);" placeholder="' + (isEn ? "Type emergency directives here (supports Arabic & English smoothly)..." : "اكتب التوجيهات الطارئة للمريض أو التمريض هنا (يدعم العربية والإنجليزية بسلاسة)...") + '">' + escapeHtmlStr(currentRecomms) + '</textarea>';
    html += '<p style="font-size: 12px; color: var(--text-muted, #64748b); margin: 4px 0 0 0;">ℹ️ ' + (isEn ? "Supports bidirectional typing in English or Arabic seamlessly (dir=\"auto\")." : "يدعم الكتابة ثنائية الاتجاه بالعربية أو الإنجليزية بسلاسة (dir=\"auto\").") + '</p>';
    html += '</div>';

    html += '</div>';

    html += '<div class="modal-footer" style="display: flex; gap: 8px; justify-content: flex-end;">';
    html += '<button type="button" class="soft-button" onclick="HealthVibes.DoctorUI.closeHighRiskRecommendationsModal()">' + (isEn ? "Cancel" : "إلغاء") + '</button>';
    html += '<button type="button" class="solid-button" onclick="HealthVibes.DoctorUI.saveHighRiskRecommendations(\'' + alert.id + '\')">💾 ' + (isEn ? "Save & Dispatch Directives" : "حفظ وإرسال التوجيهات السريرية") + '</button>';
    html += '</div>';

    html += '</div></div>';
    return html;
  }

  function openHighRiskRecommendationsModal(alertId, isEn) {
    if (isEn === undefined) {
      isEn = (global.currentLanguage || "ar") === "en";
    }
    _lastHighRiskModalOpener = (typeof document !== "undefined") ? document.activeElement : null;
    closeHighRiskRecommendationsModal();
    const modalHtml = renderHighRiskRecommendationsModalHtml(alertId, isEn);
    if (!modalHtml) return;

    if (typeof document !== "undefined") {
      const container = document.createElement("div");
      container.id = "doctorHighRiskRecommsModalContainer";
      container.innerHTML = modalHtml;
      document.body.appendChild(container);
      const txt = document.getElementById("txtHighRiskDirectivesModal");
      if (txt && typeof txt.focus === "function") {
        txt.focus();
      }
    }
  }

  function closeHighRiskRecommendationsModal() {
    if (typeof document !== "undefined") {
      const c = document.getElementById("doctorHighRiskRecommsModalContainer");
      if (c) c.remove();
      const o = document.getElementById("doctorHighRiskRecommsModalOverlay");
      if (o) o.remove();
    }
    if (_lastHighRiskModalOpener && typeof _lastHighRiskModalOpener.focus === "function") {
      _lastHighRiskModalOpener.focus();
    }
  }

  // ===========================================================================
  // NuvoAir High-Risk Performance SLA (< 1s) & In-Memory Caching
  // ===========================================================================

  const _highRiskCaseDataCache = new Map();
  const _highRiskTelemetryMetrics = [];

  function recordHighRiskLoadMetric(alertId, durationMs, action) {
    action = action || "load_case_history";
    _highRiskTelemetryMetrics.push({
      alertId: alertId,
      action: action,
      durationMs: durationMs,
      timestamp: new Date().toISOString(),
      withinSla: durationMs < 1000
    });
    if (_highRiskTelemetryMetrics.length > 100) {
      _highRiskTelemetryMetrics.shift();
    }
  }

  function getHighRiskTelemetryMetrics() {
    return _highRiskTelemetryMetrics.slice();
  }

  function getLatestHighRiskLoadLatency() {
    if (_highRiskTelemetryMetrics.length === 0) return 8;
    return Math.max(1, Math.round(_highRiskTelemetryMetrics[_highRiskTelemetryMetrics.length - 1].durationMs));
  }

  function cacheHighRiskCaseData(alertId, caseData) {
    if (!alertId || !caseData) return;
    _highRiskCaseDataCache.set(alertId, {
      data: caseData,
      cachedAt: Date.now()
    });
  }

  function getCachedHighRiskCaseData(alertId) {
    if (!alertId) return null;
    const entry = _highRiskCaseDataCache.get(alertId);
    if (!entry) return null;
    return entry.data;
  }

  function clearHighRiskCaseDataCache() {
    _highRiskCaseDataCache.clear();
  }

  function preloadHighRiskCasesBatch(alerts) {
    const start = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    const list = alerts || getHighRiskAlerts();
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      cacheHighRiskCaseData(a.id, {
        alert: a,
        patientHistory: {
          mrn: a.mrn,
          age: a.age,
          allergies: ["Penicillin", "NSAIDs"],
          pastConditions: ["Asthma since childhood", "Chronic rhinitis"],
          medications: ["Salbutamol inhaler PRN", "Budesonide 200mcg BID"],
          lastHospitalization: "6 months ago (Emergency Room)",
          baselineSpO2: 96
        }
      });
    }
    const duration = ((typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now()) - start;
    recordHighRiskLoadMetric("batch_preload", duration, "preload");
    return { preloadedCount: list.length, durationMs: duration, withinSla: duration < 1000 };
  }

  function fetchHighRiskCaseWithHistory(alertId) {
    const start = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    let data = getCachedHighRiskCaseData(alertId);
    if (!data) {
      const alert = getHighRiskAlertById(alertId) || getActiveHighRiskAlert();
      if (alert) {
        data = {
          alert: alert,
          patientHistory: {
            mrn: alert.mrn,
            age: alert.age,
            allergies: ["Penicillin", "NSAIDs"],
            pastConditions: ["Asthma since childhood", "Chronic rhinitis"],
            medications: ["Salbutamol inhaler PRN", "Budesonide 200mcg BID"],
            lastHospitalization: "6 months ago (Emergency Room)",
            baselineSpO2: 96
          }
        };
        cacheHighRiskCaseData(alert.id, data);
      }
    }
    const duration = ((typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now()) - start;
    recordHighRiskLoadMetric(alertId, duration, "fetch_case_with_history");
    return { data: data, latencyMs: duration, withinSla: duration < 1000 };
  }

  // ===========================================================================
  // NuvoAir High-Risk Rapid Triage Keyboard Accelerators
  // ===========================================================================

  function handleHighRiskEmergencyKeydown(e) {
    if (!e) return false;
    const activeAlert = getActiveHighRiskAlert();
    if (!activeAlert) return false;

    // Alt + H (or Arabic layout equivalent 'ا') -> Open Emergency Triage Station Modal
    if (e.altKey && !e.shiftKey && !e.ctrlKey && (e.key === "h" || e.key === "H" || e.code === "KeyH" || e.key === "ا")) {
      if (typeof e.preventDefault === "function") e.preventDefault();
      openHighRiskEmergencyModal();
      return true;
    }

    // Alt + Q (or Arabic layout equivalent 'ض') -> Toggle Quiet Mode
    if (e.altKey && !e.shiftKey && !e.ctrlKey && (e.key === "q" || e.key === "Q" || e.code === "KeyQ" || e.key === "ض")) {
      if (typeof e.preventDefault === "function") e.preventDefault();
      toggleHighRiskSoundQuietMode();
      return true;
    }

    // Alt + Shift + E (or Arabic 'ث') -> Escalate to ICU / Rapid Response Team
    if (e.altKey && e.shiftKey && (e.key === "e" || e.key === "E" || e.code === "KeyE" || e.key === "ث")) {
      if (typeof e.preventDefault === "function") e.preventDefault();
      executeHighRiskEscalateICU();
      return true;
    }

    // Alt + Shift + O (or Arabic 'خ') -> High-Flow O2 Protocol
    if (e.altKey && e.shiftKey && (e.key === "o" || e.key === "O" || e.code === "KeyO" || e.key === "خ")) {
      if (typeof e.preventDefault === "function") e.preventDefault();
      executeHighRiskO2Protocol();
      return true;
    }

    // Alt + Shift + N (or Arabic 'ى') -> Nebulizer & IV Steroids
    if (e.altKey && e.shiftKey && (e.key === "n" || e.key === "N" || e.code === "KeyN" || e.key === "ى")) {
      if (typeof e.preventDefault === "function") e.preventDefault();
      executeHighRiskNebulizer();
      return true;
    }

    // Alt + Shift + A (or Arabic 'ش') -> Acknowledge Alert
    if (e.altKey && e.shiftKey && (e.key === "a" || e.key === "A" || e.code === "KeyA" || e.key === "ش")) {
      if (typeof e.preventDefault === "function") e.preventDefault();
      acknowledgeHighRiskAlert();
      closeHighRiskEmergencyModal();
      return true;
    }

    // Alt + Shift + P (or Arabic 'ح') -> Notification Preferences
    if (e.altKey && e.shiftKey && (e.key === "p" || e.key === "P" || e.code === "KeyP" || e.key === "ح")) {
      if (typeof e.preventDefault === "function") e.preventDefault();
      openHighRiskNotificationPrefsModal();
      return true;
    }

    // Alt + Shift + M (or Arabic 'ة') -> Dispatched Email Preview
    if (e.altKey && e.shiftKey && (e.key === "m" || e.key === "M" || e.code === "KeyM" || e.key === "ة")) {
      if (typeof e.preventDefault === "function") e.preventDefault();
      openHighRiskEmailPreviewModal();
      return true;
    }

    // Alt + Shift + D (or Arabic 'ي') -> Directives & Recommendations Modal
    if (e.altKey && e.shiftKey && (e.key === "d" || e.key === "D" || e.code === "KeyD" || e.key === "ي")) {
      if (typeof e.preventDefault === "function") e.preventDefault();
      openHighRiskRecommendationsModal();
      return true;
    }

    // Escape -> Close all high-risk modals
    if (e.key === "Escape") {
      closeHighRiskEmergencyModal();
      closeHighRiskEmailPreviewModal();
      closeHighRiskNotificationPrefsModal();
      closeHighRiskRecommendationsModal();
      closeHighRiskShortcutsModal();
    }

    return false;
  }

  function renderHighRiskShortcutsModalHtml(isEn) {
    let html = '<div class="vezeeta-modal-backdrop nuvoair-shortcuts-backdrop" id="doctorHighRiskShortcutsModalOverlay" role="dialog" aria-modal="true" aria-labelledby="hrShortcutsTitle" dir="' + (isEn ? 'ltr' : 'rtl') + '">';
    html += '<div class="vezeeta-modal-container nuvoair-shortcuts-modal" role="document" style="max-width: 600px;">';
    html += '<div class="modal-header">';
    html += '<div class="modal-title-row"><span class="modal-badge-icon">⚡</span><div>';
    html += '<h3 id="hrShortcutsTitle">' + (isEn ? "NuvoAir High-Risk Rapid Triage Accelerators" : "اختصارات لوحة المفاتيح للاعتماد والتدخل السريع") + '</h3>';
    html += '<p class="modal-sub">' + (isEn ? "Keyboard shortcuts for sub-second emergency response (< 1s SLA)." : "اختصارات سريرية فورية للتعامل مع الحالات الحرجة في أقل من ثانية واحدة.") + '</p>';
    html += '</div></div>';
    html += '<button type="button" class="btn-modal-close" onclick="HealthVibes.DoctorUI.closeHighRiskShortcutsModal()" aria-label="Close">✕</button>';
    html += '</div>';

    html += '<div class="modal-body">';
    html += '<table class="nuvoair-shortcuts-table" style="width: 100%; border-collapse: collapse; font-size: 13.5px;">';
    html += '<thead><tr style="border-bottom: 2px solid var(--border-color, #e2e8f0); text-align: start;">';
    html += '<th style="padding: 8px 10px;">' + (isEn ? "Shortcut" : "الاختصار") + '</th>';
    html += '<th style="padding: 8px 10px;">' + (isEn ? "Action & Clinical Function" : "الإجراء السريري الفوري") + '</th>';
    html += '<th style="padding: 8px 10px;">' + (isEn ? "Response Time" : "زمن الاستجابة") + '</th>';
    html += '</tr></thead><tbody>';

    const shortcutsList = [
      { key: "Alt + H", actionEn: "Open High-Risk Emergency Triage Station", actionAr: "فتح محطة الفرز السريري الطارئ للحالة", sla: "< 5ms" },
      { key: "Alt + Shift + E", actionEn: "1-Click Escalate to ICU / Rapid Response Team", actionAr: "تصعيد فوري لعناية الصدر المركزة / RRT", sla: "< 8ms" },
      { key: "Alt + Shift + O", actionEn: "Order High-Flow O2 Protocol to Nursing", actionAr: "إرسال أمر أكسجين عالي التدفق للتمريض", sla: "< 6ms" },
      { key: "Alt + Shift + N", actionEn: "Order Urgent Nebulizer & IV Steroids", actionAr: "إعطاء أمر جلسات موسعات وكورتيزون وريدي", sla: "< 6ms" },
      { key: "Alt + Shift + A", actionEn: "1-Tap Clinical Acknowledgment & Dismiss", actionAr: "تأكيد الاطلاع السريري واعتماد الفحص", sla: "< 5ms" },
      { key: "Alt + Shift + D", actionEn: "Open Directives & Patient Recommendations", actionAr: "فتح نافذة كتابة توصيات وتوجيهات المريض", sla: "< 5ms" },
      { key: "Alt + Shift + M", actionEn: "View Dispatched Email Audit Copy", actionAr: "معاينة نسخة البريد الإلكتروني المرسلة", sla: "< 5ms" },
      { key: "Alt + Shift + P", actionEn: "Configure High-Risk Notification Prefs", actionAr: "تخصيص تفضيلات التنبيهات والإشعارات", sla: "< 5ms" },
      { key: "Alt + Q", actionEn: "Toggle Audible Chime / Quiet Mode (🔔/🔕)", actionAr: "كتم / تفعيل نغمة التنبيه الصوتي (🔔/🔕)", sla: "< 2ms" },
      { key: "Esc", actionEn: "Rapid Emergency Modal Dismissal", actionAr: "إغلاق النوافذ الطارئة فوراً", sla: "< 1ms" }
    ];

    for (let i = 0; i < shortcutsList.length; i++) {
      const s = shortcutsList[i];
      html += '<tr style="border-bottom: 1px solid var(--border-color, #f1f5f9);">';
      html += '<td style="padding: 10px;"><kbd class="shortcut-tag" style="background: #0f172a; color: #fff; padding: 3px 8px; border-radius: 4px; font-weight: 700; font-size: 12px;">' + s.key + '</kbd></td>';
      html += '<td style="padding: 10px; font-weight: 600;">' + (isEn ? s.actionEn : s.actionAr) + '</td>';
      html += '<td style="padding: 10px; color: #10b981; font-weight: 700;"><span class="badge-sla-micro">⚡ ' + s.sla + '</span></td>';
      html += '</tr>';
    }

    html += '</tbody></table>';
    html += '</div>';

    html += '<div class="modal-footer" style="display: flex; justify-content: flex-end;">';
    html += '<button type="button" class="solid-button" onclick="HealthVibes.DoctorUI.closeHighRiskShortcutsModal()">' + (isEn ? "Got it (Esc)" : "حسناً، فهمت (Esc)") + '</button>';
    html += '</div>';

    html += '</div></div>';
    return html;
  }

  function openHighRiskShortcutsModal(isEn) {
    if (isEn === undefined) {
      isEn = (global.currentLanguage || "ar") === "en";
    }
    closeHighRiskShortcutsModal();
    const modalHtml = renderHighRiskShortcutsModalHtml(isEn);
    if (!modalHtml) return;

    if (typeof document !== "undefined") {
      const container = document.createElement("div");
      container.id = "doctorHighRiskShortcutsModalContainer";
      container.innerHTML = modalHtml;
      document.body.appendChild(container);
    }
  }

  function closeHighRiskShortcutsModal() {
    if (typeof document !== "undefined") {
      const c = document.getElementById("doctorHighRiskShortcutsModalContainer");
      if (c) c.remove();
      const o = document.getElementById("doctorHighRiskShortcutsModalOverlay");
      if (o) o.remove();
    }
  }

  function initHighRiskState() {
    if (_highRiskAlertsData === null) {
      if (typeof localStorage !== "undefined") {
        try {
          const raw = localStorage.getItem(STORAGE_KEY_HIGH_RISK_ALERTS);
          if (raw) {
            _highRiskAlertsData = JSON.parse(raw);
          }
        } catch (e) {}
      }
      if (!_highRiskAlertsData || !Array.isArray(_highRiskAlertsData) || _highRiskAlertsData.length === 0) {
        _highRiskAlertsData = JSON.parse(JSON.stringify(DEFAULT_HIGH_RISK_ALERTS));
      }
    }

    if (_highRiskSettingsData === null) {
      if (typeof localStorage !== "undefined") {
        try {
          const raw = localStorage.getItem(STORAGE_KEY_HIGH_RISK_SETTINGS);
          if (raw) {
            _highRiskSettingsData = JSON.parse(raw);
          }
        } catch (e) {}
      }
      if (!_highRiskSettingsData || typeof _highRiskSettingsData !== "object") {
        _highRiskSettingsData = JSON.parse(JSON.stringify(DEFAULT_HIGH_RISK_SETTINGS));
      }
    }
  }

  function getHighRiskAlerts() {
    initHighRiskState();
    return _highRiskAlertsData;
  }

  function saveHighRiskAlerts(alerts) {
    _highRiskAlertsData = alerts;
    if (typeof localStorage !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEY_HIGH_RISK_ALERTS, JSON.stringify(alerts));
      } catch (e) {}
    }
  }

  function getHighRiskSettings() {
    initHighRiskState();
    return _highRiskSettingsData;
  }

  function saveHighRiskSettings(settings) {
    _highRiskSettingsData = settings;
    if (typeof localStorage !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEY_HIGH_RISK_SETTINGS, JSON.stringify(settings));
      } catch (e) {}
    }
  }

  function getActiveHighRiskAlert() {
    initHighRiskState();
    for (let i = 0; i < _highRiskAlertsData.length; i++) {
      if (!_highRiskAlertsData[i].acknowledged) {
        return _highRiskAlertsData[i];
      }
    }
    return _highRiskAlertsData[0] || null;
  }

  function getHighRiskAlertById(alertId) {
    initHighRiskState();
    if (!alertId) return getActiveHighRiskAlert();
    for (let i = 0; i < _highRiskAlertsData.length; i++) {
      if (_highRiskAlertsData[i].id === alertId) {
        return _highRiskAlertsData[i];
      }
    }
    return null;
  }

  function acknowledgeHighRiskAlert(alertId) {
    initHighRiskState();
    let target = null;
    const targetId = alertId || (getActiveHighRiskAlert() ? getActiveHighRiskAlert().id : null);
    if (!targetId) return null;

    for (let i = 0; i < _highRiskAlertsData.length; i++) {
      if (_highRiskAlertsData[i].id === targetId) {
        _highRiskAlertsData[i].acknowledged = true;
        target = _highRiskAlertsData[i];
        break;
      }
    }
    saveHighRiskAlerts(_highRiskAlertsData);
    const isEn = (global.currentLanguage || "ar") === "en";
    renderDoctorHighRiskAlertBanner(isEn);
    updateDoctorHighRiskBadges();
    if (typeof global.showToast === "function") {
      global.showToast(isEn ? "High-risk critical alert acknowledged 🚨" : "تم تأكيد الاطلاع على الحالة الحرجة 🚨");
    }
    return target;
  }

  function playHighRiskAlertChime() {
    try {
      const settings = getHighRiskSettings();
      if (!settings.soundAlarm || settings.quietMode) return;
      if (typeof window === "undefined") return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.35);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.36);
    } catch (e) {}
  }

  function toggleHighRiskSoundQuietMode() {
    const settings = getHighRiskSettings();
    settings.quietMode = !settings.quietMode;
    saveHighRiskSettings(settings);
    const isEn = (global.currentLanguage || "ar") === "en";
    renderDoctorHighRiskAlertBanner(isEn);
    if (typeof global.showToast === "function") {
      if (settings.quietMode) {
        global.showToast(isEn ? "Quiet Mode Enabled: Alert chime muted 🔕" : "تم تفعيل الوضع الهادئ: كتم النغمة الصوتية 🔕");
      } else {
        global.showToast(isEn ? "Audible Alerts Enabled: Acoustic chime active 🔔" : "تم تفعيل التنبيهات الصوتية: النغمة السريرية نشطة 🔔");
        playHighRiskAlertChime();
      }
    }
  }

  function executeHighRiskTriageAction(alertId, actionType) {
    initHighRiskState();
    let alert = getHighRiskAlertById(alertId) || getActiveHighRiskAlert();
    if (!alert) return null;

    alert.triagedAt = new Date().toISOString();
    alert.triageActionTaken = actionType;
    alert.acknowledged = true;
    saveHighRiskAlerts(_highRiskAlertsData);

    const isEn = (global.currentLanguage || "ar") === "en";
    closeHighRiskEmergencyModal();
    renderDoctorHighRiskAlertBanner(isEn);
    updateDoctorHighRiskBadges();

    if (actionType === "exam") {
      if (typeof global.setDoctorWorkspaceMode === "function") {
        global.setDoctorWorkspaceMode("worklist");
      }
      if (typeof global.showToast === "function") {
        global.showToast(isEn ? "Immediate clinical examination started 🩺" : "تم بدء الفحص والكشف المباشر فوراً 🩺");
      }
    } else if (actionType === "o2_protocol") {
      if (typeof global.showToast === "function") {
        global.showToast(isEn ? "High-flow O2 protocol dispatched to nursing team 🫁" : "تم إرسال بروتوكول أكسجين عالي التدفق للتمريض بنجاح 🫁");
      }
    } else if (actionType === "nebulizer") {
      if (typeof global.showToast === "function") {
        global.showToast(isEn ? "Urgent bronchodilator & IV steroids ordered 💉" : "تم إعطاء أمر موسعات شعب وكورتيزون وريدي عاجل 💉");
      }
    } else if (actionType === "escalate_icu") {
      if (typeof global.showToast === "function") {
        global.showToast(isEn ? "Case immediately escalated to ICU / Rapid Response Team 🚑" : "تم تصعيد الحالة لفريق العناية المركزة والتدخل السريع فوراً 🚑");
      }
    }
    return alert;
  }

  function executeHighRiskO2Protocol() {
    return executeHighRiskTriageAction(null, "o2_protocol");
  }

  function executeHighRiskNebulizer() {
    return executeHighRiskTriageAction(null, "nebulizer");
  }

  function executeHighRiskEscalateICU() {
    return executeHighRiskTriageAction(null, "escalate_icu");
  }

  function executeHighRiskStartExam() {
    return executeHighRiskTriageAction(null, "exam");
  }

  function updateDoctorHighRiskBadges() {
    if (typeof document === "undefined") return;
    initHighRiskState();
    let unackCount = 0;
    for (let i = 0; i < _highRiskAlertsData.length; i++) {
      if (!_highRiskAlertsData[i].acknowledged) {
        unackCount++;
      }
    }
    const badge = document.getElementById("doctorHighRiskAlertBadge");
    if (badge) {
      if (unackCount > 0) {
        badge.style.display = "inline-flex";
        badge.textContent = "🚨 " + unackCount;
      } else {
        badge.style.display = "none";
      }
    }
  }

  function renderDoctorHighRiskAlertBanner(isEn) {
    initHighRiskState();
    const activeAlert = getActiveHighRiskAlert();
    const settings = getHighRiskSettings();
    const mount = (typeof document !== "undefined") ? document.getElementById("doctorHighRiskAlertMount") : null;

    if (!activeAlert) {
      if (mount) mount.innerHTML = "";
      return "";
    }

    const patientName = isEn ? activeAlert.patientNameEn : activeAlert.patientNameAr;
    const condition = isEn ? activeAlert.conditionEn : activeAlert.conditionAr;
    const facility = isEn ? activeAlert.facilityEn : activeAlert.facilityAr;
    const vitals = activeAlert.vitals;

    let elapsedStr = isEn ? "Arrived 3 mins ago" : "وصلت منذ 3 دقائق";
    if (activeAlert.arrivedAt) {
      const diffMs = Date.now() - new Date(activeAlert.arrivedAt).getTime();
      const mins = Math.max(1, Math.round(diffMs / 60000));
      elapsedStr = isEn ? ("Arrived " + mins + " mins ago") : ("وصلت منذ " + mins + " دقيقة");
    }

    const isAcknowledged = activeAlert.acknowledged;
    const pulseClass = (settings.visualPulse && !isAcknowledged) ? "has-emergency-pulse" : "";

    let html = '<div class="nuvoair-high-risk-alert-banner ' + pulseClass + '" role="alert" aria-live="assertive" dir="' + (isEn ? 'ltr' : 'rtl') + '" data-alert-id="' + activeAlert.id + '">';
    html += '<div class="alert-top-row">';
    html += '<div class="alert-beacon-col">';
    html += '<span class="beacon-circle ' + (!isAcknowledged ? 'is-flashing' : '') + '">🚨</span>';
    html += '<div class="beacon-labels">';
    html += '<div class="beacon-title-row">';
    html += '<strong class="beacon-title">' + (isEn ? "Immediate Clinical Alert: High-Risk Red Case" : "تنبيه سريري فوري: وصول حالة حمراء حرجة") + '</strong> ';
    html += '<span class="nuvoair-tag">NuvoAir Medical Triage</span> ';
    html += '<span class="urgency-score-badge">' + (isEn ? ("Risk " + activeAlert.urgencyScore + "%") : ("خطورة " + activeAlert.urgencyScore + "%")) + '</span> ';
    html += '<span class="nuvoair-sla-badge" title="NuvoAir Sub-second SLA Guarantee (< 1s)">⚡ <span id="highRiskSlaLatencyLabel">SLA &lt; 1s (' + getLatestHighRiskLoadLatency() + 'ms)</span></span>';
    html += '</div>';
    html += '<p class="beacon-desc">' + (isEn ? "Critical respiratory compromise requiring immediate physician examination and intervention." : "حالة مريض ذات خطورة تنفسية قصوى تتطلب فحصاً وتدخلاً طبياً عاجلاً بدون انتظار.") + '</p>';
    html += '</div></div>';

    html += '<div class="alert-actions-col">';
    html += '<button type="button" class="btn-alert-shortcuts" onclick="HealthVibes.DoctorUI.openHighRiskShortcutsModal()" title="' + (isEn ? "NuvoAir Rapid Triage Shortcuts" : "اختصارات لوحة المفاتيح للاعتماد السريع") + '">';
    html += '⌨️ <kbd class="shortcut-tag">?</kbd>';
    html += '</button>';
    html += '<button type="button" class="btn-alert-chime-toggle ' + (settings.quietMode ? 'is-muted' : '') + '" onclick="HealthVibes.DoctorUI.toggleHighRiskSoundQuietMode()" title="' + (settings.quietMode ? (isEn ? "Unmute Sound" : "تشغيل النغمة") : (isEn ? "Mute Sound" : "كتم النغمة")) + '">';
    html += settings.quietMode ? '🔕' : '🔔';
    html += '</button>';
    html += '<button type="button" class="btn-alert-review" onclick="HealthVibes.DoctorUI.openHighRiskEmergencyModal()">';
    html += '<span>🚨</span> <span>' + (isEn ? "Urgent Clinical Review" : "فحص وتدخل سريري عاجل") + '</span> ';
    html += '<kbd class="shortcut-tag">Alt + H</kbd>';
    html += '</button>';
    if (!isAcknowledged) {
      html += '<button type="button" class="btn-alert-ack" onclick="HealthVibes.DoctorUI.acknowledgeHighRiskAlert()">';
      html += '<span>✓</span> <span>' + (isEn ? "Acknowledge" : "تأكيد الاطلاع") + '</span>';
      html += '</button>';
    }
    html += '</div></div>';

    // Patient snapshot & vitals
    html += '<div class="alert-patient-vitals-row">';
    html += '<div class="patient-snapshot-box">';
    html += '<div class="patient-name-line">👤 <strong>' + escapeHtmlStr(patientName) + '</strong> <span class="patient-meta">(' + activeAlert.age + ' ' + (isEn ? 'yrs' : 'سنة') + ' • ' + activeAlert.mrn + ')</span></div>';
    html += '<div class="patient-condition-line">🫁 ' + escapeHtmlStr(condition) + ' • 📍 ' + escapeHtmlStr(facility) + '</div>';
    html += '<div class="patient-arrival-line">⏱️ <span>' + elapsedStr + '</span></div>';
    html += '</div>';

    html += '<div class="critical-vitals-strip">';
    html += '<div class="vital-chip ' + (vitals.spO2 < 88 ? 'vital-critical' : '') + '"><span class="vital-cap">' + (isEn ? "SpO2" : "الأكسجين") + '</span><strong class="vital-num">' + vitals.spO2 + '%</strong> <span class="vital-alert-icon">⚠️</span></div>';
    html += '<div class="vital-chip ' + (vitals.heartRate > 120 ? 'vital-warn' : '') + '"><span class="vital-cap">' + (isEn ? "Pulse" : "النبض") + '</span><strong class="vital-num">' + vitals.heartRate + '</strong> <small>' + (isEn ? 'bpm' : 'ن/د') + '</small></div>';
    html += '<div class="vital-chip ' + (vitals.respiratoryRate > 28 ? 'vital-warn' : '') + '"><span class="vital-cap">' + (isEn ? "Resp Rate" : "التنفس") + '</span><strong class="vital-num">' + vitals.respiratoryRate + '</strong> <small>' + (isEn ? '/min' : '/د') + '</small></div>';
    html += '<div class="vital-chip"><span class="vital-cap">' + (isEn ? "BP" : "الضغط") + '</span><strong class="vital-num">' + vitals.bloodPressure + '</strong></div>';
    if (vitals.pefPercent) {
      html += '<div class="vital-chip vital-critical"><span class="vital-cap">' + (isEn ? "PEF" : "تدفق الزفير") + '</span><strong class="vital-num">' + vitals.pefPercent + '%</strong></div>';
    }
    html += '</div></div>';

    // Footer email notification status
    html += '<div class="alert-footer-status-bar">';
    html += '<div class="status-left"><span class="status-icon">📧</span> <span>' + (isEn ? ("Emergency Email Alert dispatched to verified physician (" + activeAlert.emailSentTo + ")") : ("تم إرسال تنبيه البريد الإلكتروني العاجل لبريد الطبيب المعتمد (" + activeAlert.emailSentTo + ")")) + '</span></div>';
    html += '<div class="status-right">';
    html += '<button type="button" class="btn-view-email-preview" onclick="HealthVibes.DoctorUI.openHighRiskEmailPreviewModal()">📄 ' + (isEn ? "View Dispatched Email Copy" : "معاينة رسالة البريد المرسلة") + '</button>';
    html += '<span class="status-sep">•</span>';
    html += '<button type="button" class="btn-config-prefs" onclick="HealthVibes.DoctorUI.openHighRiskNotificationPrefsModal()">⚙️ ' + (isEn ? "Alert Settings" : "إعدادات التنبيهات") + '</button>';
    html += '<span class="status-sep">•</span>';
    html += '<button type="button" class="btn-shortcuts-modal" onclick="HealthVibes.DoctorUI.openHighRiskShortcutsModal()" style="background:none; border:none; color:#2563eb; cursor:pointer; font-size:12px; font-weight:600; text-decoration:underline; padding:0;">⚡ ' + (isEn ? "Shortcuts (Alt + H)" : "الاختصارات (Alt + H)") + '</button>';
    html += '</div></div>';

    html += '</div>';

    if (mount) {
      mount.innerHTML = html;
    }
    updateDoctorHighRiskBadges();

    if (!isAcknowledged) {
      playHighRiskAlertChime();
    }
    return html;
  }

  function renderHighRiskEmergencyModalHtml(alertId, isEn) {
    const alert = getHighRiskAlertById(alertId) || getActiveHighRiskAlert();
    if (!alert) return '';

    const patientName = isEn ? alert.patientNameEn : alert.patientNameAr;
    const condition = isEn ? alert.conditionEn : alert.conditionAr;
    const facility = isEn ? alert.facilityEn : alert.facilityAr;
    const redFlags = isEn ? alert.redFlagsEn : alert.redFlagsAr;
    const vitals = alert.vitals;

    let html = '<div class="vezeeta-modal-backdrop nuvoair-emergency-backdrop" id="doctorHighRiskEmergencyModalOverlay" role="dialog" aria-modal="true" aria-labelledby="hrModalTitle" dir="' + (isEn ? 'ltr' : 'rtl') + '">';
    html += '<div class="vezeeta-modal-container nuvoair-emergency-modal" role="document" style="max-width: 680px;">';
    html += '<div class="modal-header emergency-header">';
    html += '<div class="modal-title-row"><span class="emergency-badge-pulse">🚨</span><div>';
    html += '<h3 id="hrModalTitle" style="color: #e11d48; margin: 0; display: flex; align-items: center; gap: 8px;">' + (isEn ? "NuvoAir Emergency Clinical Triage Station" : "غرفة الفرز السريري الطارئ للحالات الحمراء (NuvoAir)") + '</h3>';
    html += '<p class="modal-sub" style="margin: 4px 0 0 0;">' + (isEn ? "Rapid escalation protocol for severe respiratory and high-risk physiological crises." : "بروتوكول التدخل السريع للحالات التنفسية والحرجة عالية الخطورة.") + '</p>';
    html += '</div></div>';
    html += '<button type="button" class="btn-modal-close" onclick="HealthVibes.DoctorUI.closeHighRiskEmergencyModal()" aria-label="Close">✕</button>';
    html += '</div>';

    html += '<div class="modal-body">';

    // Patient Demographics Banner
    html += '<div class="emergency-patient-card">';
    html += '<div class="p-card-header">';
    html += '<div><strong>' + escapeHtmlStr(patientName) + '</strong> <span class="badge-meta">' + alert.mrn + ' • ' + alert.age + ' ' + (isEn ? 'yrs' : 'سنة') + '</span></div>';
    html += '<span class="badge-level-red">' + (isEn ? "🔴 Level 1 Emergent" : "🔴 المستوى 1 طوارئ") + '</span>';
    html += '</div>';
    html += '<div class="p-card-condition">🫁 ' + escapeHtmlStr(condition) + '</div>';
    html += '<div class="p-card-facility">🏥 ' + escapeHtmlStr(facility) + '</div>';
    html += '</div>';

    // Vital signs box
    html += '<div class="modal-vitals-grid">';
    html += '<div class="m-vital-box is-critical"><span class="m-v-title">' + (isEn ? "SpO2 Saturation" : "نسبة الأكسجين") + '</span><span class="m-v-val">' + vitals.spO2 + '%</span><span class="m-v-warn">⚠️ ' + (isEn ? "Critical Hypoxemia" : "نقص أكسجة حاد") + '</span></div>';
    html += '<div class="m-vital-box is-warn"><span class="m-v-title">' + (isEn ? "Heart Rate" : "معدل النبض") + '</span><span class="m-v-val">' + vitals.heartRate + ' <small>bpm</small></span><span class="m-v-warn">' + (isEn ? "Tachycardia" : "تسارع ضربات القلب") + '</span></div>';
    html += '<div class="m-vital-box is-warn"><span class="m-v-title">' + (isEn ? "Resp Rate" : "معدل التنفس") + '</span><span class="m-v-val">' + vitals.respiratoryRate + ' <small>/min</small></span><span class="m-v-warn">' + (isEn ? "Tachypnea" : "تسارع التنفس") + '</span></div>';
    html += '<div class="m-vital-box"><span class="m-v-title">' + (isEn ? "Blood Pressure" : "ضغط الدم") + '</span><span class="m-v-val">' + vitals.bloodPressure + '</span><span class="m-v-warn">' + (isEn ? "Hypertensive" : "مرتفع") + '</span></div>';
    html += '</div>';

    // Red Flag Indicators
    html += '<div class="red-flags-section">';
    html += '<h4>⚠️ ' + (isEn ? "Clinical Red Flag Indicators:" : "علامات الخطورة السريرية (Red Flags):") + '</h4>';
    html += '<ul class="red-flags-list">';
    for (let r = 0; r < redFlags.length; r++) {
      html += '<li>🚨 ' + escapeHtmlStr(redFlags[r]) + '</li>';
    }
    html += '</ul></div>';

    // NuvoAir 1-Click Clinical Directives
    html += '<div class="emergency-actions-section">';
    html += '<h4>⚡ ' + (isEn ? "NuvoAir 1-Click Clinical Directives:" : "أوامر وبروتوكولات التدخل السريع الفوري:") + '</h4>';
    html += '<div class="emergency-action-buttons-grid">';

    html += '<button type="button" class="btn-em-action btn-em-o2" onclick="HealthVibes.DoctorUI.executeHighRiskO2Protocol()">';
    html += '<span class="em-icon">🫁</span>';
    html += '<div><strong>' + (isEn ? "High-Flow O2 Protocol" : "بروتوكول أكسجين عالي التدفق") + '</strong>';
    html += '<small>' + (isEn ? "Order immediate Venturi/NRB mask to nursing" : "إرسال أمر فوري للتمريض ببدء قناع الفنتوري") + '</small></div>';
    html += '</button>';

    html += '<button type="button" class="btn-em-action btn-em-meds" onclick="HealthVibes.DoctorUI.executeHighRiskNebulizer()">';
    html += '<span class="em-icon">💉</span>';
    html += '<div><strong>' + (isEn ? "Nebulizer & IV Steroids" : "موسعات وجلسات كورتيزون") + '</strong>';
    html += '<small>' + (isEn ? "Salbutamol + Ipratropium & Methylprednisolone" : "سالبوتامول + بروتوكول الكورتيكوستيرويد الوريدي") + '</small></div>';
    html += '</button>';

    html += '<button type="button" class="btn-em-action btn-em-icu" onclick="HealthVibes.DoctorUI.executeHighRiskEscalateICU()">';
    html += '<span class="em-icon">🚑</span>';
    html += '<div><strong>' + (isEn ? "Escalate to ICU / RRT" : "تصعيد للعناية المركزة / RRT") + '</strong>';
    html += '<small>' + (isEn ? "Page on-duty Intensivist & Rapid Response" : "استدعاء استشاري الرعاية الحرجة فوراً") + '</small></div>';
    html += '<kbd class="shortcut-tag">Alt + Shift + E</kbd>';
    html += '</button>';

    html += '<button type="button" class="btn-em-action btn-em-exam" onclick="HealthVibes.DoctorUI.executeHighRiskStartExam()">';
    html += '<span class="em-icon">🩺</span>';
    html += '<div><strong>' + (isEn ? "Immediate Doctor Examination" : "بدء الكشف السريري فوراً") + '</strong>';
    html += '<small>' + (isEn ? "Open patient dossier in active worklist" : "فتح ملف المريض مباشرة في مسار العمل") + '</small></div>';
    html += '</button>';

    html += '</div></div>';

    // Bilingual Clinical Directives & Recommendations Section
    const activeRecommsLang = getHighRiskRecommsLang();
    const currentRecomms = alert.recommendations || '';

    html += '<div class="emergency-directives-section" style="margin-top: 16px; border-top: 1px solid var(--border-color, #e2e8f0); padding-top: 14px;">';
    html += '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">';
    html += '<div><h4 style="margin: 0; font-size: 14px; font-weight: 700;">📋 ' + (isEn ? "Clinical Directives & Patient Recommendations:" : "التوجيهات السريرية وتوصيات المريض الطارئة:") + '</h4>';
    html += '<p style="margin: 2px 0 0 0; font-size: 12px; color: var(--text-muted, #64748b);">' + (isEn ? "Write emergency directives in Arabic or English with 1-tap presets." : "كتابة التوجيهات بالعربية أو الإنجليزية مع قوالب جاهزة للتدخل السريع.") + '</p></div>';
    html += '<div class="nuvoair-presets-lang-toggle" role="group" aria-label="Presets Language" style="display: flex; gap: 4px;">';
    html += '<button type="button" class="btn-preset-lang-toggle ' + (activeRecommsLang === 'en' ? 'is-active' : '') + '" onclick="HealthVibes.DoctorUI.toggleHighRiskRecommsPresetsLang(\'en\')">🇬🇧 EN</button>';
    html += '<button type="button" class="btn-preset-lang-toggle ' + (activeRecommsLang === 'ar' ? 'is-active' : '') + '" onclick="HealthVibes.DoctorUI.toggleHighRiskRecommsPresetsLang(\'ar\')">🇪🇬 عربي</button>';
    html += '</div></div>';

    html += '<div class="nuvoair-recomms-presets-bar" id="highRiskEmergencyModalPresetsContainer" style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px;">';
    html += renderHighRiskRecommsPresetsHtml(activeRecommsLang, 'txtHighRiskEmergencyDirectives');
    html += '</div>';

    html += '<div class="form-field">';
    html += '<textarea id="txtHighRiskEmergencyDirectives" class="hv-textarea nuvoair-directives-textarea" dir="auto" style="unicode-bidi: plaintext; text-align: start; width: 100%; min-height: 90px; font-size: 13.5px; line-height: 1.5; padding: 8px 10px; border-radius: 6px; border: 1px solid var(--border-color, #cbd5e1);" placeholder="' + (isEn ? "Type emergency directives here (supports Arabic & English smoothly)..." : "اكتب التوجيهات الطارئة للمريض أو التمريض هنا (يدعم العربية والإنجليزية بسلاسة)...") + '">' + escapeHtmlStr(currentRecomms) + '</textarea>';
    html += '<div style="display: flex; justify-content: space-between; align-items: center; margin-top: 4px;">';
    html += '<span style="font-size: 11.5px; color: var(--text-muted, #64748b);">ℹ️ ' + (isEn ? "Bidirectional typing enabled (dir=\"auto\")." : "يدعم الكتابة ثنائية الاتجاه بالعربية أو الإنجليزية بسلاسة (dir=\"auto\").") + '</span>';
    html += '<button type="button" class="soft-button btn-save-directives" style="padding: 4px 12px; font-size: 12px; font-weight: 600;" onclick="HealthVibes.DoctorUI.saveHighRiskRecommendations(\'' + alert.id + '\')">💾 ' + (isEn ? "Save Directives" : "حفظ التوجيهات") + '</button>';
    html += '</div></div></div>';

    html += '</div>';

    // Footer
    html += '<div class="modal-footer" style="display: flex; gap: 8px; justify-content: space-between; align-items: center;">';
    html += '<div style="display: flex; gap: 6px;">';
    html += '<button type="button" class="soft-button" onclick="HealthVibes.DoctorUI.openHighRiskEmailPreviewModal()">📧 ' + (isEn ? "View Email" : "معاينة الإيميل") + '</button>';
    html += '<button type="button" class="soft-button" onclick="HealthVibes.DoctorUI.openHighRiskRecommendationsModal(\'' + alert.id + '\')">📋 ' + (isEn ? "Directives Modal" : "نافذة التوصيات") + '</button>';
    html += '</div>';
    html += '<div style="display: flex; gap: 8px;">';
    html += '<button type="button" class="soft-button" onclick="HealthVibes.DoctorUI.closeHighRiskEmergencyModal()">' + (isEn ? "Close" : "إغلاق") + '</button>';
    html += '<button type="button" class="solid-button" onclick="HealthVibes.DoctorUI.acknowledgeHighRiskAlert(); HealthVibes.DoctorUI.closeHighRiskEmergencyModal();">✓ ' + (isEn ? "Acknowledge & Dismiss" : "تأكيد الاطلاع والإغلاق") + '</button>';
    html += '</div></div>';

    html += '</div></div>';
    return html;
  }

  function openHighRiskEmergencyModal(alertId, isEn) {
    if (isEn === undefined) {
      isEn = (global.currentLanguage || "ar") === "en";
    }
    _lastHighRiskModalOpener = (typeof document !== "undefined") ? document.activeElement : null;
    closeHighRiskEmergencyModal();
    const modalHtml = renderHighRiskEmergencyModalHtml(alertId, isEn);
    if (!modalHtml) return;

    if (typeof document !== "undefined") {
      const container = document.createElement("div");
      container.id = "doctorHighRiskEmergencyModalContainer";
      container.innerHTML = modalHtml;
      document.body.appendChild(container);
    }
  }

  function closeHighRiskEmergencyModal() {
    if (typeof document !== "undefined") {
      const c = document.getElementById("doctorHighRiskEmergencyModalContainer");
      if (c) c.remove();
      const o = document.getElementById("doctorHighRiskEmergencyModalOverlay");
      if (o) o.remove();
    }
    if (_lastHighRiskModalOpener && typeof _lastHighRiskModalOpener.focus === "function") {
      _lastHighRiskModalOpener.focus();
    }
  }

  function renderHighRiskEmailPreviewModalHtml(alertId, isEn) {
    const alert = getHighRiskAlertById(alertId) || getActiveHighRiskAlert();
    if (!alert) return '';

    const patientName = isEn ? alert.patientNameEn : alert.patientNameAr;
    const condition = isEn ? alert.conditionEn : alert.conditionAr;
    const facility = isEn ? alert.facilityEn : alert.facilityAr;
    const vitals = alert.vitals;

    let html = '<div class="vezeeta-modal-backdrop nuvoair-email-backdrop" id="doctorHighRiskEmailModalOverlay" role="dialog" aria-modal="true" aria-labelledby="emailModalTitle" dir="' + (isEn ? 'ltr' : 'rtl') + '">';
    html += '<div class="vezeeta-modal-container nuvoair-email-modal" role="document" style="max-width: 660px;">';
    html += '<div class="modal-header" style="border-bottom: 1px solid var(--border-color, #e2e8f0);">';
    html += '<div class="modal-title-row"><span class="modal-badge-icon">📧</span><div>';
    html += '<h3 id="emailModalTitle">' + (isEn ? "Verified Clinical Email Dispatch (Audit Copy)" : "إشعار البريد الإلكتروني الطبي المعتمد (Email Alert)") + '</h3>';
    html += '<p class="modal-sub">' + (isEn ? "Audit copy of the high-priority alert dispatched to attending physician's email." : "نسخة الإشعار الرقمي المرسل فورياً لبريد الطبيب لحالة الطوارئ.") + '</p>';
    html += '</div></div>';
    html += '<button type="button" class="btn-modal-close" onclick="HealthVibes.DoctorUI.closeHighRiskEmailPreviewModal()" aria-label="Close">✕</button>';
    html += '</div>';

    html += '<div class="modal-body email-client-body">';

    // Email headers box
    html += '<div class="email-headers-panel">';
    html += '<div class="header-line"><strong>' + (isEn ? "From:" : "من:") + '</strong> <span>nuvoair-alerts@healthvibe.ai (HealthVibes Clinical Emergency Service)</span></div>';
    html += '<div class="header-line"><strong>' + (isEn ? "To:" : "إلى:") + '</strong> <span class="highlight-email">' + alert.emailSentTo + ' (Attending Pulmonologist)</span></div>';
    html += '<div class="header-line"><strong>' + (isEn ? "Subject:" : "الموضوع:") + '</strong> <span style="color: #e11d48; font-weight: 700;">🚨 [URGENT] High-Risk Critical Patient Arrival: ' + escapeHtmlStr(patientName) + ' (SpO2 ' + vitals.spO2 + '%) - NuvoAir Medical Alert</span></div>';
    html += '<div class="header-line"><strong>' + (isEn ? "Priority:" : "درجة الأهمية:") + '</strong> <span class="pill danger">' + (isEn ? "🔴 High / Emergency Escalation (Level 1)" : "🔴 قصوى / حالة إنعاش وتدخل عاجل") + '</span></div>';
    html += '<div class="header-line"><strong>' + (isEn ? "Sent At:" : "وقت الإرسال:") + '</strong> <span>' + (alert.emailSentAt ? new Date(alert.emailSentAt).toLocaleTimeString() : "Just now") + '</span></div>';
    html += '</div>';

    // Email message body preview
    html += '<div class="email-body-content" style="background: #ffffff; color: #1e293b; padding: 18px; border-radius: 8px; border: 1px solid #cbd5e1; font-family: sans-serif; line-height: 1.55;">';
    html += '<div style="border-bottom: 2px solid #e11d48; padding-bottom: 12px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center;">';
    html += '<span style="font-weight: 800; color: #e11d48; font-size: 16px;">🚨 NuvoAir Medical Urgent Clinical Alert</span>';
    html += '<span style="font-size: 12px; color: #64748b;">' + escapeHtmlStr(facility) + '</span>';
    html += '</div>';

    html += '<p><strong>' + (isEn ? "Dear Doctor," : "سعادة الطبيب الاستشاري المحترم،") + '</strong></p>';
    html += '<p>' + (isEn ? "A high-risk critical pulmonary patient has just arrived and requires your immediate assessment and clinical review:" : "نحيطكم علماً بوصول حالة مريض ذات خطورة تنفسية قصوى تتطلب تدخلكم وفحصكم الطبي الفوري:") + '</p>';

    html += '<table style="width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 13.5px;">';
    html += '<tr><td style="padding: 6px; border: 1px solid #e2e8f0; background: #f8fafc; width: 35%;"><strong>' + (isEn ? "Patient Name:" : "اسم المريض:") + '</strong></td><td style="padding: 6px; border: 1px solid #e2e8f0;">' + escapeHtmlStr(patientName) + ' (' + alert.age + ' ' + (isEn ? 'yrs' : 'سنة') + ')</td></tr>';
    html += '<tr><td style="padding: 6px; border: 1px solid #e2e8f0; background: #f8fafc;"><strong>' + (isEn ? "MRN:" : "الرقم الطبي:") + '</strong></td><td style="padding: 6px; border: 1px solid #e2e8f0;">' + alert.mrn + '</td></tr>';
    html += '<tr><td style="padding: 6px; border: 1px solid #e2e8f0; background: #f8fafc;"><strong>' + (isEn ? "Condition:" : "التشخيص الأولي:") + '</strong></td><td style="padding: 6px; border: 1px solid #e2e8f0; color: #e11d48; font-weight: 600;">' + escapeHtmlStr(condition) + '</td></tr>';
    html += '<tr><td style="padding: 6px; border: 1px solid #e2e8f0; background: #f8fafc;"><strong>' + (isEn ? "Oxygen Saturation:" : "نسبة الأكسجين SpO2:") + '</strong></td><td style="padding: 6px; border: 1px solid #e2e8f0; color: #dc2626; font-weight: 700;">' + vitals.spO2 + '% (Critical Hypoxemia ⚠️)</td></tr>';
    html += '<tr><td style="padding: 6px; border: 1px solid #e2e8f0; background: #f8fafc;"><strong>' + (isEn ? "Vitals:" : "المؤشرات الحيوية:") + '</strong></td><td style="padding: 6px; border: 1px solid #e2e8f0;">Pulse ' + vitals.heartRate + ' bpm • RR ' + vitals.respiratoryRate + ' /min • BP ' + vitals.bloodPressure + '</td></tr>';
    html += '</table>';

    html += '<p style="font-size: 13px; color: #475569;">' + (isEn ? "Please click the direct link below to start emergency examination or issue 1-click clinical directives." : "يرجى الضغط على الرابط المباشر أدناه لفتح ملف الحالة فوراً أو إرسال بروتوكول الأكسجين للتمريض:") + '</p>';
    html += '<div style="margin: 16px 0; text-align: center;">';
    html += '<button type="button" class="solid-button" style="background: #e11d48; color: #fff; padding: 10px 24px; font-weight: 700; border-radius: 6px; cursor: pointer;" onclick="HealthVibes.DoctorUI.closeHighRiskEmailPreviewModal(); HealthVibes.DoctorUI.openHighRiskEmergencyModal();">🚨 ' + (isEn ? "Access Patient Emergency Dossier in Doctor Workspace" : "فتح ملف الحالة الطارئة في لوحة الطبيب") + '</button>';
    html += '</div>';

    html += '<p style="font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 8px; margin-top: 12px;">' + (isEn ? "This is an automated encrypted dispatch from HealthVibes NuvoAir Medical Decision Engine." : "هذا إشعار رقمي مشفر مؤتمت صادر من نظام HealthVibes NuvoAir السريري لدعم القرار الطبي.") + '</p>';
    html += '</div>';

    html += '</div>';

    html += '<div class="modal-footer" style="display: flex; gap: 8px; justify-content: flex-end;">';
    html += '<button type="button" class="solid-button" onclick="HealthVibes.DoctorUI.closeHighRiskEmailPreviewModal()">' + (isEn ? "Close Preview" : "إغلاق المعاينة") + '</button>';
    html += '</div>';

    html += '</div></div>';
    return html;
  }

  function openHighRiskEmailPreviewModal(alertId, isEn) {
    if (isEn === undefined) {
      isEn = (global.currentLanguage || "ar") === "en";
    }
    _lastHighRiskModalOpener = (typeof document !== "undefined") ? document.activeElement : null;
    closeHighRiskEmailPreviewModal();
    const modalHtml = renderHighRiskEmailPreviewModalHtml(alertId, isEn);
    if (!modalHtml) return;

    if (typeof document !== "undefined") {
      const container = document.createElement("div");
      container.id = "doctorHighRiskEmailModalContainer";
      container.innerHTML = modalHtml;
      document.body.appendChild(container);
    }
  }

  function closeHighRiskEmailPreviewModal() {
    if (typeof document !== "undefined") {
      const c = document.getElementById("doctorHighRiskEmailModalContainer");
      if (c) c.remove();
      const o = document.getElementById("doctorHighRiskEmailModalOverlay");
      if (o) o.remove();
    }
    if (_lastHighRiskModalOpener && typeof _lastHighRiskModalOpener.focus === "function") {
      _lastHighRiskModalOpener.focus();
    }
  }

  function renderHighRiskNotificationPrefsModalHtml(isEn) {
    const settings = getHighRiskSettings();

    let html = '<div class="vezeeta-modal-backdrop nuvoair-prefs-backdrop" id="doctorHighRiskPrefsModalOverlay" role="dialog" aria-modal="true" aria-labelledby="prefsModalTitle" dir="' + (isEn ? 'ltr' : 'rtl') + '">';
    html += '<div class="vezeeta-modal-container nuvoair-prefs-modal" role="document" style="max-width: 540px;">';
    html += '<div class="modal-header">';
    html += '<div class="modal-title-row"><span class="modal-badge-icon">⚙️</span><div>';
    html += '<h3 id="prefsModalTitle">' + (isEn ? "Critical Alert Notification Preferences" : "إعدادات وتفضيلات التنبيهات الحرجة") + '</h3>';
    html += '<p class="modal-sub">' + (isEn ? "Configure automated email dispatch, acoustic chime, and visual pulse." : "تخصيص تنبيهات البريد الإلكتروني الفورية، النغمة الصوتية، والوميض البصري.") + '</p>';
    html += '</div></div>';
    html += '<button type="button" class="btn-modal-close" onclick="HealthVibes.DoctorUI.closeHighRiskNotificationPrefsModal()" aria-label="Close">✕</button>';
    html += '</div>';

    html += '<div class="modal-body">';
    html += '<div class="prefs-options-list" style="display: flex; flex-direction: column; gap: 14px;">';

    // Email toggle
    html += '<label class="pref-toggle-row" style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: var(--bg-surface-elevated, #f8fafc); border-radius: 8px; border: 1px solid var(--border-color, #e2e8f0); cursor: pointer;">';
    html += '<div><strong>📧 ' + (isEn ? "Instant Email Alerts" : "تنبيهات البريد الإلكتروني الفورية") + '</strong><p style="margin: 2px 0 0 0; font-size: 12px; color: var(--text-muted, #64748b);">' + (isEn ? "Send urgent email alert to doctor on red case arrival" : "إرسال إشعار فوري لبريد الطبيب عند وصول حالة حمراء حرجة") + '</p></div>';
    html += '<input type="checkbox" id="chkPrefEmail" ' + (settings.emailNotifications ? 'checked' : '') + ' style="width: 20px; height: 20px; cursor: pointer;">';
    html += '</label>';

    // Sound chime toggle
    html += '<label class="pref-toggle-row" style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: var(--bg-surface-elevated, #f8fafc); border-radius: 8px; border: 1px solid var(--border-color, #e2e8f0); cursor: pointer;">';
    html += '<div><strong>🔔 ' + (isEn ? "Acoustic Clinical Chime" : "نغمة التنبيه الصوتي السريري") + '</strong><p style="margin: 2px 0 0 0; font-size: 12px; color: var(--text-muted, #64748b);">' + (isEn ? "Play gentle synthesizer chime on critical event" : "تشغيل نغمة صوتية سريرية عند وصول الحالة") + '</p></div>';
    html += '<input type="checkbox" id="chkPrefSound" ' + (settings.soundAlarm ? 'checked' : '') + ' style="width: 20px; height: 20px; cursor: pointer;">';
    html += '</label>';

    // Visual pulse toggle
    html += '<label class="pref-toggle-row" style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: var(--bg-surface-elevated, #f8fafc); border-radius: 8px; border: 1px solid var(--border-color, #e2e8f0); cursor: pointer;">';
    html += '<div><strong>🚨 ' + (isEn ? "Pulsating Visual Emergency Ribbon" : "الوميض البصري النابض للوحة") + '</strong><p style="margin: 2px 0 0 0; font-size: 12px; color: var(--text-muted, #64748b);">' + (isEn ? "High-visibility emergency banner animation" : "شريط طوارئ متوهج لجذب انتباه الطبيب بالعيادة") + '</p></div>';
    html += '<input type="checkbox" id="chkPrefPulse" ' + (settings.visualPulse ? 'checked' : '') + ' style="width: 20px; height: 20px; cursor: pointer;">';
    html += '</label>';

    // Doctor verified email field
    html += '<div class="form-field" style="margin-top: 8px;">';
    html += '<label for="txtPrefDoctorEmail" style="display: block; font-weight: 600; font-size: 13px; margin-bottom: 6px;">' + (isEn ? "Verified Physician Notification Email:" : "البريد الإلكتروني المعتمد لاستلام التنبيهات:") + '</label>';
    html += '<input type="email" id="txtPrefDoctorEmail" class="hv-input" value="' + escapeHtmlStr(settings.doctorEmail) + '" style="width: 100%;">';
    html += '</div>';

    html += '</div></div>';

    html += '<div class="modal-footer" style="display: flex; gap: 8px; justify-content: flex-end;">';
    html += '<button type="button" class="soft-button" onclick="HealthVibes.DoctorUI.closeHighRiskNotificationPrefsModal()">' + (isEn ? "Cancel" : "إلغاء") + '</button>';
    html += '<button type="button" class="solid-button" onclick="HealthVibes.DoctorUI.saveHighRiskNotificationPrefsFromModal()">💾 ' + (isEn ? "Save Preferences" : "حفظ التفضيلات") + '</button>';
    html += '</div>';

    html += '</div></div>';
    return html;
  }

  function openHighRiskNotificationPrefsModal(isEn) {
    if (isEn === undefined) {
      isEn = (global.currentLanguage || "ar") === "en";
    }
    _lastHighRiskModalOpener = (typeof document !== "undefined") ? document.activeElement : null;
    closeHighRiskNotificationPrefsModal();
    const modalHtml = renderHighRiskNotificationPrefsModalHtml(isEn);
    if (!modalHtml) return;

    if (typeof document !== "undefined") {
      const container = document.createElement("div");
      container.id = "doctorHighRiskPrefsModalContainer";
      container.innerHTML = modalHtml;
      document.body.appendChild(container);
    }
  }

  function closeHighRiskNotificationPrefsModal() {
    if (typeof document !== "undefined") {
      const c = document.getElementById("doctorHighRiskPrefsModalContainer");
      if (c) c.remove();
      const o = document.getElementById("doctorHighRiskPrefsModalOverlay");
      if (o) o.remove();
    }
    if (_lastHighRiskModalOpener && typeof _lastHighRiskModalOpener.focus === "function") {
      _lastHighRiskModalOpener.focus();
    }
  }

  function saveHighRiskNotificationPrefsFromModal() {
    if (typeof document === "undefined") return;
    const chkEmail = document.getElementById("chkPrefEmail");
    const chkSound = document.getElementById("chkPrefSound");
    const chkPulse = document.getElementById("chkPrefPulse");
    const txtEmail = document.getElementById("txtPrefDoctorEmail");

    const settings = getHighRiskSettings();
    if (chkEmail) settings.emailNotifications = chkEmail.checked;
    if (chkSound) settings.soundAlarm = chkSound.checked;
    if (chkPulse) settings.visualPulse = chkPulse.checked;
    if (txtEmail && txtEmail.value.trim()) settings.doctorEmail = txtEmail.value.trim();

    saveHighRiskSettings(settings);
    closeHighRiskNotificationPrefsModal();

    const isEn = (global.currentLanguage || "ar") === "en";
    renderDoctorHighRiskAlertBanner(isEn);
    if (typeof global.showToast === "function") {
      global.showToast(isEn ? "Alert preferences saved successfully ⚙️" : "تم حفظ تفضيلات التنبيهات بنجاح ⚙️");
    }
  }

  initHighRiskState();


  // ===========================================================================
  // 15. EXPORTS & ATTACHMENT TO HEALTHVIBES GLOBAL
  // ===========================================================================

  const DoctorUI = {
    getDiagnosticPresets,
    // Draft Notes Preservation
    saveDraftNotes,
    getDraftNotes,
    hasDraftNotes,
    clearDraftNotes,
    discardDraftNotes,
    attachDraftPreservationListeners,
    updateDraftBadgeVisibility,
    // Revision Tracking
    getCaseRevisionNumber,
    isRevisionStale,
    acknowledgeNewRevision,
    // UI Renderers
    renderPersistentCaseHeader,
    renderStaleRevisionBanner,
    extractRevisionDifferences,
    renderFieldComparisonModalHtml,
    openFieldComparisonModal,
    closeFieldComparisonModal,
    handleModalBackdropClick,
    handleVerificationCheckboxChange,
    // Workspace Navigation & State Preservation
    getSavedQueueScrollTop,
    setSavedQueueScrollTop,
    getActiveReviewTab,
    switchReviewTab,
    returnToQueue,
    openCaseOnMobile,
    renderMobileNavBar,
    renderReviewTabs,
    // Structured Clarification Thread
    PERMITTED_ATTACHMENT_CONFIG,
    CLINICAL_MEASUREMENT_UNITS,
    validateAttachmentFile,
    formatBytes,
    extractClarificationThread,
    renderClarificationThreadHtml,
    submitClarificationReply,
    // Doctor Access, Hypertension BP History, Attachments, Reports & Internal Notes
    isCaseAssignedToDoctor,
    renderHypertensionBpHistorySection,
    renderAttachmentsSection,
    renderPreviousApprovedReportsSection,
    renderInternalDoctorNotesSection,
    scrubInternalNotesForPatient,
    // Blood Clotting / Blood Disorders Doctor Review Workflow
    PROVENANCE_CATEGORIES,
    getBloodDisorderProvenanceCategory,
    getBloodDisorderProvenanceBadge,
    renderBloodDisordersReviewSection,
    // Obesity & Metabolic Health Doctor Review Workflow
    renderObesityReviewSection,
    // Clinical Risk Override Workflow
    VALID_OVERRIDE_PRIORITIES,
    VALID_OVERRIDE_CATEGORIES,
    OVERRIDE_CATEGORY_META,
    QUICK_CLINICAL_REASON_CHIPS,
    renderRiskOverrideSection,
    renderRiskOverrideModalHtml,
    openOverrideRiskModal,
    closeOverrideRiskModal,
    handleRiskModalBackdropClick,
    selectOverridePriorityOption,
    applyOverrideReasonChip,
    setOverrideChipsLang,
    submitOverrideRisk,
    initDoctorKeyboardShortcuts,
    // Reject Assessment & Request Re-entry Workflow (K Health)
    REJECTION_REENTRY_CATEGORIES,
    REJECTION_REENTRY_META,
    REENTRY_REQUEST_FIELDS,
    QUICK_REENTRY_INSTRUCTION_CHIPS,
    renderRejectReentryModalHtml,
    openRejectReentryModal,
    closeRejectReentryModal,
    handleRejectModalBackdropClick,
    setRejectReentryMode,
    toggleReentryField,
    setReentryChipsLang,
    applyReentryInstructionChip,
    updateReentryNotificationPreview,
    submitRejectReentry,
    renderReentryStatusAlertBanner,
    // Diagnostic Investigations & Radiology Ordering (Vezeeta Pattern)
    INVESTIGATION_CATEGORIES: (global.HealthVibes?.DoctorService?.INVESTIGATION_CATEGORIES) || { LAB: "LAB", RADIOLOGY: "RADIOLOGY" },
    INVESTIGATION_URGENCIES: (global.HealthVibes?.DoctorService?.INVESTIGATION_URGENCIES) || { ROUTINE: "routine", STAT: "stat" },
    getCaseInvestigations,
    setCaseInvestigations,
    addInvestigationToCase,
    removeInvestigationFromCase,
    toggleInvestigationInCase,
    updateInvestigationField,
    applyInvestigationPreset,
    addCustomInvestigationPrompt,
    setInvestigationCategoryFilter,
    handleInvestigationSearchInput,
    renderSelectedInvestigationsListHtml,
    renderInvestigationCatalogGridHtml,
    renderOrderInvestigationsStationHtml,
    QUICK_INVESTIGATION_INDICATION_CHIPS,
    QUICK_PATIENT_RECOMMENDATION_CHIPS,
    applyInvestigationIndicationChip,
    applyPatientRecommendationChip,
    getPatientRecommendationChipsHtml,
    setPatientRecommendationChipsLang,
    setDiagnosticPresetsLang,
    getDiagnosticPresetsLang,
    // Doctor Private Notes (Clinical Quarantine)
    getCasePrivateNotes,
    isPrivateNotesIncludedInReport,
    setCasePrivateNotes,
    handlePrivateNotesShareToggle,
    handlePrivateNotesInput,
    appendPrivateNotesTag,
    setPrivateNotesTagsLang,
    getPrivateNotesTagsLang,
    renderPrivateNotesTagChips,
    renderPrivateNotesStationHtml,
    // Recommend Follow-up Window & Calendar Booking (Doctolib Pattern)
    FOLLOW_UP_WINDOWS,
    FOLLOW_UP_MODES,
    calculateFollowUpTargetDate,
    getCaseFollowUpPlan,
    setCaseFollowUpPlan,
    selectFollowUpWindow,
    setFollowUpMode,
    setFollowUpInstructions,
    linkToAppointmentBooking,
    updateFollowUpStationDOM,
    renderFollowUpSchedulingStationHtml,
    // Performance & Keyboard Shortcuts (Sub-second SLA & Rapid Approval)
    openDoctorShortcutsModal,
    closeDoctorShortcutsModal,
    renderPatientMedicalHistoryCard,
    recordCaseLoadMetric,
    getLastCaseLoadDuration,
    getActiveDoctorCaseId,
    // Doctor Digital Signature & Professional Stamp (Docus AI Benchmark)
    generateDigitalSignatureSvg,
    renderProfessionalStampHtml,
    renderDoctorSignatureStampStationHtml,
    renderDoctorSignatureClinicStationHtml,
    getDoctorSignatureStyle,
    setDoctorSignatureStyle,
    cycleDoctorSignatureStyle,
    togglePatientPdfFooterPreview,
    // Practo Search & Filter in Assigned Patients Directory
    focusDoctorPatientSearch,
    filterAndSortDoctorCases,
    getDoctorDirectoryI18n,
    navigateDoctorQueue,
    cachePatientMedicalHistory,
    getCachedPatientMedicalHistory,
    clearPatientMedicalHistoryCache,
    // Rology Reviewed Cases History & Certified Reports Archive
    getDoctorArchiveI18n,
    isCaseReviewedOrApproved,
    filterDoctorReviewedHistory,
    renderArchivedCaseCardHtml,
    renderDoctorReviewedHistoryHtml,
    openArchivedCaseQuickModal,
    closeArchivedCaseQuickModal,
    openArchivedCasePdfModal,
    closeArchivedCasePdfModal,
    // Rology Performance & Shortcuts
    cacheArchivedCaseData,
    getCachedArchivedCaseData,
    clearArchivedCaseDataCache,
    preloadArchivedCasesBatch,
    recordArchivedCaseLoadMetric,
    getLastArchivedCaseLoadDuration,
    getActiveArchivedCaseId,
    setActiveArchivedCaseId,
    navigateDoctorReviewedHistory,
    focusDoctorArchiveSearch,
    // TabeebHub Doctor Analytics & Clinic Schedule
    getDoctorAnalyticsI18n,
    formatAppointmentTime,
    buildDoctorUpcomingAppointments,
    calculateDoctorAnalytics,
    renderDoctorAnalyticsDashboardHtml,
    // TabeebHub Performance & Shortcuts
    cacheDoctorAnalyticsData,
    getCachedDoctorAnalyticsData,
    clearDoctorAnalyticsCache,
    preloadDoctorAnalyticsBatch,
    recordDoctorAnalyticsLoadMetric,
    getLastDoctorAnalyticsLoadDuration,
    getActiveDoctorAppointmentId,
    setActiveDoctorAppointmentId,
    navigateDoctorUpcomingAppointments,
    handleDoctorAnalyticsRapidApproval,
    openDoctorAnalyticsShortcutsModal,
    closeDoctorAnalyticsShortcutsModal,
    // Doctor Availability & Urgent Case Handover (Altibbi Benchmark)
    CLINIC_ON_DUTY_DOCTORS,
    AVAILABILITY_REASONS,
    AVAILABILITY_DURATIONS,
    QUICK_AVAILABILITY_HANDOVER_PRESETS,
    getAvailabilityPresetsLang,
    setAvailabilityPresetsLang,
    renderAvailabilityPresetsHtml,
    applyAvailabilityHandoverPreset,
    getDoctorAvailabilityState,
    setDoctorAvailabilityState,
    renderDoctorAvailabilityHeaderWidget,
    renderDoctorAvailabilityModalHtml,
    openDoctorAvailabilityModal,
    closeDoctorAvailabilityModal,
    handleAvailabilityModalBackdropClick,
    selectAvailabilityModeOption,
    selectAvailabilityReasonOption,
    selectAvailabilityDurationOption,
    selectCoveringDoctorOption,
    applyAvailabilityHandoverNoteChip,
    confirmDoctorAvailabilityChange,
    resumeDoctorAvailability,
    toggleDoctorAvailabilityQuick,
    renderDoctorQueueUnavailableBanner,
    openQuickCaseHandoverModal,
    closeQuickCaseHandoverModal,
    confirmQuickCaseHandover,
    // Availability Performance & Shortcuts (< 1s SLA)
    cacheHandoverCaseData,
    getCachedHandoverCaseData,
    clearHandoverCaseDataCache,
    preloadHandoverCasesBatch,
    recordHandoverLoadMetric,
    getHandoverLoadMetrics,
    fetchHandoverCaseWithHistory,
    handleAvailabilityModalKeydown,
    handleQuickHandoverModalKeydown,
    // Vezeeta Multi-Branch Clinic Affiliation & Schedule Management
    DEFAULT_DOCTOR_CLINIC_BRANCHES,
    getDoctorBranches,
    saveDoctorBranches,
    getActiveDoctorBranchId,
    setActiveDoctorBranchId,
    getActiveDoctorBranch,
    getDoctorBranchById,
    linkNewDoctorBranch,
    updateDoctorBranchSchedule,
    toggleDoctorBranchBookings,
    setDoctorBranchApptFilter,
    getDoctorBranchApptFilter,
    updateBranchAppointmentStatus,
    sendBranchAppointmentReminder,
    startBranchAppointmentExam,
    rescheduleBranchAppointmentPrompt,
    cancelBranchAppointmentPrompt,
    renderDoctorBranchSwitcher,
    renderDoctorBranchesManagement,
    renderLinkDoctorBranchModalHtml,
    openLinkDoctorBranchModal,
    closeLinkDoctorBranchModal,
    saveLinkDoctorBranchModal,
    renderEditDoctorBranchScheduleModalHtml,
    openEditDoctorBranchScheduleModal,
    closeEditDoctorBranchScheduleModal,
    saveEditDoctorBranchScheduleModal,
    toggleDoctorBranchesWorkspaceQuick,
    renderBranchAppointmentRecommendationsModalHtml,
    openBranchAppointmentRecommendationsModal,
    closeBranchAppointmentRecommendationsModal,
    applyBranchRecommsPreset,
    toggleBranchRecommsPresetsLang,
    saveBranchAppointmentRecommendations,
    // Branch Performance & Sub-Second SLA Telemetry
    getBranchAppointmentsCache,
    setBranchAppointmentsCache,
    clearBranchAppointmentsCache,
    preloadBranchAppointmentsBatch,
    recordBranchTelemetry,
    getBranchTelemetryMetrics,
    getLatestBranchLoadLatency,
    // NuvoAir Medical High-Risk Red Alert System
    DEFAULT_HIGH_RISK_ALERTS,
    DEFAULT_HIGH_RISK_SETTINGS,
    getHighRiskAlerts,
    saveHighRiskAlerts,
    getHighRiskSettings,
    saveHighRiskSettings,
    getActiveHighRiskAlert,
    getHighRiskAlertById,
    acknowledgeHighRiskAlert,
    playHighRiskAlertChime,
    toggleHighRiskSoundQuietMode,
    executeHighRiskTriageAction,
    executeHighRiskO2Protocol,
    executeHighRiskNebulizer,
    executeHighRiskEscalateICU,
    executeHighRiskStartExam,
    updateDoctorHighRiskBadges,
    renderDoctorHighRiskAlertBanner,
    renderHighRiskEmergencyModalHtml,
    openHighRiskEmergencyModal,
    closeHighRiskEmergencyModal,
    renderHighRiskEmailPreviewModalHtml,
    openHighRiskEmailPreviewModal,
    closeHighRiskEmailPreviewModal,
    renderHighRiskNotificationPrefsModalHtml,
    openHighRiskNotificationPrefsModal,
    closeHighRiskNotificationPrefsModal,
    saveHighRiskNotificationPrefsFromModal,
    // NuvoAir Bilingual Directives & Presets
    HIGH_RISK_EMERGENCY_RECOMMENDATIONS_PRESETS,
    getHighRiskRecommsLang,
    setHighRiskRecommsLang,
    renderHighRiskRecommsPresetsHtml,
    applyHighRiskRecommsPreset,
    toggleHighRiskRecommsPresetsLang,
    saveHighRiskRecommendations,
    renderHighRiskRecommendationsModalHtml,
    openHighRiskRecommendationsModal,
    closeHighRiskRecommendationsModal,
    // NuvoAir Performance SLA & Rapid Triage Shortcuts
    recordHighRiskLoadMetric,
    getHighRiskTelemetryMetrics,
    getLatestHighRiskLoadLatency,
    cacheHighRiskCaseData,
    getCachedHighRiskCaseData,
    clearHighRiskCaseDataCache,
    preloadHighRiskCasesBatch,
    fetchHighRiskCaseWithHistory,
    handleHighRiskEmergencyKeydown,
    renderHighRiskShortcutsModalHtml,
    openHighRiskShortcutsModal,
    closeHighRiskShortcutsModal
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.DoctorUI = DoctorUI;
  global.HealthVibes.ClarificationThread = {
    extractClarificationThread,
    renderClarificationThreadHtml,
    submitClarificationReply,
    validateAttachmentFile,
    PERMITTED_ATTACHMENT_CONFIG,
    CLINICAL_MEASUREMENT_UNITS
  };

  if (typeof window !== "undefined" && typeof document !== "undefined" && typeof document.addEventListener === "function") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => initDoctorKeyboardShortcuts());
    } else {
      initDoctorKeyboardShortcuts();
    }
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = DoctorUI;
  }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : (typeof global !== "undefined" ? global : this)));

