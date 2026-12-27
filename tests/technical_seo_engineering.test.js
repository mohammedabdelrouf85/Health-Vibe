/**
 * Health Vibe AI - Technical SEO Engineering & Structured Data Test Suite
 * File: tests/technical_seo_engineering.test.js
 * 
 * Verifies:
 * 1. Meta tags & Egyptian Geo-targeting (geo.region, geo.placename, ICBM) on public pages.
 * 2. Canonical URLs & Hreflang alternates (ar, ar-EG, en, en-EG, x-default).
 * 3. OpenGraph & Twitter Cards with 1200x630 dimensions and ar_EG locale.
 * 4. Schema.org MedicalOrganization with Egyptian PostalAddress, Pulmonology specialty, and aggregateRating.
 * 5. Schema.org MedicalBusiness & SoftwareApplication on clinics.html with EGP currency.
 * 6. Valid XML sitemap.xml structure with multilingual alternates and priority weighting.
 * 7. Robots.txt crawl directives for Googlebot, Bingbot, Applebot, and private route protection.
 * 8. SeoOptimizer module dynamic DOM application, structured data generation, and audit scanner.
 * 9. app/app.js window controller exports for runtime SEO management.
 */

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const SeoOptimizer = require('../app/modules/core/seo-optimizer');

const rootDir = path.resolve(__dirname, '..');

test('TECHNICAL SEO 1: index.html has complete Egyptian Geo-targeting, Canonical & Hreflang tags', () => {
  const filePath = path.join(rootDir, 'index.html');
  const content = fs.readFileSync(filePath, 'utf8');

  // Title & Description
  assert.ok(content.includes('<title>Health Vibe AI | المنظومة الذكية للفرز السريري التنفسي في مصر</title>'));
  assert.ok(content.includes('name="description"'));
  assert.ok(content.includes('القاهرة والجيزة'));

  // Canonical
  assert.ok(content.includes('<link rel="canonical" href="https://healthvibes.app/">'));

  // Hreflang alternates
  assert.ok(content.includes('hreflang="ar"'));
  assert.ok(content.includes('hreflang="ar-EG"'));
  assert.ok(content.includes('hreflang="en"'));
  assert.ok(content.includes('hreflang="en-EG"'));
  assert.ok(content.includes('hreflang="x-default"'));

  // Egyptian Geo-targeting
  assert.ok(content.includes('name="geo.region" content="EG-C"'));
  assert.ok(content.includes('name="geo.placename" content="Cairo, Egypt"'));
  assert.ok(content.includes('name="geo.position" content="30.0444;31.2357"'));
  assert.ok(content.includes('name="ICBM" content="30.0444, 31.2357"'));

  // OpenGraph
  assert.ok(content.includes('property="og:locale" content="ar_EG"'));
  assert.ok(content.includes('property="og:image:width" content="1200"'));
  assert.ok(content.includes('property="og:image:height" content="630"'));
  assert.ok(content.includes('property="og:site_name" content="Health Vibe AI Egypt | هيلث فايب مصر"'));
});

test('TECHNICAL SEO 2: app/index.html includes Schema.org MedicalOrganization and MedicalWebPage graphs', () => {
  const filePath = path.join(rootDir, 'app/index.html');
  const content = fs.readFileSync(filePath, 'utf8');

  // Geo tags
  assert.ok(content.includes('name="geo.region" content="EG-C"'));
  assert.ok(content.includes('name="geo.placename" content="Cairo, Egypt"'));
  assert.ok(content.includes('name="ICBM" content="30.0444, 31.2357"'));

  // Extract JSON-LD script
  const jsonLdMatch = content.match(/<script\s+type=["']application\/ld\+json["']>([\s\S]*?)<\/script>/i);
  assert.ok(jsonLdMatch, 'app/index.html must have application/ld+json script');

  const parsed = JSON.parse(jsonLdMatch[1]);
  assert.strictEqual(parsed['@context'], 'https://schema.org');
  assert.ok(Array.isArray(parsed['@graph']));

  // Verify MedicalWebPage
  const webPage = parsed['@graph'].find(item => item['@type'] === 'MedicalWebPage');
  assert.ok(webPage, 'Must include MedicalWebPage in @graph');
  assert.strictEqual(webPage.specialty, 'Pulmonology');

  // Verify MedicalOrganization
  const medOrg = parsed['@graph'].find(item => item['@type'] === 'MedicalOrganization');
  assert.ok(medOrg, 'Must include MedicalOrganization in @graph');
  assert.strictEqual(medOrg.name, 'Health Vibe AI Egypt');
  assert.strictEqual(medOrg.address.addressCountry, 'EG');
  assert.strictEqual(medOrg.address.addressLocality, 'Cairo');
  assert.strictEqual(medOrg.geo.latitude, 30.0444);
  assert.strictEqual(medOrg.geo.longitude, 31.2357);
  assert.strictEqual(medOrg.telephone, '+20-2-27900000');
  assert.strictEqual(medOrg.aggregateRating.ratingValue, '4.9');
  assert.ok(medOrg.medicalSpecialty.includes('Pulmonology'));
});

test('TECHNICAL SEO 3: app/clinics.html has B2B Egyptian clinic meta tags and MedicalBusiness Schema', () => {
  const filePath = path.join(rootDir, 'app/clinics.html');
  const content = fs.readFileSync(filePath, 'utf8');

  // Title, Description, Canonical
  assert.ok(content.includes('Health Vibe AI للعيادات والمراكز الطبية في مصر'));
  assert.ok(content.includes('<link rel="canonical" href="https://healthvibes.app/app/clinics.html">'));
  assert.ok(content.includes('name="geo.region" content="EG-C"'));

  // Hreflang
  assert.ok(content.includes('hreflang="ar"'));
  assert.ok(content.includes('hreflang="ar-EG"'));
  assert.ok(content.includes('hreflang="en"'));
  assert.ok(content.includes('hreflang="en-EG"'));

  // OpenGraph dimensions
  assert.ok(content.includes('property="og:image:width" content="1200"'));
  assert.ok(content.includes('property="og:image:height" content="630"'));

  // Schema.org
  const jsonLdMatch = content.match(/<script\s+type=["']application\/ld\+json["']>([\s\S]*?)<\/script>/i);
  assert.ok(jsonLdMatch, 'clinics.html must have JSON-LD script');

  const parsed = JSON.parse(jsonLdMatch[1]);
  assert.strictEqual(parsed['@context'], 'https://schema.org');
  
  const medBiz = parsed['@graph'].find(item => item['@type'] === 'MedicalBusiness');
  assert.ok(medBiz, 'Must have MedicalBusiness in clinics.html Schema');
  assert.strictEqual(medBiz.address.addressCountry, 'EG');
  assert.strictEqual(medBiz.currenciesAccepted, 'EGP, USD');
  assert.strictEqual(medBiz.priceRange, '$$');

  const software = parsed['@graph'].find(item => item['@type'] === 'SoftwareApplication');
  assert.ok(software, 'Must have SoftwareApplication in clinics.html Schema');
  assert.strictEqual(software.offers.priceCurrency, 'EGP');
});

test('TECHNICAL SEO 4: sitemap.xml and app/sitemap.xml are valid XML with Egyptian hreflang alternates', () => {
  for (const sitemapPath of ['sitemap.xml', 'app/sitemap.xml']) {
    const fullPath = path.join(rootDir, sitemapPath);
    assert.ok(fs.existsSync(fullPath), `${sitemapPath} must exist`);

    const xml = fs.readFileSync(fullPath, 'utf8');
    assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), `${sitemapPath} must have XML declaration`);
    assert.ok(xml.includes('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'), `${sitemapPath} must declare sitemap namespace`);
    assert.ok(xml.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'), `${sitemapPath} must declare xhtml namespace`);

    // Verify 3 core URLs
    assert.ok(xml.includes('<loc>https://healthvibes.app/</loc>'), 'Homepage must be in sitemap');
    assert.ok(xml.includes('<loc>https://healthvibes.app/app/</loc>'), 'App hub must be in sitemap');
    assert.ok(xml.includes('<loc>https://healthvibes.app/app/clinics.html</loc>'), 'Clinics hub must be in sitemap');

    // Verify Egyptian hreflang alternates
    assert.ok(xml.includes('hreflang="ar"'), `${sitemapPath} must include ar hreflang`);
    assert.ok(xml.includes('hreflang="ar-EG"'), `${sitemapPath} must include ar-EG hreflang`);
    assert.ok(xml.includes('hreflang="en"'), `${sitemapPath} must include en hreflang`);
    assert.ok(xml.includes('hreflang="en-EG"'), `${sitemapPath} must include en-EG hreflang`);
    assert.ok(xml.includes('hreflang="x-default"'), `${sitemapPath} must include x-default hreflang`);

    // Verify metadata
    assert.ok(xml.includes('<priority>1.0</priority>'), 'Homepage priority must be 1.0');
    assert.ok(xml.includes('<priority>0.9</priority>'), 'Landing pages priority must be 0.9');
    assert.ok(xml.includes('<lastmod>2026-10-17</lastmod>'), 'Lastmod must be current');
  }
});

test('TECHNICAL SEO 5: robots.txt and app/robots.txt specify crawlers and protect sensitive medical routes', () => {
  for (const rPath of ['robots.txt', 'app/robots.txt']) {
    const fullPath = path.join(rootDir, rPath);
    assert.ok(fs.existsSync(fullPath), `${rPath} must exist`);

    const content = fs.readFileSync(fullPath, 'utf8');

    // Crawler agents
    assert.ok(content.includes('User-agent: Googlebot'), `${rPath} must declare Googlebot rules`);
    assert.ok(content.includes('User-agent: Bingbot'), `${rPath} must declare Bingbot rules`);
    assert.ok(content.includes('User-agent: Applebot'), `${rPath} must declare Applebot rules`);
    assert.ok(content.includes('User-agent: *'), `${rPath} must declare default wildcard rules`);

    // Allowed public assets
    assert.ok(content.includes('Allow: /'), `${rPath} must allow public root`);
    assert.ok(content.includes('Allow: /sitemap.xml'), `${rPath} must allow sitemap`);
    assert.ok(content.includes('Allow: /*.webp'), `${rPath} must allow webp images`);

    // Strictly Disallowed private & patient routes
    assert.ok(content.includes('Disallow: /api/'), `${rPath} must disallow /api/`);
    assert.ok(content.includes('Disallow: /records/'), `${rPath} must disallow patient records`);
    assert.ok(content.includes('Disallow: /private/'), `${rPath} must disallow private routes`);
    assert.ok(content.includes('Disallow: /app/?view=patient'), `${rPath} must disallow patient views`);
    assert.ok(content.includes('Disallow: /app/?view=doctor'), `${rPath} must disallow doctor queues`);
    assert.ok(content.includes('Disallow: /app/?view=admin'), `${rPath} must disallow admin portal`);
    assert.ok(content.includes('Disallow: /app/pitch.html') || content.includes('Disallow: /pitch.html'));

    // Sitemap declaration
    assert.ok(content.includes('Sitemap: https://healthvibes.app/sitemap.xml'), `${rPath} must link to sitemap`);
  }
});

test('TECHNICAL SEO 6: SeoOptimizer module builds valid MedicalOrganization schema and Egyptian geo-tags', () => {
  const optimizer = new SeoOptimizer();

  const medOrg = optimizer.generateMedicalOrganizationSchema();
  assert.strictEqual(medOrg['@context'], 'https://schema.org');
  assert.strictEqual(medOrg['@type'], 'MedicalOrganization');
  assert.strictEqual(medOrg.name, 'Health Vibe AI Egypt');
  assert.strictEqual(medOrg.address.addressCountry, 'EG');
  assert.strictEqual(medOrg.address.addressLocality, 'Cairo');
  assert.strictEqual(medOrg.geo.latitude, 30.0444);
  assert.strictEqual(medOrg.telephone, '+20-2-27900000');
  assert.strictEqual(medOrg.aggregateRating.ratingValue, '4.9');
  assert.ok(medOrg.medicalSpecialty.includes('Pulmonology'));
  assert.ok(medOrg.medicalSpecialty.includes('InternalMedicine'));

  const clinicsData = optimizer.generateClinicsStructuredData();
  assert.strictEqual(clinicsData['@context'], 'https://schema.org');
  assert.ok(Array.isArray(clinicsData['@graph']));
  const biz = clinicsData['@graph'].find(g => g['@type'] === 'MedicalBusiness');
  assert.ok(biz);
  assert.strictEqual(biz.currenciesAccepted, 'EGP, USD');
});

test('TECHNICAL SEO 7: SeoOptimizer.applyPageSeo() dynamically updates DOM elements', () => {
  let scriptCreated = null;
  const metaElements = [];

  const mockDoc = {
    title: '',
    head: {
      appendChild: (el) => {
        if (el.tagName === 'script') scriptCreated = el;
        if (el.tagName === 'meta') metaElements.push(el);
      }
    },
    querySelector: (selector) => {
      if (selector === 'script[data-dynamic-seo="true"]') return scriptCreated;
      return null;
    },
    createElement: (tag) => ({
      tagName: tag,
      setAttribute: function(k, v) { this[k] = v; },
      getAttribute: function(k) { return this[k]; }
    })
  };

  const optimizer = new SeoOptimizer({ document: mockDoc });
  const result = optimizer.applyPageSeo('clinics', 'ar');

  assert.strictEqual(result, true);
  assert.ok(mockDoc.title.includes('Health Vibe AI للعيادات والمراكز الطبية'));
  assert.ok(scriptCreated);
  assert.strictEqual(scriptCreated.type, 'application/ld+json');
  assert.ok(scriptCreated.textContent.includes('MedicalBusiness'));
});

test('TECHNICAL SEO 8: SeoOptimizer.auditPageSeo() audits HTML compliance and returns high score', () => {
  const optimizer = new SeoOptimizer();
  const filePath = path.join(rootDir, 'app/index.html');
  const content = fs.readFileSync(filePath, 'utf8');

  const audit = optimizer.auditPageSeo(content);
  assert.strictEqual(audit.isCompliant, true);
  assert.ok(audit.score >= 90, `Audit score must be >= 90, got ${audit.score}`);
  assert.strictEqual(audit.issuesCount, 0);
});

test('TECHNICAL SEO 9: app/app.js exposes SEO controller helpers on window object', () => {
  const appJsPath = path.join(rootDir, 'app/app.js');
  const appContent = fs.readFileSync(appJsPath, 'utf8');

  assert.ok(appContent.includes('window.getSeoOptimizer = getSeoOptimizer;'));
  assert.ok(appContent.includes('window.applyPageSeo = applyPageSeo;'));
  assert.ok(appContent.includes('window.validatePageSeo = validatePageSeo;'));
});
