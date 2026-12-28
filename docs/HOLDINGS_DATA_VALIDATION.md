# Holdings Data Validation Rules

Validation runs automatically during `npm run holdings:fetch` (before period activation) and standalone via `npm run holdings:check`.

## 1. Asset-Aware Reconciliation (No Blind 100% Rule)

Unlike a rigid `sum === 100%` check that wrongly rejects hedged, arbitrage, or derivative-heavy schemes:
- **Long non-derivative sum** (`kind !== 'derivative'`):
  - Standard schemes: expected in `[95%, 105%]` (warning outside `[97%, 103%]`, error only if `< 50%` or `> 130%`).
  - Derivative / Arbitrage / Hedged schemes (detected when `derivative` rows exist): evaluated on **net portfolio exposure** (`long + short derivative`) and gross long leg separately so short stock futures never cause false failures.
- **Negative weights:** Explicitly **permitted** for `kind === 'derivative'` (short index/stock futures) and `kind === 'cash'` (net current liabilities / payables). Unexpected negative equity/debt weights generate a `warning` exception.

## 2. Rule Matrix

| Check | Severity | Rule |
|---|---|---|
| ISO reporting date | `error` | `asOf` must match `YYYY-MM-DD` and be a valid calendar date. |
| Source URL safety | `error` | `source.file` and `source.page` must use `https://`. |
| Scheme identity | `error` | Non-empty `id` matching `^[a-z0-9-]+$` and non-empty `schemeName`. |
| Unique scheme IDs per month | `error` | No duplicate scheme IDs inside the same AMC + month folder. |
| ISIN format | `error` | Any non-null `isin` must match `^[A-Z]{2}[A-Z0-9]{9}[0-9]$`. |
| ISIN ISO 6166 check digit | `warning` | Check digit verified via Luhn-mod-10; anomalies are logged in the exception report (some disclosures carry legacy/placeholder corporate codes). |
| Holding numeric percentage | `error` | `pct` must be a finite number. |
| Extreme single holding weight | `warning` | Non-cash single security `|pct| > 25%` is flagged for review (common in concentrated FoFs or liquid TREPS lines). |
| Duplicate security lines | `warning` | Multiple lots sharing `kind|key` are merged by summing `pct` (and `quantity`/`marketValue` when numeric), logged in warnings. |
| File size integrity | `error` | Downloaded `.xlsx` must be non-empty and `<= 25 MB`; generated scheme JSON must be valid JSON `> 100 bytes`. |
| Historical month consistency | `warning` | Scheme count drop `> 30%` vs previous valid month is flagged in the report. |

## 3. Exception Reports

Every run writes `data/holdings/reports/<YYYY-MM>.json` containing:
- Run timestamp, target month, parser version, and dry-run flag.
- Per-AMC outcome (`fetched`, `not_published`, `blocked`, `skipped_unapproved`, `error`) with HTTP status and byte count.
- Full `exceptions[]` list with `{ severity, code, amcId, schemeId, field, value, message }`.

If any scheme fails with an `error` severity check, it is **excluded from activation** and the previous valid `index.json` / `manifest.json` stays untouched if zero valid schemes were produced.
