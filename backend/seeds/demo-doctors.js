/**
 * Health Vibe AI - Demo / Seed Doctor Data (NON-PRODUCTION ONLY)
 *
 * WARNING: This module contains synthetic demo doctors and fictional license
 * numbers strictly for local development, sandbox previews, and automated tests.
 * Production services MUST NOT load this file when NODE_ENV === 'production'.
 */

'use strict';

const DEMO_DOCTOR_SCHEDULES = {
  dr_mona: {
    doctorId: 'dr_mona',
    name: 'د. منى سامي',
    nameEn: 'Dr. Mona Samy',
    specialty: 'أمراض الصدر والحساسية',
    specialtyEn: 'Pulmonology & Allergy',
    clinicId: 'clinic_cairo_main',
    timeZone: 'Africa/Cairo',
    licenseNumber: 'DEMO-LIC-449102',
    status: 'approved',
    isDemo: true,
    weeklySchedule: {
      workingDays: [0, 1, 2, 3, 4], // Sun, Mon, Tue, Wed, Thu
      shifts: [
        { start: '10:00', end: '13:00' },
        { start: '16:00', end: '20:30' }
      ],
      slotDurationMinutes: 30,
      breakPeriods: [
        { start: '13:00', end: '16:00', label: 'Mid-day Clinical Rounds' }
      ]
    },
    leaves: [
      {
        id: 'leave_mona_2026_conf',
        startDate: '2026-10-10',
        endDate: '2026-10-12',
        type: 'conference',
        reason: 'International Pulmonology Summit',
        reasonAr: 'المؤتمر الدولي لأمراض الصدر'
      }
    ]
  },
  dr_ahmed: {
    doctorId: 'dr_ahmed',
    name: 'د. أحمد السيد',
    nameEn: 'Dr. Ahmed El-Sayed',
    specialty: 'استشاري الأمراض الصدرية والعناية المركزة',
    specialtyEn: 'Critical Care & Pulmonary Consultant',
    clinicId: 'clinic_cairo_main',
    timeZone: 'Africa/Cairo',
    licenseNumber: 'DEMO-LIC-381044',
    status: 'approved',
    isDemo: true,
    weeklySchedule: {
      workingDays: [0, 1, 2, 3, 4], // Sun - Thu
      shifts: [
        { start: '11:30', end: '15:00' },
        { start: '16:00', end: '20:30' }
      ],
      slotDurationMinutes: 30,
      breakPeriods: [
        { start: '15:00', end: '16:00', label: 'Consultant Rounds' }
      ]
    },
    leaves: [
      {
        id: 'leave_ahmed_2026_annual',
        startDate: '2026-10-15',
        endDate: '2026-10-18',
        type: 'annual_leave',
        reason: 'Approved Annual Leave',
        reasonAr: 'إجازة سنوية معتمدة'
      }
    ]
  }
};

const DEMO_DOCTOR_PROFILES = {
  dr_mona: {
    doctorId: 'dr_mona',
    name: 'د. منى سامي',
    nameEn: 'Dr. Mona Samy',
    photoUrl: 'https://healthvibe.ai/app/doctors/dr_mona.jpg',
    specialty: 'أمراض الصدر والحساسية والمناعة التنفسية',
    specialtyEn: 'Pulmonology, Allergy & Respiratory Immunology',
    biography: 'Consultant Pulmonologist with over 14 years of clinical experience in adult asthma, chronic cough, and respiratory allergy management. Head of Outpatient Respiratory Services.',
    biographyAr: 'استشارية الأمراض الصدرية والحساسية، خبرة إكلينيكية لأكثر من 14 عاماً في تشخيص وعلاج الربو الشعبي، السعال المزمن، وحساسية الصدر. رئيسة العيادات الخارجية.',
    languages: ['العربية (Arabic)', 'English'],
    consultationTypes: [
      {
        id: 'in_clinic',
        nameAr: 'كشف سريري بالعيادة',
        nameEn: 'In-Clinic Comprehensive Consultation',
        durationMinutes: 30,
        priceEgp: 450,
        descriptionAr: 'فحص سريري كامل، قياس وظائف التنفس، ومراجعة خطة البخاخات.',
        descriptionEn: 'Full physical examination, spirometry review, and inhaler regimen planning.'
      },
      {
        id: 'telehealth_video',
        nameAr: 'استشارة فيديو عن بُعد',
        nameEn: 'Video Telehealth Consultation',
        durationMinutes: 20,
        priceEgp: 350,
        descriptionAr: 'متابعة نتائج التحاليل، تعديل جرعات الأدوية، والتقييم الدوري للحساسية.',
        descriptionEn: 'Review of diagnostic tests, dose titration, and periodic allergy assessment.'
      },
      {
        id: 'urgent_triage_review',
        nameAr: 'مراجعة طارئة للفرز السريري',
        nameEn: 'Urgent Triage Clinical Review',
        durationMinutes: 15,
        priceEgp: 250,
        descriptionAr: 'تقييم سريع للحالات الحادة واعتماد التدخل الإسعافي الفوري.',
        descriptionEn: 'Immediate triage assessment and protocol verification for acute exacerbations.'
      }
    ],
    clinicMemberships: [
      {
        clinicId: 'clinic_cairo_main',
        clinicName: 'عيادة الصدر والرعاية التنفسية التخصصية',
        clinicNameEn: 'Specialized Chest & Respiratory Clinic',
        address: 'شارع عباس العقاد، مدينة نصر، القاهرة',
        status: 'approved',
        joinedAt: '2026-01-15T09:00:00Z',
        workingHours: {
          workingDays: [0, 1, 2, 3, 4],
          shifts: [
            { start: '10:00', end: '13:00' },
            { start: '16:00', end: '20:30' }
          ],
          slotDurationMinutes: 30,
          breakPeriods: [
            { start: '13:00', end: '16:00', label: 'Clinical Rounds & Break' }
          ]
        }
      },
      {
        clinicId: 'clinic_alexandria',
        clinicName: 'عيادة الإسكندرية لأمراض الجهاز التنفسي',
        clinicNameEn: 'Alexandria Respiratory Clinic',
        address: 'طريق الحرية، الإسكندرية',
        status: 'pending',
        joinedAt: '2026-09-20T10:00:00Z',
        workingHours: {
          workingDays: [6],
          shifts: [{ start: '11:00', end: '16:00' }]
        }
      }
    ],
    role: 'doctor',
    licenseNumber: 'DEMO-LIC-449102',
    licenseStatus: 'active',
    licenseExpiryDate: '2028-12-31',
    verificationResult: 'VERIFIED',
    doctorApplicationStatus: 'approved',
    status: 'approved',
    isDemo: true,
    rating: 4.9,
    reviewsCount: 128,
    isAvailableForBooking: true,
    email: 'dr.mona.samy@healthvibe.ai',
    phone: '+201001234567',
    maskedNationalId: '2820514*****22',
    reverificationDueDate: '2027-12-31',
    createdAt: '2026-01-10T08:00:00Z',
    updatedAt: '2026-10-01T12:00:00Z'
  },

  dr_ahmed: {
    doctorId: 'dr_ahmed',
    name: 'د. أحمد السيد',
    nameEn: 'Dr. Ahmed El-Sayed',
    photoUrl: 'https://healthvibe.ai/app/doctors/dr_ahmed.jpg',
    specialty: 'استشاري الأمراض الصدرية والرعاية المركزة التنفسية',
    specialtyEn: 'Consultant in Pulmonary Medicine & Respiratory Critical Care',
    biography: 'Fellow of the Egyptian Thoracic Society and European Respiratory Society. Specializes in advanced COPD, pulmonary fibrosis, and non-invasive ventilation management.',
    biographyAr: 'زميل الجمعية المصرية لأمراض الصدر والجمعية الأوروبية للجهاز التنفسي. متخصص في علاج السدة الرئوية المتقدمة، التليف الرئوي، ودعم التنفس غير التداخلي.',
    languages: ['العربية (Arabic)', 'English', 'Français'],
    consultationTypes: [
      {
        id: 'in_clinic',
        nameAr: 'كشف سريري واستشارة استشارية',
        nameEn: 'Consultant In-Clinic Examination',
        durationMinutes: 30,
        priceEgp: 500
      },
      {
        id: 'telehealth_video',
        nameAr: 'متابعة حرجة عن بُعد',
        nameEn: 'Critical Pulmonary Video Follow-up',
        durationMinutes: 25,
        priceEgp: 400
      }
    ],
    clinicMemberships: [
      {
        clinicId: 'clinic_cairo_main',
        clinicName: 'عيادة الصدر والرعاية التنفسية التخصصية',
        clinicNameEn: 'Specialized Chest & Respiratory Clinic',
        address: 'شارع عباس العقاد، مدينة نصر، القاهرة',
        status: 'approved',
        joinedAt: '2026-02-01T09:00:00Z',
        workingHours: {
          workingDays: [0, 1, 2, 3, 4],
          shifts: [
            { start: '11:30', end: '15:00' },
            { start: '16:00', end: '20:30' }
          ],
          slotDurationMinutes: 30,
          breakPeriods: [
            { start: '15:00', end: '16:00', label: 'Consultant Rounds' }
          ]
        }
      }
    ],
    role: 'doctor',
    licenseNumber: 'DEMO-LIC-381044',
    licenseStatus: 'active',
    licenseExpiryDate: '2029-06-30',
    verificationResult: 'VERIFIED',
    doctorApplicationStatus: 'approved',
    status: 'approved',
    isDemo: true,
    rating: 4.8,
    reviewsCount: 94,
    isAvailableForBooking: true,
    email: 'dr.ahmed.elsayed@healthvibe.ai',
    phone: '+201099887766',
    maskedNationalId: '2780918*****14',
    reverificationDueDate: '2028-06-30',
    createdAt: '2026-02-01T08:00:00Z',
    updatedAt: '2026-10-01T12:00:00Z'
  },

  dr_tarek: {
    doctorId: 'dr_tarek',
    name: 'أ.د. طارق محمود',
    nameEn: 'Prof. Dr. Tarek Mahmoud',
    photoUrl: 'https://healthvibe.ai/app/doctors/dr_tarek.webp',
    specialty: 'أستاذ واستشاري أول أمراض الصدر والجهاز التنفسي',
    specialtyEn: 'Professor & Senior Consultant Pulmonologist',
    biography: 'Professor of Pulmonary Medicine with over 25 years of clinical practice. Lead Clinical Director at Nile Chest Care Center and Clinical Pilot Lead for Health Vibe AI.',
    biographyAr: 'أستاذ الأمراض الصدرية بكلية الطب، خبرة إكلينيكية تمتد لأكثر من 25 عاماً. المدير الطبي لمركز النيل للصدر والمسؤول السريري للتجربة الرائدة.',
    languages: ['العربية (Arabic)', 'English'],
    consultationTypes: [
      {
        id: 'in_clinic',
        nameAr: 'كشف استشاري أول بالعيادة',
        nameEn: 'Senior Consultant In-Clinic Examination',
        durationMinutes: 30,
        priceEgp: 600
      },
      {
        id: 'telehealth_video',
        nameAr: 'استشارة فيديو متخصصة',
        nameEn: 'Specialized Pulmonary Telehealth',
        durationMinutes: 20,
        priceEgp: 450
      }
    ],
    clinicMemberships: [
      {
        clinicId: 'clinic_nile_chest',
        clinicName: 'مركز النيل لأمراض الصدر',
        clinicNameEn: 'Nile Chest Care Center',
        address: 'الدقي، الجيزة، مصر',
        status: 'approved',
        joinedAt: '2026-01-01T08:00:00Z',
        workingHours: {
          workingDays: [0, 1, 2, 3, 4],
          shifts: [
            { start: '17:00', end: '21:30' }
          ],
          slotDurationMinutes: 30
        }
      }
    ],
    role: 'doctor',
    licenseNumber: 'DEMO-LIC-199401',
    licenseStatus: 'active',
    licenseExpiryDate: '2030-12-31',
    verificationResult: 'VERIFIED',
    doctorApplicationStatus: 'approved',
    status: 'approved',
    isDemo: true,
    rating: 5.0,
    reviewsCount: 215,
    isAvailableForBooking: true,
    email: 'prof.tarek@nilechest.com',
    phone: '+201009876543',
    maskedNationalId: '2650101*****19',
    reverificationDueDate: '2029-12-31',
    createdAt: '2026-01-01T08:00:00Z',
    updatedAt: '2026-10-01T12:00:00Z'
  }
};

module.exports = {
  DEMO_DOCTOR_SCHEDULES,
  DEMO_DOCTOR_PROFILES
};
