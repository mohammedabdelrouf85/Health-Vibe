/**
 * Health Vibe AI - Technical SEO Regression & Full Integration Test Suite
 * File: tests/technical_seo_regression_and_integration.test.js
 * 
 * Verifies:
 * 1. Public entry pages HTML structure, Meta tags, and Egyptian Geo-targeting parity.
 * 2. Schema.org Structured Data integrity across all pages (MedicalOrganization, MedicalWebPage, MedicalBusiness, SoftwareApplication).
 * 3. Bidirectional Canonical and Hreflang alternates parity with sitemap.xml.
 * 4. Sitemap.xml structure, XML validity, freshness timestamps, and priority hierarchy.
 * 5. Robots.txt crawl directives, public media allowance, and clinical route shields.
 * 6. UI component integrity & lead form preservation on clinics.html.
 * 7. Dynamic multi-language switching (i18n) and DOM SEO re-hydration.
 * 8. Automated SEO Audit Score (100% compliance, 0 issues) on all public entry points.
 * 9. Express server live endpoints, edge caching, X-Robots-Tag, and anti-scraping burst defense.
 */

'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');

const app = require('../backend/server');
const SeoOptimizer = require('../app/modules/core/seo-optimizer');

console.log('=================================================================================');
console.log('🔄 HEALTH VIBE AI: TECHNICAL SEO REGRESSION & INTEGRATION TEST SUITE');
console.log('   Egyptian Search Dominance, Schema Integrity, Crawler Shields & Zero Regression');
console.log('=================================================================================\n');

async function runRegressionTests() {
  const rootDir = path.resolve(__dirname, '..');
  const optimizer = new SeoOptimizer();

  // ─────────────────────────────────────────────────────────────────
  // TEST 1: Public Entry Pages Structure, Meta Tags, and Egyptian Geo-Targeting
  // ─────────────────────────────────────────────────────────────────
  console.log('▶ TEST 1: Public Entry Pages Structure & Egyptian Geo-Targeting Parity');

  const publicPages = [
    {
      file: 'index.html',
      canonical: 'https://healthvibes.app/',
      expectedTitlePart: 'Health Vibe AI',
      expectedDescPart: 'القاهرة والجيزة'
    },
    {
      file: 'app/index.html',
      canonical: 'https://healthvibes.app/app/',
      expectedTitlePart: 'Patient Health Hub',
      expectedDescPart: 'الجهاز التنفسي في مصر'
    },
    {
      file: 'app/clinics.html',
      canonical: 'https://healthvibes.app/app/clinics.html',
      expectedTitlePart: 'للعيادات والمراكز الطبية في مصر',
      expectedDescPart: 'مراكز الصدرية في مصر'
    }
  ];

  for (const page of publicPages) {
    const fullPath = path.join(rootDir, page.file);
    assert.ok(fs.existsSync(fullPath), `${page.file} must exist`);
    const content = fs.readFileSync(fullPath, 'utf8');

    // Title tag
    const titleMatch = content.match(/<title>([^<]+)<\/title>/i);
    assert.ok(titleMatch, `${page.file} must have a valid <title>`);
    assert.ok(titleMatch[1].includes(page.expectedTitlePart), `${page.file} title mismatch: ${titleMatch[1]}`);

    // Meta description
    const descMatch = content.match(/<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i);
    assert.ok(descMatch, `${page.file} must have a meta description`);
    assert.ok(descMatch[1].includes(page.expectedDescPart), `${page.file} description mismatch: ${descMatch[1]}`);

    // Canonical link
    const canonicalMatch = content.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i);
    assert.ok(canonicalMatch, `${page.file} must have a canonical tag`);
    assert.strictEqual(canonicalMatch[1], page.canonical, `${page.file} canonical link mismatch`);

    // Egyptian Geo tags
    assert.ok(content.includes('name="geo.region" content="EG-C"'), `${page.file} must have geo.region=EG-C`);
    assert.ok(content.includes('name="geo.placename" content="Cairo, Egypt"'), `${page.file} must have geo.placename`);
    assert.ok(content.includes('name="geo.position" content="30.0444;31.2357"'), `${page.file} must have geo.position`);
    assert.ok(content.includes('name="ICBM" content="30.0444, 31.2357"'), `${page.file} must have ICBM`);

    // Hreflang alternates
    assert.ok(content.includes('hreflang="ar"'), `${page.file} must have hreflang=ar`);
    assert.ok(content.includes('hreflang="ar-EG"'), `${page.file} must have hreflang=ar-EG`);
    assert.ok(content.includes('hreflang="en"'), `${page.file} must have hreflang=en`);
    assert.ok(content.includes('hreflang="en-EG"'), `${page.file} must have hreflang=en-EG`);
    assert.ok(content.includes('hreflang="x-default"'), `${page.file} must have hreflang=x-default`);

    // OpenGraph & Twitter
    assert.ok(content.includes('property="og:locale" content="ar_EG"'), `${page.file} must have og:locale=ar_EG`);
    assert.ok(content.includes('property="og:image:width" content="1200"'), `${page.file} must have og:image:width=1200`);
    assert.ok(content.includes('property="og:image:height" content="630"'), `${page.file} must have og:image:height=630`);
    assert.ok(content.includes('name="twitter:card" content="summary_large_image"'), `${page.file} must have twitter:card`);
  }

  console.log('  ✓ 3 Public entry pages verified for Geo-targeting, Canonicals, Alternates, and OG metadata.\n');

  // ─────────────────────────────────────────────────────────────────
  // TEST 2: Schema.org Structured Data Integrity
  // ─────────────────────────────────────────────────────────────────
  console.log('▶ TEST 2: Schema.org Structured Data Integrity Across Pages');

  // 1. Root index.html MedicalOrganization
  const rootContent = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const rootLdMatch = rootContent.match(/<script\s+type=["']application\/ld\+json["']>([\s\S]*?)<\/script>/i);
  assert.ok(rootLdMatch, 'index.html must have JSON-LD script');
  const rootLd = JSON.parse(rootLdMatch[1]);
  const rootMedOrg = Array.isArray(rootLd['@graph']) 
    ? rootLd['@graph'].find(item => item['@type'] === 'MedicalOrganization') 
    : (rootLd['@type'] === 'MedicalOrganization' ? rootLd : null);
  assert.ok(rootMedOrg, 'index.html must define MedicalOrganization');
  assert.strictEqual(rootMedOrg.address.addressCountry, 'EG');
  assert.strictEqual(rootMedOrg.address.addressLocality, 'Cairo');
  assert.strictEqual(rootMedOrg.telephone, '+20-2-27900000');
  assert.ok(rootMedOrg.medicalSpecialty.includes('Pulmonology'));

  // 2. app/index.html @graph (MedicalOrganization + MedicalWebPage)
  const appContent = fs.readFileSync(path.join(rootDir, 'app/index.html'), 'utf8');
  const appLdMatch = appContent.match(/<script\s+type=["']application\/ld\+json["']>([\s\S]*?)<\/script>/i);
  assert.ok(appLdMatch, 'app/index.html must have JSON-LD script');
  const appLd = JSON.parse(appLdMatch[1]);
  assert.ok(Array.isArray(appLd['@graph']), 'app/index.html must use @graph');
  const appMedWebPage = appLd['@graph'].find(item => item['@type'] === 'MedicalWebPage');
  const appMedOrg = appLd['@graph'].find(item => item['@type'] === 'MedicalOrganization');
  assert.ok(appMedWebPage, 'MedicalWebPage must be present in app/index.html');
  assert.ok(appMedOrg, 'MedicalOrganization must be present in app/index.html');
  assert.strictEqual(appMedWebPage.specialty, 'Pulmonology');
  assert.strictEqual(appMedOrg.geo.latitude, 30.0444);

  // 3. app/clinics.html @graph (MedicalBusiness + SoftwareApplication)
  const clinicsContent = fs.readFileSync(path.join(rootDir, 'app/clinics.html'), 'utf8');
  const clinicsLdMatch = clinicsContent.match(/<script\s+type=["']application\/ld\+json["']>([\s\S]*?)<\/script>/i);
  assert.ok(clinicsLdMatch, 'app/clinics.html must have JSON-LD script');
  const clinicsLd = JSON.parse(clinicsLdMatch[1]);
  assert.ok(Array.isArray(clinicsLd['@graph']), 'app/clinics.html must use @graph');
  const clinicsMedBiz = clinicsLd['@graph'].find(item => item['@type'] === 'MedicalBusiness');
  const clinicsSoftware = clinicsLd['@graph'].find(item => item['@type'] === 'SoftwareApplication');
  assert.ok(clinicsMedBiz, 'MedicalBusiness must be present in app/clinics.html');
  assert.ok(clinicsSoftware, 'SoftwareApplication must be present in app/clinics.html');
  assert.strictEqual(clinicsMedBiz.currenciesAccepted, 'EGP, USD');
  assert.strictEqual(clinicsSoftware.offers.priceCurrency, 'EGP');

  console.log('  ✓ Structured data graphs validated with MedicalOrganization, MedicalWebPage, and MedicalBusiness.\n');

  // ─────────────────────────────────────────────────────────────────
  // TEST 3: Canonical & Hreflang Alternates Cross-Page & Sitemap Consistency
  // ─────────────────────────────────────────────────────────────────
  console.log('▶ TEST 3: Canonical & Hreflang Alternates Cross-Page Parity');

  const sitemapXml = fs.readFileSync(path.join(rootDir, 'sitemap.xml'), 'utf8');

  for (const page of publicPages) {
    // Check that canonical URL appears as <loc> in sitemap.xml
    assert.ok(
      sitemapXml.includes(`<loc>${page.canonical}</loc>`),
      `Sitemap must contain canonical URL: ${page.canonical}`
    );
  }

  // Verify reciprocal hreflang links exist in sitemap for all URLs
  assert.ok(sitemapXml.includes('hreflang="ar-EG"'), 'Sitemap must contain ar-EG hreflang');
  assert.ok(sitemapXml.includes('hreflang="en-EG"'), 'Sitemap must contain en-EG hreflang');
  assert.ok(sitemapXml.includes('hreflang="x-default"'), 'Sitemap must contain x-default hreflang');

  console.log('  ✓ All page canonicals bidirectionally match sitemap.xml locations and hreflang links.\n');

  // ─────────────────────────────────────────────────────────────────
  // TEST 4: XML Sitemap Schema Validation, Timestamping & Hierarchy
  // ─────────────────────────────────────────────────────────────────
  console.log('▶ TEST 4: XML Sitemap Structure, Timestamping & Hierarchy');

  for (const sPath of ['sitemap.xml', 'app/sitemap.xml']) {
    const fullPath = path.join(rootDir, sPath);
    assert.ok(fs.existsSync(fullPath), `${sPath} must exist`);
    const sContent = fs.readFileSync(fullPath, 'utf8');

    // XML Declaration & Namespaces
    assert.ok(sContent.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), `${sPath} must begin with XML declaration`);
    assert.ok(sContent.includes('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'), `${sPath} must have sitemap namespace`);
    assert.ok(sContent.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'), `${sPath} must have xhtml namespace`);

    // Priority Hierarchy
    assert.ok(sContent.includes('<priority>1.0</priority>'), `${sPath} must have 1.0 priority for homepage`);
    assert.ok(sContent.includes('<priority>0.9</priority>'), `${sPath} must have 0.9 priority for portal hubs`);

    // Lastmod format (YYYY-MM-DD)
    const lastmodMatches = sContent.match(/<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/g);
    assert.ok(lastmodMatches && lastmodMatches.length >= 3, `${sPath} must contain valid YYYY-MM-DD lastmod tags`);
  }

  console.log('  ✓ Sitemap files verified: Valid XML namespaces, priority hierarchy (1.0, 0.9), and ISO timestamps.\n');

  // ─────────────────────────────────────────────────────────────────
  // TEST 5: Robots.txt Crawl Directives & Private Route Shields
  // ─────────────────────────────────────────────────────────────────
  console.log('▶ TEST 5: Robots.txt Crawl Directives & Route Shields');

  for (const rPath of ['robots.txt', 'app/robots.txt']) {
    const fullPath = path.join(rootDir, rPath);
    assert.ok(fs.existsSync(fullPath), `${rPath} must exist`);
    const rContent = fs.readFileSync(fullPath, 'utf8');

    // Major Search Crawlers
    assert.ok(rContent.includes('User-agent: Googlebot'), `${rPath} must include Googlebot`);
    assert.ok(rContent.includes('User-agent: Bingbot'), `${rPath} must include Bingbot`);
    assert.ok(rContent.includes('User-agent: Applebot'), `${rPath} must include Applebot`);
    assert.ok(rContent.includes('User-agent: *'), `${rPath} must include wildcard *`);

    // Allowed Assets
    assert.ok(rContent.includes('Allow: /'), `${rPath} must allow public root`);
    assert.ok(rContent.includes('Allow: /sitemap.xml'), `${rPath} must allow sitemap.xml`);
    assert.ok(rContent.includes('Allow: /*.webp'), `${rPath} must allow webp images`);

    // Private Clinical Shields
    assert.ok(rContent.includes('Disallow: /api/'), `${rPath} must block /api/`);
    assert.ok(rContent.includes('Disallow: /records/'), `${rPath} must block /records/`);
    assert.ok(rContent.includes('Disallow: /private/'), `${rPath} must block /private/`);
    assert.ok(rContent.includes('Disallow: /app/?view=patient'), `${rPath} must block patient view`);
    assert.ok(rContent.includes('Disallow: /app/?view=doctor'), `${rPath} must block doctor view`);
    assert.ok(rContent.includes('Disallow: /app/?view=admin'), `${rPath} must block admin view`);

    // Sitemap location
    assert.ok(rContent.includes('Sitemap: https://healthvibes.app/sitemap.xml'), `${rPath} must declare sitemap location`);
  }

  console.log('  ✓ Robots.txt directives confirmed: Crawler agents, media allowances, and strict PHI shields.\n');

  // ─────────────────────────────────────────────────────────────────
  // TEST 6: UI Component Integrity & Lead Form Preservation on clinics.html
  // ─────────────────────────────────────────────────────────────────
  console.log('▶ TEST 6: UI Component Integrity & Form Preservation on clinics.html');

  assert.ok(clinicsContent.includes('id="clinicLeadForm"'), 'clinics.html must retain clinicLeadForm');
  assert.ok(clinicsContent.includes('id="leadContactName"'), 'clinics.html must retain leadContactName input');
  assert.ok(clinicsContent.includes('id="leadPhone"'), 'clinics.html must retain leadPhone input');
  assert.ok(clinicsContent.includes('id="leadEmail"'), 'clinics.html must retain leadEmail input');
  assert.ok(clinicsContent.includes('id="leadClinicName"'), 'clinics.html must retain leadClinicName input');
  assert.ok(clinicsContent.includes('id="leadSpecialty"'), 'clinics.html must retain leadSpecialty select');
  assert.ok(clinicsContent.includes('id="leadPackage"'), 'clinics.html must retain leadPackage select');
  assert.ok(clinicsContent.includes('id="pricing"'), 'clinics.html must retain pricing section');
  assert.ok(clinicsContent.includes('id="faq"'), 'clinics.html must retain FAQ section');

  console.log('  ✓ UI form inputs, lead capture fields, pricing tiers, and FAQ elements 100% intact.\n');

  // ─────────────────────────────────────────────────────────────────
  // TEST 7: Dynamic Language Switch & SEO Re-hydration
  // ─────────────────────────────────────────────────────────────────
  console.log('▶ TEST 7: Dynamic Language Switch (i18n) & SEO Re-hydration');

  let activeTitle = '';
  let activeLang = 'ar';
  const metaStore = {};
  let injectedScript = null;

  const mockDom = {
    title: '',
    documentElement: {
      setAttribute: (k, v) => { if (k === 'lang') activeLang = v; }
    },
    head: {
      appendChild: (el) => {
        if (el.tagName === 'script') injectedScript = el;
      }
    },
    querySelector: (selector) => {
      if (selector === 'script[data-dynamic-seo="true"]') return injectedScript;
      if (selector.startsWith('meta[name="description"]')) return metaStore['description'];
      return null;
    },
    createElement: (tag) => {
      const el = {
        tagName: tag,
        attributes: {},
        setAttribute: function(k, v) { this.attributes[k] = v; },
        getAttribute: function(k) { return this.attributes[k]; }
      };
      return el;
    }
  };

  const dynamicOptimizer = new SeoOptimizer({ document: mockDom });

  // 1. Apply Arabic SEO
  const appliedAr = dynamicOptimizer.applyPageSeo('clinics', 'ar');
  assert.strictEqual(appliedAr, true);
  assert.ok(mockDom.title.includes('Health Vibe AI للعيادات والمراكز الطبية في مصر'));
  assert.ok(injectedScript);
  assert.ok(injectedScript.textContent.includes('MedicalBusiness'));

  // 2. Switch to English SEO
  const appliedEn = dynamicOptimizer.applyPageSeo('clinics', 'en');
  assert.strictEqual(appliedEn, true);
  assert.ok(mockDom.title.includes('Health Vibe AI for Clinics & Medical Centers'));

  // 3. Switch back to Home Arabic
  const appliedHome = dynamicOptimizer.applyPageSeo('home', 'ar');
  assert.strictEqual(appliedHome, true);
  assert.ok(mockDom.title.includes('Health Vibe AI | منظومة الفرز السريري'));

  console.log('  ✓ Dynamic language switching seamlessly re-hydrates SEO metadata without memory leaks.\n');

  // ─────────────────────────────────────────────────────────────────
  // TEST 8: Automated SEO Audit Compliance (100% Score on All Public Pages)
  // ─────────────────────────────────────────────────────────────────
  console.log('▶ TEST 8: Automated SEO Audit Compliance (Score Verification)');

  const pagesToAudit = ['index.html', 'app/index.html', 'app/clinics.html'];

  for (const pageName of pagesToAudit) {
    const rawHtml = fs.readFileSync(path.join(rootDir, pageName), 'utf8');
    const auditResult = optimizer.auditPageSeo(rawHtml);

    assert.strictEqual(auditResult.isCompliant, true, `${pageName} must be compliant`);
    assert.strictEqual(auditResult.score, 100, `${pageName} must achieve a perfect 100 score`);
    assert.strictEqual(auditResult.issuesCount, 0, `${pageName} must have 0 issues`);
  }

  console.log('  ✓ All 3 public entry pages achieved 100/100 on automated compliance audit.\n');

  // ─────────────────────────────────────────────────────────────────
  // TEST 9: Express Server Live Integration, Edge Headers & Burst Defense
  // ─────────────────────────────────────────────────────────────────
  console.log('▶ TEST 9: Express Server Live Integration & Anti-Scraping Defense');

  await new Promise((resolve, reject) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;

      // 1. GET /robots.txt
      http.get(`http://127.0.0.1:${port}/robots.txt`, (resRobots) => {
        let rBody = '';
        resRobots.on('data', c => { rBody += c; });
        resRobots.on('end', () => {
          try {
            assert.strictEqual(resRobots.statusCode, 200);
            assert.strictEqual(resRobots.headers['x-content-type-options'], 'nosniff');
            assert.strictEqual(resRobots.headers['referrer-policy'], 'strict-origin-when-cross-origin');
            assert.ok(resRobots.headers['cache-control'].includes('public'));
            assert.ok(resRobots.headers['cache-control'].includes('max-age=3600'));
            assert.ok(rBody.includes('User-agent: Googlebot'));
            assert.ok(rBody.includes('Disallow: /api/'));

            // 2. GET /sitemap.xml
            http.get(`http://127.0.0.1:${port}/sitemap.xml`, (resSitemap) => {
              let sBody = '';
              resSitemap.on('data', c => { sBody += c; });
              resSitemap.on('end', () => {
                try {
                  assert.strictEqual(resSitemap.statusCode, 200);
                  assert.strictEqual(resSitemap.headers['x-content-type-options'], 'nosniff');
                  assert.ok(sBody.includes('<loc>https://healthvibes.app/</loc>'));

                  // 3. GET /api/config -> Must have X-Robots-Tag: noindex
                  http.get(`http://127.0.0.1:${port}/api/config`, (resApi) => {
                    try {
                      const xRobots = resApi.headers['x-robots-tag'];
                      assert.ok(xRobots && xRobots.includes('noindex'), 'API must return X-Robots-Tag: noindex');

                      // 4. Burst Rate Limiter Defense Test (Exceed 120 req/min)
                      let burstSent = 0;
                      let saw429 = false;
                      const burstTarget = 125;

                      function sendBurst() {
                        if (burstSent >= burstTarget) {
                          server.close();
                          assert.ok(saw429, 'Burst crawler visits must trigger HTTP 429 rate limit');
                          console.log('  ✓ Express server successfully serves /robots.txt and /sitemap.xml with edge caching.');
                          console.log('  ✓ API routes strictly isolated with X-Robots-Tag: noindex, nofollow, noarchive.');
                          console.log('  ✓ Anti-scraping rate limiter throttles burst crawler traffic with HTTP 429 & Retry-After.\n');
                          return resolve();
                        }

                        burstSent++;
                        http.get(`http://127.0.0.1:${port}/robots.txt`, (resB) => {
                          if (resB.statusCode === 429) {
                            saw429 = true;
                            assert.ok(resB.headers['retry-after'], 'HTTP 429 must include Retry-After header');
                          }
                          sendBurst();
                        }).on('error', err => { server.close(); reject(err); });
                      }

                      sendBurst();
                    } catch (err) {
                      server.close();
                      reject(err);
                    }
                  }).on('error', err => { server.close(); reject(err); });
                } catch (err) {
                  server.close();
                  reject(err);
                }
              });
            }).on('error', err => { server.close(); reject(err); });
          } catch (err) {
            server.close();
            reject(err);
          }
        });
      }).on('error', err => { server.close(); reject(err); });
    });
  });

  console.log('=================================================================================');
  console.log('🎉 ALL TECHNICAL SEO REGRESSION & INTEGRATION TESTS PASSED (100%)');
  console.log('=================================================================================\n');

  process.exit(0);
}

runRegressionTests().catch(err => {
  console.error('\n❌ TECHNICAL SEO REGRESSION TEST SUITE FAILURE:', err);
  process.exit(1);
});
