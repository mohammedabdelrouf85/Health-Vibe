/**
 * Health Vibe AI - Approved reports and emergency card without internet (#992-#994)
 *
 * Nothing is kept on the device unless the patient turns it on. Reports are
 * encrypted with the patient's PIN (PBKDF2 + AES-GCM). The emergency card is
 * readable without a PIN, because a rescuer needs it, and only holds what the
 * patient chose to write in it.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) {
    root.HealthVibes = root.HealthVibes || {};
    root.HealthVibes.Expansion = Object.assign(root.HealthVibes.Expansion || {}, { Vault: api });
  }
})(typeof window !== "undefined" ? window : null, function (root) {
  "use strict";
  const REPORTS = "hvOfflineReports", CARD = "hvOfflineCard", TRIES = "hvOfflineTries";
  const ITERATIONS = 600000, MAX_TRIES = 10;
  const store = () => (root ? root.localStorage : api._storage);
  const subtle = () => (root && root.crypto ? root.crypto : globalThis.crypto);
  const b64 = bytes => btoa(Array.from(new Uint8Array(bytes), b => String.fromCharCode(b)).join(""));
  const raw = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

  async function keyFrom(pin, salt) {
    const base = await subtle().subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveKey"]);
    return subtle().subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  const validPin = pin => /^\d{6,12}$/.test(pin) && !/^(\d)\1+$/.test(pin) && !"01234567890123456789".includes(pin);

  async function saveReports(reports, pin) {
    if (!validPin(pin)) throw new Error("WEAK_PIN");
    const salt = subtle().getRandomValues(new Uint8Array(16)), iv = subtle().getRandomValues(new Uint8Array(12));
    const data = await subtle().subtle.encrypt({ name: "AES-GCM", iv }, await keyFrom(pin, salt), new TextEncoder().encode(JSON.stringify(reports)));
    store().setItem(REPORTS, JSON.stringify({ v: 1, salt: b64(salt), iv: b64(iv), data: b64(data), savedAt: new Date().toISOString(), count: reports.length }));
    store().removeItem(TRIES);
  }
  async function openReports(pin) {
    const saved = JSON.parse(store().getItem(REPORTS) || "null");
    if (!saved) throw new Error("NOTHING_SAVED");
    try {
      const data = await subtle().subtle.decrypt({ name: "AES-GCM", iv: raw(saved.iv) }, await keyFrom(pin, raw(saved.salt)), raw(saved.data));
      store().removeItem(TRIES);
      return { savedAt: saved.savedAt, reports: JSON.parse(new TextDecoder().decode(data)) };
    } catch (_) {
      const tries = Number(store().getItem(TRIES) || 0) + 1;
      if (tries >= MAX_TRIES) { clearReports(); throw new Error("REPORTS_REMOVED"); }
      store().setItem(TRIES, String(tries));
      throw new Error("WRONG_PIN");
    }
  }
  function clearReports() { store().removeItem(REPORTS); store().removeItem(TRIES); }
  const status = () => { const s = JSON.parse(store().getItem(REPORTS) || "null"); return s ? { savedAt: s.savedAt, count: s.count } : null; };

  const CARD_FIELDS = ["name", "bloodGroup", "conditions", "allergies", "medicines", "contactName", "contactPhone"];
  function saveCard(card) {
    const clean = {};
    CARD_FIELDS.forEach(k => { clean[k] = String((card && card[k]) || "").trim().slice(0, 300); });
    if (!CARD_FIELDS.some(k => clean[k])) throw new Error("EMPTY_CARD");
    store().setItem(CARD, JSON.stringify({ ...clean, savedAt: new Date().toISOString() }));
  }
  const readCard = () => JSON.parse(store().getItem(CARD) || "null");
  const clearCard = () => store().removeItem(CARD);

  const api = { CARD_FIELDS, validPin, saveReports, openReports, clearReports, status, saveCard, readCard, clearCard, _storage: null };
  return api;
});
