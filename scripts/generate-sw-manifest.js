/**
 * Health Vibe AI - Build-Time Service Worker Precache Manifest Generator
 *
 * Scans real static assets inside `app/` and outputs `app/sw-precache-manifest.json`
 * so `app/sw.js` can precache assets individually without hardcoding file lists.
 */

'use strict';

const fs = require('fs');
const path = require('path');

const APP_DIR = path.resolve(__dirname, '..', 'app');
const OUT_FILE = path.join(APP_DIR, 'sw-precache-manifest.json');

const ALLOWED_EXTS = new Set(['.html', '.css', '.js', '.json', '.png', '.jpg', '.webp', '.ico']);
const EXCLUDED_NAMES = new Set([
  '404.html',
  'sw.js',
  'sw-precache-manifest.json',
  'build-info.json'
]);

function walkAssets(dir, relBase = '') {
  const urls = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      urls.push(...walkAssets(full, rel));
    } else if (entry.isFile()) {
      if (EXCLUDED_NAMES.has(entry.name)) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (!ALLOWED_EXTS.has(ext)) continue;
      urls.push(`/${rel.replace(/\\/g, '/')}`);
    }
  }
  return urls;
}

function generateSwManifest() {
  const assets = Array.from(new Set(['/', '/offline.html', ...walkAssets(APP_DIR)])).sort();
  const payload = {
    version: `hv-cache-${new Date().toISOString().replace(/[:.]/g, '-')}`,
    generatedAt: new Date().toISOString(),
    count: assets.length,
    assets
  };
  fs.writeFileSync(OUT_FILE, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`[sw-manifest] Generated sw-precache-manifest.json (${assets.length} assets)`);
  return payload;
}

if (require.main === module) {
  generateSwManifest();
}

module.exports = { generateSwManifest };
