/**
 * Health Vibe AI - Build-Time Sitemap Generator
 *
 * Scans real public HTML pages inside `app/` (Firebase Hosting public directory),
 * excludes non-indexable/error/private pages, and writes `app/sitemap.xml` and
 * root `sitemap.xml` using the canonical origin (`https://healthvibes.app`).
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const APP_DIR = path.join(ROOT_DIR, 'app');
const SITE_ORIGIN = 'https://healthvibes.app';

// Pages excluded from sitemap (error pages, internal decks, etc.)
const EXCLUDED_FILES = new Set(['404.html', 'pitch.html']);

function getPriority(filename) {
  if (filename === 'index.html') return { priority: '1.0', changefreq: 'daily' };
  if (filename === 'clinics.html') return { priority: '0.9', changefreq: 'weekly' };
  if (filename === 'privacy.html') return { priority: '0.5', changefreq: 'monthly' };
  return { priority: '0.8', changefreq: 'weekly' };
}

function generateSitemap() {
  const entries = fs.readdirSync(APP_DIR)
    .filter((name) => name.endsWith('.html') && !EXCLUDED_FILES.has(name))
    .filter((name) => {
      const content = fs.readFileSync(path.join(APP_DIR, name), 'utf8');
      return !/<meta\b[^>]*name=["']robots["'][^>]*noindex/i.test(content);
    })
    .sort((a, b) => {
      if (a === 'index.html') return -1;
      if (b === 'index.html') return 1;
      return a.localeCompare(b);
    });

  const lastmod = new Date().toISOString().slice(0, 10);
  const urlBlocks = entries.map((filename) => {
    const urlPath = filename === 'index.html' ? '/' : `/${filename}`;
    const loc = `${SITE_ORIGIN}${urlPath}`;
    const { priority, changefreq } = getPriority(filename);
    const sep = urlPath.includes('?') ? '&' : '?';

    return [
      '  <url>',
      `    <loc>${loc}</loc>`,
      `    <xhtml:link rel="alternate" hreflang="ar" href="${loc}${sep}lang=ar" />`,
      `    <xhtml:link rel="alternate" hreflang="ar-EG" href="${loc}${sep}lang=ar" />`,
      `    <xhtml:link rel="alternate" hreflang="en" href="${loc}${sep}lang=en" />`,
      `    <xhtml:link rel="alternate" hreflang="en-EG" href="${loc}${sep}lang=en" />`,
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${loc}" />`,
      `    <lastmod>${lastmod}</lastmod>`,
      `    <changefreq>${changefreq}</changefreq>`,
      `    <priority>${priority}</priority>`,
      '  </url>'
    ].join('\n');
  });

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '        xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urlBlocks,
    '</urlset>',
    ''
  ].join('\n');

  fs.writeFileSync(path.join(APP_DIR, 'sitemap.xml'), xml, 'utf8');
  fs.writeFileSync(path.join(ROOT_DIR, 'sitemap.xml'), xml, 'utf8');

  console.log(`[sitemap] Generated sitemap.xml with ${entries.length} real public pages for ${SITE_ORIGIN}`);
  return entries;
}

if (require.main === module) {
  generateSitemap();
}

module.exports = { generateSitemap, SITE_ORIGIN };
