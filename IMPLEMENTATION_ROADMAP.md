# ShriNivesh — Phased Implementation Roadmap

**Date:** December 12, 2026  
**Execution Rule:** No phase begins until Phase 0 is explicitly approved by the project owner. Each phase ends with passing unit tests, clean build/lint, and browser visual verification.

---

## Phase Overview

| Phase | Name | Primary Deliverable | Estimated Scope |
| --- | --- | --- | --- |
| **Phase 1** | Foundation, Design System & Backend Proxy | Express API proxy (AMFI + MFapi + News), Tailwind v4 design tokens, UI primitives, Root/Suite layouts, Sitemap routes, Homepage | Core Platform Shell |
| **Phase 2** | Financial Calculation Engine & 13 Calculators | Pure TypeScript math library + full `node:test` suite + all 13 interactive calculator pages with Recharts & schedules | Complete Planning Calculators |
| **Phase 3** | Mutual Fund Discovery & 9 Research Tools | Global search, Fund Explorer, Scheme Details page, Compare, SIP/SWP Backtests, Rolling Returns, Crash & Recovery, Point-to-Point, Performance, Screener & Overlap | Full Research Suite |
| **Phase 4** | Portfolio X-Ray & Printable Report | Manual entry + in-memory CSV import, Asset/Market-Cap/Sector/Stock views, Concentration flags, Pairwise Overlap, NAV-derived Risk/Backtest, Compare Portfolios, Print/PDF & CSV export | Flagship Analytics Workbench |
| **Phase 5** | News, Company, Compliance & QA Polish | Financial & Mutual Fund News pages, About/Contact/Disclosures/Privacy/Terms, accessibility audit, mobile reflow QA, final compliance check | Launch-Ready MVP |
| **Phase 6** *(Post-MVP)* | Data Automation & Optional Cloud Features | Automated monthly AMC disclosure ETL (top 15–20 AMCs), full-universe Screener precompute cache, Fund House View, optional licensed benchmark TRI, optional Firebase Auth/Firestore portfolio save | Scale & Enhancements |

---

## Phase 1 — Foundation, Design System & Backend Proxy

- **Objectives:** Establish the unified minimalist design language, secure Express proxy routes, routing skeleton, reusable UI primitives, and polished Homepage.
- **Dependencies:** User approval of Phase 0 docs; batched install of `react-router-dom`, `recharts`, `decimal.js`, `fast-xml-parser`.
- **Implementation Tasks:**
  1. Update `src/index.css` with ShriNivesh `@theme` colour tokens (`#193d35`, `#f7f1e8`, `#d99a55`, `#26352e`, `#ffffff`, `#e8e0d4`, `#77766d`), typography imports (`Plus Jakarta Sans`, `DM Sans`, `IBM Plex Mono`), tabular numeral utilities, and `@media print` baseline.
  2. Build `server.ts` with Vite middleware (dev) / static `dist/` (prod), security headers, bounded TTL cache, and routes: `/api/mf/directory`, `/api/mf/search`, `/api/mf/:code/history`, `/api/mf/:code/latest`, `/api/mf/:code/disclosure`, `/api/news/mutual-funds`, `/api/news/financial`.
  3. Build `server/services/amfiParser.ts`, `mfapiClient.ts`, `rssClient.ts`, and `disclosureStore.ts`.
  4. Build `src/components/ui/*`, `RootLayout` (3-zone header + 4-column footer with zero Blog links), `SuiteLayout`, and `GlobalSearchDialog`.
  5. Build `HomePage.tsx` (Hero + live search + quick SIP illustration, popular categories, featured research tools, popular calculators, Portfolio X-Ray preview, news previews, data transparency strip).
  6. Update `package.json` scripts (`"dev": "tsx server.ts"`, `"start": "node server.ts"` or compiled server entry) and `.env.example`.
- **Expected Output:** Running app with live AMFI scheme search, working news proxy (graceful if Finnhub key absent), minimalist homepage matching the design system, and all navigation routes wired.
- **Testing:** Unit tests for `amfiParser.ts` (header lines, `N.A.`, dates, Plan/Option extraction) and `ttlCache.ts`; verify `/api/mf/search?q=parag+parikh` returns real AMFI schemes; browser screenshot check at `1440×900` and `390×844`.
- **Completion Criteria:** Clean TypeScript build, zero exposed `VITE_` private keys, homepage visual fidelity verified, zero Blog links.

---

## Phase 2 — Financial Calculation Engine & 13 Calculators

- **Objectives:** Deliver deterministic, textbook-accurate financial mathematics and all 13 minimalist calculator pages.
- **Dependencies:** Phase 1 UI primitives, `SuiteLayout`, formatting utilities (`formatINR`, `formatCompactINR`, `dates.ts`).
- **Implementation Tasks:**
  1. Implement pure modules in `src/lib/finance/`: `sip.ts`, `lumpsum.ts`, `retirement.ts`, `swp.ts`, `emi.ts`, `returns.ts`, `xirr.ts`, `npv.ts`, `insurance.ts`.
  2. Write comprehensive `node:test` suites (`*.test.ts`) verifying Excel/textbook anchors, edge cases (`0%`, exhausted SWP, non-converging XIRR, prepayment modes).
  3. Build reusable `CalculatorShell` (input column + KPI strip + Recharts visual + collapsible schedule + `"How it works & assumptions"` disclosure).
  4. Implement all 13 pages under `src/pages/calculators/` + `CalculatorsHub` (`/calculators`).
- **Expected Output:** Fully interactive, instant-recomputing calculators with Indian currency formatting, validation, charts, and CSV schedule exports.
- **Testing:** 100% pass rate on `npx tsx --test src/lib/finance/*.test.ts`; browser spot-checks on SIP, Retirement, SWP, EMI Prepayment, and XIRR.
- **Completion Criteria:** All 13 calculators accurate, validated, responsive, and explicitly distinguishing assumed returns from guaranteed outcomes.

---

## Phase 3 — Mutual Fund Discovery & 9 Research Tools

- **Objectives:** Build the live AMFI Mutual Fund Explorer, Scheme Details page, and all 9 research & historical backtest tools powered by real MFapi/AMFI NAV data.
- **Dependencies:** Phase 1 API routes; Phase 2 `xirr.ts`, `returns.ts`, `dates.ts`.
- **Implementation Tasks:**
  1. Implement pure analytics modules: `backtest.ts` (SIP & SWP), `rolling.ts`, `drawdown.ts` (Crash & Recovery), `risk.ts` (Volatility, Downside Dev, Sharpe, Sortino, Correlation), `overlap.ts`. Write unit tests with synthetic deterministic NAV series.
  2. Build `ExplorePage` (`/mutual-funds`) with live search, Category, AMC, Plan, Option filters, sorting, and pagination.
  3. Build `SchemeDetailsPage` (`/mutual-funds/:schemeCode`) with interactive NAV range chart, trailing/calendar returns, NAV-derived risk tab, honest holdings tab, and CSV download.
  4. Build research tool pages: `ComparePage`, `SIPBacktestPage`, `SWPBacktestPage`, `RollingReturnsPage`, `CrashRecoveryPage`, `PointToPointPage`, `PerformancePage`, `ScreenerPage` (with transparent universe coverage note), and `OverlapPage` (using verified disclosure store with honest unavailable states).
- **Expected Output:** End-to-end live mutual fund research workbench with URL-shareable tool states and explicit date-matching provenance.
- **Testing:** Unit tests for holiday snapping, descending-to-ascending normalization, rolling window edge cases, crash/recovery `"Not yet recovered"`, and weighted overlap formula `Σ min(w_A, w_B)`; browser verification with real schemes (e.g., `122639`, `125497`).
- **Completion Criteria:** All 9 tools work end-to-end on real NAVs with zero fabricated holdings/benchmarks/AUM/TER.

---

## Phase 4 — Portfolio X-Ray & Printable Report

- **Objectives:** Deliver the flagship Nivesh Lab-inspired Portfolio X-Ray diagnostic experience from input to downloadable/printable report.
- **Dependencies:** Phase 1 search combobox; Phase 3 `overlap.ts`, `risk.ts`, `disclosureStore.ts`.
- **Implementation Tasks:**
  1. Build `src/lib/csv.ts` (client-side CSV parser with header auto-detection, validation preview, formula-injection-safe export).
  2. Build `src/lib/finance/xray.ts` + unit tests (weighted allocation, market-cap, sector/stock aggregation, rule-based concentration alerts, portfolio comparison diff, static-weight backtest).
  3. Seed a small, explicitly verified/sourced **Sample Disclosure Dataset** (or keep disclosures strictly gated on verified AMC snapshots — see `OPEN_QUESTIONS_AND_RISKS.md` Decision #3!) with explicit `asOfDate` and source URLs.
  4. Build `PortfolioContext` (strictly in-memory; never posts user holdings to server or URLs).
  5. Build tabbed `PortfolioXRayPage` covering Import/Manual Entry, Overview, Allocation, Sectors, Holdings, Overlap Matrix, Risk & Historical Replay, Portfolio Comparison, and Print/PDF Report (`@media print`).
- **Expected Output:** Complete privacy-first Portfolio X-Ray report with transparent coverage indicators (`X of Y funds matched`), clean charts, and print-ready PDF output.
- **Testing:** Unit tests for partial-disclosure coverage math & concentration rules; browser test covering manual add, CSV upload, tab switching, overlap calculation, CSV export, and unmatched-scheme fallback.
- **Completion Criteria:** Zero fabricated holdings, strict privacy compliance, readable print report layout.

---

## Phase 5 — News, Company, Compliance & Final QA

- **Objectives:** Complete news feeds, brand/legal pages, and execute full end-to-end quality, accessibility, and compliance verification.
- **Dependencies:** Owner-confirmed brand history, contact details, and ARN/registration details (from `OPEN_QUESTIONS_AND_RISKS.md`).
- **Implementation Tasks:**
  1. Build `NewsHubPage`, `FinancialNewsPage`, and `MutualFundNewsPage` using secure server proxy endpoints with fallback/empty states and publisher attribution.
  2. Build `AboutPage`, `ContactPage`, `DisclosuresPage` (including methodology & data-accuracy table), `PrivacyPolicyPage`, `TermsPage`, and `NotFoundPage`.
  3. Run complete visual critique (desktop `1440×900` + mobile `390×844`), accessibility keyboard check, `npm run lint`, `npm run build`, and full unit test suite.
  4. Double-check zero occurrences of `"Blog"`, dead links, unverified placeholder text (`[Insert Year...]`), or `VITE_` private secrets.
- **Completion Criteria:** Launch-ready MVP with all acceptance criteria green.

---

## Phase 6 — Post-MVP Scale & Optional Enhancements

- Automated monthly AMC portfolio disclosure ETL pipeline (Excel/CSV ingestion for top 15–20 AMCs covering majority of industry equity AUM) + AMFI TER scraper/parser.
- Scheduled background worker precomputing full-universe trailing returns & risk metrics for the **Fund Screener** and **Fund House View** across all 50+ AMCs.
- Licensed benchmark TRI integration (Nifty 50 / Nifty 500 / Midcap 150 / Smallcap 250) once licensing decision is approved.
- Optional Firebase Authentication + Firestore opt-in cloud save for watchlists and Portfolio X-Ray snapshots (requires explicit user consent).
- Optional client-side encrypted CAS PDF parser (after dedicated security & library evaluation).
