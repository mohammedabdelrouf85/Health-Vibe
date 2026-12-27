# Incremental Modularization Plan (≤ 1,500 Lines Per File)

## Current Measured Baseline

| File | Current Lines | Target | Notes |
| --- | ---: | ---: | --- |
| `app/app.js` | 25,598 | ≤ 1,500 / module | 15+ tests run `fs.readFileSync('app/app.js')` |
| `backend/server.js` | ~17,225 (down from 17,806 after Wave 1) | ≤ 1,500 / router | 12+ tests run `fs.readFileSync('backend/server.js')` |
| `app/styles.css` | 8,676 | ≤ 1,500 / stylesheet | 2 cross-browser tests assert raw selectors inside `app/styles.css` |

## Completed in Wave 1 (Zero Test Coupling, Zero Behavior Change)

Extracted 3 self-contained routers into `backend/routes/` using the existing `create*Router(deps)` pattern:
1. `backend/routes/billing-routes.js` → mounted at `/api/billing`
2. `backend/routes/seo-routes.js` → mounted at `/` (`/robots.txt`, `/sitemap.xml`, `/api/public/seo-*`)
3. `backend/routes/developer-workbench-routes.js` → mounted at `/` (`/api/dev/*`, `/api/monitoring/dev-tools`, `/metrics/dev-tools`)

Also added automated size tracking:
- `scripts/check-file-size.js` (`--max-lines=1500 --strict` once complete)

## Next Safe Waves (Run Full `node` Test Suite After Each Wave)

### Backend (`backend/server.js` → `backend/routes/`)
- **Wave 2**: `chronic-hypertension-routes.js`, `diabetes-routes.js`, `wearables-routes.js`, `case-followup-routes.js`
- **Wave 3**: `prescriptions-routes.js`, `telehealth-routes.js`, `medical-ocr-routes.js`, `waiting-list-routes.js`, `google-calendar-routes.js`
- **Wave 4**: `diagnostic-integration-routes.js`, `clinical-scribe-routes.js`, `assistant-routes.js`, `storage-routes.js`, `clinical-sandbox-routes.js`
- **Wave 5**: `admin-routes.js`, `cases-routes.js`, `appointments-routes.js`, `notifications-routes.js`, `user-profile-routes.js`, `feedback-routes.js` *(update string-matching tests to inspect the new router files alongside/instead of `server.js`)*

### Frontend (`app/app.js` → `app/modules/<domain>/`)
- **Wave 6**: Extract screen renderers into existing `app/modules/` directories (loaded on demand via `app/modules/core/lazy-loader.js`):
  - `patient/`, `doctor/`, `admin/`, `appointments/`, `prescriptions/`, `reports/`, `auth/`, `notifications/`, `assessment/`
- Update the 15+ static source-scan tests in `tests/` to read the owning module file (or concatenate module sources).

### Styles (`app/styles.css` → `app/styles/*.css`)
- **Wave 7**: Split along the verified balanced top-level boundaries (`[0, 1202, 2402, 3608, 4811, 6011, 7216, 8418, 8676]`) into 8 cascade-ordered `@import` files under `app/styles/`, keeping `app/styles.css` as the thin manifest.
- Update `tests/cross_browser_device_qa_engineering.test.js` and `tests/cross_browser_device_regression_and_integration.test.js` to concatenate imported CSS files before asserting selectors (or run via a build bundle step).
