/**
 * Health Vibe AI - Specialty modules (#923-#958, #967-#970, #975-#978, #986-#988)
 *
 * Every module extends BaseDiseaseModule (#178), so all of them share its safety
 * rules: a missing value stays null, nothing lowers a red flag, and every result
 * waits for a doctor. Scores are published ones; none of them was trained or
 * validated on this platform's patients, and each result says where it comes from.
 * See docs/architecture/SPECIALTY_MODULES.md.
 */
(function (root, factory) {
  const base = typeof module !== "undefined" && module.exports
    ? require("../disease/base-disease-module") : root.HealthVibes;
  const api = factory(base.BaseDiseaseModule);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) {
    root.HealthVibes = root.HealthVibes || {};
    root.HealthVibes.Expansion = Object.assign(root.HealthVibes.Expansion || {}, api);
  }
})(typeof window !== "undefined" ? window : null, function (BaseDiseaseModule) {
  "use strict";

  // ── Field helpers ─────────────────────────────────────────────────────────
  const num = (k, ar, en, min, max, unit = "", extra = {}) => ({ k, ar, en, type: "number", min, max, unit, ...extra });
  const yn = (k, ar, en, extra = {}) => ({ k, ar, en, type: "bool", ...extra });
  const text = (k, ar, en, max = 600, extra = {}) => ({ k, ar, en, type: "text", max, ...extra });
  const pick = (k, ar, en, options, extra = {}) => ({ k, ar, en, type: "select", options, ...extra });
  const date = (k, ar, en, extra = {}) => ({ k, ar, en, type: "date", ...extra });
  const REQ = { req: true };

  const SEX = pick("sex", "النوع", "Sex", [["male", "ذكر", "Male"], ["female", "أنثى", "Female"]], REQ);
  const AGE = num("age", "السن", "Age", 18, 110, "سنة / years", REQ);
  const HEIGHT = num("heightCm", "الطول", "Height", 100, 230, "cm", REQ);
  const WEIGHT = num("weightKg", "الوزن", "Weight", 25, 350, "kg", REQ);
  const SBP = num("sbp", "الضغط الانقباضي", "Systolic blood pressure", 60, 280, "mmHg", REQ);
  const EMERGENCY = [
    yn("chestPain", "ألم في الصدر دلوقتي", "Chest pain now"),
    yn("severeBreathless", "ضيق نفس شديد أو مفاجئ", "Severe or sudden breathlessness"),
    yn("fainting", "إغماء أو لخبطة في الوعي", "Fainting or confusion")
  ];

  /** Validates raw form values. Anything empty or "unknown" becomes null, never a normal value. */
  function readFields(fields, raw) {
    const values = {};
    const errors = [];
    fields.forEach(f => {
      let v = raw ? raw[f.k] : null;
      if (typeof v === "string") v = v.trim();
      if (v === undefined || v === null || v === "" || v === "unknown") {
        values[f.k] = null;
        if (f.req) errors.push({ k: f.k, code: "required" });
        return;
      }
      if (f.type === "number") {
        const n = Number(v);
        if (!Number.isFinite(n) || n < f.min || n > f.max) { values[f.k] = null; errors.push({ k: f.k, code: "range" }); return; }
        values[f.k] = n;
      } else if (f.type === "bool") {
        values[f.k] = v === true || v === "yes" ? true : v === false || v === "no" ? false : null;
      } else if (f.type === "select") {
        const ok = f.options.some(o => o[0] === v);
        values[f.k] = ok ? v : null;
        if (!ok) errors.push({ k: f.k, code: "option" });
      } else if (f.type === "date") {
        const ok = /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
        values[f.k] = ok ? v : null;
        if (!ok) errors.push({ k: f.k, code: "date" });
      } else {
        values[f.k] = String(v).slice(0, f.max);
      }
    });
    return { values, errors };
  }

  // ── Published scores ──────────────────────────────────────────────────────
  const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
  const bmiOf = (kg, cm) => (kg && cm ? round(kg / (cm / 100) ** 2) : null);
  const allKnown = (...v) => v.every(x => x !== null && x !== undefined);

  /** Framingham 2008 general CVD risk, office (BMI) model. Ages 30-74, no known CVD. */
  function framinghamOffice({ sex, age, bmi, sbp, treated, smoker, diabetes }) {
    if (!allKnown(sex, age, bmi, sbp, treated, smoker, diabetes) || age < 30 || age > 74) return null;
    const c = sex === "male"
      ? { age: 3.11296, bmi: 0.79277, un: 1.85508, tr: 1.92672, sm: 0.70953, dm: 0.5316, mean: 23.9388, s0: 0.88431 }
      : { age: 2.72107, bmi: 0.51125, un: 2.81291, tr: 2.88267, sm: 0.61868, dm: 0.77763, mean: 26.0145, s0: 0.94833 };
    const sum = Math.log(age) * c.age + Math.log(bmi) * c.bmi + Math.log(sbp) * (treated ? c.tr : c.un)
      + (smoker ? c.sm : 0) + (diabetes ? c.dm : 0);
    return round((1 - c.s0 ** Math.exp(sum - c.mean)) * 100, 2);
  }

  /** ACC/AHA 2013 pooled cohort equations ("white/other" coefficients). Ages 40-79, no known ASCVD. */
  function pooledCohort({ sex, age, totalChol, hdl, sbp, treated, smoker, diabetes }) {
    if (!allKnown(sex, age, totalChol, hdl, sbp, treated, smoker, diabetes) || age < 40 || age > 79) return null;
    const la = Math.log(age), lt = Math.log(totalChol), lh = Math.log(hdl), ls = Math.log(sbp);
    const f = sex === "female";
    const sum = f
      ? -29.799 * la + 4.884 * la * la + 13.54 * lt - 3.114 * la * lt - 13.578 * lh + 3.149 * la * lh
        + (treated ? 2.019 : 1.957) * ls + (smoker ? 7.574 - 1.665 * la : 0) + (diabetes ? 0.661 : 0)
      : 12.344 * la + 11.853 * lt - 2.664 * la * lt - 7.99 * lh + 1.769 * la * lh
        + (treated ? 1.797 : 1.764) * ls + (smoker ? 7.837 - 1.795 * la : 0) + (diabetes ? 0.658 : 0);
    return round((1 - (f ? 0.9665 : 0.9144) ** Math.exp(sum - (f ? -29.18 : 61.18))) * 100, 2);
  }

  /** Friedewald estimate (mg/dL). Not valid from 400 mg/dL triglycerides up. */
  function friedewaldLdl(totalChol, hdl, triglycerides) {
    if (!allKnown(totalChol, hdl, triglycerides) || triglycerides >= 400) return null;
    return round(totalChol - hdl - triglycerides / 5, 0);
  }

  /** NCEP ATP III categories (mg/dL). */
  const LIPID_BANDS = {
    totalChol: [[200, "ok", "مرغوب", "Desirable"], [240, "warn", "على الحد", "Borderline high"], [Infinity, "bad", "مرتفع", "High"]],
    ldl: [[100, "ok", "مثالي", "Optimal"], [130, "ok", "قريب من المثالي", "Near optimal"], [160, "warn", "على الحد", "Borderline high"], [190, "bad", "مرتفع", "High"], [Infinity, "bad", "مرتفع جدًا", "Very high"]],
    hdl: [[40, "bad", "منخفض", "Low"], [60, "ok", "مقبول", "Acceptable"], [Infinity, "ok", "مرتفع (مفيد)", "High (protective)"]],
    triglycerides: [[150, "ok", "طبيعي", "Normal"], [200, "warn", "على الحد", "Borderline high"], [500, "bad", "مرتفع", "High"], [Infinity, "bad", "مرتفع جدًا", "Very high"]]
  };
  function lipidBand(kind, value) {
    if (value === null || value === undefined) return null;
    const b = LIPID_BANDS[kind].find(x => value < x[0]);
    return { tone: b[1], ar: b[2], en: b[3] };
  }

  /** Harmonised 2009 metabolic syndrome criteria; waist cut-offs for Middle East populations. */
  function metabolicSyndrome(v) {
    const either = (a, b) => (a === true || b === true ? true : a === null || b === null ? null : false);
    const over = (x, limit) => (x === null ? null : x >= limit);
    const items = [
      v.waistCm === null || v.sex === null ? null : v.waistCm >= (v.sex === "male" ? 94 : 80),
      either(over(v.triglycerides, 150), v.lipidMed),
      v.hdl === null || v.sex === null ? null : v.hdl < (v.sex === "male" ? 40 : 50),
      either(either(over(v.sbp, 130), over(v.dbp, 85)), v.bpMed),
      either(over(v.fastingGlucose, 100), v.diabetesMed)
    ];
    const met = items.filter(x => x === true).length;
    const unknown = items.filter(x => x === null).length;
    return { met, unknown, present: met >= 3 ? true : met + unknown < 3 ? false : null };
  }

  /** STOP-BANG: 0-2 low, 3-4 intermediate, 5-8 high. */
  function stopBang(v) {
    const items = [v.snoring, v.tired, v.apnoea, v.bpMed === true || (v.sbp !== null && v.sbp >= 140) ? true : v.bpMed,
      v.bmi === null ? null : v.bmi > 35, v.age === null ? null : v.age > 50,
      v.neckCm === null || v.sex === null ? null : v.neckCm >= (v.sex === "male" ? 43 : 41),
      v.sex === null ? null : v.sex === "male"];
    const score = items.filter(x => x === true).length;
    const unknown = items.filter(x => x === null).length;
    return { score, unknown, band: score >= 5 ? "high" : score >= 3 ? "intermediate" : unknown ? null : "low" };
  }

  const points = (v, table) => {
    let score = 0, unknown = 0;
    table.forEach(([k, p]) => { if (v[k] === true) score += p; else if (v[k] === null || v[k] === undefined) unknown += 1; });
    return { score: round(score, 1), unknown };
  };
  const WELLS_DVT = [["activeCancer", 1], ["legImmobilised", 1], ["bedriddenSurgery", 1], ["veinTenderness", 1], ["wholeLegSwollen", 1],
    ["calfSwelling", 1], ["pittingOedema", 1], ["collateralVeins", 1], ["previousVte", 1], ["otherDiagnosisDvt", -2]];
  const WELLS_PE = [["dvtSigns", 3], ["peMostLikely", 3], ["hrOver100", 1.5], ["bedriddenSurgery", 1.5], ["previousVte", 1.5], ["haemoptysis", 1], ["activeCancer", 1]];
  const CAPRINI = [["minorSurgery", 1], ["majorSurgery", 2], ["swollenLegsNow", 1], ["varicoseVeins", 1], ["obesityBmi25", 1], ["pregnantPostpartum", 1],
    ["hormones", 1], ["sepsisPneumonia", 1], ["copd", 1], ["heartAttackFailure", 1], ["inflammatoryBowel", 1], ["bedRest", 1], ["activeCancer", 2],
    ["bedOver72h", 2], ["castLastMonth", 2], ["centralLine", 2], ["previousVte", 3], ["familyVte", 3], ["thrombophilia", 3], ["strokeLastMonth", 5], ["hipKneeFracture", 5], ["multipleTrauma", 5]];
  function caprini(v) {
    const r = points(v, CAPRINI);
    if (v.age !== null) r.score += v.age >= 75 ? 3 : v.age >= 61 ? 2 : v.age >= 41 ? 1 : 0; else r.unknown += 1;
    return { ...r, band: r.score >= 5 ? "high" : r.score >= 3 ? "moderate" : r.score >= 1 ? "low" : "very_low" };
  }

  /** GAP index for IPF. dlco: percent predicted, or "cannot" when the test could not be done. */
  function gapIndex({ sex, age, fvcPct, dlcoPct, dlcoCannot }) {
    if (!allKnown(sex, age, fvcPct) || (dlcoPct === null && dlcoCannot !== true)) return null;
    const score = (sex === "male" ? 1 : 0) + (age > 65 ? 2 : age > 60 ? 1 : 0) + (fvcPct < 50 ? 2 : fvcPct <= 75 ? 1 : 0)
      + (dlcoCannot === true ? 3 : dlcoPct <= 35 ? 2 : dlcoPct <= 55 ? 1 : 0);
    return { score, stage: score <= 3 ? "I" : score <= 5 ? "II" : "III" };
  }

  /** Mifflin-St Jeor resting energy (kcal/day). */
  function restingEnergy({ sex, age, heightCm, weightKg }) {
    if (!allKnown(sex, age, heightCm, weightKg)) return null;
    return Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + (sex === "male" ? 5 : -161));
  }

  const flag = (code, ar, en, tier = "urgent") => ({ code, tier, ar, en });
  const RISK_NOTE = { ok: ["منخفض", "Low"], warn: ["متوسط", "Intermediate"], bad: ["مرتفع", "High"], "": ["", ""] };
  const riskMetric = m => ({ ...m, noteAr: RISK_NOTE[m.tone][0], noteEn: RISK_NOTE[m.tone][1] });
  const metric = (ar, en, value, unit = "", tone = "") => ({ ar, en, value, unit, tone });

  /**
   * Shared behaviour: declarative fields, the emergency questions, and a draft of
   * metrics for the doctor. Subclasses implement measure() and level().
   */
  class SpecialtyModule extends BaseDiseaseModule {
    constructor(meta) {
      super({ id: meta.id, nameAr: meta.ar, nameEn: meta.en, version: "1.0.0" });
      Object.assign(this, { icon: meta.icon, group: meta.group, tasks: meta.tasks, specialty: meta.specialty, sources: meta.sources || [], limits: meta.limits || null });
      this.fields = [...(meta.noEmergency ? [] : EMERGENCY), ...meta.fields];
      this.reviewFields = meta.reviewFields || [];
    }
    readFeatures(record) { return readFields(this.fields, record).values; }
    validate(record) { return readFields(this.fields, record); }
    detectRedFlags(f) {
      const flags = [];
      if (f.chestPain === true) flags.push(flag("CHEST_PAIN", "ألم في الصدر دلوقتي", "Chest pain now"));
      if (f.severeBreathless === true) flags.push(flag("SEVERE_BREATHLESSNESS", "ضيق نفس شديد أو مفاجئ", "Severe or sudden breathlessness"));
      if (f.fainting === true) flags.push(flag("FAINTING_CONFUSION", "إغماء أو لخبطة في الوعي", "Fainting or confusion"));
      return flags.concat(this.moduleFlags(f));
    }
    moduleFlags() { return []; }
    measure() { return []; }
    level() { return null; }
    grade(f) { return this.level(f); }
    recommend(f) { return this.measure(f); }
    /** Metrics after the doctor filled in the review fields. */
    finalMetrics(record, review) { return this.measure(this.readFeatures(record), review || {}); }
    /** What the assigned doctor sees. The patient only gets it after approval. */
    draft(record) {
      const r = this.assess(record);
      return { module: r.module, version: r.version, tier: r.tier, insufficientData: r.insufficientData, redFlags: r.redFlags, metrics: r.recommendations, sources: this.sources, limits: this.limits };
    }
  }

  // ── #923-#926 Cardiovascular risk in hypertension ─────────────────────────
  class CardioRiskModule extends SpecialtyModule {
    constructor() {
      super({
        id: "cardio-risk", icon: "🫀", group: "clinical", tasks: "#923-#926", ar: "الخطر القلبي لمرضى الضغط", en: "Heart risk with high blood pressure",
        specialty: ["قلب / باطنة", "Cardiology / internal medicine"],
        fields: [AGE, SEX, SBP, num("dbp", "الضغط الانبساطي", "Diastolic blood pressure", 30, 180, "mmHg", REQ), HEIGHT, WEIGHT,
          yn("bpMed", "بتاخد علاج ضغط", "On blood pressure treatment"), yn("smoker", "مدخن حاليًا", "Current smoker"), yn("diabetes", "عندك سكري", "Diabetes"),
          yn("knownCvd", "جلطة قلب أو مخ أو قسطرة قبل كده", "Previous heart attack, stroke or stent"), yn("neuroSymptoms", "ضعف في ناحية أو كلام تقيل أو زغللة جديدة", "New weakness, slurred speech or vision loss")],
        sources: ["Framingham 2008 general CVD risk, office model (D'Agostino, Circulation 2008;117:743-753)"],
        limits: { ar: "المعادلة اتعملت على مجتمع أمريكي ولم تُختبر على المصريين، وتصلح من 30 لـ74 سنة لمن ليس عندهم مرض قلبي معروف.", en: "Derived from a US population, not validated in Egypt; for ages 30-74 without known cardiovascular disease." }
      });
    }
    moduleFlags(f) {
      const out = [];
      if (f.neuroSymptoms === true) out.push(flag("NEURO_SYMPTOMS", "أعراض عصبية جديدة", "New neurological symptoms"));
      if ((f.sbp !== null && f.sbp >= 180) || (f.dbp !== null && f.dbp >= 120)) out.push(flag("SEVERE_BP", "ضغط 180/120 أو أعلى", "Blood pressure 180/120 or higher"));
      return out;
    }
    risk(f) { return f.knownCvd === false ? framinghamOffice({ ...f, bmi: bmiOf(f.weightKg, f.heightCm), treated: f.bpMed }) : null; }
    measure(f) {
      const risk = this.risk(f);
      return [
        riskMetric(metric("خطر مضاعفات القلب خلال 10 سنين", "10-year cardiovascular risk", risk, "%", risk === null ? "" : risk >= 20 ? "bad" : risk >= 10 ? "warn" : "ok")),
        metric("مؤشر كتلة الجسم", "Body mass index", bmiOf(f.weightKg, f.heightCm), "kg/m²"),
        metric("الضغط", "Blood pressure", `${f.sbp ?? "--"}/${f.dbp ?? "--"}`, "mmHg"),
        ...(f.knownCvd === true ? [metric("مرض قلبي معروف", "Known cardiovascular disease", "✓", "", "bad")] : [])
      ];
    }
    level(f) {
      if (f.knownCvd === true) return "high";
      const r = this.risk(f);
      return r === null ? null : r >= 20 || f.sbp >= 160 ? "high" : "normal";
    }
  }

  // ── #927-#930 Obesity and metabolic risk ──────────────────────────────────
  class MetabolicModule extends SpecialtyModule {
    constructor() {
      super({
        id: "metabolic", icon: "⚖️", group: "clinical", tasks: "#927-#930", ar: "السمنة والتمثيل الغذائي", en: "Obesity and metabolic risk",
        specialty: ["باطنة / غدد", "Internal medicine / endocrinology"],
        fields: [AGE, SEX, HEIGHT, WEIGHT, num("waistCm", "محيط الخصر", "Waist", 40, 220, "cm", REQ), num("neckCm", "محيط الرقبة", "Neck", 20, 80, "cm"),
          num("sbp", "الضغط الانقباضي", "Systolic blood pressure", 60, 280, "mmHg"), num("dbp", "الضغط الانبساطي", "Diastolic blood pressure", 30, 180, "mmHg"),
          num("fastingGlucose", "سكر صائم", "Fasting glucose", 30, 700, "mg/dL"), num("triglycerides", "دهون ثلاثية", "Triglycerides", 20, 5000, "mg/dL"), num("hdl", "الكوليسترول النافع HDL", "HDL", 5, 150, "mg/dL"),
          yn("bpMed", "بتاخد علاج ضغط", "On blood pressure treatment"), yn("lipidMed", "بتاخد علاج دهون", "On lipid treatment"), yn("diabetesMed", "بتاخد علاج سكر", "On diabetes treatment"),
          yn("snoring", "شخير عالي", "Loud snoring"), yn("tired", "تعب أو نعاس بالنهار", "Tired or sleepy by day"), yn("apnoea", "حد لاحظ إن نفسك بيقف وانت نايم", "Someone saw you stop breathing in sleep")],
        sources: ["WHO body mass index classes", "Harmonised metabolic syndrome criteria (Alberti, Circulation 2009;120:1640-1645)", "STOP-BANG (Chung, Anesthesiology 2008;108:812-821)", "Waist-to-height ratio 0.5 (NICE)"],
        limits: { ar: "STOP-BANG للفرز فقط، والتشخيص بدراسة النوم.", en: "STOP-BANG only screens; sleep apnoea is diagnosed with a sleep study." }
      });
    }
    moduleFlags(f) { return f.fastingGlucose !== null && f.fastingGlucose >= 300 ? [flag("VERY_HIGH_GLUCOSE", "سكر صائم 300 أو أعلى", "Fasting glucose 300 or higher")] : []; }
    parts(f) {
      const bmi = bmiOf(f.weightKg, f.heightCm);
      return { bmi, whtr: allKnown(f.waistCm, f.heightCm) ? round(f.waistCm / f.heightCm, 2) : null, ms: metabolicSyndrome(f), sb: stopBang({ ...f, bmi }) };
    }
    measure(f) {
      const p = this.parts(f);
      return [
        metric("مؤشر كتلة الجسم", "Body mass index", p.bmi, "kg/m²", p.bmi === null ? "" : p.bmi >= 30 ? "bad" : p.bmi >= 25 || p.bmi < 18.5 ? "warn" : "ok"),
        metric("الخصر للطول", "Waist-to-height ratio", p.whtr, "", p.whtr === null ? "" : p.whtr >= 0.6 ? "bad" : p.whtr >= 0.5 ? "warn" : "ok"),
        metric("معايير متلازمة التمثيل الغذائي", "Metabolic syndrome criteria met", `${p.ms.met}/5${p.ms.unknown ? ` (${p.ms.unknown} ؟)` : ""}`, "", p.ms.present ? "bad" : p.ms.present === null ? "" : "ok"),
        metric("STOP-BANG لانقطاع النفس", "STOP-BANG sleep apnoea screen", `${p.sb.score}/8${p.sb.unknown ? ` (${p.sb.unknown} ؟)` : ""}`, "", p.sb.band === "high" ? "bad" : p.sb.band === "intermediate" ? "warn" : p.sb.band ? "ok" : "")
      ];
    }
    level(f) {
      const p = this.parts(f);
      if (p.bmi === null) return null;
      if (p.bmi >= 40 || p.ms.present === true || p.sb.band === "high") return "high";
      return p.ms.present === null || p.sb.band === null ? null : "normal";
    }
  }

  // ── #931-#934 Nutrition and activity plan ─────────────────────────────────
  class NutritionModule extends SpecialtyModule {
    constructor() {
      super({
        id: "nutrition", icon: "🥗", group: "clinical", tasks: "#931-#934", ar: "خطة التغذية والنشاط", en: "Nutrition and activity plan",
        specialty: ["تغذية علاجية / باطنة", "Clinical nutrition / internal medicine"],
        fields: [AGE, SEX, HEIGHT, WEIGHT,
          pick("activity", "نشاطك اليومي", "Daily activity", [["sedentary", "قليل", "Sedentary"], ["light", "خفيف", "Light"], ["moderate", "متوسط", "Moderate"], ["active", "عالي", "Active"]], REQ),
          pick("goal", "هدفك", "Your goal", [["lose", "إنقاص وزن", "Lose weight"], ["maintain", "ثبات", "Maintain"], ["gain", "زيادة وزن", "Gain weight"]], REQ),
          yn("pregnant", "حمل أو رضاعة", "Pregnant or breastfeeding"), yn("kidneyDisease", "مرض في الكلى", "Kidney disease"), yn("diabetesInsulin", "سكري وبتاخد إنسولين أو أقراص", "Diabetes on insulin or tablets"),
          yn("eatingConcern", "تاريخ مرضي مع الأكل محتاج متابعة", "An eating condition that needs follow-up"), text("allergies", "حساسية أو أكل ممنوع", "Allergies or foods to avoid", 300), text("usualDay", "بتاكل إيه في يوم عادي", "What you eat on a usual day", 800)],
        reviewFields: [text("mealPlan", "الخطة الغذائية", "Meal plan", 2000, REQ), text("activityPlan", "خطة النشاط البدني", "Activity plan", 1000, REQ), date("nextReview", "ميعاد المراجعة", "Next review", REQ)],
        sources: ["Mifflin-St Jeor resting energy equation (Am J Clin Nutr 1990;51:241-247)"],
        limits: { ar: "الرقم تقديري لمساعدة الطبيب، والخطة نفسها بيكتبها الطبيب.", en: "The number is an estimate for the doctor, who writes the plan." }
      });
    }
    measure(f) {
      const ree = restingEnergy(f);
      const factor = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 }[f.activity];
      return [
        metric("مؤشر كتلة الجسم", "Body mass index", bmiOf(f.weightKg, f.heightCm), "kg/m²"),
        metric("طاقة الراحة", "Resting energy", ree, "kcal"),
        metric("احتياج يومي تقديري", "Estimated daily need", ree && factor ? Math.round(ree * factor / 10) * 10 : null, "kcal"),
        ...[["pregnant", "حمل أو رضاعة", "Pregnancy or breastfeeding"], ["kidneyDisease", "مرض كلى", "Kidney disease"], ["diabetesInsulin", "علاج سكري: خطر هبوط السكر", "Diabetes treatment: low sugar risk"], ["eatingConcern", "تاريخ مع الأكل", "Eating condition"]]
          .filter(x => f[x[0]] === true).map(x => metric(x[1], x[2], "✓", "", "warn"))
      ];
    }
    level(f) {
      if ([f.pregnant, f.kidneyDisease, f.diabetesInsulin, f.eatingConcern].some(v => v === true)) return "high";
      return [f.pregnant, f.kidneyDisease, f.diabetesInsulin, f.eatingConcern].some(v => v === null) ? null : "normal";
    }
  }

  // ── #935-#942 Lipids: risk and plain-language result ──────────────────────
  class LipidModule extends SpecialtyModule {
    constructor() {
      super({
        id: "lipid", icon: "🧪", group: "clinical", tasks: "#935-#942", ar: "الدهون والكوليسترول", en: "Lipids and cholesterol",
        specialty: ["قلب / باطنة", "Cardiology / internal medicine"],
        fields: [AGE, SEX, date("testDate", "تاريخ التحليل", "Test date", REQ), num("totalChol", "الكوليسترول الكلي", "Total cholesterol", 50, 800, "mg/dL", REQ), num("hdl", "النافع HDL", "HDL", 5, 150, "mg/dL", REQ),
          num("triglycerides", "الدهون الثلاثية", "Triglycerides", 20, 5000, "mg/dL", REQ), num("ldlMeasured", "الضار LDL (لو مكتوب في التحليل)", "LDL (if on the report)", 5, 600, "mg/dL"),
          SBP, yn("bpMed", "بتاخد علاج ضغط", "On blood pressure treatment"), yn("smoker", "مدخن حاليًا", "Current smoker"), yn("diabetes", "عندك سكري", "Diabetes"),
          yn("knownCvd", "جلطة قلب أو مخ أو قسطرة قبل كده", "Previous heart attack, stroke or stent"), yn("statin", "بتاخد علاج كوليسترول", "On cholesterol treatment"), yn("abdominalPain", "ألم شديد في البطن", "Severe abdominal pain")],
        reviewFields: [pick("decision", "قرار الطبيب", "Doctor's decision", [["lifestyle", "تعديل نمط الحياة", "Lifestyle change"], ["medicine", "علاج دوائي مع نمط الحياة", "Medicine with lifestyle change"], ["repeat", "إعادة التحليل", "Repeat the test"], ["refer", "تحويل لمتخصص", "Refer to a specialist"]], REQ)],
        sources: ["ACC/AHA 2013 pooled cohort equations (Goff, Circulation 2014;129:S49-S73)", "NCEP ATP III lipid categories", "Friedewald LDL estimate"],
        limits: { ar: "معادلة الخطر غير مختبرة على المصريين، وتصلح من 40 لـ79 سنة لمن ليس عندهم مرض قلبي معروف. LDL المحسوب لا يصلح لو الدهون الثلاثية 400 أو أكتر.", en: "Not validated in Egypt; for ages 40-79 without known disease. Calculated LDL is not valid at triglycerides of 400 or more." }
      });
    }
    moduleFlags(f) {
      if (f.triglycerides === null || f.triglycerides < 500) return [];
      return f.abdominalPain === true ? [flag("PANCREATITIS_RISK", "دهون ثلاثية عالية جدًا مع ألم بطن", "Very high triglycerides with abdominal pain")]
        : [flag("VERY_HIGH_TRIGLYCERIDES", "دهون ثلاثية 500 أو أعلى", "Triglycerides 500 or higher", "high")];
    }
    ldl(f) { return f.ldlMeasured !== null ? f.ldlMeasured : friedewaldLdl(f.totalChol, f.hdl, f.triglycerides); }
    risk(f) { return f.knownCvd === false ? pooledCohort({ ...f, treated: f.bpMed }) : null; }
    measure(f) {
      const ldl = this.ldl(f), risk = this.risk(f);
      const band = (ar, en, kind, value) => { const b = lipidBand(kind, value); return { ...metric(ar, en, value, "mg/dL", b ? b.tone : ""), noteAr: b ? b.ar : "", noteEn: b ? b.en : "" }; };
      return [
        band("الكوليسترول الكلي", "Total cholesterol", "totalChol", f.totalChol),
        band(f.ldlMeasured !== null ? "الضار LDL" : "الضار LDL (محسوب)", f.ldlMeasured !== null ? "LDL" : "LDL (calculated)", "ldl", ldl),
        band("النافع HDL", "HDL", "hdl", f.hdl),
        band("الدهون الثلاثية", "Triglycerides", "triglycerides", f.triglycerides),
        metric("غير HDL", "Non-HDL cholesterol", allKnown(f.totalChol, f.hdl) ? f.totalChol - f.hdl : null, "mg/dL"),
        riskMetric(metric("خطر تصلب الشرايين خلال 10 سنين", "10-year ASCVD risk", risk, "%", risk === null ? "" : risk >= 20 ? "bad" : risk >= 7.5 ? "warn" : "ok"))
      ];
    }
    level(f) {
      const ldl = this.ldl(f), risk = this.risk(f);
      if (f.knownCvd === true || (ldl !== null && ldl >= 190) || (risk !== null && risk >= 20)) return "high";
      return risk === null || ldl === null ? null : "normal";
    }
  }

  // ── #943-#946 Clot risk: Wells and Caprini ────────────────────────────────
  class ClotRiskModule extends SpecialtyModule {
    constructor() {
      super({
        id: "clot-risk", icon: "🩸", group: "clinical", tasks: "#943-#946", ar: "خطر الجلطات الوريدية", en: "Vein clot risk",
        specialty: ["أمراض دم / باطنة / صدر", "Haematology / internal medicine / chest"],
        fields: [AGE,
          yn("dvtSigns", "ساق متورمة ومؤلمة", "Swollen and painful leg"), yn("haemoptysis", "كحة بدم", "Coughing blood"), yn("hrOver100", "نبض أكتر من 100", "Heart rate over 100"),
          yn("activeCancer", "ورم تحت العلاج آخر 6 شهور", "Cancer treated in the last 6 months"), yn("previousVte", "جلطة وريدية أو رئوية قبل كده", "Previous vein or lung clot"),
          yn("bedriddenSurgery", "رقدة 3 أيام أو جراحة كبيرة آخر 4 أسابيع", "In bed 3 days, or major surgery in the last 4 weeks"), yn("legImmobilised", "شلل أو جبس في الساق", "Leg paralysis or plaster"),
          yn("veinTenderness", "ألم على مجرى الأوردة العميقة", "Tender along the deep veins"), yn("wholeLegSwollen", "الساق كلها متورمة", "Whole leg swollen"), yn("calfSwelling", "السمانة أكبر من التانية بـ3 سم", "Calf 3 cm larger than the other"),
          yn("pittingOedema", "تورم بيسيب أثر في الساق المصابة بس", "Pitting swelling in that leg only"), yn("collateralVeins", "أوردة سطحية ظاهرة جديدة", "New visible surface veins"),
          yn("majorSurgery", "جراحة أكتر من 45 دقيقة قريبة", "Recent or planned surgery over 45 minutes"), yn("minorSurgery", "جراحة صغيرة", "Minor surgery"), yn("swollenLegsNow", "تورم الساقين حاليًا", "Swollen legs now"), yn("varicoseVeins", "دوالي", "Varicose veins"),
          yn("obesityBmi25", "مؤشر كتلة الجسم فوق 25", "BMI over 25"), yn("pregnantPostpartum", "حمل أو آخر شهر بعد الولادة", "Pregnant or within a month of birth"), yn("hormones", "حبوب منع حمل أو هرمونات", "Contraceptive pill or hormones"),
          yn("sepsisPneumonia", "تسمم دم أو التهاب رئوي آخر شهر", "Sepsis or pneumonia in the last month"), yn("copd", "سدة رئوية", "COPD"), yn("heartAttackFailure", "جلطة قلب أو هبوط قلب آخر شهر", "Heart attack or failure in the last month"),
          yn("inflammatoryBowel", "التهاب أمعاء مزمن", "Inflammatory bowel disease"), yn("bedRest", "راقد في السرير دلوقتي", "On bed rest now"), yn("bedOver72h", "راقد أكتر من 72 ساعة", "In bed over 72 hours"), yn("castLastMonth", "جبس آخر شهر", "Plaster cast in the last month"),
          yn("centralLine", "قسطرة وريدية مركزية", "Central venous line"), yn("familyVte", "جلطات في العيلة", "Family history of clots"), yn("thrombophilia", "مرض تجلط معروف", "Known clotting disorder"),
          yn("strokeLastMonth", "جلطة مخ آخر شهر", "Stroke in the last month"), yn("hipKneeFracture", "كسر حوض أو فخذ أو تغيير مفصل آخر شهر", "Hip or leg fracture, or joint replacement, in the last month"), yn("multipleTrauma", "إصابات متعددة آخر شهر", "Multiple trauma in the last month")],
        reviewFields: [pick("otherDiagnosis", "تشخيص تاني محتمل بنفس القوة (Wells DVT −2)", "Another diagnosis at least as likely (Wells DVT −2)", [["yes", "أيوه", "Yes"], ["no", "لا", "No"]], REQ), pick("peLikely", "الجلطة الرئوية هي الأرجح (Wells PE +3)", "Lung clot is the most likely diagnosis (Wells PE +3)", [["yes", "أيوه", "Yes"], ["no", "لا", "No"]], REQ)],
        sources: ["Wells DVT score (N Engl J Med 2003;349:1227-1235)", "Wells PE score (Thromb Haemost 2000;83:416-420)", "Caprini score (Dis Mon 2005;51:70-78)"],
        limits: { ar: "بندين في Wells محتاجين رأي الطبيب بعد الكشف، فالرقم هنا مبدئي. Caprini معمول لمرضى الجراحة.", en: "Two Wells items need the doctor's judgement after examination, so the number is provisional. Caprini is meant for surgical patients." }
      });
    }
    moduleFlags(f) {
      const out = [];
      if (f.haemoptysis === true) out.push(flag("HAEMOPTYSIS", "كحة بدم", "Coughing blood"));
      if (f.dvtSigns === true) out.push(flag("POSSIBLE_DVT", "ساق متورمة ومؤلمة: محتاجة كشف النهارده", "Swollen painful leg: needs an examination today"));
      return out;
    }
    scores(f, review = {}) {
      return {
        dvt: points({ ...f, otherDiagnosisDvt: review.otherDiagnosis ? review.otherDiagnosis === "yes" : null }, WELLS_DVT),
        pe: points({ ...f, peMostLikely: review.peLikely ? review.peLikely === "yes" : null }, WELLS_PE),
        cap: caprini(f)
      };
    }
    measure(f, review) {
      const s = this.scores(f, review);
      const show = r => `${r.score}${r.unknown ? ` (${r.unknown} ؟)` : ""}`;
      return [
        metric("Wells لجلطة الساق (2+ محتملة)", "Wells DVT (2+ likely)", show(s.dvt), "", s.dvt.score >= 2 ? "bad" : s.dvt.unknown ? "" : "ok"),
        metric("Wells للجلطة الرئوية (فوق 4 محتملة)", "Wells PE (over 4 likely)", show(s.pe), "", s.pe.score > 4 ? "bad" : s.pe.unknown ? "" : "ok"),
        metric("Caprini (5+ عالي)", "Caprini (5+ high)", show(s.cap), "", s.cap.band === "high" ? "bad" : s.cap.band === "moderate" ? "warn" : s.cap.unknown ? "" : "ok")
      ];
    }
    level(f) {
      const s = this.scores(f);
      if (s.dvt.score >= 2 || s.pe.score > 4) return "urgent";
      if (s.cap.score >= 5) return "high";
      return null; // the doctor's two Wells items are always missing here
    }
  }

  // ── #947-#950 INR and D-dimer follow-up ───────────────────────────────────
  class InrModule extends SpecialtyModule {
    constructor() {
      super({
        id: "inr", icon: "💉", group: "clinical", tasks: "#947-#950", ar: "متابعة السيولة INR / D-Dimer", en: "INR / D-dimer follow-up",
        specialty: ["أمراض دم / قلب", "Haematology / cardiology"],
        fields: [AGE, date("testDate", "تاريخ التحليل", "Test date", REQ), num("inr", "INR", "INR", 0.5, 20, ""), num("targetLow", "أقل INR حدده طبيبك", "Lowest INR your doctor set", 1, 5, ""), num("targetHigh", "أعلى INR حدده طبيبك", "Highest INR your doctor set", 1, 6, ""),
          num("dDimer", "D-Dimer", "D-dimer", 0, 100000, ""), num("dDimerLimit", "الحد الأعلى المكتوب في تحليلك (نفس الوحدة)", "Upper limit printed on your report (same unit)", 0, 100000, ""),
          yn("bleeding", "نزيف أو دم في البول أو البراز", "Bleeding, or blood in urine or stool"), yn("headInjury", "خبطة في الراس آخر 48 ساعة", "Head injury in the last 48 hours"), yn("missedDoses", "نسيت جرعات", "Missed doses"), text("medicines", "أدوية جديدة أو مضاد حيوي", "New medicines or antibiotics", 300)],
        reviewFields: [num("newTargetLow", "أقل INR مستهدف", "Target INR from", 1, 5, "", REQ), num("newTargetHigh", "أعلى INR مستهدف", "Target INR to", 1, 6, "", REQ), date("nextTest", "ميعاد التحليل الجاي", "Next test", REQ)],
        sources: ["Target range is the one set by the treating doctor", "INR above 4.5 needs action (ACCP 2012, Chest 2012;141:e152S-e184S)"],
        limits: { ar: "ماتغيرش جرعة السيولة من نفسك. D-Dimer لوحده لا يثبت وجود جلطة.", en: "Never change the dose on your own. D-dimer alone does not prove a clot." }
      });
    }
    moduleFlags(f) {
      const out = [];
      if (f.bleeding === true) out.push(flag("BLEEDING", "نزيف مع علاج سيولة", "Bleeding on a blood thinner"));
      if (f.headInjury === true) out.push(flag("HEAD_INJURY", "خبطة راس مع علاج سيولة", "Head injury on a blood thinner"));
      if (f.inr !== null && f.inr > 4.5) out.push(flag("INR_OVER_4_5", "INR أعلى من 4.5", "INR above 4.5"));
      return out;
    }
    inRange(f) { return allKnown(f.inr, f.targetLow, f.targetHigh) && f.targetLow < f.targetHigh ? f.inr >= f.targetLow && f.inr <= f.targetHigh : null; }
    measure(f) {
      const r = this.inRange(f);
      const d = allKnown(f.dDimer, f.dDimerLimit) ? f.dDimer > f.dDimerLimit : null;
      return [
        metric("INR", "INR", f.inr, "", r === null ? "" : r ? "ok" : "bad"),
        metric("النطاق اللي حدده الطبيب", "Range set by the doctor", allKnown(f.targetLow, f.targetHigh) ? `${f.targetLow} - ${f.targetHigh}` : null),
        metric("D-Dimer", "D-dimer", f.dDimer, "", d === null ? "" : d ? "warn" : "ok"),
        ...(f.missedDoses === true ? [metric("جرعات فايتة", "Missed doses", "✓", "", "warn")] : [])
      ];
    }
    level(f) {
      const r = this.inRange(f);
      const d = allKnown(f.dDimer, f.dDimerLimit) ? f.dDimer > f.dDimerLimit : null;
      if (r === false || d === true) return "high";
      return r === null && d === null ? null : "normal";
    }
  }

  // ── #951-#954 Pulmonary fibrosis ──────────────────────────────────────────
  class FibrosisModule extends SpecialtyModule {
    constructor() {
      super({
        id: "ild", icon: "🫁", group: "clinical", tasks: "#951-#954", ar: "متابعة التليف الرئوي", en: "Pulmonary fibrosis follow-up",
        specialty: ["صدر", "Chest medicine"],
        fields: [AGE, SEX, yn("diagnosed", "تليف رئوي مؤكد بالأشعة المقطعية", "Fibrosis confirmed on CT"), num("fvcPct", "FVC الحالي (نسبة من المتوقع)", "FVC now (% predicted)", 10, 160, "%", REQ), date("fvcDate", "تاريخه", "Its date", REQ),
          num("prevFvcPct", "FVC السابق (نسبة من المتوقع)", "Previous FVC (% predicted)", 10, 160, "%"), date("prevFvcDate", "تاريخه", "Its date"), num("dlcoPct", "DLCO (نسبة من المتوقع)", "DLCO (% predicted)", 5, 160, "%"), yn("dlcoCannot", "ماقدرتش تعمل اختبار DLCO", "Could not do the DLCO test"),
          num("spo2Rest", "الأكسجين وانت مرتاح", "Oxygen at rest", 50, 100, "%"), num("spo2Walk", "الأكسجين بعد المشي", "Oxygen after walking", 50, 100, "%"), yn("worseSymptoms", "الكحة أو النهجان زادوا آخر سنة", "Cough or breathlessness worse this year"), yn("clubbing", "تغير في شكل الأظافر", "Change in nail shape"), text("exposure", "شغل أو طيور أو أتربة", "Work, birds or dust exposure", 300)],
        sources: ["GAP index (Ley, Ann Intern Med 2012;156:684-691)", "ATS/ERS/JRS/ALAT 2022 guideline on progressive pulmonary fibrosis (AJRCCM 2022;205:e18-e47)"],
        limits: { ar: "GAP معمول لمرضى IPF المؤكد. نزول FVC لازم يتأكد باختبار متكرر واستبعاد أسباب تانية.", en: "GAP is for confirmed IPF. An FVC fall needs a repeat test and other causes ruled out." }
      });
    }
    moduleFlags(f) {
      const out = [];
      if (f.spo2Rest !== null && f.spo2Rest < 90) out.push(flag("LOW_OXYGEN_REST", "أكسجين أقل من 90% وانت مرتاح", "Oxygen below 90% at rest"));
      else if (f.spo2Walk !== null && f.spo2Walk < 88) out.push(flag("LOW_OXYGEN_WALK", "أكسجين أقل من 88% مع المشي", "Oxygen below 88% on walking", "high"));
      return out;
    }
    decline(f) {
      if (!allKnown(f.fvcPct, f.prevFvcPct, f.fvcDate, f.prevFvcDate)) return null;
      const months = (Date.parse(f.fvcDate) - Date.parse(f.prevFvcDate)) / (30.44 * 864e5);
      return months > 0 ? { points: round(f.prevFvcPct - f.fvcPct), months: round(months), withinYear: months <= 12.5 } : null;
    }
    measure(f) {
      const d = this.decline(f), g = f.diagnosed === true ? gapIndex(f) : null;
      return [
        metric("FVC الحالي", "FVC now", f.fvcPct, "%", f.fvcPct === null ? "" : f.fvcPct < 50 ? "bad" : f.fvcPct < 80 ? "warn" : "ok"),
        metric("التغير في FVC", "Change in FVC", d ? `${d.points > 0 ? "−" : "+"}${Math.abs(d.points)} / ${d.months}` : null, d ? "نقطة / شهر · points / months" : "", d ? (d.points >= 5 ? "bad" : "ok") : ""),
        metric("مرحلة GAP", "GAP stage", g ? `${g.stage} (${g.score})` : null, "", g ? (g.stage === "III" ? "bad" : g.stage === "II" ? "warn" : "ok") : ""),
        metric("الأكسجين راحة / مشي", "Oxygen rest / walk", `${f.spo2Rest ?? "--"} / ${f.spo2Walk ?? "--"}`, "%")
      ];
    }
    level(f) {
      const d = this.decline(f);
      if ((d && d.withinYear && d.points >= 5) || f.worseSymptoms === true || (f.fvcPct !== null && f.fvcPct < 50)) return "high";
      return d === null || f.worseSymptoms === null ? null : "normal";
    }
  }

  // ── #955-#958 Chest CT, read by a doctor ──────────────────────────────────
  /** No vision model is approved here. A model needs a card with measured results before it may run. */
  function ctModelStatus(card) {
    const need = ["name", "version", "trainingData", "externalValidation", "sensitivity", "specificity", "approvedBy", "approvedAt"];
    const missing = need.filter(k => !card || card[k] === undefined || card[k] === null || card[k] === "");
    return { usable: missing.length === 0, missing };
  }
  class CtReviewModule extends SpecialtyModule {
    constructor() {
      super({
        id: "ct-review", icon: "🩻", group: "service", tasks: "#955-#958", ar: "مراجعة الأشعة المقطعية", en: "Chest CT review",
        specialty: ["أشعة / صدر", "Radiology / chest medicine"],
        fields: [AGE, date("scanDate", "تاريخ الأشعة", "Scan date", REQ), pick("contrast", "صبغة", "Contrast", [["yes", "بصبغة", "With contrast"], ["no", "من غير صبغة", "Without contrast"]]), text("reason", "سبب الأشعة", "Reason for the scan", 300, REQ), text("reportText", "نص تقرير مركز الأشعة", "Text of the imaging report", 4000, REQ), text("question", "سؤالك للطبيب", "Your question for the doctor", 500), yn("haemoptysis", "كحة بدم", "Coughing blood")],
        reviewFields: [text("reading", "قراءة الطبيب", "The doctor's reading", 2000, REQ)],
        sources: ["Doctor's reading only: no AI model is connected"],
        limits: { ar: "مفيش نموذج ذكاء اصطناعي معتمد لقراءة الأشعة على المنصة، فالقراءة من الطبيب بس.", en: "No approved AI model reads scans here; the reading comes from the doctor." }
      });
    }
    moduleFlags(f) { return f.haemoptysis === true ? [flag("HAEMOPTYSIS", "كحة بدم", "Coughing blood")] : []; }
    measure() { return [metric("نموذج القراءة الآلية", "Automatic reading model", ctModelStatus(null).usable ? "✓" : "غير متاح / Not available")]; }
  }

  // ── #975-#978 Home spirometry ─────────────────────────────────────────────
  class SpirometryModule extends SpecialtyModule {
    constructor() {
      super({
        id: "spirometry", icon: "🌬️", group: "clinical", tasks: "#975-#978", ar: "قياس وظائف الرئة في البيت", en: "Home spirometry",
        specialty: ["صدر", "Chest medicine"],
        fields: [AGE, date("testDate", "تاريخ القياس", "Test date", REQ), num("fev1", "FEV1", "FEV1", 0.2, 8, "L", REQ), num("fvc", "FVC", "FVC", 0.3, 10, "L", REQ), num("fev1Pct", "FEV1 نسبة من المتوقع (لو الجهاز كاتبها)", "FEV1 % predicted (if shown)", 5, 160, "%"), num("pef", "PEF", "PEF", 30, 900, "L/min"), num("bestPef", "أحسن PEF ليك", "Your best PEF", 30, 900, "L/min"), num("blows", "عدد المحاولات", "Number of blows", 1, 12, ""), text("device", "اسم الجهاز", "Device name", 100), text("curve", "منحنى الزفير (وقت,حجم)", "Expiry curve (time,volume)", 6000)],
        sources: ["Fixed FEV1/FVC ratio 0.70 (GOLD report)", "Peak flow zones 80% / 50% of personal best"],
        limits: { ar: "القياس المنزلي للمتابعة، والتشخيص بقياس معتمد بعد موسع الشعب.", en: "Home tests are for follow-up; diagnosis needs a supervised test after a bronchodilator." }
      });
    }
    parts(f) {
      return { ratio: allKnown(f.fev1, f.fvc) && f.fvc >= f.fev1 ? round(f.fev1 / f.fvc, 2) : null, zone: allKnown(f.pef, f.bestPef) ? round(f.pef / f.bestPef * 100, 0) : null };
    }
    moduleFlags(f) { const z = this.parts(f).zone; return z !== null && z < 50 ? [flag("PEF_RED_ZONE", "PEF أقل من نص أحسن قياس ليك", "Peak flow under half of your best")] : []; }
    measure(f) {
      const p = this.parts(f);
      return [metric("FEV1", "FEV1", f.fev1, "L"), metric("FVC", "FVC", f.fvc, "L"),
        metric("FEV1/FVC", "FEV1/FVC", p.ratio, "", p.ratio === null ? "" : p.ratio < 0.7 ? "warn" : "ok"),
        metric("FEV1 من المتوقع", "FEV1 predicted", f.fev1Pct, "%", f.fev1Pct === null ? "" : f.fev1Pct < 50 ? "bad" : f.fev1Pct < 80 ? "warn" : "ok"),
        metric("PEF من أحسن قياس", "PEF of personal best", p.zone, "%", p.zone === null ? "" : p.zone < 50 ? "bad" : p.zone < 80 ? "warn" : "ok"),
        ...(f.blows !== null && f.blows < 3 ? [metric("أقل من 3 محاولات", "Fewer than 3 blows", "!", "", "warn")] : [])];
    }
    level(f) {
      const p = this.parts(f);
      if (p.ratio === null) return null;
      return p.ratio < 0.7 || (p.zone !== null && p.zone < 80) || (f.fev1Pct !== null && f.fev1Pct < 80) ? "high" : "normal";
    }
  }

  // ── #971-#974 Readings from watches and home devices ──────────────────────
  class HomeVitalsModule extends SpecialtyModule {
    constructor() {
      super({
        id: "home-vitals", icon: "⌚", group: "clinical", tasks: "#971-#974", ar: "قراءات الساعة والأجهزة المنزلية", en: "Watch and home device readings",
        specialty: ["الطبيب المعالج", "Treating doctor"],
        fields: [AGE, date("testDate", "تاريخ القراءة", "Reading date", REQ), num("spo2Rest", "الأكسجين وانت مرتاح", "Oxygen at rest", 50, 100, "%"), num("heartRate", "النبض وانت مرتاح", "Resting heart rate", 20, 250, "bpm"), num("sbp", "الضغط الانقباضي", "Systolic blood pressure", 60, 280, "mmHg"), num("dbp", "الضغط الانبساطي", "Diastolic blood pressure", 30, 180, "mmHg"), text("device", "اسم الجهاز", "Device name", 100)],
        sources: ["Readings are shown as recorded; no score is calculated"],
        limits: { ar: "الساعات مش أجهزة طبية معتمدة كلها. لو القراءة غريبة قيس تاني بجهاز طبي.", en: "Not every watch is a certified medical device. Repeat an odd reading with a medical one." }
      });
    }
    moduleFlags(f) {
      const out = [];
      if (f.spo2Rest !== null && f.spo2Rest < 90) out.push(flag("LOW_OXYGEN_REST", "أكسجين أقل من 90% وانت مرتاح", "Oxygen below 90% at rest"));
      if ((f.sbp !== null && f.sbp >= 180) || (f.dbp !== null && f.dbp >= 120)) out.push(flag("SEVERE_BP", "ضغط 180/120 أو أعلى", "Blood pressure 180/120 or higher"));
      if (f.heartRate !== null && (f.heartRate > 130 || f.heartRate < 40)) out.push(flag("HEART_RATE", "نبض وانت مرتاح فوق 130 أو أقل من 40", "Resting heart rate over 130 or under 40"));
      return out;
    }
    measure(f) {
      return [metric("الأكسجين", "Oxygen", f.spo2Rest, "%", f.spo2Rest === null ? "" : f.spo2Rest < 92 ? "bad" : f.spo2Rest < 95 ? "warn" : "ok"),
        metric("النبض", "Heart rate", f.heartRate, "bpm", f.heartRate === null ? "" : f.heartRate > 100 || f.heartRate < 50 ? "warn" : "ok"),
        metric("الضغط", "Blood pressure", f.sbp === null && f.dbp === null ? null : `${f.sbp ?? "--"}/${f.dbp ?? "--"}`, "mmHg")];
    }
    level(f) {
      if ([f.spo2Rest, f.heartRate, f.sbp].every(v => v === null)) return null;
      return (f.spo2Rest !== null && f.spo2Rest < 95) || (f.heartRate !== null && (f.heartRate > 100 || f.heartRate < 50)) || (f.sbp !== null && f.sbp >= 160) ? "high" : "normal";
    }
  }

  // ── #967-#970 Insurance pre-approval request ──────────────────────────────
  class InsuranceModule extends SpecialtyModule {
    constructor() {
      super({
        id: "insurance", icon: "🛡️", group: "service", noEmergency: true, tasks: "#967-#970", ar: "طلب موافقة تأمين", en: "Insurance approval request",
        specialty: ["الطبيب المعالج", "Treating doctor"],
        fields: [text("insurer", "شركة التأمين أو إدارة الرعاية", "Insurer or TPA", 120, REQ), text("memberLast4", "آخر 4 أرقام من الكارت", "Last 4 digits of the card", 4, REQ), date("cardExpiry", "انتهاء الكارت", "Card expiry", REQ), pick("service", "الخدمة المطلوبة", "Service requested", [["consultation", "كشف", "Consultation"], ["lab", "تحاليل", "Lab tests"], ["imaging", "أشعة", "Imaging"], ["medicine", "أدوية", "Medicines"], ["procedure", "إجراء", "Procedure"]], REQ), text("details", "تفاصيل الطلب", "Details", 1000, REQ)],
        reviewFields: [text("justification", "المبرر الطبي", "Medical justification", 2000, REQ)],
        limits: { ar: "المنصة مش مربوطة بشركات التأمين. الطلب المعتمد بتطبعه وتقدمه للشركة، والموافقة منها.", en: "Not connected to insurers. Print the approved request and send it to the insurer, who decides." }
      });
    }
    moduleFlags(f) { return f.cardExpiry !== null && Date.parse(f.cardExpiry) < Date.now() - 864e5 ? [flag("CARD_EXPIRED", "الكارت منتهي", "The card has expired", "high")] : []; }
    level() { return "normal"; }
  }

  // ── #986-#988 Care in Egypt for patients abroad ───────────────────────────
  class TravelCareModule extends SpecialtyModule {
    constructor() {
      super({
        id: "travel-care", icon: "✈️", group: "service", tasks: "#986-#988", ar: "مراجعة قبل السفر للعلاج في مصر", en: "Review before travelling to Egypt for care",
        specialty: ["حسب الحالة", "By condition"],
        fields: [AGE, text("country", "بلدك", "Your country", 80, REQ), text("condition", "التشخيص أو المشكلة", "Diagnosis or problem", 1000, REQ), text("treatments", "العلاج لحد دلوقتي", "Treatment so far", 1000), text("reports", "ملخص التقارير والتحاليل", "Summary of reports and tests", 3000), num("spo2Rest", "الأكسجين وانت مرتاح", "Oxygen at rest", 50, 100, "%"), yn("recentSurgery", "جراحة آخر 10 أيام", "Surgery in the last 10 days"), yn("recentClot", "جلطة آخر 4 أسابيع", "A clot in the last 4 weeks"), yn("oxygenUser", "بتستخدم أكسجين في البيت", "Uses oxygen at home"), date("travelDate", "ميعاد السفر المتوقع", "Planned travel date")],
        reviewFields: [pick("fitToTravel", "السفر بالطيران", "Air travel", [["ok", "مناسب مبدئيًا", "Provisionally suitable"], ["assess", "محتاج تقييم الأول", "Needs assessment first"], ["no", "مش مناسب دلوقتي", "Not suitable now"]], REQ), text("plan", "الخطة والتخصص المقترح", "Plan and suggested specialty", 2000, REQ)],
        sources: ["British Thoracic Society air travel guidance: assess when resting oxygen is 95% or lower"],
        limits: { ar: "رأي مبدئي، مش بديل عن الكشف. التأشيرة والتكلفة خارج المنصة.", en: "A first opinion, not a replacement for an examination. Visas and costs are outside the platform." }
      });
    }
    moduleFlags(f) { return f.spo2Rest !== null && f.spo2Rest < 90 ? [flag("LOW_OXYGEN_REST", "أكسجين أقل من 90% وانت مرتاح", "Oxygen below 90% at rest")] : []; }
    measure(f) {
      return [["recentSurgery", "جراحة قريبة", "Recent surgery"], ["recentClot", "جلطة قريبة", "Recent clot"], ["oxygenUser", "أكسجين منزلي", "Home oxygen"]].filter(x => f[x[0]] === true).map(x => metric(x[1], x[2], "✓", "", "warn"))
        .concat(metric("الأكسجين", "Oxygen", f.spo2Rest, "%", f.spo2Rest === null ? "" : f.spo2Rest <= 95 ? "warn" : "ok"));
    }
    level(f) {
      if ([f.recentSurgery, f.recentClot, f.oxygenUser].some(v => v === true) || (f.spo2Rest !== null && f.spo2Rest <= 95)) return "high";
      return [f.recentSurgery, f.recentClot, f.oxygenUser, f.spo2Rest].some(v => v === null) ? null : "normal";
    }
  }

  const MODULES = Object.freeze([new CardioRiskModule(), new MetabolicModule(), new NutritionModule(), new LipidModule(), new ClotRiskModule(), new InrModule(),
    new FibrosisModule(), new SpirometryModule(), new HomeVitalsModule(), new CtReviewModule(), new InsuranceModule(), new TravelCareModule()]);
  const getModule = id => MODULES.find(m => m.info.id === id) || null;

  return { MODULES, getModule, readFields, framinghamOffice, pooledCohort, friedewaldLdl, lipidBand, metabolicSyndrome, stopBang, caprini, gapIndex, restingEnergy, bmiOf, ctModelStatus, points, WELLS_DVT, WELLS_PE };
});
