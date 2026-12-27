/**
 * Health Vibe AI - Build-Time Content Hash Asset Manifest Generator
 *
 * Computes SHA-256 content hashes (8 chars) for JS and CSS assets inside `app/`
 * so Firebase Hosting can serve them with `Cache-Control: public, max-age=31536000, immutable`
 * while HTML pages stay `no-cache, must-revalidate`.
 *
 * Outputs `app/asset-manifest.json`. Pass `--apply-html` to rewrite `?v=<hash>`
 * query strings in HTML files under `app/`.
 */

'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const APP_DIR = path.resolve(__dirname, '..', 'app');
const MANIFEST_PATH = path.join(APP_DIR, 'asset-manifest.json');
const HASH_EXTS = new Set(['.js', '.css']);

function walk(dir, relBase = '') {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      results.push(...walk(full, rel));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (HASH_EXTS.has(ext) && entry.name !== 'sw.js') {
        results.push({ full, rel: rel.replace(/\\/g, '/') });
      }
    }
  }
  return results;
}

function hashFile(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8);
}

function applyHashesToHtml(manifest) {
  const htmlFiles = fs.readdirSync(APP_DIR)
    .filter((name) => name.endsWith('.html'))
    .map((name) => path.join(APP_DIR, name));

  let updatedFiles = 0;
  for (const htmlPath of htmlFiles) {
    const orig = fs.readFileSync(htmlPath, 'utf8');
    // Safety guard: never mutate a truncated file
    if (orig.includes('truncated for diff preview')) {
      console.warn(`[hash-assets] Skipping truncated file: ${path.basename(htmlPath)}`);
      continue;
    }
    const updated = orig.replace(/(src|href)=["'](\.\/|\/)([^"'?#]+\.(?:js|css))(?:\?[^"']*)?["']/gi, (full, attr, prefix, rel) => {
      const normalized = rel.replace(/\\/g, '/');
      if (manifest[normalized]) {
        return `${attr}="${prefix}${normalized}?v=${manifest[normalized].hash}"`;
      }
      return full;
    });
    if (updated !== orig) {
      fs.writeFileSync(htmlPath, updated, 'utf8');
      updatedFiles++;
    }
  }
  return updatedFiles;
}

function generateAssetHashes(options = {}) {
  const files = walk(APP_DIR).sort((a, b) => a.rel.localeCompare(b.rel));
  const assets = {};
  for (const item of files) {
    const h = hashFile(item.full);
    assets[item.rel] = {
      hash: h,
      versionedUrl: `/${item.rel}?v=${h}`
    };
  }
  const payload = {
    generatedAt: new Date().toISOString(),
    count: Object.keys(assets).length,
    assets
  };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');

  let updatedHtml = 0;
  if (options.applyHtml) {
    updatedHtml = applyHashesToHtml(assets);
  }
  console.log(`[hash-assets] Hashed ${payload.count} JS/CSS assets -> app/asset-manifest.json (HTML updated: ${updatedHtml})`);
  return payload;
}

if (require.main === module) {
  generateAssetHashes({ applyHtml: process.argv.includes('--apply-html') });
}

module.exports = { generateAssetHashes, applyHashesToHtml };
