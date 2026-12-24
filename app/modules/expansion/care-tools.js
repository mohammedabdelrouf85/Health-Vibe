/**
 * Health Vibe AI - Countries, prescriptions and the doctor's wallet
 * (#959-#966, #983-#988, #998-#999). Pure functions, shared by the screens and tests.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) {
    root.HealthVibes = root.HealthVibes || {};
    root.HealthVibes.Expansion = Object.assign(root.HealthVibes.Expansion || {}, { Tools: api });
  }
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";

  // Ambulance number, currency and the body that licenses doctors.
  const REGIONS = Object.freeze({
    EG: { ar: "مصر", en: "Egypt", ambulance: "123", currency: "EGP", authority: ["نقابة الأطباء ووزارة الصحة", "Medical Syndicate and Ministry of Health"] },
    SA: { ar: "السعودية", en: "Saudi Arabia", ambulance: "997", currency: "SAR", authority: ["الهيئة السعودية للتخصصات الصحية SCFHS", "Saudi Commission for Health Specialties (SCFHS)"] },
    AE: { ar: "الإمارات", en: "United Arab Emirates", ambulance: "998", currency: "AED", authority: ["وزارة الصحة / هيئة دبي / دائرة أبوظبي", "MOHAP / DHA / DoH Abu Dhabi"] },
    KW: { ar: "الكويت", en: "Kuwait", ambulance: "112", currency: "KWD", authority: ["وزارة الصحة الكويتية", "Kuwait Ministry of Health"] },
    QA: { ar: "قطر", en: "Qatar", ambulance: "999", currency: "QAR", authority: ["إدارة التخصصات الصحية", "Department of Healthcare Professions"] },
    BH: { ar: "البحرين", en: "Bahrain", ambulance: "999", currency: "BHD", authority: ["الهيئة الوطنية لتنظيم المهن الصحية NHRA", "National Health Regulatory Authority (NHRA)"] },
    OM: { ar: "عُمان", en: "Oman", ambulance: "9999", currency: "OMR", authority: ["وزارة الصحة العُمانية", "Oman Ministry of Health"] },
    JO: { ar: "الأردن", en: "Jordan", ambulance: "911", currency: "JOD", authority: ["وزارة الصحة ونقابة الأطباء الأردنية", "Ministry of Health and Jordan Medical Association"] },
    MA: { ar: "المغرب", en: "Morocco", ambulance: "15", currency: "MAD", authority: ["الهيئة الوطنية للطبيبات والأطباء", "National Order of Physicians"] }
  });
  const region = code => REGIONS[code] || REGIONS.EG;

  /** Country set by the person; Egypt until they choose. */
  function currentRegion() {
    try { const c = localStorage.getItem("hvCareRegion"); return REGIONS[c] ? c : "EG"; } catch (_) { return "EG"; }
  }
  function setRegion(code) { if (REGIONS[code]) localStorage.setItem("hvCareRegion", code); }

  // ── Money: whole minor units, never floating point ────────────────────────
  function toMinor(input) {
    const m = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(String(input).trim());
    if (!m) return null;
    const v = Number(m[1]) * 100 + Number((m[2] || "").padEnd(2, "0"));
    return v > 0 ? v : null;
  }
  const fromMinor = v => (v / 100).toFixed(2);
  const METHODS = [["cash", "كاش", "Cash"], ["instapay", "إنستاباي", "InstaPay"], ["wallet", "محفظة موبايل", "Mobile wallet"], ["card", "كارت / ميزة", "Card / Meeza"], ["fawry", "فوري", "Fawry"], ["bank", "تحويل بنكي", "Bank transfer"]];

  /**
   * Totals from the doctor's own entries. "reversal" cancels an income entry, and
   * "payout" is money the platform sent. Commission stays null until the
   * administration sets a rate, so the screen never shows a made-up deduction.
   */
  function walletSummary(entries, policy) {
    const sum = kind => entries.filter(e => e.kind === kind).reduce((t, e) => t + e.amountMinor, 0);
    const collected = sum("income") - sum("reversal");
    const rate = policy && Number.isFinite(policy.commissionPercent) ? policy.commissionPercent : null;
    const commission = rate === null ? null : Math.round(collected * rate / 100);
    return { collected, paidOut: sum("payout"), rate, commission, net: commission === null ? null : collected - commission };
  }
  /** Next bank transfer date, or null when no payout day is set (1-28). */
  function nextPayout(policy, now = new Date()) {
    const day = policy && policy.payoutDay;
    if (!Number.isInteger(day) || day < 1 || day > 28) return null;
    const month = now.getDate() <= day ? now.getMonth() : now.getMonth() + 1;
    const d = new Date(now.getFullYear(), month, day);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  // ── Prescriptions ─────────────────────────────────────────────────────────
  const RX_FIELDS = ["name", "dose", "frequency", "duration"];
  function validatePrescription({ licenceNo, items, notControlled }) {
    const errors = [];
    if (!/^[A-Za-z0-9\-/]{3,30}$/.test(String(licenceNo || "").trim())) errors.push("LICENCE");
    const clean = (items || []).map(i => Object.fromEntries(RX_FIELDS.map(k => [k, String((i && i[k]) || "").trim().slice(0, 120)]))).filter(i => RX_FIELDS.some(k => i[k]));
    if (!clean.length || clean.length > 15) errors.push("ITEMS");
    if (clean.some(i => RX_FIELDS.some(k => !i[k]))) errors.push("INCOMPLETE");
    if (notControlled !== true) errors.push("CONTROLLED");
    return { errors, items: clean };
  }
  /** Fingerprint printed on the prescription; any changed word changes it. */
  async function prescriptionHash(rx) {
    const body = JSON.stringify([rx.patientId, rx.patientName, rx.doctorId, rx.doctorName, rx.licenceNo, rx.recordId, rx.issuedOn, rx.items.map(i => RX_FIELDS.map(k => i[k]))]);
    const bytes = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(body));
    return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
  }

  return { REGIONS, region, currentRegion, setRegion, METHODS, toMinor, fromMinor, walletSummary, nextPayout, RX_FIELDS, validatePrescription, prescriptionHash };
});
