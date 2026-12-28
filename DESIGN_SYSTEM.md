# ShriNivesh — Minimalist Design System Specification

**Date:** December 12, 2026  
**Visual North Star:** Restrained editorial minimalism grounded in Nivesh Lab (`niveshlab-995654865073.asia-southeast1.run.app`) and the structured tool clarity of FinAlpha (`finalpha.in`).  
**Design Mandate:** One unified, timeless financial-research language across every page — Home, Mutual Funds, Research, Calculators, Portfolio X-Ray, News, and Legal.

---

## 1. Core Brand Colour Palette (Single Source of Truth)

Use CSS custom properties / Tailwind v4 `@theme` tokens defined once in `src/index.css`:

| Token | Hex | Role & Usage Rules | Contrast Check |
| --- | --- | --- | --- |
| `--color-forest` | `#193d35` | Primary brand mark, primary CTA buttons, active sidebar tab, hero anchor panel, primary chart series | `#ffffff` on `#193d35` = **12.0:1** (AAA) |
| `--color-forest-hover` | `#122d27` | Hover/active state for primary Forest Green actions *(derived shade)* | `#ffffff` on `#122d27` = **14.8:1** (AAA) |
| `--color-cream` | `#f7f1e8` | Primary page canvas (60% neutral field), selected input fill surfaces, calm footer/callout surface | `#26352e` on `#f7f1e8` = **11.1:1** (AAA) |
| `--color-gold` | `#d99a55` | Restrained accent (10% budget): eyebrow text on dark `#193d35`, secondary chart series, TER/benchmark highlight, subtle active bar | Use on dark `#193d35` (contrast **6.2:1**) or as graphic strokes/bars; on white use `#9a6220` for readable body text (**4.8:1**) |
| `--color-ink` | `#26352e` | Primary body copy, headings on light surfaces, table values | `#26352e` on `#ffffff` = **12.5:1** (AAA) |
| `--color-white` | `#ffffff` | Flat content cards, tables, top header surface, modals, search inputs | Primary structural surface |
| `--color-border` | `#e8e0d4` | `1px` hairline borders, table row dividers, header bottom rule | Subtle warm structural divider |
| `--color-muted` | `#77766d` | Secondary metadata, helper captions, table column headers, axis labels *(on `#f7f1e8`, use slightly darker `#5c5b53` where needed to exceed WCAG AA 4.5:1)* | `#77766d` on `#fff` = **4.6:1** (AA); `#5c5b53` on `#f7f1e8` = **5.9:1** (AA) |

### Semantic Data Colours (Strictly Functional, Never Hue-Only)
Always pair semantic colour with explicit text/sign (`+`, `−`, `"Above"`, `"Exhausted"`, `"Warning"`):
- **Positive / Gain:** `#1f6a52` (forest-aligned emerald — harmonious, never neon green)
- **Negative / Loss / Drawdown:** `#a63a2b` (muted terracotta crimson — calm institutional red)
- **Warning / Concentration Threshold:** `#9a6220` (deep amber/gold, readable on white)
- **Neutral Series (Charts):** `#5f7d76`, `#b5afa4`, `#8c6d46`

### 60–30–10 Allocation
- **60%** Calm neutral canvas (`#f7f1e8` page background, `#ffffff` clean work areas)
- **30%** Structural surfaces (`#ffffff` cards, `#e8e0d4` hairline dividers, `#26352e` / `#77766d` text)
- **10%** Brand accent (`#193d35` primary buttons/active states, `#d99a55` restrained highlight)

---

## 2. Typography System (2 + 1 Font Rule)

Avoid generic defaults (`Inter`, `Geist`, `Space Grotesk`, `Roboto`).

| Role | Font Family | Weights | Usage |
| --- | --- | --- | --- |
| **Display & Headings** | `Plus Jakarta Sans` (or `Manrope`) | `600`, `700` | Brand wordmark, page titles, section headers, KPI headline numerals (`letter-spacing: -0.02em`) |
| **Body & UI** | `DM Sans` (or `Plus Jakarta Sans`) | `400`, `500`, `600` | Body prose, navigation, labels, helper copy, buttons, dropdowns |
| **Data & Financial Tables** | `IBM Plex Mono` *(or `font-variant-numeric: tabular-nums`)* | `400`, `500` | Strictly for numeric columns, ISINs, AMFI scheme codes, NAV decimals, percentages, and exact rupee figures so decimals align vertically |

### Type Scale (Restrained & Readable)
- **Hero Headline (`h1`):** `clamp(2rem, 3.6vw, 3rem)` · line-height `1.12` · `text-wrap: balance` (never oversized marketing slogans)
- **Page Title (`h1` internal):** `1.75rem–2.25rem` (`28px–36px`) · line-height `1.2`
- **Section Heading (`h2`):** `1.25rem–1.5rem` (`20px–24px`) · line-height `1.3`
- **Card / Subsection Title (`h3`):** `1rem–1.125rem` (`16px–18px`) · line-height `1.35`
- **KPI Figure:** `1.5rem–1.875rem` (`24px–30px`) · `tabular-nums` · weight `700`
- **Body Copy:** `0.9375rem–1rem` (`15px–16px`) · line-height `1.6` · max measure `68ch`
- **Table Cell:** `0.8125rem–0.875rem` (`13px–14px`) · `tabular-nums` right-aligned for numbers
- **Metadata / Caption:** `0.75rem–0.8125rem` (`12px–13px`) · normal or sentence case (no aggressive all-caps shouting!)

---

## 3. Spacing, Layout Grid & Radii

- **Base Grid Unit:** `4px` (`0.25rem`)
- **Max Content Container:** `1240px–1280px` centered with `px-4 sm:px-6 lg:px-8`
- **Desktop Workspace Layout (Research, Calculators, Portfolio X-Ray):**
  - Left suite sidebar: `240px` fixed-width on `lg+` (`sticky top-20`) inside `#ffffff` card with `1px solid #e8e0d4`
  - Main content canvas: fluid `1fr` (`min-w-0` to prevent table/chart overflow)
  - Gap between sidebar and canvas: `24px–32px`
- **Responsive Breakpoints:**
  - `sm`: `640px` (2-column KPI grid, wider forms)
  - `md`: `768px` (desktop top nav visible, 2-column split forms)
  - `lg`: `1024px` (persistent left suite sidebar, 4-column KPI strip)
  - `xl`: `1280px` (full desktop research density)
- **Container Padding Rule:** Outer padding (`24px` desktop, `16px` mobile) is always `≥` inner gap (`16px` or `12px`).
- **Border Radius Scale (Restrained, Not Excessively Rounded):**
  - Inputs / buttons / dropdowns: `8px` (`rounded-lg`)
  - Content cards / panels / modals: `12px` (`rounded-xl`)
  - Major hero anchor block: `16px` (`rounded-2xl` max)
  - Nested inner elements follow `r_inner = max(4px, r_outer - padding)`
- **Elevation & Shadows:** Flat by default! Use `1px solid #e8e0d4` hairline border — **never** combine heavy shadows with borders, and **never** nest bordered cards inside bordered cards. Subtle popover shadow (`0 8px 24px rgba(25, 61, 53, 0.08)`) reserved strictly for open dropdown menus, autocomplete panels, and modals.

---

## 4. Component Specifications

### 4.1 Header / Top Navigation
- Height: `64px`, background `#ffffff`, bottom border `1px solid #e8e0d4`.
- Strictly 3 zones: Wordmark (`ShriNivesh`) | 5 single-line text nav links (`whitespace-nowrap shrink-0`) | 1 primary action button (`Search Funds` or `Open X-Ray`).
- Active link indicated via `2px` bottom rule in `#d99a55` or `#193d35` (no filled capsule pills on nav items).
- Mobile: Clean hamburger icon button opening full-height accessible slide-over menu (`≥44px` row heights).

### 4.2 Buttons
- **Primary:** Background `#193d35`, text `#ffffff`, `rounded-lg`, `px-4 py-2.5` (horizontal ≈ 2× vertical), hover `#122d27`, visible focus ring `ring-2 ring-[#193d35]/30 ring-offset-2`.
- **Secondary:** Background `#ffffff`, border `1px solid #e8e0d4`, text `#193d35`, hover background `#f7f1e8`.
- **Ghost / Subtle Link:** Transparent background, text `#193d35` or `#77766d`, underline on hover.
- **Destructive (Remove row / Clear portfolio):** Transparent with muted icon; text/hover in `#a63a2b`.
- **Disabled:** Reduced opacity (`0.5`), `cursor-not-allowed`, explicit helper text explaining why.

### 4.3 Form Inputs, Sliders & Filters
- **Text / Number Inputs:** Background `#f7f1e8` (subtle warm recess on `#ffffff` card) or `#ffffff` on `#f7f1e8` canvas; `1px solid #e8e0d4`, `rounded-lg`, height `40px` (`44px` mobile), `focus:border-[#193d35]` + soft focus ring.
- **Labels:** Always visible `<label>` positioned above the input (`13px`, `#26352e`, weight `500`) — never placeholder-only inputs.
- **Helper Text & Live Units:** Below currency inputs show Indian-formatted readout (e.g., `₹5,00,000 · ₹5 lakh`) in `#77766d` (`12px`).
- **Validation Errors:** Inline text in `#a63a2b` beneath the input with `aria-invalid="true"` and concise recovery hint (no `window.alert`).
- **Segmented Controls (Interactive Buttons):** Allowed for functional mode switches (`Direct` / `Regular`, `1Y` / `3Y` / `5Y` / `All`). Warm cream `#f7f1e8` track with crisp `#ffffff` active button (or `#193d35` active text).
- **Sliders:** Optional companion to numeric inputs in calculators; track `#e8e0d4`, filled `#193d35`, thumb `#193d35` with white border.

### 4.4 Cards & KPI Strips
- **Flat White Panel:** `bg-white border border-[#e8e0d4] rounded-xl p-5 lg:p-6`.
- **KPI Strip:** 4 equal columns in a full-width row below page header (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4`). Each KPI shows:
  1. Quiet label (`13px`, `#77766d`)
  2. Primary figure (`24px–28px`, `tabular-nums`, `#193d35` or semantic color)
  3. 1-line context subtitle (`12px`, `#77766d`, e.g., `Invested ₹15,00,000` or `4 of 4 funds matched`)
- **Zero-Pill Metadata Rule:** Categories, dates, plans, and source labels render as **plain unboxed text separated by `·`** (e.g., `Flexi Cap · Direct · Growth · Data as of 10 Dec 2026`). Never wrap static metadata in rounded colored badge chips or attach pill sandwiches above card titles.

### 4.5 Data Tables
- Header row: `#f7f1e8` subtle fill, `#5c5b53` `12px` medium text, bottom border `1px solid #e8e0d4`, sortable buttons with directional chevron icon (`aria-sort`).
- Body rows: height `42px–48px`, `1px solid #e8e0d4` bottom hairline only (no vertical gridlines), subtle hover `#faf7f2`.
- Alignment: Text columns left-aligned; currency, %, ratios, and counts strictly right-aligned with `tabular-nums`.
- Mobile: Wrapped in `overflow-x-auto` container with optional sticky first column (`Scheme Name`) so tables stay readable without horizontal page overflow.
- Empty & Loading States: Skeleton rows matching exact row heights; empty state explains why and gives 1 primary CTA (e.g., `"Reset filters"` or `"Add first fund"`).

### 4.6 Financial Charts (Recharts)
- **Primary Series:** `#193d35` (Forest Green), stroke width `2px`.
- **Comparison / Secondary Series:** `#d99a55` (Muted Gold), `#4a7c70` (Slate Sage), `#8c6d46` (Warm Bronze).
- **Gridlines:** Horizontal only, dashed `stroke="#e8e0d4" strokeDasharray="3 3"`. No vertical grid clutter.
- **Axes:** Clean `12px` ticks in `#77766d`, Indian currency formatting (`₹1.2 L`, `₹2.5 Cr`) via `formatCompactINR`.
- **Tooltips:** Crisp white card (`border: 1px solid #e8e0d4`, `rounded-lg`), exact formatted date + `tabular-nums` values + subtle color swatch.
- **Responsiveness:** Always inside `<ResponsiveContainer>` with explicit parent height (`h-72` / `h-80`).
- **Provenance Footer:** Every chart includes a quiet 1-line note underneath showing data source, `as-of` date, and whether values are actual historical NAVs or assumed-return illustrations.

### 4.7 Modals, Drawers & Dropdowns
- Keyboard-accessible (`Escape` closes, focus trapped inside dialogs, `ArrowUp`/`ArrowDown`/`Enter` inside fund search combobox).
- Backdrop: Soft forest-tinted scrim `bg-[#193d35]/25` (no heavy opaque blur).
- Dropdown menus: Max height `320px` with scroll, crisp `1px solid #e8e0d4` border, clear empty/no-results message.

### 4.8 Print / PDF Styles (Portfolio X-Ray Report)
- `@media print` hides header nav, sidebar, file-upload inputs, and buttons.
- Forces crisp white `#ffffff` background, preserves `#193d35` headings and `border-[#e8e0d4]` rules, avoids page breaks inside tables/charts (`break-inside: avoid`), and automatically includes date, methodology, and risk disclaimer footer.

---

## 5. Motion & Interaction Rules
- Routine hover/focus/tab transitions: `150ms–200ms` ease-out (`cubic-bezier(0.16, 1, 0.3, 1)`).
- Only animate compositor-safe properties (`transform`, `opacity`).
- Zero floating bubble backgrounds, zero parallax tilt cards, zero scroll-jacking (`lenis` removed), zero decorative pulsing dots.
- Respect `prefers-reduced-motion: reduce`.

---

## 6. Explicit Anti-Patterns (Prohibited Across ShriNivesh)
- ❌ Excessive cyan/purple/neon gradients (legacy ShriNivesh look removed).
- ❌ Glassmorphism, glowing shadows, thick `border-l-4` accent bars, or card-within-card nesting.
- ❌ Static metadata pill badges or compound header tags.
- ❌ Code-comment headings (`// 01`), fake version badges, or status telemetry tickers.
- ❌ Arbitrary single-number "Fund Health Score: 87/100" without transparent published methodology.
- ❌ Decorative pulsing green dots or unsolicited emoji prefixes.
- ❌ Blog styling/templates or promotional arrival popups.
- ❌ Inconsistent design styles between calculators, research tools, and Portfolio X-Ray.
