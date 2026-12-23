/**
 * HEALTH VIBE AI: EXPLICIT CLINICAL HANDOVER & ESCALATION SERVICE
 *
 * Implements:
 * 1. Explicit transfer-of-care / handover workflow:
 *    - Tracks responsible clinician or queue, handover reason, requested time, acceptance time, and overdue state.
 * 2. Configurable guards for unavailable, suspended, or expired-license doctors & unassigned cases.
 * 3. Atomic reassignment with clinic membership enforcement and previous doctor access revocation.
 * 4. Deduplicated escalation events with deterministic fingerprinting & SLA monitoring.
 * 5. Strict Medical-Legal Acknowledgment Guard:
 *    - NEVER claims emergency services or another clinician received a case without authoritatively recorded acknowledgment.
 */

const crypto = require('crypto');
const auditService = require('./audit-service');

// =============================================================================
// CONSTANTS & ENUMS
// =============================================================================

const HANDOVER_STATUS = {
  PENDING_ACCEPTANCE: 'pending_acceptance',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
  OVERDUE: 'overdue',
  CANCELLED: 'cancelled'
};

const HANDOVER_REASONS = {
  SHIFT_CHANGE: 'shift_change',
  SPECIALIST_REFERRAL: 'specialist_referral',
  CAPACITY_OVERLOAD: 'capacity_overload',
  DOCTOR_UNAVAILABLE: 'doctor_unavailable',
  CRITICAL_ESCALATION: 'critical_escalation',
  ROUTINE_COVERAGE: 'routine_coverage'
};

const TARGET_QUEUES = {
  PHYSICIAN_POOL: 'physician_pool',
  URGENT_ESCALATION_QUEUE: 'urgent_escalation_queue',
  SPECIALIST_REFERRAL_QUEUE: 'specialist_referral_queue',
  CLINIC_ON_CALL_POOL: 'clinic_on_call_pool'
};

const ESCALATION_STATUS = {
  DISPATCHED_PENDING_ACK: 'escalation_dispatched_pending_acknowledgment',
  ACKNOWLEDGED_AND_RECEIVED: 'escalation_acknowledged_and_received',
  RESOLVED: 'resolved'
};

const DEFAULT_SLA_MINUTES = {
  EMERGENCY: 15,
  URGENT: 20,
  ROUTINE: 60,
  DEFAULT: 30
};

class CaseHandoverService {
  constructor() {
    this.reset();
  }

  reset() {
    this.handoversStore = new Map();        // handoverId -> HandoverRecord
    this.caseHandoverIndex = new Map();     // caseId -> Set<handoverId>
    this.escalationsStore = new Map();      // escalationId -> EscalationRecord
    this.escalationFingerprints = new Map();// fingerprint -> { escalationId, expiresAt }
    this.doctorAvailability = new Map();    // doctorId -> { isAvailable, onLeave, dutyStatus, fallbackQueue }
    this.doctorAvailabilityHistory = new Map(); // doctorId -> Array<HistoryEntry>
    this.casesStore = new Map();            // caseId -> CaseRecord
    this.doctorsDirectory = new Map();      // doctorId -> DoctorIdentityRecord
    this.auditLogs = [];
  }

  // ===========================================================================
  // 1. DIRECTORY & AVAILABILITY CONFIGURATION
  // ===========================================================================

  registerDoctor(doctorRecord) {
    if (!doctorRecord || !doctorRecord.uid) throw new Error('Doctor uid is required.');
    this.doctorsDirectory.set(doctorRecord.uid, {
      uid: doctorRecord.uid,
      name: doctorRecord.name || 'Dr. Physician',
      email: doctorRecord.email || '',
      clinicId: doctorRecord.clinicId || 'clinic_main',
      clinicMemberships: Array.isArray(doctorRecord.clinicMemberships) ? doctorRecord.clinicMemberships : [doctorRecord.clinicId || 'clinic_main'],
      status: doctorRecord.status || 'approved',
      licenseStatus: doctorRecord.licenseStatus || 'active',
      licenseExpiryDate: doctorRecord.licenseExpiryDate || null,
      isLicenseExpired: Boolean(doctorRecord.isLicenseExpired),
      suspended: Boolean(doctorRecord.suspended),
      specialty: doctorRecord.specialty || 'General Medicine'
    });

    if (!this.doctorAvailability.has(doctorRecord.uid)) {
      this.doctorAvailability.set(doctorRecord.uid, {
        isAvailable: true,
        onLeave: false,
        dutyStatus: 'on_duty',
        fallbackQueue: TARGET_QUEUES.CLINIC_ON_CALL_POOL
      });
    }
    return this.doctorsDirectory.get(doctorRecord.uid);
  }

  setDoctorDutyStatus(doctorId, {
    dutyStatus = 'on_duty',
    isAvailable = true,
    onLeave = false,
    fallbackQueue = TARGET_QUEUES.CLINIC_ON_CALL_POOL,
    unavailableReason = 'direct_examination',
    fallbackDoctorId = null,
    fallbackDoctorName = null,
    estimatedDurationMinutes = 30,
    handoverNotes = '',
    divertedCount = 0,
    clinicId = null,
    actor = null
  } = {}) {
    if (!doctorId) {
      const err = new Error('Doctor ID is required to set duty status.');
      err.code = 'DOCTOR_ID_REQUIRED';
      err.statusCode = 400;
      throw err;
    }

    // 1. Self-delegation guard
    if (!isAvailable && fallbackDoctorId && fallbackDoctorId === doctorId) {
      const err = new Error('Physician cannot delegate availability to themselves.');
      err.code = 'CANNOT_DELEGATE_TO_SELF';
      err.statusCode = 400;
      throw err;
    }

    // 2. Covering Doctor Verification & Clinic Boundary Guard (if covering peer registered in directory)
    if (!isAvailable && fallbackDoctorId && fallbackDoctorId !== TARGET_QUEUES.CLINIC_ON_CALL_POOL && this.doctorsDirectory.has(fallbackDoctorId)) {
      const fallbackPeer = this.doctorsDirectory.get(fallbackDoctorId);
      if (fallbackPeer.suspended || fallbackPeer.status === 'suspended') {
        const err = new Error(`Covering doctor ${fallbackDoctorId} clinical privileges are suspended.`);
        err.code = 'COVERING_DOCTOR_SUSPENDED';
        err.statusCode = 403;
        throw err;
      }
      if (fallbackPeer.isLicenseExpired || fallbackPeer.licenseStatus === 'expired' || fallbackPeer.licenseStatus === 'revoked') {
        const err = new Error(`Covering doctor ${fallbackDoctorId} syndicate medical license is expired or revoked.`);
        err.code = 'COVERING_DOCTOR_NOT_VERIFIED';
        err.statusCode = 403;
        throw err;
      }
      const effectiveClinic = clinicId || (this.doctorsDirectory.get(doctorId) && this.doctorsDirectory.get(doctorId).clinicId) || null;
      if (effectiveClinic && fallbackPeer.clinicId && fallbackPeer.clinicId !== effectiveClinic) {
        const inMemberships = Array.isArray(fallbackPeer.clinicMemberships) && fallbackPeer.clinicMemberships.includes(effectiveClinic);
        if (!inMemberships) {
          const err = new Error(`Covering doctor ${fallbackDoctorId} does not belong to clinic ${effectiveClinic}. Cross-clinic handover strictly forbidden.`);
          err.code = 'CLINIC_BOUNDARY_VIOLATION';
          err.statusCode = 403;
          throw err;
        }
      }
    }

    const existing = this.doctorAvailability.get(doctorId) || {};
    const record = {
      doctorId,
      dutyStatus: dutyStatus || (isAvailable ? 'on_duty' : 'off_duty'),
      isAvailable: Boolean(isAvailable),
      onLeave: Boolean(onLeave),
      fallbackQueue,
      unavailableReason: isAvailable ? null : unavailableReason,
      fallbackDoctorId: fallbackDoctorId || existing.fallbackDoctorId || null,
      fallbackDoctorName: fallbackDoctorName || existing.fallbackDoctorName || null,
      estimatedDurationMinutes: Number(estimatedDurationMinutes) || 30,
      handoverNotes: handoverNotes || existing.handoverNotes || '',
      divertedCount: typeof divertedCount === 'number' ? divertedCount : (existing.divertedCount || 0),
      clinicId: clinicId || existing.clinicId || (this.doctorsDirectory.get(doctorId) && this.doctorsDirectory.get(doctorId).clinicId) || null,
      updatedAt: new Date().toISOString()
    };
    this.doctorAvailability.set(doctorId, record);

    // Record in memory availability history
    if (!this.doctorAvailabilityHistory.has(doctorId)) {
      this.doctorAvailabilityHistory.set(doctorId, []);
    }
    const historyList = this.doctorAvailabilityHistory.get(doctorId);
    historyList.unshift({
      timestamp: record.updatedAt,
      isAvailable: record.isAvailable,
      dutyStatus: record.dutyStatus,
      unavailableReason: record.unavailableReason,
      fallbackDoctorId: record.fallbackDoctorId,
      fallbackDoctorName: record.fallbackDoctorName,
      estimatedDurationMinutes: record.estimatedDurationMinutes,
      divertedCount: record.divertedCount,
      handoverNotes: record.handoverNotes,
      actorUid: (actor && actor.uid) ? actor.uid : doctorId
    });
    if (historyList.length > 100) historyList.pop();

    // Audit Logging
    this._logAudit(isAvailable ? 'DOCTOR_DUTY_RESUMED' : 'DOCTOR_AVAILABILITY_CHANGED', {
      doctorId,
      isAvailable: record.isAvailable,
      dutyStatus: record.dutyStatus,
      unavailableReason: record.unavailableReason,
      fallbackDoctorId: record.fallbackDoctorId,
      fallbackDoctorName: record.fallbackDoctorName,
      estimatedDurationMinutes: record.estimatedDurationMinutes,
      divertedCount: record.divertedCount,
      clinicId: record.clinicId,
      actor
    });

    return record;
  }

  getDoctorDutyStatus(doctorId) {
    return this.doctorAvailability.get(doctorId) || {
      doctorId,
      dutyStatus: 'on_duty',
      isAvailable: true,
      onLeave: false,
      fallbackQueue: TARGET_QUEUES.CLINIC_ON_CALL_POOL,
      unavailableReason: null,
      fallbackDoctorId: null,
      fallbackDoctorName: null,
      estimatedDurationMinutes: 30,
      handoverNotes: '',
      divertedCount: 0,
      clinicId: (this.doctorsDirectory.get(doctorId) && this.doctorsDirectory.get(doctorId).clinicId) || null,
      updatedAt: new Date().toISOString()
    };
  }

  getDoctorAvailabilityHistory(doctorId) {
    return this.doctorAvailabilityHistory.get(doctorId) || [];
  }

  getClinicPeers({ clinicId = 'clinic_main', excludeDoctorId = null } = {}) {
    const peers = [];
    for (const [uid, doc] of this.doctorsDirectory.entries()) {
      if (excludeDoctorId && uid === excludeDoctorId) continue;
      const belongsToClinic = doc.clinicId === clinicId || (Array.isArray(doc.clinicMemberships) && doc.clinicMemberships.includes(clinicId));
      if (!belongsToClinic) continue;
      if (doc.suspended || doc.status === 'suspended') continue;
      if (doc.isLicenseExpired || doc.licenseStatus === 'expired' || doc.licenseStatus === 'revoked') continue;

      const duty = this.getDoctorDutyStatus(uid);
      peers.push({
        uid: doc.uid,
        name: doc.name,
        specialty: doc.specialty,
        clinicId: doc.clinicId,
        isAvailable: duty.isAvailable,
        dutyStatus: duty.dutyStatus,
        licenseStatus: doc.licenseStatus
      });
    }
    return peers;
  }

  async divertDoctorUrgentCases({ doctorId, fromDoctor, toDoctorId = null, targetQueue = null, handoverReason = 'capacity_overload', clinicalNotes = '' }) {
    if (!doctorId) throw new Error('doctorId is mandatory.');
    const divertedHandovers = [];
    const divertedCaseIds = [];
    const fromDocIdentity = fromDoctor || { uid: doctorId, role: 'doctor' };

    const effectiveToDoctorId = (toDoctorId && toDoctorId !== 'clinic_on_call_pool' && toDoctorId !== TARGET_QUEUES.CLINIC_ON_CALL_POOL) ? toDoctorId : null;
    const effectiveTargetQueue = targetQueue || (toDoctorId === 'clinic_on_call_pool' || toDoctorId === TARGET_QUEUES.CLINIC_ON_CALL_POOL ? TARGET_QUEUES.CLINIC_ON_CALL_POOL : null) || TARGET_QUEUES.CLINIC_ON_CALL_POOL;

    for (const [caseId, c] of this.casesStore.entries()) {
      if (c.assignedDoctorId === doctorId && (c.priority === 'urgent' || c.priority === 'high' || (c.oxygenLevel && c.oxygenLevel < 92))) {
        try {
          const handover = await this.requestHandover({
            caseId,
            fromDoctor: fromDocIdentity,
            toDoctorId: effectiveToDoctorId,
            targetQueue: effectiveTargetQueue,
            handoverReason,
            clinicalNotes: clinicalNotes || 'Automated urgent routing due to treating physician in-clinic unavailability.',
            routeToQueueIfUnavailable: true
          });
          divertedHandovers.push(handover);
          divertedCaseIds.push(caseId);
        } catch (e) {
          // ignore already pending handovers
        }
      }
    }

    const currentDuty = this.getDoctorDutyStatus(doctorId);
    currentDuty.divertedCount = (currentDuty.divertedCount || 0) + divertedHandovers.length;
    this.doctorAvailability.set(doctorId, currentDuty);

    this._logAudit('DOCTOR_URGENT_CASES_DIVERTED', {
      doctorId,
      toDoctorId: toDoctorId || targetQueue || TARGET_QUEUES.CLINIC_ON_CALL_POOL,
      divertedCount: divertedHandovers.length,
      divertedCaseIds,
      reason: handoverReason
    });

    return {
      divertedCount: divertedHandovers.length,
      divertedCaseIds,
      handovers: divertedHandovers
    };
  }

  registerCase(caseRecord) {
    if (!caseRecord || !caseRecord.id) throw new Error('Case id is required.');
    this.casesStore.set(caseRecord.id, {
      id: caseRecord.id,
      patientId: caseRecord.patientId || 'patient_default',
      clinicId: caseRecord.clinicId || 'clinic_main',
      assignedDoctorId: caseRecord.assignedDoctorId || null,
      assignedDoctorName: caseRecord.assignedDoctorName || null,
      previousDoctorId: null,
      status: caseRecord.status || 'submitted',
      priority: caseRecord.priority || 'routine',
      oxygenLevel: caseRecord.oxygenLevel || null,
      activeHandoverId: null,
      handoverHistory: [],
      updatedAt: new Date().toISOString()
    });
    return this.casesStore.get(caseRecord.id);
  }

  getCase(caseId) {
    return this.casesStore.get(caseId) || null;
  }

  // ===========================================================================
  // 2. EXPLICIT HANDOVER INITIATION (REQUEST)
  // ===========================================================================

  async requestHandover({
    caseId,
    fromDoctor,
    toDoctorId = null,
    targetQueue = null,
    handoverReason,
    clinicalNotes = '',
    slaMinutes = null,
    routeToQueueIfUnavailable = true
  }) {
    if (!caseId) throw new Error('caseId is mandatory for initiating a handover.');
    if (!fromDoctor || !fromDoctor.uid) throw new Error('fromDoctor identity is required.');
    if (!handoverReason) throw new Error('handoverReason is mandatory.');

    const c = this.casesStore.get(caseId);
    if (!c) {
      const err = new Error(`Clinical case '${caseId}' not found.`);
      err.code = 'CASE_NOT_FOUND';
      err.statusCode = 404;
      throw err;
    }

    // Verify requesting doctor ownership (or clinic admin / owner)
    const isAssigned = c.assignedDoctorId === fromDoctor.uid;
    const isClinicAdmin = fromDoctor.role === 'clinic_admin' || fromDoctor.role === 'super_admin' || fromDoctor.isOwner;
    if (!isAssigned && !isClinicAdmin && c.assignedDoctorId !== null) {
      const err = new Error('Only the currently assigned clinician or a clinic administrator can request a case handover.');
      err.code = 'HANDOVER_UNAUTHORIZED';
      err.statusCode = 403;
      throw err;
    }

    // Check if case already has an unresolved active handover
    if (c.activeHandoverId) {
      const activeHandover = this.handoversStore.get(c.activeHandoverId);
      if (activeHandover && activeHandover.status === HANDOVER_STATUS.PENDING_ACCEPTANCE) {
        const err = new Error(`Case '${caseId}' already has an active pending handover '${c.activeHandoverId}'.`);
        err.code = 'ACTIVE_HANDOVER_EXISTS';
        err.statusCode = 409;
        throw err;
      }
    }

    let finalTargetDoctorId = toDoctorId;
    let finalTargetDoctorName = null;
    let finalTargetQueue = targetQueue;
    let fallbackRoutingApplied = false;

    if (toDoctorId === 'clinic_on_call_pool' || toDoctorId === TARGET_QUEUES.CLINIC_ON_CALL_POOL) {
      toDoctorId = null;
      finalTargetDoctorId = null;
      finalTargetQueue = finalTargetQueue || TARGET_QUEUES.CLINIC_ON_CALL_POOL;
    }

    // Validate Target Doctor if specific clinician requested
    if (toDoctorId) {
      const targetDoc = this.doctorsDirectory.get(toDoctorId);
      if (!targetDoc) {
        const err = new Error(`Target clinician '${toDoctorId}' is not registered in the system.`);
        err.code = 'TARGET_DOCTOR_NOT_FOUND';
        err.statusCode = 404;
        throw err;
      }

      // 1. Enforce Clinic Membership
      const isSameClinic = targetDoc.clinicId === c.clinicId || targetDoc.clinicMemberships.includes(c.clinicId);
      if (!isSameClinic) {
        const err = new Error(`Clinic membership mismatch: Target doctor '${toDoctorId}' does not belong to clinic '${c.clinicId}'.`);
        err.code = 'CLINIC_MEMBERSHIP_MISMATCH';
        err.statusCode = 403;
        throw err;
      }

      // 2. Enforce Non-Suspended Status
      if (targetDoc.suspended || targetDoc.status === 'suspended') {
        const err = new Error(`Target doctor '${toDoctorId}' is currently suspended and cannot receive case handovers.`);
        err.code = 'DOCTOR_SUSPENDED';
        err.statusCode = 400;
        throw err;
      }

      // 3. Enforce Active Valid Medical License
      if (targetDoc.isLicenseExpired || targetDoc.licenseStatus === 'expired' || targetDoc.licenseStatus === 'revoked') {
        const err = new Error(`Target doctor '${toDoctorId}' has an expired or revoked license and cannot take clinical cases.`);
        err.code = 'DOCTOR_LICENSE_INVALID';
        err.statusCode = 400;
        throw err;
      }

      // 4. Check Availability & Duty Status
      const duty = this.getDoctorDutyStatus(toDoctorId);
      if (!duty.isAvailable || duty.onLeave || duty.dutyStatus === 'off_duty') {
        if (routeToQueueIfUnavailable) {
          // Route to fallback queue instead of failing
          finalTargetDoctorId = null;
          finalTargetQueue = duty.fallbackQueue || TARGET_QUEUES.CLINIC_ON_CALL_POOL;
          fallbackRoutingApplied = true;
        } else {
          const err = new Error(`Target doctor '${toDoctorId}' is currently ${duty.dutyStatus} (unavailable).`);
          err.code = 'DOCTOR_UNAVAILABLE';
          err.statusCode = 400;
          throw err;
        }
      } else {
        finalTargetDoctorName = targetDoc.name;
      }
    } else if (!finalTargetQueue) {
      finalTargetQueue = TARGET_QUEUES.PHYSICIAN_POOL;
    }

    // Determine SLA
    const priorityKey = (c.priority || 'routine').toUpperCase();
    const effectiveSla = slaMinutes || DEFAULT_SLA_MINUTES[priorityKey] || DEFAULT_SLA_MINUTES.DEFAULT;
    const requestedAt = new Date().toISOString();
    const overdueThresholdAt = new Date(Date.now() + effectiveSla * 60000).toISOString();

    const handoverId = `hnd_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    const handoverRecord = {
      id: handoverId,
      caseId,
      clinicId: c.clinicId,
      fromDoctorId: fromDoctor.uid,
      fromDoctorName: fromDoctor.name || fromDoctor.email,
      toDoctorId: finalTargetDoctorId,
      toDoctorName: finalTargetDoctorName,
      targetQueue: finalTargetQueue,
      fallbackRoutingApplied,
      handoverReason,
      clinicalNotes: clinicalNotes.trim(),
      patientCurrentState: {
        oxygenLevel: c.oxygenLevel,
        priority: c.priority,
        status: c.status
      },
      requestedAt,
      acceptedAt: null,
      rejectedAt: null,
      cancelledAt: null,
      status: HANDOVER_STATUS.PENDING_ACCEPTANCE,
      slaMinutes: effectiveSla,
      overdueThresholdAt,
      isOverdue: false,
      // Strict Medical-Legal Acknowledgment Guarantee
      recordedAcknowledgment: {
        acknowledged: false,
        acknowledgedBy: null,
        acknowledgedByName: null,
        acknowledgedAt: null,
        ackMethod: null,
        ackReferenceId: null
      }
    };

    // Store handover
    this.handoversStore.set(handoverId, handoverRecord);
    if (!this.caseHandoverIndex.has(caseId)) {
      this.caseHandoverIndex.set(caseId, new Set());
    }
    this.caseHandoverIndex.get(caseId).add(handoverId);

    // Update case pointer
    c.activeHandoverId = handoverId;
    c.status = 'under_review';
    c.updatedAt = requestedAt;

    this._logAudit('CASE_HANDOVER_REQUESTED', {
      handoverId,
      caseId,
      clinicId: c.clinicId,
      fromDoctorId: fromDoctor.uid,
      toDoctorId: finalTargetDoctorId,
      targetQueue: finalTargetQueue,
      handoverReason,
      overdueThresholdAt
    });

    return handoverRecord;
  }

  // ===========================================================================
  // 3. ATOMIC HANDOVER ACCEPTANCE & ACCESS REVOCATION
  // ===========================================================================

  async acceptHandover({
    handoverId,
    acceptingDoctor,
    ackReferenceId = null,
    channel = 'in_app'
  }) {
    if (!handoverId) throw new Error('handoverId is mandatory.');
    if (!acceptingDoctor || !acceptingDoctor.uid) throw new Error('acceptingDoctor identity is mandatory.');

    const handover = this.handoversStore.get(handoverId);
    if (!handover) {
      const err = new Error(`Handover '${handoverId}' not found.`);
      err.code = 'HANDOVER_NOT_FOUND';
      err.statusCode = 404;
      throw err;
    }

    // ── ATOMIC CONCURRENCY GUARD ─────────────────────────────────────────────
    // If another doctor or worker resolved this handover simultaneously
    if (handover.status !== HANDOVER_STATUS.PENDING_ACCEPTANCE && handover.status !== HANDOVER_STATUS.OVERDUE) {
      const err = new Error(`Handover '${handoverId}' is no longer pending acceptance (current status: ${handover.status}).`);
      err.code = 'HANDOVER_ALREADY_RESOLVED';
      err.statusCode = 409; // Conflict
      throw err;
    }

    // Validate Accepting Doctor
    const docRecord = this.doctorsDirectory.get(acceptingDoctor.uid);
    if (docRecord) {
      if (docRecord.suspended) {
        const err = new Error(`Accepting doctor '${acceptingDoctor.uid}' is suspended.`);
        err.code = 'DOCTOR_SUSPENDED';
        err.statusCode = 403;
        throw err;
      }
      if (docRecord.isLicenseExpired) {
        const err = new Error(`Accepting doctor '${acceptingDoctor.uid}' has an expired license.`);
        err.code = 'DOCTOR_LICENSE_INVALID';
        err.statusCode = 403;
        throw err;
      }
    }

    // Enforce Clinic Membership
    const doctorClinicId = docRecord ? docRecord.clinicId : (acceptingDoctor.clinicId || null);
    const doctorMemberships = docRecord ? docRecord.clinicMemberships : (acceptingDoctor.clinicMemberships || []);
    const isSameClinic = doctorClinicId === handover.clinicId || doctorMemberships.includes(handover.clinicId);
    if (!isSameClinic && !acceptingDoctor.isOwner && acceptingDoctor.role !== 'super_admin') {
      const err = new Error(`Clinic membership mismatch: Doctor '${acceptingDoctor.uid}' does not belong to clinic '${handover.clinicId}'.`);
      err.code = 'CLINIC_MEMBERSHIP_MISMATCH';
      err.statusCode = 403;
      throw err;
    }

    // If targeted to a specific doctor, only that doctor or supervisor can accept
    if (handover.toDoctorId && handover.toDoctorId !== acceptingDoctor.uid) {
      const isSupervisor = acceptingDoctor.role === 'clinic_admin' || acceptingDoctor.role === 'super_admin' || acceptingDoctor.isOwner;
      if (!isSupervisor) {
        const err = new Error(`Handover '${handoverId}' was specifically assigned to doctor '${handover.toDoctorId}'.`);
        err.code = 'HANDOVER_RECIPIENT_MISMATCH';
        err.statusCode = 403;
        throw err;
      }
    }

    const c = this.casesStore.get(handover.caseId);
    if (!c) {
      const err = new Error(`Underlying case '${handover.caseId}' not found.`);
      err.code = 'CASE_NOT_FOUND';
      err.statusCode = 404;
      throw err;
    }

    const nowIso = new Date().toISOString();

    // ── RECORD AUTHORITATIVE CLINICAL ACKNOWLEDGMENT ─────────────────────────
    const ackToken = ackReferenceId || `ack_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    handover.recordedAcknowledgment = {
      acknowledged: true,
      acknowledgedBy: acceptingDoctor.uid,
      acknowledgedByName: acceptingDoctor.name || acceptingDoctor.email,
      acknowledgedAt: nowIso,
      ackMethod: 'in_app_acceptance',
      ackReferenceId: ackToken,
      channel
    };

    // Update handover state
    handover.status = HANDOVER_STATUS.ACCEPTED;
    handover.acceptedAt = nowIso;
    handover.toDoctorId = acceptingDoctor.uid;
    handover.toDoctorName = acceptingDoctor.name || acceptingDoctor.email;

    // ── ATOMIC REASSIGNMENT & PREVIOUS DOCTOR ACCESS REMOVAL ─────────────────
    const previousDoctorId = c.assignedDoctorId;
    c.previousDoctorId = previousDoctorId;
    c.assignedDoctorId = acceptingDoctor.uid;
    c.assignedDoctorName = acceptingDoctor.name || acceptingDoctor.email;
    c.activeHandoverId = null;
    c.status = 'assigned';
    c.updatedAt = nowIso;

    if (!c.handoverHistory) c.handoverHistory = [];
    c.handoverHistory.push({
      handoverId: handover.id,
      fromDoctorId: previousDoctorId,
      toDoctorId: acceptingDoctor.uid,
      acceptedAt: nowIso,
      reason: handover.handoverReason
    });

    this._logAudit('CASE_HANDOVER_ACCEPTED', {
      handoverId,
      caseId: c.id,
      clinicId: c.clinicId,
      previousDoctorId,
      newAssignedDoctorId: acceptingDoctor.uid,
      ackReferenceId: ackToken,
      previousDoctorAccessRevoked: true
    });

    return {
      success: true,
      handover,
      case: c,
      previousDoctorId,
      newAssignedDoctorId: acceptingDoctor.uid,
      previousDoctorAccessRevoked: true,
      acknowledgedAt: nowIso,
      ackToken
    };
  }

  // ===========================================================================
  // 4. HANDOVER REJECTION & CANCELLATION
  // ===========================================================================

  async rejectHandover({
    handoverId,
    rejectingDoctor,
    rejectionReason
  }) {
    if (!handoverId) throw new Error('handoverId is required.');
    if (!rejectionReason || rejectionReason.trim().length < 5) {
      const err = new Error('A detailed clinical rejectionReason (at least 5 characters) is required.');
      err.code = 'REASON_REQUIRED';
      err.statusCode = 400;
      throw err;
    }

    const handover = this.handoversStore.get(handoverId);
    if (!handover) {
      const err = new Error(`Handover '${handoverId}' not found.`);
      err.code = 'HANDOVER_NOT_FOUND';
      err.statusCode = 404;
      throw err;
    }

    if (handover.status !== HANDOVER_STATUS.PENDING_ACCEPTANCE && handover.status !== HANDOVER_STATUS.OVERDUE) {
      const err = new Error(`Cannot reject handover in status '${handover.status}'.`);
      err.code = 'HANDOVER_NOT_PENDING';
      err.statusCode = 409;
      throw err;
    }

    const nowIso = new Date().toISOString();
    handover.status = HANDOVER_STATUS.REJECTED;
    handover.rejectedAt = nowIso;
    handover.rejectionReason = rejectionReason.trim();
    handover.rejectedBy = rejectingDoctor ? rejectingDoctor.uid : 'unknown';

    // Route case back to clinic pool or notify originating doctor
    const c = this.casesStore.get(handover.caseId);
    if (c) {
      c.activeHandoverId = null;
      c.updatedAt = nowIso;
    }

    this._logAudit('CASE_HANDOVER_REJECTED', {
      handoverId,
      caseId: handover.caseId,
      rejectedBy: handover.rejectedBy,
      rejectionReason: handover.rejectionReason
    });

    return { success: true, handover, case: c };
  }

  async cancelHandover({
    handoverId,
    doctor,
    cancelReason = 'Cancelled by originating clinician'
  }) {
    const handover = this.handoversStore.get(handoverId);
    if (!handover) throw new Error(`Handover '${handoverId}' not found.`);

    if (handover.status !== HANDOVER_STATUS.PENDING_ACCEPTANCE) {
      const err = new Error(`Cannot cancel handover in '${handover.status}' state.`);
      err.code = 'HANDOVER_ALREADY_RESOLVED';
      err.statusCode = 409;
      throw err;
    }

    const nowIso = new Date().toISOString();
    handover.status = HANDOVER_STATUS.CANCELLED;
    handover.cancelledAt = nowIso;
    handover.cancelReason = cancelReason;

    const c = this.casesStore.get(handover.caseId);
    if (c && c.activeHandoverId === handoverId) {
      c.activeHandoverId = null;
      c.updatedAt = nowIso;
    }

    this._logAudit('CASE_HANDOVER_CANCELLED', { handoverId, caseId: handover.caseId, cancelReason });
    return { success: true, handover };
  }

  // ===========================================================================
  // 5. OVERDUE STATE MONITORING & AUTOMATED ESCALATION
  // ===========================================================================

  checkOverdueHandovers({ clinicId = null, now = new Date() } = {}) {
    const overdueList = [];
    const currentTime = new Date(now).getTime();

    for (const handover of this.handoversStore.values()) {
      if (clinicId && handover.clinicId !== clinicId) continue;
      if (handover.status === HANDOVER_STATUS.PENDING_ACCEPTANCE) {
        const thresholdTime = new Date(handover.overdueThresholdAt).getTime();
        if (currentTime >= thresholdTime) {
          handover.isOverdue = true;
          handover.status = HANDOVER_STATUS.OVERDUE;
          overdueList.push(handover);

          // Automatically generate a deduplicated escalation event
          this.escalateCase({
            caseId: handover.caseId,
            clinicId: handover.clinicId,
            severity: 'HIGH',
            reason: `Handover SLA breached: unaccepted for ${handover.slaMinutes} minutes. Target: ${handover.toDoctorName || handover.targetQueue}`,
            originatingDoctor: { uid: handover.fromDoctorId, name: handover.fromDoctorName },
            targetRecipient: { type: 'clinic_on_call_supervisor', clinicId: handover.clinicId }
          }).catch(() => {});

          this._logAudit('HANDOVER_OVERDUE_ESCALATED', {
            handoverId: handover.id,
            caseId: handover.caseId,
            slaMinutes: handover.slaMinutes,
            overdueThresholdAt: handover.overdueThresholdAt
          });
        }
      }
    }

    return overdueList;
  }

  // ===========================================================================
  // 6. DEDUPLICATED ESCALATION EVENTS & STRICT ACKNOWLEDGMENT GUARD
  // ===========================================================================

  async escalateCase({
    caseId,
    clinicId,
    severity = 'HIGH',
    reason,
    originatingDoctor,
    targetRecipient = { type: 'emergency_services', channel: 'ambulance_123' },
    recordedAck = null,
    deduplicationWindowMs = 1800000 // 30 minutes
  }) {
    if (!caseId) throw new Error('caseId is mandatory.');
    if (!reason) throw new Error('Escalation reason is mandatory.');

    const c = this.casesStore.get(caseId);
    const effectiveClinicId = clinicId || (c ? c.clinicId : 'clinic_main');

    // ── DETERMINISTIC ESCALATION FINGERPRINT (ANTI-SPAM DEDUPLICATION) ───────
    const fingerprint = crypto
      .createHash('sha256')
      .update(`${caseId}:${effectiveClinicId}:${reason.trim().toLowerCase()}:${severity}`)
      .digest('hex');

    const nowTime = Date.now();
    const existing = this.escalationFingerprints.get(fingerprint);

    if (existing && existing.expiresAt > nowTime) {
      const activeEscalation = this.escalationsStore.get(existing.escalationId);
      if (activeEscalation && activeEscalation.status !== ESCALATION_STATUS.RESOLVED) {
        return {
          escalated: true,
          isDuplicate: true,
          escalationId: existing.escalationId,
          escalationRecord: activeEscalation,
          message: 'Deduplicated: Active escalation already in flight for this clinical condition.'
        };
      }
    }

    const escalationId = `esc_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const nowIso = new Date().toISOString();

    // ── STRICT MEDICAL-LEGAL ACKNOWLEDGMENT CHECK ───────────────────────────
    // RULE: Never claim that emergency services or another clinician received a
    // case without authoritatively recorded acknowledgment!
    const isAcknowledged = Boolean(
      recordedAck &&
      recordedAck.acknowledged === true &&
      recordedAck.acknowledgedBy &&
      recordedAck.acknowledgedAt
    );

    const escalationRecord = {
      id: escalationId,
      caseId,
      clinicId: effectiveClinicId,
      severity,
      reason: reason.trim(),
      fingerprint,
      originatingDoctor: {
        uid: originatingDoctor ? originatingDoctor.uid : 'system_triage',
        name: originatingDoctor ? (originatingDoctor.name || originatingDoctor.email) : 'System Triage Sentinel'
      },
      targetRecipient,
      dispatchedAt: nowIso,
      status: isAcknowledged ? ESCALATION_STATUS.ACKNOWLEDGED_AND_RECEIVED : ESCALATION_STATUS.DISPATCHED_PENDING_ACK,
      // Boolean strictly reflects truth: NEVER true without verifiable acknowledgment!
      receivedByRecipient: isAcknowledged,
      recordedAcknowledgment: isAcknowledged ? recordedAck : null,
      displayStatus: isAcknowledged
        ? {
            ar: `تم تأكيد استلام الحالة سريرياً بواسطة ${recordedAck.acknowledgedByName || recordedAck.acknowledgedBy}`,
            en: `Case received and clinically acknowledged by ${recordedAck.acknowledgedByName || recordedAck.acknowledgedBy}`
          }
        : {
            ar: 'تم إرسال طلب التدخل العاجل - بانتظار تأكيد استلام الطوارئ/الاستشاري ⏳',
            en: 'Emergency escalation dispatched - awaiting recipient confirmation & acknowledgment ⏳'
          }
    };

    this.escalationsStore.set(escalationId, escalationRecord);
    this.escalationFingerprints.set(fingerprint, {
      escalationId,
      expiresAt: nowTime + deduplicationWindowMs
    });

    if (c) {
      c.status = 'escalated';
      c.updatedAt = nowIso;
    }

    this._logAudit('CASE_ESCALATED', {
      escalationId,
      caseId,
      clinicId: effectiveClinicId,
      severity,
      reason,
      receivedByRecipient: isAcknowledged
    });

    return {
      escalated: true,
      isDuplicate: false,
      escalationId,
      escalationRecord
    };
  }

  /**
   * Confirms receipt of escalated case from emergency dispatch or receiving doctor.
   */
  async recordEscalationAcknowledgment({
    escalationId,
    acknowledgedBy,
    acknowledgedByName,
    ackMethod = 'digital_dispatch_receipt',
    ackToken = null
  }) {
    const esc = this.escalationsStore.get(escalationId);
    if (!esc) throw new Error(`Escalation '${escalationId}' not found.`);
    if (!acknowledgedBy) throw new Error('acknowledgedBy is required.');

    const nowIso = new Date().toISOString();
    esc.status = ESCALATION_STATUS.ACKNOWLEDGED_AND_RECEIVED;
    esc.receivedByRecipient = true;
    esc.recordedAcknowledgment = {
      acknowledged: true,
      acknowledgedBy,
      acknowledgedByName: acknowledgedByName || acknowledgedBy,
      acknowledgedAt: nowIso,
      ackMethod,
      ackToken: ackToken || `ack_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`
    };
    esc.displayStatus = {
      ar: `تم تأكيد استلام الحالة سريرياً بواسطة ${esc.recordedAcknowledgment.acknowledgedByName} ✅`,
      en: `Case receipt clinically acknowledged by ${esc.recordedAcknowledgment.acknowledgedByName} ✅`
    };

    this._logAudit('ESCALATION_ACKNOWLEDGED', {
      escalationId,
      caseId: esc.caseId,
      acknowledgedBy,
      acknowledgedAt: nowIso
    });

    return esc;
  }

  // ===========================================================================
  // 7. UNASSIGNED CASES & QUEUE MANAGEMENT
  // ===========================================================================

  getUnassignedCases({ clinicId = null, targetQueue = null } = {}) {
    const results = [];
    for (const c of this.casesStore.values()) {
      if (clinicId && c.clinicId !== clinicId) continue;
      const isUnassigned = !c.assignedDoctorId || c.assignedDoctorId === 'unassigned';
      if (isUnassigned && ['submitted', 'pending', 'triaged'].includes(c.status)) {
        results.push(c);
      }
    }
    return results;
  }

  async claimCase({ caseId, claimingDoctor }) {
    if (!caseId) throw new Error('caseId is mandatory.');
    if (!claimingDoctor || !claimingDoctor.uid) throw new Error('claimingDoctor is mandatory.');

    const c = this.casesStore.get(caseId);
    if (!c) throw new Error(`Case '${caseId}' not found.`);

    if (c.assignedDoctorId && c.assignedDoctorId !== 'unassigned') {
      const err = new Error(`Case '${caseId}' is already claimed by doctor '${c.assignedDoctorId}'.`);
      err.code = 'CASE_ALREADY_ASSIGNED';
      err.statusCode = 409;
      throw err;
    }

    // Verify clinic membership
    const doc = this.doctorsDirectory.get(claimingDoctor.uid);
    const doctorClinicId = doc ? doc.clinicId : (claimingDoctor.clinicId || null);
    if (doctorClinicId && doctorClinicId !== c.clinicId && !claimingDoctor.isOwner && claimingDoctor.role !== 'super_admin') {
      const err = new Error(`Clinic membership mismatch: Doctor '${claimingDoctor.uid}' cannot claim cases from clinic '${c.clinicId}'.`);
      err.code = 'CLINIC_MEMBERSHIP_MISMATCH';
      err.statusCode = 403;
      throw err;
    }

    const nowIso = new Date().toISOString();
    c.assignedDoctorId = claimingDoctor.uid;
    c.assignedDoctorName = claimingDoctor.name || claimingDoctor.email;
    c.status = 'under_review';
    c.updatedAt = nowIso;

    this._logAudit('CASE_CLAIMED', { caseId, doctorId: claimingDoctor.uid, clinicId: c.clinicId });
    return { success: true, case: c };
  }

  // ===========================================================================
  // 8. AUDIT TRAIL LOGGING
  // ===========================================================================

  _logAudit(eventType, metadata = {}) {
    const entry = {
      id: `audit_hnd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      eventType,
      metadata
    };
    this.auditLogs.push(entry);
    if (this.auditLogs.length > 500) this.auditLogs.shift();
    return entry;
  }

  getAuditLogs({ eventType = null, caseId = null } = {}) {
    return this.auditLogs.filter(l => {
      if (eventType && l.eventType !== eventType) return false;
      if (caseId && (!l.metadata || l.metadata.caseId !== caseId)) return false;
      return true;
    });
  }
}

const instance = new CaseHandoverService();

module.exports = instance;
module.exports.CaseHandoverService = CaseHandoverService;
module.exports.HANDOVER_STATUS = HANDOVER_STATUS;
module.exports.HANDOVER_REASONS = HANDOVER_REASONS;
module.exports.TARGET_QUEUES = TARGET_QUEUES;
module.exports.ESCALATION_STATUS = ESCALATION_STATUS;
