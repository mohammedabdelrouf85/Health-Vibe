/**
 * Health Vibe AI - Landing & App Bundle Budget Analyzer (Zero-Dependency)
 *
 * Measures raw and gzipped sizes and external asset counts for index.html
 * and app/index.html against the target budget (< 300KB gzipped, <= 15 files).
 *
 * Usage:
 *   node scripts/bundle-check.js
 *   node scripts/bundle-check.js --fail-on-budget
 */

'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const MAX_GZIP_BYTES = 300 * 1024;
const MAX_FILES = 15;

function gzipSize(buffer) {
  return zlib.gzipSync(buffer, { level: 9 }).length;
}

function formatKB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function analyzeHtmlEntry(entryPath) {
  const fullPath = path.resolve(entryPath);
  const dir = path.dirname(fullPath);
  const rawHtml = fs.readFileSync(fullPath);
  const html = rawHtml.toString('utf8');

  const assets = [];
  const seen = new Set();

  const scriptRegex = /<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi;
  const styleRegex = /<link\b[^>]*\brel=["']stylesheet["'][^>]*\bhref=["']([^"']+)["'][^>]*>/gi;

  for (const [regex, type] of [[scriptRegex, 'js'], [styleRegex, 'css']]) {
    let m;
    while ((m = regex.exec(html)) !== null) {
      const ref = m[1];
      if (seen.has(ref)) continue;
      seen.add(ref);
      const isExternal = /^https?:\/\//i.test(ref);
      if (isExternal) {
        assets.push({ ref, type, external: true, rawBytes: 0, gzipBytes: 0 });
        continue;
      }
      const cleanRel = ref.split('?')[0].replace(/^\.\//, '');
      const assetPath = path.join(dir, cleanRel);
      if (fs.existsSync(assetPath)) {
        const buf = fs.readFileSync(assetPath);
        assets.push({ ref, type, external: false, rawBytes: buf.length, gzipBytes: gzipSize(buf) });
      } else {
        assets.push({ ref, type, external: false, missing: true, rawBytes: 0, gzipBytes: 0 });
      }
    }
  }

  const totalRaw = rawHtml.length + assets.reduce((sum, a) => sum + a.rawBytes, 0);
  const totalGzip = gzipSize(rawHtml) + assets.reduce((sum, a) => sum + a.gzipBytes, 0);
  const totalFiles = 1 + assets.length;

  return {
    entryPath,
    htmlRaw: rawHtml.length,
    htmlGzip: gzipSize(rawHtml),
    totalFiles,
    totalRaw,
    totalGzip,
    assets,
    withinBudget: totalGzip <= MAX_GZIP_BYTES && totalFiles <= MAX_FILES
  };
}

function main() {
  const failOnBudget = process.argv.includes('--fail-on-budget');
  const targets = ['index.html', 'app/index.html'].filter((p) => fs.existsSync(path.resolve(p)));
  let anyOverBudget = false;

  console.log('=== Health Vibe AI Bundle Budget Report ===');
  console.log(`Budget: <= ${formatKB(MAX_GZIP_BYTES)} gzipped | <= ${MAX_FILES} files\n`);

  for (const target of targets) {
    const report = analyzeHtmlEntry(target);
    if (!report.withinBudget) anyOverBudget = true;
    const status = report.withinBudget ? 'PASS' : 'OVER_BUDGET';
    console.log(`[${status}] ${report.entryPath}`);
    console.log(`  Files: ${report.totalFiles} | Raw: ${formatKB(report.totalRaw)} | Gzip: ${formatKB(report.totalGzip)}`);
    const top = report.assets
      .filter((a) => !a.external && a.rawBytes > 0)
      .sort((a, b) => b.gzipBytes - a.gzipBytes)
      .slice(0, 5);
    if (top.length) {
      console.log('  Top local assets:');
      top.forEach((a) => console.log(`    - ${a.ref}: ${formatKB(a.rawBytes)} raw / ${formatKB(a.gzipBytes)} gzip`));
    }
    console.log('');
  }

  if (failOnBudget && anyOverBudget) {
    process.exit(1);
  }
}

main();
