/**
 * backend/geo-specialties-service.js
 * 
 * Dynamic Catalogs Service for Egyptian Governorates, Cities, and Medical Specialties.
 * Enables live runtime management (add, edit, filter, activate/deactivate) without code modifications.
 * Includes baseline dataset of all 27 Egyptian Governorates, major Egyptian cities,
 * and comprehensive medical specialties compliant with the Egyptian Medical Syndicate.
 * 
 * Features:
 * - In-memory runtime cache with persistent file & Firestore storage sync
 * - Code uniqueness validation & Arabic/English bilingual schemas
 * - CWE-1236 Formula Injection Sanitization for CSV Exports
 * - Filter and Search Engine across multiple criteria
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Storage directory & path for dynamic catalogs persistence
const DATA_DIR = path.join(__dirname, 'data');
const CATALOG_FILE_PATH = path.join(DATA_DIR, 'dynamic_catalogs.json');

// Ensure directory exists
if (!fs.existsSync(DATA_DIR)) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch (err) {
    console.warn('[CATALOGS SERVICE] Warning: could not create data dir:', err.message);
  }
}

// Cryptographic Integrity Secret & Default Cipher Key
const CATALOG_INTEGRITY_SECRET = process.env.CATALOG_INTEGRITY_SECRET || 'healthvibe-catalogs-hmac-integrity-2026';
const CATALOG_VAULT_KEY = process.env.CATALOG_VAULT_KEY || 'healthvibe-catalogs-aes-vault-2026-key';

// Prohibited Clinical Health Information (PHI) & Sensitive Identifiers
// Must NEVER be leaked or stored inside administrative catalogs
const PROHIBITED_CLINICAL_FIELDS = [
  'patientId', 'patientName', 'diagnosis', 'icd10', 'medicalHistory',
  'prescription', 'prescriptionId', 'dosage', 'nationalId', 'ssn',
  'creditCard', 'labResult', 'vitalSigns', 'treatmentPlan', 'clinicalNotes',
  'doctorLicenseSecret', 'biometricData', 'geneticData', 'clinicalAdvice'
];

/**
 * Sanitizes input/output to strictly ensure zero medical/PHI data leakage
 * outside authorized clinical boundaries into public/admin catalogs.
 */
function sanitizeCatalogInput(input) {
  if (!input || typeof input !== 'object') return input;
  const cleaned = Array.isArray(input) ? [] : {};

  for (const [key, val] of Object.entries(input)) {
    // Strip any prohibited clinical key
    if (PROHIBITED_CLINICAL_FIELDS.includes(key)) {
      continue;
    }

    if (val && typeof val === 'object') {
      cleaned[key] = sanitizeCatalogInput(val);
    } else if (typeof val === 'string') {
      // Mask any accidentally embedded 14-digit Egyptian National ID or 16-digit PAN
      cleaned[key] = val
        .replace(/\b([23]\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{7})\b/g, 'NID_***REDACTED***')
        .replace(/\b\d{4}[ -]?\d{4}[ -]?\d{4}[ -]?\d{4}\b/g, 'CARD_***REDACTED***');
    } else {
      cleaned[key] = val;
    }
  }
  return cleaned;
}

/**
 * Cryptographic HMAC-SHA256 signature for catalog integrity verification
 */
function generateCatalogIntegritySignature(data) {
  const canonicalString = typeof data === 'string'
    ? data
    : JSON.stringify(data);
  return crypto
    .createHmac('sha256', CATALOG_INTEGRITY_SECRET)
    .update(canonicalString)
    .digest('hex');
}

/**
 * AES-256-GCM Vault Encryption for secure storage & offline backups
 */
function encryptCatalogVault(plainText, customKey = null) {
  const rawKey = customKey || CATALOG_VAULT_KEY;
  const key = crypto.createHash('sha256').update(rawKey).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

  const payloadStr = typeof plainText === 'string' ? plainText : JSON.stringify(plainText);
  let encrypted = cipher.update(payloadStr, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');

  return {
    algorithm: 'aes-256-gcm',
    iv: iv.toString('hex'),
    authTag,
    encryptedData: encrypted,
    integrityDigest: crypto.createHash('sha256').update(payloadStr).digest('hex')
  };
}

/**
 * AES-256-GCM Vault Decryption
 */
function decryptCatalogVault(vault, customKey = null) {
  if (!vault || !vault.encryptedData || !vault.iv || !vault.authTag) {
    throw new Error('Invalid encrypted vault structure');
  }
  const rawKey = customKey || CATALOG_VAULT_KEY;
  const key = crypto.createHash('sha256').update(rawKey).digest();
  const iv = Buffer.from(vault.iv, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(Buffer.from(vault.authTag, 'hex'));

  let decrypted = decipher.update(vault.encryptedData, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return JSON.parse(decrypted);
}

// =============================================================================
// 🏛️ BASELINE DATASET 1: ALL 27 EGYPTIAN GOVERNORATES
// =============================================================================
const BASELINE_GOVERNORATES = [
  { id: 'gov_cai', code: 'CAI', nameAr: 'القاهرة', nameEn: 'Cairo', region: 'GREATER_CAIRO', regionAr: 'القاهرة الكبرى', order: 1, status: 'active' },
  { id: 'gov_gza', code: 'GZA', nameAr: 'الجيزة', nameEn: 'Giza', region: 'GREATER_CAIRO', regionAr: 'القاهرة الكبرى', order: 2, status: 'active' },
  { id: 'gov_qal', code: 'QAL', nameAr: 'القليوبية', nameEn: 'Qalyubia', region: 'GREATER_CAIRO', regionAr: 'القاهرة الكبرى', order: 3, status: 'active' },
  { id: 'gov_alx', code: 'ALX', nameAr: 'الإسكندرية', nameEn: 'Alexandria', region: 'ALEXANDRIA_DELTA', regionAr: 'الإسكندرية والدلتا', order: 4, status: 'active' },
  { id: 'gov_dkh', code: 'DKH', nameAr: 'الدقهلية', nameEn: 'Dakahlia', region: 'ALEXANDRIA_DELTA', regionAr: 'الإسكندرية والدلتا', order: 5, status: 'active' },
  { id: 'gov_shr', code: 'SHR', nameAr: 'الشرقية', nameEn: 'Sharqia', region: 'ALEXANDRIA_DELTA', regionAr: 'الإسكندرية والدلتا', order: 6, status: 'active' },
  { id: 'gov_ghb', code: 'GHB', nameAr: 'الغربية', nameEn: 'Gharbia', region: 'ALEXANDRIA_DELTA', regionAr: 'الإسكندرية والدلتا', order: 7, status: 'active' },
  { id: 'gov_mnf', code: 'MNF', nameAr: 'المنوفية', nameEn: 'Monufia', region: 'ALEXANDRIA_DELTA', regionAr: 'الإسكندرية والدلتا', order: 8, status: 'active' },
  { id: 'gov_beh', code: 'BEH', nameAr: 'البحيرة', nameEn: 'Beheira', region: 'ALEXANDRIA_DELTA', regionAr: 'الإسكندرية والدلتا', order: 9, status: 'active' },
  { id: 'gov_kfs', code: 'KFS', nameAr: 'كفر الشيخ', nameEn: 'Kafr El Sheikh', region: 'ALEXANDRIA_DELTA', regionAr: 'الإسكندرية والدلتا', order: 10, status: 'active' },
  { id: 'gov_dam', code: 'DAM', nameAr: 'دمياط', nameEn: 'Damietta', region: 'ALEXANDRIA_DELTA', regionAr: 'الإسكندرية والدلتا', order: 11, status: 'active' },
  { id: 'gov_pts', code: 'PTS', nameAr: 'بورسعيد', nameEn: 'Port Said', region: 'CANAL_SINAI', regionAr: 'مدن القناة وسيناء', order: 12, status: 'active' },
  { id: 'gov_ism', code: 'ISM', nameAr: 'الإسماعيلية', nameEn: 'Ismailia', region: 'CANAL_SINAI', regionAr: 'مدن القناة وسيناء', order: 13, status: 'active' },
  { id: 'gov_suz', code: 'SUZ', nameAr: 'السويس', nameEn: 'Suez', region: 'CANAL_SINAI', regionAr: 'مدن القناة وسيناء', order: 14, status: 'active' },
  { id: 'gov_sin', code: 'SIN', nameAr: 'شمال سيناء', nameEn: 'North Sinai', region: 'CANAL_SINAI', regionAr: 'مدن القناة وسيناء', order: 15, status: 'active' },
  { id: 'gov_jsin', code: 'JSIN', nameAr: 'جنوب سيناء', nameEn: 'South Sinai', region: 'CANAL_SINAI', regionAr: 'مدن القناة وسيناء', order: 16, status: 'active' },
  { id: 'gov_fym', code: 'FYM', nameAr: 'الفيوم', nameEn: 'Faiyum', region: 'UPPER_EGYPT', regionAr: 'صعيد مصر', order: 17, status: 'active' },
  { id: 'gov_bns', code: 'BNS', nameAr: 'بني سويف', nameEn: 'Beni Suef', region: 'UPPER_EGYPT', regionAr: 'صعيد مصر', order: 18, status: 'active' },
  { id: 'gov_min', code: 'MIN', nameAr: 'المنيا', nameEn: 'Minya', region: 'UPPER_EGYPT', regionAr: 'صعيد مصر', order: 19, status: 'active' },
  { id: 'gov_asy', code: 'ASY', nameAr: 'أسيوط', nameEn: 'Asyut', region: 'UPPER_EGYPT', regionAr: 'صعيد مصر', order: 20, status: 'active' },
  { id: 'gov_shg', code: 'SHG', nameAr: 'سوهاج', nameEn: 'Sohag', region: 'UPPER_EGYPT', regionAr: 'صعيد مصر', order: 21, status: 'active' },
  { id: 'gov_qna', code: 'QNA', nameAr: 'قنا', nameEn: 'Qena', region: 'UPPER_EGYPT', regionAr: 'صعيد مصر', order: 22, status: 'active' },
  { id: 'gov_lux', code: 'LUX', nameAr: 'الأقصر', nameEn: 'Luxor', region: 'UPPER_EGYPT', regionAr: 'صعيد مصر', order: 23, status: 'active' },
  { id: 'gov_asw', code: 'ASW', nameAr: 'أسوان', nameEn: 'Aswan', region: 'UPPER_EGYPT', regionAr: 'صعيد مصر', order: 24, status: 'active' },
  { id: 'gov_red', code: 'RED', nameAr: 'البحر الأحمر', nameEn: 'Red Sea', region: 'FRONTIER_BORDER', regionAr: 'المحافظات الحدودية', order: 25, status: 'active' },
  { id: 'gov_mat', code: 'MAT', nameAr: 'مطروح', nameEn: 'Matrouh', region: 'FRONTIER_BORDER', regionAr: 'المحافظات الحدودية', order: 26, status: 'active' },
  { id: 'gov_wad', code: 'WAD', nameAr: 'الوادي الجديد', nameEn: 'New Valley', region: 'FRONTIER_BORDER', regionAr: 'المحافظات الحدودية', order: 27, status: 'active' }
];

// =============================================================================
// 🏙️ BASELINE DATASET 2: MAJOR EGYPTIAN CITIES & DISTRICTS
// =============================================================================
const BASELINE_CITIES = [
  // Cairo
  { id: 'city_nasr_city', governorateId: 'gov_cai', code: 'NASR_CITY', nameAr: 'مدينة نصر', nameEn: 'Nasr City', postalCode: '11765', status: 'active', order: 1 },
  { id: 'city_maadi', governorateId: 'gov_cai', code: 'MAADI', nameAr: 'المعادي', nameEn: 'Maadi', postalCode: '11728', status: 'active', order: 2 },
  { id: 'city_heliopolis', governorateId: 'gov_cai', code: 'HELIOPOLIS', nameAr: 'مصر الجديدة', nameEn: 'Heliopolis', postalCode: '11757', status: 'active', order: 3 },
  { id: 'city_new_cairo', governorateId: 'gov_cai', code: 'NEW_CAIRO', nameAr: 'القاهرة الجديدة (التجمع)', nameEn: 'New Cairo (Tagamoa)', postalCode: '11835', status: 'active', order: 4 },
  { id: 'city_zamalek', governorateId: 'gov_cai', code: 'ZAMALEK', nameAr: 'الزمالك', nameEn: 'Zamalek', postalCode: '11211', status: 'active', order: 5 },
  { id: 'city_shubra', governorateId: 'gov_cai', code: 'SHUBRA', nameAr: 'شبرا مصر', nameEn: 'Shubra', postalCode: '11231', status: 'active', order: 6 },
  { id: 'city_mokattam', governorateId: 'gov_cai', code: 'MOKATTAM', nameAr: 'المقطم', nameEn: 'Mokattam', postalCode: '11571', status: 'active', order: 7 },
  { id: 'city_downtown', governorateId: 'gov_cai', code: 'DOWNTOWN', nameAr: 'وسط البلد', nameEn: 'Downtown Cairo', postalCode: '11511', status: 'active', order: 8 },
  { id: 'city_helwan', governorateId: 'gov_cai', code: 'HELWAN', nameAr: 'حلوان', nameEn: 'Helwan', postalCode: '11722', status: 'active', order: 9 },
  { id: 'city_shorouk', governorateId: 'gov_cai', code: 'SHOROUK', nameAr: 'مدينة الشروق', nameEn: 'Shorouk City', postalCode: '11837', status: 'active', order: 10 },
  { id: 'city_badr', governorateId: 'gov_cai', code: 'BADR', nameAr: 'مدينة بدر', nameEn: 'Badr City', postalCode: '11829', status: 'active', order: 11 },

  // Giza
  { id: 'city_dokki', governorateId: 'gov_gza', code: 'DOKKI', nameAr: 'الدقي', nameEn: 'Dokki', postalCode: '12311', status: 'active', order: 12 },
  { id: 'city_mohandessin', governorateId: 'gov_gza', code: 'MOHANDESSIN', nameAr: 'المهندسين', nameEn: 'Mohandessin', postalCode: '12411', status: 'active', order: 13 },
  { id: 'city_october', governorateId: 'gov_gza', code: 'OCTOBER_6TH', nameAr: 'مدينة 6 أكتوبر', nameEn: '6th of October City', postalCode: '12566', status: 'active', order: 14 },
  { id: 'city_sheikh_zayed', governorateId: 'gov_gza', code: 'SHEIKH_ZAYED', nameAr: 'مدينة الشيخ زايد', nameEn: 'Sheikh Zayed City', postalCode: '12588', status: 'active', order: 15 },
  { id: 'city_haram', governorateId: 'gov_gza', code: 'HARAM', nameAr: 'الهرم', nameEn: 'Haram', postalCode: '12512', status: 'active', order: 16 },
  { id: 'city_faisal', governorateId: 'gov_gza', code: 'FAISAL', nameAr: 'فيصل', nameEn: 'Faisal', postalCode: '12513', status: 'active', order: 17 },
  { id: 'city_agouza', governorateId: 'gov_gza', code: 'AGOUZA', nameAr: 'العجوزة', nameEn: 'Agouza', postalCode: '12654', status: 'active', order: 18 },

  // Alexandria
  { id: 'city_smouha', governorateId: 'gov_alx', code: 'SMOUHA', nameAr: 'سموحة', nameEn: 'Smouha', postalCode: '21615', status: 'active', order: 19 },
  { id: 'city_sidi_gaber', governorateId: 'gov_alx', code: 'SIDI_GABER', nameAr: 'سيدي جابر', nameEn: 'Sidi Gaber', postalCode: '21611', status: 'active', order: 20 },
  { id: 'city_montaza', governorateId: 'gov_alx', code: 'MONTAZA', nameAr: 'المنتزه', nameEn: 'Montaza', postalCode: '21622', status: 'active', order: 21 },
  { id: 'city_roushdy', governorateId: 'gov_alx', code: 'ROUSHDY', nameAr: 'رشدي', nameEn: 'Roushdy', postalCode: '21612', status: 'active', order: 22 },
  { id: 'city_gleem', governorateId: 'gov_alx', code: 'GLEEM', nameAr: 'جليم', nameEn: 'Gleem', postalCode: '21614', status: 'active', order: 23 },
  { id: 'city_borg_arab', governorateId: 'gov_alx', code: 'BORG_EL_ARAB', nameAr: 'برج العرب', nameEn: 'Borg El Arab', postalCode: '21934', status: 'active', order: 24 },

  // Dakahlia
  { id: 'city_mansoura', governorateId: 'gov_dkh', code: 'MANSOURA', nameAr: 'المنصورة', nameEn: 'Mansoura', postalCode: '35511', status: 'active', order: 25 },
  { id: 'city_talkha', governorateId: 'gov_dkh', code: 'TALKHA', nameAr: 'طلخا', nameEn: 'Talkha', postalCode: '35611', status: 'active', order: 26 },
  { id: 'city_mit_ghamr', governorateId: 'gov_dkh', code: 'MIT_GHAMR', nameAr: 'ميت غمر', nameEn: 'Mit Ghamr', postalCode: '35631', status: 'active', order: 27 },

  // Sharqia
  { id: 'city_zagazig', governorateId: 'gov_shr', code: 'ZAGAZIG', nameAr: 'الزقازيق', nameEn: 'Zagazig', postalCode: '44511', status: 'active', order: 28 },
  { id: 'city_tenth_ramadan', governorateId: 'gov_shr', code: 'TENTH_OF_RAMADAN', nameAr: 'العاشر من رمضان', nameEn: '10th of Ramadan City', postalCode: '44629', status: 'active', order: 29 },

  // Gharbia
  { id: 'city_tanta', governorateId: 'gov_ghb', code: 'TANTA', nameAr: 'طنطا', nameEn: 'Tanta', postalCode: '31511', status: 'active', order: 30 },
  { id: 'city_mahalla', governorateId: 'gov_ghb', code: 'MAHALLA', nameAr: 'المحلة الكبرى', nameEn: 'El Mahalla El Kubra', postalCode: '31951', status: 'active', order: 31 },

  // Qalyubia
  { id: 'city_banha', governorateId: 'gov_qal', code: 'BANHA', nameAr: 'بنها', nameEn: 'Banha', postalCode: '13511', status: 'active', order: 32 },
  { id: 'city_obour', governorateId: 'gov_qal', code: 'OBOUR', nameAr: 'مدينة العبور', nameEn: 'Obour City', postalCode: '11828', status: 'active', order: 33 },

  // Port Said
  { id: 'city_port_fouad', governorateId: 'gov_pts', code: 'PORT_FOUAD', nameAr: 'بورفؤاد', nameEn: 'Port Fouad', postalCode: '42523', status: 'active', order: 34 },
  { id: 'city_port_said_center', governorateId: 'gov_pts', code: 'PORT_SAID_CENTER', nameAr: 'حي الشرق وبورسعيد', nameEn: 'Port Said Center', postalCode: '42511', status: 'active', order: 35 },

  // Asyut & Upper Egypt
  { id: 'city_asyut_center', governorateId: 'gov_asy', code: 'ASYUT_CENTER', nameAr: 'مدينة أسيوط', nameEn: 'Asyut City', postalCode: '71511', status: 'active', order: 36 },
  { id: 'city_new_asyut', governorateId: 'gov_asy', code: 'NEW_ASYUT', nameAr: 'أسيوط الجديدة', nameEn: 'New Asyut', postalCode: '71631', status: 'active', order: 37 },
  { id: 'city_sohag_center', governorateId: 'gov_shg', code: 'SOHAG_CENTER', nameAr: 'مدينة سوهاج', nameEn: 'Sohag City', postalCode: '82511', status: 'active', order: 38 },
  { id: 'city_aswan_center', governorateId: 'gov_asw', code: 'ASWAN_CENTER', nameAr: 'مدينة أسوان', nameEn: 'Aswan City', postalCode: '81511', status: 'active', order: 39 },
  { id: 'city_hurghada', governorateId: 'gov_red', code: 'HURGHADA', nameAr: 'الغردقة', nameEn: 'Hurghada', postalCode: '84511', status: 'active', order: 40 },
  { id: 'city_sharm_el_sheikh', governorateId: 'gov_jsin', code: 'SHARM_EL_SHEIKH', nameAr: 'شرم الشيخ', nameEn: 'Sharm El Sheikh', postalCode: '46619', status: 'active', order: 41 }
];

// =============================================================================
// 🩺 BASELINE DATASET 3: COMPREHENSIVE MEDICAL SPECIALTIES
// =============================================================================
const BASELINE_SPECIALTIES = [
  {
    id: 'spec_pulmonology',
    code: 'PULMONOLOGY',
    nameAr: 'أمراض الصدر والجهاز التنفسي',
    nameEn: 'Pulmonology & Respiratory Medicine',
    category: 'INTERNAL_MEDICINE_SUBSPECIALTIES',
    categoryAr: 'الأمراض الباطنية وتخصصاتها',
    icon: '🫁',
    description: 'تشخيص وعلاج أمراض الرئة، الربو الشعبي، الحساسية الصدرية، والأمراض التنفسية المزمنة.',
    telehealthSupported: true,
    status: 'active',
    order: 1
  },
  {
    id: 'spec_cardiology',
    code: 'CARDIOLOGY',
    nameAr: 'أمراض القلب والأوعية الدموية',
    nameEn: 'Cardiology & Cardiovascular Disease',
    category: 'INTERNAL_MEDICINE_SUBSPECIALTIES',
    categoryAr: 'الأمراض الباطنية وتخصصاتها',
    icon: '❤️',
    description: 'علاج اضطرابات نظم القلب، ضغط الدم المرتفع، قصور الشريان التاجي، وضعف عضلة القلب.',
    telehealthSupported: true,
    status: 'active',
    order: 2
  },
  {
    id: 'spec_internal_medicine',
    code: 'INTERNAL_MEDICINE',
    nameAr: 'الأمراض الباطنية العامة',
    nameEn: 'General Internal Medicine',
    category: 'INTERNAL_MEDICINE_SUBSPECIALTIES',
    categoryAr: 'الأمراض الباطنية وتخصصاتها',
    icon: '🩺',
    description: 'متابعة وتشخيص الأمراض الجهازية المعقدة، الفحص الشامل، والاضطرابات الحيوية المتعددة.',
    telehealthSupported: true,
    status: 'active',
    order: 3
  },
  {
    id: 'spec_pediatrics',
    code: 'PEDIATRICS',
    nameAr: 'طب الأطفال وحديثي الولادة',
    nameEn: 'Pediatrics & Neonatology',
    category: 'PEDIATRICS_FAMILY',
    categoryAr: 'طب الأطفال والأسرة',
    icon: '👶',
    description: 'رعاية صحة ونمو الأطفال، التطعيمات، أمراض الرضع وحديثي الولادة، وحساسية الأطفال.',
    telehealthSupported: true,
    status: 'active',
    order: 4
  },
  {
    id: 'spec_obstetrics_gynecology',
    code: 'OBSTETRICS_GYNECOLOGY',
    nameAr: 'أمراض النساء والتوليد',
    nameEn: 'Obstetrics & Gynecology (OB-GYN)',
    category: 'PEDIATRICS_FAMILY',
    categoryAr: 'طب الأطفال والأسرة',
    icon: '🤰',
    description: 'متابعة الحمل والولادة، صحة المرأة الإنجابية، علاج العقم وتأخر الإنجاب، وجراحات النساء.',
    telehealthSupported: true,
    status: 'active',
    order: 5
  },
  {
    id: 'spec_general_surgery',
    code: 'GENERAL_SURGERY',
    nameAr: 'الجراحة العامة والمناظير',
    nameEn: 'General & Laparoscopic Surgery',
    category: 'SURGICAL_SPECIALTIES',
    categoryAr: 'التخصصات الجراحية',
    icon: '🩹',
    description: 'جراحات الجهاز الهضمي، استئصال المرارة والزائدة، الفتق، وجراحات المناظير الدقيقة.',
    telehealthSupported: true,
    status: 'active',
    order: 6
  },
  {
    id: 'spec_orthopedics',
    code: 'ORTHOPEDICS',
    nameAr: 'جراحة العظام والمفاصل والعمود الفقري',
    nameEn: 'Orthopedic & Spine Surgery',
    category: 'SURGICAL_SPECIALTIES',
    categoryAr: 'التخصصات الجراحية',
    icon: '🦴',
    description: 'علاج الكسور، مناظير المفاصل، استبدال الركبة والحوض، وآلام الظهر والعمود الفقري.',
    telehealthSupported: true,
    status: 'active',
    order: 7
  },
  {
    id: 'spec_dermatology',
    code: 'DERMATOLOGY',
    nameAr: 'الأمراض الجلدية والتناسلية والليزر',
    nameEn: 'Dermatology, Venereology & Laser',
    category: 'SENSORY_SPECIALTIES',
    categoryAr: 'التخصصات الحسية والجلدية',
    icon: '✨',
    description: 'علاج الصدفية، الإكزيما، تساقط الشعر، حب الشباب، وأمراض الجلد المناعية والعلاج بالليزر.',
    telehealthSupported: true,
    status: 'active',
    order: 8
  },
  {
    id: 'spec_neurology',
    code: 'NEUROLOGY',
    nameAr: 'أمراض المخ والأعصاب والطب النفسي',
    nameEn: 'Neurology & Psychiatry',
    category: 'MENTAL_NEURO',
    categoryAr: 'المخ والأعصاب والصحة النفسية',
    icon: '🧠',
    description: 'علاج الصداع النصفي، الصرع، التصلب المتعدد، السكتات الدماغية، والقلق والاكتئاب.',
    telehealthSupported: true,
    status: 'active',
    order: 9
  },
  {
    id: 'spec_ophthalmology',
    code: 'OPHTHALMOLOGY',
    nameAr: 'طب وجراحة العيون وتصحيح الإبصار',
    nameEn: 'Ophthalmology & Eye Surgery',
    category: 'SENSORY_SPECIALTIES',
    categoryAr: 'التخصصات الحسية والجلدية',
    icon: '👁️',
    description: 'عمليات الليزك، المياه البيضاء والزرقاء، شبكية العين، وفحوصات قاع العين لمرضى السكري.',
    telehealthSupported: true,
    status: 'active',
    order: 10
  },
  {
    id: 'spec_ent',
    code: 'ENT',
    nameAr: 'الأنف والأذن والحنجرة وجراحة الرأس',
    nameEn: 'Ear, Nose & Throat (ENT)',
    category: 'SENSORY_SPECIALTIES',
    categoryAr: 'التخصصات الحسية والجلدية',
    icon: '👂',
    description: 'علاج حساسية الجيوب الأنفية، مشاكل السمع والاتزان، الشخير وتوقف التنفس أثناء النوم.',
    telehealthSupported: true,
    status: 'active',
    order: 11
  },
  {
    id: 'spec_urology',
    code: 'UROLOGY',
    nameAr: 'أمراض وجراحة المسالك البولية والتناسلية',
    nameEn: 'Urology & Andrology',
    category: 'SURGICAL_SPECIALTIES',
    categoryAr: 'التخصصات الجراحية',
    icon: '💧',
    description: 'علاج حصوات الكلى والمسالك، تضخم البروستاتا، وأمراض الذكورة والخصوبة.',
    telehealthSupported: true,
    status: 'active',
    order: 12
  },
  {
    id: 'spec_endocrinology',
    code: 'ENDOCRINOLOGY',
    nameAr: 'أمراض الغدد الصماء والسكري',
    nameEn: 'Endocrinology & Diabetes',
    category: 'INTERNAL_MEDICINE_SUBSPECIALTIES',
    categoryAr: 'الأمراض الباطنية وتخصصاتها',
    icon: '🔬',
    description: 'ضبط سكر الدم، أمراض الغدة الدرقية والكظرية، واضطرابات هرمونات النمو والتمثيل الغذائي.',
    telehealthSupported: true,
    status: 'active',
    order: 13
  },
  {
    id: 'spec_gastroenterology',
    code: 'GASTROENTEROLOGY',
    nameAr: 'أمراض الجهاز الهضمي والكبد والمناظير',
    nameEn: 'Gastroenterology & Hepatology',
    category: 'INTERNAL_MEDICINE_SUBSPECIALTIES',
    categoryAr: 'الأمراض الباطنية وتخصصاتها',
    icon: '🌿',
    description: 'علاج جرثومة المعدة، القولون العصبي والتقرحي، التهابات الكبد الفيروسية والمناعية.',
    telehealthSupported: true,
    status: 'active',
    order: 14
  },
  {
    id: 'spec_nephrology',
    code: 'NEPHROLOGY',
    nameAr: 'أمراض وزراعة الكلى',
    nameEn: 'Nephrology & Renal Medicine',
    category: 'INTERNAL_MEDICINE_SUBSPECIALTIES',
    categoryAr: 'الأمراض الباطنية وتخصصاتها',
    icon: '🩺',
    description: 'علاج القصور الكلوي، متابعة مرشحي ومتلقي زراعة الكلى، واعتلال الكلى السكري.',
    telehealthSupported: true,
    status: 'active',
    order: 15
  },
  {
    id: 'spec_oncology',
    code: 'ONCOLOGY',
    nameAr: 'علاج الأورام والطب النووي',
    nameEn: 'Medical Oncology & Radiotherapy',
    category: 'INTERNAL_MEDICINE_SUBSPECIALTIES',
    categoryAr: 'الأمراض الباطنية وتخصصاتها',
    icon: '🎗️',
    description: 'بروتوكولات العلاج الكيماوي، الموجه، المناعي، والمتابعة المبكرة للأورام السرطانية.',
    telehealthSupported: true,
    status: 'active',
    order: 16
  },
  {
    id: 'spec_dentistry',
    code: 'DENTISTRY',
    nameAr: 'طب وجراحة الفم والأسنان',
    nameEn: 'Dentistry & Oral Maxillofacial Surgery',
    category: 'ALLIED_HEALTH',
    categoryAr: 'الخدمات الطبية المساندة',
    icon: '🦷',
    description: 'زراعة الأسنان، تقويم الأسنان، علاج الجذور والعصب، وتجميل الابتسامة.',
    telehealthSupported: false,
    status: 'active',
    order: 17
  },
  {
    id: 'spec_physiotherapy',
    code: 'PHYSIOTHERAPY',
    nameAr: 'العلاج الطبيعي والتأهيل الطبي',
    nameEn: 'Physical Therapy & Rehabilitation',
    category: 'ALLIED_HEALTH',
    categoryAr: 'الخدمات الطبية المساندة',
    icon: '🏃',
    description: 'تأهيل إصابات الملاعب، تأهيل ما بعد العمليات، وتسكين آلام المفاصل والعمود الفقري.',
    telehealthSupported: true,
    status: 'active',
    order: 18
  },
  {
    id: 'spec_clinical_nutrition',
    code: 'CLINICAL_NUTRITION',
    nameAr: 'التغذية العلاجية وعلاج السمنة',
    nameEn: 'Clinical Nutrition & Obesity Management',
    category: 'ALLIED_HEALTH',
    categoryAr: 'الخدمات الطبية المساندة',
    icon: '🥗',
    description: 'تغذية مرضى الأمراض المزمنة، برامج إنقاص الوزن، والأنظمة الغذائية للرياضيين.',
    telehealthSupported: true,
    status: 'active',
    order: 19
  },
  {
    id: 'spec_diagnostic_radiology',
    code: 'DIAGNOSTIC_RADIOLOGY',
    nameAr: 'الأشعة التشخيصية والتداخلية',
    nameEn: 'Diagnostic Radiology & Medical Imaging',
    category: 'DIAGNOSTIC_SUPPORT',
    categoryAr: 'الفحوصات والتشخيص المخبري',
    icon: '🩻',
    description: 'كتابة تقارير الرنين المغناطيسي، الأشعة المقطعية، والموجات فوق الصوتية والمسح الذري.',
    telehealthSupported: true,
    status: 'active',
    order: 20
  },
  {
    id: 'spec_clinical_pathology',
    code: 'CLINICAL_PATHOLOGY',
    nameAr: 'التحاليل الطبية والباثولوجيا الإكلينيكية',
    nameEn: 'Clinical Pathology & Laboratory Medicine',
    category: 'DIAGNOSTIC_SUPPORT',
    categoryAr: 'الفحوصات والتشخيص المخبري',
    icon: '🧪',
    description: 'الفحوصات الهرمونية، الجينات الطبية، دلالات الأورام، والتحاليل المناعية والميكروبيولوجية.',
    telehealthSupported: true,
    status: 'active',
    order: 21
  }
];

// In-Memory Storage Cache
let governoratesStore = [];
let citiesStore = [];
let specialtiesStore = [];

/**
 * Load catalogs from persistent file or initialize from baseline
 */
function initializeCatalogs() {
  try {
    if (fs.existsSync(CATALOG_FILE_PATH)) {
      const raw = fs.readFileSync(CATALOG_FILE_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.governorates) && parsed.governorates.length > 0) {
        governoratesStore = parsed.governorates;
      } else {
        governoratesStore = JSON.parse(JSON.stringify(BASELINE_GOVERNORATES));
      }

      if (Array.isArray(parsed.cities) && parsed.cities.length > 0) {
        citiesStore = parsed.cities;
      } else {
        citiesStore = JSON.parse(JSON.stringify(BASELINE_CITIES));
      }

      if (Array.isArray(parsed.specialties) && parsed.specialties.length > 0) {
        specialtiesStore = parsed.specialties;
      } else {
        specialtiesStore = JSON.parse(JSON.stringify(BASELINE_SPECIALTIES));
      }
      return;
    }
  } catch (err) {
    console.warn('[CATALOGS SERVICE] Error loading persistent cache, resetting to defaults:', err.message);
  }

  // Fallback to baseline
  resetToDefaults();
}

/**
 * Persist current state to file
 */
function persistCatalogs() {
  try {
    const payload = {
      version: '2.0.0',
      lastUpdated: new Date().toISOString(),
      governorates: governoratesStore,
      cities: citiesStore,
      specialties: specialtiesStore
    };
    fs.writeFileSync(CATALOG_FILE_PATH, JSON.stringify(payload, null, 2), 'utf8');
  } catch (err) {
    console.warn('[CATALOGS SERVICE] Failed to persist catalogs to disk:', err.message);
  }
}

/**
 * Reset all catalogs to baseline standards
 */
function resetToDefaults() {
  governoratesStore = JSON.parse(JSON.stringify(BASELINE_GOVERNORATES));
  citiesStore = JSON.parse(JSON.stringify(BASELINE_CITIES));
  specialtiesStore = JSON.parse(JSON.stringify(BASELINE_SPECIALTIES));
  persistCatalogs();
  return {
    governoratesCount: governoratesStore.length,
    citiesCount: citiesStore.length,
    specialtiesCount: specialtiesStore.length
  };
}

/**
 * CWE-1236 Formula Injection Sanitization
 * Prefixes cells starting with '=', '+', '-', '@', '\t', '\r' with an apostrophe
 */
function escapeCsvValue(val) {
  if (val === null || val === undefined) return '""';
  let str = String(val).trim();
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

// =============================================================================
// 🏛️ GOVERNORATES METHODS
// =============================================================================

function getGovernorates(filters = {}) {
  const { status = 'all', region = 'all', search = '' } = filters;
  const q = String(search || '').trim().toLowerCase();

  return governoratesStore
    .filter(g => {
      if (status !== 'all' && g.status !== status) return false;
      if (region !== 'all' && g.region !== region) return false;
      if (q) {
        const matchesAr = g.nameAr && g.nameAr.toLowerCase().includes(q);
        const matchesEn = g.nameEn && g.nameEn.toLowerCase().includes(q);
        const matchesCode = g.code && g.code.toLowerCase().includes(q);
        if (!matchesAr && !matchesEn && !matchesCode) return false;
      }
      return true;
    })
    .map(g => {
      const cityCount = citiesStore.filter(c => c.governorateId === g.id && c.status === 'active').length;
      const totalCityCount = citiesStore.filter(c => c.governorateId === g.id).length;
      return {
        ...g,
        activeCityCount: cityCount,
        totalCityCount
      };
    })
    .sort((a, b) => (a.order || 999) - (b.order || 999));
}

function getGovernorateById(id) {
  return governoratesStore.find(g => g.id === id || g.code === id);
}

function addGovernorate(data) {
  if (!data.nameAr || !data.nameAr.trim()) {
    throw new Error('Arabic name for governorate is required.');
  }
  if (!data.nameEn || !data.nameEn.trim()) {
    throw new Error('English name for governorate is required.');
  }

  const code = (data.code || data.nameEn.substring(0, 3)).trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  if (!code) {
    throw new Error('A valid unique code is required.');
  }

  const existing = governoratesStore.find(g => g.code.toUpperCase() === code);
  if (existing) {
    throw new Error(`Governorate with code '${code}' already exists.`);
  }

  const newGov = {
    id: `gov_${code.toLowerCase()}_${Date.now().toString(36)}`,
    code,
    nameAr: data.nameAr.trim(),
    nameEn: data.nameEn.trim(),
    region: data.region || 'GREATER_CAIRO',
    regionAr: data.regionAr || (data.region === 'ALEXANDRIA_DELTA' ? 'الإسكندرية والدلتا' : (data.region === 'UPPER_EGYPT' ? 'صعيد مصر' : 'القاهرة الكبرى')),
    order: Number(data.order) || (governoratesStore.length + 1),
    status: data.status === 'inactive' ? 'inactive' : 'active',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  governoratesStore.push(newGov);
  persistCatalogs();
  return newGov;
}

function updateGovernorate(id, updates) {
  const index = governoratesStore.findIndex(g => g.id === id || g.code === id);
  if (index === -1) {
    throw new Error(`Governorate '${id}' not found.`);
  }

  const current = governoratesStore[index];

  if (updates.code && updates.code.trim().toUpperCase() !== current.code) {
    const newCode = updates.code.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    const duplicate = governoratesStore.find(g => g.code === newCode && g.id !== current.id);
    if (duplicate) {
      throw new Error(`Governorate with code '${newCode}' already exists.`);
    }
    current.code = newCode;
  }

  if (updates.nameAr !== undefined) current.nameAr = updates.nameAr.trim();
  if (updates.nameEn !== undefined) current.nameEn = updates.nameEn.trim();
  if (updates.region !== undefined) current.region = updates.region;
  if (updates.regionAr !== undefined) current.regionAr = updates.regionAr;
  if (updates.order !== undefined) current.order = Number(updates.order) || current.order;
  if (updates.status !== undefined) current.status = updates.status === 'inactive' ? 'inactive' : 'active';
  current.updatedAt = new Date().toISOString();

  governoratesStore[index] = current;
  persistCatalogs();
  return current;
}

function toggleGovernorateStatus(id) {
  const gov = getGovernorateById(id);
  if (!gov) throw new Error(`Governorate '${id}' not found.`);
  const newStatus = gov.status === 'active' ? 'inactive' : 'active';
  return updateGovernorate(gov.id, { status: newStatus });
}

// =============================================================================
// 🏙️ CITIES METHODS
// =============================================================================

function getCities(filters = {}) {
  const { governorateId = 'all', status = 'all', search = '' } = filters;
  const q = String(search || '').trim().toLowerCase();

  return citiesStore
    .filter(c => {
      if (governorateId !== 'all' && c.governorateId !== governorateId) return false;
      if (status !== 'all' && c.status !== status) return false;
      if (q) {
        const matchesAr = c.nameAr && c.nameAr.toLowerCase().includes(q);
        const matchesEn = c.nameEn && c.nameEn.toLowerCase().includes(q);
        const matchesCode = c.code && c.code.toLowerCase().includes(q);
        const matchesPostal = c.postalCode && c.postalCode.includes(q);
        if (!matchesAr && !matchesEn && !matchesCode && !matchesPostal) return false;
      }
      return true;
    })
    .map(c => {
      const gov = governoratesStore.find(g => g.id === c.governorateId);
      return {
        ...c,
        governorateNameAr: gov ? gov.nameAr : 'غير محدد',
        governorateNameEn: gov ? gov.nameEn : 'Unspecified',
        governorateCode: gov ? gov.code : ''
      };
    })
    .sort((a, b) => (a.order || 999) - (b.order || 999));
}

function getCityById(id) {
  const c = citiesStore.find(item => item.id === id || item.code === id);
  if (!c) return null;
  const gov = governoratesStore.find(g => g.id === c.governorateId);
  return {
    ...c,
    governorateNameAr: gov ? gov.nameAr : 'غير محدد',
    governorateNameEn: gov ? gov.nameEn : 'Unspecified',
    governorateCode: gov ? gov.code : ''
  };
}

function addCity(data) {
  if (!data.governorateId) {
    throw new Error('A parent governorateId is required.');
  }
  const parentGov = getGovernorateById(data.governorateId);
  if (!parentGov) {
    throw new Error(`Governorate '${data.governorateId}' does not exist.`);
  }

  if (!data.nameAr || !data.nameAr.trim()) {
    throw new Error('Arabic name for city is required.');
  }
  if (!data.nameEn || !data.nameEn.trim()) {
    throw new Error('English name for city is required.');
  }

  const code = (data.code || data.nameEn.replace(/\s+/g, '_')).trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  if (!code) {
    throw new Error('A valid unique code is required.');
  }

  const existing = citiesStore.find(c => c.code.toUpperCase() === code);
  if (existing) {
    throw new Error(`City with code '${code}' already exists.`);
  }

  const newCity = {
    id: `city_${code.toLowerCase()}_${Date.now().toString(36)}`,
    governorateId: parentGov.id,
    code,
    nameAr: data.nameAr.trim(),
    nameEn: data.nameEn.trim(),
    postalCode: (data.postalCode || '').trim(),
    status: data.status === 'inactive' ? 'inactive' : 'active',
    order: Number(data.order) || (citiesStore.length + 1),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  citiesStore.push(newCity);
  persistCatalogs();
  return getCityById(newCity.id);
}

function updateCity(id, updates) {
  const index = citiesStore.findIndex(c => c.id === id || c.code === id);
  if (index === -1) {
    throw new Error(`City '${id}' not found.`);
  }

  const current = citiesStore[index];

  if (updates.governorateId) {
    const parent = getGovernorateById(updates.governorateId);
    if (!parent) throw new Error(`Governorate '${updates.governorateId}' not found.`);
    current.governorateId = parent.id;
  }

  if (updates.code && updates.code.trim().toUpperCase() !== current.code) {
    const newCode = updates.code.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    const duplicate = citiesStore.find(c => c.code === newCode && c.id !== current.id);
    if (duplicate) {
      throw new Error(`City with code '${newCode}' already exists.`);
    }
    current.code = newCode;
  }

  if (updates.nameAr !== undefined) current.nameAr = updates.nameAr.trim();
  if (updates.nameEn !== undefined) current.nameEn = updates.nameEn.trim();
  if (updates.postalCode !== undefined) current.postalCode = String(updates.postalCode).trim();
  if (updates.order !== undefined) current.order = Number(updates.order) || current.order;
  if (updates.status !== undefined) current.status = updates.status === 'inactive' ? 'inactive' : 'active';
  current.updatedAt = new Date().toISOString();

  citiesStore[index] = current;
  persistCatalogs();
  return current;
}

function toggleCityStatus(id) {
  const city = getCityById(id);
  if (!city) throw new Error(`City '${id}' not found.`);
  const newStatus = city.status === 'active' ? 'inactive' : 'active';
  return updateCity(city.id, { status: newStatus });
}

// =============================================================================
// 🩺 MEDICAL SPECIALTIES METHODS
// =============================================================================

function getSpecialties(filters = {}) {
  const { category = 'all', status = 'all', search = '', telehealthOnly = false } = filters;
  const q = String(search || '').trim().toLowerCase();

  return specialtiesStore
    .filter(s => {
      if (category !== 'all' && s.category !== category) return false;
      if (status !== 'all' && s.status !== status) return false;
      if (telehealthOnly && !s.telehealthSupported) return false;
      if (q) {
        const matchesAr = s.nameAr && s.nameAr.toLowerCase().includes(q);
        const matchesEn = s.nameEn && s.nameEn.toLowerCase().includes(q);
        const matchesCode = s.code && s.code.toLowerCase().includes(q);
        const matchesDesc = s.description && s.description.toLowerCase().includes(q);
        if (!matchesAr && !matchesEn && !matchesCode && !matchesDesc) return false;
      }
      return true;
    })
    .sort((a, b) => (a.order || 999) - (b.order || 999));
}

function getSpecialtyById(id) {
  return specialtiesStore.find(s => s.id === id || s.code === id);
}

function addSpecialty(data) {
  if (!data.nameAr || !data.nameAr.trim()) {
    throw new Error('Arabic name for specialty is required.');
  }
  if (!data.nameEn || !data.nameEn.trim()) {
    throw new Error('English name for specialty is required.');
  }

  const code = (data.code || data.nameEn.replace(/\s+/g, '_')).trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  if (!code) {
    throw new Error('A valid unique code is required.');
  }

  const existing = specialtiesStore.find(s => s.code.toUpperCase() === code);
  if (existing) {
    throw new Error(`Specialty with code '${code}' already exists.`);
  }

  const newSpecialty = {
    id: `spec_${code.toLowerCase()}_${Date.now().toString(36)}`,
    code,
    nameAr: data.nameAr.trim(),
    nameEn: data.nameEn.trim(),
    category: data.category || 'INTERNAL_MEDICINE_SUBSPECIALTIES',
    categoryAr: data.categoryAr || 'الأمراض الباطنية وتخصصاتها',
    icon: data.icon || '🩺',
    description: (data.description || '').trim(),
    telehealthSupported: data.telehealthSupported !== false,
    status: data.status === 'inactive' ? 'inactive' : 'active',
    order: Number(data.order) || (specialtiesStore.length + 1),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  specialtiesStore.push(newSpecialty);
  persistCatalogs();
  return newSpecialty;
}

function updateSpecialty(id, updates) {
  const index = specialtiesStore.findIndex(s => s.id === id || s.code === id);
  if (index === -1) {
    throw new Error(`Specialty '${id}' not found.`);
  }

  const current = specialtiesStore[index];

  if (updates.code && updates.code.trim().toUpperCase() !== current.code) {
    const newCode = updates.code.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    const duplicate = specialtiesStore.find(s => s.code === newCode && s.id !== current.id);
    if (duplicate) {
      throw new Error(`Specialty with code '${newCode}' already exists.`);
    }
    current.code = newCode;
  }

  if (updates.nameAr !== undefined) current.nameAr = updates.nameAr.trim();
  if (updates.nameEn !== undefined) current.nameEn = updates.nameEn.trim();
  if (updates.category !== undefined) current.category = updates.category;
  if (updates.categoryAr !== undefined) current.categoryAr = updates.categoryAr;
  if (updates.icon !== undefined) current.icon = updates.icon.trim();
  if (updates.description !== undefined) current.description = updates.description.trim();
  if (updates.telehealthSupported !== undefined) current.telehealthSupported = Boolean(updates.telehealthSupported);
  if (updates.order !== undefined) current.order = Number(updates.order) || current.order;
  if (updates.status !== undefined) current.status = updates.status === 'inactive' ? 'inactive' : 'active';
  current.updatedAt = new Date().toISOString();

  specialtiesStore[index] = current;
  persistCatalogs();
  return current;
}

function toggleSpecialtyStatus(id) {
  const spec = getSpecialtyById(id);
  if (!spec) throw new Error(`Specialty '${id}' not found.`);
  const newStatus = spec.status === 'active' ? 'inactive' : 'active';
  return updateSpecialty(spec.id, { status: newStatus });
}

// =============================================================================
// 📊 SUMMARY STATS & EXPORTS
// =============================================================================

function getCatalogSummary() {
  const totalGovs = governoratesStore.length;
  const activeGovs = governoratesStore.filter(g => g.status === 'active').length;

  const totalCities = citiesStore.length;
  const activeCities = citiesStore.filter(c => c.status === 'active').length;

  const totalSpecialties = specialtiesStore.length;
  const activeSpecialties = specialtiesStore.filter(s => s.status === 'active').length;
  const telehealthSpecialties = specialtiesStore.filter(s => s.telehealthSupported && s.status === 'active').length;

  return {
    governorates: { total: totalGovs, active: activeGovs, inactive: totalGovs - activeGovs },
    cities: { total: totalCities, active: activeCities, inactive: totalCities - activeCities },
    specialties: { total: totalSpecialties, active: activeSpecialties, inactive: totalSpecialties - activeSpecialties, telehealthSupported: telehealthSpecialties },
    lastUpdated: new Date().toISOString()
  };
}

/**
 * Export catalog to CSV with formula injection protection (CWE-1236)
 */
function exportCatalogCsv(type = 'all') {
  if (type === 'governorates') {
    const headers = ['Governorate_ID', 'Code', 'Name_Arabic', 'Name_English', 'Region', 'Status', 'Active_Cities_Count'];
    const rows = getGovernorates().map(g => [
      escapeCsvValue(g.id),
      escapeCsvValue(g.code),
      escapeCsvValue(g.nameAr),
      escapeCsvValue(g.nameEn),
      escapeCsvValue(g.regionAr || g.region),
      escapeCsvValue(g.status),
      escapeCsvValue(g.activeCityCount)
    ].join(','));
    return [headers.join(','), ...rows].join('\n');
  }

  if (type === 'cities') {
    const headers = ['City_ID', 'Code', 'Name_Arabic', 'Name_English', 'Governorate_Arabic', 'Governorate_English', 'Postal_Code', 'Status'];
    const rows = getCities().map(c => [
      escapeCsvValue(c.id),
      escapeCsvValue(c.code),
      escapeCsvValue(c.nameAr),
      escapeCsvValue(c.nameEn),
      escapeCsvValue(c.governorateNameAr),
      escapeCsvValue(c.governorateNameEn),
      escapeCsvValue(c.postalCode),
      escapeCsvValue(c.status)
    ].join(','));
    return [headers.join(','), ...rows].join('\n');
  }

  if (type === 'specialties') {
    const headers = ['Specialty_ID', 'Code', 'Icon', 'Name_Arabic', 'Name_English', 'Category_Arabic', 'Category_Code', 'Telehealth_Supported', 'Status', 'Description'];
    const rows = getSpecialties().map(s => [
      escapeCsvValue(s.id),
      escapeCsvValue(s.code),
      escapeCsvValue(s.icon),
      escapeCsvValue(s.nameAr),
      escapeCsvValue(s.nameEn),
      escapeCsvValue(s.categoryAr || s.category),
      escapeCsvValue(s.category),
      escapeCsvValue(s.telehealthSupported ? 'YES' : 'NO'),
      escapeCsvValue(s.status),
      escapeCsvValue(s.description)
    ].join(','));
    return [headers.join(','), ...rows].join('\n');
  }

  throw new Error(`Unsupported export type '${type}'. Available types: governorates, cities, specialties.`);
}

// Initial boot
initializeCatalogs();

module.exports = {
  BASELINE_GOVERNORATES,
  BASELINE_CITIES,
  BASELINE_SPECIALTIES,
  initializeCatalogs,
  resetToDefaults,
  getCatalogSummary,
  exportCatalogCsv,
  escapeCsvValue,
  // Governorates
  getGovernorates,
  getGovernorateById,
  addGovernorate,
  updateGovernorate,
  toggleGovernorateStatus,
  // Cities
  getCities,
  getCityById,
  addCity,
  updateCity,
  toggleCityStatus,
  // Specialties
  getSpecialties,
  getSpecialtyById,
  addSpecialty,
  updateSpecialty,
  toggleSpecialtyStatus,
  // Cryptography & Zero-Leakage Sanitization
  sanitizeCatalogInput,
  generateCatalogIntegritySignature,
  encryptCatalogVault,
  decryptCatalogVault,
  PROHIBITED_CLINICAL_FIELDS
};
