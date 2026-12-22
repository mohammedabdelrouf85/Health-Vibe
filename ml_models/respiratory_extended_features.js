'use strict';
/**
 * Preprocessing for the extended respiratory answers (#118, #120, #122, #124, #126, #128, #130).
 * Encoding: one-hot per answer. Normalization: fixed published instrument ranges.
 * Imputation: absent answers become "unknown" (or the neutral value 0) plus missing = 1.
 * No training record contains these answers, so no statistic is fitted from data.
 */
const TRI = ['yes', 'no', 'unknown'];
const EXTENDED_PREPROCESSOR = Object.freeze({
  version: 'respiratory-extended-v1',
  fitted: false,
  trainingCount: 0,
  categorical: Object.freeze({ orthopnea: TRI, pnd: TRI, legEdema: ['none', 'one_leg', 'both_legs', 'unknown'], weightLoss: TRI, appetiteLoss: TRI, severeFatigue: TRI }),
  numeric: Object.freeze({
    actScore: { min: 5, max: 25 }, catScore: { min: 0, max: 40 }, pefPercent: { min: 0, max: 150 },
    fev1Percent: { min: 10, max: 180 }, fvcPercent: { min: 10, max: 180 }, ratioPercent: { min: 10, max: 100 }
  })
});

function source(record = {}) {
  const e = record.assessment?.extended || record.respiratoryExtended || {};
  return { ...e, actScore: e.act?.score, catScore: e.cat?.score, pefPercent: e.pef?.percent, fev1Percent: e.spirometry?.fev1Percent, fvcPercent: e.spirometry?.fvcPercent, ratioPercent: e.spirometry?.ratioPercent };
}

function transformExtendedRespiratory(record = {}, preprocessor = EXTENDED_PREPROCESSOR) {
  const s = source(record);
  const vector = [];
  const names = [];
  for (const [key, categories] of Object.entries(preprocessor.categorical)) {
    const known = categories.includes(s[key]);
    const value = known ? s[key] : 'unknown';
    categories.forEach(c => { names.push(`${key}=${c}`); vector.push(c === value ? 1 : 0); });
    names.push(`${key}_missing`); vector.push(known ? 0 : 1);
  }
  for (const [key, { min, max }] of Object.entries(preprocessor.numeric)) {
    const n = s[key];
    const valid = typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
    names.push(key, `${key}_missing`);
    vector.push(valid ? Number(((n - min) / (max - min)).toFixed(6)) : 0, valid ? 0 : 1);
  }
  return { names, vector };
}

const EXTENDED_FEATURE_COUNT = transformExtendedRespiratory({}).vector.length;
module.exports = { EXTENDED_PREPROCESSOR, EXTENDED_FEATURE_COUNT, transformExtendedRespiratory };
