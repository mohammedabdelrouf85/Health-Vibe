/**
 * Health Vibe AI - Guard for preview clinical APIs
 *
 * These route groups still run on in-memory or sample data (no durable storage,
 * no real malware scan, sample clinics and models). In production they answer
 * 404 until ENABLE_PREVIEW_CLINICAL_FEATURES=true is set on purpose.
 *
 * When they are on, a request that names a patient is only allowed for that
 * patient, a platform owner, a doctor with a case or appointment for the
 * patient, or an admin of the patient's clinic. Anything unclear is refused.
 */

'use strict';

const PREVIEW_ROUTE_PREFIXES = [
  '/api/lab-upload',
  '/api/radiology',
  '/api/storage',
  '/api/analytics/secure-storage',
  '/api/medication-capture',
  '/api/admin/medication-photos',
  '/api/medication-reminders',
  '/api/analytics/medication-reminders',
  '/api/reassessment',
  '/api/analytics/reassessment',
  '/api/medical-viewer',
  '/api/admin/medical-viewer',
  '/api/doctor-schedules',
  '/api/admin/ai',
  '/api/admin/clinical-cms',
  '/api/admin/clinic-director',
  '/api/admin/co-branding',
  '/api/admin/roi-calculator',
  '/api/admin/subscriptions'
];

const PATIENT_PATH = /\/(?:patient|patient-files|adherence|dossier|chatbot-context|chatbot\/context|privacy\/export|privacy\/purge)\/([^/]+)/;
const PATIENT_STUDIES_PATH = /^\/api\/radiology\/studies\/([^/]+)\/?$/;
const CASE_PATH = /^\/api\/medical-viewer\/cases\/([^/]+)/;

const DOCTOR_FIELDS = ['assignedDoctorId', 'doctorId', 'doctorUid', 'approvingDoctorId'];

function isPreviewEnabled({ isProduction, env = process.env }) {
  return !isProduction || env.ENABLE_PREVIEW_CLINICAL_FEATURES === 'true';
}

/** Patient ids named anywhere in the request (path, query, body). */
function namedPatients(req) {
  const path = String(req.originalUrl || req.url || '').split('?')[0];
  const match = PATIENT_PATH.exec(path) || PATIENT_STUDIES_PATH.exec(path);
  const ids = [
    match && decodeURIComponent(match[1]),
    req.query && req.query.patientId,
    req.body && req.body.patientId
  ].filter(id => id !== undefined && id !== null && id !== '');
  return [...new Set(ids.map(String))];
}

async function doctorTreatsPatient(db, doctorId, patientId) {
  const related = async (collection) => {
    const snap = await db.collection(collection).where('patientId', '==', patientId).get();
    return (snap.docs || []).some(doc => {
      const data = doc.data() || {};
      return DOCTOR_FIELDS.some(field => data[field] === doctorId);
    });
  };
  return (await related('cases')) || (await related('appointments'));
}

function createPreviewClinicalGuard({ getDb, isProduction, isOwner, getRole, resolveClinic }) {
  async function mayAccessPatient(req, patientId) {
    if (patientId === req.user.uid || isOwner(req.user)) return true;
    const db = getDb();
    if (!db || typeof db.collection !== 'function') return false;
    const role = getRole(req.user);
    if (role === 'doctor') return doctorTreatsPatient(db, req.user.uid, patientId);
    if (role === 'clinic_admin') {
      const { clinicId } = await resolveClinic(req);
      if (!clinicId) return false;
      const doc = await db.collection('users').doc(patientId).get();
      const data = doc.exists ? doc.data() || {} : {};
      return (data.clinicId || data.clinic || data.branchId || null) === clinicId;
    }
    return false;
  }

  async function mayAccessCase(req, caseId) {
    if (isOwner(req.user)) return true;
    const db = getDb();
    if (!db || typeof db.collection !== 'function') return false;
    const doc = await db.collection('cases').doc(caseId).get();
    if (!doc.exists) return false;
    const data = doc.data() || {};
    return DOCTOR_FIELDS.some(field => data[field] === req.user.uid);
  }

  /** Answers 404 in production until the preview features are switched on. */
  function requirePreviewEnabled(req, res, next) {
    if (isPreviewEnabled({ isProduction })) return next();
    return res.status(404).json({ error: 'FEATURE_NOT_AVAILABLE', message: 'This feature is not available yet.' });
  }

  /** Runs after requireAuth. */
  async function requirePatientScope(req, res, next) {
    try {
      const caseMatch = CASE_PATH.exec(String(req.originalUrl || '').split('?')[0]);
      if (caseMatch && !(await mayAccessCase(req, decodeURIComponent(caseMatch[1])))) {
        return res.status(403).json({ error: 'ACCESS_DENIED', message: 'You are not assigned to this case.' });
      }
      for (const patientId of namedPatients(req)) {
        if (!(await mayAccessPatient(req, patientId))) {
          return res.status(403).json({ error: 'ACCESS_DENIED', message: 'You cannot access this patient\'s records.' });
        }
      }
      return next();
    } catch (err) {
      console.error('[PREVIEW GUARD ERROR]:', err.message);
      return res.status(403).json({ error: 'ACCESS_DENIED', message: 'Access could not be verified.' });
    }
  }

  return { requirePreviewEnabled, requirePatientScope, mayAccessPatient };
}

module.exports = { createPreviewClinicalGuard, isPreviewEnabled, namedPatients, PREVIEW_ROUTE_PREFIXES };
