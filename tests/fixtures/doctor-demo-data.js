'use strict';

// Invented records for tests only. The product itself starts empty.

const BACKEND_BRANCHES = [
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
  ];

const BACKEND_ALERTS = [
  {
    id: "alert_hr_201",
    caseId: "case_hr_asthma_01",
    patientId: "patient_ahmed_kamal",
    patientNameAr: "أحمد محمود كمال",
    patientNameEn: "Ahmed Mahmoud Kamal",
    mrn: "MRN-NUVO-8941",
    age: 46,
    gender: "male",
    conditionAr: "نوبة ربو شعبي حادة مفرطة الشدة مع نقص أكسجة حاد",
    conditionEn: "Severe Acute Asthma Exacerbation with Hypoxemia",
    triageLevel: "red",
    urgencyScore: 98,
    vitals: {
      spO2: 84, // Critical < 88%
      heartRate: 134,
      respiratoryRate: 34,
      bloodPressure: "160/98",
      pefPercent: 38
    },
    redFlags: [
      "Oxygen saturation 84% on ambient air",
      "Unable to speak full sentences with intercostal retractions",
      "Severe inspiratory stridor refractory to rescue bronchodilators"
    ],
    arrivedAt: new Date(Date.now() - 3 * 60000).toISOString(),
    facilityAr: "مستشفى كليوباترا - مصر الجديدة",
    facilityEn: "Cleopatra Hospital - Heliopolis",
    clinicId: "clinic_cairo_main",
    branchId: "branch_cairo_main",
    acknowledged: false,
    acknowledgedBy: null,
    acknowledgedByName: null,
    acknowledgedAt: null,
    emailDispatched: true,
    emailSentTo: "dr.sarah@cleopatra-hospitals.com",
    emailSentAt: new Date(Date.now() - 3 * 60000).toISOString(),
    triagedAt: null,
    triageActionTaken: null,
    triageDoctorId: null,
    triageNotes: null
  },
  {
    id: "alert_hr_202",
    caseId: "case_hr_copd_02",
    patientId: "patient_fathia_hassan",
    patientNameAr: "فتحية إبراهيم حسن",
    patientNameEn: "Fathia Ibrahim Hassan",
    mrn: "MRN-NUVO-7623",
    age: 68,
    gender: "female",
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
    redFlags: [
      "Peripheral & central cyanosis with lethargy",
      "Hypercapnia suspicion with SpO2 86%"
    ],
    arrivedAt: new Date(Date.now() - 8 * 60000).toISOString(),
    facilityAr: "مجمع عيادات التجمع الخامس التخصصي",
    facilityEn: "5th Settlement Specialty Complex",
    clinicId: "clinic_5th_settlement",
    branchId: "branch_5th_settlement",
    acknowledged: false,
    acknowledgedBy: null,
    acknowledgedByName: null,
    acknowledgedAt: null,
    emailDispatched: true,
    emailSentTo: "dr.sarah@cleopatra-hospitals.com",
    emailSentAt: new Date(Date.now() - 8 * 60000).toISOString(),
    triagedAt: null,
    triageActionTaken: null,
    triageDoctorId: null,
    triageNotes: null
  }
];

const UI_BRANCHES = [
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

const UI_ALERTS = [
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

const UI_ON_DUTY_DOCTORS = [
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

const clone = (value) => JSON.parse(JSON.stringify(value));

/** Loads the demo records into a freshly created DoctorUI. */
function loadDemoUi(DoctorUI) {
  if (DoctorUI.saveHighRiskAlerts) DoctorUI.saveHighRiskAlerts(clone(UI_ALERTS));
  if (DoctorUI.saveDoctorBranches) DoctorUI.saveDoctorBranches(clone(UI_BRANCHES));
  if (DoctorUI.setActiveDoctorBranchId) DoctorUI.setActiveDoctorBranchId(UI_BRANCHES[0].id);
  if (DoctorUI.setClinicOnDutyDoctors) DoctorUI.setClinicOnDutyDoctors(clone(UI_ON_DUTY_DOCTORS));
  return DoctorUI;
}

/** Gives every doctor id a test uses the demo branches, unless the test registers its own. */
function withDemoBranches(service) {
  const seen = new Set();
  const wrapped = Object.assign({}, service);
  Object.keys(service).forEach((name) => {
    if (typeof service[name] !== 'function') return;
    wrapped[name] = function (doctorId, ...rest) {
      if (name === 'resetDoctorBranchStoreForTest') {
        seen.clear();
      } else if (typeof doctorId === 'string' && doctorId && !seen.has(doctorId)) {
        seen.add(doctorId);
        if (name !== 'registerDoctorAffiliations') {
          const branches = clone(BACKEND_BRANCHES);
          branches.forEach((b) => (b.appointments || []).forEach((a) => {
            if (a.assignedDoctorId === 'doc_vezeeta_101') a.assignedDoctorId = doctorId;
          }));
          service.registerDoctorAffiliations(doctorId, branches, branches[0].id);
        }
      }
      return service[name](doctorId, ...rest);
    };
  });
  return wrapped;
}

module.exports = {
  loadDemoUi,
  withDemoBranches,
  BACKEND_BRANCHES,
  BACKEND_ALERTS,
  UI_BRANCHES,
  UI_ALERTS,
  UI_ON_DUTY_DOCTORS
};
