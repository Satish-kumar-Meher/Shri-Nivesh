# Aerie Data Reference Audit

**Reference Repository:** `https://github.com/Garuda8887/aerie-data` (v0.1.0, MIT-licensed code, Copyright © 2026 Dekrypt Security)  
**Audit Date:** 2026-12-14  
**Inspection Method:** Shallow git clone and direct source-code reading of every code, configuration, license, documentation, template, and generated dataset file.

---

## 1. Repository Layout

```text
aerie-data/
├── README.md
├── LICENSE                                       # MIT (code only; data remains subject to AMC terms)
├── package.json                                  # deps: xlsx@0.18.5; devDeps: tsx, typescript, @types/node
├── tsconfig.json
├── docs/
│   └── permission-request.md                     # AMC terms review table + permission email template
├── .github/
│   └── ISSUE_TEMPLATE/
│       └── data-correction-or-takedown.md        # Takedown & correction workflow (NO .github/workflows/)
├── src/
│   ├── amcs.ts                                   # AMC registry & URL builder functions
│   └── parser/
│       ├── types.ts                              # Cap, Kind, Holding, Scheme, ParsedScheme
│       ├── isin.ts                               # ISIN_RE, isIsin(), kindFromIsin(), isForeign(), nameKey()
│       └── parseAmc.ts                           # Layout-agnostic XLSX workbook & row parser
├── scripts/
│   ├── build.ts                                  # CLI fetcher, parser runner & data/index.json builder
│   └── check.ts                                  # Sanity checker invoked by `npm test`
└── data/
    ├── index.json                                # Flat latest-month scheme index
    ├── ppfas/2026-09/*.json                      # 7 individual scheme files (Sep 2026)
    └── sbi/2026-10/*.json                        # 119 scheme files from consolidated workbook (Oct 2026)
```

---

## 2. Detailed Answers to the 20 Audit Questions

| # | Question | Verified Finding (with file & symbol) |
|---|---|---|
| 1 | How are AMC Excel URLs discovered? | Hardcoded deterministic URL template functions inside `src/amcs.ts` (`Amc.files(year, month)`). No HTML scraping, no headless browser, no API discovery. |
| 2 | How is reporting month converted into URLs? | `scripts/build.ts` parses `--month YYYY-MM` (defaulting to previous UTC calendar month). `src/amcs.ts` computes `lastDay(y, m)` via `new Date(Date.UTC(y, m, 0)).getUTCDate()`, English month name `MONTH[m - 1]`, and English ordinal suffix `ord(d)` (`1st`, `2nd`, `3rd`, `31st`, etc.) for SBI, or `<CODE>_PPFAS_Monthly_Portfolio_Report_<Month>_<dd>_<yyyy>.xlsx` for PPFAS. |
| 3 | How is an individual AMC configured? | `Amc` interface in `src/amcs.ts`: `{ id, name, page, files(year, month): { code, name?, url }[] }`. Only two entries exist (`sbi` and `ppfas`). |
| 4 | How is a consolidated multi-sheet workbook handled? | When `f.name` is omitted (SBI), `parseWorkbook(wb)` iterates every `wb.SheetNames` entry and calls `parseSheetRows(rows, sheet)`. Each parsed sheet becomes its own JSON file with ID `${amc.id}-${s.sheet.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`. |
| 5 | How are individual scheme workbooks handled? | When `f.name` is provided (PPFAS), the file URL points to a single scheme workbook. The explicit `f.name` overrides the parsed scheme name and the file ID uses `${amc.id}-${f.code.toLowerCase()}` (appending `-1`, `-2` if more than one sheet parses). |
| 6 | How are scheme identifiers & names extracted? | In `src/parser/parseAmc.ts`: first checks label/value pairs (`/^scheme name\s*:?$/i`) in rows above the detected header. Falls back to `detectSchemeName(pre, sheet)` filtering preamble text with `FUND_WORD` and rejecting AMC banners (`BANNER_RE`), finally falling back to the sheet tab name. |
| 7 | How does the parser recognize different AMC layouts? | `detectHeader(rows)` scans up to the first 80 non-blank rows looking for an `isin` column (`/\bisin\b/`), then dynamically locates `% to NAV` (`/(%|percent)/` excluding yield/ytm/coupon/maturity, preferring `nav|aum|asset`), `market|fair value|exposure|value`, `name of|instrument|issuer|company|security|scrip`, `industry|rating|sector`, and `quantity|qty|no\.? of`. |
| 8 | How are holdings normalized? | `num()` strips commas, `%`, spaces, handles accounting parentheses `(x)` as negative, and ignores `-`, `--`, `na`, `n.a.`, `nil`. Footnote cells like `$0.00%` or `< 0.01%` map to `0` (`tinyCell`). Duplicate rows matching `${kind}|${key}` are merged by summing `pct`. |
| 9 | How are ISIN values validated? | `src/parser/isin.ts`: regex `ISIN_RE = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/` on trimmed uppercase text via `isIsin()`. **Note:** Aerie does **not** perform ISO 6166 Luhn check-digit verification. |
| 10 | How are asset types identified? | Combined logic: `kindFromIsin(isin)` maps non-`IN` → `equity` (foreign), `INE...01...` → `equity`, other `INE` → `debt`, `INF` → `units`, `IN00...IN9...` → `debt`. Section headings (`classifySection()`) override `derivative`, `other` (REIT/InvIT), `units` (including overseas ETFs), and `debt` (overseas bonds). Rows without ISIN use `CASH_RE` → `cash`, else active section. |
| 11 | How is `% of NAV` extracted or calculated? | Uses detected `pct` column first; if missing, derives `(value / denom) * 100` where `denom` is `Grand Total` market value or sum of parsed values. If no `"X.X%"` string was seen and long-side sum is in `(0, 1.6]`, assumes fractional storage (`0.0523`) and scales by `100` with a warning. |
| 12 | How are JSON files generated? | `scripts/build.ts` writes minified single-line JSON (trailing newline) to `data/<amc>/<yyyy-mm>/<id>.json` with `pct` rounded to 4 decimals (`Math.round(h.pct * 10000) / 10000`). **Omits** quantity and market value intentionally ("facts only"). |
| 13 | How is the global `index.json` generated? | Scans all directories in `data/<amc>/<yyyy-mm>/` sorted lexicographically by month folder name, overwriting a `Map<id, entry>` so the latest month folder wins. Writes `{ schemes: [{ id, name, amc, asOf, path }] }`. |
| 14 | How are historical reporting months retained? | Files are partitioned under `data/<amc>/<yyyy-mm>/`. Running a new month writes into a new folder without deleting prior months. |
| 15 | How does `scripts/check.ts` validate data? | Walks `data/` recursively (excluding `index.json`), asserting: (a) non-derivative `pct` sums within `100 ± 3%`, (b) `source.file` starts with `https://`, (c) `asOf` matches `/^\d{4}-\d{2}-\d{2}$/`, and (d) any present `isin` passes `isIsin()`. Exits non-zero on failure. |
| 16 | How are errors, missing months & inaccessible files handled? | `404` logs `"not published yet"` and continues. Other non-OK HTTP statuses warn and skip. Sheets with `|coverage - 100| > 3` are skipped with a console warning. **No exception report** is persisted to disk. |
| 17 | How does the code decide which AMCs may be fetched? | Manual curation only: an AMC is added to `src/amcs.ts` only after reviewing terms and `robots.txt`. There is no status field (`APPROVED` / `PERMISSION_REQUIRED` / `MANUAL_ONLY`) in code. |
| 18 | What does `docs/permission-request.md` say? | Documents 13+ AMCs (checked 2026-11-09): SBI has no copying/redistribution ban in its disclaimer; PPFAS bans aggregating/copying without written consent; Aditya Birla & LIC ban bots/copying; HDFC, Edelweiss, Canara Robeco return 403; Nippon & DSP disallow paths in `robots.txt`; Kotak/UTI/Motilal/Mirae require JS/AJAX. Includes a written permission request email template. |
| 19 | How does it handle HTTP 403 and HTTP 429? | **Immediately aborts the entire process (`process.exit(1)`)** without retrying, rotating headers, or using proxies. |
| 20 | Does any automated monthly workflow exist? | **No.** `.github/workflows/` does not exist. Only `.github/ISSUE_TEMPLATE/data-correction-or-takedown.md` exists. Updates are run manually via CLI. |

---

## 3. Source-to-Output Data Flow

```text
CLI: npm run build -- --month 2026-10 [--amc sbi]
  → Resolve target month (default: previous UTC month)
  → Iterate src/amcs.ts entries → generate direct official .xlsx URLs
  → Sleep 2,000 ms between requests
  → fetch(url, { "user-agent": "aerie-data/0.1 ..." })
      ├── 403 / 429 → Log & exit(1) immediately
      ├── 404       → Log "not published yet" & continue
      └── 200       → XLSX.read(uint8Array, { type: "array", cellDates: false })
                        → parseSheetRows() per sheet
                        → Filter sheets failing |coverage - 100| <= 3
                        → Write data/<amc>/<yyyy-mm>/<id>.json
  → Rebuild data/index.json from all directories on disk
  → Separate command `npm test` runs scripts/check.ts
```

---

## 4. Strengths & Limitations Observed

**Strengths**
- Layout-agnostic header detection (`detectHeader`) cleanly handles varying preamble lengths and column orders across AMCs without brittle hard-coded cell coordinates.
- Polite fetching discipline: identifying user agent, 2s delay, direct file paths, zero 403/429 evasion, respects SBI's `robots.txt` rule against `?sfvrsn=...` query parameters.
- Clean separation between code license (MIT) and factual data rights, plus a documented takedown template.
- Simple, lightweight JSON layout (`index.json` + per-scheme lazy files).

**Limitations (Addressed in ShriNivesh's Engine)**
1. **No structured permission gating in code** — `PPFAS` is included in `src/amcs.ts` despite its own doc noting terms forbid aggregating/copying without written consent. ShriNivesh enforces `status === 'APPROVED'` at runtime.
2. **Global `process.exit(1)` on 403/429** — one blocked AMC halts other approved AMCs. ShriNivesh marks only the blocked AMC as `blocked` and continues.
3. **No staging / atomic activation** — writes directly into `data/` before validation completes, and rebuilds `index.json` even if a run partially fails.
4. **No ISO 6166 check digit validation, no exception reports, no manifest with run metadata/hashes/timestamps.**
5. **No request timeout, no download byte cap, no redirect host allowlist.**
6. **Drops `quantity` and `marketValue` even when published.** ShriNivesh preserves them as nullable fields (`null` when absent — never invented).
7. **Single universal `100 ± 3%` rule** rejects valid hedged, arbitrage, derivative-heavy, or liquid/FoF disclosures whose gross or net totals deviate due to liabilities/short legs.
8. **No AMFI scheme-code linkage** — uses sheet slugs only, preventing direct lookup from MFapi/AMFI directory codes across Screener, Overlap, and X-Ray.
9. **No automated monthly GitHub Actions workflow.**

---

## 5. ShriNivesh Design Decisions

ShriNivesh implements its own clean, maintainable TypeScript engine under `src/server/holdings/` rather than copying `aerie-data` verbatim. We adopt the strongest architectural ideas (direct bare URLs, dynamic header detection, polite fetching, facts-only attribution, lightweight index + lazy scheme files) while adding strict runtime permission gating, SSRF host allowlisting, atomic period staging, asset-aware validation, ISO 6166 ISIN verification, exception reports, AMFI scheme-code matching, nullable quantity/market value retention, and full integration across Holdings Explorer, Portfolio Overlap, and Portfolio X-Ray.
