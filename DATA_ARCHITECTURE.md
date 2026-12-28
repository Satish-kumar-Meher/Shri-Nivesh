# ShriNivesh — Data Sources, API & Provenance Architecture

**Date:** December 12, 2026  
**Principle:** Zero fabricated financial data. Every dataset carries explicit provenance, timestamp, update cadence, validation rules, and fallback behavior.

---

## 1. Verified Data Sources Summary

| Source | Endpoint / Location | Verification Status | What It Actually Provides | Limitations / Gaps |
| --- | --- | --- | --- | --- |
| **MFapi.in** | `https://api.mfapi.in` | **Live & Verified (HTTP 200)** | Paginated scheme list (`/mf?limit=&offset=`), keyword search (`/mf/search?q=`), full historical NAV (`/mf/{code}`), date-filtered NAV (`/mf/{code}?startDate=&endDate=`), latest NAV (`/mf/{code}/latest`). Metadata: `fund_house`, `scheme_type`, `scheme_category`, `scheme_code`, `scheme_name`, `isin_growth`, `isin_div_reinvestment`. | **NO** holdings, sector allocation, market-cap split, AUM, expense ratio (TER), fund managers, benchmark TRI history, or SEBI riskometer. Free public API — implements rate limiting (`cache-control: public, max-age=21600` = 6h observed). Tested `122639`: latest NAV `10-Dec-2026` (3,330 daily rows from `28-May-2013`). |
| **AMFI `NAVAll.txt`** | `https://www.amfiindia.com/spages/NAVAll.txt` *(302 → `https://portal.amfiindia.com/spages/NAVAll.txt`)* | **Live & Verified (HTTP 200 after redirect)** | Official daily AMFI semicolon-delimited feed covering all schemes. **Columns observed:** `Scheme Code;ISIN Div Payout/ ISIN Growth;ISIN Div Reinvestment;Scheme Name;Plan;Option;Net Asset Value;Date`. Dated `11-Dec-2026` (fresher than MFapi!). Category & AMC section headers embedded between rows. | Plain-text file (requires robust parser handling header/blank/category/AMC lines and `N.A.` NAV values). Snapshot only — no historical series in `NAVAll.txt`. |
| **AMFI Research & Portal** | `https://www.amfiindia.com/research-information/amfi-data` | **Partial (SPA Shell 200)** | Official portal hosting monthly/quarterly industry statistics, AAUM/AUM reports, scheme classifications, TER links, and gateways to AMC monthly portfolio disclosures. | Next.js client-rendered portal — downloadable Excel/PDF links are not statically stable APIs and vary by AMC format. **No unified JSON API for holdings.** |
| **AMC Monthly Portfolio Disclosures** | Individual AMC websites / AMFI gateway (Excel `.xlsx`/`.xls`, PDF) | **Standard Regulatory Source (SEBI Mandate)** | Complete scheme-wise security holdings, ISIN, quantity, market value, % to Net Assets, sector classification, debt ratings, cash/TREPS — published monthly (typically within 10 days of month-end). | Heterogeneous spreadsheets across ~45–55 AMCs (different sheet tabs, header rows, column names, merged cells). Requires a curated ETL ingestion pipeline or verified static snapshot with explicit `as-of` disclosure date. |
| **Value Research RSS** | `https://www.valueresearchonline.com/rss` | **Live & Verified (HTTP 200 XML)** | Official RSS XML feed (`application/xml; charset=utf-8`) for mutual fund news & updates (`title`, `link`, `pubDate`, `description`, `category`, optional media image). | Third-party editorial copyright: display headline, short plain-text excerpt, source attribution, and outbound link only. Terms of use should be reviewed for commercial display. |
| **Finnhub News API** | `https://finnhub.io/api/v1/news?category=general` | **Legacy Integration (Requires Server Key)** | General market & financial news (`headline`, `summary`, `datetime`, `image`, `url`, `source`, `category`). | Requires valid `FINNHUB_API_KEY` (kept strictly server-side). Free tier focuses primarily on global/US general financial headlines — Indian market coverage may be limited. Rate-limited per API plan. |
| **Legacy `finapi.upvaly.com`** | `https://finapi.upvaly.com/api/mf/...` | **Tested (HTTP 200 — Limited)** | Returned only 16 basic NAV/metadata fields for scheme `122639`. `holdings`, `sectors`, `expenseRatio`, `aum`, `benchmark` were empty/absent. | **Undocumented third-party host** with no SLA or uptime guarantee. **Recommendation: Do NOT depend on it.** Use official AMFI + MFapi instead. |

---

## 2. Capability-to-Data-Source Mapping

| Feature | Required Data | Primary Source | Status & Honest Gap Disclosure |
| --- | --- | --- | --- |
| **Scheme Search & Directory** | Scheme code, name, AMC, category, Plan, Option, ISIN, latest NAV | AMFI `NAVAll.txt` (cached server-side daily) + MFapi fallback | **Fully Achievable (Official)** |
| **Scheme Details — NAV & Returns** | Complete daily NAV history | MFapi `/mf/{schemeCode}` (cached 6h) | **Fully Achievable (Real NAVs)** |
| **Scheme Details — Risk Metrics** | Daily NAV return series | Computed locally (Volatility, Max Drawdown, Sharpe/Sortino with disclosed `Rf`) | **Fully Achievable (Calculated from Real NAVs)** |
| **Scheme Details — AUM / TER / Manager / Riskometer** | AMC factsheet/AMFI TER disclosures | Optional Phase 2 AMC/AMFI TER parser | **Not in MFapi** → Display `Not available` until sourced from verified disclosures |
| **Benchmark Comparison (Nifty 50 / Nifty 500 TRI)** | Daily benchmark TRI or index fund proxy | Licensed Nifty Indices / BSE feed *(paid)* OR clearly labeled Index Fund proxy (e.g., direct Nifty 50 Index Fund NAV from AMFI) | **Key Decision:** Never use undisclosed "synthetic" indices without source transparency. Flag licensing in `OPEN_QUESTIONS_AND_RISKS.md`. |
| **Compare, SIP Backtest, SWP Backtest, Rolling Returns, Point-to-Point, Performance** | Complete daily NAV history | MFapi `/mf/{schemeCode}` | **Fully Achievable (Real NAVs)** |
| **Crash & Recovery** | Daily NAV history + defined historical crash date windows | MFapi `/mf/{schemeCode}` + clearly labeled market fall date windows | **Fully Achievable** (with disclosed reference window dates; benchmark row only if verified index/proxy chosen) |
| **Fund Screener (Full Universe)** | Precomputed trailing/risk metrics across category schemes | Phase 2 server batch job pulling AMFI directory + MFapi histories into persistent cache | **MVP Scope Note:** Fetching hundreds of histories live on-demand from MFapi risks rate-limiting. MVP should screen a well-defined cached subset (with exact coverage label) or use a server-side warmed cache. |
| **Portfolio Overlap & Holdings Exposure (Portfolio X-Ray)** | Scheme-wise stock ISINs, weights, sectors, market-cap | Parsed Monthly AMC Portfolio Disclosures (Excel/CSV) | **Partial in MVP → Expandable:** Build an honest disclosure schema (`schemeCode → disclosure snapshot with asOfDate`). Unmatched funds explicitly show `Holdings disclosure not yet indexed` and **never** invent stocks. Asset-class fallback clearly marked `Category Estimate`. |
| **Latest Mutual Fund News** | RSS XML items | Backend `/api/news/mutual-funds` → `valueresearchonline.com/rss` | **Fully Achievable (Server-Proxied)** |
| **Latest Financial News** | JSON news articles | Backend `/api/news/financial` → Finnhub (`FINNHUB_API_KEY`) | **Requires Server Secret** (graceful message if key not configured) |

---

## 3. Core TypeScript Data Models

### 3.1 Mutual Fund Scheme Summary (from AMFI `NAVAll.txt` + MFapi)
```ts
export type PlanType = 'Direct' | 'Regular' | 'Unknown';
export type OptionType = 'Growth' | 'IDCW' | 'Bonus' | 'Unknown';
export type DataSourceType = 'AMFI_OFFICIAL' | 'MFAPI' | 'AMC_DISCLOSURE' | 'CALCULATED' | 'ESTIMATED' | 'USER_INPUT';

export interface MutualFundScheme {
  schemeCode: string;            // AMFI 6-digit numeric code (string-safe)
  schemeName: string;
  fundHouse: string;
  schemeType: string;            // e.g., Open Ended Schemes
  schemeCategory: string;        // e.g., Equity Scheme - Flexi Cap Fund
  normalizedCategory: string;    // e.g., Flexi Cap
  assetClass: 'Equity' | 'Debt' | 'Hybrid' | 'Solution' | 'Commodity' | 'Index/ETF' | 'Other';
  plan: PlanType;
  option: OptionType;
  isinGrowth: string | null;
  isinDividendReinvestment: string | null;
  latestNav: number | null;
  latestNavDate: string | null;  // ISO YYYY-MM-DD
  source: DataSourceType;
}
```

### 3.2 Daily NAV Point & History
```ts
export interface NavPoint {
  date: string;   // ISO YYYY-MM-DD (converted strictly from DD-MM-YYYY)
  nav: number;    // Finite positive number
}

export interface SchemeNavHistory {
  schemeCode: string;
  meta: {
    fundHouse: string;
    schemeName: string;
    schemeType: string;
    schemeCategory: string;
    isinGrowth: string | null;
    isinDivReinvestment: string | null;
  };
  points: NavPoint[];       // Sorted ascending by ISO date!
  inceptionDate: string;    // points[0].date
  latestDate: string;       // points[points.length - 1].date
  fetchedAt: string;        // ISO timestamp
  isStale: boolean;
  source: 'MFAPI';
}
```

### 3.3 AMC Portfolio Disclosure Snapshot (Portfolio X-Ray & Overlap)
```ts
export interface SecurityHolding {
  isin: string | null;
  securityName: string;     // Canonical normalized company/issuer name
  instrumentType: 'Equity' | 'Debt' | 'Cash/TREPS' | 'REIT/InvIT' | 'Derivative' | 'Gold/Silver' | 'International Equity' | 'Other';
  sector: string | null;
  marketCap: 'Large Cap' | 'Mid Cap' | 'Small Cap' | 'Not Applicable' | 'Unclassified';
  weightPercent: number;    // % of Net Assets (0–100)
  creditRating?: string | null;
}

export interface SchemePortfolioDisclosure {
  schemeCode: string;
  schemeName: string;
  amcName: string;
  asOfDate: string;         // ISO YYYY-MM-DD (e.g., month-end date)
  sourceLabel: string;      // e.g., "AMC Monthly Portfolio Disclosure"
  sourceUrl?: string;
  expenseRatio?: number | null; // % p.a., only if sourced from official TER/factsheet
  aumCrore?: number | null;     // ₹ Crore, only if sourced
  holdings: SecurityHolding[];
  totalDisclosedWeight: number;
}
```

### 3.4 News Article
```ts
export interface NewsArticle {
  id: string;
  title: string;
  summary: string;          // Plain text stripped of HTML tags
  url: string;
  source: string;
  category: string;
  publishedAt: string | null; // ISO timestamp
  imageUrl: string | null;
  feedType: 'financial' | 'mutual-fund';
}
```

### 3.5 Portfolio X-Ray Input & Diagnostic Envelope
```ts
export interface PortfolioHoldingInput {
  id: string;
  schemeCode: string | null; // Null only if unmatched manual/CSV row
  schemeName: string;
  investedAmount: number;
  currentValue: number;
  categoryHint?: string;
}

export interface DataProvenance {
  provider: string;
  sourceType: DataSourceType;
  asOfDate: string | null;
  note: string;
}
```

---

## 4. Backend Proxy & Caching Architecture

Because the platform already runs Vite + Express (`server.ts` full-stack pattern), add a lightweight, secure API proxy layer (`/api/*`):

| Route | Upstream Source | Cache Strategy | Purpose |
| --- | --- | --- | --- |
| `GET /api/mf/directory` | `https://portal.amfiindia.com/spages/NAVAll.txt` (fallback: cached snapshot) | Server in-memory TTL `6h`, stale-while-revalidate up to `24h` | Full official scheme directory with Plan/Option/ISIN/latest NAV; powers instant local search & category filtering without hammering MFapi |
| `GET /api/mf/search?q=&plan=&option=&category=&amc=&limit=` | Filters parsed AMFI directory in memory | Derived from directory cache | Sub-20ms debounced search across all Indian schemes |
| `GET /api/mf/:schemeCode/history?startDate=&endDate=` | `https://api.mfapi.in/mf/:schemeCode` | Server LRU/Map TTL `6h` (matches MFapi `max-age=21600`), bounded memory cap | Historical daily NAV normalized to ascending ISO dates with validation |
| `GET /api/mf/:schemeCode/latest` | AMFI directory row (fresh `11-Dec-2026`+) or MFapi `/latest` | `6h` | Fast latest NAV lookup |
| `GET /api/mf/:schemeCode/disclosure` | Curated/ingested AMC monthly disclosure store (`JSON`/DB) | Static / updated monthly | Returns verified disclosure snapshot OR `404 { available: false }` (never fabricated!) |
| `GET /api/news/mutual-funds?limit=` | `https://www.valueresearchonline.com/rss` | Server TTL `30m` | Direct XML RSS parsing (sanitized plain text, zero `rss2json` dependency) |
| `GET /api/news/financial?limit=` | `https://finnhub.io/api/v1/news?category=general` using `process.env.FINNHUB_API_KEY` | Server TTL `15m` | Keeps Finnhub API key strictly private on the server; returns `{ configured: false, articles: [] }` if key missing |

---

## 5. Data Validation & Normalization Rules

1. **Date Parsing:** MFapi & AMFI return `DD-MM-YYYY` (or `11-Dec-2026` in `NAVAll.txt`). Strictly parse into UTC ISO `YYYY-MM-DD` (never `new Date("10-12-2026")` which flips month/day in JS locales!).
2. **Sort Order:** MFapi returns NAV rows **descending** (newest first). Always sort **ascending** before computing returns, drawdowns, rolling windows, or SIP/SWP simulations.
3. **Invalid NAVs:** Drop rows where `nav` is `N.A.`, `null`, empty, `NaN`, or `<= 0`. Log dropped count inside response metadata.
4. **Duplicate Dates:** Deduplicate keeping the last valid record for any date.
5. **Plan / Option Parsing:** Use official AMFI `Plan` and `Option` columns first; fall back to scheme-name regex (`Direct Plan`, `Regular Plan`, `Growth`, `IDCW`/`Dividend`) only for MFapi-only records.
6. **Stale Data Banner:** If latest NAV date is more than 5 calendar days older than current date, show a quiet text notice: `Latest available NAV: DD MMM YYYY (may lag due to market holidays or upstream delay)`.
7. **Missing Disclosures:** If a scheme lacks a verified disclosure snapshot in Portfolio X-Ray:
   - Never fabricate stock weights.
   - Show coverage ratio prominently (e.g., `2 of 4 funds matched to disclosed portfolios — stock/sector views reflect 58% of total value`).
   - Category-level asset-class estimate must carry explicit label `Estimated from SEBI category`.

---

## 6. Security & Privacy Rules

- **Private Secrets:** Store `FINNHUB_API_KEY` strictly in server environment variables (documented empty in `.env.example`). Never prefix private secrets with `VITE_`.
- **No Raw HTML Injection:** Strip/sanitize all HTML tags from RSS XML descriptions on the server before returning JSON; never use `dangerouslySetInnerHTML`.
- **Validate URLs:** Only render outbound links starting with `https://` or `http://` with `target="_blank" rel="noopener noreferrer"`.
- **Zero Server Storage for User Portfolios:** Uploaded CSV files and manual Portfolio X-Ray inputs remain 100% in browser memory (never posted to server logs, analytics, or external APIs).
- **Rate-Limit Protection:** Server-side proxy coalesces concurrent requests for the same scheme (`inFlightPromises` Map) and serves cached responses to respect MFapi and AMFI bandwidth.
- **CSV Formula Injection Protection:** Prefix exported CSV cells starting with `=`, `+`, `-`, or `@` with a single quote (or safely quote numeric columns) when exporting reports.
