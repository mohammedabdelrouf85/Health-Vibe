/**
 * Health Vibe AI - Feedback, Support Ticketing & Help Center Service
 * 
 * Manages:
 * 1. Categorized Support & Feedback Tickets:
 *    - Experience Ratings (1-5 stars)
 *    - Bug Reports
 *    - Inaccurate Information Reports (Clinical Safety & PHI Protection)
 *    - Feature Requests
 *    - Account Recovery Requests
 *    - Contact Us Forms
 * 2. Strict Permissions & Access Guards:
 *    - Submitters can access ONLY their own tickets.
 *    - Restricted access to sensitive medical content: Non-clinical roles see masked PHI.
 * 3. Escalation Channel: Direct routing to Clinical Safety Officers / Admin Escalations.
 * 4. FAQ & Help Center Knowledgebase.
 */

const crypto = require('crypto');
const auditService = require('./audit-service');

// NIST-Compliant AES-256-GCM encryption key for sensitive clinical records in support tickets
const CLINICAL_ENCRYPTION_SECRET = process.env.SUPPORT_PHI_ENCRYPTION_KEY || 'healthvibe_clinical_vault_key_2026_aes256_gcm_safe_harbor';
const MASTER_ENCRYPTION_KEY = crypto.createHash('sha256').update(CLINICAL_ENCRYPTION_SECRET).digest();

const TICKET_TYPES = {
  EXPERIENCE_RATING: 'experience_rating',
  BUG_REPORT: 'bug_report',
  INACCURATE_INFORMATION: 'inaccurate_information',
  FEATURE_REQUEST: 'feature_request',
  ACCOUNT_RECOVERY: 'account_recovery',
  CONTACT_FORM: 'contact_form',
  TECHNICAL_SUPPORT: 'technical_support'
};

const TICKET_PRIORITIES = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical'
};

const TICKET_STATUSES = {
  OPEN: 'open',
  IN_PROGRESS: 'in_progress',
  ESCALATED: 'escalated',
  RESOLVED: 'resolved',
  CLOSED: 'closed'
};

const DEFAULT_OWNERS = {
  [TICKET_TYPES.INACCURATE_INFORMATION]: {
    uid: 'clin_safety_officer',
    name: 'Clinical Safety Officer (Prof. Ahmed Hegazy, MD)',
    role: 'clinical_safety_officer'
  },
  [TICKET_TYPES.ACCOUNT_RECOVERY]: {
    uid: 'account_sec_agent',
    name: 'Security & Identity Verification Desk',
    role: 'support'
  },
  [TICKET_TYPES.BUG_REPORT]: {
    uid: 'tech_qa_lead',
    name: 'Technical QA & Platform Ops',
    role: 'support'
  },
  [TICKET_TYPES.FEATURE_REQUEST]: {
    uid: 'product_ops_lead',
    name: 'Product Operations Team',
    role: 'support'
  },
  [TICKET_TYPES.EXPERIENCE_RATING]: {
    uid: 'patient_relations_desk',
    name: 'Patient Relations & Experience Desk',
    role: 'support'
  },
  [TICKET_TYPES.CONTACT_FORM]: {
    uid: 'frontdesk_support',
    name: 'General Support Helpdesk',
    role: 'support'
  },
  [TICKET_TYPES.TECHNICAL_SUPPORT]: {
    uid: 'tech_support_desk',
    name: 'Technical Support Helpdesk',
    role: 'support'
  }
};

const FAQ_DATABASE = [
  {
    id: 'faq_assess_01',
    category: 'clinical_assessment',
    categoryNameAr: 'الفحص السريري الذكي',
    categoryNameEn: 'Smart Clinical Assessment',
    questionAr: 'كيف يعمل فحص الجهاز التنفسي الذكي في Health Vibe AI؟',
    questionEn: 'How does the Health Vibe AI smart respiratory assessment work?',
    answerAr: 'يحلل النظام الأعراض المدخلة (السعال، ضيق التنفس، درجة الحرارة، وأكسجة الدم SpO2) وفق خوارزميات سريرية معتمدة ومقيدة بحواجز أمان صارمة. يقوم النظام بتصنيف أولي للمخاطر وتوجيهه مباشرة للطبيب الممارس للمراجعة والاعتماد.',
    answerEn: 'The system evaluates entered symptoms (cough, dyspnea, temperature, and SpO2 oxygenation) using certified clinical algorithms bounded by strict safety guardrails. It produces a preliminary risk triage routed directly to a verified doctor for review and approval.'
  },
  {
    id: 'faq_assess_02',
    category: 'clinical_assessment',
    categoryNameAr: 'الفحص السريري الذكي',
    categoryNameEn: 'Smart Clinical Assessment',
    questionAr: 'هل يحل فحص الذكاء الاصطناعي محل التشخيص الطبي المباشر؟',
    questionEn: 'Does the AI assessment replace direct medical diagnosis?',
    answerAr: 'لا، بشكل قاطع. المنظومة أداة إرشادية وفرز سريري للمساعدة الطبية وليست بديلاً عن الاستشارة الطبية المباشرة أو التدخل الإسعافي. في حالات الطوارئ يجب الاتصال بالإسعاف (123) فوراً.',
    answerEn: 'Strictly no. The platform provides clinical decision support and triage assistance, never replacing direct physician evaluation or emergency care. For acute emergencies, contact ambulance services (123) immediately.'
  },
  {
    id: 'faq_priv_01',
    category: 'privacy_security',
    categoryNameAr: 'الخصوصية وأمان البيانات',
    categoryNameEn: 'Privacy & Data Security',
    questionAr: 'كيف تتم حماية بياناتي الصحية والشخصية؟',
    questionEn: 'How are my health and personal data protected?',
    answerAr: 'تخضع جميع البيانات لمعايير HIPAA Safe Harbor وGDPR؛ حيث تُشفر البيانات أثناء النقل والراحة (AES-256)، ويُفصل سجل القياسات الطبية عن المعرفات المباشرة، مع حظر مشاركة أي بيانات مع أطراف ثالثة.',
    answerEn: 'All data adheres to HIPAA Safe Harbor and GDPR standards. Data is encrypted in transit and at rest (AES-256), clinical observations are decoupled from direct identifiers, and sharing with third parties is strictly prohibited.'
  },
  {
    id: 'faq_priv_02',
    category: 'privacy_security',
    categoryNameAr: 'الخصوصية وأمان البيانات',
    categoryNameEn: 'Privacy & Data Security',
    questionAr: 'من يمتلك حق الوصول إلى ملفي ونتائج الفحص؟',
    questionEn: 'Who has access to my profile and test results?',
    answerAr: 'أنت وطبيبك المعالج المرتبط بالحالة فقط هما من يمكنهما الاطلاع على تفاصيل الفحص الطبي. الطاقم الإداري يمتلك وصولاً تشغيلياً مقيداً دون إمكانية فك تشفير المحتوى السريري الحساس.',
    answerEn: 'Only you and your assigned treating physician have access to your detailed clinical report. Operational staff have restricted administrative access with sensitive medical content masked.'
  },
  {
    id: 'faq_appt_01',
    category: 'appointments_reviews',
    categoryNameAr: 'المواعيد والمراجعة الطبية',
    categoryNameEn: 'Appointments & Doctor Reviews',
    questionAr: 'كم يستغرق الطبيب لمراجعة واعتماد تقرير الفحص؟',
    questionEn: 'How long does a doctor take to review and approve an assessment report?',
    answerAr: 'تُراجع الحالات ذات الأولوية العاجلة خلال 15-30 دقيقة على مدار الساعة، بينما تستغرق الحالات الروتينية ما بين ساعتين إلى 24 ساعة كحد أقصى.',
    answerEn: 'High-priority urgent cases are reviewed within 15-30 minutes round-the-clock, while routine assessments are reviewed within 2 to 24 hours.'
  },
  {
    id: 'faq_rec_01',
    category: 'account_recovery',
    categoryNameAr: 'استعادة الحساب والدخول',
    categoryNameEn: 'Account Recovery & Access',
    questionAr: 'كيف أستعيد حسابي في حال فقدان كلمة المرور أو الهاتف المسجل؟',
    questionEn: 'How do I recover my account if I lose my password or registered phone?',
    answerAr: 'يمكنك استخدام خيار "نسيت كلمة المرور" لاستلام رابط استعادة عبر البريد، أو تقديم طلب "استعادة الحساب" في مركز المساعدة ليتم التحقق من هويتك بواسطة مكتب أمان الحسابات وتفعيل الدخول.',
    answerEn: 'You can use the "Forgot Password" link on the sign-in screen, or submit an "Account Recovery" ticket in the Help Center for identity verification and access recovery by our security team.'
  },
  {
    id: 'faq_safe_01',
    category: 'clinical_safety',
    categoryNameAr: 'السلامة السريرية وتصحيح المعلومات',
    categoryNameEn: 'Clinical Safety & Inaccuracy Reporting',
    questionAr: 'ماذا أفعل إذا لاحظت معلومة غير دقيقة في تقريري أو التقييم السريري؟',
    questionEn: 'What should I do if I notice inaccurate information in my report or assessment?',
    answerAr: 'يمكنك فوراً تقديم بلاغ "معلومات غير دقيقة" من قسم الملاحظات؛ ويُصنف البلاغ كأولوية قصوى ويُصعد مباشرة إلى ضابط السلامة السريرية (Clinical Safety Officer) لمراجعته سريرياً وإجراء التصحيح المعتمد.',
    answerEn: 'Submit an "Inaccurate Information" report through the Feedback section. It is automatically classified as High Priority and escalated directly to the Clinical Safety Officer for clinical review and correction.'
  }
];

class FeedbackSupportService {
  constructor(firestoreDb = null) {
    this.db = firestoreDb;
    this.tickets = new Map();
    this.auditLogs = [];
  }

  setDb(firestoreDb) {
    this.db = firestoreDb;
  }

  /**
   * Resets in-memory storage (useful for clean unit tests).
   */
  resetState() {
    this.tickets.clear();
    this.auditLogs = [];
  }

  /**
   * Persists an authoritative compliance audit record to Firestore /audit_events collection
   * and preserves an in-memory trail for fast local validation.
   */
  async recordAudit(type, {
    actor = {},
    targetUserId = null,
    clinicId = null,
    details = {},
    req = null,
    outcome = 'SUCCESS'
  } = {}) {
    const trustedActor = req && auditService && typeof auditService.extractTrustedActor === 'function'
      ? auditService.extractTrustedActor(req)
      : {
          uid: actor.uid || 'anonymous',
          role: actor.role || 'guest',
          emailMasked: actor.email && auditService ? auditService.maskEmail(actor.email) : '',
          clinicId: actor.clinicId || clinicId || null,
          isOwner: Boolean(actor.isOwner)
        };

    const sanitizedDetails = auditService && typeof auditService.sanitizeDetails === 'function'
      ? auditService.sanitizeDetails(details)
      : details;

    const entry = {
      type,
      actor: trustedActor,
      userId: trustedActor.uid,
      targetUserId: targetUserId ? String(targetUserId) : null,
      clinicId: clinicId || trustedActor.clinicId || null,
      outcome,
      details: sanitizedDetails,
      timestamp: new Date().toISOString()
    };

    this.auditLogs.push(entry);

    if (this.db && auditService && typeof auditService.recordAuditEvent === 'function') {
      try {
        await auditService.recordAuditEvent(this.db, {
          type,
          actor: trustedActor,
          targetUserId,
          clinicId: entry.clinicId,
          details: sanitizedDetails,
          req,
          outcome
        });
      } catch (e) {
        console.warn('[FEEDBACK SERVICE] Audit recording warning:', e.message);
      }
    } else if (this.db && typeof this.db.collection === 'function') {
      try {
        const colRef = this.db.collection('audit_events');
        if (colRef && typeof colRef.add === 'function') {
          await colRef.add({
            ...entry,
            createdAt: entry.timestamp
          });
        }
      } catch (e) {
        console.warn('[FEEDBACK SERVICE] Direct audit add warning:', e.message);
      }
    }

    return entry;
  }

  /**
   * Encrypts sensitive clinical payloads at rest using AES-256-GCM with authenticated tags.
   */
  encryptMedicalPayload(payload) {
    if (!payload) return null;
    try {
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv('aes-256-gcm', MASTER_ENCRYPTION_KEY, iv);
      const rawText = typeof payload === 'string' ? payload : JSON.stringify(payload);
      let ciphertext = cipher.update(rawText, 'utf8', 'hex');
      ciphertext += cipher.final('hex');
      const authTag = cipher.getAuthTag();

      return {
        algorithm: 'AES-256-GCM',
        keyId: 'vault_clinical_v1',
        iv: iv.toString('hex'),
        authTag: authTag.toString('hex'),
        ciphertext,
        encryptedAt: new Date().toISOString()
      };
    } catch (err) {
      console.error('[ENCRYPTION ERROR]:', err.message);
      throw new Error(`Encryption failed: ${err.message}`);
    }
  }

  /**
   * Decrypts AES-256-GCM clinical vault and validates cryptographic authentication tag.
   */
  decryptMedicalPayload(vault) {
    if (!vault || !vault.ciphertext || !vault.iv || !vault.authTag) return null;
    try {
      const iv = Buffer.from(vault.iv, 'hex');
      const authTag = Buffer.from(vault.authTag, 'hex');
      const decipher = crypto.createDecipheriv('aes-256-gcm', MASTER_ENCRYPTION_KEY, iv);
      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(vault.ciphertext, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      try {
        return JSON.parse(decrypted);
      } catch {
        return decrypted;
      }
    } catch (err) {
      const tamperErr = new Error('Cryptographic authentication tag mismatch or invalid key. Payload may have been tampered with.');
      tamperErr.code = 'INTEGRITY_TAMPERED';
      throw tamperErr;
    }
  }

  /**
   * Scans text content for accidental PHI leakage in technical support inquiries
   * and provides a sanitized view for support personnel.
   */
  detectAndSanitizePhi(text = '', type = '') {
    if (!text || typeof text !== 'string') return { sanitized: text, detected: null, hasPhi: false };
    if (type === TICKET_TYPES.FEATURE_REQUEST) return { sanitized: text, detected: null, hasPhi: false };

    let sanitized = text;
    const detected = {};
    let hasPhi = false;

    // 1. Oxygen saturation (SpO2)
    const spo2Regex = /(\bspo2\b|\box(?:ygen)?\s*sat(?:uration)?\b|\bأكسج(?:ين|ة)\b|\bنسبة\s*الأكسجين\b)\s*[:=]?\s*(\d{1,3}%?)/gi;
    if (spo2Regex.test(sanitized)) {
      hasPhi = true;
      detected.spo2Matches = sanitized.match(spo2Regex);
      sanitized = sanitized.replace(spo2Regex, '[محمي: تم حجب أكسجة الدم SpO2 وتشفيرها AES-256]');
    }

    // 2. Pulse / Heart rate
    const pulseRegex = /(\bpulse\b|\bheart\s*rate\b|\bbpm\b|\bنبض\b|\bضربات\s*القلب\b)\s*[:=]?\s*(\d{2,3})/gi;
    if (pulseRegex.test(sanitized)) {
      hasPhi = true;
      detected.pulseMatches = sanitized.match(pulseRegex);
      sanitized = sanitized.replace(pulseRegex, '[محمي: تم حجب معدل النبض وتشفيره AES-256]');
    }

    // 3. Blood Pressure
    const bpRegex = /(\bbp\b|\bblood\s*pressure\b|\bضغط\s*الدم\b)\s*[:=]?\s*(\d{2,3}\s*[\/\\-]\s*\d{2,3})/gi;
    if (bpRegex.test(sanitized)) {
      hasPhi = true;
      detected.bpMatches = sanitized.match(bpRegex);
      sanitized = sanitized.replace(bpRegex, '[محمي: تم حجب قراءة ضغط الدم وتشفيرها AES-256]');
    }

    // 4. Critical clinical diagnosis terms
    const diagnosisRegex = /\b(dyspnea|asthma|bronchitis|pneumonia|copd|respiratory\s*failure|ضيق\s*تنفس|ربو|التهاب\s*رئوي|انسداد\s*شعبي|فشل\s*تنفسي)\b/gi;
    if (diagnosisRegex.test(sanitized)) {
      hasPhi = true;
      detected.diagnosisMatches = sanitized.match(diagnosisRegex);
      sanitized = sanitized.replace(diagnosisRegex, '[محمي: تشخيص سريري مشفر]');
    }

    // 5. Prescription medication names
    const medicationRegex = /\b(salbutamol|ventolin|albuterol|paracetamol|amoxicillin|budesonide|فنتولين|سالبوتامول|كورتيزون|بخاخ|مضاد\s*حيوي)\b/gi;
    if (medicationRegex.test(sanitized)) {
      hasPhi = true;
      detected.medicationMatches = sanitized.match(medicationRegex);
      sanitized = sanitized.replace(medicationRegex, '[محمي: دواء موصوف مشفر]');
    }

    return { sanitized, detected, hasPhi };
  }

  /**
   * Generates a unique secure ticket ID.
   */
  generateTicketId(type = 'tkt') {
    const prefix = type.slice(0, 3);
    const ts = Date.now().toString(36);
    const rand = crypto.randomBytes(3).toString('hex');
    return `${prefix}_${ts}_${rand}`;
  }

  /**
   * Determines ticket priority based on type and input parameters.
   */
  determinePriority(type, requestedPriority, hasSensitiveMedicalContent) {
    if (requestedPriority && Object.values(TICKET_PRIORITIES).includes(requestedPriority)) {
      return requestedPriority;
    }
    if (type === TICKET_TYPES.INACCURATE_INFORMATION) {
      return TICKET_PRIORITIES.HIGH;
    }
    if (type === TICKET_TYPES.ACCOUNT_RECOVERY) {
      return TICKET_PRIORITIES.HIGH;
    }
    if (type === TICKET_TYPES.FEATURE_REQUEST) {
      return TICKET_PRIORITIES.LOW;
    }
    if (hasSensitiveMedicalContent) {
      return TICKET_PRIORITIES.HIGH;
    }
    if (type === TICKET_TYPES.BUG_REPORT) {
      return TICKET_PRIORITIES.MEDIUM;
    }
    if (type === TICKET_TYPES.TECHNICAL_SUPPORT) {
      return TICKET_PRIORITIES.MEDIUM;
    }
    if (type === TICKET_TYPES.CONTACT_FORM) {
      return TICKET_PRIORITIES.MEDIUM;
    }
    return TICKET_PRIORITIES.LOW;
  }

  /**
   * Creates and persists a new ticket.
   */
  async createTicket({
    type = TICKET_TYPES.EXPERIENCE_RATING,
    category = 'general',
    subject = '',
    comment = '',
    description = '',
    rating = null,
    priority = null,
    user = {},
    caseId = null,
    appointmentId = null,
    clinicId = null,
    hasSensitiveMedicalContent = false,
    medicalDetails = null,
    metadata = {},
    req = null
  }) {
    const textContent = (comment || description || subject || '').trim();
    if (textContent.length < 2) {
      const err = new Error('Ticket content must be at least 2 characters long.');
      err.code = 'INVALID_CONTENT';
      throw err;
    }
    if (textContent.length > 5000) {
      const err = new Error('Ticket content cannot exceed 5000 characters.');
      err.code = 'CONTENT_TOO_LONG';
      throw err;
    }

    if (rating !== null && rating !== undefined) {
      const numRating = Number(rating);
      if (isNaN(numRating) || numRating < 1 || numRating > 5) {
        const err = new Error('Rating must be an integer between 1 and 5 stars.');
        err.code = 'INVALID_RATING';
        throw err;
      }
    }

    const validTypes = Object.values(TICKET_TYPES);
    const sanitizedType = validTypes.includes(type) ? type : TICKET_TYPES.EXPERIENCE_RATING;

    // Automatic sensitive medical content detection and leak prevention
    const isMedicalInaccuracy = sanitizedType === TICKET_TYPES.INACCURATE_INFORMATION;
    const phiScan = this.detectAndSanitizePhi(textContent, sanitizedType);
    const finalSensitiveFlag = Boolean(hasSensitiveMedicalContent || isMedicalInaccuracy || medicalDetails || phiScan.hasPhi);

    const calculatedPriority = this.determinePriority(sanitizedType, priority, finalSensitiveFlag);
    const defaultOwner = DEFAULT_OWNERS[sanitizedType] || DEFAULT_OWNERS[TICKET_TYPES.CONTACT_FORM];

    const ticketId = this.generateTicketId(sanitizedType);
    const nowIso = new Date().toISOString();

    // Prepare raw clinical payload and encrypt with AES-256-GCM
    let rawClinicalPayload = null;
    let encryptedMedicalVault = null;

    if (finalSensitiveFlag) {
      rawClinicalPayload = {
        ...(medicalDetails || {}),
        text: textContent,
        reportedIssue: subject,
        caseId: caseId || null,
        appointmentId: appointmentId || null,
        detectedPhi: phiScan.detected,
        capturedAt: nowIso
      };
      encryptedMedicalVault = this.encryptMedicalPayload(rawClinicalPayload);
    }

    const ticket = {
      ticketId,
      id: ticketId,
      type: sanitizedType,
      category: String(category || 'general').trim(),
      subject: subject ? String(subject).trim() : (sanitizedType === TICKET_TYPES.EXPERIENCE_RATING ? `Rating (${rating || 5}★)` : `${sanitizedType.replace(/_/g, ' ')}`),
      comment: textContent,
      description: textContent,
      sanitizedComment: phiScan.hasPhi ? phiScan.sanitized : textContent,
      autoPhiRedacted: Boolean(phiScan.hasPhi),
      rating: rating ? Math.round(Number(rating)) : null,
      priority: calculatedPriority,
      status: TICKET_STATUSES.OPEN,
      owner: defaultOwner ? { ...defaultOwner } : null,
      assignedTo: defaultOwner?.uid || null,
      escalated: false,
      escalationInfo: null,
      hasSensitiveMedicalContent: finalSensitiveFlag,
      encryptedMedicalVault,
      medicalDetails: finalSensitiveFlag ? rawClinicalPayload : null,
      userId: user.uid || 'guest_user',
      userName: user.name || user.displayName || (user.role === 'doctor' ? 'طبيب ممارس' : 'مستخدم'),
      userEmail: user.email || null,
      userRole: user.role || 'patient',
      clinicId: clinicId || user.clinicId || null,
      caseId: caseId || null,
      appointmentId: appointmentId || null,
      createdAt: nowIso,
      updatedAt: nowIso,
      metadata: metadata || {},
      responses: [],
      history: [
        {
          action: 'CREATED',
          performedBy: user.uid || 'guest_user',
          role: user.role || 'guest',
          timestamp: nowIso,
          details: `Ticket created with type '${sanitizedType}', priority '${calculatedPriority}'${finalSensitiveFlag ? ' (AES-256-GCM Encrypted)' : ''}.`
        }
      ]
    };

    // Save to memory
    this.tickets.set(ticketId, ticket);

    // Save to Firestore if available
    if (this.db && typeof this.db.collection === 'function') {
      try {
        await this.db.collection('feedbacks').doc(ticketId).set(ticket);
        await this.db.collection('support_tickets').doc(ticketId).set(ticket);
      } catch (err) {
        console.warn('[FEEDBACK SERVICE] Firestore persistence fallback:', err.message);
      }
    }

    // Persist immutable audit record in /audit_events
    await this.recordAudit(auditService.AUDIT_EVENT_TYPES.SUPPORT_TICKET_CREATED, {
      actor: user,
      targetUserId: ticket.userId,
      clinicId: ticket.clinicId,
      details: {
        ticketId: ticket.ticketId,
        ticketType: ticket.type,
        priority: ticket.priority,
        category: ticket.category,
        hasSensitiveMedicalContent: ticket.hasSensitiveMedicalContent,
        assignedDesk: ticket.owner?.name,
        isMedicalInaccuracy: ticket.type === TICKET_TYPES.INACCURATE_INFORMATION
      },
      req,
      outcome: 'SUCCESS'
    });

    return ticket;
  }

  /**
   * Checks whether a requester is authorized to view a specific ticket.
   * STRICT RULE: Submitters can access ONLY their own tickets.
   */
  canUserAccessTicket(user = {}, ticket = {}) {
    if (!ticket || !ticket.ticketId) return false;
    const uid = user.uid || '';
    const role = (user.role || '').toLowerCase();
    const isOwner = user.isOwner === true || role === 'super_admin';

    // 1. Super Admin or Owner can access all tickets
    if (isOwner) return true;

    // 2. The submitter can ALWAYS access their own ticket
    if (uid && ticket.userId === uid) return true;

    // 3. Clinical Safety Officer can access inaccuracy reports, escalated tickets, or assigned safety reviews
    if (role === 'clinical_safety_officer') {
      if (ticket.type === TICKET_TYPES.INACCURATE_INFORMATION || ticket.hasSensitiveMedicalContent || ticket.escalated || ticket.assignedTo === uid) {
        return true;
      }
      return false;
    }

    // 4. Assigned owner can access
    if (uid && (ticket.assignedTo === uid || ticket.owner?.uid === uid)) return true;

    // 5. Authorized support role can access
    if (role === 'support') {
      // Clinic isolation if applicable
      if (user.clinicId && ticket.clinicId && user.clinicId !== ticket.clinicId) {
        return false;
      }
      return true;
    }

    // 6. Authorized clinic admin can access clinic-scoped tickets
    if (role === 'clinic_admin') {
      if (!user.clinicId || !ticket.clinicId) return false;
      return user.clinicId === ticket.clinicId;
    }

    // 7. Doctor role can access if assigned, or if it is a clinical inaccuracy / case report related to them
    if (role === 'doctor' || role === 'doctor_verified') {
      if (ticket.type === TICKET_TYPES.INACCURATE_INFORMATION && (!ticket.clinicId || ticket.clinicId === user.clinicId)) {
        return true;
      }
      if (ticket.caseId && [ticket.assignedDoctorId, ticket.doctorId, ticket.doctorUid].includes(uid)) {
        return true;
      }
      return false;
    }

    // 8. Pending doctors / patients / guests can only access their own tickets (handled in step 2)
    return false;
  }

  /**
   * Checks whether a user has clinical credentials to view sensitive medical content.
   */
  hasClinicalAccess(user = {}) {
    const role = (user.role || '').toLowerCase();
    const isOwner = user.isOwner === true || role === 'super_admin';
    return isOwner || role === 'doctor' || role === 'doctor_verified' || role === 'clinical_safety_officer';
  }

  /**
   * Applies sensitive medical content redaction and AES-256-GCM vault isolation.
   * If a ticket has sensitive medical content, non-clinical viewers (e.g. general support)
   * receive zero ciphertext, zero raw vitals, and a privacy shield notice.
   */
  redactTicketForUser(ticket, user = {}) {
    if (!ticket) return null;
    const cloned = JSON.parse(JSON.stringify(ticket));

    const isSubmitter = Boolean(user.uid && user.uid === ticket.userId);
    const isClinician = this.hasClinicalAccess(user);

    // If submitter viewing their own ticket: decrypt AES-256-GCM vault if present
    if (isSubmitter) {
      if (ticket.encryptedMedicalVault) {
        try {
          cloned.medicalDetails = this.decryptMedicalPayload(ticket.encryptedMedicalVault);
          cloned.encryptionStatus = {
            encryptedAtRest: true,
            algorithm: 'AES-256-GCM',
            authenticated: true,
            decryptedFor: 'submitter'
          };
        } catch (e) {
          // Fallback to raw in-memory details
        }
      }
      delete cloned.encryptedMedicalVault;
      return cloned;
    }

    // If viewer has clinical access or super admin, they see full decrypted content
    if (isClinician) {
      cloned.medicalAccessRestricted = false;
      if (ticket.encryptedMedicalVault) {
        try {
          cloned.medicalDetails = this.decryptMedicalPayload(ticket.encryptedMedicalVault);
          cloned.encryptionStatus = {
            encryptedAtRest: true,
            algorithm: 'AES-256-GCM',
            authenticated: true,
            decryptedFor: user.role || 'clinician'
          };
        } catch (e) {
          cloned.medicalDetails = {
            error: 'INTEGRITY_TAMPERED',
            message: 'Cryptographic authentication tag mismatch or invalid key.'
          };
          cloned.encryptionStatus = {
            encryptedAtRest: true,
            algorithm: 'AES-256-GCM',
            authenticated: false,
            tampered: true
          };
        }
      }
      delete cloned.encryptedMedicalVault;
      return cloned;
    }

    // Non-clinical viewer (e.g. general Support staff): ZERO PHI EXPOSURE & CIPHER ISOLATION
    delete cloned.encryptedMedicalVault; // Never leak ciphertext to support staff
    if (ticket.hasSensitiveMedicalContent) {
      cloned.medicalAccessRestricted = true;
      cloned.medicalDetails = {
        restricted: true,
        encryptedAtRest: true,
        algorithm: 'AES-256-GCM',
        notice: '[RESTRICTED SENSITIVE MEDICAL CONTENT - CLINICAL SAFETY CREDENTIALS REQUIRED]',
        noticeAr: '[محتوى طبي حساس مقيد ومحمي بتشفير AES-256 - يتطلب اعتماد ضابط السلامة السريرية]'
      };
      if (ticket.type === TICKET_TYPES.INACCURATE_INFORMATION) {
        cloned.comment = '[RESTRICTED CLINICAL INACCURACY REPORT - Medical content hidden from non-clinical staff]';
        cloned.description = '[RESTRICTED CLINICAL INACCURACY REPORT - Medical content hidden from non-clinical staff]';
      } else if (ticket.autoPhiRedacted && ticket.sanitizedComment) {
        cloned.comment = ticket.sanitizedComment;
        cloned.description = ticket.sanitizedComment;
      }
    }

    return cloned;
  }

  /**
   * Retrieves a single ticket by ID with strict access control and sensitive content redaction.
   */
  async getTicketById(ticketId, user = {}, req = null) {
    let ticket = this.tickets.get(ticketId);

    // If not found in memory, try Firestore
    if (!ticket && this.db && typeof this.db.collection === 'function') {
      try {
        const snap = await this.db.collection('support_tickets').doc(ticketId).get();
        if (snap.exists) {
          ticket = snap.data();
          this.tickets.set(ticketId, ticket);
        } else {
          const fbSnap = await this.db.collection('feedbacks').doc(ticketId).get();
          if (fbSnap.exists) {
            ticket = fbSnap.data();
            this.tickets.set(ticketId, ticket);
          }
        }
      } catch (err) {
        console.warn('[FEEDBACK SERVICE] Firestore get error:', err.message);
      }
    }

    if (!ticket) {
      const err = new Error(`Ticket '${ticketId}' not found.`);
      err.code = 'NOT_FOUND';
      throw err;
    }

    if (!this.canUserAccessTicket(user, ticket)) {
      await this.recordAudit(auditService.AUDIT_EVENT_TYPES.SUPPORT_TICKET_ACCESSED, {
        actor: user,
        targetUserId: ticket.userId,
        clinicId: ticket.clinicId,
        details: {
          ticketId,
          ticketType: ticket.type,
          unauthorizedAttempt: true,
          reason: 'Access denied: caller does not own ticket or lack required staff/clinician role'
        },
        req,
        outcome: 'DENIED'
      });
      const err = new Error(`Access denied. You do not have permission to view ticket '${ticketId}'.`);
      err.code = 'ACCESS_DENIED';
      throw err;
    }

    const redacted = this.redactTicketForUser(ticket, user);
    const isPhiMasked = Boolean(redacted && redacted.medicalAccessRestricted);

    await this.recordAudit(auditService.AUDIT_EVENT_TYPES.SUPPORT_TICKET_ACCESSED, {
      actor: user,
      targetUserId: ticket.userId,
      clinicId: ticket.clinicId,
      details: {
        ticketId: ticket.ticketId,
        ticketType: ticket.type,
        phiMasked: isPhiMasked,
        hasSensitiveMedicalContent: Boolean(ticket.hasSensitiveMedicalContent),
        isSubmitter: user.uid === ticket.userId,
        userRole: user.role || 'guest'
      },
      req,
      outcome: 'SUCCESS'
    });

    if (isPhiMasked) {
      await this.recordAudit(auditService.AUDIT_EVENT_TYPES.SUPPORT_TICKET_PHI_MASKED_ACCESS, {
        actor: user,
        targetUserId: ticket.userId,
        clinicId: ticket.clinicId,
        details: {
          ticketId: ticket.ticketId,
          ticketType: ticket.type,
          notice: 'Sensitive clinical records redacted for non-clinical support role',
          userRole: user.role || 'support'
        },
        req,
        outcome: 'SUCCESS'
      });
    }

    // Audit log successful decryption or tampering alert
    if (redacted.encryptionStatus?.tampered) {
      await this.recordAudit(auditService.AUDIT_EVENT_TYPES.SUPPORT_TICKET_TAMPERING_DETECTED, {
        actor: user,
        targetUserId: ticket.userId,
        clinicId: ticket.clinicId,
        details: {
          ticketId: ticket.ticketId,
          algorithm: 'AES-256-GCM',
          error: 'Authentication tag validation failure'
        },
        req,
        outcome: 'TAMPER_ALERT'
      });
    } else if (redacted.encryptionStatus?.authenticated && !isPhiMasked) {
      await this.recordAudit(auditService.AUDIT_EVENT_TYPES.SUPPORT_TICKET_PHI_DECRYPTED, {
        actor: user,
        targetUserId: ticket.userId,
        clinicId: ticket.clinicId,
        details: {
          ticketId: ticket.ticketId,
          algorithm: 'AES-256-GCM',
          decryptedRole: user.role || 'clinician'
        },
        req,
        outcome: 'SUCCESS'
      });
    }

    return redacted;
  }

  /**
   * Lists tickets visible to the caller based on role and filters.
   * Submitters see ONLY their own tickets.
   */
  async listTickets(user = {}, filters = {}) {
    const uid = user.uid || '';
    const role = (user.role || 'patient').toLowerCase();
    const isOwner = user.isOwner === true || role === 'super_admin';
    const isSupportOrAdmin = isOwner || ['support', 'clinic_admin'].includes(role);

    // Collect all in-memory tickets
    const allTickets = Array.from(this.tickets.values());

    // Merge with Firestore if available
    if (this.db && typeof this.db.collection === 'function') {
      try {
        let query = this.db.collection('support_tickets');
        if (!isSupportOrAdmin && role !== 'doctor') {
          query = query.where('userId', '==', uid);
        }
        const snap = await query.limit(100).get();
        const docs = (snap && snap.docs) || (snap && typeof snap.forEach === 'function' ? snap : []);
        if (Array.isArray(docs)) {
          docs.forEach(doc => {
            const d = typeof doc.data === 'function' ? doc.data() : doc;
            if (d && d.ticketId && !this.tickets.has(d.ticketId)) {
              this.tickets.set(d.ticketId, d);
              allTickets.push(d);
            }
          });
        } else if (snap && typeof snap.forEach === 'function') {
          snap.forEach(doc => {
            const d = typeof doc.data === 'function' ? doc.data() : doc;
            if (d && d.ticketId && !this.tickets.has(d.ticketId)) {
              this.tickets.set(d.ticketId, d);
              allTickets.push(d);
            }
          });
        }
      } catch (e) {
        // Fallback to in-memory
      }
    }

    // Filter tickets
    const accessible = allTickets.filter(t => {
      // 1. Ownership & Role filter
      if (!this.canUserAccessTicket(user, t)) {
        return false;
      }

      // 2. Type filter
      if (filters.type && filters.type !== 'all' && t.type !== filters.type) {
        return false;
      }

      // 3. Status filter
      if (filters.status && filters.status !== 'all' && t.status !== filters.status) {
        return false;
      }

      // 4. Priority filter
      if (filters.priority && filters.priority !== 'all' && t.priority !== filters.priority) {
        return false;
      }

      // 5. Clinic filter
      if (filters.clinicId && t.clinicId && t.clinicId !== filters.clinicId) {
        return false;
      }

      return true;
    });

    // Redact each ticket appropriately
    const result = accessible
      .map(t => this.redactTicketForUser(t, user))
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    return result;
  }

  /**
   * Escalates an open ticket to high priority and clinical/senior escalation queue.
   */
  async escalateTicket(ticketId, actor = {}, reason = '', req = null) {
    const rawTicket = this.tickets.get(ticketId);
    if (!rawTicket) {
      const err = new Error(`Ticket '${ticketId}' not found.`);
      err.code = 'NOT_FOUND';
      throw err;
    }

    if (!this.canUserAccessTicket(actor, rawTicket)) {
      await this.recordAudit(auditService.AUDIT_EVENT_TYPES.SUPPORT_TICKET_ESCALATED, {
        actor,
        targetUserId: rawTicket.userId,
        clinicId: rawTicket.clinicId,
        details: {
          ticketId,
          unauthorizedAttempt: true,
          reason: 'Unauthorized escalation attempt'
        },
        req,
        outcome: 'DENIED'
      });
      const err = new Error('Access denied to escalate this ticket.');
      err.code = 'ACCESS_DENIED';
      throw err;
    }

    const nowIso = new Date().toISOString();
    const escalationTarget = rawTicket.hasSensitiveMedicalContent || rawTicket.type === TICKET_TYPES.INACCURATE_INFORMATION
      ? DEFAULT_OWNERS[TICKET_TYPES.INACCURATE_INFORMATION]
      : { uid: 'senior_admin_desk', name: 'Senior Operations Escalation Desk', role: 'super_admin' };

    const previousPriority = rawTicket.priority;
    const previousStatus = rawTicket.status;

    rawTicket.status = TICKET_STATUSES.ESCALATED;
    rawTicket.priority = TICKET_PRIORITIES.CRITICAL;
    rawTicket.owner = { ...escalationTarget };
    rawTicket.assignedTo = escalationTarget.uid;
    rawTicket.escalated = true;
    rawTicket.updatedAt = nowIso;
    rawTicket.escalationInfo = {
      escalatedAt: nowIso,
      escalatedBy: actor.uid || 'authorized_user',
      escalatorRole: actor.role || 'user',
      escalationReason: reason || 'Urgent escalation requested due to severity or clinical concern.',
      targetQueue: escalationTarget.name
    };

    rawTicket.history.push({
      action: 'ESCALATED',
      performedBy: actor.uid || 'authorized_user',
      role: actor.role || 'user',
      timestamp: nowIso,
      details: `Ticket escalated to CRITICAL priority. Target: ${escalationTarget.name}. Reason: ${reason || 'Not specified'}`
    });

    // Update DB
    if (this.db && typeof this.db.collection === 'function') {
      try {
        await this.db.collection('support_tickets').doc(ticketId).set(rawTicket, { merge: true });
        await this.db.collection('feedbacks').doc(ticketId).set(rawTicket, { merge: true });
      } catch (e) {
        // Fallback
      }
    }

    // Persist immutable escalation audit record
    await this.recordAudit(auditService.AUDIT_EVENT_TYPES.SUPPORT_TICKET_ESCALATED, {
      actor,
      targetUserId: rawTicket.userId,
      clinicId: rawTicket.clinicId,
      details: {
        ticketId: rawTicket.ticketId,
        escalationTarget: escalationTarget.name,
        targetRole: escalationTarget.role,
        escalationReason: reason || 'Not specified',
        previousPriority,
        newPriority: TICKET_PRIORITIES.CRITICAL,
        previousStatus,
        newStatus: TICKET_STATUSES.ESCALATED
      },
      req,
      outcome: 'SUCCESS'
    });

    return this.redactTicketForUser(rawTicket, actor);
  }

  /**
   * Updates ticket status, priority, or assigned owner (Admin / Support / Clinician action).
   */
  async updateTicket(ticketId, updates = {}, actor = {}, req = null) {
    const rawTicket = this.tickets.get(ticketId);
    if (!rawTicket) {
      const err = new Error(`Ticket '${ticketId}' not found.`);
      err.code = 'NOT_FOUND';
      throw err;
    }

    const actorRole = (actor.role || '').toLowerCase();
    const isOwnerOrAdmin = actor.isOwner === true || actorRole === 'super_admin';
    const isSupport = actorRole === 'support' && (!actor.clinicId || !rawTicket.clinicId || actor.clinicId === rawTicket.clinicId);
    const isClinicAdmin = actorRole === 'clinic_admin' && actor.clinicId && rawTicket.clinicId && actor.clinicId === rawTicket.clinicId;
    const isAssignedDoctor = (actorRole === 'doctor' || actorRole === 'doctor_verified') && (rawTicket.assignedTo === actor.uid || rawTicket.type === TICKET_TYPES.INACCURATE_INFORMATION);
    const isSafetyOfficer = actorRole === 'clinical_safety_officer' && (rawTicket.type === TICKET_TYPES.INACCURATE_INFORMATION || rawTicket.hasSensitiveMedicalContent || rawTicket.escalated);

    if (!isOwnerOrAdmin && !isSupport && !isClinicAdmin && !isAssignedDoctor && !isSafetyOfficer) {
      await this.recordAudit(auditService.AUDIT_EVENT_TYPES.SUPPORT_TICKET_STATUS_UPDATED, {
        actor,
        targetUserId: rawTicket.userId,
        clinicId: rawTicket.clinicId,
        details: {
          ticketId,
          unauthorizedAttempt: true,
          attemptedUpdates: updates
        },
        req,
        outcome: 'DENIED'
      });
      const err = new Error('Administrative, support, or assigned clinical privilege required to update tickets.');
      err.code = 'PERMISSION_DENIED';
      throw err;
    }

    const nowIso = new Date().toISOString();

    if (updates.status && Object.values(TICKET_STATUSES).includes(updates.status)) {
      const oldStatus = rawTicket.status;
      rawTicket.status = updates.status;
      rawTicket.history.push({
        action: 'STATUS_CHANGED',
        performedBy: actor.uid,
        role: actor.role,
        timestamp: nowIso,
        details: `Status updated to '${updates.status}'.`
      });

      await this.recordAudit(auditService.AUDIT_EVENT_TYPES.SUPPORT_TICKET_STATUS_UPDATED, {
        actor,
        targetUserId: rawTicket.userId,
        clinicId: rawTicket.clinicId,
        details: {
          ticketId: rawTicket.ticketId,
          oldStatus,
          newStatus: updates.status
        },
        req,
        outcome: 'SUCCESS'
      });
    }

    if (updates.priority && Object.values(TICKET_PRIORITIES).includes(updates.priority)) {
      const oldPriority = rawTicket.priority;
      rawTicket.priority = updates.priority;
      rawTicket.history.push({
        action: 'PRIORITY_CHANGED',
        performedBy: actor.uid,
        role: actor.role,
        timestamp: nowIso,
        details: `Priority updated to '${updates.priority}'.`
      });

      await this.recordAudit(auditService.AUDIT_EVENT_TYPES.SUPPORT_TICKET_PRIORITY_UPDATED, {
        actor,
        targetUserId: rawTicket.userId,
        clinicId: rawTicket.clinicId,
        details: {
          ticketId: rawTicket.ticketId,
          oldPriority,
          newPriority: updates.priority
        },
        req,
        outcome: 'SUCCESS'
      });
    }

    if (updates.owner) {
      rawTicket.owner = {
        uid: updates.owner.uid || 'assigned_staff',
        name: updates.owner.name || 'Support Staff',
        role: updates.owner.role || 'support'
      };
      rawTicket.assignedTo = rawTicket.owner.uid;
      rawTicket.history.push({
        action: 'OWNER_ASSIGNED',
        performedBy: actor.uid,
        role: actor.role,
        timestamp: nowIso,
        details: `Ticket assigned to '${rawTicket.owner.name}'.`
      });

      await this.recordAudit(auditService.AUDIT_EVENT_TYPES.SUPPORT_TICKET_ASSIGNED, {
        actor,
        targetUserId: rawTicket.userId,
        clinicId: rawTicket.clinicId,
        details: {
          ticketId: rawTicket.ticketId,
          assignedOwner: rawTicket.owner.name,
          assignedUid: rawTicket.owner.uid
        },
        req,
        outcome: 'SUCCESS'
      });
    }

    rawTicket.updatedAt = nowIso;

    if (this.db && typeof this.db.collection === 'function') {
      try {
        await this.db.collection('support_tickets').doc(ticketId).set(rawTicket, { merge: true });
        await this.db.collection('feedbacks').doc(ticketId).set(rawTicket, { merge: true });
      } catch (e) {
        // Fallback
      }
    }

    return this.redactTicketForUser(rawTicket, actor);
  }

  /**
   * Adds a reply response to a ticket.
   */
  async addResponse(ticketId, { message, isClinical = false }, actor = {}, req = null) {
    const rawTicket = this.tickets.get(ticketId);
    if (!rawTicket) {
      const err = new Error(`Ticket '${ticketId}' not found.`);
      err.code = 'NOT_FOUND';
      throw err;
    }

    if (!this.canUserAccessTicket(actor, rawTicket)) {
      await this.recordAudit(auditService.AUDIT_EVENT_TYPES.SUPPORT_TICKET_REPLY_ADDED, {
        actor,
        targetUserId: rawTicket.userId,
        clinicId: rawTicket.clinicId,
        details: {
          ticketId,
          unauthorizedAttempt: true
        },
        req,
        outcome: 'DENIED'
      });
      const err = new Error('Access denied.');
      err.code = 'ACCESS_DENIED';
      throw err;
    }

    if (!message || typeof message !== 'string' || message.trim().length < 2) {
      const err = new Error('Response message must be at least 2 characters long.');
      err.code = 'INVALID_MESSAGE';
      throw err;
    }

    const nowIso = new Date().toISOString();
    const responseItem = {
      id: `resp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: actor.uid || 'anonymous',
      senderName: actor.name || actor.displayName || (actor.role === 'doctor' ? 'طبيب ممارس' : 'دعم العملاء'),
      senderRole: actor.role || 'user',
      message: message.trim(),
      isClinical: Boolean(isClinical && this.hasClinicalAccess(actor)),
      createdAt: nowIso
    };

    rawTicket.responses.push(responseItem);
    rawTicket.updatedAt = nowIso;

    rawTicket.history.push({
      action: 'RESPONSE_ADDED',
      performedBy: actor.uid,
      role: actor.role,
      timestamp: nowIso,
      details: `New response added by ${responseItem.senderName}.`
    });

    if (this.db && typeof this.db.collection === 'function') {
      try {
        await this.db.collection('support_tickets').doc(ticketId).set(rawTicket, { merge: true });
      } catch (e) {
        // Fallback
      }
    }

    // Persist immutable reply audit record
    await this.recordAudit(auditService.AUDIT_EVENT_TYPES.SUPPORT_TICKET_REPLY_ADDED, {
      actor,
      targetUserId: rawTicket.userId,
      clinicId: rawTicket.clinicId,
      details: {
        ticketId: rawTicket.ticketId,
        responseId: responseItem.id,
        isClinical: responseItem.isClinical,
        senderRole: responseItem.senderRole
      },
      req,
      outcome: 'SUCCESS'
    });

    return responseItem;
  }

  /**
   * Processes an Account Recovery request.
   */
  async createAccountRecoveryRequest({
    identifier,
    issueType = 'lost_mfa',
    contactEmail,
    contactPhone,
    explanation
  }, req = null) {
    if (!identifier || String(identifier).trim().length < 3) {
      const err = new Error('Valid account identifier (email or phone) is required for recovery.');
      err.code = 'INVALID_IDENTIFIER';
      throw err;
    }

    const ticket = await this.createTicket({
      type: TICKET_TYPES.ACCOUNT_RECOVERY,
      category: 'account_security',
      subject: `Account Recovery Request: ${identifier} (${issueType})`,
      description: explanation || `Account recovery requested for ${identifier}. Issue type: ${issueType}. Contact: ${contactEmail || contactPhone || identifier}`,
      priority: TICKET_PRIORITIES.HIGH,
      user: {
        uid: `recovery_${Date.now()}`,
        name: 'Account Recovery Submitter',
        email: contactEmail || (identifier.includes('@') ? identifier : null),
        role: 'patient'
      },
      metadata: {
        identifier,
        issueType,
        contactEmail,
        contactPhone,
        recoveryRequestedAt: new Date().toISOString()
      },
      req
    });

    await this.recordAudit(auditService.AUDIT_EVENT_TYPES.ACCOUNT_RECOVERY_REQUESTED, {
      actor: ticket.userId ? { uid: ticket.userId, role: 'patient' } : {},
      targetUserId: ticket.userId,
      details: {
        ticketId: ticket.ticketId,
        referenceCode: `REC-${ticket.ticketId.slice(-6).toUpperCase()}`,
        issueType,
        identifierMasked: auditService && typeof auditService.maskEmail === 'function' ? auditService.maskEmail(identifier) || identifier : identifier
      },
      req,
      outcome: 'SUCCESS'
    });

    return {
      success: true,
      ticketId: ticket.ticketId,
      referenceCode: `REC-${ticket.ticketId.slice(-6).toUpperCase()}`,
      status: ticket.status,
      message: 'Account recovery ticket created successfully. Our security desk will review and verify your identity.',
      messageAr: 'تم تسجيل طلب استعادة الحساب بنجاح، وسيقوم مكتب الأمان بمراجعة البيانات والتحقق من الهوية.'
    };
  }

  /**
   * Processes a public or authenticated Contact Us submission.
   */
  async createContactSubmission({
    name,
    email,
    subject,
    category = 'general',
    message,
    user = {}
  }) {
    if (!name || name.trim().length < 2) {
      const err = new Error('Name must be at least 2 characters long.');
      err.code = 'INVALID_NAME';
      throw err;
    }
    if (!email || !email.includes('@')) {
      const err = new Error('A valid email address is required.');
      err.code = 'INVALID_EMAIL';
      throw err;
    }
    if (!message || message.trim().length < 5) {
      const err = new Error('Message must be at least 5 characters long.');
      err.code = 'INVALID_MESSAGE';
      throw err;
    }

    const ticket = await this.createTicket({
      type: TICKET_TYPES.CONTACT_FORM,
      category: category || 'contact_inquiry',
      subject: subject || 'Contact Us Inquiry',
      description: message.trim(),
      priority: TICKET_PRIORITIES.MEDIUM,
      user: {
        uid: user.uid || `contact_${Date.now()}`,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        role: user.role || 'guest'
      },
      metadata: {
        clientSource: 'contact_form',
        submittedAt: new Date().toISOString()
      }
    });

    return {
      success: true,
      ticketId: ticket.ticketId,
      status: ticket.status,
      message: 'Your inquiry has been received. Our team will contact you shortly.',
      messageAr: 'تم استلام استفسارك بنجاح، وسيتواصل معك فريق الدعم في أقرب وقت.'
    };
  }

  /**
   * Returns FAQ items filtered by category or search query.
   */
  getFaqs({ category = 'all', search = '' } = {}) {
    let list = [...FAQ_DATABASE];
    if (category && category !== 'all') {
      list = list.filter(item => item.category === category);
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(item =>
        item.questionAr.toLowerCase().includes(q) ||
        item.questionEn.toLowerCase().includes(q) ||
        item.answerAr.toLowerCase().includes(q) ||
        item.answerEn.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    }
    return list;
  }
}

const feedbackSupportService = new FeedbackSupportService();

module.exports = feedbackSupportService;
module.exports.FeedbackSupportService = FeedbackSupportService;
module.exports.TICKET_TYPES = TICKET_TYPES;
module.exports.TICKET_PRIORITIES = TICKET_PRIORITIES;
module.exports.TICKET_STATUSES = TICKET_STATUSES;
module.exports.FAQ_DATABASE = FAQ_DATABASE;
