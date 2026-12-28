# AMC Fetch Registry

**Source of Truth in Code:** `src/server/holdings/amc-registry.ts`  
**Last Reviewed:** 2026-12-14

Only AMCs with `status: "APPROVED"` are eligible for automated remote fetching by `npm run holdings:fetch`. All other AMCs are intentionally excluded from automated HTTP requests.

| AMC ID | AMC Name | Official Disclosure Page | Status | `robots.txt` | Terms Review | Workbook Type | Discovery Strategy |
|---|---|---|---|---|---|---|---|
| `sbi` | SBI Mutual Fund | `https://www.sbimf.com/portfolios` | **`APPROVED`** | `allowed` (bare `.xlsx`, no `?sfvrsn=...`) | `reviewed_no_ban` | `consolidated` | Direct monthly bare URL template |
| `ppfas` | PPFAS Mutual Fund | `https://amc.ppfas.com/downloads/portfolio-disclosure/` | **`PERMISSION_REQUIRED`** | `allowed` | `restricts_redistribution` | `per_scheme` | Direct scheme URL template (disabled pending consent) |
| `hdfc` | HDFC Mutual Fund | `https://www.hdfcfund.com/statutory-disclosure/portfolio/monthly-portfolio` | **`MANUAL_ONLY`** | `blocked_403` | `unverified` | `unknown` | Manual official download only |
| `icici-prudential` | ICICI Prudential Mutual Fund | `https://www.icicipruamc.com/news-and-media/downloads` | **`PERMISSION_REQUIRED`** | `allowed` | `pending_review` | `unknown` | Dynamic discovery / pending approval |
| `nippon-india` | Nippon India Mutual Fund | `https://mf.nipponindiaim.com/investor-service/downloads/factsheet-portfolio-and-other-disclosures` | **`DISABLED`** | `disallowed_or_timeout` | `unverified` | `unknown` | Excluded |
| `kotak-mahindra` | Kotak Mutual Fund | `https://www.kotakmf.com/Information/forms-and-downloads` | **`MANUAL_ONLY`** | `partial_disallow` | `unverified` | `unknown` | JS/AJAX form download only |
| `axis` | Axis Mutual Fund | `https://www.axismf.com/statutory-disclosures` | **`MANUAL_ONLY`** | `allowed` | `pending_review` | `unknown` | Dynamic UI listing |
| `uti` | UTI Mutual Fund | `https://www.utimf.com/downloads/scheme-portfolios` | **`MANUAL_ONLY`** | `allowed` | `pending_review` | `unknown` | Dynamic JS listing |
| `mirae-asset` | Mirae Asset Mutual Fund | `https://www.miraeassetmf.co.in/downloads/portfolio` | **`MANUAL_ONLY`** | `partial_disallow` | `pending_review` | `unknown` | Dynamic JS listing |
| `dsp` | DSP Mutual Fund | `https://www.dspim.com/mandatory-disclosures/portfolio-disclosures` | **`PERMISSION_REQUIRED`** | `allowed` | `pending_review` | `unknown` | Pending terms & URL verification |
| `aditya-birla-sun-life` | Aditya Birla Sun Life Mutual Fund | `https://mutualfund.adityabirlacapital.com/forms-and-downloads/portfolio` | **`PERMISSION_REQUIRED`** | `allowed` | `bans_automated_retrieval` | `unknown` | Manual upload only until consent |
| `tata` | Tata Mutual Fund | `https://www.tatamutualfund.com/information-documents` | **`MANUAL_ONLY`** | `allowed` | `pending_review` | `unknown` | Dynamic UI listing |
| `canara-robeco` | Canara Robeco Mutual Fund | `https://www.canararobeco.com/forms-downloads/portfolio-details` | **`MANUAL_ONLY`** | `allowed` | `unverified` | `unknown` | Previously 403 on file endpoints |
| `edelweiss` | Edelweiss Mutual Fund | `https://www.edelweissmf.com/downloads/portfolio-disclosures` | **`MANUAL_ONLY`** | `blocked_403` | `unverified` | `unknown` | Manual official download only |

## Notes on Adding Future Approved AMCs

1. Verify `robots.txt` allows the exact file download path.
2. Read the AMC website's terms & disclaimer; obtain written permission where automated retrieval or redistribution is restricted.
3. Verify at least one real sample workbook fixture and add unit tests in `src/server/holdings/holdings.test.ts`.
4. Set `allowedHosts` strictly to the AMC's official HTTPS hostname(s).
5. Change `status` to `APPROVED` only after steps 1–4 pass.
