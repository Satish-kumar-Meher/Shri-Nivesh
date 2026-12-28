# ShriNivesh — Website Sitemap & Information Architecture

**Date:** December 12, 2026  
**Compliance Rule:** No **Blog** section, route, menu item, card, or footer link exists anywhere in this architecture.

---

## 1. Primary Top Navigation Bar (Strict 3-Zone Minimalist Contract)

Single horizontal row (`height: 64px`, sticky with `1px` bottom border `#e8e0d4`), keeping mobile sticky height well under 15% of viewport:

| Zone | Content | Rules |
| --- | --- | --- |
| **Zone 1 (Left — Brand)** | `ShriNivesh` wordmark (optional minimal geometric monogram + single text wordmark) | Links to `/`. No taglines, ARN pills, or subtitles inside the header brand lockup. |
| **Zone 2 (Center — Navigation)** | `Mutual Funds` · `Research` · `Calculators` · `Portfolio X-Ray` · `News` | 5 concise, single-line text links (`whitespace-nowrap shrink-0`). Clean bottom underline indicator on active route. On mobile (`<768px`), collapses cleanly into an accessible drawer menu. |
| **Zone 3 (Right — Primary Action)** | `Search Funds` *(icon + short label button triggering global command search)* or `About` / `Open X-Ray` | Keep strictly to 1 primary action button (`#193d35` solid fill with white text). Secondary pages (`About`, `Contact`, `Disclosures`) sit cleanly in the footer and mobile drawer — avoiding header clutter. |

*(Rationale: Placing `About` & `Contact` in the footer keeps top-bar links to 5 crisp items, matching the 3-zone minimalist contract and preventing narrow-laptop wrapping. If the owner prefers a top-bar `About` link, it can replace `News` or live inside a clean footer-only link group.)*

---

## 2. Complete Route Hierarchy & Sitemap

### 1. Home
- `/` — **Homepage**
  - Hero + Global Mutual Fund Search + Quick SIP Illustration (assumed-return labeled)
  - Popular Mutual Fund Categories strip
  - Featured Research Tools grid
  - Popular Calculators index
  - Portfolio X-Ray preview & privacy commitment
  - Latest Financial News & Mutual Fund News previews
  - Data transparency & methodology strip

### 2. Mutual Funds
- `/mutual-funds` — **Explore Mutual Funds**
  - Searchable, filterable scheme directory (Category, AMC, Plan: Direct/Regular, Option: Growth/IDCW, Structure)
  - Pre-filtered deep-link support: `?category=equity-flexi-cap&plan=direct&option=growth&amc=...&q=...`
- `/mutual-funds/:schemeCode` — **Mutual Fund Scheme Details**
  - Tabbed or anchored research view: Overview & NAV Chart, Returns (Trailing & Calendar), Risk (NAV-derived), Portfolio Holdings (where disclosed), Benchmark Comparison (where available), Export CSV
- `/mutual-funds/compare` — **Mutual Fund Comparison** (also reachable via `/research/compare` redirect so both mental models work)

### 3. Research Suite (`/research/*`)
Uses a calm left sidebar navigation on desktop (`240px`) and horizontal scroll/dropdown switcher on mobile.

- `/research` — **Research Hub** (overview of all research tools + fund lookup)
- `/research/compare` — **Mutual Fund Comparison** (up to 4 schemes, normalized chart, year-by-year table)
- `/research/screener` — **Mutual Fund Screener** (category ranking, filters, sort columns, shortlist)
- `/research/overlap` — **Portfolio Overlap Calculator** (2–4 funds, common securities %, weighted overlap `Σ min(w_i, w_j)`)
- `/research/sip-backtest` — **SIP Backtest** (real historical NAV unit accumulation, step-up, XIRR, max drawdown)
- `/research/rolling-returns` — **Rolling Returns Analysis** (`1Y`/`3Y`/`5Y`/`7Y`/`10Y` consistency & target beat rate)
- `/research/swp-backtest` — **SWP Backtest** (historical monthly withdrawal ledger & exhaustion detection)
- `/research/crash-recovery` — **Crash & Recovery Analysis** (peak-to-trough fall & recovery duration across historical crashes)
- `/research/point-to-point` — **Returns Between Two Dates** (exact NAV-matched absolute & CAGR returns)
- `/research/performance` — **Historical Fund Performance Analysis** (calendar-year, Indian FY, trailing matrix, monthly heatmap)
- `/research/fund-houses` — *(Phase 3 optional)* **Fund House View** (AMC-level scheme listing)

### 4. Financial Calculators (`/calculators/*`)
Uses a clean grouped sidebar on desktop (Investment & Wealth · Retirement & Income · Loans & Protection · Return Analysis) and compact selector on mobile.

- `/calculators` — **Calculators Hub** (searchable index of all 13 calculators)
- `/calculators/sip` — **SIP Calculator**
- `/calculators/lumpsum` — **Lumpsum Calculator**
- `/calculators/sip-lumpsum` — **SIP + Lumpsum Calculator**
- `/calculators/goal` — **Goal Planning Calculator**
- `/calculators/retirement` — **Retirement Planning Calculator**
- `/calculators/swp` — **SWP Calculator**
- `/calculators/emi` — **EMI Calculator**
- `/calculators/emi-prepayment` — **EMI Prepayment Calculator**
- `/calculators/cagr` — **CAGR Calculator**
- `/calculators/roi` — **ROI Calculator**
- `/calculators/xirr` — **XIRR Calculator**
- `/calculators/life-cover` — **Life Insurance Cover Calculator**
- `/calculators/npv` — **NPV Calculator**

### 5. Portfolio Analysis — Portfolio X-Ray (`/portfolio-xray/*`)
Uses a unified workspace shell with anchored/tabbed sections so the entire report stays seamless from input to printable PDF.

- `/portfolio-xray` — **Portfolio X-Ray Dashboard** (default entry: Portfolio Input + KPI Strip + full analytical overview)
- `/portfolio-xray/import` — **Portfolio Upload / Manual Entry** (in-memory CSV/text import, column mapper, manual fund search)
- `/portfolio-xray/overview` — **Portfolio Overview** (summary KPIs, value vs invested, fund-level table, coverage status)
- `/portfolio-xray/allocation` — **Allocation Analysis** (Asset class, Equity/Debt split, Market-Cap breakdown)
- `/portfolio-xray/sectors` — **Sector Analysis** (combined sector weights, concentration flags, rupee exposure)
- `/portfolio-xray/holdings` — **Underlying Holdings Analysis** (aggregated stock exposure, top holdings, multi-fund overlap count)
- `/portfolio-xray/overlap` — **Overlap Analysis** (pairwise matrix across portfolio funds with disclosed holdings)
- `/portfolio-xray/risk` — **Risk & Historical Analysis** (NAV-derived volatility, max drawdown, correlation, static-weight backtest)
- `/portfolio-xray/compare` — **Portfolio Comparison** (current portfolio vs target/alternative mix)
- `/portfolio-xray/report` — **Printable Portfolio Report** (clean `@media print` / PDF view + CSV export + full methodology & risk disclaimers)

*(Implementation note: Tabs inside Portfolio X-Ray share the same in-memory React context/store so switching between Overview, Allocation, Sectors, Holdings, Overlap, Risk, and Report is instantaneous with zero re-entry or server upload.)*

### 6. News (`/news/*`)
- `/news` — **News Hub** (tabbed or split view showing latest headlines across both streams)
- `/news/financial` — **Latest Financial News** (server-proxied Finnhub feed)
- `/news/mutual-funds` — **Latest Mutual Fund News** (server-proxied Value Research RSS XML feed)

### 7. About, Contact & Compliance
- `/about` — **About ShriNivesh** (company philosophy, verified history, research principles, data methodology)
- `/contact` — **Contact** (verified phone, email, address, WhatsApp draft link, validated inquiry form)
- `/disclosures` — **Disclosures & Methodology** (AMFI distributor status once verified, data sources, update frequencies, calculation assumptions, conflict-of-interest/commission disclosures)
- `/privacy-policy` — **Privacy Policy** (in-memory CSV parsing guarantee, cookie/storage practices, third-party API disclosures)
- `/terms` — **Terms and Conditions** (informational-use disclaimer, limitation of liability, IP notice)
- `*` — **404 Not Found** (clean minimalist recovery page linking to Home, Fund Search, and Research Hub)

---

## 3. Footer Structure (4 Balanced Columns + Regulatory Band)

| Column 1: Brand & Data Sources | Column 2: Mutual Funds & Research | Column 3: Calculators & Portfolio | Column 4: Company & Legal |
| --- | --- | --- | --- |
| `ShriNivesh` wordmark | Explore Mutual Funds | Portfolio X-Ray | About ShriNivesh |
| Brief 2-line neutral description | Compare Mutual Funds | SIP & Lumpsum Calculators | Contact |
| Data Attribution: Official AMFI NAVs / MFapi & published AMC disclosures | Mutual Fund Screener | Goal & Retirement Planners | Disclosures & Methodology |
| Verified email & phone *(pending owner confirmation)* | SIP & SWP Backtests | SWP & EMI Calculators | Privacy Policy |
| | Rolling Returns & Crash Analysis | CAGR, ROI, XIRR & NPV | Terms & Conditions |
| | Financial & Mutual Fund News | Life Cover Calculator | |

**Bottom Regulatory & Risk Band:**
- Mandatory SEBI/AMFI risk line: *"Mutual fund investments are subject to market risks. Read all scheme-related documents carefully."*
- Data-accuracy notice & distinction between actual historical NAV returns and assumed-return calculator projections.
- Placeholder-safe copyright line: `© 2026 ShriNivesh. All rights reserved.` (ARN displayed **only** after owner verifies registration certificate).
- **Zero Blog links anywhere.**

---

## 4. URL State & Shareability Convention

All interactive research tools and calculators persist safe, non-PII parameters in URL query strings (never user portfolio values or uploaded holdings!):
- Comparison: `/research/compare?schemes=122639,119551,120503&range=5Y`
- Screener: `/research/screener?category=flexi-cap&plan=direct&sort=cagr5y&order=desc`
- Crash & Recovery: `/research/crash-recovery?event=2020-covid&category=flexi-cap&plan=direct`
- SIP Backtest: `/research/sip-backtest?schemes=122639&amount=10000&start=2018-01`
- Portfolio X-Ray: **NEVER** encode holdings or rupee amounts in URLs (protects user financial privacy).
