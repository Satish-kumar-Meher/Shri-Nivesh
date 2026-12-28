# ShriNivesh — Product Requirements Document (PRD)

**Document Version:** 1.0 (Phase 0 Discovery)  
**Date:** December 12, 2026  
**Status:** Draft — Pending User Approval Before Phase 1  
**Brand:** ShriNivesh (`shrinivesh.com`)

---

## 1. Product Vision

ShriNivesh is a minimalist, transparent, research-first Indian mutual fund discovery, financial planning, and portfolio analytics platform. It unites:

1. **Research & Discovery Depth** inspired by FinAlpha's analytical tool suite (live NAV comparison, screening, historical SIP/SWP backtests, rolling returns, crash-and-recovery stress tests, and point-to-point returns).
2. **Portfolio Analytics & Visual Calm** anchored in the Nivesh Lab (`niveshlab-995654865073.asia-southeast1.run.app`) visual direction and Portfolio X-Ray diagnostic model (Forest Green `#193d35`, Warm Cream `#f7f1e8`, Muted Gold `#d99a55`).
3. **ShriNivesh Brand Continuity** preserving verified identity, contact channels, regulatory distributor disclosures (subject to verification before launch), and dual financial/mutual-fund news streams.

**Core Philosophy:** Every figure shown on ShriNivesh must clearly state its provenance — official NAV data, disclosed AMC portfolio data, deterministic calculation, or user-assumed projection. The platform must never present fabricated holdings, opaque star ratings, misleading return claims, or Blog content.

---

## 2. Explicit Scope Boundaries

### In Scope
- Mutual fund discovery, search, category browsing, scheme details, and historical NAV analysis.
- 9 core research & backtesting tools (plus optional Fund House View evaluated for Phase 2+).
- 13 financial calculators (including SIP + Lumpsum combined mode and XIRR).
- Portfolio X-Ray analytics workbench (manual entry, client-side CSV/CAS import, allocation, sector/stock exposure where disclosed data exists, overlap, concentration, risk indicators, and printable/exportable report).
- Two news feeds: Latest Financial News and Latest Mutual Fund News.
- Company, contact, legal, regulatory disclosure, and data-methodology pages.

### Explicitly Out of Scope
- **No Blog section**, blog routes, blog cards, blog APIs, or blog footer links anywhere in the platform.
- No fake "AI innovation scores", arbitrary star ratings, or guaranteed-return claims.
- No live transaction execution / payment gateway inside this phase (existing external portal `invest.shrinivesh.com` may be linked only after approval).
- No chatbot / LLM assistant unless explicitly requested later.
- No mandatory login wall for research tools, calculators, or in-memory Portfolio X-Ray.

---

## 3. Target Users & Personas

| Persona | Primary Needs | Key Tools Used |
| --- | --- | --- |
| **First-Time SIP Investor** | Understand compounding, estimate goals, pick a starting fund category, verify long-term discipline | SIP Calculator, Goal Planner, Fund Explorer, Mutual Fund News |
| **DIY Research-Driven Investor** | Compare Direct vs Regular plans, inspect rolling returns, check drawdowns during crashes, measure overlap before adding another fund | Compare Funds, Fund Screener, Rolling Returns, Crash & Recovery, Portfolio Overlap |
| **Existing Mutual Fund Portfolio Holder** | Audit hidden stock/sector concentration, weighted expense drag, equity/debt/market-cap mix, and overlapping funds | Portfolio X-Ray, CSV Import, Overlap Analyzer, Exportable Report |
| **Retiree / Cash-Flow Planner** | Test sustainable monthly withdrawals against real historical NAVs and inflation | SWP Backtest, SWP Calculator, Retirement Planner |
| **Loan & Protection Planner** | Evaluate EMI prepayments, compare investment opportunities (NPV/ROI/XIRR), and size term life cover | EMI & Prepayment, Life Cover, CAGR/ROI/XIRR, NPV Calculator |

---

## 4. Core User Journeys

1. **Discover & Evaluate a Scheme**  
   Homepage search → type fund name/AMC/scheme code → filter Direct/Regular & Growth/IDCW → open Scheme Detail page → review historical NAV chart, trailing returns (CAGR/absolute), inception date, and data-source metadata → add directly to Comparison or SIP Backtest.
2. **Research & Shortlist**  
   Research Hub → select Fund Screener (or Crash & Recovery / Rolling Returns) → filter category, plan, fund house, track record → sort columns → shortlist 2–4 schemes → inspect side-by-side in Mutual Fund Comparison and Portfolio Overlap.
3. **Backtest Reality vs Assumptions**  
   Open SIP Backtest or SWP Backtest → select 1–3 schemes, cash flow amount, start date, frequency → engine verifies scheme inception date and adjusts holiday dates → displays real unit-accumulation ledger, XIRR, worst drawdown, and recovery timeline → clearly labels results as historical NAV simulations, not guaranteed future returns.
4. **Run Portfolio X-Ray (Flagship Journey)**  
   Open Portfolio X-Ray → choose Manual Entry (search & add schemes with Invested + Current Value) OR Upload CSV/text export parsed strictly in browser memory → view immediate summary (Total Value, Unrealised Gain/Loss, Absolute Return, Matched Coverage Indicator) → inspect Asset Allocation, Equity/Debt mix, Market-Cap breakdown, Sector Allocation, Underlying Top Stock Holdings, Fund-Level & Stock-Level Concentration, Pairwise Overlap Matrix, and Rule-Based Diagnostic Observations → optionally print/save PDF report or export CSV.
5. **Plan a Financial Milestone**  
   Open Calculators → pick SIP, Lumpsum, SIP+Lumpsum, Goal, Retirement, SWP, EMI, Prepayment, CAGR, ROI, XIRR, Life Cover, or NPV → adjust inputs with immediate validation → inspect interactive Recharts visualization, year-by-year/month-by-month schedule, and explicit formula assumptions.
6. **Stay Informed**  
   Open News → toggle between Latest Financial News and Latest Mutual Fund News → read concise headline, source attribution, publication date, and outbound link to the original publisher (no scraped full-text republication).

---

## 5. Detailed Feature Specifications

### 5.1 Homepage
- Clean 3-zone top navigation bar (Wordmark · 4–5 concise single-line links · 1 primary action).
- Hero section with concise value proposition, live mutual fund search combobox with quick-inspect suggestions, and a restrained Quick SIP Illustration panel (clearly marked as assumed-return).
- Featured Mutual Fund Categories strip linking into pre-filtered Fund Explorer.
- Featured Research Tools grid (Compare, SIP Backtest, Rolling Returns, Crash & Recovery, Portfolio Overlap, Fund Screener).
- Popular Calculators index (SIP, Retirement, SWP, EMI, XIRR, Goal).
- Portfolio X-Ray feature introduction highlighting privacy-first in-memory analysis.
- Latest Financial News & Latest Mutual Fund News previews (live via server proxy when configured; graceful unavailable state if upstream/key missing).
- Educational & methodology principles strip (distinguishing official NAVs, disclosed holdings, and assumed-return projections).
- Minimalist footer with sitemap links (zero Blog links), verified contact details, data attribution, and regulatory disclaimers.

### 5.2 Mutual Fund Discovery & Research
- Live search across scheme names, AMCs, and AMFI scheme codes.
- Scheme listing & category browsing covering Equity, Debt, Hybrid, Solution-Oriented, Index/ETF, and Commodities where present in official AMFI classifications.
- Filters: Plan (`Direct` / `Regular`), Option (`Growth` / `IDCW`), AMC, Scheme Category, Structure (`Open Ended` / `Close Ended` / `Interval`), and minimum history length.
- Risk-level filter: **Data Availability Note** — AMFI NAV API does not provide SEBI Riskometer labels directly; riskometer filtering will only be enabled for schemes with verified AMFI/AMC metadata (otherwise labeled `Not Available` rather than guessed).
- Sorting by Name, Latest NAV, NAV Date, and computed trailing returns (1Y/3Y/5Y) where sufficient NAV history is loaded.
- Scheme Details page:
  - Header metadata: Scheme Name, AMC, Category, Plan, Option, ISIN(s), AMFI Scheme Code, Latest NAV & Date, Inception Date.
  - Interactive Historical NAV Chart (`1M`, `3M`, `6M`, `YTD`, `1Y`, `3Y`, `5Y`, `10Y`, `All`, plus custom date range).
  - Returns table (Absolute for `<1Y`, CAGR for `≥1Y`, computed from actual NAVs with holiday rollback).
  - Risk metrics derived strictly from daily NAV series (Annualized Volatility, Max Drawdown, Sharpe/Sortino with disclosed risk-free rate).
  - Benchmark comparison **only** where a verified benchmark TRI/NAV series is available (see `DATA_ARCHITECTURE.md` and `OPEN_QUESTIONS_AND_RISKS.md`).
  - Portfolio holdings/sector tab **only** where monthly AMC disclosure data exists for the scheme; explicit unavailable state otherwise.
  - Downloadable CSV of displayed NAV history and computed metrics.

### 5.3 Mutual Fund Research Tools (9 Core + 1 Optional)

| Tool | Problem Solved | Key Inputs | Processing / Calculations | Outputs & Visuals | Validation & Edge Cases |
| --- | --- | --- | --- | --- | --- |
| **1. Mutual Fund Comparison** | Side-by-side evaluation of up to 4 funds (including Direct vs Regular) | 2–4 schemes, Plan filter, Date range (`1Y`/`3Y`/`5Y`/`All`/custom), Normalized base (`₹100` or `₹10,000`) | Align overlapping NAV dates; compute rebased growth curve, trailing CAGR, calendar-year returns, volatility, max drawdown | Multi-line Recharts NAV growth chart, calendar-year grouped bar chart, comparative metrics table | Require ≥2 unique schemes; warn when inception dates shorten common overlap window |
| **2. Mutual Fund Screener** | Rank and shortlist funds within a category | Category, Plan (`Direct`/`Regular`), Option (`Growth`), Fund type (Active/Index/FOF/ETF), Track record (`Any`/`3+`/`5+`/`10+` yrs), AMC, Search text | Compute/fetch category universe metrics (1Y/3Y/5Y CAGR, Volatility, Max Drawdown, Sharpe) strictly from cached/indexed AMFI NAV dataset | Sortable dense financial table, category median summary row, shortlist-to-compare action | Clearly display dataset freshness timestamp & count of schemes excluded due to insufficient history |
| **3. Portfolio Overlap Calculator** | Detect duplicate stock bets across 2–4 funds | 2–4 schemes (plus optional custom weights in multi-fund mode) | Weight-based overlap `Σ min(w_i, w_j)` across disclosed ISIN/stock weights; separately report common stock count | Overlap summary KPIs, Venn/horizontal bar breakdown, common holdings table, unique holdings tabs | Requires verified monthly AMC disclosure for all selected funds; show clear "Disclosure unavailable" error if missing |
| **4. SIP Backtest** | Evaluate a real historical monthly SIP vs assumptions | 1–3 schemes, Monthly SIP amount, Step-up % (optional), SIP day (`1–28`), Start & End month | Simulate unit purchases on first available NAV ≥ scheduled date; compute total invested, units, final value, XIRR, max drawdown | Portfolio value vs invested area chart, drawdown underwater chart, installment ledger CSV | Reject start dates before scheme inception (or offer snap-to-inception); handle weekend/holiday shifts transparently |
| **5. Rolling Returns Analysis** | Measure return consistency free of single-date bias | 1–3 schemes, Rolling window (`1Y`, `3Y`, `5Y`, `7Y`, `10Y`), Start/End range, Target return % threshold | Compute annualized CAGR for every daily/monthly window `[t, t+W]`; compute min, max, median, mean, std dev, % windows ≥ target & < 0% | Rolling return time-series line chart, return-distribution histogram, consistency bucket table | Disable windows longer than scheme age; display exact sample window count |
| **6. SWP Backtest** | Test historical withdrawal durability from corpus | 1–3 schemes with weights, Initial corpus, Monthly withdrawal, Annual inflation escalation (optional), Start/End month | Redeem units monthly at real NAV; enforce non-negative floor; flag exact corpus exhaustion month | Remaining corpus curve, cumulative withdrawal vs corpus chart, monthly redemption ledger CSV | Validate withdrawal ≤ initial corpus; handle partial final payout clearly when units exhaust |
| **7. Crash & Recovery Analysis** | Inspect downside depth & recovery duration across market falls | Selected historical crash window (e.g., 2013, 2015–16, 2018, 2020, 2021–22, 2024–25) or custom dates, Category, Plan, Sort | Peak-to-trough % decline from NAV high to low in window; days/months to recover prior peak | Drawdown bar comparison chart, peak/trough/recovery summary cards, sortable table | Label "Not yet recovered" if peak not regained; mark schemes launched after crash peak as `N/A (launched later)` |
| **8. Returns Between Two Dates** | Exact point-to-point return for custom holding period | 1–3 schemes, Start date, End date, Optional lumpsum investment amount | Lookup nearest valid NAV on/before or on/after (disclosed convention); compute Absolute %, CAGR (if ≥365 days), ending value | Normalized growth chart between selected dates, summary KPI strip, date-matched NAV audit badge | Reject `startDate >= endDate` or dates outside scheme history; show exact matched NAV dates |
| **9. Historical Fund Performance** | Calendar-year & trailing performance profile for a scheme | 1 scheme, Return mode (Calendar year / Financial year / Trailing), Plan | Compute Jan–Dec, Apr–Mar (Indian FY), and trailing windows (`1M`–`10Y`, `SI`) from daily NAV history | Annual return bar chart, trailing returns table, monthly return heatmap | Show incomplete YTD/FY periods with explicit `(YTD)` label and `as-of` date |
| **10. Fund House View** *(Optional Phase 3)* | AMC-level catalog of schemes & category stats | AMC selector (50+ fund houses) | Group AMFI directory schemes by AMC, category, plan, and available trailing stats | AMC summary strip, grouped scheme table | Noted from FinAlpha reference; lower priority than core 9 tools |

### 5.4 Financial Calculators (13 Required)
1. **SIP Calculator** — Monthly/quarterly/yearly SIP future value, optional step-up %, inflation-adjusted ("today's money") toggle, annuity-due vs ordinary timing toggle, cost-of-waiting comparison.
2. **Lumpsum Calculator** — One-time compounding growth, inflation adjustment, year-by-year compounding table.
3. **SIP + Lumpsum Calculator** — Combined initial lumpsum plus periodic SIP (with optional step-up) showing separate contribution/growth streams.
4. **Goal Planning Calculator** — Reverse solver computing required monthly SIP or lumpsum for inflation-adjusted target goal (supports presets: Education, Home, Wedding, Wealth, Emergency).
5. **Retirement Planning Calculator** — Two-phase model: accumulation until retirement age and post-retirement inflation-indexed drawdown until life expectancy, factoring existing corpus, current SIP, pension/rental income, and shortfall SIP.
6. **SWP Calculator** — Projection of regular monthly withdrawals (optional annual step-up for inflation) with non-negative balance floor and exact exhaustion age/month.
7. **EMI Calculator** — Reducing-balance loan EMI, total interest, principal-vs-interest donut/area chart, monthly & yearly amortization schedule.
8. **EMI Prepayment Calculator** — Impact of one-time, annual, or recurring extra monthly prepayments; shows interest saved and tenure reduction vs baseline schedule.
9. **CAGR Calculator** — Annualized growth rate from beginning value, ending value, and exact years or start/end dates.
10. **ROI Calculator** — Absolute return %, net gain/loss, plus annualized CAGR over exact date duration (property, FD, gold, or equity).
11. **XIRR Calculator** — Add/edit/import arbitrary dated cash flows (investments negative, redemptions/valuation positive) solved via robust numerical root-finder with convergence diagnostics.
12. **Life Insurance Cover Calculator** — Needs-based term insurance estimator (family expenses PV over support years, outstanding liabilities, future goals, minus liquid savings and existing cover).
13. **NPV Calculator** — Net Present Value (plus IRR check where sign changes allow) across initial outflow, periodic annual/monthly inflows, salvage/terminal value, and discount rate.

### 5.5 Portfolio X-Ray (Flagship Feature)
- **Inputs:** Manual scheme search/add (Scheme, Invested ₹, Current Value ₹, optional Units/Avg NAV), client-side CSV upload/import (parsed strictly in browser memory with column mapping & validation preview), and optional pre-loaded sample portfolio clearly tagged as `"Sample Portfolio — Not Live Holdings"`.
- **CAS Import Scope:** Plain CSV import is guaranteed in Phase 4 (MVP). Password-protected PDF CAS parsing requires careful security/library evaluation (see `DATA_ARCHITECTURE.md` & `OPEN_QUESTIONS_AND_RISKS.md`); never upload raw user financial PDFs/PII to external servers.
- **Analytics Modules (strictly separating verified vs estimated vs unavailable data):**
  1. **Portfolio Summary:** Total Current Value, Total Invested, Unrealised Gain/Loss, Absolute Return %, Number of Schemes, Weighted Coverage (`X of Y schemes matched to monthly disclosures`).
  2. **Asset Allocation:** Equity / Debt / Cash & TREPS / Gold & Commodities / International / Other — sourced from disclosed AMC holdings where matched; fallback category-level label clearly flagged as `Category Estimate` when unmatched.
  3. **Equity vs Debt Allocation:** Stacked breakdown bar and exact rupee totals.
  4. **Market-Cap Allocation:** Large Cap / Mid Cap / Small Cap / Unclassified (or Debt/Cash) — only from matched portfolio disclosures with explicit `as-of` disclosure date.
  5. **Sector Allocation:** Horizontal bar chart & table sorted by combined portfolio weight % and rupee value.
  6. **Underlying Stock Exposure & Top Holdings:** Aggregated stock exposure table showing Stock Name, ISIN (when available), Sector, # of Funds holding it, Weighted Portfolio %, and Implied Value (₹).
  7. **Portfolio Concentration:** Top-5 / Top-10 stock weight %, top sector weight %, largest single-fund weight %, and rule-based concentration alerts (transparent threshold rules — no opaque composite "score").
  8. **Portfolio Overlap:** Pairwise overlap matrix across all matched funds in the portfolio.
  9. **Fund-Level Exposure:** Each scheme's Invested, Current Value, Gain/Loss, Weight %, Category, Plan (`Direct`/`Regular`), Disclosure Date, and (only if sourced) TER.
  10. **Portfolio Risk Indicators:** Weighted volatility, max drawdown, and correlation matrix computed from actual overlapping NAV histories when `≥1Y` of history exists for portfolio funds.
  11. **Historical Performance Backtest:** Weighted buy-and-hold portfolio NAV index replay over common historical window (clearly noting static current weights are back-projected — survivorship/look-ahead caveat disclosed).
  12. **Portfolio Comparison:** Compare Current Portfolio vs a user-constructed Target/Alternative Portfolio across asset allocation, concentration, and overlap.
  13. **Downloadable Portfolio Report:** Print-optimized PDF report (`@media print` layout matching ShriNivesh branding + methodology/disclaimer footer) and CSV export of holdings + aggregated stocks/sectors.

### 5.6 News Section
- **Latest Financial News:** Server-side proxy to Finnhub general market news API (`FINNHUB_API_KEY` stored only in server env — never exposed via `VITE_`).
- **Latest Mutual Fund News:** Server-side RSS XML parser fetching `https://www.valueresearchonline.com/rss` directly (verified HTTP 200), eliminating dependency on third-party `rss2json` converters and caching responses server-side.
- Both tabs display headline, clean plain-text excerpt, source name, publication date, optional thumbnail with fallback, and outbound link opening publisher page (`rel="noopener noreferrer"`).
- **No Blog section.**

### 5.7 About, Contact & Compliance Pages
- About ShriNivesh (preserving verified mission & history once reconciled by owner).
- Contact page (phone, email, office location, WhatsApp link — verified against owner approval; working validated inquiry form or draft-to-email/WhatsApp workflow).
- Disclosures & Data Methodology (role as distributor vs non-advisory notice, ARN once verified, data sources, update schedules, exact calculation conventions).
- Privacy Policy (explicitly documenting in-memory CSV handling, no PII logging, third-party API calls).
- Terms and Conditions.

---

## 6. Functional & Non-Functional Requirements

### Functional Requirements
- **FR-01:** Every calculation runs in pure, UI-independent TypeScript modules with deterministic outputs.
- **FR-02:** Every API-driven view handles `loading`, `empty`, `partial`, `stale/cached`, and `error` states gracefully.
- **FR-03:** Every fund tool exposes exact `as-of` date, Plan (`Direct`/`Regular`), Option (`Growth`/`IDCW`), and source provenance.
- **FR-04:** URL query parameters preserve shareable tool states (e.g., `/research/compare?codes=122639,119551&range=5Y`).
- **FR-05:** Client-side exports (CSV and print-to-PDF) require zero server storage of user portfolio holdings.

### Non-Functional Requirements
- **Performance:** Route-level code splitting; debounced fund search (`250ms`); cached NAV history requests (in-memory + server HTTP cache matching MFapi's 6-hour cache TTL); smooth rendering on large NAV series (downsampling strictly for chart display, never for calculation!).
- **Accessibility:** WCAG AA contrast (`≥4.5:1`), native semantic HTML (`<button>`, `<label>`, `<table>`, `<nav>`), keyboard navigation on search combobox and modals, visible `focus-visible` outlines, `≥40px` desktop / `≥44px` mobile touch targets.
- **Responsiveness:** Seamless layouts across desktop (`1440px`), laptop (`1280px`), tablet (`768px`), and mobile (`390px`) with zero horizontal page overflow and horizontally scrollable data tables.
- **Security:** Zero private keys in `VITE_*` variables; strict server-side proxy for Finnhub & RSS; sanitized RSS text (no raw HTML injection); strict input validation on all numeric/date/CSV inputs.
- **Testability & Reliability:** Automated unit test suite (`node:test`) covering every financial formula and edge case; zero `any` in core domain types.

---

## 7. MVP vs Future Scope Prioritization

| Phase / Tier | Included Capabilities | Data Dependency |
| --- | --- | --- |
| **MVP (Phases 1–4)** | Unified design system & layout; Homepage; Global MF Search & Fund Explorer; Scheme Details (NAV chart, trailing returns, NAV-derived risk); All 13 Financial Calculators; Research Tools powered by real NAVs (Compare, SIP Backtest, SWP Backtest, Rolling Returns, Point-to-Point, Historical Performance, Crash & Recovery baseline); Portfolio X-Ray (manual + CSV import, allocation estimates, NAV-derived risk/backtest, overlap & stock/sector exposure for curated/ingested AMC disclosures); Dual News feeds (server-proxied); Compliance & Contact pages | MFapi.in + AMFI `NAVAll.txt` + Value Research RSS + Finnhub (server env) + Curated/Parsed Monthly AMC Disclosures |
| **Phase 2 Enhancements** | Automated full-universe Fund Screener index & precomputed category medians; automated monthly AMC Excel portfolio ingestion pipeline across top 15–20 AMCs; verified benchmark TRI dataset (via AMFI/Nifty Indices licensing review); Fund House View | Backend scheduled ingestion job + persistent database/object cache + benchmark licensing review |
| **Phase 3 Optional** | Optional user authentication + cloud-saved portfolios/watchlists (Firestore); encrypted/in-browser CAS PDF parser (after security review); multi-portfolio drift & rebalancing advisor; tax harvesting / LTCG-STCG estimator | Firebase Auth/Firestore + verified tax-rule module + optional licensed data feed |

---

## 8. Acceptance Criteria (High-Level)

- Zero Blog routes, links, or sections exist anywhere in the codebase or sitemap.
- Every calculator matches independently verified Excel/financial textbook formulas within `₹1` / `0.01%` tolerance.
- All historical backtests use real AMFI/MFapi NAV series and disclose exact matched dates and inception boundaries.
- Portfolio X-Ray never fabricates missing stock holdings, expense ratios, AUM, or benchmark returns — missing data is explicitly flagged as unavailable or category-estimated.
- Entire interface adheres strictly to the ShriNivesh minimalist design system (`#193d35`, `#f7f1e8`, `#d99a55`, `#26352e`, `#ffffff`, `#e8e0d4`, `#77766d`).
