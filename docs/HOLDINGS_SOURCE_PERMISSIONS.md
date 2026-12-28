# Holdings Source Permissions & Licensing Review

**Last Verified:** 2026-12-14  
**Scope:** Distinction between reference repository code license, AMC website terms of use, `robots.txt` directives, and factual disclosure republication.

---

## 1. Core Legal & Operational Distinctions

1. **Code License ≠ Data Rights:**  
   `Garuda8887/aerie-data` is distributed under the **MIT License** (Copyright © 2026 Dekrypt Security). As its own `LICENSE` and `README.md` explicitly note, the MIT license covers only the software code — **not** the underlying portfolio JSON datasets, which remain subject to each AMC's own website terms.
2. **Public Disclosure ≠ Automated Retrieval Permission:**  
   SEBI requires Indian AMCs to publish monthly scheme portfolio disclosures. That public availability allows investors to read and download them directly, **but** does not automatically grant third-party platforms consent for automated scraping or commercial republication.
3. **Zero Evasion Policy:**  
   ShriNivesh never bypasses bot protection, authentication walls, CAPTCHAs, HTTP `403`, HTTP `429`, or `robots.txt` disallow rules. Proxies, spoofed browser fingerprints, and retry loops against blocks are strictly prohibited.
4. **Source Attribution & Takedown Readiness:**  
   Every generated scheme JSON preserves both the official AMC disclosure page URL (`source.page`) and the exact original workbook URL (`source.file`), along with retrieval timestamp (`source.retrievedAt`). Any AMC may request immediate removal by updating its status in `src/server/holdings/amc-registry.ts` to `DISABLED` and removing its folder under `data/holdings/amcs/<amcId>/`.

---

## 2. Live Verification Results (2026-12-14)

Live `robots.txt` checks were performed politely using identifying User-Agent `ShriNivesh-Research/1.0 (+https://www.shrinivesh.com; mutual fund disclosure audit)`:

| AMC | `robots.txt` HTTP Status | `robots.txt` Summary | Website Terms Summary | Fetch Classification |
|---|---|---|---|---|
| **SBI Mutual Fund** | `200 OK` | `Allow: /`. Disallows `/*.xlsx?*` and `/*?*` (query strings like `?sfvrsn=...`). Bare `.xlsx` paths are allowed. | Public disclosure disclaimer contains no automated-retrieval or redistribution prohibition (per Aerie audit; courtesy written notice recommended). | **`APPROVED`** |
| **PPFAS Mutual Fund** | `200 OK` | Does not disallow `/downloads/portfolio-disclosure/`. | Terms restrict use to personal, non-commercial use and forbid aggregating/copying/reusing without written consent. | **`PERMISSION_REQUIRED`** |
| **HDFC Mutual Fund** | `403 Forbidden` | Blocked by Akamai CDN to automated scripts. | Not bypassed. | **`MANUAL_ONLY`** |
| **Edelweiss Mutual Fund** | `403 Forbidden` | Blocked by Akamai CDN to automated scripts. | Not bypassed. | **`MANUAL_ONLY`** |
| **Nippon India Mutual Fund** | Timeout / Unreachable | Previously documented as `Disallow: /`. | Not bypassed. | **`DISABLED`** |
| **Aditya Birla Sun Life MF** | `200 OK` | Allows public paths. | Terms explicitly prohibit robots, spiders, and systematic retrieval to compile databases without written consent. | **`PERMISSION_REQUIRED`** |
| **DSP Mutual Fund** | `200 OK` | Allows public pages; restricts transaction/admin paths. | Formal terms & disclosure redistribution confirmation pending. | **`PERMISSION_REQUIRED`** |
| **Canara Robeco MF** | `200 OK` (S3/CF) | No broad disallow; previously 403 on file endpoints. | Terms & stable URL pattern unverified. | **`MANUAL_ONLY`** |
| **ICICI Prudential MF** | `200 OK` | `Disallow:` (empty). | Stable direct monthly URL & terms review pending. | **`PERMISSION_REQUIRED`** |
| **Kotak Mutual Fund** | `200 OK` | Disallows `/kotakmf/reportupload/download/` (report upload path). | Files served via dynamic UI / AJAX; no approved direct URL. | **`MANUAL_ONLY`** |
| **Axis Mutual Fund** | `200 OK` | `Allow: /` (blocks `/cms/`). | Dynamic listing; terms & direct URL review pending. | **`MANUAL_ONLY`** |
| **UTI Mutual Fund** | `200 OK` | `Allow: /` (blocks `/search`, `/home/`, auth flows). | Dynamic JS listing; terms & direct URL review pending. | **`MANUAL_ONLY`** |
| **Mirae Asset MF** | `200 OK` | Lists specific crawler blocks only. | Dynamic JS listing; terms & direct URL review pending. | **`MANUAL_ONLY`** |
| **Tata Mutual Fund** | `200 OK` | `Allow: /`. | Dynamic listing; terms & direct URL review pending. | **`MANUAL_ONLY`** |

---

## 3. Code-Level Safeguards

- `src/server/holdings/amc-registry.ts` assigns an explicit `status` field (`APPROVED`, `PERMISSION_REQUIRED`, `MANUAL_ONLY`, `DISABLED`) to every AMC.
- `src/server/holdings/amc-fetcher.ts` refuses to issue any HTTP request unless `amc.status === 'APPROVED'` **and** the resolved URL is `https://` matching an exact host allowlist (`allowedHosts`).
- Redirect targets are re-validated against `allowedHosts` before following (with `redirect: 'manual'`).
- HTTP `403` and `429` immediately halt fetching for that AMC, record `blocked`, and never trigger retries.
- Request timeouts (`20s`), response byte caps (`25 MB`), and polite inter-request delays (`2,000 ms`) are enforced on every fetch.

---

## 4. Permission Request Process

Before moving any AMC from `PERMISSION_REQUIRED` to `APPROVED`:
1. Contact the AMC's compliance / investor relations team using the real company email address and signatory.
2. Specify exact factual fields extracted (scheme name, `asOf` date, ISIN, instrument name, industry/rating, % of NAV, disclosed quantity/market value), update cadence (once monthly), identifying User-Agent, and takedown SLA.
3. Archive written approval before flipping `status` to `'APPROVED'` in `src/server/holdings/amc-registry.ts`.
4. Never fabricate or assume implied consent.
