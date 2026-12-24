/**
 * Health Vibe AI - Online payment through Paymob (#959-#962)
 *
 * Cards (Meeza included), wallets and Fawry are Paymob payment methods, chosen by
 * integration id. The service stays off until every key is in the environment. The
 * doctor sets the amount, never the paying browser, and only a signed callback can
 * mark a request as paid. Card details are typed on Paymob's page and never reach us.
 */

'use strict';

const crypto = require('crypto');
const { FeatureError, requireUser } = require('./feature-kit');

const API = 'https://accept.paymob.com';
const METHODS = { card: 'PAYMOB_INTEGRATION_CARD', wallet: 'PAYMOB_INTEGRATION_WALLET', fawry: 'PAYMOB_INTEGRATION_FAWRY' };
// Order set by Paymob for the transaction callback signature.
const SIGNED_FIELDS = ['amount_cents', 'created_at', 'currency', 'error_occured', 'has_parent_transaction', 'id', 'integration_id',
  'is_3d_secure', 'is_auth', 'is_capture', 'is_refunded', 'is_standalone_payment', 'is_voided', 'order.id', 'owner', 'pending',
  'source_data.pan', 'source_data.sub_type', 'source_data.type', 'success'];

const pick = (obj, path) => path.split('.').reduce((o, k) => (o === null || o === undefined ? undefined : o[k]), obj);

function callbackSignature(transaction, secret) {
  const body = SIGNED_FIELDS.map(f => String(pick(transaction, f) ?? '')).join('');
  return crypto.createHmac('sha512', secret).update(body).digest('hex');
}

function verifyCallback(transaction, received, secret) {
  if (!secret || !transaction || typeof received !== 'string' || !/^[0-9a-f]{128}$/i.test(received)) return false;
  return crypto.timingSafeEqual(Buffer.from(callbackSignature(transaction, secret), 'hex'), Buffer.from(received, 'hex'));
}

/**
 * @param {object} deps db: Firestore (Admin SDK); env; fetch; serverTime(): timestamp value
 */
function createPaymentGateway({ db, env = process.env, fetch: send = globalThis.fetch, serverTime = () => new Date() }) {
  const configured = () => ['PAYMOB_SECRET_KEY', 'PAYMOB_PUBLIC_KEY', 'PAYMOB_HMAC_SECRET'].every(k => Boolean(env[k]));
  const methods = () => (configured() ? Object.keys(METHODS).filter(m => /^\d+$/.test(env[METHODS[m]] || '')) : []);
  const requests = () => db.collection('payment_requests');

  function requireReady() {
    if (!db || !methods().length) throw new FeatureError('PAYMENTS_DISABLED', 'Online payment is not switched on.', 503);
  }

  async function requireVerifiedDoctor(user) {
    requireUser(user);
    const snap = await db.collection('users').doc(user.uid).get();
    const d = snap.exists ? snap.data() : {};
    if (d.role !== 'doctor' || d.verifiedDoctor !== true || d.doctorApplicationStatus !== 'approved' || d.suspended === true) {
      throw new FeatureError('FORBIDDEN', 'Only a verified doctor can request a payment.', 403);
    }
  }

  return {
    status: () => ({ enabled: Boolean(db) && methods().length > 0, methods: db ? methods() : [] }),

    /** The doctor asks a patient they already treat for an amount. */
    async createRequest(user, body) {
      requireReady();
      await requireVerifiedDoctor(user);
      const { recordId, amountMinor, description } = body || {};
      if (!Number.isInteger(amountMinor) || amountMinor < 500 || amountMinor > 10000000) throw new FeatureError('INVALID_AMOUNT', 'Amount must be 5 to 100,000 EGP.');
      if (typeof recordId !== 'string' || !/^[\w-]{1,128}$/.test(recordId)) throw new FeatureError('INVALID_RECORD', 'A patient request is needed.');
      const record = await db.collection('expansion_records').doc(recordId).get();
      if (!record.exists || record.data().doctorId !== user.uid) throw new FeatureError('NOT_FOUND', 'Request not found.', 404);
      const ref = await requests().add({
        doctorId: user.uid, patientId: record.data().patientId, recordId, amountMinor, currency: 'EGP',
        description: String(description || 'Consultation').slice(0, 100), status: 'unpaid', createdAt: serverTime()
      });
      return { id: ref.id, amountMinor };
    },

    /** Starts checkout for the patient and returns Paymob's page address. */
    async checkout(user, id, method) {
      requireReady();
      requireUser(user);
      if (!methods().includes(method)) throw new FeatureError('INVALID_METHOD', 'This payment method is not available.');
      if (typeof id !== 'string' || !/^[\w-]{1,128}$/.test(id)) throw new FeatureError('NOT_FOUND', 'Payment not found.', 404);
      const snap = await requests().doc(id).get();
      const r = snap.exists ? snap.data() : null;
      if (!r || r.patientId !== user.uid) throw new FeatureError('NOT_FOUND', 'Payment not found.', 404);
      if (r.status === 'paid') throw new FeatureError('ALREADY_PAID', 'This request is already paid.', 409);
      const [first, ...rest] = String(user.name || 'Patient').trim().split(/\s+/);
      const res = await send(`${API}/v1/intention/`, {
        method: 'POST',
        headers: { Authorization: `Token ${env.PAYMOB_SECRET_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: r.amountMinor, currency: 'EGP', payment_methods: [Number(env[METHODS[method]])],
          items: [{ name: 'Medical service', amount: r.amountMinor, quantity: 1 }], // no health details leave the platform
          billing_data: { first_name: first || 'Patient', last_name: rest.join(' ') || '-', email: user.email || 'NA', phone_number: user.phone_number || 'NA' },
          special_reference: `${id}_${crypto.randomBytes(4).toString('hex')}`
        })
      });
      if (!res.ok) throw new FeatureError('GATEWAY_ERROR', 'The payment provider did not accept the request.', 502);
      const data = await res.json();
      if (!data.client_secret) throw new FeatureError('GATEWAY_ERROR', 'The payment provider sent an unexpected reply.', 502);
      return { url: `${API}/unifiedcheckout/?publicKey=${encodeURIComponent(env.PAYMOB_PUBLIC_KEY)}&clientSecret=${encodeURIComponent(data.client_secret)}` };
    },

    /** Paymob's callback. Safe to receive more than once. */
    async handleCallback(body, hmac) {
      requireReady();
      const t = body && body.obj;
      if (!verifyCallback(t, hmac, env.PAYMOB_HMAC_SECRET)) throw new FeatureError('INVALID_SIGNATURE', 'Signature does not match.', 401);
      if (body.type !== 'TRANSACTION' || t.success !== true || t.pending === true || t.is_voided === true || t.is_refunded === true) return { recorded: false };
      const id = String(pick(t, 'order.merchant_order_id') || '').replace(/_[0-9a-f]{8}$/, '');
      if (!/^[\w-]{1,128}$/.test(id)) return { recorded: false };
      const ref = requests().doc(id), entry = db.collection('expansion_ledger').doc(`paymob_${t.id}`);
      return db.runTransaction(async tx => {
        const snap = await tx.get(ref);
        const r = snap.exists ? snap.data() : null;
        if (!r || r.status === 'paid') return { recorded: false };
        if (Number(t.amount_cents) !== r.amountMinor || t.currency !== r.currency) {
          tx.update(ref, { status: 'mismatch', transactionId: String(t.id) });
          return { recorded: false };
        }
        const now = serverTime();
        tx.update(ref, { status: 'paid', transactionId: String(t.id), paidAt: now });
        tx.set(entry, { doctorId: r.doctorId, kind: 'income', amountMinor: r.amountMinor, currency: r.currency, method: 'card', note: `Paymob ${t.id}`, reversalOf: null, date: String(t.created_at).slice(0, 10), createdBy: 'paymob', createdAt: now });
        return { recorded: true };
      });
    }
  };
}

/** Mounts the routes. The callback has no login: its signature is the proof. */
function mountPaymentRoutes(app, requireAuth, gateway) {
  const handle = fn => async (req, res) => {
    try { res.json({ success: true, data: await fn(req) }); } catch (err) {
      if (!err.statusCode) console.error('[PAYMENTS]', err.message);
      res.status(err.statusCode || 500).json({ error: err.code || 'INTERNAL_ERROR', message: err.statusCode ? err.message : 'Payment failed.' });
    }
  };
  app.get('/api/payments/gateway/status', requireAuth, handle(() => gateway.status()));
  app.post('/api/payments/gateway/requests', requireAuth, handle(req => gateway.createRequest(req.user, req.body)));
  app.post('/api/payments/gateway/requests/:id/checkout', requireAuth, handle(req => gateway.checkout(req.user, req.params.id, req.body && req.body.method)));
  app.post('/api/payments/gateway/callback', handle(req => gateway.handleCallback(req.body, req.query.hmac)));
}

module.exports = { createPaymentGateway, mountPaymentRoutes, callbackSignature, verifyCallback, SIGNED_FIELDS };
