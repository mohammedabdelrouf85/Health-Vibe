/**
 * Health Vibe AI - Respiratory clinical core (tasks #117-#190)
 *
 * Pure functions shared by the patient form, the doctor workspace and the
 * backend. No DOM, network or storage access, so every rule can be unit tested.
 *
 * Safety contract:
 *  - Missing data stays null. It is never replaced by a "normal" value.
 *  - Red flags can only RAISE a triage tier, never lower it.
 *  - Every score is decision support for a licensed doctor, not a diagnosis.
 */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) {
    root.HealthVibes = root.HealthVibes || {};
    root.HealthVibes.RespiratoryCore = api;
  }
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";

  const VERSION = "respiratory-core-v1.0.0";
  const _thresholds = (typeof require === "function")
    ? ["./clinical-thresholds.js", "../core/clinical-thresholds.js"].reduce(function (found, file) {
        // The same file ships in the app and in the backend, next to different neighbours.
        if (found) return found;
        try { return require(file); } catch (e) { return null; }
      }, null)
    : null;
  function getClinicalThresholds() {
    if (typeof window !== "undefined" && window.HealthVibes && window.HealthVibes.ClinicalThresholds) {
      return window.HealthVibes.ClinicalThresholds;
    }
    return _thresholds;
  }
  const TIERS = Object.freeze(["normal", "high", "urgent"]);
  const YES_NO_UNKNOWN = Object.freeze(["yes", "no", "unknown"]);
  const LEG_EDEMA = Object.freeze(["none", "one_leg", "both_legs", "unknown"]);
  const SPEECH = Object.freeze(["sentences", "phrases", "words", "unable", "unknown"]);

  // Clinical sources attached to rules and recommendation templates (#160).
  const REFERENCES = Object.freeze({
    GINA: { id: "GINA", title: "Global Initiative for Asthma - Global Strategy for Asthma Management and Prevention", url: "https://ginasthma.org/reports/" },
    GOLD: { id: "GOLD", title: "Global Initiative for Chronic Obstructive Lung Disease - GOLD Report", url: "https://goldcopd.org/" },
    BTS_SIGN: { id: "BTS_SIGN", title: "BTS/SIGN British guideline on the management of asthma (SIGN 158)", url: "https://www.sign.ac.uk/" },
    CURB65: { id: "CURB65", title: "Lim WS et al. Thorax 2003;58:377-382 (CURB-65 / CRB-65)", url: "https://doi.org/10.1136/thorax.58.5.377" },
    NUNN_GREGG: { id: "NUNN_GREGG", title: "Nunn AJ, Gregg I. BMJ 1989;298:1068-1070 (adult PEF reference)", url: "https://doi.org/10.1136/bmj.298.6680.1068" },
    ACT: { id: "ACT", title: "Nathan RA et al. J Allergy Clin Immunol 2004;113:59-65 (Asthma Control Test)", url: "https://doi.org/10.1016/j.jaci.2003.09.008" },
    CAT: { id: "CAT", title: "Jones PW et al. Eur Respir J 2009;34:648-654 (COPD Assessment Test)", url: "https://doi.org/10.1183/09031936.00102509" },
    PALS: { id: "PALS", title: "AHA Pediatric Advanced Life Support - age-specific vital sign ranges", url: "https://cpr.heart.org/" },
    WHO_TOBACCO: { id: "WHO_TOBACCO", title: "WHO - Tobacco cessation", url: "https://www.who.int/health-topics/tobacco" }
  });

  // ---------------------------------------------------------------- parsing --

  function normalizeDigits(value) {
    return String(value ?? "")
      .replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06F0))
      .replace(/[٫,]/g, ".");
  }

  function finite(value) {
    if (value === null || value === undefined || typeof value === "boolean") return null;
    const text = normalizeDigits(value).trim();
    if (!text) return null;
    const n = Number(text);
    return Number.isFinite(n) ? n : null;
  }

  function parseOptionalNumber(value, min, max, decimals = 0) {
    const text = normalizeDigits(value).trim();
    if (!text) return { ok: true, value: null };
    const pattern = decimals ? new RegExp(`^\\d+(?:\\.\\d{1,${decimals}})?$`) : /^\d+$/;
    if (!pattern.test(text)) return { ok: false, value: null };
    const n = Number(text);
    return n >= min && n <= max ? { ok: true, value: n } : { ok: false, value: null };
  }

  const oneOf = (value, allowed) => (allowed.includes(value) ? value : "unknown");

  /** Accepts Celsius or Fahrenheit; the ranges do not overlap so the unit is unambiguous (#156). */
  function normalizeTemperature(value) {
    const text = normalizeDigits(value).trim().replace(/[°\s]|[cCfF]$/g, "");
    if (!text) return { ok: true, valueC: null, convertedFrom: null };
    if (!/^\d{2,3}(?:\.\d{1,2})?$/.test(text)) return { ok: false, valueC: null, convertedFrom: null };
    const n = Number(text);
    if (n >= 34 && n <= 43) return { ok: true, valueC: Math.round(n * 10) / 10, convertedFrom: null };
    if (n >= 93.2 && n <= 109.4) return { ok: true, valueC: Math.round(((n - 32) * 5 / 9) * 10) / 10, convertedFrom: "F" };
    return { ok: false, valueC: null, convertedFrom: null };
  }

  function computeBmi(heightCm, weightKg) {
    const h = finite(heightCm);
    const w = finite(weightKg);
    if (h === null || w === null || h < 50 || h > 250 || w < 2 || w > 400) return null;
    const value = Math.round((w / ((h / 100) ** 2)) * 10) / 10;
    const category = value < 18.5 ? "underweight" : value < 25 ? "normal" : value < 30 ? "overweight" : "obese";
    return { value, category };
  }

  // ----------------------------------------------------------- questionnaires --

  function scoreItems(answers, count, min, max) {
    const items = Array.isArray(answers) ? answers.slice(0, count).map(finite) : [];
    const answered = items.filter(v => v !== null);
    if (!answered.length) return { status: "not-provided", score: null, items: null };
    if (answered.some(v => !Number.isInteger(v) || v < min || v > max)) return { status: "invalid", score: null, items: null };
    if (answered.length !== count) return { status: "incomplete", score: null, items: Array.from({ length: count }, (_, i) => items[i] ?? null) };
    return { status: "complete", score: answered.reduce((a, b) => a + b, 0), items };
  }

  /** ACT total 5-25: >=20 well controlled, 16-19 not well controlled, <=15 very poorly controlled (#123). */
  function scoreAct(answers) {
    const result = scoreItems(answers, 5, 1, 5);
    const s = result.score;
    return { ...result, band: s === null ? null : s >= 20 ? "well_controlled" : s >= 16 ? "not_well_controlled" : "very_poorly_controlled" };
  }

  /** CAT total 0-40: <10 low, 10-20 medium, 21-30 high, >30 very high impact (#125). */
  function scoreCat(answers) {
    const result = scoreItems(answers, 8, 0, 5);
    const s = result.score;
    return { ...result, band: s === null ? null : s < 10 ? "low" : s <= 20 ? "medium" : s <= 30 ? "high" : "very_high" };
  }

  function isCatEligible({ age, smokingStatus } = {}) {
    const a = finite(age);
    return smokingStatus === "current" || smokingStatus === "former" || (a !== null && a >= 40);
  }

  // ------------------------------------------------------------ lung function --

  /** Nunn & Gregg for ages 15-85; height-based Godfrey estimate for ages 5-14 (#127). */
  function predictedPef({ age, heightCm, sex } = {}) {
    const a = finite(age);
    const h = finite(heightCm);
    if (a === null || h === null || h < 85 || h > 220 || a < 5 || a > 85) return null;
    if (a < 15) return h > 100 ? Math.round((h - 100) * 5 + 100) : null;
    if (sex === "male") return Math.round(Math.exp(0.544 * Math.log(a) - 0.0151 * a - 74.7 / h + 5.48));
    if (sex === "female") return Math.round(Math.exp(0.376 * Math.log(a) - 0.0120 * a - 58.8 / h + 5.63));
    return null;
  }

  function assessPef(measured, profile) {
    const m = finite(measured);
    if (m === null) return null;
    const predicted = predictedPef(profile);
    const percent = predicted ? Math.round((m / predicted) * 100) : null;
    return { measured: m, predicted, percent, zone: percent === null ? null : percent >= 80 ? "green" : percent >= 50 ? "yellow" : "red" };
  }

  function interpretSpirometry({ fev1Percent, fvcPercent, ratioPercent } = {}) {
    const fev1 = finite(fev1Percent);
    const fvc = finite(fvcPercent);
    const ratio = finite(ratioPercent);
    if (fev1 === null && fvc === null && ratio === null) return null;
    let pattern = "indeterminate";
    let goldGrade = null;
    if (ratio !== null && ratio < 70) {
      pattern = "obstructive";
      if (fev1 !== null) goldGrade = fev1 >= 80 ? 1 : fev1 >= 50 ? 2 : fev1 >= 30 ? 3 : 4;
    } else if (ratio !== null && fvc !== null) {
      pattern = fvc < 80 ? "possible_restrictive" : "no_obstruction";
    }
    return { fev1Percent: fev1, fvcPercent: fvc, ratioPercent: ratio, pattern, goldGrade };
  }

  // -------------------------------------------------------------- vital signs --

  // PALS awake ranges for children. Older adults keep the adult limits: a wider
  // "normal" band would hide deterioration in the group most at risk.
  const VITAL_RANGES = Object.freeze([
    { maxAge: 1, group: "infant", rr: [30, 53], hr: [100, 180] },
    { maxAge: 3, group: "toddler", rr: [22, 37], hr: [98, 140] },
    { maxAge: 6, group: "preschool", rr: [20, 28], hr: [80, 120] },
    { maxAge: 12, group: "school_age", rr: [18, 25], hr: [75, 118] },
    { maxAge: 18, group: "adolescent", rr: [12, 20], hr: [60, 100] },
    { maxAge: 65, group: "adult", rr: [12, 20], hr: [60, 100] },
    { maxAge: Infinity, group: "older_adult", rr: [12, 20], hr: [60, 100] }
  ]);

  function vitalRangesForAge(age) {
    const a = finite(age);
    if (a === null || a < 0) return null;
    return VITAL_RANGES.find(r => a < r.maxAge);
  }

  function classifyVital(value, range) {
    const v = finite(value);
    if (v === null) return "not-measured";
    if (!range) return "unclassified";
    return v < range[0] ? "low" : v > range[1] ? "high" : "normal";
  }

  function criticalRespiratoryRate(age) {
    const range = vitalRangesForAge(age);
    return range && finite(age) < 12 ? Math.ceil(range.rr[1] * 1.25) : 30;
  }

  // ----------------------------------------------------------- normalization --

  /** Validates the extended form section and returns one storable object. */
  function normalizeExtendedInputs(raw = {}, profile = {}) {
    const errors = [];
    const number = (field, min, max, decimals = 0) => {
      const parsed = parseOptionalNumber(raw[field], min, max, decimals);
      if (!parsed.ok) errors.push({ field, min, max });
      return parsed.value;
    };
    const heightCm = number("heightCm", 50, 250, 1);
    const weightKg = number("weightKg", 2, 400, 1);
    const heartRate = number("heartRate", 20, 250);
    const pefMeasured = number("pefMeasured", 30, 900);
    const fev1Percent = number("fev1Percent", 10, 180, 1);
    const fvcPercent = number("fvcPercent", 10, 180, 1);
    const ratioPercent = number("ratioPercent", 10, 100, 1);
    const act = scoreAct(raw.actAnswers);
    const cat = scoreCat(raw.catAnswers);
    if (act.status === "invalid" || act.status === "incomplete") errors.push({ field: "actAnswers" });
    if (cat.status === "invalid" || cat.status === "incomplete") errors.push({ field: "catAnswers" });

    const value = {
      version: VERSION,
      orthopnea: oneOf(raw.orthopnea, YES_NO_UNKNOWN),
      pnd: oneOf(raw.pnd, YES_NO_UNKNOWN),
      legEdema: oneOf(raw.legEdema, LEG_EDEMA),
      weightLoss: oneOf(raw.weightLoss, YES_NO_UNKNOWN),
      appetiteLoss: oneOf(raw.appetiteLoss, YES_NO_UNKNOWN),
      severeFatigue: oneOf(raw.severeFatigue, YES_NO_UNKNOWN),
      speechAbility: oneOf(raw.speechAbility, SPEECH),
      confusion: oneOf(raw.confusion, YES_NO_UNKNOWN),
      act: { status: act.status, score: act.score, band: act.band, items: act.items },
      cat: { status: cat.status, score: cat.score, band: cat.band, items: cat.items },
      heightCm,
      weightKg,
      bmi: computeBmi(heightCm, weightKg),
      heartRate,
      pef: assessPef(pefMeasured, { age: profile.age, sex: profile.sex, heightCm }),
      spirometry: interpretSpirometry({ fev1Percent, fvcPercent, ratioPercent })
    };
    return { isValid: errors.length === 0, errors, value };
  }

  /** Flattens a stored case into one view model. Absent values stay null. */
  function readCase(c = {}) {
    const a = c.assessment || {};
    const v = a.vitals || {};
    const s = a.symptoms || {};
    const smoking = a.exposures?.smokingHistory || c.smokingHistory || {};
    const ext = a.extended || c.respiratoryExtended || {};
    const critical = Array.isArray(c.criticalSymptoms) ? c.criticalSymptoms : [];
    const sexRaw = String(c.patientGender || c.gender || c.sex || "").toLowerCase();
    return {
      age: finite(c.calculatedAge ?? c.patientAge ?? c.age),
      sex: ["male", "ذكر"].includes(sexRaw) ? "male" : ["female", "أنثى"].includes(sexRaw) ? "female" : null,
      spo2: finite(c.oxygenLevel ?? c.o2 ?? v.oxygenLevel),
      respiratoryRate: finite(c.respiratoryRate ?? v.respiratoryRate),
      temperature: finite(c.temperature ?? v.temperature),
      heartRate: finite(ext.heartRate ?? c.heartRate),
      systolic: finite(c.systolic ?? c.systolicBp),
      diastolic: finite(c.diastolic ?? c.diastolicBp),
      urea: finite(c.ureaMmolL),
      mmrc: finite(c.mmrcGrade ?? s.mmrcGrade),
      dyspnea: s.breathingDifficulty === "yes" || finite(c.mmrcGrade ?? s.mmrcGrade) > 0,
      coughNature: c.coughNature || s.coughNature || null,
      coughSeverity: s.coughSeverity || null,
      coughDays: finite(c.coughDurationDays ?? s.coughDurationDays),
      sputum: c.sputumColor || s.sputumColor || null,
      durationDays: finite(s.durationDays),
      chestPain: c.chestPainKey || s.chestPain || "unknown",
      chestPainType: c.chestPainType || s.chestPainType || null,
      wheezing: c.wheezing || s.wheezing || "unknown",
      progression: c.symptomProgressionKey || s.symptomProgression || "unknown",
      asthmaCopd: c.asthmaCopdKey || s.asthmaCopd || "unknown",
      riskKeys: a.riskFactors?.keys || [],
      smokingStatus: smoking.cigaretteStatus || "unknown",
      packYears: finite(smoking.cigarettePackYears),
      tobaccoOther: smoking.shisha === "yes" || smoking.vaping === "yes",
      critical,
      ext
    };
  }

  // -------------------------------------------------------- severity support --

  /** GINA/BTS features. The worst feature present decides the grade (#158). */
  function gradeAsthmaExacerbation(f) {
    const relevant = f.riskKeys.includes("asthma") || f.asthmaCopd === "yes" || f.wheezing === "yes";
    if (!relevant) return { applicable: false, grade: null, features: [], missing: [] };
    const ext = f.ext || {};
    const pef = ext.pef?.percent ?? null;
    const features = [];
    const add = (grade, code) => features.push({ grade, code });
    if (ext.confusion === "yes") add(4, "confusion");
    if (ext.speechAbility === "unable") add(4, "cannot_speak");
    if (f.critical.includes("cyanosis")) add(4, "cyanosis");
    if (pef !== null && pef < 33) add(4, "pef_below_33");
    if (ext.speechAbility === "words") add(3, "speaks_words");
    const _ct = getClinicalThresholds();
    const _spo2Class = _ct ? _ct.classifySpo2(f.spo2) : null;
    if (_spo2Class && _spo2Class.isUrgent) add(3, "spo2_below_90");
    if (f.respiratoryRate !== null && f.respiratoryRate > criticalRespiratoryRate(f.age)) add(3, "respiratory_rate");
    if (f.heartRate !== null && f.heartRate > (f.age !== null && f.age < 6 ? 180 : 120)) add(3, "heart_rate");
    if (pef !== null && pef >= 33 && pef <= 50) add(3, "pef_33_50");
    if (ext.speechAbility === "phrases") add(2, "speaks_phrases");
    if (f.spo2 !== null && f.spo2 >= 90 && f.spo2 <= 95) add(2, "spo2_90_95");
    if (pef !== null && pef > 50 && pef < 80) add(2, "pef_51_79");
    const missing = [];
    if (!ext.speechAbility || ext.speechAbility === "unknown") missing.push("speechAbility");
    if (f.spo2 === null) missing.push("spo2");
    if (f.respiratoryRate === null) missing.push("respiratoryRate");
    const worst = features.reduce((m, x) => Math.max(m, x.grade), 0);
    // Do not call an attack "mild" when the deciding measurements are absent.
    const grade = worst >= 2 ? worst : missing.length ? null : 1;
    return {
      applicable: true,
      grade: grade === null ? "insufficient_data" : ["mild", "moderate", "severe", "life_threatening"][grade - 1],
      features: features.filter(x => x.grade === worst).map(x => x.code),
      missing,
      references: ["GINA", "BTS_SIGN"]
    };
  }

  /** CURB-65 from whatever is known; the score is a minimum while items are missing (#159). */
  function curb65(f) {
    const ext = f.ext || {};
    const items = {
      confusion: ext.confusion === "yes" ? 1 : ext.confusion === "no" ? 0 : null,
      urea: f.urea === null ? null : Number(f.urea > 7),
      respiratoryRate: f.respiratoryRate === null ? null : Number(f.respiratoryRate >= 30),
      bloodPressure: f.systolic === null && f.diastolic === null ? null : Number((f.systolic !== null && f.systolic < 90) || (f.diastolic !== null && f.diastolic <= 60)),
      age65: f.age === null ? null : Number(f.age >= 65)
    };
    const missing = Object.keys(items).filter(k => items[k] === null);
    const minimumScore = Object.values(items).reduce((sum, v) => sum + (v || 0), 0);
    return {
      applicable: f.age === null || f.age >= 18,
      items,
      missing,
      minimumScore,
      isComplete: missing.length === 0,
      band: minimumScore >= 3 ? "high" : minimumScore >= 1 ? "intermediate" : missing.length ? "cannot_exclude_risk" : "low",
      references: ["CURB65"]
    };
  }

  // ------------------------------------------------------- hybrid guardrails --

  const RED_FLAGS = Object.freeze({
    spo2_below_90: { tier: "urgent", ar: "نسبة الأكسجين أقل من 90%", en: "SpO2 below 90%" },
    spo2_90_92: { tier: "high", ar: "نسبة الأكسجين بين 90% و92%", en: "SpO2 between 90% and 92%" },
    critical_respiratory_rate: { tier: "urgent", ar: "سرعة تنفس حرجة بالنسبة للعمر", en: "Critical respiratory rate for age" },
    cyanosis: { tier: "urgent", ar: "زرقة الشفاه أو الأطراف", en: "Cyanosis" },
    acute_chest_pain: { tier: "urgent", ar: "ألم صدر حاد ومفاجئ", en: "Sudden acute chest pain" },
    hemoptysis: { tier: "urgent", ar: "خروج دم مع السعال", en: "Coughing up blood" },
    severe_dyspnea: { tier: "urgent", ar: "صعوبة تنفس بالغة", en: "Severe breathing difficulty" },
    cannot_speak: { tier: "urgent", ar: "عدم القدرة على إكمال جملة", en: "Unable to complete a sentence" },
    confusion: { tier: "urgent", ar: "ارتباك أو تشوش جديد", en: "New confusion" },
    pef_red_zone: { tier: "urgent", ar: "تدفق الزفير أقل من 50% من المتوقع", en: "Peak flow below 50% of predicted" },
    possible_clot_pattern: { tier: "urgent", ar: "تورم ساق واحدة مع ضيق نفس أو ألم صدر", en: "One-sided leg swelling with breathlessness or chest pain" },
    fluid_overload_pattern: { tier: "high", ar: "تورم الساقين أو ضيق نفس عند الاستلقاء", en: "Bilateral leg swelling or breathlessness lying flat" },
    constitutional_chronic_cough: { tier: "high", ar: "فقدان وزن أو شهية مع كحة مزمنة", en: "Weight or appetite loss with chronic cough" }
  });

  function detectRedFlags(f) {
    const ext = f.ext || {};
    const flags = [];
    const add = id => flags.push(id);
    const _ct = getClinicalThresholds();
    const _spo2Class = _ct ? _ct.classifySpo2(f.spo2) : null;
    if (_spo2Class && _spo2Class.isUrgent) add("spo2_below_90");
    else if (_spo2Class && _spo2Class.isHigh) add("spo2_90_92");
    if (f.respiratoryRate !== null && f.respiratoryRate >= criticalRespiratoryRate(f.age)) add("critical_respiratory_rate");
    if (f.critical.includes("cyanosis")) add("cyanosis");
    if (f.critical.includes("acuteChestPain")) add("acute_chest_pain");
    if (f.critical.includes("hemoptysis") || f.sputum === "blood_streaked") add("hemoptysis");
    if (f.critical.includes("severeDyspnea")) add("severe_dyspnea");
    if (ext.speechAbility === "words" || ext.speechAbility === "unable") add("cannot_speak");
    if (ext.confusion === "yes") add("confusion");
    if (ext.pef?.zone === "red") add("pef_red_zone");
    if (ext.legEdema === "one_leg" && (f.dyspnea || f.chestPain === "yes")) add("possible_clot_pattern");
    if ((ext.legEdema === "both_legs" && f.dyspnea) || ext.orthopnea === "yes" || ext.pnd === "yes") add("fluid_overload_pattern");
    if ((ext.weightLoss === "yes" || ext.appetiteLoss === "yes") && f.coughDays !== null && f.coughDays > 56) add("constitutional_chronic_cough");
    return flags.map(id => ({ id, ...RED_FLAGS[id] }));
  }

  /** Final tier = the most severe of rules and red flags. Unvalidated ML model output is excluded until clinically approved. */
  function combineTiers({ modelTier = null, rulesTier = null, redFlags = [] } = {}) {
    const _ct = getClinicalThresholds();
    const mlApproved = Boolean(_ct && typeof _ct.isModuleClinicallyApproved === "function" && _ct.isModuleClinicallyApproved("respiratoryMlModel"));
    const effectiveModelTier = mlApproved ? modelTier : null;
    const modelExcluded = Boolean(modelTier && !mlApproved);
    const candidates = [effectiveModelTier, rulesTier, ...redFlags.map(x => x.tier)].filter(t => TIERS.includes(t));
    if (!candidates.length) {
      return {
        tier: "high",
        raisedByGuardrail: false,
        reason: "no_usable_input",
        modelUsedInPriority: mlApproved && Boolean(modelTier),
        modelExcluded,
        modelStatus: mlApproved ? "approved" : "experimental_synthetic_only"
      };
    }
    const rank = t => TIERS.indexOf(t);
    const tier = candidates.reduce((a, b) => (rank(b) > rank(a) ? b : a));
    const base = [effectiveModelTier, rulesTier].filter(t => TIERS.includes(t)).reduce((m, t) => Math.max(m, rank(t)), -1);
    return {
      tier,
      raisedByGuardrail: rank(tier) > base,
      reason: rank(tier) > base ? "red_flag" : "score",
      modelUsedInPriority: mlApproved && Boolean(modelTier),
      modelExcluded,
      modelStatus: mlApproved ? "approved" : "experimental_synthetic_only"
    };
  }

  // --------------------------------------------- completeness and uncertainty --

  const COMPLETENESS_FIELDS = Object.freeze([
    ["spo2", 3], ["respiratoryRate", 2], ["temperature", 2], ["mmrc", 2], ["coughNature", 1], ["durationDays", 1],
    ["chestPain", 1], ["wheezing", 1], ["progression", 1], ["asthmaCopd", 1], ["age", 1], ["sex", 1], ["smokingStatus", 1],
    ["heartRate", 1], ["ext.orthopnea", 1], ["ext.legEdema", 1], ["ext.weightLoss", 1], ["ext.speechAbility", 1], ["ext.confusion", 1], ["ext.bmi", 1]
  ]);

  function completeness(f) {
    let total = 0;
    let known = 0;
    const missing = [];
    COMPLETENESS_FIELDS.forEach(([path, weight]) => {
      const value = path.split(".").reduce((o, k) => (o ? o[k] : undefined), f);
      total += weight;
      if (value === null || value === undefined || value === "" || value === "unknown") missing.push(path.replace("ext.", ""));
      else known += weight;
    });
    return { percent: Math.round((known / total) * 100), missing };
  }

  /** Lowers confidence for each missing influential measurement; never raises it (#147). */
  function adjustConfidence(confidence, f) {
    const base = finite(confidence);
    if (base === null) return { confidence: null, original: null, reductions: [] };
    const penalties = [["spo2", 0.7], ["respiratoryRate", 0.9], ["temperature", 0.9], ["age", 0.9]];
    const reductions = penalties.filter(([key]) => f[key] === null).map(([field, factor]) => ({ field, factor }));
    const adjusted = reductions.reduce((c, r) => c * r.factor, base);
    return { confidence: Math.round(adjusted * 1000) / 1000, original: base, reductions };
  }

  // ------------------------------------------------------------------ trends --

  function submittedAt(c) {
    const t = c?.submittedAt ?? c?.createdAt;
    if (t && typeof t.toMillis === "function") return t.toMillis();
    if (t && typeof t.seconds === "number") return t.seconds * 1000;
    const parsed = typeof t === "number" ? t : Date.parse(t);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  /** Compares two assessments. A single worsening measure outweighs improvements (#148). */
  function compareTrend(currentCase, previousCase) {
    if (!previousCase) return { trend: "no_previous", changes: [] };
    const now = readCase(currentCase);
    const before = readCase(previousCase);
    const changes = [];
    const push = (field, from, to, threshold, higherIsWorse) => {
      if (from === null || to === null || from === undefined || to === undefined) return;
      const delta = Math.round((to - from) * 10) / 10;
      const direction = Math.abs(delta) < threshold ? "stable" : (delta > 0) === higherIsWorse ? "worsening" : "improving";
      changes.push({ field, from, to, delta, direction });
    };
    push("spo2", before.spo2, now.spo2, 2, false);
    push("respiratoryRate", before.respiratoryRate, now.respiratoryRate, 3, true);
    push("temperature", before.temperature, now.temperature, 0.5, true);
    push("mmrc", before.mmrc, now.mmrc, 1, true);
    push("act", before.ext.act?.score ?? null, now.ext.act?.score ?? null, 3, false);
    push("cat", before.ext.cat?.score ?? null, now.ext.cat?.score ?? null, 2, true);
    push("pefPercent", before.ext.pef?.percent ?? null, now.ext.pef?.percent ?? null, 10, false);
    if (!changes.length) return { trend: "not_comparable", changes };
    const trend = changes.some(x => x.direction === "worsening") ? "worsening" : changes.some(x => x.direction === "improving") ? "improving" : "stable";
    return { trend, changes };
  }

  /** Most recent assessments for the same patient before this one (#226). */
  function previousAssessments(currentCase, allCases, limit = 3) {
    const pid = currentCase?.patientId || currentCase?.patientUid;
    if (!pid) return [];
    const at = submittedAt(currentCase);
    return (allCases || [])
      .filter(c => c && c.id !== currentCase.id && (c.patientId || c.patientUid) === pid && c.status !== "draft" && submittedAt(c) > 0 && submittedAt(c) < at)
      .sort((x, y) => submittedAt(y) - submittedAt(x))
      .slice(0, limit)
      .map(c => ({ id: c.id, at: submittedAt(c), spo2: readCase(c).spo2, respiratoryRate: readCase(c).respiratoryRate, source: c }));
  }

  // ----------------------------------------------------------------- summary --

  /** One English clinical paragraph. States only recorded facts (#149). */
  function clinicalSummary(f) {
    const ext = f.ext || {};
    const who = [f.age === null ? "Patient (age not recorded)" : `${f.age}yo`, f.sex, f.smokingStatus === "current" ? "current smoker" : f.smokingStatus === "former" ? "ex-smoker" : null].filter(Boolean).join(" ");
    const complaints = [];
    if (f.coughNature && f.coughNature !== "none") {
      complaints.push(`${f.coughDays ? `${f.coughDays}-day ` : ""}${f.coughNature} cough${f.sputum ? ` (${f.sputum.replace(/_/g, " ")} sputum)` : ""}`);
    }
    if (f.mmrc > 0) complaints.push(`dyspnea mMRC ${f.mmrc}`);
    if (f.wheezing === "yes") complaints.push("wheeze");
    if (f.chestPain === "yes") complaints.push(`${f.chestPainType && f.chestPainType !== "other_unknown" ? `${f.chestPainType} ` : ""}chest pain`);
    if (ext.orthopnea === "yes") complaints.push("orthopnea");
    if (ext.pnd === "yes") complaints.push("paroxysmal nocturnal dyspnea");
    if (ext.legEdema === "one_leg") complaints.push("unilateral leg edema");
    if (ext.legEdema === "both_legs") complaints.push("bilateral leg edema");
    if (ext.weightLoss === "yes") complaints.push("unintentional weight loss");
    if (ext.confusion === "yes") complaints.push("new confusion");
    const vitals = [
      f.spo2 === null ? "SpO2 not measured" : `SpO2 ${f.spo2}%`,
      f.respiratoryRate === null ? "RR not measured" : `RR ${f.respiratoryRate}/min`,
      f.temperature === null ? "temperature not measured" : `T ${f.temperature}°C`,
      f.heartRate === null ? null : `HR ${f.heartRate}/min`
    ].filter(Boolean);
    const scores = [
      ext.act?.score != null ? `ACT ${ext.act.score}/25` : null,
      ext.cat?.score != null ? `CAT ${ext.cat.score}/40` : null,
      ext.pef?.percent != null ? `PEF ${ext.pef.percent}% predicted` : null,
      ext.spirometry?.fev1Percent != null ? `prior FEV1 ${ext.spirometry.fev1Percent}% predicted` : null,
      f.packYears ? `${f.packYears} pack-years` : null,
      ext.bmi ? `BMI ${ext.bmi.value}` : null
    ].filter(Boolean);
    return `${who} presenting with ${complaints.length ? complaints.join(", ") : "no recorded respiratory complaint"}. ${vitals.join(", ")}.${scores.length ? ` ${scores.join(", ")}.` : ""}${f.progression !== "unknown" ? ` Symptoms ${f.progression}.` : ""} Patient-reported; requires clinician verification.`;
  }

  // --------------------------------------------------------- recommendations --

  const TEMPLATES = Object.freeze({
    normal: {
      ar: ["الراحة وشرب السوائل الدافئة.", "متابعة الأعراض يومياً وإعادة التقييم إذا لم تتحسن خلال 3 أيام.", "طلب الرعاية العاجلة عند ضيق نفس شديد أو ألم صدر أو زرقة."],
      en: ["Rest and drink warm fluids.", "Monitor symptoms daily and reassess if there is no improvement within 3 days.", "Seek urgent care for severe breathlessness, chest pain or blue lips."],
      references: ["GINA"]
    },
    high: {
      ar: ["مراجعة طبيب صدر خلال 24 ساعة.", "قياس الأكسجين في وضع الراحة مرتين يومياً إن توفر الجهاز.", "التوجه للطوارئ إذا انخفض الأكسجين عن 92% أو زادت صعوبة التنفس."],
      en: ["See a chest physician within 24 hours.", "Measure resting SpO2 twice daily if a device is available.", "Go to the emergency department if SpO2 falls below 92% or breathing worsens."],
      references: ["GINA", "GOLD"]
    },
    urgent: {
      ar: ["التوجه لأقرب طوارئ الآن أو الاتصال بالإسعاف 123.", "عدم القيادة أو البقاء بمفردك.", "اصطحاب الأدوية الحالية والتقارير السابقة."],
      en: ["Go to the nearest emergency department now or call an ambulance on 123.", "Do not drive or stay alone.", "Take current medicines and previous reports with you."],
      references: ["GINA", "BTS_SIGN"]
    },
    smoking: {
      ar: "الإقلاع عن التدخين بكل أنواعه (السجائر والشيشة والفيب) هو أهم خطوة لتحسن الصدر. اطلب من طبيبك خطة إقلاع مناسبة لك.",
      en: "Stopping all smoking (cigarettes, shisha and vaping) is the most effective step for your lungs. Ask your doctor for a cessation plan.",
      references: ["WHO_TOBACCO", "GOLD"]
    }
  });

  function recommendSpecialty(f, tier) {
    const ext = f.ext || {};
    if (tier === "urgent") return { id: "emergency", ar: "طوارئ", en: "Emergency medicine" };
    if (ext.legEdema === "both_legs" || ext.orthopnea === "yes" || ext.pnd === "yes") return { id: "internal_medicine", ar: "باطنة عامة وقلب", en: "Internal medicine / cardiology" };
    if (f.asthmaCopd === "yes" || f.wheezing === "yes" || f.mmrc >= 1 || f.coughDays > 21 || f.spo2 !== null && f.spo2 < 95 || ext.weightLoss === "yes") return { id: "pulmonology", ar: "أمراض صدرية وحساسية", en: "Pulmonology and allergy" };
    if (f.durationDays !== null && f.durationDays <= 21 && f.coughNature === "none") return { id: "ent", ar: "أنف وأذن وحنجرة", en: "ENT" };
    return { id: "internal_medicine", ar: "باطنة عامة", en: "Internal medicine" };
  }

  /** Draft for the doctor to edit or approve. Contains no drug names or doses. */
  function draftRecommendations(f, tier) {
    const template = TEMPLATES[tier] || TEMPLATES.high;
    const ar = template.ar.slice();
    const en = template.en.slice();
    const references = template.references.slice();
    const symptomatic = f.dyspnea || f.wheezing === "yes" || (f.coughNature && f.coughNature !== "none");
    if ((f.smokingStatus === "current" || f.tobaccoOther) && symptomatic) {
      ar.push(TEMPLATES.smoking.ar);
      en.push(TEMPLATES.smoking.en);
      TEMPLATES.smoking.references.forEach(r => references.includes(r) || references.push(r));
    }
    const specialty = recommendSpecialty(f, tier);
    ar.push(`التخصص المقترح للمتابعة: ${specialty.ar}.`);
    en.push(`Suggested specialty for follow-up: ${specialty.en}.`);
    return { ar, en, specialty, references: references.map(id => REFERENCES[id]), status: "draft_requires_doctor_approval" };
  }

  // ----------------------------------------------------- prescription filter --

  const DRUG_NAMES = /\b(amoxicillin|clavulan\w*|augmentin|azithromycin|zithromax|clarithromycin|levofloxacin|ciprofloxacin|moxifloxacin|doxycycline|ceftriaxone|cef\w{4,}|penicillin|prednis\w+|dexamethasone|hydrocortisone|salbutamol|albuterol|ventolin|budesonide|formoterol|symbicort|montelukast|theophylline|ipratropium|tiotropium|paracetamol|acetaminophen|ibuprofen|levodropropizine|acetylcysteine|codeine)\b|أموكسيسيلين|أوجمنتين|أزيثرومايسين|كلاريثرومايسين|ليفوفلوكساسين|سيبروفلوكساسين|دوكسيسيكلين|سيفترياكسون|بنسلين|بريدنيزولون|ديكساميثازون|سالبوتامول|فنتولين|فينتولين|بوديزونيد|مونتيلوكاست|ثيوفيلين|باراسيتامول|إيبوبروفين|كودايين/i;
  const DOSES = /\d+(?:\.\d+)?\s*(?:mg|mcg|µg|ml|iu|مجم|ملجم|ملغ|مل|ميكروجرام)(?![\p{L}])|\d+\s*(?:puffs?|tablets?|capsules?|بخ\S*|قرص|أقراص|كبسول\S*)/iu;

  /** Automated text must not name a medicine or a dose (#170). */
  function containsPrescription(text) {
    const value = normalizeDigits(text);
    return DRUG_NAMES.test(value) || DOSES.test(value);
  }

  function filterAutomatedText(lines) {
    const blocked = [];
    const safe = (Array.isArray(lines) ? lines : [lines]).filter(line => {
      if (!containsPrescription(line)) return true;
      blocked.push(line);
      return false;
    });
    return { safe, blocked };
  }

  // -------------------------------------------------------- patient messages --

  const PATIENT_MESSAGES = Object.freeze({
    normal: { color: "green", ar: "إجاباتك لا تُظهر علامات خطر عاجلة الآن. سيراجع الطبيب حالتك، وأخبرنا إذا تغيرت الأعراض.", en: "Your answers do not show urgent warning signs right now. A doctor will review your case; tell us if anything changes." },
    high: { color: "yellow", ar: "حالتك تحتاج متابعة قريبة من الطبيب. لا داعي للقلق، لكن لا تؤجل المراجعة، واطلب الطوارئ إذا زاد ضيق التنفس.", en: "Your case needs prompt review by a doctor. Please do not delay it, and seek emergency care if breathing gets harder." },
    urgent: { color: "red", ar: "إجاباتك تتضمن علامة خطر. توجه لأقرب طوارئ الآن أو اتصل بالإسعاف 123، ولا تنتظر رد التطبيق.", en: "Your answers include a warning sign. Go to the nearest emergency department now or call 123. Do not wait for the app." }
  });

  const STATISTICAL_TERMS = /\b(f1(?:-?score)?|log-?odds|threshold|auc|auroc|roc|sensitivity|specificity|precision|recall|shap|logit|p-?value|confusion matrix)\b/i;

  /** Statistical vocabulary belongs to doctor and admin screens only (#161). */
  function isPatientSafeText(text) {
    return !STATISTICAL_TERMS.test(String(text || ""));
  }

  // -------------------------------------------------------- quick check-in --

  const CHECKIN_KEYS = Object.freeze(["breathing", "cough", "fever", "sleep", "planFollowed"]);

  /** Five questions for patients already under a plan (#173). */
  function evaluateCheckIn(answers = {}) {
    const missing = CHECKIN_KEYS.filter(k => !["better", "same", "worse", "yes", "no"].includes(answers[k]));
    if (missing.length) return { ok: false, missing };
    const worse = ["breathing", "cough", "fever", "sleep"].filter(k => answers[k] === "worse");
    const better = ["breathing", "cough", "fever", "sleep"].filter(k => answers[k] === "better");
    const trend = worse.length ? "worsening" : better.length >= 2 ? "improving" : "stable";
    return { ok: true, trend, needsFullAssessment: answers.breathing === "worse" || worse.length >= 2, worse, planFollowed: answers.planFollowed === "yes" };
  }

  // -------------------------------------------------------------- waiting SLA --

  const SLA_LIMIT_MINUTES = 120;
  function waitingInfo(submittedMs, nowMs = Date.now()) {
    const t = finite(submittedMs);
    if (t === null || t <= 0) return { minutes: null, breached: false };
    const minutes = Math.max(0, Math.floor((nowMs - t) / 60000));
    return { minutes, breached: minutes >= SLA_LIMIT_MINUTES };
  }

  /** Red first, then yellow, then green; longest wait first inside each colour (#211). */
  function sortTriageQueue(cases) {
    const rank = c => {
      const tier = combineTiers({ rulesTier: c.priority === "routine" ? "normal" : c.priority, redFlags: detectRedFlags(readCase(c)) }).tier;
      return TIERS.indexOf(tier);
    };
    return cases.slice().sort((a, b) => rank(b) - rank(a) || submittedAt(a) - submittedAt(b));
  }

  // -------------------------------------------------------- patient document --

  const SERVER_OWNED_KEYS = Object.freeze(["doctorNotes", "clinicalImpression", "officialDiagnosis", "approvedAt", "assignedDoctorId", "assignedDoctorName", "doctorIdentity", "approvingDoctorId", "approvingDoctorEmail", "doctorSignature"]);

  /**
   * firestore.rules refuses a patient document that contains any server-owned
   * key, even with a null value. The chosen doctor is sent as a request; the
   * backend performs the real assignment.
   */
  function prepareCaseForPatientCreate(caseData) {
    const out = { ...caseData };
    if (out.assignedDoctorId) {
      out.requestedDoctorId = out.assignedDoctorId;
      out.requestedDoctorName = out.assignedDoctorName || null;
    }
    SERVER_OWNED_KEYS.forEach(key => delete out[key]);
    ["oxygenLevel", "o2"].forEach(key => { if (out[key] === null || out[key] === undefined) delete out[key]; });
    if (out.status === "assigned") out.status = "triaged";
    if (Array.isArray(out.statusHistory)) out.statusHistory = out.statusHistory.filter(x => x.status !== "assigned");
    return out;
  }

  // ------------------------------------------------------------- doctor view --

  /** Everything the doctor panel needs, computed once from the stored case. */
  function analyzeCase(c, allCases = []) {
    const f = readCase(c);
    const redFlags = detectRedFlags(f);
    const rulesTier = c.priority === "routine" ? "normal" : c.priority;
    const model = c.mlAssessment || null;
    const hybrid = combineTiers({ modelTier: model?.tier ?? null, rulesTier, redFlags });
    const history = previousAssessments(c, allCases);
    const ranges = vitalRangesForAge(f.age);
    return {
      features: f,
      redFlags,
      hybrid,
      modelExperimental: !hybrid.modelUsedInPriority,
      modelNotice: {
        ar: "تجريبي فقط — متدرب على 160 سجل بيانات صناعية (23 للاختبار) بدون مرضى حقيقيين. لا يؤثر على أولوية الحالة.",
        en: "Experimental only — trained on 160 synthetic records (23 test), no real patients. Excluded from case priority."
      },
      ranges,
      vitals: {
        respiratoryRate: classifyVital(f.respiratoryRate, ranges?.rr),
        heartRate: classifyVital(f.heartRate, ranges?.hr)
      },
      missingVitals: ["spo2", "respiratoryRate", "temperature"].filter(k => f[k] === null),
      asthma: gradeAsthmaExacerbation(f),
      curb65: curb65(f),
      completeness: completeness(f),
      confidence: adjustConfidence(model?.confidence ?? null, f),
      history,
      trend: compareTrend(c, history[0]?.source || null),
      summary: clinicalSummary(f),
      recommendations: draftRecommendations(f, hybrid.tier)
    };
  }

  return Object.freeze({
    VERSION, TIERS, LEG_EDEMA, SPEECH, REFERENCES, RED_FLAGS, PATIENT_MESSAGES, CHECKIN_KEYS, SLA_LIMIT_MINUTES, TEMPLATES,
    normalizeDigits, parseOptionalNumber, normalizeTemperature, computeBmi, scoreAct, scoreCat, isCatEligible,
    predictedPef, assessPef, interpretSpirometry, vitalRangesForAge, classifyVital, criticalRespiratoryRate,
    normalizeExtendedInputs, readCase, gradeAsthmaExacerbation, curb65, detectRedFlags, combineTiers, completeness,
    adjustConfidence, submittedAt, compareTrend, previousAssessments, clinicalSummary, recommendSpecialty,
    draftRecommendations, containsPrescription, filterAutomatedText, isPatientSafeText, evaluateCheckIn,
    waitingInfo, sortTriageQueue, prepareCaseForPatientCreate, analyzeCase
  });
});
