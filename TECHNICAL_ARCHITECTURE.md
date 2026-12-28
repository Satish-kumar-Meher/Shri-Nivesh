# ShriNivesh — Technical Architecture Blueprint

**Date:** December 12, 2026  
**Approach:** Lean, strongly typed full-stack TypeScript web application (React + Vite SPA backed by a thin Express API proxy server).

---

## 1. Technology Stack

### Already Installed in Workspace
- **React `19`**, **React DOM `19`**, **TypeScript**
- **Vite `8`** + **`@vitejs/plugin-react`**
- **Tailwind CSS `4`** (`@tailwindcss/vite`, `@import "tailwindcss";`)
- **Lucide React** (clean line icons — affordance-only)
- **Express `4`** + **`tsx`** + **`dotenv`** (ready for thin server-side proxy `server.ts`)

### Minimal Packages to Add in Phase 1 (Single Batched Install)
| Package | Purpose | Justification |
| --- | --- | --- |
| `react-router-dom` | Client-side routing, nested layouts, URL query-state sync | Required by project stack & shareable tool URLs |
| `recharts` | Line, Area, Bar, Pie/Donut, Composed & Heatmap-style responsive charts | Required by project stack; accessible & clean styling |
| `decimal.js` | Precision decimal arithmetic for installment ledgers & cumulative rounding | Prevents floating-point drift in multi-decade financial schedules |
| `fast-xml-parser` | Safe server-side RSS XML parsing for Value Research mutual fund news | Eliminates dependency on external `rss2json` proxy; zero raw HTML execution |

### Explicitly Avoided (Keeping Bundle Lean)
- **No Redux / Redux Persist** — unnecessary overhead; URL params + React Context/hooks cleanly manage state.
- **No `lenis`, `swiper`, `react-awesome-reveal`, `react-parallax-tilt`, `react-typed`** — bloated legacy animations conflict with minimalist design.
- **No `react-icons`** — redundant with `lucide-react`.
- **No client-side `xlsx` or PDF parser in MVP** — defer heavy parsing libraries until Phase 2/3 CAS/Excel ETL is approved.

---

## 2. Why a Thin Express Backend (`server.ts`) Is Justified

Running Express alongside Vite middleware in dev (`"dev": "tsx server.ts"`) and serving `dist/` in production (`"start": "node server.ts"`):
1. **Security (Critical):** Legacy ShriNivesh exposed `VITE_NEWS_API_KEY` and `VITE_GEMINI_API_KEY` in the browser bundle. Server proxy routes keep `FINNHUB_API_KEY` strictly private.
2. **CORS & Reliability:** `https://www.amfiindia.com/spages/NAVAll.txt` (302 → `portal.amfiindia.com`) and `https://www.valueresearchonline.com/rss` do not guarantee browser CORS headers. Proxying eliminates CORS failures and third-party `rss2json` outages.
3. **Caching & Rate-Limit Protection:** Coalesces duplicate scheme requests (`inFlight` Map) and caches `NAVAll.txt` and MFapi responses for 6 hours (matching MFapi's own `Cache-Control: public, max-age=21600`).
4. **No Unnecessary Infrastructure:** Zero mandatory database, Redis, or Docker cluster needed for MVP. In-memory TTL caching works out of the box on Cloud Run / Node hosts.

---

## 3. Proposed Folder Structure

```text
/
├── server.ts                         # Express entry point (API proxy + Vite dev middleware / static prod)
├── server/
│   ├── routes/
│   │   ├── mf.ts                     # /api/mf/directory, /search, /:code/history, /:code/latest, /:code/disclosure
│   │   └── news.ts                   # /api/news/financial (Finnhub), /api/news/mutual-funds (Value Research RSS)
│   ├── services/
│   │   ├── amfiParser.ts             # Official NAVAll.txt parser & normalizer (unit tested!)
│   │   ├── mfapiClient.ts            # MFapi client with TTL cache & in-flight deduplication
│   │   ├── rssClient.ts              # Safe Value Research XML parser & HTML sanitizer
│   │   └── disclosureStore.ts        # Verified AMC disclosure lookup (returns 404 when absent)
│   └── utils/
│       └── ttlCache.ts               # Bounded in-memory LRU/TTL cache helper
├── src/
│   ├── main.tsx
│   ├── index.css                     # @import "tailwindcss"; + @theme design tokens + @media print rules
│   ├── App.tsx                       # RouterProvider & root error boundary
│   ├── types/
│   │   ├── mutualFund.ts             # MutualFundScheme, NavPoint, SchemeNavHistory, PortfolioDisclosure
│   │   ├── calculator.ts             # Input/output types for all 13 calculators
│   │   ├── portfolio.ts              # PortfolioHoldingInput, XRayReport, OverlapMatrix
│   │   └── news.ts                   # NewsArticle, NewsFeedResponse
│   ├── lib/
│   │   ├── format.ts                 # formatINR, formatCompactINR, formatPercent, formatDateIN
│   │   ├── dates.ts                  # UTC-safe DD-MM-YYYY / ISO parsing, holiday NAV snapping
│   │   ├── csv.ts                    # Client-side CSV parser, column mapper, formula-safe CSV exporter
│   │   └── finance/                  # Pure, UI-independent math engine (100% unit-tested)
│   │       ├── sip.ts                # Regular, Step-Up, SIP+Lumpsum, Goal reverse solver
│   │       ├── lumpsum.ts
│   │       ├── retirement.ts
│   │       ├── swp.ts
│   │       ├── emi.ts                # EMI + Prepayment schedules
│   │       ├── returns.ts            # CAGR, ROI, Point-to-Point, Trailing, Calendar/FY
│   │       ├── xirr.ts               # Hybrid Newton-Raphson + Bracketed Bisection solver
│   │       ├── npv.ts
│   │       ├── insurance.ts          # Needs-based Life Cover calculator
│   │       ├── backtest.ts           # Real NAV SIP backtest & SWP backtest
│   │       ├── rolling.ts            # Rolling returns & distribution buckets
│   │       ├── drawdown.ts           # Max drawdown & Crash/Recovery windows
│   │       ├── risk.ts               # Volatility, Downside Dev, Sharpe, Sortino, Correlation
│   │       ├── overlap.ts            # Weighted overlap Σ min(wA, wB) & combined exposure
│   │       ├── xray.ts               # Portfolio X-Ray aggregation & rule-based observations
│   │       └── *.test.ts             # node:test suites run via `npx tsx --test`
│   ├── services/
│   │   ├── mfApi.ts                  # Typed client wrappers for /api/mf/*
│   │   └── newsApi.ts                # Typed client wrappers for /api/news/*
│   ├── context/
│   │   └── PortfolioContext.tsx      # Shared in-memory Portfolio X-Ray state (optional localStorage preference toggle only)
│   ├── hooks/
│   │   ├── useDebouncedValue.ts
│   │   ├── useSchemeSearch.ts
│   │   ├── useNavHistory.ts
│   │   └── useUrlState.ts            # Clean non-PII query-param persistence
│   ├── layouts/
│   │   ├── RootLayout.tsx            # 3-zone header, <main>, minimalist 4-col footer, global search modal
│   │   ├── SuiteLayout.tsx           # Reusable sidebar + canvas layout (Research, Calculators, X-Ray)
│   ├── components/
│   │   ├── ui/                       # Button, Card, Input, CurrencyInput, Select, SegmentedControl, Table, Skeleton, EmptyState, ErrorState, Modal
│   │   ├── charts/                   # NavHistoryChart, AllocationChart, BarDistributionChart, CashflowChart, DrawdownChart
│   │   ├── mf/                       # FundSearchCombobox, SchemeHeader, ReturnsTable, ProvenanceNote
│   │   ├── news/                     # NewsCard, NewsList
│   │   └── layout/                   # Header, MobileNav, Footer, GlobalSearchDialog, AssumptionsDisclosure
│   └── pages/
│       ├── HomePage.tsx
│       ├── mutual-funds/             # ExplorePage, SchemeDetailsPage
│       ├── research/                 # ResearchHub, ComparePage, ScreenerPage, OverlapPage, SipBacktestPage, RollingReturnsPage, SwpBacktestPage, CrashRecoveryPage, PointToPointPage, PerformancePage
│       ├── calculators/              # CalculatorsHub + 13 calculator pages (sharing unified CalculatorLayout)
│       ├── portfolio/                # PortfolioXRayPage (tabbed Overview, Import, Allocation, Sectors, Holdings, Overlap, Risk, Compare, Report)
│       ├── news/                     # NewsHubPage, FinancialNewsPage, MutualFundNewsPage
│       └── legal/                    # AboutPage, ContactPage, DisclosuresPage, PrivacyPage, TermsPage, NotFoundPage
└── data/
    └── disclosures/                  # Optional verified monthly AMC disclosure snapshots (strictly sourced, timestamped)
```

---

## 4. Routing & State Management Strategy

- **Routing:** `react-router-dom` v7 (`createBrowserRouter`) with `React.lazy` + `Suspense` route splitting so calculator users never download Recharts/backtest bundles unnecessarily.
- **State Management (Simple & Predictable):**
  - **Server/API state:** Lightweight custom hooks (`useSchemeSearch`, `useNavHistory`) with `AbortController`, in-memory client cache, and explicit `loading | ready | error` states.
  - **Tool filter state:** Synced to URL search params (`useSearchParams`) for bookmarkable comparisons, screener filters, and crash views.
  - **Portfolio X-Ray state:** In-memory React Context (`PortfolioContext`) — zero server upload, zero PII in URLs! Clear privacy notice explaining that holdings live only in memory for the current session (with optional opt-in future cloud save in Phase 3).
  - **UI state:** Local `useState` for modals, tabs, drawers, and sorting.

---

## 5. Error Handling, Resilience & Accessibility Architecture

- **Error Boundaries:** Root + per-tool React ErrorBoundary so one unexpected chart/API error never blanks the site.
- **Input Validation Layer:** Shared validation helpers return structured field-level messages (no `window.alert`, no silent `NaN` propagation).
- **Empty / Stale / Partial States:** Reusable components for:
  - Missing AMC disclosure in Portfolio X-Ray (`X of Y funds matched`)
  - Insufficient NAV history for requested rolling window or crash date
  - Missing `FINNHUB_API_KEY` on server (shows clean unavailable notice without crashing)
  - Upstream MFapi / AMFI downtime (serves cached stale response with visible timestamp banner)
- **Accessibility:** Semantic landmarks, `<label>` bindings, `aria-sort` on table headers, `role="combobox"` / `role="listbox"` on fund search, `aria-live="polite"` validation summaries, `Escape` closing dialogs, visible focus rings.

---

## 6. Testing Strategy

1. **Unit Tests (Mandatory Gate):**
   - Run pure math & parser suites using Node's built-in test runner: `npx tsx --test src/lib/finance/*.test.ts server/services/*.test.ts`.
   - Test every formula against textbook/Excel benchmarks, zero/boundary inputs, weekend/holiday snapping, descending MFapi date parsing, AMFI `NAVAll.txt` edge lines, overlap invariants, and XIRR convergence/failure.
2. **Type Check & Lint:** `npm run lint` + `npm run build` (`vite build` + server TypeScript check).
3. **Interactive Browser QA (`playwright-cli`):**
   - Test desktop (`1440×900`) and mobile (`390×844`) layouts for zero horizontal overflow, console/network cleanliness, live fund search, calculator updates, Portfolio X-Ray CSV import + print preview, and navigation links (confirming zero Blog links).

---

## 7. Deployment & Environment Architecture

- **Build:** `npm run build` builds Vite client bundle to `dist/`.
- **Production Start:** `"start": "node server.ts"` (note: verify runtime Node version supports TS execution or compile `server.ts` via `esbuild`/`tsc` into `dist-server/server.js` — recommend compiling `server.ts` with `esbuild` during `npm run build` for clean production startup!).
- **Environment Variables (`.env.example` — no secrets committed):**
  ```env
  GEMINI_API_KEY=""          # Platform default (unused unless AI feature requested later)
  APP_URL=""                 # Platform host URL
  FINNHUB_API_KEY=""         # Server-only secret for /api/news/financial
  PORT="3000"                # Dev/prod port (platform requirement: 3000)
  ```
- **Security Headers & Hardening:** Basic `helmet`-style response headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`), parameterized outbound fetch URLs (`encodeURIComponent`), strict schemeCode regex (`/^\d{4,7}$/`) on `/api/mf/:schemeCode/*` preventing SSRF/path injection, and rate-limited upstream caching.

---

## 8. Security & Legal Compliance Checklist

- [ ] No API keys prefixed with `VITE_`; `FINNHUB_API_KEY` read only on server.
- [ ] All mutual fund risk disclaimers visible on homepage, tool pages, scheme pages, calculators, Portfolio X-Ray, reports, and footer.
- [ ] Zero misleading claims, guaranteed returns, or unverified AUM/client counts.
- [ ] ARN / registration details published **only** after owner verifies official AMFI registration certificate.
- [ ] Clear separation of actual NAV historical returns vs assumed-return illustrations vs category estimates.
- [ ] Explicit data-source attribution (AMFI, MFapi, AMC disclosures, Value Research RSS, Finnhub).
- [ ] Privacy Policy documents client-side in-memory CSV handling and third-party API calls.
- [ ] Legal review recommended for: (a) Value Research RSS commercial display, (b) AMFI/Nifty benchmark data usage terms, (c) SEBI MFD vs Investment Adviser boundary for diagnostic observations in Portfolio X-Ray.
