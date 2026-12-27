# Server Deployment & Disaster Recovery Architecture

## 1. Why Local Disk Backups Are Prohibited in Production

In **Firebase Cloud Functions / Cloud Run**, the container filesystem is **ephemeral**:
- Any file written to local disk (e.g., `scratch/secure-backups/`) is permanently erased on scale-down, cold start, or redeployment.
- Plaintext `payload.json` files must never be written to disk in production.

`backend/backup-service.js` now **fails closed** in serverless/production runtimes (`CLOUD_BACKUP_BUCKET_REQUIRED`) unless a dedicated, isolated GCS backup archive bucket (`BACKUP_ARCHIVE_BUCKET`) is configured.

## 2. Primary Backup Strategy: Firestore Scheduled Backups + PITR

1. **Point-in-Time Recovery (PITR)**:
   - Continuous 7-day recovery window at 1-minute granularity.
2. **Scheduled Managed Backups**:
   - **Daily**: retained for `14d`.
   - **Weekly**: retained for `90d`.
3. **Separate Off-Site GCS Backup Bucket (`BACKUP_ARCHIVE_BUCKET`)**:
   - Strictly isolated from the primary runtime Storage bucket (`FIREBASE_STORAGE_BUCKET`).
   - Enforced by `assertBackupBucketIsolation(primary, archive)` — throws `BACKUP_BUCKET_NOT_ISOLATED` if they match.
   - Stores **only** AES-256-GCM encrypted `payload.vault.json` + SHA-256 `manifest.json` (zero plaintext payloads).
   - Configured with `--uniform-bucket-level-access`, `--public-access-prevention`, and object versioning.

### Provisioning Command

```bash
# Preview commands (safe dry-run)
node scripts/setup-firestore-backups.js --project=health-vibes-a4b3b --location=eur3

# Apply to GCP / Firebase project
node scripts/setup-firestore-backups.js --project=health-vibes-a4b3b --location=eur3 --apply
```

## 3. Required Environment Variables

| Variable | Description |
| --- | --- |
| `BACKUP_ARCHIVE_BUCKET` | Dedicated GCS bucket name for encrypted backup vaults (must differ from `FIREBASE_STORAGE_BUCKET`). |
| `BACKUP_ENCRYPTION_SECRET` | Secret used to derive the AES-256-GCM backup vault encryption key. |
| `RESTORE_TEST_PROJECT_ID` | Isolated staging/test project for monthly restore drills (never `health-vibes-a4b3b`). |
| `ALLOW_EPHEMERAL_BACKUP_DISK` | Leave unset/`false` in production. Only `true` for local unit tests / CI drills. |

## 4. Monthly Restore Drill (Automated)

- Workflow: `.github/workflows/monthly-restore-drill.yml` (runs on the 1st of every month at `03:00 UTC`, plus manual `workflow_dispatch`).
- Script: `scripts/monthly-restore-drill.js --test-project=health-vibes-staging`.
- Strictly blocks running against production (`health-vibes-a4b3b`).
- Produces archived audit artifacts (`retention-days: 365`):
  - `output/restore-drill-report.json`
  - `output/restore-drill-report.md`

## 5. Acceptance Criteria

- Firestore PITR enabled (`7` days) and daily (`14d`) + weekly (`90d`) scheduled backups active on production.
- Dedicated `BACKUP_ARCHIVE_BUCKET` created and isolated from primary app Storage bucket.
- Monthly restore drill report uploaded successfully against an isolated test project (`health-vibes-staging` / `health-vibes-demo`).
