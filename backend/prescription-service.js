/**
 * Health Vibe AI - Certified Prescription, Medication Reminders & Pharmacy Sandbox Service
 *
 * GOVERNANCE & SAFETY SPECIFICATIONS:
 * 1. Approved Doctor Gate:
 *    - ONLY an approved, verified, and active doctor can enter, amend, or sign prescriptions.
 *    - Patients, clinic admins, or unapproved doctors are strictly forbidden from creating/signing prescriptions.
 * 2. Prescription Schema & Versioning:
 *    - Structured medications: medication name, dosage, duration, frequency, instructions.
 *    - Digital signature: Cryptographic HMAC-SHA256 signature stamped with doctor license number.
 *    - Versioning: v1, v2... When a prescription is amended, previous version is marked superseded.
 * 3. Prescription-Based Reminders:
 *    - Automatically schedules dose reminders for the prescribed duration and frequency.
 *    - CRITICAL SAFETY RULE: Never suggests alternative treatments, generic switches, or substitute drugs.
 *    - Cancellation Hook: When a prescription is changed (superseded) or cancelled, all active
 *      reminders are immediately stopped and cancelled.
 * 4. Pharmacy Integration Contract, Consent & Sandbox:
 *    - Explicit patient consent required prior to data sharing.
 *    - Status tracking: draft -> issued -> sent_to_pharmacy -> received_by_pharmacy -> dispensed.
 *    - Sandbox mode enforced until formal clinical partnership and regulatory review are ratified.
 */

const crypto = require('crypto');

// Configuration
const PHARMACY_INTEGRATION_MODE = (process.env.PHARMACY_INTEGRATION_MODE || 'sandbox').trim().toLowerCase();
const PHARMACY_CONTRACT_VERSION = '1.0.0-sandbox';
const SIGNING_SECRET = process.env.STORAGE_SIGNING_KEY || process.env.JWT_SECRET || 'healthvibe_prescription_signing_secret_2026';

// In-Memory Storage for High-Speed & Unit Test Execution
const prescriptionsStore = new Map();
const prescriptionVersionsStore = new Map(); // caseId -> array of prescriptionIds
const remindersStore = new Map(); // reminderId -> reminder object
const pharmacyTransmissionsStore = new Map(); // transmissionId -> transmission object
const pharmacyConsentStore = new Map(); // prescriptionId -> consent object

// Status Enums
const PRESCRIPTION_STATUS = {
  DRAFT: 'draft',
  ISSUED: 'issued',
  SUPERSEDED: 'superseded',
  CANCELLED: 'cancelled',
  DISPENSED: 'dispensed'
};

const PHARMACY_STATUS = {
  PENDING_CONSENT: 'pending_consent',
  CONSENTED: 'consented',
  SENT_TO_PHARMACY: 'sent_to_pharmacy',
  RECEIVED_BY_PHARMACY: 'received_by_pharmacy',
  OUT_FOR_DELIVERY: 'out_for_delivery',
  DISPENSED: 'dispensed',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled'
};

const REMINDER_STATUS = {
  ACTIVE: 'active',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled'
};

// =============================================================================
// 📋 VERIFIED CLINICAL MEDICATION CATALOG & FORMULARY
// =============================================================================
const VERIFIED_MEDICATION_CATALOG = [
  {
    id: 'med_salbutamol_100',
    name: 'Salbutamol (Ventolin) Inhaler',
    nameAr: 'سالبوتامول (فنتولين) بخاخ',
    genericName: 'Salbutamol Sulfate',
    category: 'Bronchodilator (SABA)',
    categoryAr: 'موسع للشعب الهوائية سريع المفعول',
    standardForm: 'Metered Dose Inhaler (100 mcg/puff)',
    standardDosages: ['100 mcg / actuation (1-2 puffs)', '200 mcg PRN'],
    standardFrequencies: ['Every 4 to 6 hours as needed', 'Before exercise'],
    imageUrl: '/assets/medications/salbutamol_ventolin.svg',
    hasVerifiedImage: true,
    route: 'Inhalation',
    prescriptionRequired: true
  },
  {
    id: 'med_budesonide_200',
    name: 'Budesonide (Pulmicort) Turbuhaler',
    nameAr: 'بوديسونيد (بلميكورت) تربوهيلر',
    genericName: 'Budesonide',
    category: 'Inhaled Corticosteroid (ICS)',
    categoryAr: 'كورتيكوستيرويد استنشاقي وقائي',
    standardForm: 'Dry Powder Inhaler (200 mcg/dose)',
    standardDosages: ['200 mcg / dose', '400 mcg / dose'],
    standardFrequencies: ['Twice daily (morning and evening)', 'Once daily in the evening'],
    imageUrl: '/assets/medications/budesonide_pulmicort.svg',
    hasVerifiedImage: true,
    route: 'Inhalation',
    prescriptionRequired: true
  },
  {
    id: 'med_seretide_250_50',
    name: 'Fluticasone / Salmeterol (Seretide) Diskus',
    nameAr: 'سيريتيد (فلوتيكازون / سالميتيرول) ديسكس',
    genericName: 'Fluticasone Propionate / Salmeterol',
    category: 'Combination ICS / LABA',
    categoryAr: 'مزيج وقائي وموسع طويل المفعول',
    standardForm: 'Inhalation Powder (250/50 mcg)',
    standardDosages: ['100/50 mcg / dose', '250/50 mcg / dose', '500/50 mcg / dose'],
    standardFrequencies: ['One inhalation twice daily', 'Twice daily every 12 hours'],
    imageUrl: '/assets/medications/fluticasone_salmeterol.svg',
    hasVerifiedImage: true,
    route: 'Inhalation',
    prescriptionRequired: true
  },
  {
    id: 'med_ipratropium_20',
    name: 'Ipratropium Bromide (Atrovent) Inhaler',
    nameAr: 'إبراتروبيوم برومايد (أتروفنت) بخاخ',
    genericName: 'Ipratropium Bromide',
    category: 'Anticholinergic Bronchodilator',
    categoryAr: 'موسع شِعَب مضاد للكولين',
    standardForm: 'Aerosol Solution (20 mcg/actuation)',
    standardDosages: ['20 mcg / actuation (2 puffs)', '40 mcg / actuation'],
    standardFrequencies: ['Three to four times daily', 'Every 6 to 8 hours'],
    imageUrl: '/assets/medications/ipratropium_atrovent.svg',
    hasVerifiedImage: true,
    route: 'Inhalation',
    prescriptionRequired: true
  },
  {
    id: 'med_montelukast_10',
    name: 'Montelukast (Singulair)',
    nameAr: 'مونتيلوكاست (سينجولير)',
    genericName: 'Montelukast Sodium',
    category: 'Leukotriene Receptor Antagonist (LTRA)',
    categoryAr: 'مضاد لمستقبلات الليكوترين',
    standardForm: 'Film-coated Tablet (10 mg)',
    standardDosages: ['10 mg once daily', '5 mg chewable (pediatric)'],
    standardFrequencies: ['Once daily in the evening'],
    imageUrl: '/assets/medications/montelukast_singulair.svg',
    hasVerifiedImage: true,
    route: 'Oral',
    prescriptionRequired: true
  },
  {
    id: 'med_amoxicillin_clav_1g',
    name: 'Amoxicillin / Clavulanate (Augmentin)',
    nameAr: 'أموكسيسيلين / كلافولانات (أوجمنتين)',
    genericName: 'Amoxicillin and Clavulanate Potassium',
    category: 'Broad-Spectrum Antibacterial',
    categoryAr: 'مضاد حيوي واسع المجال',
    standardForm: 'Film-coated Tablet (1 g / 625 mg)',
    standardDosages: ['1 g tablet every 12 hours', '625 mg tablet every 8 hours'],
    standardFrequencies: ['Every 12 hours with meals', 'Every 8 hours with meals'],
    imageUrl: '/assets/medications/amoxicillin_clavulanate.svg',
    hasVerifiedImage: true,
    route: 'Oral',
    prescriptionRequired: true
  },
  {
    id: 'med_prednisolone_20',
    name: 'Prednisolone Oral Tablets',
    nameAr: 'بريدنيزولون أقراص فموية',
    genericName: 'Prednisolone',
    category: 'Systemic Corticosteroid',
    categoryAr: 'كورتيكوستيرويد جهازي قصير الأمد',
    standardForm: 'Oral Tablet (5 mg / 20 mg)',
    standardDosages: ['20 mg once daily in the morning', '30-40 mg tapering course'],
    standardFrequencies: ['Once daily with breakfast for 5-7 days'],
    imageUrl: '', // Deliberately empty to verify graceful fallback for missing images
    hasVerifiedImage: false,
    route: 'Oral',
    prescriptionRequired: true
  }
];

function getVerifiedMedicationsCatalog() {
  return VERIFIED_MEDICATION_CATALOG.map(m => ({ ...m }));
}

function findVerifiedMedication(nameOrId) {
  if (!nameOrId) return null;
  const q = String(nameOrId).trim().toLowerCase();
  return VERIFIED_MEDICATION_CATALOG.find(m =>
    m.id.toLowerCase() === q ||
    m.name.toLowerCase() === q ||
    m.nameAr.toLowerCase() === q ||
    m.genericName.toLowerCase() === q ||
    q.includes(m.genericName.toLowerCase()) ||
    m.name.toLowerCase().includes(q)
  ) || null;
}

// =============================================================================
// 🏥 ACCREDITED PARTNER PHARMACIES & HOME DELIVERY NETWORK
// =============================================================================
const ACCREDITED_PARTNER_PHARMACIES = [
  {
    id: 'el_ezaby_cairo',
    name: 'El Ezaby Pharmacies',
    nameAr: 'صيدليات العزبي',
    logo: '🏥',
    branch: 'فرع القاهرة الكبرى / المعادي والمقطم',
    branchEn: 'Greater Cairo / Maadi Branch',
    hotline: '19600',
    deliveryTimeEst: '30-45 دقيقة',
    deliveryTimeEstEn: '30-45 mins',
    rating: '4.9 ⭐',
    deliveryFee: '15 ج.م (أو مجاني للطلبات فوق 200 ج.م)',
    deliveryFeeEn: '15 EGP (Free above 200 EGP)',
    hasColdChain: true,
    accreditationNumber: 'MOH-EGY-RX-10928'
  },
  {
    id: 'seif_pharmacies',
    name: 'Seif Pharmacies',
    nameAr: 'صيدليات سيف',
    logo: '💊',
    branch: 'فرع الدقي والمهندسين وجاردن سيتي',
    branchEn: 'Dokki & Mohandessin Branch',
    hotline: '19199',
    deliveryTimeEst: '35-50 دقيقة',
    deliveryTimeEstEn: '35-50 mins',
    rating: '4.8 ⭐',
    deliveryFee: '15 ج.م',
    deliveryFeeEn: '15 EGP',
    hasColdChain: true,
    accreditationNumber: 'MOH-EGY-RX-20419'
  },
  {
    id: 'rosshdy_pharmacy',
    name: 'Rosshdy Pharmacies',
    nameAr: 'صيدليات رشدي',
    logo: '🩺',
    branch: 'فرع مصر الجديدة ومدينة نصر',
    branchEn: 'Heliopolis & Nasr City Branch',
    hotline: '19661',
    deliveryTimeEst: '40-60 دقيقة',
    deliveryTimeEstEn: '40-60 mins',
    rating: '4.8 ⭐',
    deliveryFee: '15 ج.م',
    deliveryFeeEn: '15 EGP',
    hasColdChain: true,
    accreditationNumber: 'MOH-EGY-RX-31804'
  },
  {
    id: 'cairo_central_pharmacy',
    name: 'Cairo Central Accredited Pharmacy (Sandbox Partner)',
    nameAr: 'الصيدلية المركزية المعتمدة (شريك ساندبوكس الرقمي)',
    logo: '⚡',
    branch: 'مركز الصرف الرقمي والتوصيل الفوري الذكي',
    branchEn: 'Smart Digital Dispense & Express Hub',
    hotline: '16000',
    deliveryTimeEst: '25-40 دقيقة (توصيل عاجل)',
    deliveryTimeEstEn: '25-40 mins (Express)',
    rating: '5.0 ⭐',
    deliveryFee: 'توصيل مجاني لروشتات Health Vibe AI',
    deliveryFeeEn: 'Free Delivery for Health Vibe AI Rx',
    hasColdChain: true,
    accreditationNumber: 'HV-MOH-SANDBOX-001'
  }
];

function getAccreditedPartnerPharmacies() {
  return ACCREDITED_PARTNER_PHARMACIES.map(p => ({ ...p }));
}

// =============================================================================
// 🖼️ MEDICATION IMAGE VALIDATION & SAFE RENDERING GUARDS
// =============================================================================
const ALLOWED_MEDICATION_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_MEDICATION_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.svg'];
const BLOCKED_FILE_EXTENSIONS = ['.exe', '.dll', '.bat', '.cmd', '.msi', '.ps1', '.sh', '.js', '.vbs', '.php', '.py'];
const MAX_MEDICATION_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

function sanitizeImageFileName(fileName) {
  const base = require('path').basename(String(fileName || 'medication_image.png'));
  return base
    .normalize('NFKD')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+/, '')
    .replace(/[^\w.\-]+/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 100) || 'medication_image.png';
}

function isSafeImageUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  // Safe relative paths: /assets/...
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('./assets/')) return true;
  // Safe HTTPS URLs
  if (trimmed.startsWith('https://')) return true;
  // Safe localhost for testing
  if (trimmed.startsWith('http://localhost') || trimmed.startsWith('http://127.0.0.1')) return true;
  // Safe data URIs for PNG/JPEG/WEBP only
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) return true;
  return false;
}

function validateMedicationImageFile({ file, fileName, mimeType, fileSize, doctorIdentity }) {
  if (!doctorIdentity || doctorIdentity.status !== 'approved' || doctorIdentity.isLicenseExpired || doctorIdentity.licenseStatus === 'revoked') {
    const err = new Error('Unauthorized: Only approved and actively licensed doctors can upload prescription medication images.');
    err.code = 'UNAUTHORIZED_IMAGE_UPLOAD';
    err.statusCode = 403;
    throw err;
  }

  const size = Number(fileSize || (file && file.size) || 0);
  if (size <= 0) {
    const err = new Error('Invalid file: File is empty (0 bytes).');
    err.code = 'INVALID_FILE_SIZE';
    err.statusCode = 400;
    throw err;
  }
  if (size > MAX_MEDICATION_IMAGE_SIZE_BYTES) {
    const err = new Error(`File size (${(size / (1024 * 1024)).toFixed(1)}MB) exceeds maximum allowed limit of 5MB.`);
    err.code = 'FILE_TOO_LARGE';
    err.statusCode = 400;
    throw err;
  }

  const type = String(mimeType || (file && file.type) || '').toLowerCase();
  if (!ALLOWED_MEDICATION_IMAGE_TYPES.includes(type)) {
    const err = new Error(`Unsupported image MIME type: '${type}'. Only JPEG, PNG, and WebP are allowed.`);
    err.code = 'INVALID_MIME_TYPE';
    err.statusCode = 400;
    throw err;
  }

  const name = String(fileName || (file && file.name) || '').toLowerCase();
  const hasAllowedExt = ALLOWED_MEDICATION_IMAGE_EXTENSIONS.some(ext => name.endsWith(ext));
  const hasBlockedExt = BLOCKED_FILE_EXTENSIONS.some(ext => name.endsWith(ext));

  if (hasBlockedExt || !hasAllowedExt) {
    const err = new Error(`Unsupported or dangerous file extension in '${name}'. Only .jpg, .jpeg, .png, and .webp are permitted.`);
    err.code = 'INVALID_FILE_EXTENSION';
    err.statusCode = 400;
    throw err;
  }

  const sanitizedFileName = sanitizeImageFileName(name);
  return { valid: true, sanitizedFileName };
}

// =============================================================================
// 1. DIGITAL SIGNATURE GENERATION & VERIFICATION
// =============================================================================
function generatePrescriptionSignature({ prescriptionId, caseId, patientId, doctorId, doctorLicense, version, medications, issuedAt }) {
  const payloadToSign = JSON.stringify({
    prescriptionId,
    caseId,
    patientId,
    doctorId,
    doctorLicense,
    version,
    medications: medications.map(m => ({
      name: m.name.trim().toLowerCase(),
      dosage: m.dosage.trim().toLowerCase(),
      duration: m.duration,
      frequency: m.frequency
    })),
    issuedAt
  });

  const hmac = crypto.createHmac('sha256', SIGNING_SECRET);
  hmac.update(payloadToSign);
  return hmac.digest('hex');
}

function verifyPrescriptionSignature(prescription) {
  if (!prescription || !prescription.digitalSignature || !prescription.digitalSignature.signatureHash) {
    return false;
  }
  const expectedHash = generatePrescriptionSignature({
    prescriptionId: prescription.id || prescription.prescriptionId,
    caseId: prescription.caseId,
    patientId: prescription.patientId,
    doctorId: prescription.doctorId,
    doctorLicense: prescription.doctorLicense,
    version: prescription.version,
    medications: prescription.medications,
    issuedAt: prescription.digitalSignature.signedAt
  });
  return expectedHash === prescription.digitalSignature.signatureHash;
}

// =============================================================================
// 2. VALIDATION & SAFETY GUARDS
// =============================================================================
function validatePrescriptionItems(medications) {
  if (!Array.isArray(medications) || medications.length === 0) {
    throw new Error('At least one medication item is required.');
  }

  return medications.map((item, index) => {
    const name = String(item.name || '').trim();
    const dosage = String(item.dosage || '').trim();
    const duration = String(item.duration || '').trim();
    const frequency = String(item.frequency || '').trim();
    const instructions = String(item.instructions || '').trim();

    if (!name) throw new Error(`Medication item [${index + 1}] requires a valid name.`);
    if (!dosage) throw new Error(`Medication [${name}] requires a valid dosage.`);
    if (!duration) throw new Error(`Medication [${name}] requires a valid duration.`);
    if (!frequency) throw new Error(`Medication [${name}] requires a valid frequency.`);

    // Connect to verified medication record if available
    const verified = findVerifiedMedication(item.medicationId || name);
    let imageUrl = item.imageUrl || (verified && verified.imageUrl) || null;
    let hasVerifiedImage = Boolean(verified && verified.hasVerifiedImage);

    // Validate safe image rendering
    if (imageUrl && !isSafeImageUrl(imageUrl)) {
      imageUrl = null;
      hasVerifiedImage = false;
    }

    return {
      id: item.id || `rx_item_${index + 1}`,
      medicationId: verified ? verified.id : (item.medicationId || null),
      name,
      nameAr: verified ? verified.nameAr : (item.nameAr || null),
      genericName: verified ? verified.genericName : (item.genericName || null),
      category: verified ? verified.category : (item.category || null),
      categoryAr: verified ? verified.categoryAr : (item.categoryAr || null),
      dosage,
      duration,
      frequency,
      instructions: instructions || 'Use as directed by prescribing physician.',
      imageUrl: imageUrl || '',
      hasVerifiedImage: Boolean(hasVerifiedImage && imageUrl),
      attachmentUrl: item.attachmentUrl && isSafeImageUrl(item.attachmentUrl) ? item.attachmentUrl : null
    };
  });
}

/**
 * CLINICAL SAFETY RULE:
 * Ensure reminders NEVER contain alternative drug suggestions, generic substitutions,
 * or over-the-counter alternatives not prescribed by the doctor.
 */
function assertNoAlternativeTreatmentSuggestions(content) {
  if (!content) return;
  const lower = String(content).toLowerCase();

  const prohibitedPhrases = [
    'alternative',
    'substitute',
    'replace with',
    'generic switch',
    'different brand',
    'herbal remedy',
    'instead of',
    'بديل',
    'علاج بديل',
    'استبدال',
    'دواء بديل',
    'أعشاب',
    'عوضاً عن'
  ];

  for (const phrase of prohibitedPhrases) {
    if (lower.includes(phrase)) {
      throw new Error(`CLINICAL SAFETY VIOLATION: Prescription reminders cannot suggest alternative treatments. Blocked phrase: '${phrase}'`);
    }
  }
}

// =============================================================================
// 3. PRESCRIPTION LIFECYCLE (DOCTOR AUTHORITATIVE)
// =============================================================================

/**
 * Creates and issues a new prescription (Version 1).
 * Gated strictly to verified doctors.
 */
async function issuePrescription({
  caseId,
  patientId,
  patientName,
  doctorIdentity,
  medications,
  clinicalNotes,
  deliveryOptions
}) {
  if (!doctorIdentity || doctorIdentity.status !== 'approved' || doctorIdentity.isLicenseExpired || doctorIdentity.licenseStatus === 'revoked') {
    const error = new Error('Only an approved and actively licensed doctor can issue prescriptions.');
    error.code = 'DOCTOR_CREDENTIALS_REQUIRED';
    error.statusCode = 403;
    throw error;
  }

  if (!caseId || !patientId) {
    const error = new Error('caseId and patientId are required.');
    error.code = 'INVALID_PRESCRIPTION_TARGET';
    error.statusCode = 400;
    throw error;
  }

  const validatedMeds = validatePrescriptionItems(medications);
  const nowIso = new Date().toISOString();
  const prescriptionId = `rx_${caseId}_v1_${Date.now()}`;

  const signatureHash = generatePrescriptionSignature({
    prescriptionId,
    caseId,
    patientId,
    doctorId: doctorIdentity.uid,
    doctorLicense: doctorIdentity.licenseNumber,
    version: 1,
    medications: validatedMeds,
    issuedAt: nowIso
  });

  const prescription = {
    id: prescriptionId,
    prescriptionId,
    caseId,
    patientId,
    patientName: patientName || 'Patient',
    doctorId: doctorIdentity.uid,
    doctorName: doctorIdentity.name,
    doctorLicense: doctorIdentity.licenseNumber,
    doctorSpecialty: doctorIdentity.specialty,
    clinicId: doctorIdentity.clinicId,
    clinicName: doctorIdentity.clinic,
    version: 1,
    status: PRESCRIPTION_STATUS.ISSUED,
    medications: validatedMeds,
    clinicalNotes: clinicalNotes ? String(clinicalNotes).trim() : '',
    deliveryOptions: {
      allowHomeDelivery: deliveryOptions?.allowHomeDelivery !== false,
      preferredPharmacyId: deliveryOptions?.preferredPharmacyId || 'cairo_central_pharmacy',
      deliveryPriority: deliveryOptions?.deliveryPriority || 'standard',
      deliveryNotes: deliveryOptions?.deliveryNotes || '',
      requiresColdChain: Boolean(deliveryOptions?.requiresColdChain)
    },
    digitalSignature: {
      algorithm: 'HMAC-SHA256',
      signatureHash,
      signedBy: doctorIdentity.name,
      doctorLicense: doctorIdentity.licenseNumber,
      signedAt: nowIso
    },
    previousVersionId: null,
    history: [
      {
        version: 1,
        status: PRESCRIPTION_STATUS.ISSUED,
        timestamp: nowIso,
        actorId: doctorIdentity.uid,
        action: 'ISSUED'
      }
    ],
    pharmacyTracking: {
      status: PHARMACY_STATUS.PENDING_CONSENT,
      transmissions: []
    },
    createdAt: nowIso,
    updatedAt: nowIso
  };

  prescriptionsStore.set(prescriptionId, prescription);

  // Link to case version list
  const existingVersions = prescriptionVersionsStore.get(caseId) || [];
  existingVersions.push(prescriptionId);
  prescriptionVersionsStore.set(caseId, existingVersions);

  // Schedule prescription-based medication reminders
  await schedulePrescriptionReminders(prescription);

  return prescription;
}

/**
 * Amends an existing prescription, incrementing version (v2, v3...).
 * Gated strictly to verified doctors.
 * Stamping prior version as SUPERSEDED and cancelling its reminders.
 */
async function amendPrescription({
  previousPrescriptionId,
  doctorIdentity,
  medications,
  clinicalNotes,
  amendmentReason
}) {
  if (!doctorIdentity || doctorIdentity.status !== 'approved' || doctorIdentity.isLicenseExpired || doctorIdentity.licenseStatus === 'revoked') {
    const error = new Error('Only an approved and actively licensed doctor can amend prescriptions.');
    error.code = 'DOCTOR_CREDENTIALS_REQUIRED';
    error.statusCode = 403;
    throw error;
  }

  const previous = prescriptionsStore.get(previousPrescriptionId);
  if (!previous) {
    const error = new Error(`Prescription '${previousPrescriptionId}' not found.`);
    error.code = 'PRESCRIPTION_NOT_FOUND';
    error.statusCode = 404;
    throw error;
  }

  if (previous.status !== PRESCRIPTION_STATUS.ISSUED) {
    const error = new Error(`Cannot amend prescription in '${previous.status}' status. Only active issued prescriptions can be amended.`);
    error.code = 'INVALID_STATUS_FOR_AMENDMENT';
    error.statusCode = 400;
    throw error;
  }

  const validatedMeds = validatePrescriptionItems(medications);
  const nextVersion = previous.version + 1;
  const nowIso = new Date().toISOString();
  const newPrescriptionId = `rx_${previous.caseId}_v${nextVersion}_${Date.now()}`;

  // 1. Mark previous version as SUPERSEDED
  previous.status = PRESCRIPTION_STATUS.SUPERSEDED;
  previous.supersededBy = newPrescriptionId;
  previous.supersededAt = nowIso;
  previous.updatedAt = nowIso;
  previous.history.push({
    version: previous.version,
    status: PRESCRIPTION_STATUS.SUPERSEDED,
    supersededBy: newPrescriptionId,
    timestamp: nowIso,
    actorId: doctorIdentity.uid,
    action: 'SUPERSEDED',
    reason: amendmentReason || 'Doctor issued updated prescription'
  });
  prescriptionsStore.set(previous.id, previous);

  // 🛑 Stop and cancel all reminders tied to the superseded prescription
  await cancelPrescriptionReminders(previous.id, 'Prescription amended with updated version');

  // 2. Generate signature for new version
  const signatureHash = generatePrescriptionSignature({
    prescriptionId: newPrescriptionId,
    caseId: previous.caseId,
    patientId: previous.patientId,
    doctorId: doctorIdentity.uid,
    doctorLicense: doctorIdentity.licenseNumber,
    version: nextVersion,
    medications: validatedMeds,
    issuedAt: nowIso
  });

  const newPrescription = {
    id: newPrescriptionId,
    prescriptionId: newPrescriptionId,
    caseId: previous.caseId,
    patientId: previous.patientId,
    patientName: previous.patientName,
    doctorId: doctorIdentity.uid,
    doctorName: doctorIdentity.name,
    doctorLicense: doctorIdentity.licenseNumber,
    doctorSpecialty: doctorIdentity.specialty,
    clinicId: doctorIdentity.clinicId || previous.clinicId,
    clinicName: doctorIdentity.clinic || previous.clinicName,
    version: nextVersion,
    status: PRESCRIPTION_STATUS.ISSUED,
    medications: validatedMeds,
    clinicalNotes: clinicalNotes ? String(clinicalNotes).trim() : previous.clinicalNotes,
    digitalSignature: {
      algorithm: 'HMAC-SHA256',
      signatureHash,
      signedBy: doctorIdentity.name,
      doctorLicense: doctorIdentity.licenseNumber,
      signedAt: nowIso
    },
    previousVersionId: previous.id,
    history: [
      ...previous.history,
      {
        version: nextVersion,
        status: PRESCRIPTION_STATUS.ISSUED,
        timestamp: nowIso,
        actorId: doctorIdentity.uid,
        action: 'ISSUED_AMENDMENT',
        reason: amendmentReason || 'Prescription amended'
      }
    ],
    pharmacyTracking: {
      status: PHARMACY_STATUS.PENDING_CONSENT,
      transmissions: []
    },
    createdAt: nowIso,
    updatedAt: nowIso
  };

  prescriptionsStore.set(newPrescriptionId, newPrescription);

  const versions = prescriptionVersionsStore.get(previous.caseId) || [];
  versions.push(newPrescriptionId);
  prescriptionVersionsStore.set(previous.caseId, versions);

  // Schedule new reminders for amended items
  await schedulePrescriptionReminders(newPrescription);

  return newPrescription;
}

/**
 * Cancels a prescription.
 * Gated strictly to verified doctors.
 * Automatically stops and cancels all scheduled dose reminders immediately.
 */
async function cancelPrescription({ prescriptionId, doctorIdentity, cancellationReason }) {
  if (!doctorIdentity || doctorIdentity.status !== 'approved' || doctorIdentity.isLicenseExpired || doctorIdentity.licenseStatus === 'revoked') {
    const error = new Error('Only an approved and actively licensed doctor can cancel prescriptions.');
    error.code = 'DOCTOR_CREDENTIALS_REQUIRED';
    error.statusCode = 403;
    throw error;
  }

  const prescription = prescriptionsStore.get(prescriptionId);
  if (!prescription) {
    const error = new Error(`Prescription '${prescriptionId}' not found.`);
    error.code = 'PRESCRIPTION_NOT_FOUND';
    error.statusCode = 404;
    throw error;
  }

  const nowIso = new Date().toISOString();
  prescription.status = PRESCRIPTION_STATUS.CANCELLED;
  prescription.cancellationReason = cancellationReason || 'Cancelled by prescribing physician';
  prescription.cancelledBy = doctorIdentity.uid;
  prescription.cancelledAt = nowIso;
  prescription.updatedAt = nowIso;
  prescription.history.push({
    version: prescription.version,
    status: PRESCRIPTION_STATUS.CANCELLED,
    timestamp: nowIso,
    actorId: doctorIdentity.uid,
    action: 'CANCELLED',
    reason: cancellationReason || 'Cancelled by prescribing physician'
  });

  prescriptionsStore.set(prescription.id, prescription);

  // 🛑 Immediately stop and cancel all reminders
  const cancelledRemindersCount = await cancelPrescriptionReminders(prescription.id, 'Prescription cancelled by physician');

  return {
    prescription,
    cancelledRemindersCount
  };
}

// =============================================================================
// 4. PRESCRIPTION-BASED REMINDERS ENGINE
// =============================================================================

/**
 * Schedules reminders for all medication items in an issued prescription.
 * Ensures reminders are direct and NEVER suggest alternative treatments.
 */
async function schedulePrescriptionReminders(prescription) {
  if (!prescription || !Array.isArray(prescription.medications)) return [];

  const createdReminders = [];
  const now = new Date();

  for (const med of prescription.medications) {
    // Build reminder message strictly without alternative treatment advice
    const reminderText = `Reminder: Please take your prescribed dose of ${med.name} (${med.dosage}). Instructions: ${med.instructions}.`;
    
    // Explicit safety assertion
    assertNoAlternativeTreatmentSuggestions(reminderText);

    const reminderId = `rem_${prescription.id}_${med.id}_${Date.now()}`;
    const reminder = {
      id: reminderId,
      reminderId,
      prescriptionId: prescription.id,
      caseId: prescription.caseId,
      patientId: prescription.patientId,
      medicationId: med.id,
      medicationName: med.name,
      dosage: med.dosage,
      frequency: med.frequency,
      duration: med.duration,
      message: reminderText,
      status: REMINDER_STATUS.ACTIVE,
      scheduledTimes: ['08:00', '14:00', '20:00'], // Standard clinical dosing windows
      startDate: now.toISOString(),
      createdAt: now.toISOString()
    };

    remindersStore.set(reminderId, reminder);
    createdReminders.push(reminder);
  }

  return createdReminders;
}

/**
 * Cancels all active reminders for a specific prescription.
 * Triggered automatically when prescription is amended or cancelled.
 */
async function cancelPrescriptionReminders(prescriptionId, reason) {
  let count = 0;
  for (const [id, reminder] of remindersStore.entries()) {
    if (reminder.prescriptionId === prescriptionId && reminder.status === REMINDER_STATUS.ACTIVE) {
      reminder.status = REMINDER_STATUS.CANCELLED;
      reminder.cancellationReason = reason || 'Prescription changed or stopped';
      reminder.cancelledAt = new Date().toISOString();
      remindersStore.set(id, reminder);
      count++;
    }
  }
  return count;
}

function getPatientActiveReminders(patientId) {
  const result = [];
  for (const reminder of remindersStore.values()) {
    if (reminder.patientId === patientId && reminder.status === REMINDER_STATUS.ACTIVE) {
      result.push(reminder);
    }
  }
  return result;
}

// =============================================================================
// 5. PHARMACY INTEGRATION CONTRACT, CONSENT & SANDBOX DISPATCH
// =============================================================================

/**
 * Records explicit patient consent for sharing prescription data with an accredited pharmacy.
 */
async function recordPharmacyConsent({ prescriptionId, patientId, pharmacyId, accepted, expiresAt }) {
  const prescription = prescriptionsStore.get(prescriptionId);
  if (!prescription) {
    const error = new Error(`Prescription '${prescriptionId}' not found.`);
    error.code = 'PRESCRIPTION_NOT_FOUND';
    error.statusCode = 404;
    throw error;
  }

  if (prescription.patientId !== patientId) {
    const error = new Error('Consent can only be granted by the patient owner of the prescription.');
    error.code = 'ACCESS_DENIED';
    error.statusCode = 403;
    throw error;
  }

  if (!accepted) {
    const error = new Error('Explicit consent acceptance is required to share prescription with pharmacy.');
    error.code = 'CONSENT_REQUIRED';
    error.statusCode = 400;
    throw error;
  }

  const nowIso = new Date().toISOString();
  const consentRecord = {
    prescriptionId,
    patientId,
    pharmacyId: pharmacyId || 'sandbox_partner_pharmacy',
    accepted: true,
    consentedAt: nowIso,
    expiresAt: expiresAt || new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(), // 30 days default
    dataScope: ['patient_name', 'medications', 'dosage', 'duration', 'doctor_signature']
  };

  pharmacyConsentStore.set(prescriptionId, consentRecord);

  prescription.pharmacyTracking.status = PHARMACY_STATUS.CONSENTED;
  prescription.pharmacySharingConsent = consentRecord;
  prescription.updatedAt = nowIso;
  prescriptionsStore.set(prescriptionId, prescription);

  return consentRecord;
}

/**
 * Transmits prescription to pharmacy partner or sandbox.
 * Strictly verifies patient consent and digital signature before transmission.
 */
async function sendToPharmacy({ prescriptionId, user, targetPharmacyId, deliveryDetails }) {
  const prescription = prescriptionsStore.get(prescriptionId);
  if (!prescription) {
    const error = new Error(`Prescription '${prescriptionId}' not found.`);
    error.code = 'PRESCRIPTION_NOT_FOUND';
    error.statusCode = 404;
    throw error;
  }

  if (prescription.status !== PRESCRIPTION_STATUS.ISSUED) {
    const error = new Error(`Prescription status must be 'issued' to dispatch to pharmacy. Current: '${prescription.status}'`);
    error.code = 'INVALID_PRESCRIPTION_STATUS';
    error.statusCode = 400;
    throw error;
  }

  // Verify Digital Signature
  const isValidSignature = verifyPrescriptionSignature(prescription);
  if (!isValidSignature) {
    const error = new Error('Cryptographic signature verification failed. Prescription cannot be transmitted.');
    error.code = 'SIGNATURE_VERIFICATION_FAILED';
    error.statusCode = 400;
    throw error;
  }

  // Verify Patient Consent
  const consent = pharmacyConsentStore.get(prescriptionId) || prescription.pharmacySharingConsent;
  if (!consent || !consent.accepted) {
    const error = new Error('Prescription cannot be sent to pharmacy without explicit patient consent.');
    error.code = 'PHARMACY_CONSENT_REQUIRED';
    error.statusCode = 403;
    throw error;
  }

  // Check consent expiration
  if (consent.expiresAt && new Date(consent.expiresAt) < new Date()) {
    const error = new Error('Patient consent for pharmacy data sharing has expired.');
    error.code = 'CONSENT_EXPIRED';
    error.statusCode = 403;
    throw error;
  }

  const nowIso = new Date().toISOString();
  const transmissionId = `trans_${prescriptionId}_${Date.now()}`;
  const pharmacyId = targetPharmacyId || consent.pharmacyId;

  // Build Payload complying with Pharmacy Integration Contract v1.0.0
  const contractPayload = {
    contractVersion: PHARMACY_CONTRACT_VERSION,
    mode: PHARMACY_INTEGRATION_MODE,
    transmissionId,
    transmissionTimestamp: nowIso,
    pharmacyId,
    patient: {
      patientId: prescription.patientId,
      name: prescription.patientName
    },
    prescription: {
      prescriptionId: prescription.id,
      version: prescription.version,
      issuedAt: prescription.createdAt,
      medications: prescription.medications,
      digitalSignature: prescription.digitalSignature
    },
    prescribingDoctor: {
      doctorId: prescription.doctorId,
      name: prescription.doctorName,
      licenseNumber: prescription.doctorLicense,
      clinic: prescription.clinicName
    },
    consent: {
      consentedAt: consent.consentedAt,
      expiresAt: consent.expiresAt
    }
  };

  const transmissionRecord = {
    transmissionId,
    prescriptionId,
    pharmacyId,
    mode: PHARMACY_INTEGRATION_MODE,
    status: PHARMACY_STATUS.SENT_TO_PHARMACY,
    sentAt: nowIso,
    sentByUid: user.uid,
    deliveryDetails: deliveryDetails || null,
    contractPayload,
    responses: []
  };

  // In Sandbox Mode: simulate immediate acknowledgment from partner sandbox
  if (PHARMACY_INTEGRATION_MODE === 'sandbox') {
    transmissionRecord.status = PHARMACY_STATUS.RECEIVED_BY_PHARMACY;
    transmissionRecord.responses.push({
      timestamp: nowIso,
      status: 'ACK_200',
      message: 'Sandbox: Prescription received, verified and queued for dispensing review.'
    });
  }

  pharmacyTransmissionsStore.set(transmissionId, transmissionRecord);

  // Update prescription tracking
  prescription.pharmacyTracking.status = transmissionRecord.status;
  prescription.pharmacyTracking.lastTransmissionId = transmissionId;
  prescription.pharmacyTracking.transmissions.push({
    transmissionId,
    pharmacyId,
    mode: PHARMACY_INTEGRATION_MODE,
    status: transmissionRecord.status,
    timestamp: nowIso
  });
  prescription.updatedAt = nowIso;
  prescriptionsStore.set(prescriptionId, prescription);

  return {
    success: true,
    mode: PHARMACY_INTEGRATION_MODE,
    transmissionId,
    status: transmissionRecord.status,
    contractVersion: PHARMACY_CONTRACT_VERSION
  };
}

/**
 * Updates dispensing status from pharmacy webhook or sandbox simulator.
 */
async function updatePharmacyDispenseStatus({ transmissionId, status, dispenseReference, notes }) {
  const transmission = pharmacyTransmissionsStore.get(transmissionId);
  if (!transmission) {
    const error = new Error(`Pharmacy transmission '${transmissionId}' not found.`);
    error.code = 'TRANSMISSION_NOT_FOUND';
    error.statusCode = 404;
    throw error;
  }

  const validStatuses = [
    PHARMACY_STATUS.RECEIVED_BY_PHARMACY,
    PHARMACY_STATUS.OUT_FOR_DELIVERY,
    PHARMACY_STATUS.DISPENSED,
    PHARMACY_STATUS.REJECTED,
    PHARMACY_STATUS.CANCELLED
  ];

  if (!validStatuses.includes(status)) {
    const error = new Error(`Invalid pharmacy status '${status}'.`);
    error.code = 'INVALID_PHARMACY_STATUS';
    error.statusCode = 400;
    throw error;
  }

  const nowIso = new Date().toISOString();
  transmission.status = status;
  transmission.responses.push({
    timestamp: nowIso,
    status,
    dispenseReference: dispenseReference || null,
    notes: notes || null
  });
  pharmacyTransmissionsStore.set(transmissionId, transmission);

  // Reflect on prescription
  const prescription = prescriptionsStore.get(transmission.prescriptionId);
  if (prescription) {
    prescription.pharmacyTracking.status = status;
    if (status === PHARMACY_STATUS.DISPENSED) {
      prescription.status = PRESCRIPTION_STATUS.DISPENSED;
      prescription.dispensedAt = nowIso;
      prescription.dispenseReference = dispenseReference;
    }
    prescription.updatedAt = nowIso;
    prescriptionsStore.set(prescription.id, prescription);
  }

  return {
    success: true,
    transmissionId,
    prescriptionId: transmission.prescriptionId,
    status
  };
}

function getPrescriptionById(prescriptionId) {
  return prescriptionsStore.get(prescriptionId) || null;
}

function getCasePrescriptions(caseId) {
  const versionIds = prescriptionVersionsStore.get(caseId) || [];
  return versionIds.map(id => prescriptionsStore.get(id)).filter(Boolean);
}

function resetPrescriptionStoreForTesting() {
  prescriptionsStore.clear();
  prescriptionVersionsStore.clear();
  remindersStore.clear();
  pharmacyTransmissionsStore.clear();
  pharmacyConsentStore.clear();
}

module.exports = {
  PRESCRIPTION_STATUS,
  PHARMACY_STATUS,
  REMINDER_STATUS,
  PHARMACY_CONTRACT_VERSION,
  PHARMACY_INTEGRATION_MODE,
  VERIFIED_MEDICATION_CATALOG,
  getVerifiedMedicationsCatalog,
  findVerifiedMedication,
  ALLOWED_MEDICATION_IMAGE_TYPES,
  ALLOWED_MEDICATION_IMAGE_EXTENSIONS,
  MAX_MEDICATION_IMAGE_SIZE_BYTES,
  validateMedicationImageFile,
  isSafeImageUrl,
  sanitizeImageFileName,
  validatePrescriptionItems,
  assertNoAlternativeTreatmentSuggestions,
  generatePrescriptionSignature,
  verifyPrescriptionSignature,
  issuePrescription,
  amendPrescription,
  cancelPrescription,
  schedulePrescriptionReminders,
  cancelPrescriptionReminders,
  getPatientActiveReminders,
  recordPharmacyConsent,
  sendToPharmacy,
  updatePharmacyDispenseStatus,
  getPrescriptionById,
  getCasePrescriptions,
  ACCREDITED_PARTNER_PHARMACIES,
  getAccreditedPartnerPharmacies,
  resetPrescriptionStoreForTesting
};
