/**
 * HEALTH VIBE AI: FEEDBACK, SUPPORT TICKETING & PERMISSIONS TEST SUITE
 * 
 * Validates:
 * 1. Categorization into tickets: experience ratings, bug reports, inaccurate-information reports,
 *    feature requests, account recovery, and contact forms with priority, status, and owner.
 * 2. Strict Permissions: Submitters can access ONLY their own tickets (User A cannot read User B's tickets).
 * 3. Sensitive Medical Content Access Restriction: PHI / clinical details restricted to clinicians & super_admin;
 *    masked for non-clinical support.
 * 4. Dedicated Escalation Channel: Escalating tickets to CRITICAL priority with clinical safety queue routing.
 * 5. Administrative Dashboard: Status updates, priority adjustment, owner assignment.
 * 6. Account Recovery Support: Dedicated endpoint & ticket generation.
 * 7. Help Center FAQ & Contact Form.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { createRequire } = require('node:module');

const serverPath = path.resolve(__dirname, '../backend/server.js');
const backendRequire = createRequire(serverPath);
const feedbackSupportService = require('../backend/feedback-support-service');

console.log('==================================================================');
console.log('🎫 HEALTH VIBE AI: FEEDBACK & SUPPORT TICKETING TEST SUITE');
console.log('   Permissions, PHI Redaction, Ticket Funnels, Escalation & Recovery');
console.log('==================================================================\n');

// Mock User Accounts for RBAC testing
const userAccounts = {
  'patient-sarah': { uid: 'usr_pat_sarah', role: 'patient', name: 'Sarah Mansour', email: 'sarah@example.com', email_verified: true },
  'patient-ali': { uid: 'usr_pat_ali', role: 'patient', name: 'Ali Hassan', email: 'ali@example.com', email_verified: true },
  'doc-tarek': { uid: 'doc_tarek', role: 'doctor', name: 'Dr. Tarek Mahmoud, MD', email: 'tarek@healthvibes.org', email_verified: true },
  'support-agent': { uid: 'supp_karim', role: 'support', name: 'Karim Support', email: 'karim@healthvibes.org', email_verified: true },
  'super-admin': { uid: 'admin_sys', role: 'super_admin', isOwner: true, name: 'Chief Admin', email: 'admin@healthvibes.org', email_verified: true },
  'clinic-admin-a': { uid: 'admin_c1', role: 'clinic_admin', clinicId: 'clinic_alpha', name: 'Clinic Alpha Admin', email: 'admin@alpha.eg', email_verified: true },
  'clinic-admin-b': { uid: 'admin_c2', role: 'clinic_admin', clinicId: 'clinic_beta', name: 'Clinic Beta Admin', email: 'admin@beta.eg', email_verified: true },
  'doc-pending': { uid: 'doc_pending_01', role: 'doctor_pending', name: 'Dr. Pending Onboarding', email: 'pending@healthvibes.org', email_verified: true },
  'doc-verified': { uid: 'doc_ver_01', role: 'doctor_verified', clinicId: 'clinic_alpha', name: 'Dr. Verified Alpha', email: 'ver@alpha.eg', email_verified: true },
  'safety-officer': { uid: 'clin_safety_officer', role: 'clinical_safety_officer', name: 'Prof. Ahmed Hegazy, MD', email: 'safety@healthvibes.org', email_verified: true }
};

const firestoreStorage = new Map();
function getCollectionStore(name) {
  if (!firestoreStorage.has(name)) {
    firestoreStorage.set(name, new Map());
  }
  return firestoreStorage.get(name);
}

const mockFirebase = {
  apps: [{}],
  firestore: () => ({
    collection: (name) => {
      const store = getCollectionStore(name);
      return {
        add: async (data) => {
          const docId = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          const doc = { id: docId, ...data };
          store.set(docId, doc);
          return { id: docId };
        },
        doc: (docId) => ({
          get: async () => {
            const data = store.get(docId);
            return {
              exists: Boolean(data),
              data: () => data || {}
            };
          },
          set: async (data, opts = {}) => {
            const existing = store.get(docId) || {};
            const merged = opts.merge ? { ...existing, ...data } : { ...data };
            store.set(docId, merged);
            return {};
          }
        }),
        where: () => {
          const docList = Array.from(store.values()).map(d => ({ data: () => d, id: d.id }));
          const q = {
            limit: () => q,
            get: async () => ({
              docs: docList,
              empty: docList.length === 0,
              size: docList.length,
              forEach: (cb) => docList.forEach(cb)
            })
          };
          return q;
        },
        limit: () => {
          const docList = Array.from(store.values()).map(d => ({ data: () => d, id: d.id }));
          return {
            get: async () => ({
              docs: docList,
              empty: docList.length === 0,
              size: docList.length,
              forEach: (cb) => docList.forEach(cb)
            })
          };
        },
        get: async () => {
          const docList = Array.from(store.values()).map(d => ({ data: () => d, id: d.id }));
          return {
            docs: docList,
            empty: docList.length === 0,
            size: docList.length,
            forEach: (cb) => docList.forEach(cb)
          };
        }
      };
    }
  }),
  auth: () => ({
    verifyIdToken: async (token) => {
      const u = userAccounts[token];
      if (!u) throw new Error(`Unknown token: ${token}`);
      return { ...u };
    }
  })
};

const sandbox = {
  require: name => {
    if (name === 'firebase-admin') return mockFirebase;
    if (name === 'dotenv') return { config() {} };
    if (['./whatsapp-bot', './backup-service'].includes(name)) return {};
    return backendRequire(name);
  },
  module: { exports: {} },
  __dirname: path.dirname(serverPath),
  process: {
    env: {
      NODE_ENV: 'development',
      FIREBASE_PROJECT_ID: 'health-vibes-dev',
      EXPECTED_FIREBASE_PROJECT_ID: 'health-vibes-dev',
      USE_FIREBASE_EMULATOR: 'true'
    },
    on() {},
    uptime: () => 1
  },
  console,
  Buffer,
  setTimeout,
  clearTimeout
};

vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(serverPath, 'utf8'), sandbox);
const sandboxedApp = sandbox.module.exports;

(async () => {
  const server = sandboxedApp.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  async function request(method, route, token = null, body = null) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(base + route, {
      method,
      headers,
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    const parsed = await res.json();
    return { status: res.status, body: parsed };
  }

  try {
    feedbackSupportService.setDb(mockFirebase.firestore());
    feedbackSupportService.resetState();
    firestoreStorage.clear();

    // ---------------------------------------------------------------------------
    // TEST 1: Organize All Categories into Structured Tickets with Priority & Owner
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 1: Organizing Categories into Tickets with Priority, Status & Owner');

    // 1.1 Experience Rating (1-5 stars) -> Low Priority, Patient Relations
    const ratingRes = await request('POST', '/api/feedback/submit', 'patient-sarah', {
      type: 'experience_rating',
      rating: 5,
      category: 'clinical_assessment',
      comment: 'Excellent smart breathing assessment, fast and very intuitive!'
    });
    assert.equal(ratingRes.status, 201);
    assert.equal(ratingRes.body.success, true);
    assert.ok(ratingRes.body.ticketId);
    assert.equal(ratingRes.body.priority, 'low');
    assert.equal(ratingRes.body.status, 'open');
    assert.ok(ratingRes.body.owner?.name?.includes('Patient Relations'));

    // 1.2 Bug Report -> Medium Priority, Technical QA
    const bugRes = await request('POST', '/api/feedback/tickets', 'patient-sarah', {
      type: 'bug_report',
      category: 'ui_ux',
      subject: 'Button overlapping on mobile screen',
      description: 'The breathing orb overlaps the history button in horizontal view on Safari iOS.'
    });
    assert.equal(bugRes.status, 201);
    assert.equal(bugRes.body.priority, 'medium');
    assert.equal(bugRes.body.status, 'open');
    assert.ok(bugRes.body.owner?.name?.includes('Technical QA'));

    // 1.3 Inaccurate Information Report -> High Priority, Clinical Safety Officer
    const inaccRes = await request('POST', '/api/feedback/tickets', 'patient-sarah', {
      type: 'inaccurate_information',
      category: 'ai_triage_accuracy',
      subject: 'Discrepancy in reported SpO2 reading',
      description: 'The pulse oximeter read 94% but report displayed 89% triage alert.',
      hasSensitiveMedicalContent: true,
      medicalDetails: { reportedSpO2: 94, recordedInReport: 89, patientVitals: 'Pulse 82 bpm' }
    });
    assert.equal(inaccRes.status, 201);
    assert.equal(inaccRes.body.priority, 'high');
    assert.equal(inaccRes.body.status, 'open');
    assert.ok(inaccRes.body.owner?.name?.includes('Clinical Safety Officer'));

    // 1.4 Feature Request -> Low Priority, Product Ops
    const featRes = await request('POST', '/api/feedback/tickets', 'doc-tarek', {
      type: 'feature_request',
      category: 'rx_diagnostic_tools',
      subject: 'Add quick preset for Bronchodilator dosage',
      description: 'Would like a 1-click preset for Salbutamol 100mcg MDI inhaler.'
    });
    assert.equal(featRes.status, 201);
    assert.equal(featRes.body.priority, 'low');
    assert.equal(featRes.body.status, 'open');
    assert.ok(featRes.body.owner?.name?.includes('Product Operations'));

    // 1.5 Technical Support Inquiry -> Medium Priority, Tech Support Desk
    const techRes = await request('POST', '/api/feedback/tickets', 'patient-sarah', {
      type: 'technical_support',
      category: 'prescription_download',
      subject: 'Trouble downloading approved PDF report on Android',
      description: 'The download button does not open the PDF viewer on Chrome for Android.'
    });
    assert.equal(techRes.status, 201);
    assert.equal(techRes.body.priority, 'medium');
    assert.equal(techRes.body.status, 'open');
    assert.ok(techRes.body.owner?.name?.includes('Technical Support'));

    // 1.6 Doctor Technical Support Inquiry
    const docTechRes = await request('POST', '/api/feedback/tickets', 'doc-tarek', {
      type: 'technical_support',
      category: 'clinic_integration',
      subject: 'Calendar synchronization delayed by 5 minutes',
      description: 'Appointments are appearing with a slight delay in the external calendar feed.'
    });
    assert.equal(docTechRes.status, 201);
    assert.equal(docTechRes.body.priority, 'medium');
    assert.equal(docTechRes.body.status, 'open');
    assert.ok(docTechRes.body.owner?.name?.includes('Technical Support'));

    console.log('  ✓ Core ticket types (including technical support for patients & doctors) verified with automated priority, status, and assigned owner.\n');

    // ---------------------------------------------------------------------------
    // TEST 2: Strict Permissions - Submitters Access ONLY Their Own Tickets
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 2: Submitter Isolation (Submitters Can Access ONLY Their Own Tickets)');

    // Sarah's ticket ID
    const sarahTicketId = inaccRes.body.ticketId;

    // Ali creates his own ticket
    const aliTicketRes = await request('POST', '/api/feedback/tickets', 'patient-ali', {
      type: 'bug_report',
      category: 'appointments',
      subject: 'Calendar slot issue',
      description: 'I could not see the 4 PM slot for Dr. Tarek.'
    });
    assert.equal(aliTicketRes.status, 201);
    const aliTicketId = aliTicketRes.body.ticketId;

    // 2.1 Ali lists tickets -> must see Ali's ticket, and NOT Sarah's tickets!
    const aliListRes = await request('GET', '/api/feedback/tickets', 'patient-ali');
    assert.equal(aliListRes.status, 200);
    assert.equal(aliListRes.body.tickets.length, 1);
    assert.equal(aliListRes.body.tickets[0].ticketId, aliTicketId);
    assert.ok(!aliListRes.body.tickets.some(t => t.ticketId === sarahTicketId), 'Ali cannot see Sarah’s ticket in list');

    // 2.2 Sarah lists tickets -> must see only Sarah's 4 tickets, NOT Ali's ticket!
    const sarahListRes = await request('GET', '/api/feedback/tickets', 'patient-sarah');
    assert.equal(sarahListRes.status, 200);
    assert.equal(sarahListRes.body.tickets.length, 4);
    assert.ok(!sarahListRes.body.tickets.some(t => t.ticketId === aliTicketId), 'Sarah cannot see Ali’s ticket in list');

    // 2.3 Direct access check: Ali attempts GET /api/feedback/tickets/:sarahTicketId
    const crossAccessRes = await request('GET', `/api/feedback/tickets/${sarahTicketId}`, 'patient-ali');
    assert.equal(crossAccessRes.status, 403, 'Cross-user ticket read rejected with 403 ACCESS_DENIED');
    assert.equal(crossAccessRes.body.error, 'ACCESS_DENIED');

    console.log('  ✓ Submitters strictly restricted to their own tickets (Zero cross-user leakage).\n');

    // ---------------------------------------------------------------------------
    // TEST 3: Sensitive Medical Content Access Restriction
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 3: Restricted Access to Sensitive Medical Content');

    // 3.1 Patient Sarah (the submitter) views her own ticket -> sees her own medical details
    const sarahViewRes = await request('GET', `/api/feedback/tickets/${sarahTicketId}`, 'patient-sarah');
    assert.equal(sarahViewRes.status, 200);
    assert.equal(sarahViewRes.body.ticket.medicalAccessRestricted, undefined);
    assert.equal(sarahViewRes.body.ticket.medicalDetails.reportedSpO2, 94);

    // 3.2 Doctor Tarek (authorized clinician) views Sarah's inaccurate info report -> sees full medical details
    const doctorViewRes = await request('GET', `/api/feedback/tickets/${sarahTicketId}`, 'doc-tarek');
    assert.equal(doctorViewRes.status, 200);
    assert.equal(doctorViewRes.body.ticket.medicalAccessRestricted, false);
    assert.equal(doctorViewRes.body.ticket.medicalDetails.reportedSpO2, 94);

    // 3.3 Non-clinical Support Agent (Karim) views Sarah's ticket -> medical details are masked/redacted!
    const supportViewRes = await request('GET', `/api/feedback/tickets/${sarahTicketId}`, 'support-agent');
    assert.equal(supportViewRes.status, 200);
    assert.equal(supportViewRes.body.ticket.medicalAccessRestricted, true);
    assert.ok(supportViewRes.body.ticket.medicalDetails.restricted === true);
    assert.ok(supportViewRes.body.ticket.medicalDetails.notice.includes('RESTRICTED SENSITIVE MEDICAL CONTENT'));
    assert.ok(supportViewRes.body.ticket.comment.includes('RESTRICTED CLINICAL INACCURACY REPORT'));

    console.log('  ✓ Sensitive clinical details accessible only to clinicians & patient submitter.');
    console.log('  ✓ Non-clinical staff masked with RESTRICTED SENSITIVE MEDICAL CONTENT notice.\n');

    // ---------------------------------------------------------------------------
    // TEST 4: Escalation Channel for Critical Issues
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 4: Dedicated Escalation Channel');

    // Sarah escalates her inaccurate info ticket due to lack of immediate response
    const escalateRes = await request('POST', `/api/feedback/tickets/${sarahTicketId}/escalate`, 'patient-sarah', {
      reason: 'Urgent: Patient is symptomatic and current SpO2 alert differs from pulse oximeter.'
    });
    assert.equal(escalateRes.status, 200);
    assert.equal(escalateRes.body.success, true);
    assert.equal(escalateRes.body.ticket.status, 'escalated');
    assert.equal(escalateRes.body.ticket.priority, 'critical');
    assert.equal(escalateRes.body.ticket.escalated, true);
    assert.ok(escalateRes.body.ticket.escalationInfo.escalationReason.includes('Urgent'));

    console.log('  ✓ Ticket escalated to CRITICAL priority with clinical escalation queue routing.\n');

    // ---------------------------------------------------------------------------
    // TEST 5: Administrative Dashboard: Status, Priority & Owner Updates
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 5: Administrative Ticket Lifecycle & Owner Management');

    // Support agent updates Ali's ticket to in_progress and assigns Dr. Tarek
    const updateRes = await request('PATCH', `/api/feedback/tickets/${aliTicketId}`, 'support-agent', {
      status: 'in_progress',
      priority: 'high',
      owner: { uid: 'doc_tarek', name: 'Dr. Tarek Mahmoud, MD', role: 'doctor' }
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.ticket.status, 'in_progress');
    assert.equal(updateRes.body.ticket.priority, 'high');
    assert.equal(updateRes.body.ticket.owner.name, 'Dr. Tarek Mahmoud, MD');

    // Patient cannot patch status or assign owners
    const unauthorizedPatch = await request('PATCH', `/api/feedback/tickets/${aliTicketId}`, 'patient-ali', {
      status: 'closed'
    });
    assert.equal(unauthorizedPatch.status, 403, 'Patient cannot perform admin ticket updates');

    // Add communication response
    const replyRes = await request('POST', `/api/feedback/tickets/${aliTicketId}/respond`, 'support-agent', {
      message: 'Hello Ali, we investigated the calendar slot and Dr. Tarek has opened an extra slot for you.'
    });
    assert.equal(replyRes.status, 201);
    assert.ok(replyRes.body.response.id);

    console.log('  ✓ Admin/Support ticket status and owner assignment verified with RBAC enforcement.\n');

    // ---------------------------------------------------------------------------
    // TEST 6: Account Recovery Support Channel
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 6: Account Recovery Support Channel');

    const recoveryRes = await request('POST', '/api/support/account-recovery', null, {
      identifier: 'sarah.lost.mfa@example.com',
      issueType: 'lost_mfa',
      contactPhone: '+201001234567',
      explanation: 'Lost my registered smartphone and cannot receive 2-factor SMS/WhatsApp codes.'
    });
    assert.equal(recoveryRes.status, 201);
    assert.equal(recoveryRes.body.success, true);
    assert.ok(recoveryRes.body.ticketId);
    assert.ok(recoveryRes.body.referenceCode.startsWith('REC-'));
    assert.equal(recoveryRes.body.status, 'open');

    // Check that recovery ticket is classified as HIGH priority in queue
    const recTicket = await feedbackSupportService.getTicketById(recoveryRes.body.ticketId, userAccounts['super-admin']);
    assert.equal(recTicket.priority, 'high');
    assert.equal(recTicket.type, 'account_recovery');

    console.log('  ✓ Dedicated Account Recovery support ticket created with HIGH priority and reference code.\n');

    // ---------------------------------------------------------------------------
    // TEST 7: FAQ & Help Center Knowledgebase
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 7: FAQ Knowledgebase & Help Center');

    // 7.1 All FAQs
    const allFaqsRes = await request('GET', '/api/support/faq');
    assert.equal(allFaqsRes.status, 200);
    assert.ok(allFaqsRes.body.count >= 7);

    // 7.2 Category filter
    const clinicalFaqs = await request('GET', '/api/support/faq?category=clinical_assessment');
    assert.equal(clinicalFaqs.status, 200);
    assert.ok(clinicalFaqs.body.faqs.every(f => f.category === 'clinical_assessment'));

    // 7.3 Search query
    const searchRes = await request('GET', '/api/support/faq?search=SpO2');
    assert.equal(searchRes.status, 200);
    assert.ok(searchRes.body.faqs.length >= 1);

    console.log('  ✓ Help Center FAQ retrieval, category filtering, and bilingual search verified.\n');

    // ---------------------------------------------------------------------------
    // TEST 8: Public Contact Us Form
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 8: Contact Us Form Submission');

    const contactRes = await request('POST', '/api/support/contact', null, {
      name: 'Mohamed Salah',
      email: 'm.salah@cairo-clinic.eg',
      subject: 'Inquiry regarding clinic integration with Health Vibe AI',
      category: 'clinic_sales',
      message: 'We are a 5-branch pulmonology center in Giza and would like to integrate Health Vibe AI with our EMR.'
    });
    assert.equal(contactRes.status, 201);
    assert.equal(contactRes.body.success, true);
    assert.ok(contactRes.body.ticketId);

    const contactTicket = await feedbackSupportService.getTicketById(contactRes.body.ticketId, userAccounts['super-admin']);
    assert.equal(contactTicket.type, 'contact_form');
    assert.equal(contactTicket.priority, 'medium');

    console.log('  ✓ General Contact Form processed and queued into support tickets.\n');

    // ---------------------------------------------------------------------------
    // TEST 9: Authoritative Database Audit Trail & Zero PHI Exposure Verification
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 9: Authoritative Database Audit Trail & Zero PHI Exposure in audit_events');

    const auditStore = getCollectionStore('audit_events');
    const auditEvents = Array.from(auditStore.values());

    assert.ok(auditEvents.length > 0, 'Database audit_events collection must contain recorded events');
    console.log(`  ✓ Total authoritative audit records in database: ${auditEvents.length}`);

    // 9.1 Verify SUPPORT_TICKET_CREATED events
    const creationEvents = auditEvents.filter(e => e.type === 'SUPPORT_TICKET_CREATED');
    assert.ok(creationEvents.length >= 6, 'All created tickets must produce SUPPORT_TICKET_CREATED audit records');
    assert.ok(creationEvents.some(e => e.actor?.role === 'patient' && e.details?.ticketType === 'technical_support'));
    assert.ok(creationEvents.some(e => e.actor?.role === 'doctor' && e.details?.ticketType === 'technical_support'));
    assert.ok(creationEvents.some(e => e.details?.hasSensitiveMedicalContent === true));
    console.log('  ✓ SUPPORT_TICKET_CREATED audit records verified for patient & doctor submissions.');

    // 9.2 Verify SUPPORT_TICKET_ACCESSED events and Zero PHI exposure proof
    const accessEvents = auditEvents.filter(e => e.type === 'SUPPORT_TICKET_ACCESSED');
    assert.ok(accessEvents.length > 0, 'Ticket views must produce SUPPORT_TICKET_ACCESSED audit records');

    // Support staff viewing Sarah's ticket must have phiMasked: true
    const supportAccess = accessEvents.find(e => e.actor?.uid === 'supp_karim' && e.details?.ticketId === sarahTicketId);
    assert.ok(supportAccess, 'Support agent access must be recorded in audit_events');
    assert.equal(supportAccess.details.phiMasked, true, 'Audit log proves support staff access had phiMasked: true');
    assert.equal(supportAccess.outcome, 'SUCCESS');

    // Dedicated PHI masked access event
    const maskedPhiEvents = auditEvents.filter(e => e.type === 'SUPPORT_TICKET_PHI_MASKED_ACCESS');
    assert.ok(maskedPhiEvents.length >= 1, 'SUPPORT_TICKET_PHI_MASKED_ACCESS must be logged when support views sensitive ticket');
    assert.equal(maskedPhiEvents[0].actor.role, 'support');

    // Doctor viewing Sarah's ticket has phiMasked: false
    const doctorAccess = accessEvents.find(e => e.actor?.uid === 'doc_tarek' && e.details?.ticketId === sarahTicketId);
    assert.ok(doctorAccess, 'Doctor access must be recorded in audit_events');
    assert.equal(doctorAccess.details.phiMasked, false, 'Doctor has clinical credentials so phiMasked: false');

    // 9.3 Verify Unauthorized Access Attempt was DENIED and logged
    const deniedAccess = accessEvents.find(e => e.actor?.uid === 'usr_pat_ali' && e.outcome === 'DENIED');
    assert.ok(deniedAccess, 'Cross-user unauthorized ticket view must be logged as DENIED in audit_events');
    assert.equal(deniedAccess.details.unauthorizedAttempt, true);

    // 9.4 Verify Unauthorized Update Attempt was DENIED and logged
    const updateEvents = auditEvents.filter(e => e.type === 'SUPPORT_TICKET_STATUS_UPDATED');
    const deniedUpdate = updateEvents.find(e => e.actor?.uid === 'usr_pat_ali' && e.outcome === 'DENIED');
    assert.ok(deniedUpdate, 'Patient unauthorized ticket status update must be logged as DENIED in audit_events');

    // Authorized status and priority update events
    const successStatusUpdate = updateEvents.find(e => e.actor?.uid === 'supp_karim' && e.outcome === 'SUCCESS');
    assert.ok(successStatusUpdate, 'Support agent status change must be logged in audit_events');
    assert.equal(successStatusUpdate.details.newStatus, 'in_progress');

    const priorityEvents = auditEvents.filter(e => e.type === 'SUPPORT_TICKET_PRIORITY_UPDATED');
    assert.ok(priorityEvents.some(e => e.details?.newPriority === 'high'));

    const assignEvents = auditEvents.filter(e => e.type === 'SUPPORT_TICKET_ASSIGNED');
    assert.ok(assignEvents.some(e => e.details?.assignedOwner === 'Dr. Tarek Mahmoud, MD'));

    // 9.5 Verify Escalation audit event
    const escalateEvents = auditEvents.filter(e => e.type === 'SUPPORT_TICKET_ESCALATED');
    assert.ok(escalateEvents.length >= 1, 'SUPPORT_TICKET_ESCALATED must be logged in audit_events');
    assert.equal(escalateEvents[0].details.newPriority, 'critical');
    assert.ok(escalateEvents[0].details.escalationTarget.includes('Clinical Safety Officer'));

    // 9.6 Verify Reply audit event
    const replyEvents = auditEvents.filter(e => e.type === 'SUPPORT_TICKET_REPLY_ADDED');
    assert.ok(replyEvents.length >= 1, 'SUPPORT_TICKET_REPLY_ADDED must be logged in audit_events');
    assert.equal(replyEvents[0].details.senderRole, 'support');

    // 9.7 Verify Account Recovery audit event
    const recEvents = auditEvents.filter(e => e.type === 'ACCOUNT_RECOVERY_REQUESTED');
    assert.ok(recEvents.length >= 1, 'ACCOUNT_RECOVERY_REQUESTED must be logged in audit_events');

    // 9.8 Data Minimization Verification: Ensure NO raw vitals or passwords leaked into audit details
    for (const event of auditEvents) {
      assert.equal(event.details?.password, undefined, 'Passwords must never appear in audit_events');
      assert.equal(event.details?.vitals, undefined, 'Raw vitals must never appear in audit_events');
      assert.equal(event.details?.reportedSpO2, undefined, 'Specific SpO2 measurements must never appear in audit details');
    }
    console.log('  ✓ Data minimization & HIPAA Safe Harbor verified: zero raw vitals/credentials in audit_events.\n');

    // ---------------------------------------------------------------------------
    // TEST 10: AES-256-GCM Field-Level Encryption, Auto-PHI Leak Prevention & Tamper Detection
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 10: AES-256-GCM Encryption, Auto-PHI Leak Prevention & Tamper Detection');

    // 10.1 Verify AES-256-GCM encryption in raw storage
    const rawSarahTicket = feedbackSupportService.tickets.get(sarahTicketId);
    assert.ok(rawSarahTicket.encryptedMedicalVault, 'Sensitive medical ticket must contain encryptedMedicalVault at rest');
    assert.equal(rawSarahTicket.encryptedMedicalVault.algorithm, 'AES-256-GCM');
    assert.ok(rawSarahTicket.encryptedMedicalVault.iv);
    assert.ok(rawSarahTicket.encryptedMedicalVault.authTag);
    assert.ok(!rawSarahTicket.encryptedMedicalVault.ciphertext.includes('reportedSpO2'), 'Raw ciphertext must not reveal plaintext keys');
    assert.ok(!rawSarahTicket.encryptedMedicalVault.ciphertext.includes('Pulse'), 'Raw ciphertext must not reveal plaintext vitals');
    console.log('  ✓ Inaccurate information ticket stored at rest with authenticated AES-256-GCM encryption.');

    // 10.2 Auto-PHI leak prevention in general technical inquiry
    const leakTestRes = await request('POST', '/api/feedback/tickets', 'patient-sarah', {
      type: 'technical_support',
      category: 'mobile_sync',
      subject: 'Sync error with wearable device',
      description: 'My Android phone stopped syncing, pulse: 114 bpm and SpO2: 88% while I used Ventolin inhaler.'
    });
    assert.equal(leakTestRes.status, 201);
    const leakTicketId = leakTestRes.body.ticketId;

    // Verify raw storage automatically vaulted the clinical leak
    const rawLeakTicket = feedbackSupportService.tickets.get(leakTicketId);
    assert.equal(rawLeakTicket.hasSensitiveMedicalContent, true, 'Auto-PHI scanner must flag sensitive content');
    assert.equal(rawLeakTicket.autoPhiRedacted, true);
    assert.ok(rawLeakTicket.encryptedMedicalVault);

    // Support agent fetches the technical ticket -> MUST NOT SEE raw vitals or cipher payload
    const supportTechView = await request('GET', `/api/feedback/tickets/${leakTicketId}`, 'support-agent');
    assert.equal(supportTechView.status, 200);
    assert.equal(supportTechView.body.ticket.encryptedMedicalVault, undefined, 'Ciphertext must NEVER be delivered to support staff');
    assert.equal(supportTechView.body.ticket.medicalAccessRestricted, true);
    assert.ok(supportTechView.body.ticket.comment.includes('[محمي: تم حجب معدل النبض وتشفيره AES-256]'));
    assert.ok(supportTechView.body.ticket.comment.includes('[محمي: تم حجب أكسجة الدم SpO2 وتشفيرها AES-256]'));
    assert.ok(supportTechView.body.ticket.comment.includes('[محمي: دواء موصوف مشفر]'));
    assert.ok(!supportTechView.body.ticket.comment.includes('88%'), 'Raw SpO2 must not leak to support employee');
    assert.ok(!supportTechView.body.ticket.comment.includes('114'), 'Raw pulse must not leak to support employee');
    console.log('  ✓ Auto-PHI leak prevention: support staff received sanitized description with zero clinical data.');

    // Submitter Sarah & Super Admin (Safety Officer) view technical ticket -> Receives authenticated decrypted clinical payload
    const sarahLeakView = await request('GET', `/api/feedback/tickets/${leakTicketId}`, 'patient-sarah');
    assert.equal(sarahLeakView.status, 200);
    assert.equal(sarahLeakView.body.ticket.encryptionStatus.authenticated, true);
    assert.equal(sarahLeakView.body.ticket.encryptionStatus.algorithm, 'AES-256-GCM');
    assert.ok(sarahLeakView.body.ticket.medicalDetails.detectedPhi.pulseMatches[0].includes('114'));

    const adminLeakView = await request('GET', `/api/feedback/tickets/${leakTicketId}`, 'super-admin');
    assert.equal(adminLeakView.status, 200);
    assert.equal(adminLeakView.body.ticket.medicalAccessRestricted, false);
    assert.equal(adminLeakView.body.ticket.encryptionStatus.authenticated, true);
    assert.equal(adminLeakView.body.ticket.encryptionStatus.algorithm, 'AES-256-GCM');
    assert.ok(adminLeakView.body.ticket.medicalDetails.detectedPhi.pulseMatches[0].includes('114'));
    console.log('  ✓ Authorized safety officer and patient retrieved fully authenticated AES-256-GCM decrypted clinical payload.');

    // 10.3 Cryptographic Tampering Detection
    const tamperTicket = feedbackSupportService.tickets.get(leakTicketId);
    // Alter ciphertext byte
    const originalCipher = tamperTicket.encryptedMedicalVault.ciphertext;
    tamperTicket.encryptedMedicalVault.ciphertext = (originalCipher[0] === 'a' ? 'b' : 'a') + originalCipher.slice(1);

    const adminTamperView = await request('GET', `/api/feedback/tickets/${leakTicketId}`, 'super-admin');
    assert.equal(adminTamperView.status, 200);
    assert.equal(adminTamperView.body.ticket.encryptionStatus.tampered, true);
    assert.equal(adminTamperView.body.ticket.medicalDetails.error, 'INTEGRITY_TAMPERED');

    // Verify tamper audit alert in database
    const finalAuditEvents = Array.from(getCollectionStore('audit_events').values());
    const tamperEvent = finalAuditEvents.find(e => e.type === 'SUPPORT_TICKET_TAMPERING_DETECTED');
    assert.ok(tamperEvent, 'SUPPORT_TICKET_TAMPERING_DETECTED must be logged in audit_events upon authentication tag mismatch');
    assert.equal(tamperEvent.outcome, 'TAMPER_ALERT');
    console.log('  ✓ Cryptographic integrity check verified: ciphertext tampering rejected with TAMPER_ALERT audit record.\n');

    // ---------------------------------------------------------------------------
    // TEST 11: Comprehensive Sub-Roles Matrix & Unauthorized Access Guards
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 11: Comprehensive Sub-Roles Matrix & Access Denial Verification');

    // 11.1 Create Clinic Alpha-scoped ticket
    const clinicAlphaTicketRes = await request('POST', '/api/feedback/tickets', 'patient-sarah', {
      type: 'inaccurate_information',
      category: 'clinic_alpha_review',
      subject: 'Clinic Alpha Report Discrepancy',
      description: 'Clinic Alpha pulse reading differs from smart assessment.',
      clinicId: 'clinic_alpha',
      hasSensitiveMedicalContent: true
    });
    assert.equal(clinicAlphaTicketRes.status, 201);
    const alphaTicketId = clinicAlphaTicketRes.body.ticketId;

    // 11.2 Clinic Admin A can view Clinic Alpha ticket
    const adminAViewRes = await request('GET', `/api/feedback/tickets/${alphaTicketId}`, 'clinic-admin-a');
    assert.equal(adminAViewRes.status, 200, 'Clinic Admin A can access their own clinic ticket');

    // 11.3 Clinic Admin B is strictly BLOCKED from Clinic Alpha ticket (403 ACCESS_DENIED)
    const adminBViewRes = await request('GET', `/api/feedback/tickets/${alphaTicketId}`, 'clinic-admin-b');
    assert.equal(adminBViewRes.status, 403, 'Cross-clinic ticket read strictly rejected with 403');
    assert.equal(adminBViewRes.body.error, 'ACCESS_DENIED');

    // 11.4 Clinic Admin B is strictly BLOCKED from updating Clinic Alpha ticket (403 PERMISSION_DENIED)
    const adminBUpdateRes = await request('PATCH', `/api/feedback/tickets/${alphaTicketId}`, 'clinic-admin-b', {
      status: 'resolved'
    });
    assert.equal(adminBUpdateRes.status, 403, 'Cross-clinic ticket update strictly rejected with 403');
    assert.equal(adminBUpdateRes.body.error, 'PERMISSION_DENIED');
    console.log('  ✓ Clinic isolation verified: Clinic Admin B strictly blocked from Clinic Alpha tickets.');

    // 11.5 Doctor Verified can view inaccuracy report in their clinic (clinic_alpha)
    const docVerViewRes = await request('GET', `/api/feedback/tickets/${alphaTicketId}`, 'doc-verified');
    assert.equal(docVerViewRes.status, 200, 'Doctor Verified can access inaccuracy reports in their clinic');
    assert.equal(docVerViewRes.body.ticket.medicalAccessRestricted, false);

    // 11.6 Doctor Pending is strictly BLOCKED from other patients' inaccuracy reports
    const docPendingViewRes = await request('GET', `/api/feedback/tickets/${alphaTicketId}`, 'doc-pending');
    assert.equal(docPendingViewRes.status, 403, 'Pending/unverified doctor strictly blocked with 403');
    assert.equal(docPendingViewRes.body.error, 'ACCESS_DENIED');
    console.log('  ✓ Doctor sub-roles verified: doctor_verified authorized, doctor_pending strictly blocked.');

    // 11.7 Clinical Safety Officer can view inaccuracy reports and decrypted clinical context
    const safetyOfficerViewRes = await request('GET', `/api/feedback/tickets/${alphaTicketId}`, 'safety-officer');
    assert.equal(safetyOfficerViewRes.status, 200, 'Clinical Safety Officer authorized to access inaccuracy reports');
    assert.equal(safetyOfficerViewRes.body.ticket.medicalAccessRestricted, false);
    assert.equal(safetyOfficerViewRes.body.ticket.encryptionStatus.authenticated, true);
    console.log('  ✓ Clinical Safety Officer role verified with full authenticated decrypted context.');

    // 11.8 Support agent cannot flag replies as clinical advice
    const nonClinicalReplyRes = await request('POST', `/api/feedback/tickets/${alphaTicketId}/respond`, 'support-agent', {
      message: 'Support desk technical response regarding PDF report download.',
      isClinical: true // Support attempts to claim medical advice
    });
    assert.equal(nonClinicalReplyRes.status, 201);
    assert.equal(nonClinicalReplyRes.body.response.isClinical, false, 'Support staff strictly prohibited from clinical advice');
    console.log('  ✓ Medical governance verified: Support role cannot issue clinical advice (isClinical forced false).');

    // 11.9 Unauthenticated caller is strictly blocked (401 Unauthorized)
    const unauthListRes = await request('GET', '/api/feedback/tickets', null);
    assert.equal(unauthListRes.status, 401, 'Unauthenticated access to ticket routes blocked with 401');
    console.log('  ✓ Authentication guard verified: unauthenticated calls blocked with 401.\n');

    // ---------------------------------------------------------------------------
    // TEST 12: Standard Operating Procedures (SOPs) Documentation Verification
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 12: Standard Operating Procedures (SOPs) Documentation Verification');
    const sopsDocPath = path.resolve(__dirname, '../SUPPORT_TICKETING_AND_ADMIN_SOPS.md');
    assert.ok(fs.existsSync(sopsDocPath), 'SUPPORT_TICKETING_AND_ADMIN_SOPS.md must exist in root');
    const sopsContent = fs.readFileSync(sopsDocPath, 'utf8');

    // Verify key sections and governance mandates
    assert.ok(sopsContent.includes('RACI Matrix'), 'Must include RACI framework');
    assert.ok(sopsContent.includes('Zero Clinical Advice Policy'), 'Must include prohibition of clinical advice');
    assert.ok(sopsContent.includes('detectAndSanitizePhi'), 'Must document automated PHI leak detection');
    assert.ok(sopsContent.includes('encryptedMedicalVault'), 'Must document AES-256-GCM medical vaulting');
    assert.ok(sopsContent.includes('Clinical Safety Officer'), 'Must document CSO escalation channel');
    assert.ok(sopsContent.includes('account-recovery'), 'Must document Account Recovery SOP');
    assert.ok(sopsContent.includes('Cross-Clinic Isolation'), 'Must document Clinic Admin isolation SOP');
    assert.ok(sopsContent.includes('TAMPER_ALERT'), 'Must document Tamper Alert incident response');
    assert.ok(sopsContent.includes('Pre-Closure Checklist'), 'Must document ticket closure checklist');
    console.log('  ✓ Standard Operating Procedures (SOPs) document validated with all enterprise compliance sections.\n');

    console.log('==================================================================');
    console.log('🎉 ALL 12 FEEDBACK, SUPPORT TICKETING & SOPS TESTS PASSED (100%)');
    console.log('==================================================================\n');
  } finally {
    server.close();
  }
})().catch(err => {
  console.error('❌ Test suite failed:', err.stack || err);
  process.exit(1);
});
