'use strict';
// #141-#143, #147, #167, #176: Node must reproduce the Python model exactly.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const m = require('../backend/respiratory-model');
const root = path.join(__dirname, '..');
const model = m.loadModel();

model.parity.forEach((p, i) => {
  const full = m.runForest(model.full, p.input);
  full.proba.forEach((v, k) => assert.ok(Math.abs(v - p.full[k]) < 1e-9, `row ${i} class ${k}: ${v} vs ${p.full[k]}`));
  m.treeShap(model.full, full.x, 2).forEach((v, k) => assert.ok(Math.abs(v - p.urgent_shap[k]) < 1e-6, `row ${i} SHAP ${model.full.features[k]}: ${v} vs ${p.urgent_shap[k]}`));
  const short = p.input.filter((_, k) => model.symptoms_only.features.includes(model.full.features[k]));
  m.runForest(model.symptoms_only, short).proba.forEach((v, k) => assert.ok(Math.abs(v - p.symptoms_only[k]) < 1e-9));
});

const base = { age: 45, spo2: 97, respiratory_rate: 16, temperature: 37, heart_rate: 80, symptom_days: 3, dyspnea: false, chest_pain: false, cough: 'mild', progression: 'stable', asthma: false, copd: false, smoking: false, pregnancy: false, cardiovascular: false, diabetes: false };
assert.strictEqual(m.predict(model, { ...base, spo2: 82, respiratory_rate: 34, dyspnea: true }).risk_class, 'urgent');
assert.strictEqual(m.predict(model, { ...base, spo2: null }).submodel, 'symptoms_only');
const empty = m.predict(model, {});
assert.ok(['normal', 'high', 'urgent'].includes(empty.risk_class) && empty.top_factors.length === 0, 'All-missing input must not crash or invent factors.');
assert.deepStrictEqual(m.validateFeatures({ ...base, spo2: 140, age: -3, temperature: NaN }).sort(), ['age', 'spo2', 'temperature']);
const times = Array.from({ length: 50 }, () => m.predict(model, base).inference_time_ms).sort((a, b) => a - b);
assert.ok(times[48] < 300, `inference must stay under 300 ms, got ${times[48]}`);

// Tampering is refused.
const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'hv-model-'));
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'backend/models/manifest.json'), 'utf8'));
fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest));
fs.writeFileSync(path.join(dir, `${manifest.active}.json`), JSON.stringify({ ...model, sha256: undefined }));
assert.throws(() => m.loadModel(dir), /INTEGRITY/);

// Same files in both places, versions match the pins, honest labels present.
const same = (a, b) => assert.strictEqual(fs.readFileSync(path.join(root, a), 'utf8').replace(/\r\n/g, '\n'), fs.readFileSync(path.join(root, b), 'utf8').replace(/\r\n/g, '\n'), `${a} and ${b} differ`);
same('app/modules/assessment/respiratory-core.js', 'backend/shared/respiratory-core.js');
same(`ml_models/artifacts/${manifest.active}.json`, `backend/models/${manifest.active}.json`);
const pins = fs.readFileSync(path.join(root, 'requirements.txt'), 'utf8');
for (const lib of ['scikit-learn', 'numpy']) assert.ok(pins.includes(`${lib}==${manifest.environment[lib]}`), `${lib} differs from requirements.txt`);
assert.strictEqual(manifest.clinically_validated, false);
assert.match(fs.readFileSync(path.join(root, 'ml_models/MODEL_CARD.md'), 'utf8'), /synthetic/i);
console.log(`Respiratory model: parity, SHAP, edge cases, integrity and speed passed (p98 ${times[48]} ms).`);
