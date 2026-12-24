/**
 * Health Vibe AI - Reading results from hospitals, labs and home devices
 * (#971-#982). Files are parsed in the browser and are not uploaded: the
 * patient sees what was found, confirms it, and it only fills in a form.
 *
 * Supported: FHIR R4 JSON, HL7 v2 ORU^R01, Apple Health export.xml,
 * spirometer CSV, and Bluetooth pulse oximeters / heart-rate straps.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) {
    root.HealthVibes = root.HealthVibes || {};
    root.HealthVibes.Expansion = Object.assign(root.HealthVibes.Expansion || {}, { Import: api });
  }
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";

  // LOINC code -> form field, the unit the form uses, and its accepted range.
  const LOINC = {
    "2093-3": ["totalChol", "chol", 50, 800], "2085-9": ["hdl", "chol", 5, 150], "2089-1": ["ldlMeasured", "chol", 5, 600], "18262-6": ["ldlMeasured", "chol", 5, 600],
    "2571-8": ["triglycerides", "tg", 20, 5000], "1558-6": ["fastingGlucose", "glucose", 30, 700],
    "6301-6": ["inr", "ratio", 0.5, 20], "34714-6": ["inr", "ratio", 0.5, 20],
    "8480-6": ["sbp", "mmHg", 60, 280], "8462-4": ["dbp", "mmHg", 30, 180], "8867-4": ["heartRate", "bpm", 20, 250],
    "59408-5": ["spo2Rest", "%", 50, 100], "2708-6": ["spo2Rest", "%", 50, 100],
    "29463-7": ["weightKg", "kg", 25, 350], "8302-2": ["heightCm", "cm", 100, 230],
    "20150-9": ["fev1", "L", 0.2, 8], "19868-9": ["fvc", "L", 0.3, 10]
  };
  const UNIT_NAME = { chol: "mg/dL", tg: "mg/dL", glucose: "mg/dL", ratio: "", mmHg: "mmHg", bpm: "bpm", "%": "%", kg: "kg", cm: "cm", L: "L" };

  /** Converts to the form's unit, or returns null when the unit is missing or not recognised. */
  function convert(kind, value, rawUnit) {
    const u = String(rawUnit || "").toLowerCase().replace(/[\s[\]{}]/g, "");
    const mg = u === "mg/dl", mmol = u === "mmol/l";
    switch (kind) {
      case "chol": return mg ? value : mmol ? value * 38.67 : null;
      case "tg": return mg ? value : mmol ? value * 88.57 : null;
      case "glucose": return mg ? value : mmol ? value * 18.016 : null;
      case "ratio": return ["", "1", "inr", "ratio"].includes(u) ? value : null;
      case "mmHg": return ["mmhg", "mm[hg]"].includes(u) ? value : null;
      case "bpm": return ["/min", "bpm", "beats/min", "beats/minute", "count/min"].includes(u) ? value : null;
      case "%": return u === "%" ? value : null;
      case "kg": return u === "kg" ? value : ["lb", "lb_av", "lbs"].includes(u) ? value * 0.45359237 : null;
      case "cm": return u === "cm" ? value : u === "m" ? value * 100 : ["in", "in_i"].includes(u) ? value * 2.54 : null;
      case "L": return u === "l" ? value : u === "ml" ? value / 1000 : null;
      default: return null;
    }
  }

  function reading(code, value, unit, when, source) {
    const def = LOINC[code];
    if (!def || value === "" || value === null || value === undefined || !Number.isFinite(Number(value))) return null;
    const converted = convert(def[1], Number(value), unit);
    if (converted === null || converted < def[2] || converted > def[3]) return null;
    const day = String(when || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null; // a result with no date is not usable
    return { field: def[0], value: Math.round(converted * 100) / 100, unit: UNIT_NAME[def[1]], date: day, at: String(when), source };
  }

  /** FHIR R4 Bundle, Observation, or array of Observations. */
  function parseFhir(input) {
    const data = typeof input === "string" ? JSON.parse(input) : input;
    const list = Array.isArray(data) ? data : data && data.resourceType === "Bundle" ? (data.entry || []).map(e => e.resource) : [data];
    const out = [];
    let skipped = 0;
    const subjects = new Set();
    list.filter(r => r && r.resourceType === "Observation").forEach(obs => {
      if (obs.subject && obs.subject.reference) subjects.add(obs.subject.reference);
      if (!["final", "amended", "corrected"].includes(obs.status)) { skipped += 1; return; }
      const when = obs.effectiveDateTime || (obs.effectivePeriod && obs.effectivePeriod.start) || obs.issued;
      [obs, ...(obs.component || [])].forEach(part => {
        const q = part.valueQuantity;
        if (!q) return;
        const codes = ((part.code && part.code.coding) || []).filter(c => /loinc\.org/.test(c.system || "")).map(c => c.code);
        const code = codes.find(c => LOINC[c]);
        // A "<" or ">" result is a limit, not a measurement.
        const r = code && !q.comparator ? reading(code, q.value, q.code || q.unit, when, "FHIR") : null;
        if (r) out.push(r); else skipped += 1;
      });
    });
    if (subjects.size > 1) throw new Error("MULTIPLE_PATIENTS");
    return { readings: out, skipped };
  }

  /** HL7 v2 result message (ORU^R01). */
  function parseHl7(message) {
    const lines = String(message).replace(/[\u000b\u001c]/g, "").split(/\r\n|\r|\n/).filter(Boolean);
    if (!lines[0] || !lines[0].startsWith("MSH")) throw new Error("NOT_HL7");
    const fs = lines[0][3], cs = lines[0][4];
    if (!/^ORU/.test(lines[0].split(fs)[8] || "")) throw new Error("NOT_RESULTS");
    if (lines.filter(l => l.startsWith(`PID${fs}`)).length > 1) throw new Error("MULTIPLE_PATIENTS");
    const out = [];
    let skipped = 0, obrTime = "";
    const iso = v => (/^\d{8}/.test(v || "") ? `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}` : "");
    lines.forEach(line => {
      const f = line.split(fs);
      if (f[0] === "OBR") obrTime = f[7];
      if (f[0] !== "OBX") return;
      const id = (f[3] || "").split(cs);
      const code = id[2] === "LN" ? id[0] : id[5] === "LN" ? id[3] : null;
      const ok = f[2] === "NM" && ["F", "C"].includes(f[11]);
      const r = ok && code ? reading(code, f[5], (f[6] || "").split(cs)[0], iso(f[14] || obrTime), "HL7") : null;
      if (r) out.push(r); else skipped += 1;
    });
    return { readings: out, skipped };
  }

  const APPLE = {
    HKQuantityTypeIdentifierOxygenSaturation: "59408-5", HKQuantityTypeIdentifierRestingHeartRate: "8867-4",
    HKQuantityTypeIdentifierBloodPressureSystolic: "8480-6", HKQuantityTypeIdentifierBloodPressureDiastolic: "8462-4",
    HKQuantityTypeIdentifierBodyMass: "29463-7", HKQuantityTypeIdentifierHeight: "8302-2"
  };
  /** Apple Health export.xml. Keeps the newest value of each kind. */
  function parseAppleHealth(xml, into = {}) {
    const re = /<Record\b[^>]*>/g;
    let m;
    while ((m = re.exec(xml))) {
      const attr = name => { const a = new RegExp(`\\s${name}="([^"]*)"`).exec(m[0]); return a ? a[1] : ""; };
      const code = APPLE[attr("type")];
      if (!code) continue;
      let value = Number(attr("value"));
      if (code === "59408-5" && value <= 1) value *= 100; // stored as a fraction
      const r = reading(code, value, attr("unit"), attr("startDate"), "Apple Health");
      if (r && (!into[r.field] || r.at > into[r.field].at)) into[r.field] = r;
    }
    return into;
  }
  /** Exports can be several hundred MB, so the file is read in pieces. */
  async function readAppleHealthFile(file, onProgress) {
    const SIZE = 4 * 1024 * 1024;
    const decoder = new TextDecoder();
    let rest = "", found = {};
    for (let at = 0; at < file.size; at += SIZE) {
      const chunk = rest + decoder.decode(await file.slice(at, at + SIZE).arrayBuffer(), { stream: true });
      const cut = chunk.lastIndexOf("<");
      parseAppleHealth(chunk.slice(0, cut), found);
      rest = chunk.slice(cut);
      if (onProgress) onProgress(Math.min(1, (at + SIZE) / file.size));
    }
    parseAppleHealth(rest, found);
    return { readings: Object.values(found), skipped: 0 };
  }

  /** Spirometer CSV of seconds and litres. Computes FEV1 and FVC from the curve. */
  function parseSpirometryCsv(csv) {
    const pts = String(csv).split(/\r?\n/).map(l => l.split(/[,;\t]/).map(x => Number(x.trim()))).filter(p => p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (pts.length < 10) throw new Error("CURVE_TOO_SHORT");
    for (let i = 1; i < pts.length; i += 1) if (pts[i][0] <= pts[i - 1][0]) throw new Error("CURVE_TIME_ORDER");
    const t0 = pts[0][0], v0 = pts[0][1];
    const curve = pts.map(p => [p[0] - t0, p[1] - v0]);
    const duration = curve[curve.length - 1][0];
    if (duration < 1) throw new Error("CURVE_TOO_SHORT");
    // Back-extrapolated time zero from the steepest part of the curve.
    let slope = 0, zero = 0;
    for (let i = 1; i < curve.length; i += 1) {
      const s = (curve[i][1] - curve[i - 1][1]) / (curve[i][0] - curve[i - 1][0]);
      if (s > slope) { slope = s; zero = curve[i][0] - curve[i][1] / s; }
    }
    const at = t => { const i = curve.findIndex(p => p[0] >= t); if (i <= 0) return i === 0 ? curve[0][1] : null; const [a, b] = [curve[i - 1], curve[i]]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); };
    const fvc = Math.max(...curve.map(p => p[1])), fev1 = at(zero + 1);
    if (fev1 === null || fvc < 0.3 || fvc > 10) throw new Error("CURVE_NOT_USABLE");
    const step = Math.max(1, Math.ceil(curve.length / 120));
    return { fev1: Math.round(fev1 * 100) / 100, fvc: Math.round(fvc * 100) / 100, seconds: Math.round(duration * 10) / 10, shortBlow: duration < 6, curve: curve.filter((_, i) => i % step === 0).map(p => p.map(x => Math.round(x * 100) / 100).join(",")).join(";") };
  }

  // ── Bluetooth: standard Pulse Oximeter (0x1822) and Heart Rate (0x180D) ───
  /** IEEE 11073 16-bit SFLOAT; reserved values (no reading) become null. */
  function sfloat(raw) {
    let mantissa = raw & 0x0fff, exponent = raw >> 12;
    if (mantissa >= 0x07fe && mantissa <= 0x0802) return null;
    if (mantissa >= 0x0800) mantissa -= 0x1000;
    if (exponent >= 8) exponent -= 16;
    return mantissa * 10 ** exponent;
  }
  const parseOximeter = view => ({ spo2Rest: sfloat(view.getUint16(1, true)), heartRate: sfloat(view.getUint16(3, true)) });
  const parseHeartRate = view => ({ heartRate: view.getUint8(0) & 1 ? view.getUint16(1, true) : view.getUint8(1) });
  const bluetoothAvailable = () => typeof navigator !== "undefined" && Boolean(navigator.bluetooth);

  /** Opens the browser's device picker and reports readings until stop() is called. */
  async function connectDevice(onReading) {
    const device = await navigator.bluetooth.requestDevice({ filters: [{ services: [0x1822] }, { services: [0x180d] }] });
    const server = await device.gatt.connect();
    const listen = async (service, characteristic, parse) => {
      const c = await (await server.getPrimaryService(service)).getCharacteristic(characteristic);
      c.addEventListener("characteristicvaluechanged", e => onReading({ ...parse(e.target.value), device: device.name || "" }));
      await c.startNotifications();
    };
    let ok = false;
    for (const args of [[0x1822, 0x2a5f, parseOximeter], [0x1822, 0x2a5e, parseOximeter], [0x180d, 0x2a37, parseHeartRate]]) {
      try { await listen(...args); ok = true; break; } catch (_) { /* the device does not have this one */ }
    }
    if (!ok) { device.gatt.disconnect(); throw new Error("DEVICE_NOT_SUPPORTED"); }
    return { name: device.name || "", stop: () => device.gatt.connected && device.gatt.disconnect() };
  }

  /** Newest reading of each field. */
  function latest(readings) {
    const by = {};
    readings.forEach(r => { if (!by[r.field] || r.at > by[r.field].at) by[r.field] = r; });
    return by;
  }
  async function readFile(file, onProgress) {
    if (/\.xml$/i.test(file.name)) return readAppleHealthFile(file, onProgress);
    if (file.size > 10 * 1024 * 1024) throw new Error("FILE_TOO_LARGE");
    const body = (await file.text()).replace(/^\ufeff/, "");
    if (/^[\u000b\s]*MSH/.test(body)) return parseHl7(body.trim());
    if (/^\s*[[{]/.test(body)) return parseFhir(body);
    const s = parseSpirometryCsv(body);
    const day = new Date(file.lastModified || Date.now()).toISOString().slice(0, 10);
    const make = (field, value, unit) => ({ field, value, unit, date: day, at: day, source: "CSV" });
    return { readings: [make("fev1", s.fev1, "L"), make("fvc", s.fvc, "L"), make("curve", s.curve, "")], skipped: 0, shortBlow: s.shortBlow };
  }

  return { LOINC, convert, parseFhir, parseHl7, parseAppleHealth, readAppleHealthFile, parseSpirometryCsv, sfloat, parseOximeter, parseHeartRate, bluetoothAvailable, connectDevice, latest, readFile };
});
