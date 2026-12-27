'use strict';
// Tasks #118-#190: clinical core rules shared by patient form, doctor UI and API.
const assert = require('assert');
const core = require('../app/modules/assessment/respiratory-core.js');

const read = c => core.readCase(c);
const base = { calculatedAge: 45, patientGender: 'male', oxygenLevel: 97, respiratoryRate: 16, temperature: 37, priority: 'normal', assessment: { symptoms: {}, extended: {} } };
const withExt = (ext, extra = {}) => ({ ...base, ...extra, assessment: { symptoms: extra.symptoms || {}, extended: ext, riskFactors: { keys: extra.riskKeys || [] } } });

// Questionnaires (#123, #125)
assert.deepStrictEqual([core.scoreAct([5, 5, 5, 5, 5]).score, core.scoreAct([1, 1, 1, 1, 1]).score], [25, 5]);
assert.strictEqual(core.scoreAct([4, 4, 4, 4, 4]).band, 'well_controlled');
assert.strictEqual(core.scoreAct([4, 4, 4, 4, 3]).band, 'not_well_controlled');
assert.strictEqual(core.scoreAct([3, 3, 3, 3, 3]).band, 'very_poorly_controlled');
assert.strictEqual(core.scoreAct([5, 5]).status, 'incomplete');
assert.strictEqual(core.scoreAct([0, 5, 5, 5, 5]).status, 'invalid');
assert.strictEqual(core.scoreAct([]).status, 'not-provided');
assert.deepStrictEqual([9, 10, 20, 21, 30, 31].map(t => {
  const items = Array(8).fill(0); let left = t; for (let i = 0; i < 8; i++) { items[i] = Math.min(5, left); left -= items[i]; }
  return core.scoreCat(items).band;
}), ['low', 'medium', 'medium', 'high', 'high', 'very_high']);
assert.strictEqual(core.isCatEligible({ age: 39, smokingStatus: 'never' }), false);
assert.strictEqual(core.isCatEligible({ age: 40, smokingStatus: 'never' }), true);
assert.strictEqual(core.isCatEligible({ age: 20, smokingStatus: 'current' }), true);

// PEF and spirometry (#127, #129)
assert(Math.abs(core.predictedPef({ age: 40, heightCm: 175, sex: 'male' }) - 637) <= 3);
assert(Math.abs(core.predictedPef({ age: 40, heightCm: 160, sex: 'female' }) - 478) <= 3);
assert.strictEqual(core.predictedPef({ age: 40, heightCm: 175, sex: null }), null, 'Unknown sex must not be guessed.');
assert.strictEqual(core.predictedPef({ age: 8, heightCm: 128, sex: 'male' }), 240);
assert.strictEqual(core.assessPef(200, { age: 40, heightCm: 175, sex: 'male' }).zone, 'red');
assert.deepStrictEqual([85, 60, 40, 20].map(fev1Percent => core.interpretSpirometry({ fev1Percent, ratioPercent: 60 }).goldGrade), [1, 2, 3, 4]);
assert.strictEqual(core.interpretSpirometry({ fvcPercent: 70, ratioPercent: 82 }).pattern, 'possible_restrictive');
assert.strictEqual(core.interpretSpirometry({}), null);

// Units and BMI (#156, #157)
assert.deepStrictEqual(core.normalizeTemperature('100.4'), { ok: true, valueC: 38, convertedFrom: 'F' });
assert.strictEqual(core.normalizeTemperature('٣٨٫٥').valueC, 38.5);
assert.strictEqual(core.normalizeTemperature('60').ok, false);
assert.deepStrictEqual(core.computeBmi(170, 90), { value: 31.1, category: 'obese' });
assert.strictEqual(core.computeBmi('', 90), null);

// Input validation keeps absent values absent (#118-#130)
const empty = core.normalizeExtendedInputs({});
assert(empty.isValid);
assert.strictEqual(empty.value.orthopnea, 'unknown');
assert.strictEqual(empty.value.heartRate, null);
assert.strictEqual(empty.value.bmi, null);
assert.strictEqual(core.normalizeExtendedInputs({ pefMeasured: '5000' }).isValid, false);
assert.strictEqual(core.normalizeExtendedInputs({ actAnswers: [1, 2] }).isValid, false);
assert.strictEqual(core.normalizeExtendedInputs({ legEdema: '<script>' }).value.legEdema, 'unknown');

// Age-specific vital signs (#166)
assert.strictEqual(core.classifyVital(28, core.vitalRangesForAge(2).rr), 'normal');
assert.strictEqual(core.classifyVital(28, core.vitalRangesForAge(40).rr), 'high');
assert.strictEqual(core.classifyVital(null, core.vitalRangesForAge(40).rr), 'not-measured');

// Hybrid guardrails: escalate only (#139)
const flagIds = c => core.detectRedFlags(read(c)).map(x => x.id);
assert.deepStrictEqual(flagIds(base), []);
assert(flagIds({ ...base, oxygenLevel: 88 }).includes('spo2_below_90'));
assert(flagIds(withExt({ confusion: 'yes' })).includes('confusion'));
assert(flagIds(withExt({ legEdema: 'one_leg' }, { chestPainKey: 'yes' })).includes('possible_clot_pattern'));
assert(flagIds(withExt({ weightLoss: 'yes' }, { coughDurationDays: 60 })).includes('constitutional_chronic_cough'));
assert(!flagIds(withExt({ weightLoss: 'yes' }, { coughDurationDays: 10 })).includes('constitutional_chronic_cough'));
assert.strictEqual(core.combineTiers({ modelTier: 'normal', rulesTier: 'normal', redFlags: [{ tier: 'urgent' }] }).tier, 'urgent');
// The model was trained on synthetic data only, so it does not move the priority until it is clinically approved.
assert.strictEqual(core.combineTiers({ modelTier: 'urgent', rulesTier: 'normal', redFlags: [{ tier: 'high' }] }).tier, 'high');
assert.strictEqual(core.combineTiers({ modelTier: 'urgent', rulesTier: 'normal', redFlags: [] }).modelExcluded, true);
assert.strictEqual(core.combineTiers({}).tier, 'high', 'No usable input must not be reported as low risk.');
for (const m of core.TIERS) for (const r of core.TIERS) for (const g of core.TIERS) {
  const out = core.combineTiers({ modelTier: m, rulesTier: r, redFlags: [{ tier: g }] }).tier;
  assert.strictEqual(core.TIERS.indexOf(out), Math.max(...[r, g].map(t => core.TIERS.indexOf(t))));
}

// Triage tiers use 90/93; the warning a patient sees keeps the wider 92/95 until a pulmonologist signs the cutoffs.
const thresholds = require('../app/modules/core/clinical-thresholds.js');
assert.deepStrictEqual([89, 91, 92, 94, 95, 40, null].map(thresholds.patientSpo2Alert), ['critical', 'critical', 'moderate', 'moderate', 'normal', null, null]);
assert.deepStrictEqual([89, 91, 93].map(v => thresholds.classifySpo2(v).tier), ['urgent', 'high', 'normal']);

// Asthma grading and CURB-65 (#158, #159)
const asthma = (ext, extra = {}) => core.gradeAsthmaExacerbation(read(withExt(ext, { riskKeys: ['asthma'], ...extra })));
assert.strictEqual(core.gradeAsthmaExacerbation(read(base)).applicable, false);
assert.strictEqual(asthma({ speechAbility: 'sentences' }).grade, 'mild');
assert.strictEqual(asthma({ speechAbility: 'phrases' }).grade, 'moderate');
assert.strictEqual(asthma({ speechAbility: 'words' }).grade, 'severe');
assert.strictEqual(asthma({ speechAbility: 'sentences', confusion: 'yes' }).grade, 'life_threatening');
assert.strictEqual(asthma({}, { oxygenLevel: null }).grade, 'insufficient_data', 'Missing data must not become mild.');
const curb = core.curb65(read(withExt({ confusion: 'yes' }, { calculatedAge: 70, respiratoryRate: 32 })));
assert.strictEqual(curb.minimumScore, 3);
assert.deepStrictEqual(curb.missing, ['urea', 'bloodPressure']);
assert.strictEqual(core.curb65(read(withExt({ confusion: 'no' }))).band, 'cannot_exclude_risk');

// Completeness, uncertainty (#147, #171)
assert(core.completeness(read(base)).percent < 100);
assert(core.completeness(read({})).percent === 0);
const lowered = core.adjustConfidence(0.9, read({ ...base, oxygenLevel: null }));
assert(lowered.confidence < 0.9 && lowered.reductions[0].field === 'spo2');
assert.strictEqual(core.adjustConfidence(0.9, read(base)).confidence, 0.9);

// Trend and history isolation (#148, #226)
const at = d => `2026-12-${String(d).padStart(2, '0')}T10:00:00Z`;
const mk = (id, d, spo2, patientId = 'p1') => ({ ...base, id, patientId, submittedAt: at(d), oxygenLevel: spo2 });
const current = mk('c5', 10, 91);
const others = [mk('c1', 1, 95), mk('c2', 3, 96), mk('c3', 5, 97), mk('c4', 7, 96), mk('x', 8, 80, 'p2')];
assert.deepStrictEqual(core.previousAssessments(current, others).map(x => x.id), ['c4', 'c3', 'c2']);
assert.strictEqual(core.compareTrend(current, others[3]).trend, 'worsening');
assert.strictEqual(core.compareTrend(mk('a', 9, 98), mk('b', 8, 92)).trend, 'improving');
assert.strictEqual(core.compareTrend(mk('a', 9, 97), mk('b', 8, 97)).trend, 'stable');
assert.strictEqual(core.compareTrend(current, null).trend, 'no_previous');

// Summary states missing values explicitly (#149)
const summary = core.clinicalSummary(read({ ...base, oxygenLevel: null, coughNature: 'productive', coughDurationDays: 3 }));
assert(summary.includes('45yo male') && summary.includes('3-day productive cough') && summary.includes('SpO2 not measured'));

// Recommendations and prescription filter (#150, #165, #170, #172)
const smoker = read({ ...withExt({}), coughNature: 'dry', smokingHistory: { cigaretteStatus: 'current' } });
assert(core.draftRecommendations(smoker, 'normal').en.some(x => /Stopping all smoking/.test(x)));
assert.strictEqual(core.recommendSpecialty(read(base), 'urgent').id, 'emergency');
for (const tier of core.TIERS) {
  const d = core.draftRecommendations(smoker, tier);
  assert.strictEqual(core.filterAutomatedText([...d.ar, ...d.en]).blocked.length, 0, `Template ${tier} must not contain medicines.`);
  assert(d.references.length && d.references.every(r => r && r.url));
}
for (const bad of ['Amoxicillin/Clavulanate 1g', 'take 500 mg', 'بخاخ سالبوتامول', '٥٠٠ مجم', '2 puffs every 6 hours']) assert(core.containsPrescription(bad), bad);
for (const ok of ['اشرب سوائل دافئة', 'SpO2 below 92%', 'خلال 24 ساعة']) assert(!core.containsPrescription(ok), ok);

// Patient language (#161, #185)
for (const m of Object.values(core.PATIENT_MESSAGES)) assert(core.isPatientSafeText(m.ar) && core.isPatientSafeText(m.en));
assert(!core.isPatientSafeText('F1-Score 0.9'));

// Quick check-in (#173)
assert.strictEqual(core.evaluateCheckIn({ breathing: 'better' }).ok, false);
assert.strictEqual(core.evaluateCheckIn({ breathing: 'worse', cough: 'same', fever: 'same', sleep: 'same', planFollowed: 'yes' }).needsFullAssessment, true);
assert.strictEqual(core.evaluateCheckIn({ breathing: 'better', cough: 'better', fever: 'same', sleep: 'same', planFollowed: 'yes' }).trend, 'improving');

// Queue order and SLA (#211, #216)
const queue = [{ ...mk('green', 1, 98), priority: 'normal' }, { ...mk('yellow', 2, 95), priority: 'high' }, { ...mk('red-late', 5, 95), priority: 'urgent' }, { ...mk('hidden-red', 4, 85), priority: 'normal' }];
assert.deepStrictEqual(core.sortTriageQueue(queue).map(c => c.id), ['hidden-red', 'red-late', 'yellow', 'green']);
assert.deepStrictEqual(core.waitingInfo(1e12, 1e12 + 119 * 60000), { minutes: 119, breached: false });
assert.strictEqual(core.waitingInfo(1e12, 1e12 + 120 * 60000).breached, true);
assert.strictEqual(core.waitingInfo(null).minutes, null);

console.log('Respiratory core: all checks passed.');
