'use strict';
// #131-#190: shared disease class, honest metrics, preprocessing commands and frozen test data.
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const core = require('../app/modules/assessment/respiratory-core');
const { BaseDiseaseModule, RespiratoryDiseaseModule } = require('../app/modules/disease/base-disease-module');

assert.throws(() => new BaseDiseaseModule({ id: 'x' }), /must be extended/);
const lungs = new RespiratoryDiseaseModule(core);
assert.strictEqual(lungs.assess({ oxygenLevel: 85, priority: 'routine' }).tier, 'urgent', 'A red flag must raise the level.');
assert.strictEqual(lungs.assess({ oxygenLevel: 98, priority: 'high' }).tier, 'high', 'The recorded level must not be lowered.');
assert.strictEqual(lungs.assess({}).tier, null, 'No data must not look normal.');
assert.strictEqual(lungs.assess({ oxygenLevel: 98 }).requiresDoctorApproval, true);
class Broken extends BaseDiseaseModule { constructor() { super({ id: 'b', nameAr: 'ب', nameEn: 'B', version: '1' }); } }
assert.throws(() => new Broken().assess({}), /not implemented/);

// Published numbers must equal the saved evaluation, and invented ones must not come back.
const evaluation = JSON.parse(read('backend/models/evaluation.json'));
assert.strictEqual(evaluation.clinically_validated, false);
const pitch = read('app/pitch.html');
['urgent_sensitivity', 'urgent_specificity', 'urgent_auc'].forEach(k => assert.ok(pitch.includes(evaluation.test.symptoms_only[k].toFixed(3)), `pitch.html must show ${k}.`));
['README.md', 'ml_models/README.md', 'ml_models/training_pipeline.py', 'backend/model-governance-service.js', 'backend/model-governance-state.json'].forEach(f =>
  assert.ok(!/96\.2|0\.974|0\.951|12,000/.test(read(f)), `${f} still has an unsupported metric.`));
assert.ok(!/>94\.8%<|>340 ms</.test(read('app/index.html')), 'Admin page must not ship sample metrics.');

// #182/#183: model files match their recorded hashes.
const manifest = JSON.parse(read('ml_models/artifacts/manifest.json'));
Object.entries(manifest.files).forEach(([name, hash]) => assert.strictEqual(
  crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'ml_models/artifacts', name))).digest('hex'), hash, `${name} changed after release.`));

// The doctor cockpit must not invent findings or prescribe.
const cockpit = read('app/modules/doctor/doctor-review-cockpit.js');
assert.ok(!/Salbutamol|122\/78|0100 000 0000|37\.2°C|Clear bilateral/.test(cockpit), 'Cockpit contains invented clinical values.');
console.log('Respiratory governance: shared class, honest metrics, model hashes and cockpit checks passed.');
