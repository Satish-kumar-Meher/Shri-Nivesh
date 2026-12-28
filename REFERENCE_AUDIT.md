# ShriNivesh — Reference Website & Legacy Repository Audit

**Date:** December 12, 2026  
**Methodology:** Live browser inspection (`playwright-cli`), direct HTTP verification, and full shallow clone inspection of `Satish-kumar-Meher/Shrinivesh`. No proprietary source code, copy, assets, or datasets are copied into the new build.

---

## 1. Access Verification Matrix

| Reference | URL Provided | Access Status | Verification Notes |
| --- | --- | --- | --- |
| **FinAlpha** | `https://finalpha.in/` | **Verified (HTTP 200)** | Homepage, `/tools/`, `/funds/`, and all 15 individual tool pages inspected via live browser snapshots and HTML inspection. |
| **Nivesh Lab** | `https://niveshlab-995654865073.asia-southeast1.run/` | **Inaccessible (HTTP 502)** | Exact URL with `.run/` TLD returned `502 Bad Gateway` via CONNECT tunnel. |
| **Nivesh Lab (Corrected Cloud Run TLD)** | `https://niveshlab-995654865073.asia-southeast1.run.app/` | **Verified (HTTP 200)** | Live app titled *"Nivesh Lab — Indian Mutual Fund Research & Wealth Planning \| Shri Nivesh"*. Homepage, Portfolio X-Ray, and About pages inspected via browser screenshot and DOM snapshot. **Assumption flagged for user confirmation.** |
| **Existing ShriNivesh Site** | `https://www.shrinivesh.com` | **Verified (HTTP 200)** | Live homepage inspected via browser screenshot and DOM snapshot. |
| **Legacy GitHub Repo** | `https://github.com/Satish-kumar-Meher/Shrinivesh.git` | **Verified (Cloned)** | Full repo structure, `package.json`, `.github/workflows/update-mf.yml`, `src/api/*`, `src/App.jsx`, `Footer.jsx`, `Contact.jsx`, `DisclaimerAndDisclosures.jsx`, `AboutUs.jsx`, and `MutualFundDetails.jsx` inspected. |
| **MFapi Docs & Live API** | `https://www.mfapi.in/docs/` & `https://api.mfapi.in` | **Verified (HTTP 200)** | Docs read directly; live test calls made to `/mf?limit=3`, `/mf/search`, `/mf/125497/latest`, `/mf/122639/latest`, `/mf/122639?startDate=...`, and full `/mf/122639` history. |
| **AMFI Data Portal** | `https://www.amfiindia.com/research-information/amfi-data` | **Partial (HTTP 200 SPA shell)** | Main page returned 200 OK (Next.js app; specific downloadable links not statically embedded in raw HTML). `https://www.amfiindia.com/spages/NAVAll.txt` verified via 302 redirect to `https://portal.amfiindia.com/spages/NAVAll.txt` (semicolon-delimited live NAV file dated `11-Dec-2026`). |
| **Legacy Upvaly API** | `https://finapi.upvaly.com/api/mf/scheme-code/122639` | **Verified (HTTP 200)** | Returned `status: success`, but ONLY 16 basic metadata/NAV fields; `holdings`, `sectors`, `expenseRatio`, `aum`, `benchmark` were empty/absent for tested scheme `122639`. |
| **Value Research RSS** | `https://www.valueresearchonline.com/rss` | **Verified (HTTP 200)** | Returned valid `application/xml; charset=utf-8` directly. |

---

## 2. FinAlpha Analysis (`https://finalpha.in/`)

**Role:** Primary functional & research-workflow reference (operated by an AMFI-registered MFD, ARN-331197).  
**Excluded:** FinAlpha's **Blog** (`/blog/`), WhatsApp-heavy lead-generation widget, 𝕏 research-post carousel, testimonials, and third-party brand identity.

### 2.1 Structure & Navigation Observed
- Top registration strip (`ARN`, `AMFI-registered MFD`, `Client login`, `WhatsApp`).
- Main header: Brand + tagline, `Funds` dropdown, `Tools (15)` link, `Blog` (excluded for ShriNivesh), `About`, keyboard search (`/`) trigger, WhatsApp button, primary CTA.
- Homepage flow: Two-column hero (left headline + right "Find your next step" with fund combobox & quick-search buttons) → 3 value pillars → 4 featured research tools → Quick SIP illustration panel → 3-step process → Research desk social cards (excluded) → Testimonials (excluded or optional later) → FAQ accordion → Inquiry draft form → Comprehensive footer with data-accuracy disclaimer.
- **Note for ShriNivesh:** Keep the functional discipline (clear tool discovery, inline fund search, explicit disclaimers, assumed vs historical separation) while adopting a cleaner, **more minimalist 3-zone header** and Nivesh Lab's calm Forest Green / Warm Cream palette.

### 2.2 Complete Verified Inventory of FinAlpha's 15 Tools

| # | Tool & Path | Verified Purpose | Verified Inputs / Controls | Verified Outputs / Behavior | Unverified / Dynamic Aspects |
| --- | --- | --- | --- | --- | --- |
| 1 | **Compare mutual funds** (`/tools/compare-mutual-funds/`) | Side-by-side comparison of up to 4 funds over time | `Add a fund to compare` combobox | Historical comparison workspace (dynamic JS) | Exact internal chart tabs/sort columns not expanded in static load |
| 2 | **Portfolio overlap** (`/tools/portfolio-overlap/`) | Common holdings & differences between 2 funds | `Add a fund to compare` combobox | Measures `Σ min(weight_A, weight_B)` per search/docs | Multi-fund (>2) matrix behavior unverified |
| 3 | **Fund screener** (`/tools/fund-screener/`) | Filter & rank every fund in a category | `Plan` (Direct/Regular), `Category` (88 categories total on `/funds/` incl. Equity, Hybrid, Debt, Commodities, Solution, SIF, ETF), `Fund type` (All/Active/Index/FOF/ETF), `Track record` (Any/3+/5+/10+ yrs), `Fund house` dropdown, `Find in list`, `Reset filters` | Category summary KPIs (fund count, median 3Y/5Y CAGR, benchmark comparison, active beat count), sortable table | Exact default sort columns beyond 5Y return & full Risk/Consistency view tabs partially loaded |
| 4 | **Fund house view** (`/tools/fund-house/`) | Every fund of one AMC (55 AMCs listed) | `Fund house` selector (55 AMCs including emerging houses like Helios, Jio BlackRock, Abakkus, Old Bridge, Zerodha CASE) | AMC scheme breakdown & category comparison | Internal chart layout not verified |
| 5 | **SIP backtest** (`/tools/sip-backtest/`) | Historical monthly SIP on actual past NAVs vs benchmark | `Plan` (Direct/Regular), add up to 3 funds, quick preset examples, amount, start month | Corpus today, worst dip/drawdown, benchmark comparison; explicit note: examples are illustrations, not recommendations | Full rendered ledger columns after selection not captured |
| 6 | **Crash & recovery** (`/tools/crash-recovery/`) | Market falls ≥15% since 2013 (`2024–25: -18.53%`, `2021–22: -17.74%`, `2020: -37.22%`, `2018: -15.44%`, `2015–16: -18.74%`, `2013: -16.06%`) | Fall selector buttons, `Plan` (Direct/Regular), `Category`, `Fund type` (All/Active/Index/ETF), `Rank by` (Smallest fall / Fastest recovery) | Peak/low/recovery timeline cards, typical median fall, count beating synthetic Nifty 500, ranked table (`#`, `Fund`, `Fell, high to low`, `Back at its high`, `After the low`, `"Not yet"`) | How synthetic Nifty 500 benchmark is constructed is proprietary to FinAlpha — ShriNivesh must **not** copy it |
| 7 | **Rolling returns** (`/tools/rolling-returns/`) | Every 3, 5, or 10-year stretch in a fund's history | `Add a fund to compare`, window selector, target return | Rolling consistency & frequency hitting target return | Exact bucket thresholds unverified |
| 8 | **SWP backtest** (`/tools/swp-basket-backtest/`) | Test monthly withdrawals from a basket of funds vs past NAVs | `Add a fund to compare` (basket builder) | Historical withdrawal survival & depletion curve | Exact inflation/rebalance options unverified |
| 9 | **Returns between two dates** (`/tools/point-to-point-returns/`) | Exact CAGR between any two dates | `Add a fund to compare`, start/end dates | Exact annualized return over custom range | Holiday-matching display copy unverified |
| 10 | **SIP, lumpsum & goal calculator** (`/tools/mutual-fund-investment-calculator/`) | Forward growth & reverse goal sizing | `Monthly SIP`, `Years`, `Expected yearly return`, `Price rise (inflation)` | Future value, *"The cost of waiting"*, *"Milestones along the way"*, *"What if…"* sensitivity | Step-up & lumpsum tab labels dynamically toggled |
| 11 | **Retirement planner** (`/tools/retirement-calculator/`) | Retirement corpus & post-retirement longevity | Current age, retire age, money lasts until age, monthly expenses (today's money), pension/other income, existing savings, current retirement SIP, inflation, pre-retirement return, post-retirement return | *"Where your money comes from"*, *"How hard your money has to work"*, totals, *"What if…"* | Exact chart type not screenshot |
| 12 | **Loan EMI & prepayment** (`/tools/emi-calculator/`) | EMI, interest cost, prepayment savings | `Loan amount`, `Interest rate`, `Tenure`, `One-time prepayment ₹`, `At the end of loan year` dropdown | *"Prepay to save interest"*, *"Loan left to repay"*, *"What if…"* | Recurring annual/monthly prepayment options not shown in initial HTML |
| 13 | **Life cover calculator** (`/tools/insurance-calculator/`) | Term insurance cover estimator | Family yearly expenses, loans owed, big future goals, savings & investments, existing life cover, years family needs support, inflation %, payout return % | *"What your family would need, and what's already there"*, *"What if…"* | Exact net-cover formula rounding not visible |
| 14 | **Return (ROI & CAGR)** (`/tools/roi-calculator/`) | Real yearly return across assets (flat, gold, FD) | Amount put in, worth now/sold for, bought on, sold/valued on | Absolute ROI & CAGR | Additional cash-flow fields (if any) not visible |
| 15 | **Is it worth it? (NPV)** (`/tools/npv-calculator/`) | Compare commitment vs alternative return | You pay today, you could earn elsewhere %, each year cash flow, for how many years, sale/final value at end | NPV decision output | Internal IRR display mentioned in search summary; not visible in static labels |

### 2.3 Key UX Strengths to Adopt (Independently)
- Clear separation between **Research tools (historical NAV data)** and **Planning calculators (user assumptions)**.
- Prominent **"How it works & assumptions"** disclosure inside every tool.
- URL-parameterized filter states (e.g., `?crash=2020-01&cat=...&type=Active&sort=fall`) enabling bookmarking & sharing.
- Plain-English helper text under complex financial inputs (e.g., `"₹6 lakh · Household spending per year, leaving out your own personal costs"`).
- Transparent data-accuracy & "spot a mistake" notice in the footer.

### 2.4 Note on FinAlpha's Proprietary Data
FinAlpha explicitly notes it uses *"AMFI, the fund houses and other public sources"* plus a **synthetic Nifty 500 benchmark**. ShriNivesh must **not** recreate or claim a synthetic benchmark without clearly sourcing and disclosing an official/licensed index or using transparent proxy/category averages.

---

## 3. Nivesh Lab Analysis (`https://niveshlab-995654865073.asia-southeast1.run.app/`)

**Role:** Primary visual colour direction & Portfolio X-Ray functional reference.  
**Discovery:** This live Cloud Run app is itself branded **"Nivesh Lab by Shri Nivesh"** — meaning it directly validates the ShriNivesh aesthetic and analytical philosophy. (Note: the URL ending in `.run/` provided in the brief returned 502; `.run.app/` is the live instance.)

### 3.1 Verified Visual Direction & Colour Language
- **Canvas:** Warm Cream (`#f7f1e8`) page background providing calm, paper-like editorial warmth.
- **Primary Brand & Anchor Surface:** Deep Forest Green (`#193d35`) used for the hero left panel, active sidebar pill, logo square, and primary CTA buttons (`Sign In`, `Print / Save PDF`).
- **Cards:** Crisp White (`#ffffff`) flat cards with hairline neutral warm borders (`#e8e0d4`), rounded corners (`12px–16px`), and near-zero shadows.
- **Accents:** Restrained Muted Gold (`#d99a55`) used sparingly for eyebrow label on dark green, chart principal line, and weighted TER highlight.
- **Typography:** Crisp geometric/neo-grotesque sans headings with high weight contrast and generous breathing room, paired with clean tabular numbers for ₹ values, percentages, and chart axes.
- **Anti-Clutter Restraint:** Zero neon gradients, zero glassmorphism, zero fake telemetry dots, zero card-within-card nesting.

### 3.2 Verified Navigation & Feature Suite
- **Header (strict 3-zone contract):** `Nivesh Lab` mark | `Home`, `Research`, `Calculators`, `Planning`, `About` | `Sign In`.
- **Research Suite (10 tools):** Fund Explorer, Fund Comparison, Fund Screener, SIP Backtest, SWP Backtest, Rolling Returns, Point-to-Point Returns, Crash & Recovery, Portfolio Overlap, Holdings Explorer.
- **Financial Calculators (11 tools):** SIP, Step-up SIP, Lumpsum, SWP, STP, CAGR & XIRR, ROI, Inflation, EMI, NPV, Life Insurance.
- **Planning Suite (8 tools):** Goal Planner, Retirement Planner, Retirement Stress Test (5 scenarios + seeded Monte Carlo), SWP Sustainability, **Portfolio X-Ray**, Asset Allocation, Rebalancing, Tax Estimator.
- **Note for ShriNivesh:** ShriNivesh's Phase 0 brief asks to add **News** (Financial + Mutual Fund) and **EMI Prepayment** + **SIP + Lumpsum** + dedicated **CAGR** / **XIRR** calculators, while keeping **Blog** excluded.

### 3.3 Verified Portfolio X-Ray Journey & Architecture
1. **Left Suite Sidebar** for quick switching across Planning tools.
2. **Page Header + Actions:** Eyebrow (`Educational diagnostics — no arbitrary scores or buy/sell tips`), Title, concise description, `Export CSV` (secondary) and `Print / Save PDF` (primary Forest Green).
3. **Top 4 KPI Cards (full-width row):**
   - Total Portfolio Value (`Invested ₹...` subtitle)
   - Unrealised Gain / Loss (`Absolute +X.X%` subtitle)
   - Weighted Expense Ratio (`Est. ₹.../yr` subtitle — *only show when real TER is available!*)
   - Matched Holdings Overlap (`X of Y funds matched` subtitle)
4. **Main 2-Column Workspace:**
   - *Left (wide):* **Your Mutual Fund Holdings** — search combobox to add scheme, inline editable `Invested (₹)` and `Current Value (₹)` inputs, computed `Weight %`, delete icon button, fund category & TER subtext.
   - *Right (narrow):* **Private CSV / CAS Import & Optional Save** — client-side file upload (`Scheme, Invested, CurrentValue, Category`), explicit privacy promise (*"Parsed strictly in memory with zero server storage or PII logging"*), optional consent-gated Google Sign-In save (optional Phase 3 for ShriNivesh).
5. **Diagnostic Charts & Tables Below:**
   - `Asset Mix` chart (`Equity`, `Debt`, `Cash / TREPS`)
   - `Market-Cap Exposure` chart (`Large Cap`, `Mid Cap`, `Small Cap`, `Debt / Int'l / Cash`)
   - `Transparent Diagnostic Observations` — rule-based threshold observations (no arbitrary 0–100 score!)
   - `Top Combined Stock & Sector Exposures` table (`Overlapping Stock`, `Sector`, `Funds`, `Combined Wt.`)
   - Sector concentration horizontal bar chart
   - Methodology & Privacy block with explicit source label (`User Holdings + Curated AMC Factsheet Disclosures · Data as of YYYY-MM-DD`).

**Unverified Note:** Only the default pre-loaded portfolio view was inspected; actual CSV/CAS file parsing edge cases and unmatched-scheme fallback states inside Nivesh Lab were not executed.

---

## 4. Existing ShriNivesh Website Analysis (`https://www.shrinivesh.com`)

**Role:** Brand & continuity reference.  
- **Current visual style:** Bright cyan/blue gradient aesthetic (`#0e6371`, `#10e2ea`, `#d9e9ff`) with floating bubble background animations, heavy drop shadows, full-screen carousel slider, dark-mode toggle, and floating `"Ask Shrinivesh AI"` chatbot button. **Decision:** Completely replace this visual language with the calm, minimalist Forest Green / Warm Cream ShriNivesh design system.
- **Useful existing elements to evaluate/preserve:**
  - Brand name: **Shri Nivesh** / **ShriNivesh**
  - Existing domain & platform link: `www.shrinivesh.com`, external signup portal `invest.shrinivesh.com` (requires owner confirmation before linking).
  - Existing contact info (requires owner verification): `+91 9348112495`, `support@shrinivesh.com`, Balangir, Odisha - 767002.
  - Social channels (requires owner verification): Instagram `@shri_nivesh`, YouTube `@Shri_Nivesh`, X `@Shri_Nivesh`, WhatsApp link. Note: Facebook link in legacy code is just a generic placeholder `https://facebook.com`.
  - Dual news concept (Financial News + Mutual Fund News via Value Research RSS — note: on live homepage it displayed `"Loading mutual fund news..."` while fetching via `rss2json`).
- **Critical Copy & Brand Inconsistencies Found (Must Reconcile Before Launch):**
  - Live homepage says *"Since 2017"*, next section says *"founded in 2024"* with *"8 years of hands-on experience"*, footer says *"came into existence in the year 2016"*.
  - Live homepage displays `"8+ Happy Clients"`, `"4+ Families Empowered"`, `"1+ Success Stories"` alongside copy saying *"Trusted by Hundreds"*. (Raw DOM text also temporarily rendered `500+` before counter animation/reset — unreliable counter animation!)
  - Navbar logo `alt` text on live site erroneously reads `"Sahaya Logo"`.
  - Model Asset Allocation card `"Moderately Conservative (4 - 6 Years)"` duplicates the description from `"Aggressive Investor (12+ Years)"` (*"Higher equity allocations suits high risk takers with 10 yrs investment horizon."*).
  - Footer contains a dead `"Blog"` link pointing to `/`, and `"News"` link pointing to `/`.
  - Legacy homepage shows an illustration assuming `15% Return` for Mutual Funds vs Bank/FD/Gold/Sensex — **replace** with transparent, conservative user-adjustable assumptions and clear non-guaranteed disclaimers.

---

## 5. Legacy GitHub Repository Audit (`Satish-kumar-Meher/Shrinivesh`)

### 5.1 Architecture & Stack Found
- **Build:** Vite `6.3.5`, React `19.1.0`, **JavaScript** (`.jsx`/`.js` — no TypeScript), Tailwind CSS `4.1.7`, React Router `7.6.1`, Redux Toolkit + `redux-persist`, Recharts `2.15.3`, Framer Motion, Lenis smooth scroll, Swiper, React Icons, React Toastify, React Typed.
- **Routing:** `createBrowserRouter` in `src/App.jsx` with SPA rewrite in `vercel.json`.
- **State:** Redux slices (`goalDataSlice.js`, `modeSlice.js`) solely for goal form state and dark mode toggle.

### 5.2 Key Findings — Reuse vs Rebuild vs Remove

| File / Area | Findings | Recommendation |
| --- | --- | --- |
| `src/api/mutualFunds.js` | Calls undocumented third-party API `https://finapi.upvaly.com/api/mf/...` with retry + in-memory Maps. Live test on scheme `122639` returned ONLY 16 basic NAV/metadata fields (`holdings`, `sectors`, `expenseRatio`, `aum`, `benchmark` empty/null). | **Rebuild** using official AMFI `NAVAll.txt` + `api.mfapi.in` in TypeScript. Do not depend on undocumented `finapi.upvaly.com`. |
| `public/mutual_funds.json` & `.github/workflows/update-mf.yml` | `public/mutual_funds.json` is **0 bytes**. GitHub Action runs `python daily_mf_fetcher.py`, which **does not exist in the repository**. | **Remove** broken workflow; replace with live cached server-side AMFI/MFapi layer (and optional scheduled script in Phase 2). |
| `src/api/mutualFundNews.js` | Fetches Value Research RSS through third-party `https://api.rss2json.com/v1/api.json`. Uses `DOMParser` cleanly for description/image extraction. | **Rebuild securely** as a backend route `/api/news/mutual-funds` parsing `https://www.valueresearchonline.com/rss` XML directly (verified HTTP 200), avoiding `rss2json` failure/rate limits. |
| `src/api/news.js` | Calls Finnhub using **`import.meta.env.VITE_NEWS_API_KEY`** — **CRITICAL SECURITY ISSUE:** exposes API key in public client bundle! | **Rebuild securely** as backend route `/api/news/financial` reading server-only `process.env.FINNHUB_API_KEY`. |
| `src/components/Chatbot.jsx` | Uses **`import.meta.env.VITE_GEMINI_API_KEY`** client-side. | **Remove** (not requested; client-side API key exposure violates security guidelines). |
| `src/pages/DisclaimerAndDisclosures.jsx` | Contains `ARN: 312321`, `Category: Individual ARN Holder`, `Trade Name: Shri Nivesh`, and literal placeholder **`[Insert Year of ARN Allotment]`**. | **Flag for verification.** Do NOT publish ARN or allotment year until owner confirms official AMFI certificate details. |
| `src/pages/AboutUs.jsx` | Commented-out legacy code references `"Money's Matter"` (`moneysmatter.com`) — leftover template/reference copy. | **Discard** legacy copy; rewrite original ShriNivesh copy. |
| `src/components/AllCalculators/*` | 10 JSX calculators tightly coupling formulas with UI, dark-mode gradients, and animation wrappers (`SIP`, `StepUpSIP`, `SIPGoal`, `EMI`, `PPF`, `EPF`, `Compounding`, `Crorepati`, `Retirement`, `AssetAllocation`). | **Rebuild** as pure, unit-tested TypeScript modules decoupled from UI components, matching the 13 requested calculators. |
| `src/pages/MutualFundDetails.jsx` | Tabs for `Overview`, `Returns`, `Rolling`, `Risk`, `Portfolio`, `Rankings`, `Compare`, `AMC Funds` — expected rich fields from `finapi.upvaly.com` that live test did not return. | **Rebuild** cleanly with honest data-availability states (real NAV history/returns/NAV-derived risk always shown; holdings/TER/rankings shown only when sourced). |
| `public/Logo.png`, `public/Logo1.jpg`, `public/DarkLogo.gif`, `public/LightLogo.gif` | Existing brand logos exist in repo (`Logo.png` 18 KB, animated GIFs ~500 KB each). | **Audit with owner** — prefer a crisp vector SVG wordmark/monogram matching `#193d35` & `#d99a55` instead of 500 KB animated GIFs. |
| `vercel.json` & `src/utils/seoConfig.js` | Standard SPA fallback + `baseSiteUrl = 'https://www.shrinivesh.com'`. | **Reference only**; full-stack Express/Node server handles SPA fallback & `/api/*` routes. |
| Dependencies (`lenis`, `swiper`, `react-typed`, `react-awesome-reveal`, `react-parallax-tilt`, `redux`, `react-icons`, `react-toastify`) | Heavy animation/UI bloat contributing to sluggish, flashy feel. | **Remove** — use lean React + TypeScript + Tailwind + Recharts + Lucide React + React Router. |
