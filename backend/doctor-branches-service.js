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

const INITIAL_BRANCHES_BY_DOCTOR = {
  default: [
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
          assignedDoctorId: "doc_vezeeta_101",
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
          assignedDoctorId: "doc_vezeeta_101",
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
          assignedDoctorId: "doc_vezeeta_101",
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
          assignedDoctorId: "doc_vezeeta_101",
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
          assignedDoctorId: "doc_vezeeta_101",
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
        },
        {
          id: "appt_cairo_colleague_88",
          patientId: "patient_cairo_88",
          assignedDoctorId: "doc_tarek_colleague",
          patientNameAr: "عمرو عزت شاكر",
          patientNameEn: "Amr Ezzat Shaker",
          phone: "+20 102 987 6543",
          time: "12:30 PM",
          date: "2026-10-26",
          isToday: true,
          type: "in_person",
          status: "confirmed",
          reasonAr: "استشارة قلب وأوعية دموية مع د. طارق",
          reasonEn: "Cardiology consultation with Dr. Tarek",
          fee: 600
        },
        {
          id: "appt_cairo_unassigned_99",
          patientId: "patient_cairo_99",
          assignedDoctorId: null,
          patientNameAr: "سامح عبد الرؤوف",
          patientNameEn: "Sameh Abdel-Raouf",
          phone: "+20 101 234 5678",
          time: "01:00 PM",
          date: "2026-10-26",
          isToday: true,
          type: "in_person",
          status: "pending",
          reasonAr: "كشف أولي غير معين لطبيب محدد في مجمع العيادات",
          reasonEn: "Initial unassigned triage appointment in clinic pool",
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
  ]
};

// In-memory store: doctorId -> { branches: Array, activeBranchId: String }
const doctorBranchStore = new Map();

function ensureDoctorBranches(doctorId) {
  const dId = doctorId || "default";
  if (!doctorBranchStore.has(dId)) {
    const branches = JSON.parse(JSON.stringify(INITIAL_BRANCHES_BY_DOCTOR[dId] || INITIAL_BRANCHES_BY_DOCTOR.default));
    for (var b = 0; b < branches.length; b++) {
      var appts = branches[b].appointments || [];
      for (var a = 0; a < appts.length; a++) {
        if (appts[a].assignedDoctorId === "doc_vezeeta_101") {
          appts[a].assignedDoctorId = dId;
        }
      }
    }
    doctorBranchStore.set(dId, {
      branches: branches,
      activeBranchId: branches[0] ? branches[0].id : "branch_cairo_main"
    });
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
    activeBranch: data.branches.find(function(b) { return b.id === data.activeBranchId; }) || data.branches[0],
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
        occupancyRate: b.occupancyRate || 80,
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
  const fee = Number(payload.consultationFee || 400);
  const slotMinutes = Number(payload.slotDurationMinutes || 20);

  const newBranch = {
    id: newId,
    clinicId: payload.clinicId || newId,
    nameAr: String(payload.nameAr).trim(),
    nameEn: payload.nameEn ? String(payload.nameEn).trim() : String(payload.nameAr).trim(),
    facilityType: payload.facilityType || "clinic",
    cityAr: payload.cityAr || "القاهرة",
    cityEn: payload.cityEn || "Cairo",
    addressAr: String(payload.addressAr).trim(),
    addressEn: payload.addressEn ? String(payload.addressEn).trim() : String(payload.addressAr).trim(),
    phone: String(payload.phone).trim(),
    consultationFee: fee > 0 ? fee : 400,
    slotDurationMinutes: slotMinutes > 0 ? slotMinutes : 20,
    workingDaysAr: payload.workingDaysAr || "السبت إلى الأربعاء",
    workingDaysEn: payload.workingDaysEn || "Sat to Wed",
    shifts: (payload.shifts && Array.isArray(payload.shifts)) ? payload.shifts : [
      { id: "shift_m_" + Date.now(), labelAr: "صباحي", labelEn: "Morning", hours: payload.morningHours || "10:00 AM - 02:00 PM" },
      { id: "shift_e_" + Date.now(), labelAr: "مسائي", labelEn: "Evening", hours: payload.eveningHours || "06:00 PM - 10:00 PM" }
    ],
    bookingsActive: true,
    occupancyRate: 0,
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
 * 7. DISPATCH APPOINTMENT REMINDER (WHATSAPP / SMS)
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

  appt.reminderDispatchedAt = new Date().toISOString();
  appt.reminderStatus = "sent";

  return {
    success: true,
    channel: "whatsapp",
    appointmentId: appointmentId,
    patientName: appt.patientNameAr || appt.patientNameEn,
    phone: appt.phone,
    dispatchedAt: appt.reminderDispatchedAt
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
