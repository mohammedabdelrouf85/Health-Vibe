#!/usr/bin/env node
/**
 * Health Vibe AI - File Size Modularization Gate
 *
 * Usage:
 *   node scripts/check-file-size.js                 # Report files > 1,500 lines
 *   node scripts/check-file-size.js --strict        # Exit 1 if any file exceeds limit
 *   node scripts/check-file-size.js --max-lines=1500
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TARGET_DIRS = ['app', 'backend'];
const EXTENSIONS = new Set(['.js', '.css']);
const IGNORE_DIRS = new Set(['node_modules', '.git', 'scratch', 'output']);

function parseArgs(argv) {
  let maxLines = 1500;
  let strict = false;
  for (const arg of argv) {
    if (arg === '--strict') strict = true;
    else if (arg.startsWith('--max-lines=')) maxLines = Number(arg.split('=')[1]) || 1500;
  }
  return { maxLines, strict };
}

function walk(dir, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, results);
    else if (EXTENSIONS.has(path.extname(entry.name))) results.push(full);
  }
  return results;
}

function main() {
  const { maxLines, strict } = parseArgs(process.argv.slice(2));
  const files = TARGET_DIRS.flatMap(d => walk(path.join(ROOT, d)));
  const oversized = [];

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf-8');
    const lines = content.split(/\r?\n/).length;
    if (lines > maxLines) {
      oversized.push({ rel: path.relative(ROOT, file).replace(/\\/g, '/'), lines });
    }
  }

  oversized.sort((a, b) => b.lines - a.lines);

  console.log(`Modularization Budget Check (max ${maxLines} lines per file):`);
  console.log(`  Scanned: ${files.length} JS/CSS files`);
  console.log(`  Over budget: ${oversized.length}`);
  for (const f of oversized) {
    console.log(`    - ${f.rel}: ${f.lines} lines (+${f.lines - maxLines} over)`);
  }

  if (strict && oversized.length > 0) process.exit(1);
}

main();
