/**
 * Health Vibe AI - Client Case Progress Service
 *
 * Computes authoritative patient-facing case progress projections based on
 * persisted workflow events. Supports offline/Firestore cases and backend API.
 */

(function (global) {
  "use strict";

  const PROGRESS_STATES = Object.freeze({
    UNASSIGNED: 'unassigned',
    AWAITING_REVIEW: 'awaiting_review',
    INFORMATION_REQUESTED: 'information_requested',
    HANDED_OVER: 'handed_over',
    APPROVED: 'approved',
    CLOSED: 'closed',
    ESCALATED: 'escalated'
  });

  const STAGE_IDS = Object.freeze({
    INTAKE: 'intake',
    TRIAGE: 'triage',
    CLINICAL_REVIEW: 'clinical_review',
    CERTIFICATION: 'certification',
    RESOLUTION: 'resolution'
  });

  const STAGE_STATUS = Object.freeze({
    COMPLETED: 'completed',
    CURRENT: 'current',
    UPCOMING: 'upcoming'
  });

  /**
   * Evaluates canonical case progress from a case object and its persisted events.
   * @param {Object} rawCase
   * @param {Object} [options]
   * @returns {Object} Progress model
   */
  function evaluateCaseProgress(rawCase, options = {}) {
    if (!rawCase) return null;
    const c = { ...rawCase };
    const caseId = c.id || c.caseId || 'case_active';

    // 1. Extract Workflow Events
    const workflowEvents = extractWorkflowEvents(c, options);

    // 2. Evaluate State & Escalation Distinction
    const stateEval = evaluateState(c, workflowEvents, options);

    // 3. Resolve Care Team
    const careTeam = resolveCareTeam(c, stateEval);

    // 4. Resolve Patient Next Action
    const nextAction = resolveNextAction(c, stateEval);

    // 5. Compute Stages
    const stages = computeStages(c, stateEval.canonicalState, workflowEvents);

    // 6. Compute Delay Transparency
    const delayNotice = computeDelayNotice(c, stateEval.canonicalState);

    return {
      caseId,
      patientId: c.patientId || c.patientUid || c.userId || null,
      patientName: c.name || c.patientName || null,
      status: c.status || 'submitted',
      canonicalState: stateEval.canonicalState,
      priority: c.priority || 'routine',
      oxygenLevel: c.oxygenLevel || c.o2 || null,
      isCriticalO2: Boolean((c.oxygenLevel || c.o2) && (c.oxygenLevel || c.o2) < 90),
      isInternalEscalation: stateEval.isInternalEscalation,
      isExternalHandover: stateEval.isExternalHandover,
      isConfirmedExternalHandover: stateEval.isConfirmedExternalHandover,
      escalationDetails: stateEval.escalationDetails,
      handoverDetails: stateEval.handoverDetails,
      careTeam,
      nextAction,
      stages,
      completedStagesCount: stages.filter(s => s.status === STAGE_STATUS.COMPLETED).length,
      currentStage: stages.find(s => s.status === STAGE_STATUS.CURRENT) || stages[0],
      delayNotice,
      workflowEvents,
      submittedAt: c.submittedAt || c.createdAt || null,
      updatedAt: c.updatedAt || new Date().toISOString()
    };
  }

  function evaluateState(c, workflowEvents, options) {
    const status = String(c.status || '').toLowerCase();
    const hasDoctor = Boolean(c.assignedDoctorId && String(c.assignedDoctorId).trim());
    const isApproved = Boolean(c.doctorApproved === true || status === 'approved' || status === 'published');
    const isClosed = status === 'closed';
    const isInfoRequested = status === 'more_info_requested' || status === 'information_requested';

    let isInternalEscalation = false;
    let isExternalHandover = false;
    let isConfirmedExternalHandover = false;
    let escalationDetails = null;

    const escalations = options.escalations || c.escalationHistory || [];
    const latestEscalation = escalations.length > 0 ? escalations[escalations.length - 1] : null;

    if (latestEscalation || status === 'escalated') {
      const esc = latestEscalation || {};
      const targetType = esc.targetRecipient?.type || esc.targetType || 'internal';
      const isExternalTarget = ['emergency_services', 'external_hospital', 'ambulance', 'paramedic'].includes(targetType);

      if (isExternalTarget) {
        isExternalHandover = true;
        // NEVER claims emergency services or another clinician received a case without authoritatively recorded acknowledgment!
        isConfirmedExternalHandover = Boolean(
          esc.receivedByRecipient === true ||
          esc.recordedAcknowledgment?.acknowledged === true
        );
      } else {
        isInternalEscalation = true;
      }

      escalationDetails = {
        escalationId: esc.id || esc.escalationId || null,
        severity: (esc.severity || 'HIGH').toUpperCase(),
        reason: esc.reason || c.escalationReason || 'Clinical condition escalated for urgent specialist care.',
        dispatchedAt: esc.dispatchedAt || c.updatedAt || new Date().toISOString(),
        originatingDoctorName: esc.originatingDoctor?.name || c.assignedDoctorName || 'Attending Physician',
        targetRecipient: esc.targetRecipient || { type: isExternalTarget ? 'emergency_services' : 'internal_urgent_pool' },
        receivedByRecipient: isConfirmedExternalHandover,
        recordedAcknowledgment: isConfirmedExternalHandover ? esc.recordedAcknowledgment : null
      };
    }

    let handoverDetails = null;
    const handovers = options.handovers || c.handoverHistory || [];
    const latestHandover = handovers.length > 0 ? handovers[handovers.length - 1] : null;

    if (latestHandover) {
      handoverDetails = {
        handoverId: latestHandover.id || latestHandover.handoverId || null,
        fromDoctorId: latestHandover.fromDoctorId || c.previousDoctorId,
        fromDoctorName: latestHandover.fromDoctorName || 'Previous Physician',
        toDoctorId: latestHandover.toDoctorId || c.assignedDoctorId,
        toDoctorName: latestHandover.toDoctorName || c.assignedDoctorName || 'Receiving Physician',
        targetQueue: latestHandover.targetQueue || null,
        status: latestHandover.status || 'accepted',
        reason: latestHandover.handoverReason || latestHandover.reason || 'Clinical transfer of care',
        requestedAt: latestHandover.requestedAt || null,
        acceptedAt: latestHandover.acceptedAt || null,
        recordedAcknowledgment: latestHandover.recordedAcknowledgment || null
      };
    }

    let canonicalState;
    if (isClosed) {
      canonicalState = PROGRESS_STATES.CLOSED;
    } else if (isApproved) {
      canonicalState = PROGRESS_STATES.APPROVED;
    } else if (isInfoRequested) {
      canonicalState = PROGRESS_STATES.INFORMATION_REQUESTED;
    } else if (isConfirmedExternalHandover || (handoverDetails && handoverDetails.status === 'accepted' && status === 'handed_over')) {
      canonicalState = PROGRESS_STATES.HANDED_OVER;
    } else if (isInternalEscalation) {
      canonicalState = PROGRESS_STATES.AWAITING_REVIEW;
    } else if (hasDoctor && ['assigned', 'under_review', 'pending'].includes(status)) {
      canonicalState = PROGRESS_STATES.AWAITING_REVIEW;
    } else if (!hasDoctor || status === 'unassigned' || status === 'submitted' || status === 'triaged') {
      canonicalState = PROGRESS_STATES.UNASSIGNED;
    } else {
      canonicalState = PROGRESS_STATES.AWAITING_REVIEW;
    }

    return {
      canonicalState,
      isInternalEscalation,
      isExternalHandover,
      isConfirmedExternalHandover,
      escalationDetails,
      handoverDetails
    };
  }

  function resolveCareTeam(c, stateEval) {
    const { isInternalEscalation, isConfirmedExternalHandover, escalationDetails, handoverDetails } = stateEval;

    if (isConfirmedExternalHandover && escalationDetails) {
      const ackBy = escalationDetails.recordedAcknowledgment?.acknowledgedByName || 'Emergency Medical Services';
      return {
        available: true,
        type: 'external_transfer_recipient',
        titleAr: 'الجهة الخارجية المستلمة (مؤكد)',
        titleEn: 'Confirmed Receiving External Care Team',
        providerName: ackBy,
        specialtyAr: 'فريق الطوارئ والإسعاف الميداني',
        specialtyEn: 'Emergency & Acute Care Services',
        clinicName: c.clinicName || 'مركز الطوارئ المعتمد',
        isVerified: true,
        notesAr: `تم توثيق استلام الحالة رسمياً في ${escalationDetails.recordedAcknowledgment?.acknowledgedAt || escalationDetails.dispatchedAt}.`,
        notesEn: `Authoritatively confirmed receipt at ${escalationDetails.recordedAcknowledgment?.acknowledgedAt || escalationDetails.dispatchedAt}.`
      };
    }

    if (isInternalEscalation && escalationDetails) {
      return {
        available: true,
        type: 'internal_escalation_team',
        titleAr: 'فريق التصعيد السريري والاستشارات العاجلة',
        titleEn: 'Internal Clinical Escalation Team',
        providerName: escalationDetails.originatingDoctorName,
        specialtyAr: 'استشاري أمراض الجهاز التنفسي والحالات الحرجة',
        specialtyEn: 'Pulmonology & Critical Care Consultant',
        clinicName: c.clinicName || 'مركز الحياة الطبي',
        isVerified: true,
        notesAr: 'الحالة تحت الفحص المباشر لفريق الاستشاريين للحالات العاجلة.',
        notesEn: 'Case is under priority review by the senior clinical consultation team.'
      };
    }

    if (c.assignedDoctorId && c.assignedDoctorName) {
      return {
        available: true,
        type: 'assigned_physician',
        titleAr: 'الطبيب المعالج المسند',
        titleEn: 'Attending Physician',
        providerName: c.assignedDoctorName,
        doctorId: c.assignedDoctorId,
        specialtyAr: c.doctorSpecialty || 'أمراض الصدر والجهاز التنفسي',
        specialtyEn: c.doctorSpecialtyEn || 'Pulmonology & Respiratory Medicine',
        clinicName: c.clinicName || 'عيادة رعاية الجهاز التنفسي',
        isVerified: true,
        notesAr: 'طبيب معتمد ومرخص من الهيئة الطبية المختصة.',
        notesEn: 'Licensed practitioner clinically verified on the platform.'
      };
    }

    if (handoverDetails && handoverDetails.toDoctorName) {
      return {
        available: true,
        type: 'handed_over_physician',
        titleAr: 'الطبيب المستلم للحالة',
        titleEn: 'Receiving Physician',
        providerName: handoverDetails.toDoctorName,
        doctorId: handoverDetails.toDoctorId,
        specialtyAr: 'استشاري الجهاز التنفسي',
        specialtyEn: 'Respiratory Specialist',
        clinicName: c.clinicName || 'العيادة التخصصية',
        isVerified: true,
        notesAr: 'تم نقل الإشراف السريري للطبيب المستلم.',
        notesEn: 'Clinical responsibility successfully transferred.'
      };
    }

    return {
      available: false,
      type: 'triage_pool',
      titleAr: 'فريق الفرز السريري المركزي',
      titleEn: 'Central Clinical Triage Team',
      providerName: 'بانتظار إسناد الطبيب المعالج',
      providerNameEn: 'Pending Physician Allocation',
      specialtyAr: 'إدارة الفرز وتوزيع الحالات',
      specialtyEn: 'Clinical Triage & Care Coordination',
      clinicName: c.clinicName || 'شبكة العيادات المعتمدة',
      isVerified: true,
      notesAr: 'الحالة مُدرجة بأمان في مسار الفرز السريري ويجري توزيعها حسب درجة الأولوية.',
      notesEn: 'Case is safely registered in the triage queue and is being allocated by clinical priority.'
    };
  }

  function resolveNextAction(c, stateEval) {
    const { canonicalState, isInternalEscalation, isExternalHandover, isConfirmedExternalHandover } = stateEval;

    if (canonicalState === PROGRESS_STATES.INFORMATION_REQUESTED) {
      const rationale = c.moreInfoNote || c.doctorNote || 'يرجى تقديم القياسات أو التوضيحات المطلوبة للطبيب.';
      const rationaleEn = c.moreInfoNote || c.doctorNote || 'Please provide the additional measurements or symptom details requested by your doctor.';
      return {
        actionRequired: true,
        type: 'provide_information',
        badgeAr: 'مطلوب إجراء فوري من المريض ✍️',
        badgeEn: 'Action Required: Patient Reply Needed ✍️',
        titleAr: 'تقديم معلومات أو قياسات إضافية مطلوبة',
        titleEn: 'Provide Additional Requested Clinical Details',
        instructionsAr: `طلب الطبيب المعالج استيفاء بيانات سريرية: "${rationale}"`,
        instructionsEn: `The attending physician requested: "${rationaleEn}"`,
        promptNote: rationale,
        requestId: c.activeRequestId || null,
        buttonTextAr: 'إرسال الرد للطبيب الآن',
        buttonTextEn: 'Submit Information to Doctor Now'
      };
    }

    if (isExternalHandover && !isConfirmedExternalHandover) {
      return {
        actionRequired: false,
        type: 'await_external_dispatch',
        badgeAr: 'إجراء طوارئ قيد التنفيذ 🚨',
        badgeEn: 'Emergency Protocol In Progress 🚨',
        titleAr: 'التواصل مع خدمات الطوارئ أو التوجه الفوري لأقرب مستشفى',
        titleEn: 'Contact Emergency Services or Proceed to Nearest ER',
        instructionsAr: 'تم إرسال طلب تصعيد خارجي. إذا كنت تشعر بصعوبة شديدة في التنفس، اتصل بالإسعاف (123) فوراً دون انتظار.',
        instructionsEn: 'Emergency escalation dispatched. If you experience severe breathing difficulty, call Emergency (123) immediately.',
        emergencyContact: '123'
      };
    }

    if (isInternalEscalation) {
      return {
        actionRequired: false,
        type: 'urgent_monitoring',
        badgeAr: 'متابعة حرجة ⚠️',
        badgeEn: 'Urgent Clinical Review ⚠️',
        titleAr: 'الراحة التامة ومراقبة الأعراض التنفسية',
        titleEn: 'Rest and Closely Monitor Respiratory Symptoms',
        instructionsAr: 'الحالة تخضع لفحص عاجل من الفريق الاستشاري. ابقَ بالقرب من هاتفك، وإذا تفاقمت الأعراض اتجه فوراً للطوارئ.',
        instructionsEn: 'Your case is under expedited review by the consultation team. Stay reachable; seek emergency care if symptoms worsen.'
      };
    }

    if (canonicalState === PROGRESS_STATES.UNASSIGNED) {
      return {
        actionRequired: false,
        type: 'await_triage',
        badgeAr: 'لا يُطلب منك إجراء حالياً ⏳',
        badgeEn: 'No Action Required Currently ⏳',
        titleAr: 'الانتظار لحين اكتمال الفرز وتعيين الطبيب',
        titleEn: 'Awaiting Triage Completion & Doctor Allocation',
        instructionsAr: 'تم استلام بيانات الفحص وتصنيف الأولوية بنجاح. سيتم إسناد حالتك تلقائياً للطبيب الأنسب في قائمة الانتظار.',
        instructionsEn: 'Your assessment vitals have been safely queued. Your case will be allocated to the next available specialist.'
      };
    }

    if (canonicalState === PROGRESS_STATES.AWAITING_REVIEW) {
      return {
        actionRequired: false,
        type: 'await_review',
        badgeAr: 'لا يُطلب منك إجراء حالياً ⏳',
        badgeEn: 'No Action Required Currently ⏳',
        titleAr: 'الطبيب يقوم بفحص التقييم والعلامات الحيوية',
        titleEn: 'Physician Is Actively Reviewing Your Case',
        instructionsAr: 'يقوم الطبيب المختص بفحص الأعراض ونتائج الذكاء الاصطناعي بدقة. ستتلقى إشعاراً فور اعتماد التقرير أو طلب أي إيضاح.',
        instructionsEn: 'Your physician is reviewing your assessment and physiological signals. You will be notified once certified.'
      };
    }

    if (canonicalState === PROGRESS_STATES.HANDED_OVER) {
      return {
        actionRequired: false,
        type: 'await_receiving_clinician',
        badgeAr: 'تحويل الرعاية السريرية 🔄',
        badgeEn: 'Care Transferred 🔄',
        titleAr: 'استلام الحالة من قِبل الطبيب الجديد',
        titleEn: 'Case Under Review by Receiving Physician',
        instructionsAr: 'تم تسليم الحالة بنجاح إلى الطبيب/الفريق المستلم لاستكمال الخطة العلاجية دون انقطاع في الرعاية.',
        instructionsEn: 'Clinical handover completed. The receiving practitioner is examining your transferred case file.'
      };
    }

    if (canonicalState === PROGRESS_STATES.APPROVED) {
      return {
        actionRequired: false,
        type: 'view_certified_report',
        badgeAr: 'التقرير الطبي جاهز ومعتمد ✅',
        badgeEn: 'Official Report Ready ✅',
        titleAr: 'الاطلاع على التقرير السريري وتوصيات الطبيب',
        titleEn: 'View Certified Clinical Report & Physician Guidance',
        instructionsAr: 'تم اعتماد حالتك رسمياً. يمكنك تنزيل التقرير الطبي المعتمد والاطلاع على الخطة العلاجية المقترحة.',
        instructionsEn: 'Your evaluation is clinically approved. Review your certified diagnostic findings and prescriptions.',
        buttonTextAr: 'عرض التقرير الطبي المعتمد',
        buttonTextEn: 'View Certified Medical Report'
      };
    }

    if (canonicalState === PROGRESS_STATES.CLOSED) {
      return {
        actionRequired: false,
        type: 'consultation_concluded',
        badgeAr: 'الحالة مكتملة ومغلقة 🔒',
        badgeEn: 'Consultation Concluded 🔒',
        titleAr: 'اكتمال دورة المتابعة الطبية للحالة',
        titleEn: 'Care Consultation Completed',
        instructionsAr: 'تم إغلاق ملف هذا الفحص. إذا ظهرت أي أعراض تنفسية جديدة، يُرجى إجراء فحص تنفس جديد لمتابعة حالتك.',
        instructionsEn: 'This assessment cycle is resolved. Start a new breathing assessment if you experience new symptoms.'
      };
    }

    return {
      actionRequired: false,
      type: 'default_status',
      badgeAr: 'متابعة الحالة',
      badgeEn: 'Case Monitoring',
      titleAr: 'متابعة المستجدات الطبية',
      titleEn: 'Monitoring Clinical Updates',
      instructionsAr: 'حالتك قيد المتابعة الآمنة في النظام.',
      instructionsEn: 'Your case is being tracked securely.'
    };
  }

  function computeStages(c, canonicalState, workflowEvents) {
    const intakeEvt = workflowEvents.find(e => e.type === 'case_submitted' || e.type === 'intake');
    const triageEvt = workflowEvents.find(e => e.type === 'doctor_assigned' || e.type === 'triaged');
    const approvalEvt = workflowEvents.find(e => e.type === 'doctor_approved' || e.type === 'report_released');
    const closedEvt = workflowEvents.find(e => e.type === 'case_closed');

    const submittedAt = intakeEvt ? intakeEvt.timestamp : (c.submittedAt || c.createdAt || null);
    const assignedAt = triageEvt ? triageEvt.timestamp : (c.assignedAt || null);
    const approvedAt = approvalEvt ? approvalEvt.timestamp : (c.approvedAt || null);
    const closedAt = closedEvt ? closedEvt.timestamp : (c.closedAt || null);

    const isTriageDone = canonicalState !== PROGRESS_STATES.UNASSIGNED && (Boolean(assignedAt) || ['awaiting_review', 'information_requested', 'handed_over', 'approved', 'closed'].includes(canonicalState));
    const isReviewDone = canonicalState === PROGRESS_STATES.APPROVED || canonicalState === PROGRESS_STATES.CLOSED;

    const stage1 = {
      id: STAGE_IDS.INTAKE,
      order: 1,
      status: STAGE_STATUS.COMPLETED,
      titleAr: 'استلام الفحص والعلامات الحيوية',
      titleEn: 'Intake & Vitals Recording',
      descriptionAr: 'تم تسجيل الأعراض ونسبة تشبع الأكسجين وبيانات المريض بأمان.',
      descriptionEn: 'Breathing symptoms, SpO2 vitals, and profile data securely captured.',
      completedAt: submittedAt,
      icon: '📝'
    };

    let stage2Status = STAGE_STATUS.UPCOMING;
    if (canonicalState === PROGRESS_STATES.UNASSIGNED) {
      stage2Status = STAGE_STATUS.CURRENT;
    } else if (isTriageDone) {
      stage2Status = STAGE_STATUS.COMPLETED;
    }

    const stage2 = {
      id: STAGE_IDS.TRIAGE,
      order: 2,
      status: stage2Status,
      titleAr: 'الفرز السريري وتوزيع الحالة',
      titleEn: 'Clinical Triage & Allocation',
      descriptionAr: stage2Status === STAGE_STATUS.CURRENT
        ? 'الحالة في مسار الفرز السريري ويجري توزيعها حسب درجة الأولوية الطبية.'
        : 'اكتمل الفرز الطبي وإسناد الحالة لفريق الرعاية المختص.',
      descriptionEn: stage2Status === STAGE_STATUS.CURRENT
        ? 'Case is queued in triage and being allocated based on acute severity.'
        : 'Triage complete; case assigned to designated care provider.',
      completedAt: isTriageDone ? (assignedAt || submittedAt) : null,
      icon: '🩺'
    };

    let stage3Status = STAGE_STATUS.UPCOMING;
    if (['awaiting_review', 'information_requested', 'handed_over'].includes(canonicalState)) {
      stage3Status = STAGE_STATUS.CURRENT;
    } else if (isReviewDone) {
      stage3Status = STAGE_STATUS.COMPLETED;
    }

    let stage3DescAr = 'فحص سريري مباشر من الطبيب المعالج للبيانات الفسيولوجية.';
    let stage3DescEn = 'Direct physician review of physiological signals and symptoms.';
    if (canonicalState === PROGRESS_STATES.INFORMATION_REQUESTED) {
      stage3DescAr = 'مطلوب استيفاء إيضاحات أو قياسات إضافية من المريض لاستكمال الفحص.';
      stage3DescEn = 'Doctor requested additional vitals or clarifications to proceed.';
    } else if (canonicalState === PROGRESS_STATES.HANDED_OVER) {
      stage3DescAr = 'تم تحويل الحالة للطبيب/الفريق المستلم لمواصلة الفحص السريري.';
      stage3DescEn = 'Care handed over to receiving clinician for continued review.';
    }

    const stage3 = {
      id: STAGE_IDS.CLINICAL_REVIEW,
      order: 3,
      status: stage3Status,
      titleAr: 'الفحص السريري والمراجعة الطبية',
      titleEn: 'Physician Review & Clinical Examination',
      descriptionAr: stage3DescAr,
      descriptionEn: stage3DescEn,
      completedAt: isReviewDone ? (approvedAt || c.updatedAt) : null,
      icon: '🔍'
    };

    let stage4Status = STAGE_STATUS.UPCOMING;
    if (canonicalState === PROGRESS_STATES.APPROVED || canonicalState === PROGRESS_STATES.CLOSED) {
      stage4Status = STAGE_STATUS.COMPLETED;
    }

    const stage4 = {
      id: STAGE_IDS.CERTIFICATION,
      order: 4,
      status: stage4Status,
      titleAr: 'اعتماد التقرير الطبي والتشخيص',
      titleEn: 'Medical Certification & Report Release',
      descriptionAr: stage4Status === STAGE_STATUS.COMPLETED
        ? 'تم التوقيع الرقمي والاعتماد السريري للتقرير الطبي وإتاحته للمريض.'
        : 'التقرير محجوب بأمان حتى مراجعة واعتماد الطبيب المعالج.',
      descriptionEn: stage4Status === STAGE_STATUS.COMPLETED
        ? 'Official clinical report digitally signed and certified for patient.'
        : 'Report strictly locked until verified by attending physician.',
      completedAt: approvedAt,
      icon: '✅'
    };

    let stage5Status = STAGE_STATUS.UPCOMING;
    if (canonicalState === PROGRESS_STATES.CLOSED) {
      stage5Status = STAGE_STATUS.COMPLETED;
    } else if (canonicalState === PROGRESS_STATES.APPROVED) {
      stage5Status = STAGE_STATUS.CURRENT;
    }

    const stage5 = {
      id: STAGE_IDS.RESOLUTION,
      order: 5,
      status: stage5Status,
      titleAr: 'اكتمال المتابعة وخطة الرعاية',
      titleEn: 'Care Plan & Resolution',
      descriptionAr: stage5Status === STAGE_STATUS.COMPLETED
        ? 'تم إغلاق ملف الاستشارة بنجاح واكتمال مرحلة الرعاية.'
        : 'متابعة التوصيات العلاجية والدوائية بعد اعتماد التقرير.',
      descriptionEn: stage5Status === STAGE_STATUS.COMPLETED
        ? 'Consultation cycle completed and case safely closed.'
        : 'Post-approval treatment adherence and follow-up monitoring.',
      completedAt: closedAt,
      icon: '🏁'
    };

    return [stage1, stage2, stage3, stage4, stage5];
  }

  function extractWorkflowEvents(c, options) {
    const events = [];

    const submittedTime = c.submittedAt || c.createdAt || null;
    if (submittedTime) {
      events.push({
        id: `evt_submit_${c.id || 'case'}`,
        type: 'case_submitted',
        timestamp: submittedTime,
        titleAr: 'تسجيل وإرسال تقييم التنفس',
        titleEn: 'Breathing Assessment Submitted',
        descriptionAr: `تم تسجيل القياسات (تشبع الأكسجين ${c.oxygenLevel || c.o2 || '--'}%) والأعراض في المنظومة.`,
        descriptionEn: `Vitals recorded (SpO2 ${c.oxygenLevel || c.o2 || '--'}%) and assessment safely registered.`,
        actor: { name: c.name || c.patientName || 'المريض / Patient', role: 'patient' }
      });
    }

    if (c.assignedDoctorId && (c.assignedAt || c.updatedAt)) {
      events.push({
        id: `evt_assign_${c.id || 'case'}`,
        type: 'doctor_assigned',
        timestamp: c.assignedAt || c.updatedAt,
        titleAr: 'إسناد الحالة للطبيب المعالج',
        titleEn: 'Case Allocated to Physician',
        descriptionAr: `تم إسناد الإشراف الطبي إلى ${c.assignedDoctorName || 'الطبيب المعالج'} (${c.clinicName || 'عيادة الرعاية'}).`,
        descriptionEn: `Clinical responsibility allocated to ${c.assignedDoctorName || 'Attending Physician'}.`,
        actor: { name: 'نظام الفرز الطبي / Clinical Dispatcher', role: 'system' }
      });
    }

    if (c.lastInfoRequestedAt || c.moreInfoNote) {
      events.push({
        id: `evt_info_req_${c.id || 'case'}`,
        type: 'information_requested',
        timestamp: c.lastInfoRequestedAt || c.updatedAt,
        titleAr: 'طلب معلومات سريرية إضافية',
        titleEn: 'Physician Requested Additional Details',
        descriptionAr: `طلب الطبيب: ${c.moreInfoNote || c.doctorNote || 'مطلوب قياسات أو إيضاحات إضافية.'}`,
        descriptionEn: `Doctor request: ${c.moreInfoNote || c.doctorNote || 'Additional measurements requested.'}`,
        actor: { name: c.assignedDoctorName || 'الطبيب المعالج', role: 'doctor' }
      });
    }

    if (c.lastInfoRepliedAt || c.patientResponse) {
      events.push({
        id: `evt_info_rep_${c.id || 'case'}`,
        type: 'information_replied',
        timestamp: c.lastInfoRepliedAt || c.updatedAt,
        titleAr: 'إرسال الرد وتحديث البيانات من المريض',
        titleEn: 'Patient Provided Requested Details',
        descriptionAr: `تم تسليم رد المريض وإعادة الحالة إلى طاولة فحص الطبيب: "${c.patientResponse || 'تم تحديث البيانات'}"`,
        descriptionEn: `Patient provided requested data; case returned to physician review.`,
        actor: { name: c.name || 'المريض / Patient', role: 'patient' }
      });
    }

    const handovers = options.handovers || c.handoverHistory || [];
    handovers.forEach((h, idx) => {
      events.push({
        id: h.id || `evt_hnd_${idx}`,
        type: h.status === 'accepted' ? 'handover_accepted' : 'handover_requested',
        timestamp: h.acceptedAt || h.requestedAt || c.updatedAt,
        titleAr: h.status === 'accepted' ? 'اكتمال تسليم الحالة السريرية' : 'طلب تسليم الحالة لطبيب آخر',
        titleEn: h.status === 'accepted' ? 'Clinical Handover Completed' : 'Clinical Handover Initiated',
        descriptionAr: `نقل الرعاية من ${h.fromDoctorName || 'الطبيب السابق'} إلى ${h.toDoctorName || h.targetQueue || 'الطبيب الجديد'}.`,
        descriptionEn: `Care transfer from ${h.fromDoctorName || 'Originating MD'} to ${h.toDoctorName || h.targetQueue || 'Receiving MD'}.`,
        actor: { name: h.fromDoctorName || 'الطبيب', role: 'doctor' }
      });
    });

    const escalations = options.escalations || c.escalationHistory || [];
    escalations.forEach((esc, idx) => {
      const isExternal = ['emergency_services', 'external_hospital', 'ambulance', 'paramedic'].includes(esc.targetRecipient?.type);
      const isAck = Boolean(esc.receivedByRecipient === true || esc.recordedAcknowledgment?.acknowledged === true);

      if (isExternal) {
        events.push({
          id: esc.id || `evt_esc_ext_${idx}`,
          type: isAck ? 'external_handover_confirmed' : 'external_handover_dispatched',
          timestamp: isAck ? (esc.recordedAcknowledgment?.acknowledgedAt || esc.dispatchedAt) : esc.dispatchedAt,
          titleAr: isAck ? 'تأكيد استلام التحويل الخارجي للطوارئ' : 'إرسال طلب التحويل الخارجي (بانتظار التأكيد)',
          titleEn: isAck ? 'Confirmed External Handover Received' : 'External Handover Dispatched (Pending Confirmation)',
          descriptionAr: isAck
            ? `تم تأكيد استلام الحالة رسمياً بواسطة ${esc.recordedAcknowledgment?.acknowledgedByName || 'فريق الطوارئ'}.`
            : `تم إرسال بلاغ الطوارئ إلى ${esc.targetRecipient?.channel || 'خدمات الطوارئ'}؛ بانتظار التأكيد الموثق.`,
          descriptionEn: isAck
            ? `Authoritatively confirmed receipt by ${esc.recordedAcknowledgment?.acknowledgedByName || 'Emergency Services'}.`
            : `Dispatched to ${esc.targetRecipient?.channel || 'Emergency Unit'}; awaiting authoritatively recorded receipt.`,
          actor: { name: esc.originatingDoctor?.name || 'الطبيب المعالج', role: 'doctor' }
        });
      } else {
        events.push({
          id: esc.id || `evt_esc_int_${idx}`,
          type: 'internal_escalation_dispatched',
          timestamp: esc.dispatchedAt || c.updatedAt,
          titleAr: `تصعيد سريري داخلي (${esc.severity || 'عاجل'})`,
          titleEn: `Internal Clinical Escalation (${esc.severity || 'URGENT'})`,
          descriptionAr: `تصعيد الحالة إلى الفريق الاستشاري. السبب: ${esc.reason || 'مؤشرات تنفسية حرجة'}.`,
          descriptionEn: `Internal case escalation to senior specialist pool. Reason: ${esc.reason || 'Clinical alert'}.`,
          actor: { name: esc.originatingDoctor?.name || 'الطبيب المعالج', role: 'doctor' }
        });
      }
    });

    if (c.doctorApproved === true || c.status === 'approved' || c.approvedAt) {
      events.push({
        id: `evt_appr_${c.id || 'case'}`,
        type: 'doctor_approved',
        timestamp: c.approvedAt || c.updatedAt,
        titleAr: 'اعتماد التقرير الطبي رسمياً',
        titleEn: 'Official Clinical Report Certified',
        descriptionAr: `تم توثيق التشخيص واعتماد التقرير السريري بواسطة ${c.approvingDoctorName || c.assignedDoctorName || 'الطبيب المعتمد'}.`,
        descriptionEn: `Medical diagnosis confirmed and official clinical report approved by ${c.approvingDoctorName || c.assignedDoctorName || 'Licensed Physician'}.`,
        actor: { name: c.approvingDoctorName || c.assignedDoctorName || 'الطبيب المعتمد', role: 'doctor' }
      });
    }

    if (c.status === 'closed' || c.closedAt) {
      events.push({
        id: `evt_close_${c.id || 'case'}`,
        type: 'case_closed',
        timestamp: c.closedAt || c.updatedAt,
        titleAr: 'إغلاق ملف الاستشارة السريرية',
        titleEn: 'Consultation Formally Closed',
        descriptionAr: `اكتملت دورة الفحص والمتابعة الطبية (${c.closedReason || 'انتهاء الفحص وتزويد المريض بالتوصيات'}).`,
        descriptionEn: `Consultation cycle successfully completed and archived.`,
        actor: { name: c.closedByName || 'فريق الرعاية الطبية', role: 'staff' }
      });
    }

    return events.sort((a, b) => {
      const ta = new Date(a.timestamp || 0).getTime();
      const tb = new Date(b.timestamp || 0).getTime();
      return ta - tb;
    });
  }

  function computeDelayNotice(c, canonicalState) {
    const isCompleted = canonicalState === PROGRESS_STATES.APPROVED || canonicalState === PROGRESS_STATES.CLOSED;
    const submittedTime = c.submittedAt || c.createdAt;
    const elapsedMinutes = submittedTime
      ? Math.max(0, Math.floor((Date.now() - new Date(submittedTime).getTime()) / 60000))
      : 0;

    return {
      isElapsedTracked: Boolean(submittedTime),
      elapsedMinutes,
      isHighWait: elapsedMinutes > 45 && !isCompleted,
      titleAr: 'توضيح أوقات الفحص وقوائم الانتظار الطبية',
      titleEn: 'Clinical Triage & Review Time Transparency',
      noticeAr: 'تتم مراجعة الحالات من قِبل أطباء بشريين مرخصين وفقاً لأولويات الفرز السريري (نسبة الأكسجين وشدة الأعراض) وليس بأسبقية الإرسال وحدها. التزاماً بأخلاقيات السلامة الطبية، لا نضع عدادات زمنية مصطنعة أو وعود استجابة غير واقعية؛ فكل حالة تُعطى الوقت السريري الكافي للفحص الدقيق.',
      noticeEn: 'Cases are reviewed by licensed physicians strictly prioritized by clinical urgency (oxygen saturation and symptom severity) rather than submission order alone. In compliance with medical safety ethics, we never use artificial countdown timers or automated response guarantees to ensure genuine clinical attention.',
      safetyWarningAr: '⚠️ إذا شعرت بضيق تنفس حاد، أو ألم ضاغط بالصدر، أو ازرقاق بالأطراف، لا تنتظر المراجعة؛ اتصل بالإسعاف (123) فوراً أو توجه لأقرب قسم طوارئ.',
      safetyWarningEn: '⚠️ If you experience sudden shortness of breath, crushing chest pain, or cyanosis, do not wait; contact Emergency (123) immediately or proceed to the nearest emergency room.'
    };
  }

  /**
   * Fetches case progress from server API with seamless fallback to client evaluation.
   * @param {string} caseId
   * @param {Object} [fallbackCase]
   * @param {Function} [clientFetch]
   * @returns {Promise<Object>}
   */
  async function fetchCaseProgress(caseId, fallbackCase = null, clientFetch = null) {
    const fetcher = clientFetch || global.authenticatedFetch;
    if (fetcher && caseId) {
      try {
        const res = await fetcher(`/api/cases/${encodeURIComponent(caseId)}/progress`);
        if (res && res.ok) {
          const data = await res.json();
          if (data && data.success && data.progress) {
            return data.progress;
          }
        }
      } catch (err) {
        console.warn('[CaseProgressService] API fetch failed, falling back to client evaluation:', err);
      }
    }

    if (fallbackCase) {
      return evaluateCaseProgress(fallbackCase);
    }
    return null;
  }

  const CaseProgressService = {
    PROGRESS_STATES,
    STAGE_IDS,
    STAGE_STATUS,
    evaluateCaseProgress,
    fetchCaseProgress
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.CaseProgressService = CaseProgressService;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CaseProgressService;
  }
})(typeof window !== 'undefined' ? window : globalThis);
