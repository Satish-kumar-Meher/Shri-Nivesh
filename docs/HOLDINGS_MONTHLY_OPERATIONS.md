# Holdings Monthly Operations Guide

## 1. CLI Commands

Run manually from the project root (Node.js 20+):

```bash
# Default: previous completed calendar month, all APPROVED AMCs
npm run holdings:fetch

# Fetch a specific reporting month across all APPROVED AMCs
npm run holdings:fetch -- --all-approved --month 2026-10

# Fetch one approved AMC for a specific month
npm run holdings:fetch -- --amc sbi --month 2026-10

# Validate generated files without modifying data (dry-run)
npm run holdings:fetch -- --amc sbi --month 2026-10 --dry-run

# Validate all existing JSON files under data/holdings/
npm run holdings:check

# Run holdings engine unit tests
npm run holdings:test
```

## 2. Handling Late or Missing Publications

Indian AMCs typically publish monthly portfolio disclosures between the **5th and 12th** of the following month (SEBI mandates within 10 days of month-end, though file URLs occasionally appear later).

- **HTTP `404`:** Logged as `not_published` (never creates an empty dataset). Re-run the command a few days later.
- **HTTP `403` / `429`:** Immediately marks that AMC `blocked` for the run with **zero retries** and **zero bypass attempts**. Other approved AMCs continue unaffected.
- **Partial failure:** Any AMC that fails download or parsing does not overwrite prior valid months or corrupt `index.json`.

## 3. Automated GitHub Actions Workflow

Workflow file: `.github/workflows/holdings-monthly-update.yml`

- **Schedule:** Runs on the **11th and 15th** of each month at `04:30 UTC` (`10:00 IST`) to gracefully catch late monthly disclosures while staying polite.
- **Manual trigger:** Supports `workflow_dispatch` with optional `month` and `amc` inputs for backfills.
- **Safety gate:** Runs `npm run holdings:fetch`, `npm run holdings:check`, and `npm run holdings:test` before committing. Commits **only** changed files inside `data/holdings/` when validation passes.
- **No secrets required:** Approved disclosures are public HTTPS files; zero API keys or proxies are used.

## 4. Rollback & Takedown Procedure

**Rollback a bad month:**
1. Restore the previous `data/holdings/index.json` and `data/holdings/manifest.json` from Git.
2. Delete only the bad `data/holdings/amcs/<amcId>/<YYYY-MM>/` directory.

**Immediate AMC takedown:**
1. Set the AMC's `status` to `'DISABLED'` in `src/server/holdings/amc-registry.ts`.
2. Delete `data/holdings/amcs/<amcId>/`.
3. Re-run `npm run holdings:check` (or rebuild the index) and deploy.

## 5. Production Serving

ShriNivesh serves holdings via Express endpoints (`/api/holdings/*`) reading lazily from `data/holdings/` on disk. No admin or public Excel upload UI is exposed.
