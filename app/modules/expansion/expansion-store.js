/**
 * Health Vibe AI - Storage for the specialty screens
 *
 * Real accounts use Firestore, and firestore.rules decides who may do what. The
 * demo session keeps everything in memory. The patient saves answers only: the
 * draft result is worked out in the doctor's browser and is stored on approval.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) {
    root.HealthVibes = root.HealthVibes || {};
    root.HealthVibes.Expansion = Object.assign(root.HealthVibes.Expansion || {}, { createStore: api.createStore, memoryBackend: api.memoryBackend, firestoreBackend: api.firestoreBackend });
  }
})(typeof window !== "undefined" ? window : null, function (root) {
  "use strict";

  function firestoreBackend(db, now) {
    const read = s => ({ ...s.data(), id: s.id });
    return {
      now,
      list: async (col, field, value) => (await db.collection(col).where(field, "==", value).get()).docs.map(read),
      all: async (col, limit) => (await db.collection(col).limit(limit).get()).docs.map(read),
      get: async (col, id) => { const s = await db.collection(col).doc(id).get(); return s.exists ? read(s) : null; },
      add: async (col, data) => (await db.collection(col).add(data)).id,
      set: (col, id, data, merge) => db.collection(col).doc(id).set(data, { merge: Boolean(merge) }),
      update: (col, id, data) => db.collection(col).doc(id).update(data),
      remove: (col, id) => db.collection(col).doc(id).delete(),
      watch: (col, id, cb) => db.collection(col).doc(id).onSnapshot(s => cb(s.exists ? read(s) : null), () => cb(null)),
      watchList: (col, field, value, cb) => db.collection(col).where(field, "==", value).onSnapshot(s => cb(s.docs.map(read)), () => cb([]))
    };
  }

  function memoryBackend() {
    const cols = new Map(), listeners = new Set();
    const col = name => { if (!cols.has(name)) cols.set(name, new Map()); return cols.get(name); };
    const copy = v => (v ? JSON.parse(JSON.stringify(v)) : null);
    const changed = () => listeners.forEach(f => f());
    const api = {
      now: () => new Date().toISOString(),
      list: async (c, f, v) => [...col(c).values()].filter(d => d[f] === v).map(copy),
      all: async c => [...col(c).values()].map(copy),
      get: async (c, id) => copy(col(c).get(id)),
      add: async (c, data) => { const id = `demo_${c}_${col(c).size + 1}`; await api.set(c, id, data); return id; },
      set: async (c, id, data, merge) => {
        const old = merge ? col(c).get(id) || {} : {};
        const next = { ...old, ...data, id };
        if (data.modules) next.modules = { ...old.modules, ...data.modules };
        col(c).set(id, copy(next));
        changed();
      },
      update: async (c, id, data) => { if (!col(c).has(id)) throw new Error("NOT_FOUND"); await api.set(c, id, data, true); },
      remove: async (c, id) => { col(c).delete(id); changed(); },
      watch: (c, id, cb) => { const f = () => cb(copy(col(c).get(id))); listeners.add(f); f(); return () => listeners.delete(f); },
      watchList: (c, field, value, cb) => { const f = () => cb([...col(c).values()].filter(d => d[field] === value).map(copy)); listeners.add(f); f(); return () => listeners.delete(f); }
    };
    return api;
  }

  const time = v => (v && typeof v.toMillis === "function" ? v.toMillis() : Date.parse(v) || 0);
  const newest = list => list.sort((a, b) => time(b.createdAt) - time(a.createdAt));
  const clean = o => JSON.parse(JSON.stringify(o)); // Firestore rejects undefined

  /** @param {object} b backend; @param {object} me {uid, name}; @param {boolean} demo */
  function createStore(b, me, demo) {
    const REC = "expansion_records", RX = "expansion_prescriptions", LEDGER = "expansion_ledger", TRANSFER = "expansion_transfers", VIDEO = "video_sessions", LIC = "regional_licences";
    return {
      time,
      // Specialist sign-off of each clinical module
      signoffs: async () => ((await b.get("system_settings", "clinical_signoff")) || {}).modules || {},
      isOpen: (module, signoffs) => module.group !== "clinical" || demo === true || Boolean(signoffs[module.info.id] && signoffs[module.info.id].version === module.info.version),
      sign: (module, s) => b.set("system_settings", "clinical_signoff", { modules: { [module.info.id]: { version: module.info.version, specialist: s.specialist, licence: s.licence, signedOn: s.signedOn, recordedBy: me.uid } } }, true),
      unsign: async module => b.set("system_settings", "clinical_signoff", { modules: { [module.info.id]: { version: "" } } }, true),

      // Doctors who chose to receive these requests
      doctors: async () => (await b.list("doctors", "acceptsSpecialtyReviews", true)).map(d => ({ id: d.id, name: d.name || "", specialty: d.specialty || "" })).filter(d => d.name),
      myListing: () => b.get("doctors", me.uid),
      listMe: d => b.set("doctors", me.uid, { name: d.name, specialty: d.specialty, acceptsSpecialtyReviews: d.on }, true),

      // Requests
      submit: (module, inputs, urgent, doctor) => b.add(REC, {
        patientId: me.uid, patientName: me.name, doctorId: doctor.id, doctorName: doctor.name, moduleId: module.info.id, moduleVersion: module.info.version,
        inputs: clean(inputs), urgent, consent: true, status: "submitted", review: null, createdAt: b.now(), updatedAt: b.now()
      }),
      myRecords: async () => newest(await b.list(REC, "patientId", me.uid)),
      inbox: async () => newest(await b.list(REC, "doctorId", me.uid)).sort((x, y) => (y.status === "submitted" && y.urgent) - (x.status === "submitted" && x.urgent)),
      review: (id, status, review) => b.update(REC, id, { status, review: clean(review), updatedAt: b.now() }),
      withdraw: id => b.remove(REC, id),

      // Prescriptions
      issue: rx => b.add(RX, { ...clean(rx), status: "issued", createdAt: b.now() }),
      cancelRx: id => b.update(RX, id, { status: "cancelled" }),
      prescriptions: async doctor => newest(await b.list(RX, doctor ? "doctorId" : "patientId", me.uid)),

      // Wallet
      policy: () => b.get("system_settings", "finance_policy"),
      setPolicy: p => b.set("system_settings", "finance_policy", p),
      ledger: async () => newest(await b.list(LEDGER, "doctorId", me.uid)),
      addEntry: e => b.add(LEDGER, { doctorId: me.uid, kind: e.kind, amountMinor: e.amountMinor, currency: "EGP", method: e.method, note: e.note || "", reversalOf: e.reversalOf || null, date: e.date, createdBy: me.uid, createdAt: b.now() }),
      addPayout: e => b.add(LEDGER, { doctorId: e.doctorId, kind: "payout", amountMinor: e.amountMinor, currency: "EGP", method: "bank", note: e.note || "", reversalOf: null, date: e.date, createdBy: me.uid, createdAt: b.now() }),
      reportTransfer: t => b.add(TRANSFER, { patientId: me.uid, patientName: me.name, doctorId: t.doctorId, doctorName: t.doctorName, amountMinor: t.amountMinor, currency: "EGP", method: t.method, reference: t.reference, status: "reported", createdAt: b.now() }),
      transfers: async doctor => newest(await b.list(TRANSFER, doctor ? "doctorId" : "patientId", me.uid)),
      settleTransfer: (id, status) => b.update(TRANSFER, id, { status }),

      // Licences outside Egypt
      myLicences: () => b.list(LIC, "doctorId", me.uid),
      addLicence: l => b.set(LIC, `${me.uid}_${l.country}`, { doctorId: me.uid, doctorName: me.name, country: l.country, number: l.number, status: "pending", createdAt: b.now() }),
      allLicences: () => b.all(LIC, 200),
      setLicence: (id, status) => b.update(LIC, id, { status }),

      // Video
      appointments: async doctor => (await b.list("appointments", doctor ? "doctorId" : "patientId", me.uid)).filter(a => a.status === "confirmed"),
      openVideo: (s, offer) => b.set(VIDEO, s.id, { source: s.source, patientId: s.patientId, patientName: s.patientName || "", doctorId: me.uid, doctorName: me.name, offer, answer: null, createdAt: b.now() }),
      answerVideo: (id, answer) => b.update(VIDEO, id, { answer }),
      endVideo: id => b.remove(VIDEO, id),
      watchVideo: (id, cb) => b.watch(VIDEO, id, cb),
      watchMyVideos: cb => b.watchList(VIDEO, "patientId", me.uid, cb)
    };
  }
  return { createStore, memoryBackend, firestoreBackend };
});
