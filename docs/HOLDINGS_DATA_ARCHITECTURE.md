# Holdings Data Architecture

## 1. End-to-End Pipeline Overview

```text
Approved AMC Official HTTPS Disclosure (.xlsx)
   │  (amc-registry.ts status === 'APPROVED' + host allowlist + robots.txt check)
   ▼
src/server/holdings/amc-fetcher.ts
   │  (identifying User-Agent, 2s delay, 20s timeout, 25MB limit, manual redirect check)
   │  (HTTP 403/429 → mark blocked, never retry; HTTP 404 → mark not_published)
   ▼
src/server/holdings/excel-parser.ts
   │  (layout-agnostic header scan, merged/blank cells, Indian numbers, Excel serial dates,
   │   section state machine, negative derivatives, nullable quantity & market value)
   ▼
src/server/holdings/scheme-normalizer.ts  +  holdings-normalizer.ts
   │  (canonical scheme slug ID + optional AMFI schemeCode lookup from NAVAll.txt)
   │  (ISIN format + ISO 6166 check, asset kind classification, duplicate lot merging)
   ▼
src/server/holdings/holdings-validator.ts
   │  (asset-aware rules, exception report — never silently drops questionable rows)
   ▼
src/server/holdings/json-generator.ts  +  manifest-manager.ts
   │  (atomic staging directory → activate ONLY after validation passes)
   ▼
data/holdings/
   ├── index.json                      # Lightweight search index (latest month per scheme)
   ├── manifest.json                   # Operational manifest & per-AMC coverage
   ├── amcs/<amcId>/<YYYY-MM>/<id>.json # Archived per-scheme JSON (history preserved)
   └── reports/<YYYY-MM>.json          # Exception & run report
   │
   ▼
src/server/holdings/holdings-service.ts  (single source of truth on backend)
   │  (lazy per-scheme file loading + bounded LRU cache + path-traversal guard)
   ▼
Express REST API (/api/holdings/*)
   │
   ▼
Frontend src/services/holdingsService.ts
   ├── Fund Holdings Explorer  (/research/holdings)
   ├── Portfolio Overlap       (/research/overlap)
   ├── Portfolio X-Ray         (/portfolio-xray)
   ├── Mutual Fund Screener    (/research/screener)
   └── Fund Comparison         (/research/compare)
```

## 2. Module Responsibilities (`src/server/holdings/`)

| File | Responsibility |
|---|---|
| `types.ts` | Canonical TypeScript interfaces for registry, fetch results, parsed rows, normalized scheme JSON, manifest, index, and validation exceptions. |
| `reporting-period.ts` | ISO `YYYY-MM` / `YYYY-MM-DD` helpers, previous completed UTC calendar month resolver, month-end date calculator, ordinal suffixes, and Excel serial date converter. |
| `amc-registry.ts` | Declarative registry of 14 candidate Indian AMCs with explicit permission gating (`APPROVED` / `PERMISSION_REQUIRED` / `MANUAL_ONLY` / `DISABLED`), `allowedHosts`, `robotsStatus`, `termsStatus`, workbook type, and URL builders. |
| `amc-fetcher.ts` | Polite HTTPS downloader with host allowlisting, manual redirect validation, timeout, byte cap, SHA-256 hashing, 403/429 stop policy, and 404 unpublished handling. |
| `excel-parser.ts` | Dynamic workbook parser supporting consolidated multi-sheet and single-scheme workbooks, preamble label/value pairs, varying header names, accounting negatives, fractional percentage detection, and nullable quantity/market value extraction. |
| `scheme-normalizer.ts` | Canonical ID slugification and live AMFI `NAVAll.txt` scheme-code matching (never fabricates unverified codes). |
| `holdings-normalizer.ts` | Produces canonical v2.0.0 scheme JSON records, merges duplicate security lots, computes long/derivative/net summaries, and validates ISINs. |
| `holdings-validator.ts` | Asset-aware integrity validator generating structured exception reports (`error` vs `warning`) without silently discarding records. |
| `json-generator.ts` | Writes staged JSON files under `.staging-<ts>/`, validates generated outputs, and promotes valid months atomically into `data/holdings/amcs/<amcId>/<YYYY-MM>/`. |
| `manifest-manager.ts` | Rebuilds `data/holdings/index.json`, `data/holdings/manifest.json`, and `data/holdings/reports/<YYYY-MM>.json` preserving prior valid index when runs fail. |
| `holdings-service.ts` | Centralized query layer implementing all 9 canonical service functions with lazy file loading, bounded LRU cache, strict manifest-allowlisted path resolution, and adapter compatibility for ShriNivesh's existing `/api/holdings/*` API contract. |

## 3. Performance & Deployment Characteristics

- **No bulk browser downloads:** Only `index.json` (tens of KB) or filtered search responses hit the client initially. Individual scheme files are fetched lazily on demand.
- **No Excel parsing in the browser:** All `.xlsx` parsing runs offline via CLI or scheduled GitHub Actions workflow.
- **Bounded server memory:** `HoldingsService` caches recently accessed scheme JSON files in a bounded LRU map and reuses parsed manifest state until `manifest.json` mtime changes.
- **Production deployment note:** In Node.js full-stack deployments (`npm run start`), Express serves `/api/holdings/*` directly from `data/holdings/` relative to `process.cwd()`. Ensure `data/holdings/` is included in the deployed container image alongside `dist/` and `server.ts`.
