# ShriNivesh — Financial Calculation Specifications & Test Plan

**Date:** December 12, 2026  
**Architecture Rule:** Every financial formula lives in pure, framework-agnostic TypeScript modules under `src/lib/finance/` with zero React/DOM dependencies and exhaustive `node:test` unit tests.  
**Precision Strategy:** Use double-precision IEEE-754 carefully (or `decimal.js` for installment ledgers / cumulative annuity rounding), never truncate intermediate steps, and round **only** at final display (`₹` to nearest rupee or 2 decimals for NAV/percentages).

---

## 1. Universal Conventions (Disclosed in UI)

| Convention | Standard Default | Disclosed Option |
| --- | --- | --- |
| **Indian Day Count** | Actual/365 (`days / 365.0`) for CAGR, XIRR, and point-to-point | Disclosed on every return screen |
| **SIP Timing** | Beginning of month (**Annuity Due** — standard Indian MF SIP calculator convention) | Toggle for Ordinary Annuity (end of month) |
| **Monthly Rate Conversion** | Nominal `r_m = R / 12` (standard Indian calculator convention) | Disclosed + optional Effective monthly `(1+R)^(1/12) - 1` |
| **Holiday NAV Matching** | *Purchase/SIP/Start Date:* First valid NAV **on or after** scheduled date (next business day). *Redemption/End Date:* Last valid NAV **on or before** date. | Exact matched date shown alongside every calculation |
| **Risk-Free Rate (`Rf`)** | `6.5%` p.a. (configurable user assumption; e.g. approximate 91-day T-Bill/G-Sec reference) | User-editable in Risk & Screener tools; explicitly labeled as assumption |
| **Currency Display** | Indian numbering system (`₹1,00,000`, `₹12.50 L`, `₹1.45 Cr`) | `Intl.NumberFormat('en-IN')` |

---

## 2. Calculator Formulas

### 2.1 SIP Calculator (Regular & Step-Up)
- **Inputs:** `monthlyAmount (P)`, `annualRatePct (R)`, `years (Y)`, optional `annualStepUpPct (g)`, optional `inflationPct (inf)`, `timing ('due' | 'ordinary')`, `rateMode ('nominal' | 'effective')`.
- **Variables:** `N = round(Y × 12)`, `r = rateMode === 'effective' ? (1 + R/100)^(1/12) - 1 : (R/100)/12`.
- **Constant SIP (Annuity Due):**
  - If `r === 0`: `FV = P × N`
  - Else: `FV = P × [((1 + r)^N − 1) / r] × (1 + r)` *(omit final `(1 + r)` for ordinary annuity)*
- **Step-Up SIP (Month-by-month simulation):**
  - In month `m = 0..N-1`, `yearIndex = floor(m / 12)`, `installment = P × (1 + g/100)^yearIndex`.
  - Beginning of month (due): `balance = (balance + installment) × (1 + r)`.
  - End of month (ordinary): `balance = balance × (1 + r) + installment`.
- **Real Value (Today's Money):** `realFV = FV / (1 + inf/100)^Y`.
- **Outputs:** `totalInvested`, `estimatedGains`, `futureValue`, `realFutureValue`, `wealthMultiple`, yearly schedule array, cost-of-waiting comparison (`delayYears`).
- **Validation:** `P > 0`, `0 ≤ R ≤ 40`, `1 ≤ Y ≤ 50`, `0 ≤ g ≤ 50`, `0 ≤ inf ≤ 20`.
- **Unit Test Anchor:** `P=15000, R=12%, Y=15, nominal, due` → `invested = 2,700,000`, `FV ≈ 7,568,640` *(matches standard annuity-due output, note `Nivesh Lab` hero shows ₹75.69 L!)*.

### 2.2 Lumpsum Calculator
- **Inputs:** `principal (L)`, `annualRatePct (R)`, `years (Y)`, optional `inflationPct (inf)`.
- **Formula:** `FV = L × (1 + R/100)^Y`; `realFV = FV / (1 + inf/100)^Y`.
- **Edge Case:** `R = 0` → `FV = L`. `Y = 0` → `FV = L`.
- **Validation:** `L > 0`, `0 ≤ R ≤ 50`, `0 ≤ Y ≤ 60`.

### 2.3 SIP + Lumpsum Calculator
- **Inputs:** `lumpsum (L)`, `monthlySip (P)`, `annualRatePct (R)`, `years (Y)`, optional `annualStepUpPct (g)`, `inflationPct`.
- **Formula:** Exact month-by-month ledger starting with `balance = L` (compounding each month alongside SIP contributions), returning separate attribution for `lumpsumFutureValue` vs `sipFutureValue` so total matches sum cleanly.
- **Validation:** `L ≥ 0`, `P ≥ 0`, `L + P > 0`, `1 ≤ Y ≤ 50`.

### 2.4 Goal Planning Calculator (Reverse Solver)
- **Inputs:** `goalAmountToday (G)`, `years (Y)`, `inflationPct (inf)`, `expectedReturnPct (R)`, `existingSavings (E)`, optional `annualStepUpPct (g)`.
- **Target Future Cost:** `target = G × (1 + inf/100)^Y`.
- **Future Value of Existing Savings:** `fvExisting = E × (1 + R/100)^Y`.
- **Shortfall:** `gap = max(0, target − fvExisting)`.
- **Required Monthly SIP (Constant):**
  - If `gap === 0`: `0`
  - If `r === 0`: `gap / N`
  - Else: `gap / ( [((1 + r)^N − 1) / r] × (1 + r) )`
- **Required Monthly SIP (With Step-Up):** Solve linearly via unit-SIP simulation: `unitFV = simulateStepUpSIP(1, R, Y, g)`, then `requiredSIP = gap / unitFV`.
- **Required Lumpsum Today:** `gap / (1 + R/100)^Y`.
- **Outputs:** `futureGoalCost`, `existingGrowth`, `shortfall`, `requiredSIP`, `requiredLumpsum`, funding breakdown chart.

### 2.5 Retirement Planning Calculator
- **Inputs:** `currentAge`, `retireAge`, `lifeExpectancy`, `monthlyExpenseToday`, `otherMonthlyIncomeToday`, `existingCorpus`, `existingMonthlySIP`, `inflationPct`, `preRetireReturnPct`, `postRetireReturnPct`.
- **Phase 1 (Accumulation, `T_acc = retireAge − currentAge`):**
  - Net monthly expense at retirement: `M_ret = max(0, monthlyExpenseToday − otherMonthlyIncomeToday) × (1 + inf)^T_acc`.
- **Phase 2 (Distribution, `T_ret = lifeExpectancy − retireAge`, months `N_ret = T_ret × 12`):**
  - Monthly real return `r_real = (1 + r_post_m) / (1 + inf_m) − 1` where `r_post_m = (1 + R_post)^(1/12) − 1`, `inf_m = (1 + inf)^(1/12) − 1`.
  - Present value of inflation-growing monthly annuity (due, paid at start of each retirement month):
    - If `|r_real| < 1e-10`: `corpusRequired = M_ret × N_ret`
    - Else: `corpusRequired = M_ret × [(1 − (1 + r_real)^(-N_ret)) / r_real] × (1 + r_real)`
- **Gap & Required Extra SIP:** Project `existingCorpus + existingMonthlySIP` to `retireAge`; if below `corpusRequired`, compute shortfall SIP using Goal Solver. Also run year-by-year drawdown simulation to report exact `"Money lasts until age X"`.
- **Validation:** `18 ≤ currentAge < retireAge < lifeExpectancy ≤ 105`.

### 2.6 SWP Calculator
- **Inputs:** `initialCorpus (C)`, `monthlyWithdrawal (W)`, `annualReturnPct (R)`, `years (Y)`, optional `annualInflationStepUpPct (g)`.
- **Monthly Ledger (`m = 1..Y×12`):**
  - `withdrawal = W × (1 + g/100)^floor((m-1)/12)`
  - `interest = balance × r`
  - `available = balance + interest`
  - `actualPayout = min(available, withdrawal)` *(non-negative floor!)*
  - `balance = max(0, available − actualPayout)`
  - If `balance === 0` and not previously recorded: record `exhaustedAtMonth = m`.
- **Edge Case:** Final partial withdrawal explicitly flagged; balance never goes negative.

### 2.7 EMI Calculator
- **Inputs:** `principal (P)`, `annualInterestPct (R)`, `tenureMonths (N)` *(or years × 12)*.
- **Monthly Rate:** `r = (R / 100) / 12`.
- **Formula:**
  - If `r === 0`: `EMI = P / N`
  - Else: `EMI = P × r × (1 + r)^N / ((1 + r)^N − 1)`
- **Outputs:** `emi`, `totalInterest = EMI × N − P`, `totalPayment = EMI × N`, full monthly & yearly amortization schedule (`opening`, `interest`, `principal`, `closing`).

### 2.8 EMI Prepayment Calculator
- **Inputs:** Baseline loan params + one-time prepayment(s) `(amount, atMonth)` + optional recurring extra monthly or annual prepayment + mode (`'reduce-tenure'` vs `'reduce-emi'`).
- **Simulation:** Step month-by-month; apply scheduled prepayments directly to principal (never below `0`).
  - `reduce-tenure`: keep baseline EMI fixed; loan ends early when balance reaches `0`.
  - `reduce-emi`: recompute EMI over remaining tenure after each one-time prepayment.
- **Outputs:** `interestSaved`, `monthsSaved`, `newTotalInterest`, `newTenureMonths`, side-by-side remaining-balance comparison series.

### 2.9 CAGR Calculator
- **Inputs:** `startValue`, `endValue`, either `years` OR `(startDate, endDate)`.
- **Exact Years (if dates provided):** `years = (endDate − startDate) / 365 days`.
- **Formula:** `CAGR = (endValue / startValue)^(1 / years) − 1`.
- **Validation:** `startValue > 0`, `endValue ≥ 0`, `years > 0`. Warn if `years < 1` (annualizing short periods can distort perception; also show absolute return!).

### 2.10 ROI Calculator
- **Inputs:** `amountInvested`, `finalValue`, optional `(boughtDate, soldDate)`.
- **Formulas:**
  - `netGain = finalValue − amountInvested`
  - `roiPct = (netGain / amountInvested) × 100`
  - If dates supplied (`days > 0`): compute annualized CAGR via §2.9 alongside absolute ROI.

### 2.11 XIRR Calculator
- **Cash Flows:** Array of `{ date: ISOString, amount: number }` (outflows negative, inflows/current value positive).
- **Equation:** Find rate `x > -0.9999` such that:
  $$NPV(x) = \sum_{i=0}^{n} \frac{CF_i}{(1 + x)^{(d_i - d_0)/365}} = 0$$
- **Solver Algorithm (Robust Hybrid):**
  1. Validate: ≥ 2 rows, valid dates, at least one strictly positive AND one strictly negative cash flow, non-zero date span.
  2. Normalize `d_0 = min(dates)`.
  3. Attempt Newton-Raphson with analytic derivative starting from `[0.1, 0.0, -0.5, 0.5]` (max 100 iterations, tolerance `|NPV| < 1e-7`).
  4. **Fallback:** Bracketed Bisection / Brent search across `[-0.99, 10.0]` (200 iterations) to guarantee convergence even for irregular cash flows where Newton diverges.
  5. Detect extreme/ambiguous multiple sign-change cases and return structured `{ ok: false, reason }` rather than `NaN`.

### 2.12 Life Insurance Cover Calculator (Needs-Based)
- **Inputs:** `familyYearlyExpense (E)`, `supportYears (Y)`, `inflationPct (inf)`, `payoutReturnPct (R)`, `loansOwed (L)`, `futureGoals (G)`, `existingSavings (S)`, `existingCover (C)`.
- **Real Discount Rate:** `r_real = (1 + R/100) / (1 + inf/100) − 1`.
- **PV of Family Income Needs (Annuity Due):**
  - If `|r_real| < 1e-10`: `pvExpenses = E × Y`
  - Else: `pvExpenses = E × [(1 − (1 + r_real)^(-Y)) / r_real] × (1 + r_real)`
- **Total Need:** `totalNeed = pvExpenses + L + G`.
- **Net Additional Cover Needed:** `additionalCover = max(0, totalNeed − S − C)`.
- **Note:** Clearly disclose this is a needs-based educational estimate, not underwriting or advisory guidance.

### 2.13 NPV Calculator
- **Inputs:** `initialOutflow (C_0 ≥ 0)`, `discountRatePct (R)`, `years (N)`, `periodicCashFlow (CF)`, `terminalValue (TV)`, OR irregular dated cash-flow table.
- **Periodic Formula:**
  $$NPV = -C_0 + \sum_{t=1}^{N} \frac{CF}{(1 + r)^t} + \frac{TV}{(1 + r)^N}$$
- **Decision Readout:** `NPV > 0` (*Exceeds alternative return*), `NPV = 0` (*Breaks even*), `NPV < 0` (*Trails alternative return*). Also compute IRR when sign changes exist.

---

## 3. Real NAV-Based Historical Research Calculations

### 3.1 Point-to-Point & Trailing Returns
- Lookup `startNav` (first valid NAV `≥ startDate`) and `endNav` (last valid NAV `≤ endDate`).
- `days = (endNav.date − startNav.date) / 86400000`.
- `absolutePct = ((endNav.nav / startNav.nav) − 1) × 100`.
- If `days ≥ 365`: `cagrPct = ((endNav.nav / startNav.nav)^(365 / days) − 1) × 100`.
- Trailing windows (`1M`, `3M`, `6M`, `YTD`, `1Y`, `3Y`, `5Y`, `7Y`, `10Y`, `Since Inception`): anchored to the scheme's `latestDate`. Return `null` (`N/A`) if scheme history doesn't cover the full window!

### 3.2 SIP Backtest (Real NAV Unit Accumulation)
- Generate scheduled SIP dates (monthly on `sipDay`, clamped to month length e.g. `28`/`29`/`30` for Feb).
- Reject dates before `inceptionDate` (explicitly prompt user or snap start to earliest valid month).
- For each installment date: find first valid NAV on or after date; `unitsBought = installment / nav`; append `{ date: -installment }` to XIRR cash-flow array.
- Valuation at `endDate`: last valid NAV on or before `endDate`; `finalValue = totalUnits × endNav`; append `{ date: endNav.date, amount: +finalValue }` to XIRR array.
- Daily mark-to-market portfolio series computes exact running **Maximum Drawdown** (`(value − runningPeak) / runningPeak`).

### 3.3 SWP Backtest (Real NAV Unit Redemption)
- Initial lumpsum purchase at `startDate` (`units = corpus / startNav`).
- Monthly redemption on `swpDay`: find valid NAV on or after date; calculate `requiredCash` (with optional annual inflation escalation); `unitsNeeded = requiredCash / nav`.
- If `unitsNeeded > remainingUnits`: redeem all remaining units, record partial payout & `exhaustedDate`, set `remainingUnits = 0`, stop further payouts.
- Compute `totalWithdrawn`, `endingCorpusValue`, `corpusSurvivalStatus`, and realized portfolio XIRR.

### 3.4 Rolling Returns Analysis
- Given ascending daily NAV series and window length `W` years (`1`, `3`, `5`, `7`, `10`):
  - For each starting observation `i`: target date = `addYears(points[i].date, W)`.
  - Match earliest valid NAV on or after target date (within a 10-day tolerance to avoid end-gap artifacts).
  - Compute `cagr = (endNav / startNav)^(365 / actualDays) − 1`.
- Aggregate statistics: `sampleCount`, `min`, `max`, `mean`, `median`, `stdDev`, `% positive`, `% ≥ targetThreshold`, histogram bins (`<0%`, `0–8%`, `8–12%`, `12–15%`, `15–20%`, `>20%`).

### 3.5 Crash & Recovery Analysis
- Defined historical market-fall windows (Peak Date → Trough Date, disclosed as reference windows — e.g., `2020 COVID Fall: Jan 2020 – Mar 2020`, `2021–22 Correction`, `2024–25 Correction`, `2018`, `2015–16`, `2013`).
- For each scheme active on Peak Date:
  - Peak NAV = max NAV within a short band around the window peak (or exact peak date, explicitly documented).
  - Trough NAV = min NAV between Peak Date and recovery search end.
  - `drawdownPct = ((troughNav − peakNav) / peakNav) × 100`.
  - Recovery Date = first date after trough where `nav ≥ peakNav` (`null` → `"Not yet recovered"`).
  - Recovery Days = `recoveryDate − troughDate`.

### 3.6 NAV-Derived Risk Metrics
Given daily log or simple returns `r_t = (NAV_t / NAV_{t-1}) − 1` over the selected window (≥ 252 trading observations recommended; display sample count!):
- **Annualized Volatility (Std Dev):** `σ_annual = stdDev(r_t, sample n-1) × √252`.
- **Downside Deviation:** `DD = √( (1/n) Σ min(0, r_t − MAR_daily)² ) × √252` (default `MAR = 0` or `Rf_daily`).
- **Sharpe Ratio:** `(CAGR − Rf) / σ_annual` (return `null` if `σ_annual === 0`).
- **Sortino Ratio:** `(CAGR − Rf) / DD` (return `null` if `DD === 0`).
- **Maximum Drawdown:** `min_t ( (NAV_t − peak_to_t) / peak_to_t )`.

---

## 4. Portfolio X-Ray & Overlap Formulas

### 4.1 Pairwise Fund Overlap (Between Fund A and Fund B)
Only computed when **both** schemes have verified monthly portfolio disclosures (`weights` normalized `0–100%` of Net Assets; match primarily by `ISIN`, falling back to canonical normalized issuer name when ISIN is absent for cash/TREPS):
$$\text{Weighted Overlap}(A, B) = \sum_{s \in A \cap B} \min(w_{A,s}, w_{B,s})$$
Also separately report:
- `commonSecurityCount = |A ∩ B|` (never confuse security count % with weighted overlap %!)
- `uncommonA = A \ B`, `uncommonB = B \ A`.

### 4.2 Portfolio-Level Weighted Metrics (Across `k` Funds)
Let portfolio fund weight be `W_i = currentValue_i / totalCurrentValue` (where `Σ W_i = 1`).
- **Combined Stock Exposure:** `Exposure(s) = Σ_{i=1..k} W_i × w_{i,s}` (over matched disclosure funds; display matched coverage %!).
- **Combined Sector Exposure:** `Sector(c) = Σ_{i=1..k} W_i × sector_{i,c}`.
- **Asset Class / Market-Cap Mix:** Weighted sum of matched disclosures; unmatched funds marked `Category Estimate` in a separate transparent footnote/slice.
- **Weighted Expense Ratio (TER):** `Σ W_i × TER_i` (**only** calculated & shown when all or a clearly labeled matched subset have sourced TER values!).
- **Concentration Indicators (Rule-Based, No Fake Score):**
  - Top 5 / Top 10 stocks sum %
  - Single-stock exposure flag (`> 8%` highlighted neutrally as `"High single-stock concentration"`)
  - Single-sector exposure flag (`> 30%`)
  - Single-fund weight flag (`> 40%`)
- **Portfolio Risk (NAV-Derived):** Weighted daily return series `R_p,t = Σ W_i × r_{i,t}` over common overlapping dates across all funds (≥1Y recommended); compute annualized volatility, max drawdown, and pairwise correlation matrix. Explicitly disclose static current-weight assumption!

---

## 5. Edge Cases & Required Unit Test Cases (`node:test`)

Every module in `src/lib/finance/*.test.ts` must verify:
1. **Zero / boundary inputs:** `R = 0%`, `g = 0%`, `Y = 0` or `1`, `existingSavings > goalAmount`.
2. **Textbook / Excel cross-checks:**
   - SIP `₹15,000/mo, 12% nominal, 15y, due` → `₹75,68,640` (±₹5).
   - EMI `₹50,00,000, 8.5%, 240 mo` → `EMI = ₹43,391.16` (±₹0.50).
   - CAGR `₹100 → ₹200` over 5 years → `14.87%` (±0.01%).
   - XIRR: equal annual cash flows `[-1000, +100, +1100]` at exact 1-year spacing → `10.00%` (±0.01%).
   - XIRR: failure/error object returned when all cash flows are positive (no sign change).
   - SWP: exhaustion triggers exact non-negative final payout and stops subsequent rows.
3. **Holiday & date-boundary tests:**
   - MFapi descending `DD-MM-YYYY` parsing converts cleanly without locale month/day swaps.
   - Weekend SIP dates snap forward to Monday's NAV.
   - Scheme launched after requested `startDate` returns explicit validation error / flag.
4. **Overlap math invariants:**
   - Identical portfolios → `100%` weighted overlap.
   - Disjoint portfolios → `0%` weighted overlap.
   - Partial overlap (`A={X:10,Y:20}`, `B={X:5,Z:30}`) → `5%` weighted overlap (NOT `50%`!).
5. **EMI Prepayment:** One-time prepayment strictly reduces total interest and ends loan earlier (in `reduce-tenure` mode).
6. **Crash & Recovery:** Recovery returns `null` when series never regains prior peak.
