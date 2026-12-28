# ShriNivesh — Open Questions, Risks, Data Gaps & Decisions Needed

**Date:** December 12, 2026  
**Purpose:** Transparently record every limitation, unverified item, licensing concern, compliance question, and decision requiring owner approval **before** Phase 1 begins.

---

## 1. Decisions Requiring Your Approval

| # | Decision Area | Context / Options | Recommended Default |
| --- | --- | --- | --- |
| **1** | **Nivesh Lab Reference URL** | The URL provided (`niveshlab-995654865073.asia-southeast1.run/`) returned `502 Bad Gateway`. The live Cloud Run URL (`...run.app/`) opened *"Nivesh Lab — by Shri Nivesh"* (HTTP 200) matching your exact Forest Green / Cream / Gold palette. Please confirm this is the intended reference instance. | Treat `.run.app/` as the verified reference. |
| **2** | **Verified Brand, History & ARN Details** | Legacy `shrinivesh.com` and GitHub repo contain **conflicting** facts: founded `"Since 2017"` vs `"founded in 2024"` vs `"2016"` (footer); `"8+ Happy Clients"` vs `"500+"` vs `"Trusted by Hundreds"`; `DisclaimerAndDisclosures.jsx` lists **`ARN: 312321`** (`Individual ARN Holder`) with literal placeholder **`[Insert Year of ARN Allotment]`**. Please provide the exact verified text for: founding year/bio, ARN number & allotment year, EUIN (if applicable), contact phone/email/office address, and whether to link `invest.shrinivesh.com` as an external CTA. | Omit unverified counts & placeholders; show ARN **only** after you confirm it verbatim. |
| **3** | **Monthly AMC Portfolio Holdings Data Strategy (Portfolio X-Ray & Overlap)** | Public free APIs (MFapi, AMFI `NAVAll.txt`) do **not** provide stock-level holdings, sector weights, market-cap splits, or expense ratios. Choose how ShriNivesh sources holdings for MVP: **(A)** Maintain a curated monthly disclosure JSON for top ~20–30 popular schemes (sourced directly from AMC monthly disclosures with `asOfDate`, clearly flagging unmatched funds); **(B)** Launch with automated Excel parser for top 5–10 AMCs in Phase 4; **(C)** License a commercial MF data API (Morningstar, Value Research, Accord, CMOTS, MF Central/CAMS). | Start with **(A)** in MVP (transparent coverage ratio + zero fabricated data), then scale to **(B)** or **(C)** in Phase 6. |
| **4** | **Benchmark Index Comparison Strategy** | Free AMFI/MFapi endpoints do **not** provide official Nifty 50 / Nifty 500 TRI series directly. Options: **(A)** Use a direct Index Fund proxy (e.g., UTI Nifty 50 Index Fund Direct Growth NAV from MFapi) clearly labeled as an `"Index Fund Proxy (post-TER)"` — *not* the official TRI; **(B)** Omit benchmark lines until a licensed index feed is procured; **(C)** Purchase a licensed NSE/BSE index data subscription. | **(A)** clearly labeled proxy for MVP (never falsely claim official TRI or copy FinAlpha's proprietary synthetic benchmark). |
| **5** | **Logo Asset Choice** | Legacy repo has `Logo.png` (18 KB) and ~500 KB animated GIFs (`LightLogo.gif`, `DarkLogo.gif`). Should we keep a static ShriNivesh logo mark or design a clean minimal SVG wordmark/monogram in `#193d35` & `#d99a55`? | Clean minimalist SVG monogram + `ShriNivesh` wordmark (fast, crisp on Retina/print). |
| **6** | **Header & Contact Placement** | Recommended 3-zone header: `ShriNivesh` · `Mutual Funds`, `Research`, `Calculators`, `Portfolio X-Ray`, `News` · `Search Funds` button (with `About`/`Contact`/`Disclosures` in footer + mobile menu). Confirm if you want `About` or `Invest` linked in the header instead. | Keep 5 core product links in header for minimalist balance. |
| **7** | **Optional Cloud Save / Login** | Legacy repo has no real auth (`Login` points externally); Nivesh Lab has optional Google Sign-In + Firestore for saving portfolios/watchlists. Do you want MVP to be **100% stateless/in-memory** (no login) or include optional Firebase Auth/Firestore in a later phase? | 100% stateless/in-memory in MVP (faster, simpler, max privacy); evaluate optional cloud save in Phase 6. |
| **8** | **Finnhub News Key & Indian News Coverage** | Finnhub general news (`FINNHUB_API_KEY`) skews heavily toward global/US markets. Will you supply a server-side `FINNHUB_API_KEY` (and confirm whether Value Research RSS alone suffices if Finnhub isn't configured)? | Support both server-side; show graceful unavailable state for Financial News if key is absent. |

---

## 2. Unverified Reference Features (Transparent Disclosure)

- **FinAlpha internal dynamic states:** Because several FinAlpha tool workspaces (`compare`, `overlap`, `rolling-returns`, `swp-basket-backtest`, `point-to-point-returns`, `fund-house`) load scheme data dynamically client-side, their exact post-selection chart tabs, tooltip copy, and export controls were **not** verified end-to-end (only their page headings, tool purpose, filters, labels, and `crash-recovery` / `fund-screener` initial populated views were inspected).
- **FinAlpha synthetic Nifty 500 benchmark:** Methodology behind FinAlpha's *"Nifty 500 (synthetic)"* benchmark is proprietary and unverified. ShriNivesh will not attempt to replicate it silently.
- **Nivesh Lab CSV/CAS import internals:** Only the default pre-loaded Portfolio X-Ray state and UI structure were verified; internal PDF/CSV parsing behavior, edge cases, and unmatched-fund fallbacks inside Nivesh Lab were not executed.
- **AMFI `research-information/amfi-data` sub-links:** The portal is a Next.js client-rendered SPA; exact permanent download URLs for monthly AAUM/industry Excel/PDF reports were not statically discoverable from raw HTML (only `NAVAll.txt` → `portal.amfiindia.com/spages/NAVAll.txt` was directly verified).

---

## 3. Data Gaps & Paid-Data Dependencies

| Missing Metric / Feature | Available Free (AMFI/MFapi)? | Paid / Heavy ETL Option | Honest MVP Handling |
| --- | --- | --- | --- |
| **Scheme-wise Stock Holdings, Sectors & Market-Cap** | ❌ No unified JSON API | Morningstar India, Accord Fintech, Value Research, CMOTS, or per-AMC monthly Excel ETL | Curated verified snapshot JSON (explicit `asOfDate`) + `"Not yet indexed"` state for unmatched schemes |
| **Expense Ratio (TER)** | ❌ Not in MFapi / `NAVAll.txt` | AMFI TER disclosure pages / commercial API | Display only when sourced in verified disclosure snapshot; never guess TER |
| **AUM & Fund Manager Names** | ❌ Not in MFapi / `NAVAll.txt` | AMC factsheets / commercial API | Mark `Not available` until sourced |
| **SEBI Riskometer Level** | ❌ Not in MFapi / `NAVAll.txt` | AMC disclosures / commercial API | Omit unverified riskometer filter/labels rather than guessing |
| **Official Benchmark TRI Series (Nifty / Sensex)** | ❌ Not free via public JSON | NSE Indices (IISL) / Asia Index / BSE licensing | Labeled direct index-fund proxy OR omitted until licensed |
| **IDCW / Dividend Payout Reinvestment Adjustment** | ⚠️ Growth plans are clean; IDCW NAVs drop on ex-date without payout cash-flow history | Commercial dividend history feed | Default research tools to **Growth plans**; warn explicitly when viewing IDCW historical returns |
| **Full-Universe Live Fund Screener** | ⚠️ Live calls for 1,000+ schemes risk MFapi rate limits | Phase 6 scheduled batch cache / database | MVP screens curated/cached category universe with explicit count & timestamp |
| **Password-Protected CAS PDF Import (CAMS / KFintech)** | ⚠️ Client-side PDF parsing requires heavy WASM/JS PDF library & strict testing | Dedicated CAS integration (MF Central / Account Aggregator framework — requires regulatory onboarding) | MVP supports clean **CSV / text import** in browser memory; CAS PDF deferred to Phase 6 |

---

## 4. Technical Risks & Mitigations

1. **MFapi Public API Availability / Rate Limiting:**  
   *Risk:* Free community-run API with no formal SLA; traffic spikes could return HTTP `429` or `5xx`.  
   *Mitigation:* Express proxy with 6-hour TTL cache, in-flight request deduplication, retry with exponential backoff, stale-while-revalidate serving, and clear stale-data banner.
2. **AMFI `NAVAll.txt` Format Changes / Redirects:**  
   *Risk:* AMFI already redirects `www.amfiindia.com` → `portal.amfiindia.com`; format tweaks (e.g., column additions or encodings) can break naive CSV splitting.  
   *Mitigation:* Follow redirects safely, detect header row dynamically, validate expected column count, log dropped rows, and keep last-good parsed directory in memory.
3. **Portfolio Overlap Inaccuracies (Name Mismatches / Corporate Actions):**  
   *Risk:* Different AMCs spell the same company differently (e.g., `"HDFC Bank"`, `"HDFC Bank Limited"`, `"HDFC Bank Ltd."`).  
   *Mitigation:* Match primarily on **ISIN**; use canonical name normalization only when ISIN is absent (e.g., Cash/TREPS).
4. **Value Research RSS Availability & Format:**  
   *Risk:* External RSS XML could throttle, change structure, or block server IPs.  
   *Mitigation:* Cache XML parsed output for 30 minutes; serve graceful unavailable notice without crashing `/news`.
5. **Production Server Execution (`server.ts`):**  
   *Risk:* Running raw `.ts` with `node server.ts` may differ by Node version/loader flags.  
   *Mitigation:* Compile `server.ts` during `npm run build` via `esbuild` into a clean JS bundle or verify exact runtime flag before deployment.
6. **CSV Import Messiness:**  
   *Risk:* Users export CSVs from Groww, Kuvera, Coin, MFCentral, or Excel with wildly different column names, currency symbols (`₹`, commas), or BOM headers.  
   *Mitigation:* Build interactive column-mapping preview + tolerant numeric sanitizer before committing rows to in-memory X-Ray state.
7. **Indian Financial Year / Date Timezone Bugs:**  
   *Risk:* `new Date("DD-MM-YYYY")` behaves unpredictably; UTC-to-IST conversion can shift a date by 1 day.  
   *Mitigation:* Store and compare all NAV dates strictly as `YYYY-MM-DD` strings with explicit integer UTC parsing helpers (`src/lib/dates.ts`), thoroughly unit tested.

---

## 5. Legal, Licensing & Regulatory Compliance Risks (Flagged for Review)

1. **SEBI / AMFI Distributor vs Investment Adviser Boundary:**  
   If ShriNivesh operates as an **AMFI-registered Mutual Fund Distributor (MFD)** (not a SEBI-registered Investment Adviser / RIA), it must **not** issue personalized buy/sell recommendations, charge advisory fees, or label Portfolio X-Ray observations as investment advice. Phrase all observations strictly as neutral, factual, rule-based analytics (e.g., `"Financial Services represents 31% of matched holdings"`, never `"Sell HDFC Bank"`).
2. **ARN & Commission Disclosure Requirements:**  
   If distributing Regular plans (or linking to `invest.shrinivesh.com`), SEBI/AMFI circulars require clear MFD identification, ARN disclosure, and commission-earning disclosures where applicable. **Must be reviewed against the owner's actual registration status.**
3. **Third-Party Editorial Content (Value Research RSS & Finnhub):**  
   Displaying headlines/links/short snippets with attribution is standard RSS practice; however, commercial redistribution of full articles or Finnhub free-tier data on a public business website may violate provider Terms of Service. Legal review recommended before commercial launch.
4. **Data Accuracy & Liability:**  
   Display clear data-source attribution (`AMFI`, `MFapi`, `AMC Monthly Disclosures`), `"as-of"` dates, and an explicit non-warranty/double-check disclaimer (similar to FinAlpha's transparent accuracy notice).
5. **Privacy & DPDP Act (India):**  
   Keeping uploaded CSV portfolios strictly in browser memory with zero server storage minimizes DPDP exposure. Any future Phase 6 cloud save, analytics, or contact form submission storing personal data (name/email/phone) will require explicit consent, retention policy, and privacy notice review.
6. **Direct vs Regular Plan Neutrality:**  
   Clearly allow users to inspect and compare both **Direct** and **Regular** plans transparently; never silently default or hide plan labels.
