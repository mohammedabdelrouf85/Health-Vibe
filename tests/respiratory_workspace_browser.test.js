'use strict';
// #169, #187, #191-#250: the doctor, admin and patient views in a real browser.
// The backend answers are produced by the real analysis code; nothing leaves the machine.
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const puppeteer = require('puppeteer-core');
const { analyse, DEMOS, SNIPPETS } = require('../backend/respiratory-routes');
const ml = require('../backend/respiratory-model');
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
const model = ml.loadModel();
const now = Date.now();
const caseData = { ...DEMOS[2].case, id: 'case-1', isDemo: false, patientId: 'p1', submittedAt: new Date(now).toISOString() };
const earlier = [1, 2, 3, 4].map(i => ({ ...DEMOS[1].case, id: `old-${i}`, isDemo: false, patientId: 'p1', oxygenLevel: 90 + i, submittedAt: new Date(now - i * 864e5).toISOString() }));
const answer = { success: true, header: { name: '<img src=x onerror=window.hacked=1>', age: 67, sex: 'male', smoking: 'current', allergies: 'Penicillin', chronic: null }, analysis: JSON.parse(JSON.stringify(analyse(model, caseData, earlier))), locked: false, waiting: { minutes: 190, breached: true }, snippets: SNIPPETS, checkIns: [], secondOpinions: [], readOnly: false };
const evaluation = JSON.parse(fs.readFileSync(path.join(__dirname, '../backend/models/evaluation.json'), 'utf8'));
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const admin = { evaluation, modelSha256: model.sha256, images: { roc: png, confusion: png }, agreement: { decided: 4, agreed: 3, rate: 75 }, latency: { p95: 4 }, drift: ml.drift(model, []) };

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await puppeteer.launch({ executablePath: browserPath, headless: true, args: ['--no-first-run'] });
  try {
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    page.on('request', r => (r.url().startsWith(origin) || r.url().startsWith('data:') ? r.continue() : r.abort()));
    await page.goto(origin, { waitUntil: 'load', timeout: 30000 });
    await page.waitForFunction(() => window.HealthVibes?.RespiratoryWorkspace && typeof window.callBackend === 'function', { timeout: 15000 });
    const out = await page.evaluate(async (c, reply, adminReply) => {
      const W = window.HealthVibes.RespiratoryWorkspace, r = {}, $ = id => document.getElementById(id);
      const calls = [], released = [];
      window.callBackend = async (url, o) => { calls.push([url, o?.body]); if (url.includes('admin')) return adminReply; if (url.includes('due')) return { due: [{ caseId: 'case-1', day: 3 }] }; if (url.endsWith('check-ins')) return { needsFullAssessment: true }; return reply; };
      window.generateAndApproveReport = async id => { released.push(id); };
      $('app').hidden = false; // signed-in state: a hidden shell cannot take keyboard focus
      document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-doctor'));
      const host = $('doctorReviewPanel'); host.style.display = 'block';
      host.innerHTML = W.shell(c, {});
      const t = performance.now(); await W.load(c); r.ms = performance.now() - t;
      r.text = $('respiratoryWorkspace').innerText; r.hacked = Boolean(window.hacked);
      r.rows = document.querySelectorAll('#rwAnalysis tbody tr').length; r.bars = document.querySelectorAll('.rw-bar').length;
      r.sticky = getComputedStyle(document.querySelector('.rw-banner')).position;
      const key = () => $('doctorRecommendationsInput').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
      $('doctorRecommendationsInput').focus(); key(); r.blockedEmpty = released.length;
      document.querySelector('[data-rw="dir-ltr"]').click(); document.querySelector('[data-rw="snippet"][data-id="tests"]').click(); r.en = $('doctorRecommendationsInput').value;
      document.querySelector('[data-rw="dir-rtl"]').click(); document.querySelector('[data-rw="template"]').click(); r.draft = $('doctorRecommendationsInput').value;
      r.meds = $('doctorMedicationsInput').value;
      $('doctorDiagnosisInput').value = 'Test'; $('doctorRecommendationsInput').focus(); key(); await 0; r.released = released.slice();
      host.innerHTML = W.shell(c, { locked: true }); r.locked = [...host.querySelectorAll('textarea,button')].every(x => x.disabled);
      host.innerHTML = W.shell(c, {}); const real = window.callBackend; window.callBackend = async () => { throw new Error('offline'); };
      await W.load(c); r.offline = $('rwAnalysis').innerText; window.callBackend = real;
      await W.renderAdmin(); r.admin = $('respiratoryAdminPanel').textContent;
      await W.renderCheckIn(); r.questions = document.querySelectorAll('#respiratoryCheckIn select').length;
      host.innerHTML = W.shell(c, {}); await W.load(c);
      return r;
    }, caseData, answer, admin);
    assert.ok(out.ms < 1000, `load took ${out.ms} ms`);
    assert.strictEqual(out.hacked, false, 'Patient text must be escaped.');
    assert.strictEqual(out.rows, 4, 'Current plus the last three assessments.');
    assert.ok(out.bars >= 3); assert.strictEqual(out.sticky, 'sticky');
    assert.match(out.text, /Penicillin/); assert.match(out.text, /resp_rf_v2/); assert.match(out.text, /بيانات صناعية|synthetic/);
    assert.strictEqual(out.blockedEmpty, 0, 'Empty approval must be blocked.');
    assert.match(out.en, /Complete the tests/); assert.match(out.draft, /123|الطوارئ/);
    assert.strictEqual(out.meds, '', 'Medicines are never filled automatically.');
    assert.deepStrictEqual(out.released, ['case-1']); assert.strictEqual(out.locked, true);
    assert.match(out.offline, /غير متاحة|unavailable/); assert.match(out.admin, /75%/); assert.strictEqual(out.questions, 5);
    const shots = process.env.HV_SHOTS;
    for (const [name, width] of [['mobile', 375], ['tablet', 768], ['desktop', 1280]]) {
      await page.setViewport({ width, height: 900 });
      const over = await page.evaluate(() => { const e = document.getElementById('respiratoryWorkspace'); return e.scrollWidth - e.clientWidth; });
      assert.ok(over <= 1, `${name}: content overflows by ${over}px`);
      if (shots) await (await page.$('#respiratoryWorkspace')).screenshot({ path: path.join(shots, `rw-${name}.png`) });
    }
    console.log(`Respiratory workspace in browser: doctor, admin, patient and 3 screen sizes passed (${Math.round(out.ms)} ms load).`);
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exit(1); });
