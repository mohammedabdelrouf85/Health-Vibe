'use strict';
// Tasks #117-#130, #141, #163, #167: drives the real form in a real browser.
// External requests are blocked, so nothing reaches Firebase or any live system.
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer-core');

const appDir = path.join(__dirname, '..', 'app');
const browserPath = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe', '/usr/bin/google-chrome', '/usr/bin/chromium-browser', '/usr/bin/chromium', process.env.CHROME_BIN].find(p => p && fs.existsSync(p));
if (!browserPath) { console.log('SKIPPED: no Chromium-based browser found.'); process.exit(0); }

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const file = path.normalize(path.join(appDir, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html')));
  if (!file.startsWith(appDir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

// 20 standard cases: [name, inputs, expected priority]
const CASES = [
  ['mild cold', { o2: 98 }, 'normal'],
  ['healthy, no cough', { o2: 99, cough: 'none' }, 'normal'],
  ['no oximeter, mild', { o2: null }, 'normal'],
  ['no oximeter, new confusion', { o2: null, ext: { confusion: 'yes' } }, 'urgent'],
  ['SpO2 94, dyspnea', { o2: 94, mmrc: 2 }, 'high'],
  ['SpO2 91', { o2: 91 }, 'high'],
  ['SpO2 88', { o2: 88 }, 'urgent'],
  ['SpO2 50 (lowest accepted)', { o2: 50 }, 'urgent'],
  ['SpO2 100 (highest accepted)', { o2: 100 }, 'normal'],
  ['cyanosis chip with normal SpO2', { o2: 98, critical: ['cyanosis'] }, 'urgent'],
  ['hemoptysis chip', { o2: 97, critical: ['hemoptysis'] }, 'urgent'],
  ['blood-streaked sputum', { o2: 97, cough: 'productive', sputum: 'blood_streaked' }, 'urgent'],
  ['orthopnea', { o2: 97, ext: { orthopnea: 'yes' } }, 'high'],
  ['bilateral leg edema with dyspnea', { o2: 97, mmrc: 1, ext: { legEdema: 'both_legs' } }, 'high'],
  ['one leg swollen with chest pain', { o2: 97, chestPain: 'yes', chestPainType: 'pleuritic', ext: { legEdema: 'one_leg' } }, 'urgent'],
  ['weight loss with 70-day cough', { o2: 97, coughDays: '70', ext: { weightLoss: 'yes' } }, 'high'],
  ['speaks single words', { o2: 95, mmrc: 4, ext: { speechAbility: 'words' } }, 'urgent'],
  ['respiratory rate 34', { o2: 96, rr: '34' }, 'urgent'],
  ['fever entered in Fahrenheit', { o2: 98, temp: '101.3' }, 'normal'],
  ['contradictory: no cough but severe chip', { o2: 98, cough: 'none', critical: ['severeDyspnea'] }, 'urgent']
];

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await puppeteer.launch({ executablePath: browserPath, headless: true, args: ['--no-first-run'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setRequestInterception(true);
    page.on('request', r => (r.url().startsWith(origin) || r.url().startsWith('data:') ? r.continue() : r.abort()));
    await page.evaluateOnNewDocument(() => { window.firebase = undefined; });
    await page.goto(origin, { waitUntil: 'load', timeout: 30000 });
    await page.waitForFunction(() => window.HealthVibes?.RespiratoryForm && typeof window.buildAssessmentModel === 'function', { timeout: 15000 }).catch(() => {
      throw new Error(`Application did not start. Page errors: ${errors.slice(0, 5).join(' | ')}`);
    });

    const ui = await page.evaluate(() => {
      const form = window.HealthVibes.RespiratoryForm;
      const press = (k, v) => document.querySelector(`[data-resp-field="${k}"][data-resp-value="${v}"]`).click();
      press('orthopnea', 'yes'); press('legEdema', 'both_legs');
      [3, 4, 3, 4, 3].forEach((v, i) => { document.getElementById(`respExt_act_${i}`).value = v; });
      document.getElementById('respExt_heightCm').value = '170';
      document.getElementById('respExt_weightKg').value = '90';
      const draft = window.gatherAssessmentDraftFields();
      form.apply({});
      const cleared = form.read();
      window.applyAssessmentDraftFields(draft);
      const restored = form.normalize().value;
      document.getElementById('oxygenNotMeasured').click();
      const disabled = document.getElementById('oxygenInput').disabled;
      document.getElementById('oxygenNotMeasured').click();
      document.getElementById('respExt_pefMeasured').value = '5000';
      const invalid = form.validate(true);
      form.apply({});
      return { cleared, restored, disabled, invalid, defaultO2: document.getElementById('oxygenInput').defaultValue, choices: document.querySelectorAll('[data-resp-field]').length };
    });
    assert.strictEqual(ui.cleared.orthopnea, 'unknown');
    assert.strictEqual(ui.restored.orthopnea, 'yes', 'Draft must restore choices.');
    assert.strictEqual(ui.restored.legEdema, 'both_legs');
    assert.deepStrictEqual([ui.restored.act.score, ui.restored.bmi.value], [17, 31.1]);
    assert.strictEqual(ui.disabled, true);
    assert.strictEqual(ui.invalid[0].field, 'respExt_pefMeasured');
    assert.strictEqual(ui.defaultO2, '', 'Oxygen must not be pre-filled with a normal value.');

    const results = await page.evaluate(cases => {
      window.firebase = window.firebase || {};
      const stamp = { serverTimestamp: () => 'SERVER_TIME' };
      if (!window.firebase.firestore) window.firebase.firestore = { FieldValue: stamp };
      return cases.map(([name, x]) => {
        try {
          const cough = x.cough || 'dry';
          const model = window.buildAssessmentModel({
            user: { uid: 'test-patient', email: '' }, oxygenLevel: x.o2, oxygenNotMeasured: x.o2 === null, breathingRaw: x.mmrc ? 'yes' : 'no', mmrcScore: x.mmrc || 0,
            coughRaw: cough === 'none' ? 'none' : 'mild', coughNatureRaw: cough, sputumColorRaw: x.sputum || null, coughDurationRaw: cough === 'none' ? null : (x.coughDays || '3'),
            symptomDurationRaw: '3', temperatureRaw: x.temp || '', respiratoryRateRaw: x.rr || '', chestPainRaw: x.chestPain || 'no', chestPainTypeRaw: x.chestPainType,
            smokingHistoryRaw: { status: 'never', shisha: 'no', vaping: 'no', passiveSmoke: 'no' }, atopyHistoryRaw: { nasalAllergy: 'unknown', eczema: 'unknown', childhoodAsthma: 'unknown', familyAsthma: 'unknown', familyPulmonaryFibrosis: 'unknown' },
            extendedRaw: x.ext || {}, criticalSymptomsRaw: x.critical || [], assignedDoctorId: 'doctor-1'
          });
          const doc = window.HealthVibes.RespiratoryCore.prepareCaseForPatientCreate(model);
          return { name, priority: doc.priority, status: doc.status, temperature: doc.temperature, keys: Object.keys(doc), o2: doc.oxygenLevel, oxygenStatus: doc.oxygenStatus, requested: doc.requestedDoctorId };
        } catch (e) { return { name, error: e.message }; }
      });
    }, CASES);

    results.forEach((r, i) => {
      assert.ok(!r.error, `${r.name}: ${r.error}`);
      assert.strictEqual(r.priority, CASES[i][2], `${r.name}: expected ${CASES[i][2]}, got ${r.priority}`);
      assert.strictEqual(r.status, 'triaged', `${r.name}: must wait for doctor review`);
      ['assignedDoctorId', 'approvedAt', 'doctorNotes', 'approvingDoctorId', 'doctorSignature'].forEach(k => assert.ok(!r.keys.includes(k), `${r.name}: ${k} belongs to the server`));
      assert.strictEqual(r.requested, 'doctor-1');
    });
    assert.strictEqual(results[2].oxygenStatus, 'not-measured');
    assert.ok(!results[2].keys.includes('oxygenLevel'));
    assert.strictEqual(results[18].temperature, 38.5, 'Fahrenheit must be stored in Celsius.');
    console.log(`Respiratory form in browser: UI checks and ${results.length} standard cases passed.`);
    const relevant = errors.filter(e => !/firebase/i.test(e));
    if (relevant.length) console.log('Page errors:', relevant.slice(0, 5));
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error(e.message); server.close(); process.exit(1); });
