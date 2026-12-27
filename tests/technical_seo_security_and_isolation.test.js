/**
 * Health Vibe AI - Technical SEO Security, Isolation & Zero-PHI Verification Suite
 * File: tests/technical_seo_security_and_isolation.test.js
 * 
 * Complies with:
 * - Egyptian Personal Data Protection Law (Law 151/2020)
 * - HIPAA Privacy Rule (§ 164.514 Zero-PHI Invariance in public metadata and structured data)
 * - OWASP Defense-in-depth: Canonical anti-spoofing, JSON-LD script breakout protection,
 *   Multi-tenant boundary enforcement, and Public Search Crawler rate limiting.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');

const app = require('../backend/server');
const SeoOptimizer = require('../app/modules/core/seo-optimizer');

console.log('=================================================================================');
console.log('🔒 HEALTH VIBE AI: TECHNICAL SEO SECURITY, ENCRYPTION & ISOLATION TEST SUITE');
console.log('   Zero-PHI Invariance, Anti-Breakout JSON-LD, Tenant Shield & Crawler Throttling');
console.log('=================================================================================\n');

async function runTests() {
  const rootDir = path.resolve(__dirname, '..');
  const optimizer = new SeoOptimizer();

  // ─────────────────────────────────────────────────────────────────
  // TEST 1: Zero-PHI Invariance in Public HTML Files & Metadata
  // ─────────────────────────────────────────────────────────────────
  console.log('▶ TEST 1: Zero-PHI Invariance in Public Metadata & Structured Data');

  const publicFiles = [
    'index.html',
    'app/index.html',
    'app/clinics.html',
    'sitemap.xml',
    'app/sitemap.xml',
    'robots.txt',
    'app/robots.txt'
  ];

  // Regex patterns for sensitive Egyptian PII / Clinical PHI
  const egyptianNationalIdRegex = /\b[23]\d{13}\b/;
  const egyptianPhoneRegex = /\b(?:\+?20|0)?1[0125]\d{8}\b/;
  const personalEmailRegex = /\b[A-Za-z0-9._%+-]+@(?!healthvibe\.ai|example\.com|example\.org)[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/i;
  const anyEmailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/i;
  const patientCaseIdRegex = /\b(?:PAT|CASE|MRN)-\d{3,}\b/i;

  for (const relPath of publicFiles) {
    const fullPath = path.join(rootDir, relPath);
    assert.ok(fs.existsSync(fullPath), `${relPath} must exist`);
    const content = fs.readFileSync(fullPath, 'utf8');

    // 1. Check SEO Head & Structured Data section for Zero-PHI
    if (relPath.endsWith('.html')) {
      const headMatch = content.match(/<head[\s\S]*?<\/head>/i);
      assert.ok(headMatch, `${relPath} must have a <head> block`);
      const headContent = headMatch[0];

      // In SEO metadata and structured data: ZERO personal mobile numbers allowed
      const headPhoneMatches = headContent.match(new RegExp(egyptianPhoneRegex, 'g')) || [];
      assert.strictEqual(
        headPhoneMatches.length,
        0,
        `Violation: Personal mobile phone number detected in <head> SEO metadata of ${relPath}`
      );

      // In SEO metadata and structured data: ZERO email addresses allowed
      assert.strictEqual(
        anyEmailRegex.test(headContent),
        false,
        `Violation: Email address detected in <head> SEO metadata of ${relPath}`
      );
    }

    // 2. Full document check: No National IDs
    assert.strictEqual(
      egyptianNationalIdRegex.test(content),
      false,
      `Violation: 14-digit Egyptian National ID detected in public file ${relPath}`
    );

    // 3. Full document check: No personal emails (only healthvibe.ai corporate allowed)
    assert.strictEqual(
      personalEmailRegex.test(content),
      false,
      `Violation: Personal email address detected in public file ${relPath}`
    );

    // 4. Full document check: No patient/case identifiers
    assert.strictEqual(
      patientCaseIdRegex.test(content),
      false,
      `Violation: Clinical Patient/Case ID detected in public file ${relPath}`
    );

    // 5. Verify any body phone match is only the standard dummy UI placeholder '+201001234567'
    const allPhones = content.match(new RegExp(egyptianPhoneRegex, 'g')) || [];
    for (const phone of allPhones) {
      assert.ok(
        phone.includes('1001234567'),
        `Violation: Non-placeholder phone number ${phone} detected in public file ${relPath}`
      );
    }
  }

  console.log('  ✓ 7 Public SEO files verified: 100% Zero-PHI invariance confirmed.\n');

  // ─────────────────────────────────────────────────────────────────
  // TEST 2: Structured Data JSON-LD Script Breakout Immunization
  // ─────────────────────────────────────────────────────────────────
  console.log('▶ TEST 2: Structured Data JSON-LD Script Breakout Immunization');

  const maliciousPayloads = [
    '</script><script>alert("XSS")</script>',
    '<img src="x" onerror="stealCookies()">',
    '"><script src="https://evil.example/payload.js"></script>',
    'pulmonology & allergy <test>'
  ];

  for (const payload of maliciousPayloads) {
    const testObj = {
      '@context': 'https://schema.org',
      '@type': 'MedicalOrganization',
      name: `Cairo Health ${payload}`,
      description: `Testing breakout defense: ${payload}`
    };

    const serialized = optimizer.serializeJsonLd(testObj);

    // Assert that raw '<' and '>' are strictly escaped
    assert.strictEqual(serialized.includes('<script>'), false, 'Serialized JSON-LD must never contain raw <script>');
    assert.strictEqual(serialized.includes('</script>'), false, 'Serialized JSON-LD must never contain raw </script>');
    assert.strictEqual(serialized.includes('<img'), false, 'Serialized JSON-LD must never contain raw <img');
    assert.ok(serialized.includes('\\u003c'), 'Serialized JSON-LD must escape < with \\u003c');
    assert.ok(serialized.includes('\\u003e'), 'Serialized JSON-LD must escape > with \\u003e');

    // Confirm round-trip deserialization preserves original content faithfully
    const parsed = JSON.parse(serialized);
    assert.strictEqual(parsed.name, testObj.name, 'Deserialized object must match original string');
  }

  console.log('  ✓ JSON-LD serialization immune to HTML script breakout and DOM XSS injection.\n');

  // ─────────────────────────────────────────────────────────────────
  // TEST 3: Canonical Domain Anti-Spoofing & Host Isolation
  // ─────────────────────────────────────────────────────────────────
  console.log('▶ TEST 3: Canonical Domain Anti-Spoofing & Host Isolation');

  const validCanonicals = [
    'https://healthvibes.app/',
    'https://healthvibes.app/app/',
    'https://healthvibes.app/app/clinics.html',
    'https://staging.healthvibes.app/app/clinics.html',
    'http://localhost:4000/app/',
    'http://127.0.0.1:4000/app/'
  ];

  const maliciousCanonicals = [
    'https://evil-healthvibe.com/',
    'https://phishing.example.com/login',
    'http://healthvibe.ai.attacker.org/',
    'javascript:alert(document.domain)',
    'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
    '',
    null,
    undefined
  ];

  for (const valid of validCanonicals) {
    assert.strictEqual(optimizer.isTrustedCanonical(valid), true, `Canonical ${valid} must be trusted`);
  }

  for (const malicious of maliciousCanonicals) {
    assert.strictEqual(optimizer.isTrustedCanonical(malicious), false, `Canonical ${malicious} must be rejected`);
  }

  console.log('  ✓ Canonical URL guard prevents search engine spoofing and phishing redirects.\n');

  // ─────────────────────────────────────────────────────────────────
  // TEST 4: Multi-Tenant Data Isolation & Credential Stripping
  // ─────────────────────────────────────────────────────────────────
  console.log('▶ TEST 4: Multi-Tenant Data Isolation & Credential Stripping');

  const unsafeTenantInput = {
    title: 'Dr. Tarek Pulmonology Clinic',
    description: 'Specialized chest clinic in Dokki, Cairo',
    tenantId: 'tenant_egypt_cairo_042',
    clinicDbId: 'secret_firestore_doc_99',
    apiKey: 'hv_live_cairo_super_secret_key',
    secretKey: 'sec_1234567890abcdef',
    token: 'jwt.bearer.internal.session',
    patientId: 'PAT-EGY-992144',
    mrn: 'MRN-4482',
    internalId: 'SYS_INT_001',
    privateKey: '-----BEGIN PRIVATE KEY-----'
  };

  const sanitized = optimizer.sanitizeCustomData(unsafeTenantInput);

  assert.strictEqual(sanitized.title, 'Dr. Tarek Pulmonology Clinic');
  assert.strictEqual(sanitized.description, 'Specialized chest clinic in Dokki, Cairo');
  assert.strictEqual(sanitized.tenantId, undefined, 'tenantId must be stripped');
  assert.strictEqual(sanitized.clinicDbId, undefined, 'clinicDbId must be stripped');
  assert.strictEqual(sanitized.apiKey, undefined, 'apiKey must be stripped');
  assert.strictEqual(sanitized.secretKey, undefined, 'secretKey must be stripped');
  assert.strictEqual(sanitized.token, undefined, 'token must be stripped');
  assert.strictEqual(sanitized.patientId, undefined, 'patientId must be stripped');
  assert.strictEqual(sanitized.internalId, undefined, 'internalId must be stripped');
  assert.strictEqual(sanitized.privateKey, undefined, 'privateKey must be stripped');

  console.log('  ✓ Multi-tenant data filter cleanly removes all internal credentials and identifiers.\n');

  // ─────────────────────────────────────────────────────────────────
  // TEST 5: Dynamic SEO PHI Redaction Engine
  // ─────────────────────────────────────────────────────────────────
  console.log('▶ TEST 5: Dynamic SEO PHI Redaction Engine');

  const dirtyInput = 'تقرير المريض صاحب الرقم القومي 29801011234567 ورقم الهاتف 01012345678 والبريد ahmed@example.com';
  const cleaned = optimizer.scrubPhi(dirtyInput);

  assert.strictEqual(cleaned.includes('29801011234567'), false, 'National ID must be scrubbed');
  assert.strictEqual(cleaned.includes('01012345678'), false, 'Phone must be scrubbed');
  assert.strictEqual(cleaned.includes('ahmed@example.com'), false, 'Email must be scrubbed');
  assert.ok(cleaned.includes('[MEDICAL_RECORD_REDACTED]'), 'Redacted label must be present');
  assert.ok(cleaned.includes('[CONTACT_REDACTED]'), 'Redacted label must be present');
  assert.ok(cleaned.includes('[EMAIL_REDACTED]'), 'Redacted label must be present');

  console.log('  ✓ Dynamic PHI scrubbing engine successfully redacts sensitive identifiers.\n');

  // ─────────────────────────────────────────────────────────────────
  // TEST 6: Express Server Private Routes X-Robots-Tag Isolation
  // ─────────────────────────────────────────────────────────────────
  console.log('▶ TEST 6: Express Server Private Routes X-Robots-Tag Isolation');

  await new Promise((resolve, reject) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;

      const endpointsToTest = [
        '/api/config',
        '/api/doctors/public',
        '/records/test-case',
        '/private/admin-deck'
      ];

      let completed = 0;

      endpointsToTest.forEach(endpoint => {
        http.get(`http://127.0.0.1:${port}${endpoint}`, (res) => {
          try {
            const xRobots = res.headers['x-robots-tag'];
            assert.ok(xRobots, `Endpoint ${endpoint} must return X-Robots-Tag header`);
            assert.ok(xRobots.includes('noindex'), `Endpoint ${endpoint} must have noindex in X-Robots-Tag`);
            assert.ok(xRobots.includes('nofollow'), `Endpoint ${endpoint} must have nofollow in X-Robots-Tag`);
            assert.ok(xRobots.includes('noarchive'), `Endpoint ${endpoint} must have noarchive in X-Robots-Tag`);
            assert.ok(xRobots.includes('nosnippet'), `Endpoint ${endpoint} must have nosnippet in X-Robots-Tag`);
            completed++;
            if (completed === endpointsToTest.length) {
              server.close();
              console.log('  ✓ Verified X-Robots-Tag: noindex, nofollow, noarchive, nosnippet across all sensitive routes.\n');
              resolve();
            }
          } catch (err) {
            server.close();
            reject(err);
          }
        }).on('error', (err) => {
          server.close();
          reject(err);
        });
      });
    });
  });

  // ─────────────────────────────────────────────────────────────────
  // TEST 7: Robots.txt & Sitemap.xml Security Headers & Edge Caching
  // ─────────────────────────────────────────────────────────────────
  console.log('▶ TEST 7: Robots.txt & Sitemap.xml Security Headers & Crawler Limiting');

  await new Promise((resolve, reject) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;

      // 1. Check /robots.txt headers
      http.get(`http://127.0.0.1:${port}/robots.txt`, (resRobots) => {
        try {
          assert.strictEqual(resRobots.statusCode, 200);
          assert.strictEqual(resRobots.headers['x-content-type-options'], 'nosniff');
          assert.strictEqual(resRobots.headers['referrer-policy'], 'strict-origin-when-cross-origin');
          assert.ok(resRobots.headers['cache-control'].includes('public'), 'robots.txt must have public cache control');
          assert.ok(resRobots.headers['cache-control'].includes('max-age=3600'), 'robots.txt must have edge cache TTL');

          // 2. Check /sitemap.xml headers
          http.get(`http://127.0.0.1:${port}/sitemap.xml`, (resSitemap) => {
            try {
              assert.strictEqual(resSitemap.statusCode, 200);
              assert.strictEqual(resSitemap.headers['x-content-type-options'], 'nosniff');
              assert.strictEqual(resSitemap.headers['referrer-policy'], 'strict-origin-when-cross-origin');
              assert.ok(resSitemap.headers['cache-control'].includes('public'), 'sitemap.xml must have public cache control');
              assert.ok(resSitemap.headers['cache-control'].includes('max-age=3600'), 'sitemap.xml must have edge cache TTL');

              // 3. Rate limiter check: exceed 120 requests limit
              let burstCount = 0;
              const maxBurst = 125;
              let got429 = false;

              function sendNext() {
                if (burstCount >= maxBurst) {
                  server.close();
                  assert.ok(got429, 'Excessive crawl requests must trigger HTTP 429 Rate Limit');
                  console.log('  ✓ Public SEO endpoints serve strict security headers and edge caching.');
                  console.log('  ✓ Anti-Scraping rate limiter triggers HTTP 429 when crawler visit quota is exceeded.\n');
                  return resolve();
                }

                burstCount++;
                http.get(`http://127.0.0.1:${port}/sitemap.xml`, (resBurst) => {
                  if (resBurst.statusCode === 429) {
                    got429 = true;
                    assert.ok(resBurst.headers['retry-after'], 'HTTP 429 must return Retry-After header');
                  }
                  sendNext();
                }).on('error', e => {
                  server.close();
                  reject(e);
                });
              }

              sendNext();
            } catch (err) {
              server.close();
              reject(err);
            }
          }).on('error', e => { server.close(); reject(e); });
        } catch (err) {
          server.close();
          reject(err);
        }
      }).on('error', e => { server.close(); reject(e); });
    });
  });

  console.log('=================================================================================');
  console.log('🎉 ALL TECHNICAL SEO SECURITY & ISOLATION TESTS PASSED (100%)');
  console.log('=================================================================================\n');

  process.exit(0);
}

runTests().catch(err => {
  console.error('\n❌ TECHNICAL SEO SECURITY TEST FAILURE:', err);
  process.exit(1);
});
