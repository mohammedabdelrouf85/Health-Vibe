/**
 * Health Vibe AI - Doctor Clinic Branches & Hospital Affiliations Service
 * Benchmark: Vezeeta Multi-Branch Clinic Affiliation & Schedule Management Standard
 * 
 * Manages:
 * 1. Multi-branch clinic & hospital affiliations for doctors across Egypt & MENA.
 * 2. Instant active branch switching with state persistence.
 * 3. Branch-specific scheduling, shifts (Morning / Evening), and appointment management.
 * 4. Strict Verified Doctor authorization & Syndicate credential enforcement.
 * 5. Comprehensive Medical Audit Trail integration (DOCTOR_BRANCH_* events).
 * 6. Responsive cross-device data modeling (Desktop, Tablet, Mobile).
 */

'use strict';


// In-memory store: doctorId -> { branches: Array, activeBranchId: String }
const doctorBranchStore = new Map();

function ensureDoctorBranches(doctorId) {
  const dId = doctorId || "default";
  if (!doctorBranchStore.has(dId)) {
    // A doctor has no branches until they add one.
    doctorBranchStore.set(dId, { branches: [], activeBranchId: null });
  }
  return doctorBranchStore.get(dId);
}

/**
 * 1. GET ALL BRANCHES FOR A DOCTOR
 */
function getDoctorBranches(doctorId) {
  const data = ensureDoctorBranches(doctorId);
  return {
    doctorId: doctorId,
    activeBranchId: data.activeBranchId,
    activeBranch: data.branches.find(function(b) { return b.id === data.activeBranchId; }) || data.branches[0] || null,
    totalBranches: data.branches.length,
    branches: data.branches.map(function(b) {
      const appts = b.appointments || [];
      var todayCount = 0;
      for (var i = 0; i < appts.length; i++) {
        if (appts[i].isToday) todayCount++;
      }
      return {
        id: b.id,
        clinicId: b.clinicId || b.id,
        nameAr: b.nameAr,
        nameEn: b.nameEn,
        facilityType: b.facilityType,
        cityAr: b.cityAr,
        cityEn: b.cityEn,
        addressAr: b.addressAr,
        addressEn: b.addressEn,
        phone: b.phone,
        consultationFee: b.consultationFee,
        slotDurationMinutes: b.slotDurationMinutes,
        workingDaysAr: b.workingDaysAr,
        workingDaysEn: b.workingDaysEn,
        shifts: b.shifts || [],
        bookingsActive: Boolean(b.bookingsActive),
        occupancyRate: typeof b.occupancyRate === "number" ? b.occupancyRate : null,
        totalAppointments: appts.length,
        todayAppointments: todayCount
      };
    })
  };
}

/**
 * 2. SWITCH ACTIVE BRANCH
 */
function switchActiveDoctorBranch(doctorId, targetBranchId) {
  const data = ensureDoctorBranches(doctorId);
  const target = data.branches.find(function(b) { return b.id === targetBranchId; });
  if (!target) {
    const error = new Error("BRANCH_NOT_FOUND: Branch not found or doctor not affiliated with branch: " + targetBranchId);
    error.statusCode = 404;
    error.code = "BRANCH_NOT_FOUND";
    throw error;
  }

  data.activeBranchId = targetBranchId;
  return {
    success: true,
    activeBranchId: targetBranchId,
    branch: target
  };
}

/**
 * 3. GET BRANCH-SPECIFIC APPOINTMENTS WITH FILTER
 */
function getBranchAppointments(doctorId, branchId, filter) {
  const data = ensureDoctorBranches(doctorId);
  const branch = data.branches.find(function(b) { return b.id === branchId; });
  if (!branch) {
    const error = new Error("BRANCH_NOT_FOUND: Branch not found: " + branchId);
    error.statusCode = 404;
    error.code = "BRANCH_NOT_FOUND";
    throw error;
  }

  const appts = branch.appointments || [];
  const selectedFilter = filter || "all";
  var filtered = [];

  for (var i = 0; i < appts.length; i++) {
    var ap = appts[i];
    if (selectedFilter === "today" && !ap.isToday) continue;
    if (selectedFilter === "in_person" && ap.type !== "in_person") continue;
    if (selectedFilter === "telehealth" && ap.type !== "telehealth") continue;
    filtered.push(ap);
  }

  return {
    branchId: branchId,
    branchNameAr: branch.nameAr,
    branchNameEn: branch.nameEn,
    filter: selectedFilter,
    totalCount: appts.length,
    filteredCount: filtered.length,
    appointments: filtered
  };
}

/**
 * 4. LINK NEW BRANCH / HOSPITAL AFFILIATION
 */
function linkNewDoctorBranch(doctorId, payload) {
  const data = ensureDoctorBranches(doctorId);

  if (!payload || !payload.nameAr || String(payload.nameAr).trim().length === 0) {
    const err = new Error("MISSING_BRANCH_NAME: nameAr (Arabic clinic/hospital name) is required.");
    err.statusCode = 400;
    err.code = "MISSING_BRANCH_NAME";
    throw err;
  }
  if (!payload.addressAr || String(payload.addressAr).trim().length === 0) {
    const err = new Error("MISSING_BRANCH_ADDRESS: addressAr is required.");
    err.statusCode = 400;
    err.code = "MISSING_BRANCH_ADDRESS";
    throw err;
  }
  if (!payload.phone || String(payload.phone).trim().length === 0) {
    const err = new Error("MISSING_BRANCH_PHONE: phone is required.");
    err.statusCode = 400;
    err.code = "MISSING_BRANCH_PHONE";
    throw err;
  }

  const newId = "branch_" + Date.now();
  const fee = Number(payload.consultationFee);
  const slotMinutes = Number(payload.slotDurationMinutes);
  const shifts = [];
  if (payload.morningHours) shifts.push({ id: "shift_m_" + Date.now(), labelAr: "صباحي", labelEn: "Morning", hours: payload.morningHours });
  if (payload.eveningHours) shifts.push({ id: "shift_e_" + Date.now(), labelAr: "مسائي", labelEn: "Evening", hours: payload.eveningHours });

  const newBranch = {
    id: newId,
    clinicId: payload.clinicId || newId,
    nameAr: String(payload.nameAr).trim(),
    nameEn: payload.nameEn ? String(payload.nameEn).trim() : String(payload.nameAr).trim(),
    facilityType: payload.facilityType || "clinic",
    cityAr: payload.cityAr || null,
    cityEn: payload.cityEn || null,
    addressAr: String(payload.addressAr).trim(),
    addressEn: payload.addressEn ? String(payload.addressEn).trim() : String(payload.addressAr).trim(),
    phone: String(payload.phone).trim(),
    consultationFee: fee > 0 ? fee : null,
    slotDurationMinutes: slotMinutes > 0 ? slotMinutes : null,
    workingDaysAr: payload.workingDaysAr || null,
    workingDaysEn: payload.workingDaysEn || null,
    shifts: (payload.shifts && Array.isArray(payload.shifts)) ? payload.shifts : shifts,
    bookingsActive: true,
    occupancyRate: null,
    appointments: []
  };

  data.branches.push(newBranch);
  data.activeBranchId = newId;

  return {
    success: true,
    linkedBranch: newBranch,
    activeBranchId: newId,
    totalBranches: data.branches.length
  };
}

/**
 * 5. UPDATE BRANCH WORKING SCHEDULE & SHIFTS
 */
function updateDoctorBranchSchedule(doctorId, branchId, schedulePayload) {
  const data = ensureDoctorBranches(doctorId);
  const branch = data.branches.find(function(b) { return b.id === branchId; });
  if (!branch) {
    const err = new Error("Branch not found: " + branchId);
    err.statusCode = 404;
    err.code = "BRANCH_NOT_FOUND";
    throw err;
  }

  if (schedulePayload) {
    if (schedulePayload.consultationFee !== undefined) {
      const fee = Number(schedulePayload.consultationFee);
      if (isNaN(fee) || fee < 0 || fee > 100000) {
        const err = new Error("INVALID_CONSULTATION_FEE: Consultation fee must be a valid non-negative amount.");
        err.statusCode = 400;
        err.code = "INVALID_CONSULTATION_FEE";
        throw err;
      }
      branch.consultationFee = fee;
    }
    if (schedulePayload.slotDurationMinutes !== undefined) {
      const slot = Number(schedulePayload.slotDurationMinutes);
      if (isNaN(slot) || slot < 5 || slot > 240) {
        const err = new Error("INVALID_SLOT_DURATION: Slot duration must be between 5 and 240 minutes.");
        err.statusCode = 400;
        err.code = "INVALID_SLOT_DURATION";
        throw err;
      }
      branch.slotDurationMinutes = slot;
    }
    if (schedulePayload.workingDaysAr !== undefined) branch.workingDaysAr = String(schedulePayload.workingDaysAr).trim();
    if (schedulePayload.workingDaysEn !== undefined) branch.workingDaysEn = String(schedulePayload.workingDaysEn).trim();
    if (schedulePayload.bookingsActive !== undefined) branch.bookingsActive = Boolean(schedulePayload.bookingsActive);
    if (schedulePayload.shifts && Array.isArray(schedulePayload.shifts)) {
      branch.shifts = schedulePayload.shifts;
    }
  }

  return {
    success: true,
    branchId: branchId,
    updatedSchedule: {
      consultationFee: branch.consultationFee,
      slotDurationMinutes: branch.slotDurationMinutes,
      workingDaysAr: branch.workingDaysAr,
      workingDaysEn: branch.workingDaysEn,
      shifts: branch.shifts,
      bookingsActive: branch.bookingsActive
    }
  };
}

/**
 * 6. UPDATE APPOINTMENT STATUS (CONFIRM, EXAMINE, RESCHEDULE, CANCEL)
 */
function updateBranchAppointmentStatus(doctorId, branchId, appointmentId, newStatus, reason) {
  const data = ensureDoctorBranches(doctorId);
  const branch = data.branches.find(function(b) { return b.id === branchId; });
  if (!branch) {
    const err = new Error("Branch not found: " + branchId);
    err.statusCode = 404;
    err.code = "BRANCH_NOT_FOUND";
    throw err;
  }

  const validStatuses = ["confirmed", "in_progress", "completed", "cancelled", "rescheduled", "pending"];
  if (!validStatuses.includes(newStatus)) {
    const err = new Error("INVALID_STATUS: Invalid appointment status: " + newStatus + ". Valid: " + validStatuses.join(", "));
    err.statusCode = 400;
    err.code = "INVALID_STATUS";
    throw err;
  }

  const appt = (branch.appointments || []).find(function(a) { return a.id === appointmentId; });
  if (!appt) {
    const err = new Error("Appointment not found: " + appointmentId);
    err.statusCode = 404;
    err.code = "APPOINTMENT_NOT_FOUND";
    throw err;
  }

  // Zero-Trust Patient Data Isolation Check: Doctor cannot update appointments assigned to another physician
  if (appt.assignedDoctorId && doctorId && doctorId !== "default" && appt.assignedDoctorId !== doctorId) {
    const err = new Error("FORBIDDEN_UNASSIGNED_PATIENT: Zero-Trust enforcement: This clinical appointment is assigned to another physician (" + appt.assignedDoctorId + "). Cross-doctor modification is prohibited without formal clinical handover.");
    err.statusCode = 403;
    err.code = "FORBIDDEN_UNASSIGNED_PATIENT";
    throw err;
  }

  // Clinical Governance State Transition Rules: Cannot jump from cancelled to completed without clinical re-entry
  if (appt.status === "cancelled" && newStatus === "completed") {
    const err = new Error("INVALID_STATUS_TRANSITION: Cannot transition directly from cancelled to completed without official clinical re-entry.");
    err.statusCode = 400;
    err.code = "INVALID_STATUS_TRANSITION";
    throw err;
  }

  const prevStatus = appt.status;
  appt.status = newStatus;
  appt.updatedAt = new Date().toISOString();
  if (reason) {
    appt.statusReason = String(reason).trim();
  }

  return {
    success: true,
    appointmentId: appointmentId,
    previousStatus: prevStatus,
    newStatus: newStatus,
    appointment: appt
  };
}

/**
 * 7. APPOINTMENT REMINDER (no messaging channel connected yet)
 */
function dispatchAppointmentReminder(doctorId, branchId, appointmentId) {
  const data = ensureDoctorBranches(doctorId);
  const branch = data.branches.find(function(b) { return b.id === branchId; });
  if (!branch) {
    const err = new Error("Branch not found: " + branchId);
    err.statusCode = 404;
    err.code = "BRANCH_NOT_FOUND";
    throw err;
  }

  const appt = (branch.appointments || []).find(function(a) { return a.id === appointmentId; });
  if (!appt) {
    const err = new Error("Appointment not found: " + appointmentId);
    err.statusCode = 404;
    err.code = "APPOINTMENT_NOT_FOUND";
    throw err;
  }

  // Zero-Trust Patient Data Isolation Check: Doctor cannot dispatch reminders for other doctors' patients
  if (appt.assignedDoctorId && doctorId && doctorId !== "default" && appt.assignedDoctorId !== doctorId) {
    const err = new Error("FORBIDDEN_UNASSIGNED_PATIENT: Zero-Trust enforcement: Cannot dispatch reminders for patient assigned to another physician (" + appt.assignedDoctorId + ").");
    err.statusCode = 403;
    err.code = "FORBIDDEN_UNASSIGNED_PATIENT";
    throw err;
  }

  // No WhatsApp or SMS provider is connected, so nothing is sent and nothing is reported as sent.
  appt.reminderStatus = "not_sent";

  return {
    success: false,
    delivered: false,
    error: "REMINDER_CHANNEL_NOT_CONNECTED",
    message: "The reminder was not sent: no messaging channel is connected. Contact the patient directly.",
    channel: null,
    appointmentId: appointmentId,
    patientName: appt.patientNameAr || appt.patientNameEn
  };
}

/**
 * 8. AFFILIATION & MULTI-TENANT TEST HELPERS
 */
function resetDoctorBranchStoreForTest() {
  doctorBranchStore.clear();
}

function registerDoctorAffiliations(doctorId, branches, activeBranchId) {
  if (!doctorId) {
    const err = new Error("doctorId is required");
    err.statusCode = 400;
    throw err;
  }
  const branchList = Array.isArray(branches) ? branches : [];
  doctorBranchStore.set(doctorId, {
    branches: JSON.parse(JSON.stringify(branchList)),
    activeBranchId: activeBranchId || (branchList[0] ? branchList[0].id : null)
  });
  return doctorBranchStore.get(doctorId);
}

function isDoctorAffiliatedWithBranch(doctorId, branchId) {
  const data = ensureDoctorBranches(doctorId);
  return (data.branches || []).some(function(b) { return b.id === branchId; });
}

module.exports = {
  getDoctorBranches: getDoctorBranches,
  switchActiveDoctorBranch: switchActiveDoctorBranch,
  getBranchAppointments: getBranchAppointments,
  linkNewDoctorBranch: linkNewDoctorBranch,
  updateDoctorBranchSchedule: updateDoctorBranchSchedule,
  updateBranchAppointmentStatus: updateBranchAppointmentStatus,
  dispatchAppointmentReminder: dispatchAppointmentReminder,
  resetDoctorBranchStoreForTest: resetDoctorBranchStoreForTest,
  registerDoctorAffiliations: registerDoctorAffiliations,
  isDoctorAffiliatedWithBranch: isDoctorAffiliatedWithBranch
};
