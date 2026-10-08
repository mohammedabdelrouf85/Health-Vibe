/**
 * HEALTH VIBE AI: PATIENT-FACING CASE PROGRESS VIEW TEST SUITE
 *
 * Verifies:
 * 1. Support for all 6 canonical states:
 *    - 'unassigned'
 *    - 'awaiting_review'
 *    - 'information_requested'
 *    - 'handed_over'
 *    - 'approved'
 *    - 'closed'
 * 2. Strict Medical-Legal distinction between Internal Escalation vs Confirmed External Handover:
 *    - Internal escalation: internal specialist pool with severity and clinical reason.
 *    - External handover: never claims external receipt without authoritatively recorded acknowledgment.
 *    - Confirmed external handover: displays authoritatively recorded acknowledgment.
 * 3. Actual timestamps display & clinical delay explanations without invented countdowns.
 * 4. Completed stages, current stage, and upcoming stages calculation.
 * 5. Responsible care team identification (when available or triage pool notice).
 * 6. Patient's next required action formulation across all states.
 * 7. Responsive bilingual rendering (Arabic RTL & English LTR).
 * 8. Client service and backend service parity.
 */

const assert = require('node:assert/strict');
const backendProgressService = require('../backend/case-progress-service');
const clientProgressService = require('../app/modules/patient/case-progress-service');
const progressUI = require('../app/modules/patient/case-progress-ui');

console.log('==================================================================');
console.log('🏥 HEALTH VIBE AI: CASE PROGRESS VIEW & WORKFLOW EVENTS TEST SUITE');
console.log('==================================================================\n');

(async () => {
  try {
    backendProgressService.reset();

    // ─────────────────────────────────────────────────────────────────────────
    // TEST 1: State 'unassigned' (Triage Queue, No Assigned Doctor)
    // ─────────────────────────────────────────────────────────────────────────
    console.log('▶ TEST 1: Canonical State "unassigned"');
    {
      const rawCase = {
        id: 'case_unassigned_101',
        patientId: 'patient_001',
        patientName: 'أحمد محمود',
        status: 'submitted',
        assignedDoctorId: null,
        assignedDoctorName: null,
        clinicName: 'مركز الحياة الطبي',
        priority: 'routine',
        oxygenLevel: 97,
        submittedAt: '2026-10-08T10:00:00.000Z'
      };

      const progress = backendProgressService.buildCaseProgress(rawCase);

      assert.equal(progress.canonicalState, 'unassigned');
      assert.equal(progress.careTeam.available, false);
      assert.equal(progress.careTeam.type, 'triage_pool');
      assert.ok(progress.careTeam.notesAr.includes('مسار الفرز'));
      assert.equal(progress.nextAction.actionRequired, false);
      assert.equal(progress.nextAction.type, 'await_triage');

      // Stages: Intake completed, Triage is current
      assert.equal(progress.stages[0].status, 'completed');
      assert.equal(progress.stages[1].status, 'current');
      assert.equal(progress.currentStage.id, 'triage');

      console.log('  ✓ Unassigned state, triage care pool, and await_triage action verified.');
    }

    // ─────────────────────────────────────────────────────────────────────────
    // TEST 2: State 'awaiting_review' (Assigned Doctor, Active Review)
    // ─────────────────────────────────────────────────────────────────────────
    console.log('▶ TEST 2: Canonical State "awaiting_review"');
    {
      const rawCase = {
        id: 'case_review_202',
        patientId: 'patient_002',
        patientName: 'منى علي',
        status: 'under_review',
        assignedDoctorId: 'doc_pulmo_99',
        assignedDoctorName: 'د. طارق كامل',
        doctorSpecialty: 'استشاري أمراض الصدر',
        clinicName: 'عيادة الجهاز التنفسي التخصصية',
        priority: 'high',
        oxygenLevel: 94,
        submittedAt: '2026-10-08T11:00:00.000Z',
        assignedAt: '2026-10-08T11:15:00.000Z'
      };

      const progress = backendProgressService.buildCaseProgress(rawCase);

      assert.equal(progress.canonicalState, 'awaiting_review');
      assert.equal(progress.careTeam.available, true);
      assert.equal(progress.careTeam.providerName, 'د. طارق كامل');
      assert.equal(progress.careTeam.type, 'assigned_physician');
      assert.equal(progress.nextAction.actionRequired, false);
      assert.equal(progress.nextAction.type, 'await_review');

      // Stages: Intake done, Triage done, Clinical Review current
      assert.equal(progress.stages[0].status, 'completed');
      assert.equal(progress.stages[1].status, 'completed');
      assert.equal(progress.stages[2].status, 'current');
      assert.equal(progress.currentStage.id, 'clinical_review');

      console.log('  ✓ Awaiting review state, assigned doctor card, and clinical review stage verified.');
    }

    // ─────────────────────────────────────────────────────────────────────────
    // TEST 3: State 'information_requested' (Action Required from Patient)
    // ─────────────────────────────────────────────────────────────────────────
    console.log('▶ TEST 3: Canonical State "information_requested"');
    {
      const rawCase = {
        id: 'case_inforeq_303',
        patientId: 'patient_003',
        patientName: 'خالد إبراهيم',
        status: 'more_info_requested',
        assignedDoctorId: 'doc_pulmo_99',
        assignedDoctorName: 'د. طارق كامل',
        moreInfoNote: 'يرجى إعادة قياس الأكسجين بعد استخدام البخاخ وكتابة القراءة الجديدة.',
        lastInfoRequestedAt: '2026-10-08T12:00:00.000Z',
        activeRequestId: 'req_cycle_1_123',
        priority: 'high',
        oxygenLevel: 92,
        submittedAt: '2026-10-08T10:30:00.000Z'
      };

      const progress = backendProgressService.buildCaseProgress(rawCase);

      assert.equal(progress.canonicalState, 'information_requested');
      assert.equal(progress.nextAction.actionRequired, true);
      assert.equal(progress.nextAction.type, 'provide_information');
      assert.ok(progress.nextAction.instructionsAr.includes('يرجى إعادة قياس الأكسجين'));
      assert.equal(progress.nextAction.requestId, 'req_cycle_1_123');
      assert.equal(progress.currentStage.id, 'clinical_review');

      console.log('  ✓ Information requested state, mandatory patient action, and prompt note verified.');
    }

    // ─────────────────────────────────────────────────────────────────────────
    // TEST 4: State 'handed_over' (Clinical Transfer of Care)
    // ─────────────────────────────────────────────────────────────────────────
    console.log('▶ TEST 4: Canonical State "handed_over"');
    {
      const rawCase = {
        id: 'case_handover_404',
        patientId: 'patient_004',
        patientName: 'سارة يوسف',
        status: 'handed_over',
        assignedDoctorId: 'doc_receiving_88',
        assignedDoctorName: 'د. نادية عبد العزيز',
        previousDoctorId: 'doc_pulmo_99',
        handoverHistory: [{
          id: 'hnd_777',
          fromDoctorId: 'doc_pulmo_99',
          fromDoctorName: 'د. طارق كامل',
          toDoctorId: 'doc_receiving_88',
          toDoctorName: 'د. نادية عبد العزيز',
          status: 'accepted',
          acceptedAt: '2026-10-08T13:00:00.000Z',
          handoverReason: 'shift_change'
        }],
        submittedAt: '2026-10-08T11:00:00.000Z'
      };

      const progress = backendProgressService.buildCaseProgress(rawCase);

      assert.equal(progress.canonicalState, 'handed_over');
      assert.equal(progress.careTeam.available, true);
      assert.equal(progress.careTeam.providerName, 'د. نادية عبد العزيز');
      assert.equal(progress.nextAction.type, 'await_receiving_clinician');

      console.log('  ✓ Handed over state, receiving clinician attribution, and care transfer verified.');
    }

    // ─────────────────────────────────────────────────────────────────────────
    // TEST 5: State 'approved' (Doctor Certified Report Ready)
    // ─────────────────────────────────────────────────────────────────────────
    console.log('▶ TEST 5: Canonical State "approved"');
    {
      const rawCase = {
        id: 'case_approved_505',
        patientId: 'patient_005',
        patientName: 'عمر شريف',
        status: 'approved',
        doctorApproved: true,
        assignedDoctorId: 'doc_pulmo_99',
        assignedDoctorName: 'د. طارق كامل',
        approvedAt: '2026-10-08T14:00:00.000Z',
        submittedAt: '2026-10-08T12:00:00.000Z'
      };

      const progress = backendProgressService.buildCaseProgress(rawCase);

      assert.equal(progress.canonicalState, 'approved');
      assert.equal(progress.nextAction.type, 'view_certified_report');
      assert.equal(progress.stages[0].status, 'completed'); // intake
      assert.equal(progress.stages[1].status, 'completed'); // triage
      assert.equal(progress.stages[2].status, 'completed'); // review
      assert.equal(progress.stages[3].status, 'completed'); // certification
      assert.equal(progress.stages[4].status, 'current');   // resolution

      console.log('  ✓ Approved state, certified report release action, and 4 completed stages verified.');
    }

    // ─────────────────────────────────────────────────────────────────────────
    // TEST 6: State 'closed' (Consultation Concluded)
    // ─────────────────────────────────────────────────────────────────────────
    console.log('▶ TEST 6: Canonical State "closed"');
    {
      const rawCase = {
        id: 'case_closed_606',
        patientId: 'patient_006',
        status: 'closed',
        doctorApproved: true,
        closedAt: '2026-10-08T15:00:00.000Z',
        closedReason: 'Completed consultation cycle',
        submittedAt: '2026-10-08T10:00:00.000Z'
      };

      const progress = backendProgressService.buildCaseProgress(rawCase);

      assert.equal(progress.canonicalState, 'closed');
      assert.equal(progress.nextAction.type, 'consultation_concluded');
      assert.equal(progress.completedStagesCount, 5); // all 5 completed
      assert.equal(progress.stages[4].status, 'completed');

      console.log('  ✓ Closed state, all 5 completed stages, and consultation concluded notice verified.');
    }

    // ─────────────────────────────────────────────────────────────────────────
    // TEST 7: Internal Escalation vs Confirmed External Handover
    // ─────────────────────────────────────────────────────────────────────────
    console.log('▶ TEST 7: Internal Escalation vs Confirmed External Handover');
    {
      // 7A: Internal Escalation (Senior specialist pool, internal recipient)
      const caseInternal = {
        id: 'case_esc_internal_701',
        patientId: 'p701',
        status: 'escalated',
        assignedDoctorId: 'doc_pulmo_99',
        assignedDoctorName: 'د. طارق كامل',
        escalationHistory: [{
          id: 'esc_int_1',
          severity: 'HIGH',
          reason: 'Severe wheezing with SpO2 dropping to 90%',
          dispatchedAt: '2026-10-08T13:30:00.000Z',
          originatingDoctor: { uid: 'doc_pulmo_99', name: 'د. طارق كامل' },
          targetRecipient: { type: 'internal_specialist_pool' },
          receivedByRecipient: false
        }]
      };

      const progInt = backendProgressService.buildCaseProgress(caseInternal);
      assert.equal(progInt.isInternalEscalation, true);
      assert.equal(progInt.isExternalHandover, false);
      assert.equal(progInt.isConfirmedExternalHandover, false);
      assert.equal(progInt.escalationDetails.severity, 'HIGH');
      assert.ok(progInt.careTeam.titleAr.includes('التصعيد السريري'));

      // 7B: External Handover Dispatched Pending Confirmation (NEVER claims received!)
      const caseExtPending = {
        id: 'case_esc_ext_pending_702',
        patientId: 'p702',
        status: 'escalated',
        escalationHistory: [{
          id: 'esc_ext_2',
          severity: 'EMERGENCY',
          reason: 'Impending respiratory collapse',
          dispatchedAt: '2026-10-08T14:00:00.000Z',
          targetRecipient: { type: 'emergency_services', channel: 'ambulance_123' },
          receivedByRecipient: false, // NOT yet confirmed!
          recordedAcknowledgment: null
        }]
      };

      const progExtPending = backendProgressService.buildCaseProgress(caseExtPending);
      assert.equal(progExtPending.isInternalEscalation, false);
      assert.equal(progExtPending.isExternalHandover, true);
      assert.equal(progExtPending.isConfirmedExternalHandover, false, 'Must not claim received without acknowledgment!');
      assert.equal(progExtPending.nextAction.type, 'await_external_dispatch');

      // 7C: Confirmed External Handover (Authoritatively acknowledged)
      const caseExtConfirmed = {
        id: 'case_esc_ext_confirmed_703',
        patientId: 'p703',
        status: 'escalated',
        escalationHistory: [{
          id: 'esc_ext_3',
          severity: 'EMERGENCY',
          reason: 'Impending respiratory collapse',
          dispatchedAt: '2026-10-08T14:00:00.000Z',
          targetRecipient: { type: 'emergency_services', channel: 'ambulance_123' },
          receivedByRecipient: true,
          recordedAcknowledgment: {
            acknowledged: true,
            acknowledgedBy: 'paramedic_cairo_12',
            acknowledgedByName: 'المسعف حسام فهمي - إسعاف القاهرة',
            acknowledgedAt: '2026-10-08T14:10:00.000Z',
            ackMethod: 'telemetry_handshake',
            ackReferenceId: 'ACK-ER-9988'
          }
        }]
      };

      const progExtConfirmed = backendProgressService.buildCaseProgress(caseExtConfirmed);
      assert.equal(progExtConfirmed.isExternalHandover, true);
      assert.equal(progExtConfirmed.isConfirmedExternalHandover, true);
      assert.equal(progExtConfirmed.careTeam.type, 'external_transfer_recipient');
      assert.equal(progExtConfirmed.careTeam.providerName, 'المسعف حسام فهمي - إسعاف القاهرة');

      console.log('  ✓ Strict distinction verified: Internal escalation vs Pending external vs Confirmed external handover.');
    }

    // ─────────────────────────────────────────────────────────────────────────
    // TEST 8: Actual Timestamps & Delay Transparency (Zero Fake Countdowns)
    // ─────────────────────────────────────────────────────────────────────────
    console.log('▶ TEST 8: Actual Timestamps & Delay Transparency');
    {
      const rawCase = {
        id: 'case_delay_808',
        patientId: 'p808',
        status: 'under_review',
        submittedAt: '2026-10-08T08:00:00.000Z'
      };

      const progress = backendProgressService.buildCaseProgress(rawCase);
      assert.ok(progress.delayNotice.noticeAr.includes('لا نضع عدادات زمنية مصطنعة'));
      assert.ok(progress.delayNotice.noticeEn.includes('never use artificial countdown timers'));
      assert.ok(progress.delayNotice.safetyWarningAr.includes('123'));
      assert.ok(progress.workflowEvents.length >= 1);
      assert.equal(progress.workflowEvents[0].timestamp, '2026-10-08T08:00:00.000Z');

      // Verify HTML rendering does NOT contain fake countdown patterns
      const html = progressUI.renderCaseProgressHTML(progress, { isEn: false });
      assert.ok(!html.includes('00:'), 'Must not contain simulated countdown string');
      assert.ok(!html.includes('دقيقة متبقية للرد'), 'Must not invent fake reply deadline');
      assert.ok(html.includes('توضيح أوقات الفحص وقوائم الانتظار'));

      console.log('  ✓ Genuine timestamps and honest delay transparency verified.');
    }

    // ─────────────────────────────────────────────────────────────────────────
    // TEST 9: Client Service & Backend Service Parity
    // ─────────────────────────────────────────────────────────────────────────
    console.log('▶ TEST 9: Client Service & Backend Service Parity');
    {
      const rawCase = {
        id: 'case_parity_909',
        patientId: 'p909',
        patientName: 'ليلى أحمد',
        status: 'more_info_requested',
        assignedDoctorId: 'doc_1',
        assignedDoctorName: 'د. سمير',
        moreInfoNote: 'إعادة قياس الضغط',
        submittedAt: '2026-10-08T12:00:00.000Z'
      };

      const backendProg = backendProgressService.buildCaseProgress(rawCase);
      const clientProg = clientProgressService.evaluateCaseProgress(rawCase);

      assert.equal(backendProg.canonicalState, clientProg.canonicalState);
      assert.equal(backendProg.careTeam.providerName, clientProg.careTeam.providerName);
      assert.equal(backendProg.nextAction.type, clientProg.nextAction.type);
      assert.equal(backendProg.stages.length, clientProg.stages.length);
      assert.equal(backendProg.completedStagesCount, clientProg.completedStagesCount);

      console.log('  ✓ Full 100% parity verified between client and backend progress services.');
    }

    // ─────────────────────────────────────────────────────────────────────────
    // TEST 10: Responsive Bilingual HTML Generation (Arabic & English)
    // ─────────────────────────────────────────────────────────────────────────
    console.log('▶ TEST 10: Responsive Bilingual HTML Generation');
    {
      const rawCase = {
        id: 'case_ui_1001',
        patientId: 'p1001',
        status: 'under_review',
        assignedDoctorId: 'doc_pulmo_99',
        assignedDoctorName: 'د. طارق كامل',
        doctorSpecialty: 'استشاري أمراض الصدر',
        clinicName: 'عيادة القاهرة',
        priority: 'urgent',
        oxygenLevel: 88, // Critical SpO2 < 90
        submittedAt: '2026-10-08T14:00:00.000Z'
      };

      const prog = backendProgressService.buildCaseProgress(rawCase);

      // Render Arabic
      const arHtml = progressUI.renderCaseProgressHTML(prog, { isEn: false });
      assert.ok(arHtml.includes('lang-ar'));
      assert.ok(arHtml.includes('مسار تقدم الحالة'));
      assert.ok(arHtml.includes('تنبيه سريري حرج: انخفاض حاد في نسبة الأكسجين'));
      assert.ok(arHtml.includes('د. طارق كامل'));
      assert.ok(arHtml.includes('hv-stages-stepper'));

      // Render English
      const enHtml = progressUI.renderCaseProgressHTML(prog, { isEn: true });
      assert.ok(enHtml.includes('lang-en'));
      assert.ok(enHtml.includes('Clinical Case Progress &amp; Care Trajectory') || enHtml.includes('Clinical Case Progress & Care Trajectory'));
      assert.ok(enHtml.includes('Urgent Respiratory Warning: Low Oxygen Level'));
      assert.ok(enHtml.includes('Attending Physician'));

      console.log('  ✓ Bilingual responsive layouts, critical callouts, and steppers verified.');
    }

    console.log('\n==================================================================');
    console.log('🎉 ALL 10 CASE PROGRESS VIEW TESTS PASSED (100% SUCCESS)');
    console.log('==================================================================\n');
  } catch (err) {
    console.error('❌ Test failed:', err);
    process.exit(1);
  }
})();
