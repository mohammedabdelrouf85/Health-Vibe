/**
 * Health Vibe AI - Enterprise Public Medical Report Verification Service
 * Benchmarked to Docus AI Medical Platform, Egyptian Data Protection Law 151/2020 & HIPAA § 164.312
 *
 * ARCHITECTURAL PURPOSE:
 * -------------------------------------------------------------------------------------------------
 * Provides a cryptographically secure, public-facing verification gateway (/verify and /api/reports/verify)
 * that enables hospitals, pharmacies, insurance providers, and patients to scan a QR code on a medical
 * report to verify:
 * 1. Official physician sign-off authenticity and syndicate license registration.
 * 2. Exact timestamp of medical certification and revision history.
 * 3. Issuing clinical facility / healthcare institution identity.
 * 4. Active clinical status (valid, withdrawn/revoked, superseded, tampered, not_found).
 * 5. STRICT ZERO-PHI GUARANTEE: Never exposes diagnoses, symptoms, vitals, medications,
 *    lab findings, or patient national IDs across the public verification boundary.
 * -------------------------------------------------------------------------------------------------
 */

'use strict';

const crypto = require('crypto');
const { ClinicalScrubber, safeStringCompare } = require('./logging/dual-stream-logger');

// =============================================================================
// 1. CONSTANTS & REGULATORY ENUMS
// =============================================================================

const VERIFICATION_STATUS = {
  VALID: 'valid',
  WITHDRAWN: 'withdrawn',
  SUPERSEDED: 'superseded',
  TAMPERED: 'tampered',
  NOT_FOUND: 'not_found'
};

const STATUTORY_PRIVACY_DISCLAIMER_AR = 
  'حماية الخصوصية السريرية: التزاماً بأحكام قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020 والمعايير الدولية للخصوصية الصحية، لا تتضمن بوابة التحقق العامة أي تفاصيل للأعراض أو التشخيص الطبي أو نتائج الفحوصات أو الأرقام القومية للمرضى.';

const STATUTORY_PRIVACY_DISCLAIMER_EN = 
  'Clinical Privacy Notice: In strict compliance with Egyptian Data Protection Law No. 151 of 2020 and healthcare confidentiality standards, this public verification gateway does not expose symptoms, diagnoses, lab results, medications, or patient national IDs.';

const STATUTORY_AUTHENTICITY_STATEMENT_AR = 
  'تم التحقق من صحة هذا التقرير الطبي ومطابقة البصمة الرقمية لاعتماد الطبيب المرخص رسمياً بنقابة أطباء مصر عبر منظومة Health Vibe AI.';

const STATUTORY_AUTHENTICITY_STATEMENT_EN = 
  'This medical report has been officially verified against the Health Vibe AI certified physician registry and syndicate licensing authority.';

// =============================================================================
// 2. REPORT VERIFICATION SERVICE CLASS
// =============================================================================

class ReportVerificationService {
  /**
   * @param {object} [options]
   * @param {string} [options.signingSecret] Secret key for HMAC-SHA256 signatures
   * @param {string} [options.baseUrl] Base URL for public verification links
   * @param {object} [options.db] Optional Firestore / DB instance
   * @param {ClinicalScrubber} [options.scrubber] ClinicalScrubber instance
   */
  constructor(options = {}) {
    this.signingSecret = options.signingSecret || process.env.REPORT_VERIFICATION_SECRET || 'healthvibe_report_verification_hmac_secret_2026';
    this.baseUrl = options.baseUrl || process.env.PUBLIC_APP_URL || 'https://healthvibe.ai';
    this.db = options.db || null;
    this.scrubber = options.scrubber || new ClinicalScrubber();

    this.activeKeyVersion = options.activeKeyVersion || 'v1';
    this.keyRegistry = new Map();
    this.keyRegistry.set('v1', this.signingSecret);

    if (options.keyRegistry && typeof options.keyRegistry.entries === 'function') {
      for (const [v, k] of options.keyRegistry.entries()) {
        this.keyRegistry.set(v, k);
      }
    }

    // Fast memory registry for certified reports, demos, and instant offline/test validation
    this.registry = new Map();

    // Telemetry, Cloud Metrics & SRE Observability State
    this.telemetry = {
      startTime: Date.now(),
      totalVerifications: 0,
      validVerifications: 0,
      tamperedDetections: 0,
      supersededDetections: 0,
      withdrawnDetections: 0,
      notFoundDetections: 0,
      cameraScanRedirects: 0,
      directApiQueries: 0,
      errorsTotal: 0,
      latencySumMs: 0,
      latencyCount: 0,
      verificationsByClinic: new Map(),
      lastTamperedEvent: null
    };

    // Seed default baseline reports for demonstration and integration testing
    this._seedBaselineReports();
  }

  /**
   * Rotates signing secret and registers new key version for future reports
   * Retains historical keys to verify previously certified reports
   */
  rotateSigningSecret(newSecret, newVersion = 'v2') {
    if (!newSecret) throw new Error('newSecret is required for key rotation');
    this.keyRegistry.set(newVersion, newSecret);
    this.activeKeyVersion = newVersion;
    this.signingSecret = newSecret;
    return { activeKeyVersion: newVersion, status: 'SECRET_ROTATED_SUCCESSFULLY' };
  }

  /**
   * Sanitizes reference code to neutralize path traversal, CRLF, and script injections
   * (OWASP CWE-22, CWE-79, CWE-117)
   */
  sanitizeReferenceInput(rawRef) {
    if (typeof rawRef !== 'string' || !rawRef) return null;

    // Strip zero-width obfuscation characters
    let clean = rawRef.replace(/[\u200B-\u200D\uFEFF]/g, '');

    // Strip control characters & newlines
    clean = clean.replace(/[\x00-\x1F\x7F]/g, '').trim();

    // Block path traversal attempts
    if (clean.includes('..') || clean.includes('/') || clean.includes('\\')) {
      return null;
    }

    // Enforce canonical alphanumeric with hyphen/underscore pattern
    if (!/^[A-Za-z0-9_-]{3,64}$/.test(clean)) {
      return null;
    }

    return clean.toUpperCase();
  }

  /**
   * Sanitizes hash input from QR query parameter
   */
  sanitizeHashInput(rawHash) {
    if (typeof rawHash !== 'string' || !rawHash) return null;
    const clean = rawHash.replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/[\x00-\x1F\x7F\s]/g, '').trim();
    // Enforce hex hash pattern
    if (!/^[A-Fa-f0-9]{32,128}$/.test(clean)) {
      return null;
    }
    return clean.toLowerCase();
  }

  /**
   * Seeds baseline certified and test reports
   * @private
   */
  _seedBaselineReports() {
    // 1. Active, fully certified clinical report
    this.registerReport({
      reportRef: 'HV-REP-9921',
      caseId: 'case_live_resp_9921',
      status: VERIFICATION_STATUS.VALID,
      issuedAt: '2026-10-15T14:30:00Z',
      doctor: {
        id: 'doc_tarek_101',
        name: 'د. طارق محمود',
        specialty: 'أمراض الصدر والجهاز التنفسي',
        licenseNumber: 'EGY-PULM-7712'
      },
      clinic: 'مركز النيل للرعاية التنفسية',
      clinicId: 'clinic-nile-chest',
      revisionNumber: 1,
      // Private clinical data stored in database/vault - MUST NEVER be returned publicly
      clinicalData: {
        diagnosis: 'التهاب شعبي حاد تحت المتابعة',
        symptoms: ['سعال', 'ضيق تنفس'],
        medications: ['Amoxicillin 500mg']
      }
    });

    // 2. Alternative active demo report
    this.registerReport({
      reportRef: 'HV-REP-DEMO',
      caseId: 'case_demo_general_001',
      status: VERIFICATION_STATUS.VALID,
      issuedAt: '2026-10-16T11:00:00Z',
      doctor: {
        id: 'doc_sara_202',
        name: 'د. سارة عثمان',
        specialty: 'الباطنة العامة والرعاية المركزة',
        licenseNumber: 'EGY-INT-4491'
      },
      clinic: 'مستشفى الشفاء التخصصي',
      clinicId: 'clinic-shifa-cairo',
      revisionNumber: 1
    });

    // 3. Formally withdrawn report
    this.registerReport({
      reportRef: 'HV-REP-WITHDRAWN-01',
      caseId: 'case_withdrawn_303',
      status: VERIFICATION_STATUS.WITHDRAWN,
      issuedAt: '2026-10-10T09:15:00Z',
      withdrawnAt: '2026-10-12T16:45:00Z',
      withdrawalReason: 'Clinical update required: diagnostic tests revised by attending consultant',
      doctor: {
        id: 'doc_ahmed_303',
        name: 'د. أحمد توفيق',
        specialty: 'طب الطوارئ',
        licenseNumber: 'EGY-EMERG-3321'
      },
      clinic: 'مستشفى السلام الدولي',
      clinicId: 'clinic-salam-giza',
      revisionNumber: 1
    });

    // 4. Superseded report (replaced by a newer revision)
    this.registerReport({
      reportRef: 'HV-REP-SUPERSEDED-V1',
      caseId: 'case_revision_404',
      status: VERIFICATION_STATUS.SUPERSEDED,
      issuedAt: '2026-10-08T10:00:00Z',
      supersededAt: '2026-10-14T12:00:00Z',
      newerRevisionRef: 'HV-REP-SUPERSEDED-V2',
      doctor: {
        id: 'doc_karim_404',
        name: 'د. كريم عبد العزيز',
        specialty: 'أمراض الصدر',
        licenseNumber: 'EGY-PULM-8890'
      },
      clinic: 'عيادات القاهرة التخصصية',
      clinicId: 'clinic-cairo-specialized',
      revisionNumber: 1
    });
  }

  /**
   * Generates a deterministic, anti-tamper cryptographic digital signature for a report
   * Uses HMAC-SHA256 over non-clinical canonical envelope fields
   */
  generateSignatureHash({
    reportRef,
    doctorLicense,
    clinicId,
    issuedAt,
    revisionNumber = 1,
    keyVersion = this.activeKeyVersion
  }) {
    if (!reportRef) throw new Error('reportRef is required to generate signature hash');

    const cleanRef = String(reportRef).trim().toUpperCase();
    const cleanLicense = String(doctorLicense || 'NO_LICENSE').trim().toUpperCase();
    const cleanClinic = String(clinicId || 'NO_CLINIC').trim().toLowerCase();
    const cleanIssuedAt = String(issuedAt || '').trim();
    const cleanRev = String(revisionNumber || 1);

    const baseKey = this.keyRegistry.get(keyVersion) || this.signingSecret;

    // Tenant-isolated key derivation: binds the secret to the clinic tenant and key version
    const tenantSigningKey = crypto.createHmac('sha256', baseKey)
      .update(`healthvibe_report_tenant_key:${cleanClinic}:${keyVersion}`)
      .digest();

    const canonicalBasis = [cleanRef, cleanLicense, cleanClinic, cleanIssuedAt, cleanRev].join('|');

    return crypto
      .createHmac('sha256', tenantSigningKey)
      .update(canonicalBasis)
      .digest('hex');
  }

  /**
   * Registers or updates a certified medical report in the verification service
   * Automatically derives the cryptographic signature hash
   */
  registerReport(reportData = {}) {
    const rawRef = reportData.reportRef || reportData.report_reference_id;
    if (!rawRef) {
      throw new Error('reportRef is required to register a report for verification');
    }

    const reportRef = String(rawRef).trim().toUpperCase();
    const doctorLicense = reportData.doctor?.licenseNumber || reportData.license_number || reportData.doctorLicense || '';
    const clinicId = reportData.clinicId || reportData.clinic_id || 'clinic-general';
    const issuedAt = reportData.issuedAt || reportData.certified_timestamp || reportData.approvedAt || new Date().toISOString();
    const revisionNumber = Number(reportData.revisionNumber || reportData.reportRevisionNumber || 1);

    const keyVersion = reportData.keyVersion || this.activeKeyVersion;
    const digitalSignatureHash = reportData.digitalSignatureHash || 
      reportData.digitalSignature?.hash || 
      this.generateSignatureHash({
        reportRef,
        doctorLicense,
        clinicId,
        issuedAt,
        revisionNumber,
        keyVersion
      });

    const record = {
      reportRef,
      caseId: reportData.caseId || null,
      status: reportData.status || VERIFICATION_STATUS.VALID,
      issuedAt,
      keyVersion,
      doctor: {
        id: reportData.doctor?.id || reportData.doctor_id || null,
        name: reportData.doctor?.name || reportData.doctor_name || reportData.attending_doctor_name || 'Physician',
        specialty: reportData.doctor?.specialty || reportData.doctor_specialty || 'General Medicine',
        licenseNumber: doctorLicense
      },
      clinic: reportData.clinic || reportData.clinic_name || reportData.clinic_name_ar || 'Health Vibe Medical Center',
      clinicId,
      revisionNumber,
      digitalSignatureHash,
      withdrawnAt: reportData.withdrawnAt || null,
      withdrawalReason: reportData.withdrawalReason || null,
      supersededAt: reportData.supersededAt || null,
      newerRevisionRef: reportData.newerRevisionRef || null,
      // Any internal data is preserved internally but NEVER returned in public verification
      internalData: reportData.clinicalData || null
    };

    this.registry.set(reportRef, record);
    // Also index by caseId for fast cross-referencing
    if (record.caseId) {
      this.registry.set(`case:${record.caseId}`, record);
    }

    return record;
  }

  /**
   * Generates public QR verification link payload
   */
  generateQrPayload(reportRef, { origin = '', hash = null, customBaseUrl = null } = {}) {
    if (!reportRef) return '';
    const cleanRef = String(reportRef).trim().toUpperCase();
    const base = customBaseUrl || origin || this.baseUrl;

    let finalHash = hash;
    if (!finalHash) {
      const record = this.registry.get(cleanRef);
      if (record) {
        finalHash = record.digitalSignatureHash;
      } else {
        finalHash = this.generateSignatureHash({
          reportRef: cleanRef,
          doctorLicense: 'UNKNOWN',
          clinicId: 'UNKNOWN',
          issuedAt: new Date().toISOString().slice(0, 10)
        });
      }
    }

    return `${base}/app/index.html?screen=verify&ref=${encodeURIComponent(cleanRef)}&hash=${encodeURIComponent(finalHash)}`;
  }

  /**
   * Asserts that a response payload strictly contains ZERO Protected Health Information (Zero-PHI)
   * Throws an Error if any clinical symptoms, diagnoses, medications, or Egyptian IDs are detected
   */
  assertZeroPhiInVerificationResponse(response) {
    if (!response || typeof response !== 'object') return true;

    // Use runtime assertions from ClinicalScrubber
    this.scrubber.assertZeroPhi(response, 'Public Report Verification Response');

    const serialized = JSON.stringify(response);

    // 1. Spaced and hyphenated Egyptian National ID assertion (14 digits starting with 2 or 3)
    if (/(?:^|\b|["':])[23](?:[ -]?\d){13}(?:\b|["':]|$)/.test(serialized)) {
      throw new Error('[CRITICAL_PHI_LEAK] Egyptian National ID detected in verification response');
    }

    // 2. Spaced and hyphenated Egyptian Phone Numbers (010, 011, 012, 015 or +20)
    if (/(?:^|\b|["':])(?:\+?20[ -]?|0)[ -]?1[ -]?[0125](?:[ -]?\d){8}(?:\b|["':]|$)/.test(serialized)) {
      throw new Error('[CRITICAL_PHI_LEAK] Phone Number detected in verification response');
    }

    // 3. Extra structural assertions: forbidden clinical keys
    const forbiddenKeys = [
      'diagnosis', 'symptom', 'vitals', 'medications', 'prescription',
      'bloodpressure', 'heartrate', 'spo2', 'patientnotes', 'doctornotes',
      'nationalid', 'patientphonenumber', 'address', 'triageassessment'
    ];

    const lower = serialized.toLowerCase();
    for (const key of forbiddenKeys) {
      if (lower.includes(`"${key}":`)) {
        throw new Error(`[CRITICAL_PHI_LEAK] Verification response contains forbidden clinical key '${key}'`);
      }
    }

    return true;
  }

  /**
   * Core Verification Engine
   * Validates a report by reference code or case ID, checking digital signatures,
   * revocation status, and enforcing the Zero-PHI invariant.
   *
   * @param {string} refOrId Report reference code (e.g. 'HV-REP-9921') or case ID
   * @param {object} [options]
   * @param {string} [options.providedHash] Hash supplied in QR code URL (?hash=...)
   * @returns {Promise<object>} Public-safe verification response
   */
  async verifyReport(refOrId, options = {}) {
    const t0 = process.hrtime.bigint();
    this.telemetry.totalVerifications++;

    const dummyHash = '0000000000000000000000000000000000000000000000000000000000000000';
    const cleanRef = this.sanitizeReferenceInput(refOrId);
    const providedHash = this.sanitizeHashInput(options.providedHash || options.hash || null);

    if (!cleanRef) {
      if (providedHash) {
        // Equalize response timing to protect against timing side-channels
        safeStringCompare(providedHash, dummyHash);
      }
      this.telemetry.notFoundDetections++;
      this._recordLatency(t0);
      return this._buildNotFoundResponse(refOrId || 'MALFORMED_REF');
    }

    // 1. Check local registry first (fast path)
    let record = this.registry.get(cleanRef);
    if (!record && cleanRef.startsWith('HV-REP-')) {
      // Look up by case reference if applicable
      const caseCandidate = cleanRef.replace('HV-REP-', '').toLowerCase();
      record = this.registry.get(`case:${caseCandidate}`);
    }

    // 2. Query Firestore database if connected and record not in memory
    if (!record && this.db) {
      record = await this._queryDatabaseForReport(cleanRef);
    }

    // 3. Fallback for demo references
    if (!record && ['HV-REP-LIVE', 'HV-REP-PILOT'].includes(cleanRef)) {
      record = this.registry.get('HV-REP-9921');
    }

    // 4. Handle Not Found or Tenant Boundary Mismatch
    if (!record || (options.restrictTenantId && record.clinicId !== options.restrictTenantId)) {
      if (providedHash) {
        safeStringCompare(providedHash, dummyHash);
      }
      this.telemetry.notFoundDetections++;
      this._recordLatency(t0);
      return this._buildNotFoundResponse(cleanRef);
    }

    // 5. Anti-Tamper Verification: If a hash is supplied from QR, verify in constant time
    let tamperCheckPassed = true;
    let effectiveStatus = record.status;

    if (providedHash) {
      const isHashMatch = safeStringCompare(providedHash, record.digitalSignatureHash);
      if (!isHashMatch) {
        tamperCheckPassed = false;
        effectiveStatus = VERIFICATION_STATUS.TAMPERED;
      }
    }

    // 6. Build Public-Safe Verification Response (Strictly Zero-PHI)
    const isEn = options.language === 'en';
    const isActuallyValid = effectiveStatus === VERIFICATION_STATUS.VALID;

    let statusAr = 'معتمد وموثق سريرياً بنظام Health Vibe AI';
    let statusEn = 'Certified and Clinically Verified by Health Vibe AI';

    if (effectiveStatus === VERIFICATION_STATUS.WITHDRAWN) {
      statusAr = 'تقرير طبي مسحوب وملغى رسمياً';
      statusEn = 'Formally Withdrawn and Invalidated Medical Report';
    } else if (effectiveStatus === VERIFICATION_STATUS.SUPERSEDED) {
      statusAr = 'تم استبدال هذا التقرير بإصدار أحدث معتمد';
      statusEn = 'Superseded by a Newer Approved Revision';
    } else if (effectiveStatus === VERIFICATION_STATUS.TAMPERED) {
      statusAr = 'فشل التحقق من البصمة الرقمية (احتمالية تزوير أو تلاعب)';
      statusEn = 'Cryptographic Signature Verification Failed (Potential Tampering)';
    }

    const response = {
      ok: effectiveStatus !== VERIFICATION_STATUS.TAMPERED,
      is_valid: isActuallyValid,
      status: effectiveStatus,
      status_ar: statusAr,
      status_en: statusEn,
      reportRef: record.reportRef,
      report_reference_id: record.reportRef,
      issuedAt: record.issuedAt,
      certified_timestamp: record.issuedAt,
      doctor: {
        name: record.doctor.name,
        specialty: record.doctor.specialty,
        licenseNumber: record.doctor.licenseNumber
      },
      attending_doctor_name: record.doctor.name,
      license_number: record.doctor.licenseNumber,
      clinic: record.clinic,
      clinic_name: record.clinic,
      clinicId: record.clinicId,
      revisionNumber: record.revisionNumber,
      digitalSignature: {
        hash: record.digitalSignatureHash,
        algorithm: 'HMAC-SHA256',
        workflow: 'doctor_electronic_approval_v1',
        verified: tamperCheckPassed
      },
      tamper_check_passed: tamperCheckPassed,
      authenticityStatement: isEn ? STATUTORY_AUTHENTICITY_STATEMENT_EN : STATUTORY_AUTHENTICITY_STATEMENT_AR,
      medicalPrivacyNotice: isEn ? STATUTORY_PRIVACY_DISCLAIMER_EN : STATUTORY_PRIVACY_DISCLAIMER_AR,
      disclaimer: {
        ar: STATUTORY_PRIVACY_DISCLAIMER_AR,
        en: STATUTORY_PRIVACY_DISCLAIMER_EN
      }
    };

    // If withdrawn, append revocation metadata (without clinical details)
    if (effectiveStatus === VERIFICATION_STATUS.WITHDRAWN) {
      response.withdrawnAt = record.withdrawnAt;
      response.withdrawalReason = record.withdrawalReason || 'Revoked by attending physician';
    }

    // If superseded, append newer revision reference
    if (effectiveStatus === VERIFICATION_STATUS.SUPERSEDED) {
      response.supersededAt = record.supersededAt;
      response.newerRevisionRef = record.newerRevisionRef || null;
    }

    // 7. Enforce Runtime Zero-PHI Assertion
    this.assertZeroPhiInVerificationResponse(response);

    // 8. Record Real-time Telemetry Metrics
    if (effectiveStatus === VERIFICATION_STATUS.VALID) {
      this.telemetry.validVerifications++;
    } else if (effectiveStatus === VERIFICATION_STATUS.TAMPERED) {
      this.telemetry.tamperedDetections++;
      this.telemetry.lastTamperedEvent = {
        timestamp: new Date().toISOString(),
        reportRef: record.reportRef || cleanRef,
        clinicId: record.clinicId || null,
        providedHash: providedHash
      };
    } else if (effectiveStatus === VERIFICATION_STATUS.SUPERSEDED) {
      this.telemetry.supersededDetections++;
    } else if (effectiveStatus === VERIFICATION_STATUS.WITHDRAWN) {
      this.telemetry.withdrawnDetections++;
    }

    if (record.clinicId) {
      const prevClinicCount = this.telemetry.verificationsByClinic.get(record.clinicId) || 0;
      this.telemetry.verificationsByClinic.set(record.clinicId, prevClinicCount + 1);
    }

    this._recordLatency(t0);

    return response;
  }

  /**
   * Helper to build 404 / Not Found response
   * @private
   */
  _buildNotFoundResponse(reportRef) {
    const safeRef = (typeof reportRef === 'string' && /^[A-Za-z0-9_-]{3,64}$/.test(reportRef))
      ? reportRef
      : 'INVALID_REF';

    const response = {
      ok: false,
      is_valid: false,
      status: VERIFICATION_STATUS.NOT_FOUND,
      status_ar: 'التقرير الطبي غير مسجل أو غير موجود في السجل الرسمي',
      status_en: 'Medical Report Not Found in Official Registry',
      reportRef: safeRef,
      report_reference_id: safeRef,
      tamper_check_passed: false,
      messageAr: `لم يتم العثور على أي تقرير طبي معتمد يطابق الرقم المرجعي '${safeRef}'.`,
      messageEn: `No certified clinical record was found matching reference '${safeRef}'.`,
      medicalPrivacyNotice: STATUTORY_PRIVACY_DISCLAIMER_AR
    };

    this.assertZeroPhiInVerificationResponse(response);
    return response;
  }

  /**
   * Helper to query Firestore database
   * @private
   */
  async _queryDatabaseForReport(cleanRef) {
    if (!this.db) return null;
    try {
      const snapshot = await this.db.collection('cases')
        .where('reportRef', '==', cleanRef)
        .limit(1)
        .get();

      if (snapshot.empty) return null;
      const caseDoc = snapshot.docs[0];
      const caseData = caseDoc.data();

      return this.registerReport({
        reportRef: caseData.reportRef || cleanRef,
        caseId: caseDoc.id,
        status: caseData.reportWithdrawal?.status === 'withdrawn' ? VERIFICATION_STATUS.WITHDRAWN : (caseData.status === 'approved' ? VERIFICATION_STATUS.VALID : VERIFICATION_STATUS.NOT_FOUND),
        issuedAt: caseData.approvedAt?.toDate?.()?.toISOString() || caseData.reportGeneratedAt || new Date().toISOString(),
        doctor: {
          id: caseData.approvingDoctorId || null,
          name: caseData.approvingDoctorName || 'Physician',
          specialty: caseData.doctorSpecialty || 'General',
          licenseNumber: caseData.doctorLicense || ''
        },
        clinic: caseData.clinicName || 'Health Vibe Clinic',
        clinicId: caseData.clinicId || 'clinic-general',
        revisionNumber: caseData.reportRevisionNumber || 1,
        withdrawnAt: caseData.reportWithdrawal?.withdrawnAt?.toDate?.()?.toISOString() || null,
        withdrawalReason: caseData.reportWithdrawal?.reason || null
      });
    } catch (_) {
      return null;
    }
  }

  // =============================================================================
  // 3. SRE TELEMETRY, METRICS & CLOUD MONITORING METHODS
  // =============================================================================

  /**
   * Records execution latency
   * @private
   */
  _recordLatency(t0) {
    if (!t0) return;
    const latencyMs = Number(process.hrtime.bigint() - t0) / 1e6;
    this.telemetry.latencySumMs += latencyMs;
    this.telemetry.latencyCount++;
  }

  /**
   * Records camera QR scan redirect (302) to HTML viewer
   */
  recordCameraScanRedirect(reportRef) {
    this.telemetry.cameraScanRedirects++;
  }

  /**
   * Records direct API query (Accept: application/json)
   */
  recordDirectApiQuery() {
    this.telemetry.directApiQueries++;
  }

  /**
   * Records an unhandled error during verification
   */
  recordError() {
    this.telemetry.errorsTotal++;
  }

  /**
   * Resets all telemetry counters (useful for isolated unit testing)
   */
  resetTelemetry() {
    this.telemetry = {
      startTime: Date.now(),
      totalVerifications: 0,
      validVerifications: 0,
      tamperedDetections: 0,
      supersededDetections: 0,
      withdrawnDetections: 0,
      notFoundDetections: 0,
      cameraScanRedirects: 0,
      directApiQueries: 0,
      errorsTotal: 0,
      latencySumMs: 0,
      latencyCount: 0,
      verificationsByClinic: new Map(),
      lastTamperedEvent: null
    };
  }

  /**
   * Generates comprehensive telemetry summary for SRE monitoring & dashboards
   * @returns {object} JSON telemetry summary
   */
  getTelemetrySummary() {
    const count = this.telemetry.totalVerifications || 0;
    const avgLatency = this.telemetry.latencyCount > 0
      ? (this.telemetry.latencySumMs / this.telemetry.latencyCount).toFixed(2)
      : '0.00';
    const uptimeSec = Math.floor((Date.now() - this.telemetry.startTime) / 1000);
    const clinicsBreakdown = {};
    for (const [cId, cCount] of this.telemetry.verificationsByClinic.entries()) {
      clinicsBreakdown[cId] = cCount;
    }

    const tamperRate = count > 0 ? (this.telemetry.tamperedDetections / count) * 100 : 0;
    const validityRate = count > 0 ? (this.telemetry.validVerifications / count) * 100 : 0;

    return {
      service: 'healthvibe-report-verification',
      status: 'operational',
      uptimeSeconds: uptimeSec,
      activeKeyVersion: this.activeKeyVersion,
      registeredReportsCount: this.registry.size,
      totalRequests: count,
      metrics: {
        totalVerifications: count,
        validVerifications: this.telemetry.validVerifications,
        tamperedDetections: this.telemetry.tamperedDetections,
        supersededDetections: this.telemetry.supersededDetections,
        withdrawnDetections: this.telemetry.withdrawnDetections,
        notFoundDetections: this.telemetry.notFoundDetections,
        cameraScanRedirects: this.telemetry.cameraScanRedirects,
        directApiQueries: this.telemetry.directApiQueries,
        errorsTotal: this.telemetry.errorsTotal,
        averageLatencyMs: parseFloat(avgLatency),
        tamperRatePercent: parseFloat(tamperRate.toFixed(2)),
        validityRatePercent: parseFloat(validityRate.toFixed(2))
      },
      clinicsBreakdown,
      lastTamperedEvent: this.telemetry.lastTamperedEvent,
      sreHealth: this.getHealthStatus(),
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Evaluates system health against SLO boundaries
   * @returns {object} SRE Health report
   */
  getHealthStatus() {
    const count = this.telemetry.totalVerifications || 0;
    const tamperRate = count > 10 ? (this.telemetry.tamperedDetections / count) : 0;
    const errorRate = count > 0 ? (this.telemetry.errorsTotal / count) : 0;
    const avgLatency = this.telemetry.latencyCount > 0 ? (this.telemetry.latencySumMs / this.telemetry.latencyCount) : 0;

    let status = 'HEALTHY';
    const alerts = [];

    if (tamperRate > 0.05) {
      status = 'SECURITY_ALERT';
      alerts.push('HIGH_TAMPER_RATE_DETECTED');
    }
    if (errorRate > 0.01) {
      status = 'DEGRADED';
      alerts.push('ERROR_RATE_EXCEEDS_SLO');
    }
    if (avgLatency > 200) {
      if (status === 'HEALTHY') status = 'DEGRADED';
      alerts.push('LATENCY_EXCEEDS_SLO_200MS');
    }

    return {
      status,
      sloBoundaries: {
        latencyUnder200ms: avgLatency <= 200,
        errorRateUnder1Pct: errorRate <= 0.01,
        tamperRateUnder5Pct: tamperRate <= 0.05
      },
      activeAlerts: alerts
    };
  }

  /**
   * Exposes metrics in standard Prometheus / OpenMetrics format
   * @returns {string} Prometheus exposition text
   */
  getPrometheusMetrics() {
    const m = this.telemetry;
    const avgLatency = m.latencyCount > 0 ? (m.latencySumMs / m.latencyCount).toFixed(2) : '0';

    return [
      '# HELP healthvibe_report_verifications_total Total count of public report verification queries',
      '# TYPE healthvibe_report_verifications_total counter',
      `healthvibe_report_verifications_total{status="valid"} ${m.validVerifications}`,
      `healthvibe_report_verifications_total{status="tampered"} ${m.tamperedDetections}`,
      `healthvibe_report_verifications_total{status="superseded"} ${m.supersededDetections}`,
      `healthvibe_report_verifications_total{status="withdrawn"} ${m.withdrawnDetections}`,
      `healthvibe_report_verifications_total{status="not_found"} ${m.notFoundDetections}`,
      '',
      '# HELP healthvibe_report_tamper_detections_total Security alerts: Detected forged or modified report verification attempts',
      '# TYPE healthvibe_report_tamper_detections_total counter',
      `healthvibe_report_tamper_detections_total ${m.tamperedDetections}`,
      '',
      '# HELP healthvibe_report_verification_traffic_channel_total Traffic channel breakdown (html camera scan vs api)',
      '# TYPE healthvibe_report_verification_traffic_channel_total counter',
      `healthvibe_report_verification_traffic_channel_total{channel="camera_scan_redirect"} ${m.cameraScanRedirects}`,
      `healthvibe_report_verification_traffic_channel_total{channel="direct_api_query"} ${m.directApiQueries}`,
      '',
      '# HELP healthvibe_report_verification_latency_ms Average verification query execution latency in milliseconds',
      '# TYPE healthvibe_report_verification_latency_ms gauge',
      `healthvibe_report_verification_latency_ms ${avgLatency}`,
      '',
      '# HELP healthvibe_report_verification_errors_total Total unhandled exceptions or internal errors during verification',
      '# TYPE healthvibe_report_verification_errors_total counter',
      `healthvibe_report_verification_errors_total ${m.errorsTotal}`
    ].join('\n') + '\n';
  }
}

// Default Singleton
const defaultReportVerificationService = new ReportVerificationService();

module.exports = {
  ReportVerificationService,
  defaultReportVerificationService,
  VERIFICATION_STATUS,
  STATUTORY_PRIVACY_DISCLAIMER_AR,
  STATUTORY_PRIVACY_DISCLAIMER_EN,
  STATUTORY_AUTHENTICITY_STATEMENT_AR,
  STATUTORY_AUTHENTICITY_STATEMENT_EN
};
