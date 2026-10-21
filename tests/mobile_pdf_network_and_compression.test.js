/**
 * Health Vibe AI - Mobile PDF Download & Network Compression Test Suite
 * Version: 2.1.0 | Weak Mobile Network Throttling, Quota Cache & 300KB SLA
 * 
 * Tests:
 * 1. Network Information API condition detection (2G/3G/Save-Data).
 * 2. Simulated 2G weak mobile connection download with chunked progress stream.
 * 3. Strict 300KB SLA mobile quota budget enforcement.
 * 4. Quota-saving offline cache (0ms instant second load, 0 bytes cellular quota).
 * 5. Flaky network drop resilience with automatic exponential backoff retries.
 * 6. Arabic mobile download telemetry badge rendering.
 * 7. FastApiUiConnector downloadReportPdf integration with mobile optimization.
 */

const assert = require('node:assert/strict');
const path = require('node:path');
const { MobilePdfDownloader, MAX_MOBILE_BUDGET_BYTES } = require('../app/modules/reports/mobile-pdf-downloader.js');
const FastApiUiConnector = require('../app/modules/core/fastapi-ui-connector.js');

console.log('==================================================================');
console.log('📶 HEALTH VIBE AI: MOBILE PDF NETWORK & COMPRESSION TEST SUITE');
console.log('   Weak Mobile Links (2G/3G), 300KB SLA, Progress & Quota Cache');
console.log('==================================================================\n');

(async function runTestSuite() {
  let passedCount = 0;

  // ──────────────────────────────────────────────────────────────────────────
  // TEST 1: Network Information API Condition Detection
  // ──────────────────────────────────────────────────────────────────────────
  console.log('▶ TEST 1: Network Information API Condition Detection');
  {
    // Test default environment
    const netDefault = MobilePdfDownloader.detectNetworkCondition();
    assert.equal(typeof netDefault.effectiveType, 'string');
    assert.equal(typeof netDefault.saveData, 'boolean');

    // Simulate 2G environment via customNavigator parameter
    const mock2GNav = {
      connection: {
        effectiveType: '2g',
        saveData: true,
        downlink: 0.15,
        rtt: 750
      }
    };
    const net2G = MobilePdfDownloader.detectNetworkCondition(mock2GNav);
    assert.equal(net2G.effectiveType, '2g');
    assert.equal(net2G.saveData, true);
    assert.equal(net2G.isWeakMobile, true, '2G must be classified as weak mobile');

    // Simulate 3G environment via mockNetworkConnection
    global.mockNetworkConnection = {
      effectiveType: '3g',
      saveData: false,
      downlink: 0.8,
      rtt: 350
    };
    const net3G = MobilePdfDownloader.detectNetworkCondition();
    assert.equal(net3G.effectiveType, '3g');
    assert.equal(net3G.isWeakMobile, true, '3G must be classified as weak mobile');
    delete global.mockNetworkConnection;

    console.log('  ✓ Correctly detects 2G/3G cellular networks and data-saver mode.');
    passedCount++;
  }

  // ──────────────────────────────────────────────────────────────────────────
  // TEST 2: Simulated 2G Weak Mobile Download with Chunked Stream Progress
  // ──────────────────────────────────────────────────────────────────────────
  console.log('▶ TEST 2: Simulated 2G Weak Mobile Download & Chunked Progress Tracking');
  {
    const samplePdfData = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Length 50 /Filter /FlateDecode >>\nstream\n' + 'X'.repeat(2400) + '\nendstream\nendobj\nxref\ntrailer\n%%EOF');
    const totalBytes = samplePdfData.length;
    const expectedSha256 = require('node:crypto').createHash('sha256').update(samplePdfData).digest('hex');

    // Simulate chunked streaming response over a weak 2G network
    const mock2GFetch = async (url, options) => {
      assert.ok(url.includes('mobile_optimized=true'), 'Must request mobile_optimized parameter');
      assert.equal(options.headers['Save-Data'], 'on', 'Must pass Save-Data header');

      return {
        ok: true,
        status: 200,
        headers: {
          get: (header) => {
            const h = header.toLowerCase();
            if (h === 'content-type') return 'application/pdf';
            if (h === 'content-length') return String(totalBytes);
            if (h === 'x-sha256-checksum') return expectedSha256;
            if (h === 'x-pdf-mobile-sla-passed') return 'true';
            return null;
          }
        },
        body: {
          getReader: () => {
            let offset = 0;
            const chunkSize = 512;
            return {
              read: async () => {
                if (offset >= totalBytes) return { done: true, value: undefined };
                const end = Math.min(offset + chunkSize, totalBytes);
                const chunk = new Uint8Array(samplePdfData.subarray(offset, end));
                offset = end;
                // Add minor async tick simulating network latency
                await new Promise(r => setTimeout(r, 10));
                return { done: false, value: chunk };
              }
            };
          }
        }
      };
    };

    const progressLogs = [];
    const downloader = new MobilePdfDownloader({ fetch: mock2GFetch });

    const result = await downloader.downloadReportPdf('HV-REP-TEST-2G', {
      mobileOptimized: true,
      onProgress: (p) => progressLogs.push(p)
    });

    assert.equal(result.success, true);
    assert.equal(result.status, 200);
    assert.equal(result.fromCache, false);
    assert.equal(result.sizeBytes, totalBytes);
    assert.equal(result.slaBudgetCompliant, true);
    assert.ok(result.effectiveSpeedKbps > 0, 'Must record effective speed');

    // Progress events must track connection, downloading, and completion phases
    assert.ok(progressLogs.some(p => p.phase === 'connecting'), 'Must log connecting phase');
    assert.ok(progressLogs.some(p => p.phase === 'downloading'), 'Must log downloading chunks');
    assert.ok(progressLogs.some(p => p.phase === 'completed' && p.percent === 100), 'Must log completion');

    console.log('  ✓ Chunked stream delivers real-time progress callbacks and speed telemetry under 2G simulation.');
    passedCount++;
  }

  // ──────────────────────────────────────────────────────────────────────────
  // TEST 3: Strict 300KB SLA Mobile Quota Budget Enforcement
  // ──────────────────────────────────────────────────────────────────────────
  console.log('▶ TEST 3: Strict 300KB SLA Mobile Quota Budget Enforcement');
  {
    assert.equal(MAX_MOBILE_BUDGET_BYTES, 307200, '300KB SLA must equal 307,200 bytes');

    // Case A: Compliant report (2.5 KB)
    const compliantBytes = 2560;
    const mockCompliantFetch = async () => ({
      ok: true,
      status: 200,
      headers: {
        get: (h) => (h.toLowerCase() === 'content-length' ? String(compliantBytes) : null)
      },
      arrayBuffer: async () => new ArrayBuffer(compliantBytes)
    });

    const compliantDownloader = new MobilePdfDownloader({ fetch: mockCompliantFetch });
    const resCompliant = await compliantDownloader.downloadReportPdf('HV-COMPLIANT-300KB');
    assert.equal(resCompliant.slaBudgetCompliant, true);
    assert.ok(resCompliant.sizeKb < 300, 'Report must be strictly under 300KB');

    // Case B: Oversized report (350 KB)
    const oversizedBytes = 358400;
    const mockOversizedFetch = async () => ({
      ok: true,
      status: 200,
      headers: {
        get: (h) => (h.toLowerCase() === 'content-length' ? String(oversizedBytes) : null)
      },
      arrayBuffer: async () => new ArrayBuffer(oversizedBytes)
    });

    const oversizedDownloader = new MobilePdfDownloader({ fetch: mockOversizedFetch });
    const resOversized = await oversizedDownloader.downloadReportPdf('HV-OVERSIZED');
    assert.equal(resOversized.slaBudgetCompliant, false, 'Documents > 300KB must fail SLA compliance');

    console.log('  ✓ Accurately verifies SLA budget headroom and flags oversized documents.');
    passedCount++;
  }

  // ──────────────────────────────────────────────────────────────────────────
  // TEST 4: Quota-Saving Offline Cache (Zero-Bytes Second Load)
  // ──────────────────────────────────────────────────────────────────────────
  console.log('▶ TEST 4: Quota-Saving Offline Cache (0ms Instant Load, 0MB Cellular Data)');
  {
    const cacheBuffer = Buffer.alloc(1800, 'A');
    const cacheHash = require('node:crypto').createHash('sha256').update(cacheBuffer).digest('hex');
    let fetchCount = 0;
    const mockCachingFetch = async () => {
      fetchCount++;
      return {
        ok: true,
        status: 200,
        headers: {
          get: (h) => {
            const hl = h.toLowerCase();
            if (hl === 'content-length') return '1800';
            if (hl === 'x-sha256-checksum') return cacheHash;
            return null;
          }
        },
        arrayBuffer: async () => cacheBuffer.buffer
      };
    };

    const cachedDownloader = new MobilePdfDownloader({ fetch: mockCachingFetch });

    // Download 1: Fresh network request
    const firstRes = await cachedDownloader.downloadReportPdf('HV-REP-OFFLINE-SAVE');
    assert.equal(firstRes.fromCache, false);
    assert.equal(fetchCount, 1);

    // Download 2: Should hit memory cache immediately (0 network calls!)
    let cachedProgress = null;
    const secondRes = await cachedDownloader.downloadReportPdf('HV-REP-OFFLINE-SAVE', {
      onProgress: p => { cachedProgress = p; }
    });

    assert.equal(secondRes.fromCache, true, 'Must load from cache');
    assert.equal(fetchCount, 1, 'No additional network requests should be made');
    assert.equal(cachedProgress.fromCache, true);
    assert.equal(cachedProgress.quotaSavedBytes, 1800);

    // Test cache clear
    cachedDownloader.clearCache();
    await cachedDownloader.downloadReportPdf('HV-REP-OFFLINE-SAVE');
    assert.equal(fetchCount, 2, 'Clearing cache forces fresh network fetch');

    console.log('  ✓ Second retrieval loads instantly from cache with 0 bytes consumed from cellular bundle.');
    passedCount++;
  }

  // ──────────────────────────────────────────────────────────────────────────
  // TEST 5: Flaky Mobile Network Drops & Automatic Exponential Backoff
  // ──────────────────────────────────────────────────────────────────────────
  console.log('▶ TEST 5: Flaky Network Drops & Automatic Exponential Backoff Resilience');
  {
    let attempts = 0;
    const retryingLogs = [];

    const mockFlakyFetch = async () => {
      attempts++;
      if (attempts < 3) {
        throw new Error('CELLULAR_PACKET_DROP_TIMEOUT');
      }
      return {
        ok: true,
        status: 200,
        headers: {
          get: () => null
        },
        arrayBuffer: async () => new ArrayBuffer(1200)
      };
    };

    const resilientDownloader = new MobilePdfDownloader({ fetch: mockFlakyFetch });
    const res = await resilientDownloader.downloadReportPdf('HV-FLAKY-RETRY', {
      maxRetries: 3,
      onProgress: p => {
        if (p.phase === 'retrying') retryingLogs.push(p);
      }
    });

    assert.equal(res.success, true);
    assert.equal(attempts, 3, 'Must attempt 3 times before succeeding');
    assert.equal(retryingLogs.length, 2, 'Must log 2 retry attempts');
    assert.ok(retryingLogs[0].retryDelayMs > 0, 'Retry delay must be exponential');

    console.log('  ✓ Automatically recovers from transient cellular packet drops via exponential backoff.');
    passedCount++;
  }

  // ──────────────────────────────────────────────────────────────────────────
  // TEST 6: Arabic Mobile Telemetry Badge Rendering
  // ──────────────────────────────────────────────────────────────────────────
  console.log('▶ TEST 6: Arabic Mobile Download Telemetry Badge Rendering');
  {
    const mockResult = {
      success: true,
      fromCache: false,
      sizeBytes: 2450,
      sizeKb: 2.4,
      transferDurationS: 0.18,
      slaBudgetCompliant: true
    };

    const badgeHtml = MobilePdfDownloader.renderMobileTelemetryBadge(mockResult);
    assert.ok(badgeHtml.includes('hv-mobile-pdf-badge'), 'Must contain badge container');
    assert.ok(badgeHtml.includes('2.4 KB'), 'Must display file size');
    assert.ok(badgeHtml.includes('أقل من حد 300KB'), 'Must emphasize 300KB SLA compliance in Arabic');
    assert.ok(badgeHtml.includes('0.18 ثانية'), 'Must display transfer duration');

    // Cached result badge
    const cachedBadge = MobilePdfDownloader.renderMobileTelemetryBadge({ ...mockResult, fromCache: true });
    assert.ok(cachedBadge.includes('0 ميجابايت مستهلكة'), 'Must highlight zero quota consumed');

    console.log('  ✓ Arabic mobile telemetry badge correctly presents size, speed, and quota savings.');
    passedCount++;
  }

  // ──────────────────────────────────────────────────────────────────────────
  // TEST 7: FastApiUiConnector downloadReportPdf Integration
  // ──────────────────────────────────────────────────────────────────────────
  console.log('▶ TEST 7: FastApiUiConnector downloadReportPdf Mobile Integration');
  {
    const mockPdfBinary = Buffer.from('%PDF-1.4\n5 0 obj\n<< /Length 20 /Filter /FlateDecode >>\nstream\nCOMPRESSED_PDF_BYTES\nendstream\nendobj\n%%EOF');
    let capturedUrl = '';
    let capturedSaveData = '';

    const mockConnectorFetch = async (url, opts) => {
      capturedUrl = url;
      capturedSaveData = opts.headers['Save-Data'];
      return {
        ok: true,
        status: 200,
        headers: {
          get: (h) => {
            const hl = h.toLowerCase();
            if (hl === 'content-type') return 'application/pdf';
            if (hl === 'content-length') return String(mockPdfBinary.length);
            if (hl === 'x-sha256-checksum') return 'checksum_hash_123';
            if (hl === 'x-pdf-mobile-sla-passed') return 'true';
            return null;
          }
        },
        arrayBuffer: async () => mockPdfBinary.buffer,
        blob: async () => ({ size: mockPdfBinary.length, type: 'application/pdf' })
      };
    };

    const connector = new FastApiUiConnector({ fetch: mockConnectorFetch });
    const downloadRes = await connector.downloadReportPdf('HV-REP-CONNECTOR', {
      mobileOptimized: true,
      saveData: true
    });

    assert.ok(capturedUrl.includes('mobile_optimized=true'), 'Connector URL must include mobile_optimized');
    assert.equal(capturedSaveData, 'on', 'Save-Data header must be sent');
    assert.equal(downloadRes.success, true);
    assert.equal(downloadRes.contentType, 'application/pdf');
    assert.equal(downloadRes.slaBudgetCompliant, true);
    assert.equal(downloadRes.isMobileOptimized, true);

    console.log('  ✓ FastApiUiConnector seamlessly initiates mobile-optimized downloads with budget SLA verification.');
    passedCount++;
  }

  // ──────────────────────────────────────────────────────────────────────────
  // TEST 8: Cryptographic SHA-256 Tamper Rejection on Mobile Stream
  // ──────────────────────────────────────────────────────────────────────────
  console.log('▶ TEST 8: Cryptographic SHA-256 Tamper Rejection on Wireless Stream');
  {
    const tamperedPdfData = Buffer.from('%PDF-1.4\nCorrupted or tampered wireless stream payload\n%%EOF');
    const mockTamperedFetch = async () => ({
      ok: true,
      status: 200,
      headers: {
        get: (h) => {
          const hl = h.toLowerCase();
          if (hl === 'content-type') return 'application/pdf';
          if (hl === 'content-length') return String(tamperedPdfData.length);
          // Genuine expected SHA-256 hash from server (does NOT match tamperedPdfData)
          if (hl === 'x-sha256-checksum') return '0000000000000000000000000000000000000000000000000000000000000000';
          return null;
        }
      },
      arrayBuffer: async () => tamperedPdfData.buffer
    });

    const secureDownloader = new MobilePdfDownloader({ fetch: mockTamperedFetch });
    const tamperRes = await secureDownloader.downloadReportPdf('HV-TAMPER-TEST', {
      verifyIntegrity: true
    });

    assert.equal(tamperRes.success, false, 'Tampered stream must be rejected');
    assert.equal(tamperRes.status, 422);
    assert.equal(tamperRes.code, 'INTEGRITY_TAMPER_DETECTED');
    assert.ok(tamperRes.messageAr.includes('تلاعب'), 'Must contain Arabic tamper notification');

    console.log('  ✓ Cryptographic integrity check rejects tampered/corrupted streams over mobile links.');
    passedCount++;
  }

  // ──────────────────────────────────────────────────────────────────────────
  // TEST 9: Patient Sandbox Isolation in Client Cache & Law 151 Storage Compliance
  // ──────────────────────────────────────────────────────────────────────────
  console.log('▶ TEST 9: Patient Sandbox Isolation in Client Cache & Law 151 Compliance');
  {
    const mockStorage = {};
    global.localStorage = {
      getItem: (k) => mockStorage[k] || null,
      setItem: (k, v) => { mockStorage[k] = v; },
      removeItem: (k) => { delete mockStorage[k]; },
      clear: () => { for (const k in mockStorage) delete mockStorage[k]; },
      key: (i) => Object.keys(mockStorage)[i] || null,
      get length() { return Object.keys(mockStorage).length; }
    };

    const patBuffer = Buffer.alloc(1500, 'P');
    const patHash = require('node:crypto').createHash('sha256').update(patBuffer).digest('hex');

    const mockFetchForPatient = async () => ({
      ok: true,
      status: 200,
      headers: {
        get: (h) => {
          const hl = h.toLowerCase();
          if (hl === 'content-length') return '1500';
          if (hl === 'x-sha256-checksum') return patHash;
          return null;
        }
      },
      arrayBuffer: async () => patBuffer.buffer
    });

    const isolatedDownloader = new MobilePdfDownloader({ fetch: mockFetchForPatient });

    // 1. Patient A downloads and caches report
    const resPatA = await isolatedDownloader.downloadReportPdf('HV-REP-PATIENT-ISOLATE', {
      patientId: 'patient_alpha'
    });
    assert.equal(resPatA.fromCache, false);

    // Verify encrypted storage envelope under Law 151/2020
    const rawStorageKey = `hv_pdf_cache_HV-REP-PATIENT-ISOLATE`;
    const storedEnvelope = JSON.parse(mockStorage[rawStorageKey]);
    assert.equal(storedEnvelope.encryptedStorage, true);
    assert.equal(storedEnvelope.storageCompliance, 'EGYPTIAN_LAW_151_2020_ARTICLE_12');
    assert.equal(storedEnvelope.patientId, 'patient_alpha');

    // 2. Patient A requests again -> loads from cache
    const resPatAAgain = await isolatedDownloader.downloadReportPdf('HV-REP-PATIENT-ISOLATE', {
      patientId: 'patient_alpha'
    });
    assert.equal(resPatAAgain.fromCache, true, 'Patient A can access own cached report');

    // 3. Patient B on the same device attempts to access the report -> cache blocks access
    let patientBFetchCalled = false;
    const intruderDownloader = new MobilePdfDownloader({
      fetch: async () => {
        patientBFetchCalled = true;
        return {
          ok: false,
          status: 403,
          json: async () => ({ detail: { code: 'PATIENT_SANDBOX_VIOLATION' } })
        };
      }
    });

    const resPatB = await intruderDownloader.downloadReportPdf('HV-REP-PATIENT-ISOLATE', {
      patientId: 'patient_beta' // Different patient!
    });

    assert.equal(patientBFetchCalled, true, 'Must force server re-authentication and block cache hit');
    assert.equal(resPatB.success, false);
    assert.equal(resPatB.status, 403);
    assert.equal(resPatB.code, 'PATIENT_SANDBOX_VIOLATION');

    delete global.localStorage;
    console.log('  ✓ Patient sandbox isolation prevents cross-patient cache leakage on shared devices under Law 151/2020.');
    passedCount++;
  }

  // ──────────────────────────────────────────────────────────────────────────
  // TEST 10: Zero-Regression Boundary Checks & ForceFresh Invariance
  // ──────────────────────────────────────────────────────────────────────────
  console.log('▶ TEST 10: Zero-Regression Boundary Checks & ForceFresh Invariance');
  {
    const downloader = new MobilePdfDownloader({
      fetch: async () => ({
        ok: true,
        status: 200,
        headers: { get: () => null },
        arrayBuffer: async () => new ArrayBuffer(500)
      })
    });

    // 1. Missing refOrId throws required error
    let missingRefError = false;
    try {
      await downloader.downloadReportPdf('');
    } catch (err) {
      missingRefError = true;
      assert.ok(err.message.includes('required'));
    }
    assert.equal(missingRefError, true);

    // 2. Pre-populate cache and verify forceFresh: true bypasses it
    await downloader.downloadReportPdf('HV-REGRESSION-FRESH');
    const cachedHit = await downloader.downloadReportPdf('HV-REGRESSION-FRESH');
    assert.equal(cachedHit.fromCache, true);

    // Force fresh bypass
    const freshHit = await downloader.downloadReportPdf('HV-REGRESSION-FRESH', { forceFresh: true });
    assert.equal(freshHit.fromCache, false, 'forceFresh must bypass cache for updated reports');

    console.log('  ✓ Boundary validation and forceFresh cache bypassing verified with zero regressions.');
    passedCount++;
  }

  console.log('\n==================================================================');
  console.log(`🎉 ALL ${passedCount} MOBILE PDF NETWORK & COMPRESSION TESTS PASSED (100%)`);
  console.log('==================================================================\n');
})();
