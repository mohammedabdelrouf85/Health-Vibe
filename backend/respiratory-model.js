'use strict';
/**
 * Respiratory model inference in Node (#137, #142, #143, #147, #152, #167).
 * Runs the forest exported by ml_models/train_respiratory_model.py. The file is
 * hash-checked before use; a changed file is refused rather than trusted.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { performance } = require('perf_hooks');

const MODEL_DIR = path.join(__dirname, 'models');
const LEVELS = { cough: ['none', 'mild', 'moderate', 'severe'], progression: ['improving', 'stable', 'worsening'] };

function loadModel(dir = MODEL_DIR) {
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  const name = `${manifest.active}.json`;
  const text = fs.readFileSync(path.join(dir, name), 'utf8').replace(/\r\n/g, '\n');
  const digest = crypto.createHash('sha256').update(text).digest('hex');
  if (digest !== manifest.files[name]) throw new Error('MODEL_INTEGRITY_CHECK_FAILED');
  return { ...JSON.parse(text), sha256: digest };
}

/** Maps a clean feature row to numbers; unknown stays null until imputation. */
function encode(features, names) {
  return names.map(name => {
    const v = features[name];
    if (v === null || v === undefined) return null;
    if (LEVELS[name]) { const i = LEVELS[name].indexOf(v); return i < 0 ? null : i; }
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  });
}

function runForest(part, row) {
  // scikit-learn compares single-precision inputs with double thresholds.
  const x = row.map((v, i) => Math.fround(v === null ? part.impute[i] : v));
  const raw = [0, 0, 0];
  for (const t of part.trees) {
    let n = 0;
    while (t.left[n] !== -1) n = x[t.feature[n]] <= t.threshold[n] ? t.left[n] : t.right[n];
    for (let k = 0; k < 3; k++) raw[k] += t.value[n][k] / part.trees.length;
  }
  const calibrated = raw.map((p, k) => 1 / (1 + Math.exp(part.calibration[k].a * p + part.calibration[k].b)));
  const total = calibrated.reduce((a, b) => a + b, 0);
  return { x, proba: calibrated.map(p => p / total) };
}

/** Path-dependent TreeSHAP (Lundberg et al. 2018, algorithm 2) for one class. */
function treeShap(part, x, cls) {
  const phi = new Array(x.length).fill(0);
  for (const t of part.trees) {
    const extend = (m, pz, po, pi) => {
      const p = m.map(e => ({ ...e }));
      const l = p.length;
      p.push({ d: pi, z: pz, o: po, w: l === 0 ? 1 : 0 });
      for (let i = l - 1; i >= 0; i--) {
        p[i + 1].w += po * p[i].w * (i + 1) / (l + 1);
        p[i].w = pz * p[i].w * (l - i) / (l + 1);
      }
      return p;
    };
    const unwind = (m, i) => {
      const l = m.length - 1;
      const p = m.map(e => ({ ...e }));
      const { o, z } = m[i];
      let n = p[l].w;
      for (let j = l - 1; j >= 0; j--) {
        if (o !== 0) {
          const tmp = p[j].w;
          p[j].w = n * (l + 1) / ((j + 1) * o);
          n = tmp - p[j].w * z * (l - j) / (l + 1);
        } else {
          p[j].w = p[j].w * (l + 1) / (z * (l - j));
        }
      }
      for (let j = i; j < l; j++) { p[j].d = p[j + 1].d; p[j].z = p[j + 1].z; p[j].o = p[j + 1].o; }
      p.pop();
      return p;
    };
    const walk = (n, m, pz, po, pi) => {
      m = extend(m, pz, po, pi);
      if (t.left[n] === -1) {
        for (let i = 1; i < m.length; i++) {
          const w = unwind(m, i).reduce((s, e) => s + e.w, 0);
          phi[m[i].d] += w * (m[i].o - m[i].z) * t.value[n][cls] / part.trees.length;
        }
        return;
      }
      const f = t.feature[n];
      const [hot, cold] = x[f] <= t.threshold[n] ? [t.left[n], t.right[n]] : [t.right[n], t.left[n]];
      let iz = 1, io = 1;
      const k = m.findIndex((e, i) => i > 0 && e.d === f);
      if (k > 0) { iz = m[k].z; io = m[k].o; m = unwind(m, k); }
      walk(hot, m, iz * t.cover[hot] / t.cover[n], io, f);
      walk(cold, m, iz * t.cover[cold] / t.cover[n], 0, f);
    };
    walk(0, [], 1, 1, -1);
  }
  return phi;
}

const LABELS = {
  age: ['العمر', 'Age'], spo2: ['نسبة الأكسجين', 'SpO2'], respiratory_rate: ['معدل التنفس', 'Respiratory rate'], temperature: ['الحرارة', 'Temperature'],
  heart_rate: ['النبض', 'Heart rate'], symptom_days: ['مدة الأعراض', 'Symptom duration'], dyspnea: ['ضيق التنفس', 'Dyspnea'], chest_pain: ['ألم الصدر', 'Chest pain'],
  asthma: ['الربو', 'Asthma'], copd: ['السدة الرئوية', 'COPD'], smoking: ['التدخين', 'Smoking'], pregnancy: ['الحمل', 'Pregnancy'],
  cardiovascular: ['مرض القلب', 'Cardiovascular disease'], diabetes: ['السكري', 'Diabetes'], cough: ['شدة الكحة', 'Cough severity'], progression: ['تطور الأعراض', 'Symptom progression']
};

function predict(model, features) {
  const started = performance.now();
  const submodel = features.spo2 === null || features.spo2 === undefined ? 'symptoms_only' : 'full';
  const part = model[submodel];
  const row = encode(features, part.features);
  const { x, proba } = runForest(part, row);
  const cls = proba[2] >= part.threshold ? 2 : proba[1] > proba[0] ? 1 : 0;
  const phi = treeShap(part, x, 2);
  const factors = part.features
    .map((name, i) => ({ feature: name, labelAr: LABELS[name][0], labelEn: LABELS[name][1], value: features[name] ?? null, contribution: Math.round(phi[i] * 10000) / 10000 }))
    .filter(f => f.value !== null && Math.abs(f.contribution) >= 0.001)
    .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));
  return {
    risk_class: model.classes[cls],
    risk_score: Math.round((proba[2] + 0.5 * proba[1]) * 100),
    confidence: Math.round(proba[cls] * 1000) / 1000,
    probabilities: Object.fromEntries(model.classes.map((c, i) => [c, Math.round(proba[i] * 10000) / 10000])),
    top_factors: factors.slice(0, 3),
    contributions: factors.slice(0, 8),
    imputed: part.features.filter((_, i) => row[i] === null),
    submodel,
    model_version: model.version,
    clinically_validated: model.clinically_validated,
    inference_time_ms: Math.round((performance.now() - started) * 100) / 100
  };
}

const BOUNDS = { age: [0, 130], spo2: [50, 100], respiratory_rate: [5, 60], temperature: [34, 43], heart_rate: [20, 250], symptom_days: [0, 365] };

/** Same contract as ml_models/feature_schema.py. Impossible values are rejected (#146). */
function validateFeatures(features) {
  return Object.entries(BOUNDS).filter(([k, [min, max]]) => features[k] !== null && features[k] !== undefined && !(typeof features[k] === 'number' && features[k] >= min && features[k] <= max)).map(([k]) => k);
}

const yes = v => (v === 'yes' ? true : v === 'no' ? false : null);

/** Builds model features from a stored case read by the shared clinical core. */
function featuresFromCase(f) {
  // The form only offers asthma and pregnancy. Anything it does not ask about stays unknown.
  const risk = key => (f.riskKeys.includes(key) ? true : f.riskKeys.length && ['asthma', 'pregnancy'].includes(key) ? false : null);
  return {
    age: f.age, spo2: f.spo2, respiratory_rate: f.respiratoryRate, temperature: f.temperature, heart_rate: f.heartRate, symptom_days: f.durationDays,
    dyspnea: Boolean(f.dyspnea), chest_pain: yes(f.chestPain),
    asthma: risk('asthma'), copd: risk('copd'), pregnancy: risk('pregnancy'), cardiovascular: risk('cardiovascular'), diabetes: risk('diabetes'),
    smoking: f.smokingStatus === 'current' ? true : ['never', 'former'].includes(f.smokingStatus) ? false : null,
    cough: LEVELS.cough.includes(f.coughSeverity) ? f.coughSeverity : f.coughNature === 'none' ? 'none' : null,
    progression: { improving: 'improving', better: 'improving', stable: 'stable', worsening: 'worsening', worse: 'worsening' }[f.progression] || null
  };
}

/** Population stability index per feature against the training quintiles (#144). */
function drift(model, rows) {
  const out = [];
  const reference = model.training_reference;
  for (const [i, name] of model.full.features.entries()) {
    const values = rows.map(r => encode(r, model.full.features)[i]).filter(v => v !== null);
    if (values.length < 30) { out.push({ feature: name, n: values.length, psi: null, level: 'insufficient_data' }); continue; }
    const base = reference._quintiles[name], edges = reference[name].edges;
    const now = [0, 0, 0, 0, 0];
    values.forEach(v => { now[edges.filter(e => v >= e).length]++; });
    const total = base.reduce((a, b) => a + b, 0);
    const psi = base.reduce((s, b, k) => { const p = Math.max(b / total, 0.001), q = Math.max(now[k] / values.length, 0.001); return s + (q - p) * Math.log(q / p); }, 0);
    out.push({ feature: name, n: values.length, psi: Math.round(psi * 1000) / 1000, level: psi >= 0.25 ? 'high' : psi >= 0.1 ? 'moderate' : 'low' });
  }
  return out;
}

module.exports = { loadModel, predict, treeShap, runForest, encode, validateFeatures, featuresFromCase, drift, LABELS };
