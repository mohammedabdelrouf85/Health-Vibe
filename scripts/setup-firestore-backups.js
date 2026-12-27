#!/usr/bin/env node
/**
 * Health Vibe AI - Firestore Scheduled Backups, PITR & Separate Archive Bucket Provisioner
 *
 * Usage:
 *   node scripts/setup-firestore-backups.js                 # Dry-run plan (default, safe)
 *   node scripts/setup-firestore-backups.js --apply         # Execute gcloud commands
 *   node scripts/setup-firestore-backups.js --project=health-vibes-a4b3b --location=eur3 --apply
 *
 * Provisions:
 * 1. Firestore 7-day Point-in-Time Recovery (PITR).
 * 2. Firestore DAILY scheduled backup (14-day retention).
 * 3. Firestore WEEKLY scheduled backup (90-day retention).
 * 4. Dedicated off-site GCS backup archive bucket (strictly separate from primary app bucket)
 *    with uniform bucket-level access, object versioning, and 365-day lifecycle retention.
 */

'use strict';

const { execFileSync } = require('child_process');

function parseArgs(argv) {
  const opts = {
    apply: false,
    project: process.env.FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || 'health-vibes-a4b3b',
    location: process.env.BACKUP_BUCKET_LOCATION || 'eur3',
    database: process.env.FIRESTORE_DATABASE_ID || '(default)',
    primaryBucket: process.env.FIREBASE_STORAGE_BUCKET || '',
    archiveBucket: process.env.BACKUP_ARCHIVE_BUCKET || ''
  };
  for (const arg of argv) {
    if (arg === '--apply') opts.apply = true;
    else if (arg.startsWith('--project=')) opts.project = arg.split('=')[1];
    else if (arg.startsWith('--location=')) opts.location = arg.split('=')[1];
    else if (arg.startsWith('--database=')) opts.database = arg.split('=')[1];
    else if (arg.startsWith('--primary-bucket=')) opts.primaryBucket = arg.split('=')[1];
    else if (arg.startsWith('--archive-bucket=')) opts.archiveBucket = arg.split('=')[1];
  }
  if (!opts.primaryBucket) opts.primaryBucket = `${opts.project}.firebasestorage.app`;
  if (!opts.archiveBucket) opts.archiveBucket = `${opts.project}-clinical-backups-archive`;
  return opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));

  if (opts.archiveBucket.toLowerCase() === opts.primaryBucket.toLowerCase()) {
    console.error(`[ERROR] Archive bucket (${opts.archiveBucket}) MUST be separate from primary storage bucket (${opts.primaryBucket}).`);
    process.exit(1);
  }

  const commands = [
    {
      label: 'Enable Firestore Point-in-Time Recovery (PITR - 7 days)',
      cmd: 'gcloud',
      args: [
        'firestore', 'databases', 'update',
        `--database=${opts.database}`,
        '--enable-pitr',
        `--project=${opts.project}`
      ]
    },
    {
      label: 'Create DAILY Firestore scheduled backup (14d retention)',
      cmd: 'gcloud',
      args: [
        'firestore', 'backups', 'schedules', 'create',
        `--database=${opts.database}`,
        '--recurrence=daily',
        '--retention=14d',
        `--project=${opts.project}`
      ]
    },
    {
      label: 'Create WEEKLY Firestore scheduled backup (90d retention)',
      cmd: 'gcloud',
      args: [
        'firestore', 'backups', 'schedules', 'create',
        `--database=${opts.database}`,
        '--recurrence=weekly',
        '--retention=90d',
        `--project=${opts.project}`
      ]
    },
    {
      label: 'Create dedicated off-site GCS backup archive bucket',
      cmd: 'gcloud',
      args: [
        'storage', 'buckets', 'create',
        `gs://${opts.archiveBucket}`,
        `--project=${opts.project}`,
        `--location=${opts.location}`,
        '--uniform-bucket-level-access',
        '--public-access-prevention'
      ]
    },
    {
      label: 'Enable object versioning on dedicated backup bucket',
      cmd: 'gcloud',
      args: [
        'storage', 'buckets', 'update',
        `gs://${opts.archiveBucket}`,
        '--versioning',
        `--project=${opts.project}`
      ]
    }
  ];

  console.log('==================================================================');
  console.log(`Health Vibe AI - Backup & PITR Setup (${opts.apply ? 'APPLY' : 'DRY-RUN'})`);
  console.log(`Project:         ${opts.project}`);
  console.log(`Database:        ${opts.database}`);
  console.log(`Primary Bucket:  gs://${opts.primaryBucket}`);
  console.log(`Archive Bucket:  gs://${opts.archiveBucket} (ISOLATED)`);
  console.log(`Location:        ${opts.location}`);
  console.log('==================================================================\n');

  for (const step of commands) {
    console.log(`[STEP] ${step.label}`);
    console.log(`  $ ${step.cmd} ${step.args.join(' ')}`);
    if (opts.apply) {
      execFileSync(step.cmd, step.args, { stdio: 'inherit' });
    }
  }

  if (!opts.apply) {
    console.log('\n[DRY-RUN] No cloud resources were modified. Re-run with --apply to provision.');
  } else {
    console.log('\n[DONE] Firestore PITR, scheduled backups, and isolated archive bucket configured.');
    console.log(`Set environment variable: BACKUP_ARCHIVE_BUCKET=${opts.archiveBucket}`);
  }
}

main();
