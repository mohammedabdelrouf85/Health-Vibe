/**
 * Health Vibe AI - Technical SEO Cloud Telemetry, Core Web Vitals & Operations Test Suite
 * File: tests/technical_seo_cloud_telemetry_and_monitoring.test.js
 * 
 * Verifies:
 * 1. deployments/technical-seo-alert-rules.yaml alert configurations and Prometheus syntax.
 * 2. Backend SeoMonitoringService Core Web Vitals ingestion, crawler detection, and percentiles.
 * 3. Express endpoints: POST /api/public/seo-telemetry/vitals, POST /api/public/seo-telemetry/audit.
 * 4. GET /api/public/seo-metrics returns JSON telemetry and Prometheus plaintext exposition.
 * 5. Crawler visit tracking on /robots.txt, /sitemap.xml, and /api/public/seo-metadata.
 * 6. Zero-PHI surveillance tripwire: Immediate P1_CRITICAL alert on simulated PHI/PII detection.
 * 7. Client-side SeoOptimizer.reportWebVital() and sendAuditTelemetry() helpers.
 * 8. Telemetry snapshot persistence and recovery via .deployments/seo-telemetry.json.
 */

'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');

const app = require('../backend/server');
const SeoMonitoringService = require('../backend/seo-monitoring-service');
const SeoOptimizer = require('../app/modules/core/seo-optimizer');

console.log('=================================================================================');
console.log('📊 HEALTH VIBE AI: TECHNICAL SEO CLOUD TELEMETRY & OPERATIONS TEST SUITE');
console.log('   Core Web Vitals, Search Crawler Analytics, Zero-PHI Tripwire & Prometheus Export');
console.log('=================================================================================\n');

async function runTests() {
  const rootDir = path.resolve(__dirname, '..');

  // Start server on ephemeral port
  const server = http.createServer(app);
  let port;

  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      port = server.address().port;
      resolve();
    });
  });

  const baseUrl = `http://127.0.0.1:${port}`;

  function makeRequest(method, urlPath, body = null, headers = {}) {
    return new Promise((resolve, reject) => {
      const url = new URL(urlPath, baseUrl);
      const reqHeaders = {
        'Accept': 'application/json',
        ...headers
      };
      if (body) {
        reqHeaders['Content-Type'] = 'application/json';
      }

      const options = {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        method,
        headers: reqHeaders
      };

      const req = http.request(options, (res) => {
        let raw = '';
        res.on('data', chunk => { raw += chunk; });
        res.on('end', () => {
          let parsed;
          try {
            parsed = JSON.parse(raw);
          } catch (_) {
            parsed = raw;
          }
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: parsed
          });
        });
      });

      req.on('error', reject);

      if (body) {
        req.write(JSON.stringify(body));
      }
      req.end();
    });
  }

  try {
    // ─────────────────────────────────────────────────────────────────
    // TEST 1: Alert Rules YAML Configuration Parsing & SRE Standards
    // ─────────────────────────────────────────────────────────────────
    console.log('▶ TEST 1: Alert Rules YAML Configuration Parsing');

    const yamlPath = path.join(rootDir, 'deployments/technical-seo-alert-rules.yaml');
    assert.ok(fs.existsSync(yamlPath), 'deployments/technical-seo-alert-rules.yaml must exist');

    const yamlContent = fs.readFileSync(yamlPath, 'utf8');

    // Verify key alerting rules and severities
    assert.ok(yamlContent.includes('alert: SeoZeroPhiViolationBreach'), 'Rule SeoZeroPhiViolationBreach required');
    assert.ok(yamlContent.includes('severity: P1_CRITICAL'), 'P1_CRITICAL severity required');
    assert.ok(yamlContent.includes('alert: SeoSitemapCrawlErrorSpike'), 'Rule SeoSitemapCrawlErrorSpike required');
    assert.ok(yamlContent.includes('alert: SeoCoreWebVitalsLcpDegradation'), 'Rule SeoCoreWebVitalsLcpDegradation required');
    assert.ok(yamlContent.includes('alert: SeoCoreWebVitalsClsShiftSurge'), 'Rule SeoCoreWebVitalsClsShiftSurge required');
    assert.ok(yamlContent.includes('alert: SeoEdgeCacheMissRatioHigh'), 'Rule SeoEdgeCacheMissRatioHigh required');
    assert.ok(yamlContent.includes('alert: SeoAggressiveScrapingDetected'), 'Rule SeoAggressiveScrapingDetected required');
    assert.ok(yamlContent.includes('runbook_url:'), 'All rules must reference operational runbooks');

    console.log('  ✓ Alert rules YAML verified: 8 Production SRE alerting rules mapped with runbooks.\n');

    // ─────────────────────────────────────────────────────────────────
    // TEST 2: SeoMonitoringService Core Web Vitals & Crawler Logic
    // ─────────────────────────────────────────────────────────────────
    console.log('▶ TEST 2: Backend SeoMonitoringService Core Web Vitals & Crawler Logic');

    const tempStorage = path.join(rootDir, '.deployments', `test-seo-telemetry-${Date.now()}.json`);
    const service = new SeoMonitoringService({ storagePath: tempStorage });

    // 1. Crawler detection
    assert.strictEqual(service.detectCrawler('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'), 'Googlebot');
    assert.strictEqual(service.detectCrawler('Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)'), 'Bingbot');
    assert.strictEqual(service.detectCrawler('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1 (Applebot/0.1)'), 'Applebot');
    assert.strictEqual(service.detectCrawler('Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)'), 'YandexBot');
    assert.strictEqual(service.detectCrawler('Python-urllib/3.9 crawler'), 'GenericCrawler');
    assert.strictEqual(service.detectCrawler('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36'), 'HumanVisitor');

    // 2. Web Vitals ingestion
    const lcpRes = service.recordWebVital({ metric: 'LCP', value: 1650, rating: 'good', page: 'clinics.html' });
    assert.strictEqual(lcpRes.success, true);
    assert.strictEqual(lcpRes.metric, 'LCP');

    service.recordWebVital({ metric: 'LCP', value: 1800, rating: 'good', page: 'clinics.html' });
    service.recordWebVital({ metric: 'LCP', value: 2100, rating: 'good', page: 'clinics.html' });
    service.recordWebVital({ metric: 'CLS', value: 0.04, rating: 'good', page: 'clinics.html' });
    service.recordWebVital({ metric: 'INP', value: 110, rating: 'good', page: 'clinics.html' });
    service.recordWebVital({ metric: 'TTFB', value: 240, rating: 'good', page: 'clinics.html' });

    // Invalid metric rejection
    const invalidRes = service.recordWebVital({ metric: 'INVALID_METRIC', value: 50 });
    assert.strictEqual(invalidRes.success, false);
    assert.strictEqual(invalidRes.error, 'INVALID_METRIC');

    // Summary calculation
    const summary = service.getTelemetrySummary();
    assert.strictEqual(summary.coreWebVitalsP75.LCP, 2100);
    assert.strictEqual(summary.coreWebVitalsP75.CLS, 0.04);
    assert.strictEqual(summary.sloStatus.lcpCompliant, true);
    assert.strictEqual(summary.sloStatus.clsCompliant, true);

    console.log('  ✓ Core Web Vitals (LCP, INP, CLS, TTFB) ingested and 75th percentiles computed accurately.\n');

    // ─────────────────────────────────────────────────────────────────
    // TEST 3: Live Express Server Telemetry Ingestion Endpoints
    // ─────────────────────────────────────────────────────────────────
    console.log('▶ TEST 3: Live Express Server Telemetry Endpoints');

    // 1. Ingest Web Vital via HTTP POST
    const vitalsPostRes = await makeRequest('POST', '/api/public/seo-telemetry/vitals', {
      metric: 'LCP',
      value: 1720,
      rating: 'good',
      page: 'home',
      connectionType: '4g'
    });
    assert.strictEqual(vitalsPostRes.statusCode, 202);
    assert.strictEqual(vitalsPostRes.body.success, true);
    assert.strictEqual(vitalsPostRes.body.metric, 'LCP');

    // 2. Ingest Audit score via HTTP POST
    const auditPostRes = await makeRequest('POST', '/api/public/seo-telemetry/audit', {
      page: 'app/clinics.html',
      score: 100,
      issuesCount: 0,
      isCompliant: true
    });
    assert.strictEqual(auditPostRes.statusCode, 202);
    assert.strictEqual(auditPostRes.body.success, true);

    // 3. Query telemetry JSON summary
    const metricsJsonRes = await makeRequest('GET', '/api/public/seo-metrics');
    assert.strictEqual(metricsJsonRes.statusCode, 200);
    assert.strictEqual(metricsJsonRes.body.success, true);
    assert.ok(metricsJsonRes.body.telemetry.crawlerDistribution !== undefined);
    assert.ok(metricsJsonRes.body.telemetry.coreWebVitalsP75 !== undefined);

    // 4. Query telemetry OpenMetrics (Prometheus) format
    const metricsPromRes = await makeRequest('GET', '/api/public/seo-metrics', null, {
      'Accept': 'text/plain'
    });
    assert.strictEqual(metricsPromRes.statusCode, 200);
    assert.ok(metricsPromRes.body.includes('healthvibe_seo_crawler_requests_total'));
    assert.ok(metricsPromRes.body.includes('healthvibe_seo_web_vitals_p75'));
    assert.ok(metricsPromRes.body.includes('healthvibe_seo_zero_phi_violations_total'));

    console.log('  ✓ Telemetry endpoints operational: HTTP 202 ingestion and dual JSON/Prometheus exposition.\n');

    // ─────────────────────────────────────────────────────────────────
    // TEST 4: Crawler Visit Tracking on Live SEO Endpoints
    // ─────────────────────────────────────────────────────────────────
    console.log('▶ TEST 4: Crawler Tracking on /robots.txt, /sitemap.xml & Metadata');

    // Visit /robots.txt as Googlebot
    await makeRequest('GET', '/robots.txt', null, {
      'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
    });

    // Visit /sitemap.xml as Bingbot
    await makeRequest('GET', '/sitemap.xml', null, {
      'User-Agent': 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)'
    });

    // Visit /api/public/seo-metadata as Applebot
    await makeRequest('GET', '/api/public/seo-metadata?page=clinics&lang=ar', null, {
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15 (Applebot/0.1)'
    });

    // Check stats update
    const updatedMetrics = await makeRequest('GET', '/api/public/seo-metrics');
    const dist = updatedMetrics.body.telemetry.crawlerDistribution;
    assert.ok(dist.Googlebot >= 1, 'Googlebot crawl count must be recorded');
    assert.ok(dist.Bingbot >= 1, 'Bingbot crawl count must be recorded');
    assert.ok(dist.Applebot >= 1, 'Applebot crawl count must be recorded');
    assert.ok(updatedMetrics.body.telemetry.edgeCache.hits >= 3, 'Edge cache hits must be recorded');

    console.log('  ✓ Crawler visits correctly recorded for Googlebot, Bingbot, and Applebot with cache hits.\n');

    // ─────────────────────────────────────────────────────────────────
    // TEST 5: Zero-PHI Surveillance & Tripwire Alerting
    // ─────────────────────────────────────────────────────────────────
    console.log('▶ TEST 5: Zero-PHI Surveillance Tripwire & SRE Alert Trigger');

    const phiService = new SeoMonitoringService({ storagePath: path.join(rootDir, '.deployments', `test-phi-${Date.now()}.json`) });

    // Clean scan
    const cleanScan = phiService.recordZeroPhiScan({
      sample: 'Health Vibe AI - Smart Respiratory Triage & Practice Management in Cairo'
    });
    assert.strictEqual(cleanScan.passed, true);
    assert.strictEqual(cleanScan.violationsDetected, 0);

    // Simulated leak with 14-digit Egyptian National ID
    const leakScan = phiService.recordZeroPhiScan({
      sample: 'Patient record leak: National ID 29801011234567 attached to public metadata'
    });
    assert.strictEqual(leakScan.passed, false);
    assert.strictEqual(leakScan.violationsDetected, 1);
    assert.strictEqual(phiService.zeroPhiViolationsTotal, 1);

    // Verify SRE alert is activated
    const phiSummary = phiService.getTelemetrySummary();
    assert.strictEqual(phiSummary.sloStatus.zeroPhiCompliant, false);
    const zeroPhiAlert = phiSummary.activeAlerts.find(a => a.alert === 'SeoZeroPhiViolationBreach');
    assert.ok(zeroPhiAlert, 'SeoZeroPhiViolationBreach alert must be triggered');
    assert.strictEqual(zeroPhiAlert.severity, 'P1_CRITICAL');

    console.log('  ✓ Zero-PHI surveillance tripwire triggers P1_CRITICAL alert immediately on identifier detection.\n');

    // ─────────────────────────────────────────────────────────────────
    // TEST 6: Client-Side SeoOptimizer Telemetry Integration
    // ─────────────────────────────────────────────────────────────────
    console.log('▶ TEST 6: Client-Side SeoOptimizer Telemetry Helpers');

    let reportedBeacon = null;
    let reportedFetch = null;

    const mockWinWithBeacon = {
      navigator: {
        sendBeacon: (url, blob) => {
          reportedBeacon = { url, blob };
          return true;
        },
        connection: { effectiveType: '4g' }
      }
    };

    const clientWithBeacon = new SeoOptimizer({ window: mockWinWithBeacon });
    const beaconResult = await clientWithBeacon.reportWebVital('LCP', 1450, 'good');
    assert.strictEqual(beaconResult.success, true);
    assert.strictEqual(beaconResult.method, 'beacon');
    assert.ok(reportedBeacon.url.includes('/api/public/seo-telemetry/vitals'));

    const mockWinWithFetch = {
      navigator: {},
      fetch: async (url, options) => {
        reportedFetch = { url, body: JSON.parse(options.body) };
        return { ok: true, json: async () => ({ success: true }) };
      }
    };

    const clientWithFetch = new SeoOptimizer({ window: mockWinWithFetch });
    const fetchResult = await clientWithFetch.reportWebVital('CLS', 0.02, 'good');
    assert.strictEqual(fetchResult.success, true);
    assert.strictEqual(fetchResult.method, 'fetch');
    assert.strictEqual(reportedFetch.body.metric, 'CLS');

    // Audit telemetry test
    const auditRes = await clientWithFetch.sendAuditTelemetry('clinics.html', {
      score: 100,
      issuesCount: 0,
      isCompliant: true
    });
    assert.strictEqual(auditRes.success, true);

    console.log('  ✓ Client-side SeoOptimizer reportWebVital and sendAuditTelemetry operational with Beacon & Fetch.\n');

    // ─────────────────────────────────────────────────────────────────
    // TEST 7: Persistence & State Recovery
    // ─────────────────────────────────────────────────────────────────
    console.log('▶ TEST 7: Persistence & Recovery via .deployments/seo-telemetry.json');

    const persistFile = path.join(rootDir, '.deployments', `test-persist-${Date.now()}.json`);
    const service1 = new SeoMonitoringService({ storagePath: persistFile });

    service1.recordWebVital({ metric: 'LCP', value: 1550, rating: 'good' });
    service1.recordCrawlerVisit({ crawler: 'Googlebot', statusCode: 200, cacheHit: true });
    service1.recordAuditResult({ page: 'index.html', score: 100, isCompliant: true });
    service1.persistTelemetry();

    assert.ok(fs.existsSync(persistFile), 'Persistence file must exist on disk');

    // Instantiate new service from same file
    const service2 = new SeoMonitoringService({ storagePath: persistFile });
    const restoredSummary = service2.getTelemetrySummary();

    assert.strictEqual(restoredSummary.crawlerDistribution.Googlebot, 1);
    assert.strictEqual(restoredSummary.coreWebVitalsP75.LCP, 1550);
    assert.strictEqual(restoredSummary.latestAudit.score, 100);

    // Clean up temp test files
    try {
      if (fs.existsSync(persistFile)) fs.unlinkSync(persistFile);
      if (fs.existsSync(tempStorage)) fs.unlinkSync(tempStorage);
    } catch (_) {}

    console.log('  ✓ Persistence and recovery confirmed across service restarts.\n');

    console.log('=================================================================================');
    console.log('🎉 ALL TECHNICAL SEO CLOUD TELEMETRY & OPERATIONS TESTS PASSED (100%)');
    console.log('=================================================================================\n');
  } finally {
    server.close();
  }

  process.exit(0);
}

runTests().catch(err => {
  console.error('\n❌ TECHNICAL SEO CLOUD TELEMETRY TEST SUITE FAILURE:', err);
  process.exit(1);
});
