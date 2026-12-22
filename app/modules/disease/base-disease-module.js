/**
 * Health Vibe AI - Base disease module (#178)
 *
 * One lifecycle for every disease: read inputs, find red flags, grade, draft recommendations,
 * then wait for a doctor. Subclasses supply the medicine; this class supplies the safety rules:
 *  - a missing value stays null, it never becomes "normal"
 *  - a red flag can raise the level but nothing can lower it below the flag
 *  - every result needs a doctor's approval
 * See docs/architecture/DISEASE_MODULE_GUIDE.md before adding a disease.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) {
    root.HealthVibes = root.HealthVibes || {};
    Object.assign(root.HealthVibes, api);
  }
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  const LEVELS = Object.freeze(["normal", "high", "urgent"]);
  const highest = (...levels) => LEVELS[Math.max(0, ...levels.map(level => LEVELS.indexOf(level)))];

  class BaseDiseaseModule {
    /** @param {{id:string, nameAr:string, nameEn:string, version:string}} info */
    constructor(info) {
      if (new.target === BaseDiseaseModule) throw new TypeError("BaseDiseaseModule must be extended.");
      ["id", "nameAr", "nameEn", "version"].forEach(key => {
        if (!info?.[key]) throw new TypeError(`Disease module needs "${key}".`);
      });
      this.info = Object.freeze({ ...info });
    }
    /** Raw record -> normalised features. Unknown values must be null. */
    readFeatures(_record) { throw new Error(`${this.info.id}: readFeatures() is not implemented.`); }
    /** Features -> [{ code, tier, ar, en }]. */
    detectRedFlags(_features) { throw new Error(`${this.info.id}: detectRedFlags() is not implemented.`); }
    /** Features -> "normal" | "high" | "urgent", or null when the data is not enough. */
    grade(_features) { throw new Error(`${this.info.id}: grade() is not implemented.`); }
    /** Draft text for the doctor. Never a medicine or a dose. */
    recommend(_features, _tier, _redFlags) { throw new Error(`${this.info.id}: recommend() is not implemented.`); }

    assess(record) {
      const features = this.readFeatures(record || {});
      const redFlags = this.detectRedFlags(features);
      const graded = this.grade(features);
      if (graded !== null && !LEVELS.includes(graded)) throw new RangeError(`${this.info.id}: unknown level "${graded}".`);
      const flagged = redFlags.map(flag => flag.tier);
      const tier = graded === null && !flagged.length ? null : highest(graded || "normal", ...flagged);
      return {
        module: this.info.id,
        version: this.info.version,
        features,
        redFlags,
        tier,
        insufficientData: graded === null,
        recommendations: this.recommend(features, tier, redFlags),
        requiresDoctorApproval: true
      };
    }
  }

  /** The respiratory module expressed through the shared class, using the existing core. */
  class RespiratoryDiseaseModule extends BaseDiseaseModule {
    constructor(core) {
      super({ id: "respiratory", nameAr: "أمراض الجهاز التنفسي", nameEn: "Respiratory disease", version: core.VERSION });
      this.core = core;
    }
    readFeatures(record) {
      const level = record.priority === "routine" ? "normal" : record.priority;
      return { ...this.core.readCase(record), rulesTier: LEVELS.includes(level) ? level : null };
    }
    detectRedFlags(features) { return this.core.detectRedFlags(features); }
    grade(features) {
      if (features.rulesTier) return features.rulesTier;
      const known = [features.spo2, features.respiratoryRate, features.temperature].some(value => value !== null);
      return known ? "normal" : null;
    }
    recommend(features, tier) { return this.core.draftRecommendations(features, tier || "normal"); }
  }
  return { BaseDiseaseModule, RespiratoryDiseaseModule };
});
