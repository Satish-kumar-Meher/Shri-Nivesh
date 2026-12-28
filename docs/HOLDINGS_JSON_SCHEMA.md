# Holdings JSON Schema

**Schema Version:** `2.0.0`  
**Storage Root:** `data/holdings/`

## 1. Per-Scheme Holdings File

Path: `data/holdings/amcs/<amcId>/<YYYY-MM>/<schemeId>.json`

```json
{
  "schemaVersion": "2.0.0",
  "id": "sbi-sbluechip",
  "amfiSchemeCode": "119598",
  "schemeName": "SBI Large Cap Fund",
  "sheetName": "SBLUECHIP",
  "reportingMonth": "2026-10",
  "asOf": "2026-10-31",
  "amc": {
    "id": "sbi",
    "name": "SBI Mutual Fund"
  },
  "source": {
    "page": "https://www.sbimf.com/portfolios",
    "file": "https://www.sbimf.com/docs/default-source/scheme-portfolios/all-schemes-monthly-portfolio---as-on-31st-october-2026.xlsx",
    "retrievedAt": "2026-12-14T12:08:00.000Z",
    "sha256": "<hex>",
    "parserVersion": "2.0.0",
    "attribution": "SBI Mutual Fund Monthly Portfolio Disclosure"
  },
  "summary": {
    "holdingsCount": 56,
    "isinMatchedCount": 53,
    "isinCoveragePct": 98.42,
    "longWeightPct": 100.0,
    "derivativeWeightPct": 0.0,
    "netWeightPct": 100.0,
    "totalMarketValue": 485210.45,
    "marketValueUnit": "lakh",
    "hasIndustryData": true,
    "hasQuantityData": true,
    "hasMarketValueData": true
  },
  "holdings": [
    {
      "key": "INE090A01021",
      "isin": "INE090A01021",
      "name": "ICICI Bank Ltd.",
      "industry": "Banks",
      "kind": "equity",
      "quantity": 123456,
      "marketValue": 12345.67,
      "pct": 8.76
    }
  ],
  "warnings": []
}
```

### Field Guarantees
- `isin`: Validated 12-character ISIN (`^[A-Z]{2}[A-Z0-9]{9}[0-9]$`) when present; `null` for non-ISIN lines (TREPS, cash, futures). Never invented.
- `industry`: Preserved strictly as disclosed by the AMC (sector/industry/rating). `null` when absent. Never guessed.
- `kind`: One of `"equity" | "debt" | "cash" | "derivative" | "units" | "other"`.
- `quantity`: Numeric quantity from disclosure when available; `null` when absent.
- `marketValue`: Numeric market/fair value as disclosed in the workbook when available; `null` when absent.
- `pct`: Share of scheme Net Assets (`%`). Rounded to 4 decimal places. **Negative values are preserved** for short derivative positions, payables, or liabilities.
- `key`: `isin` when valid, otherwise normalized lowercase security key (`nameKey(name)`).

## 2. Lightweight Search Index (`data/holdings/index.json`)

Used for fast scheme discovery and lazy loading without downloading every scheme's full holdings array on initial page load.

```json
{
  "schemaVersion": "2.0.0",
  "generatedAt": "2026-12-14T12:08:15.000Z",
  "activeMonth": "2026-10",
  "schemeCount": 119,
  "schemes": [
    {
      "id": "sbi-sbluechip",
      "amfiSchemeCode": "119598",
      "schemeName": "SBI Large Cap Fund",
      "amcId": "sbi",
      "amcName": "SBI Mutual Fund",
      "reportingMonth": "2026-10",
      "asOf": "2026-10-31",
      "holdingsCount": 56,
      "longWeightPct": 100.0,
      "derivativeWeightPct": 0.0,
      "isinCoveragePct": 98.42,
      "hasIndustryData": true,
      "path": "amcs/sbi/2026-10/sbi-sbluechip.json"
    }
  ]
}
```

## 3. Operational Manifest (`data/holdings/manifest.json`)

Tracks active reporting month, per-AMC latest successful month, source file URLs, scheme/security counts, parser version, validation status, failed AMCs, blocked AMCs, and missing/unpublished months.

## 4. Validation & Run Report (`data/holdings/reports/<YYYY-MM>.json`)

Stores full run telemetry, per-AMC fetch status (`fetched`, `not_published`, `blocked`, `skipped_unapproved`, `error`), validation exception rows, dropped duplicates, and coverage totals — ensuring questionable records are **reported**, never silently discarded.
