# SalesMatrix release tracker

Updated 2026-12-21. PR [#1](https://github.com/awaismumtaz1406/SalesMatrix/pull/1) merged into main at `61c61778`; the existing production alias [sales-matrix-pi.vercel.app](https://sales-matrix-pi.vercel.app/) serves the release.

| Milestone | Status |
| --- | --- |
| 1. Repository audit | Complete |
| 2. Feature branch and PR | Complete |
| 3. Financial correctness | Complete; regression-tested |
| 4. Executive overview | Complete |
| 5. Regression suite | Complete |
| 6. Redesigned dashboard UI | Complete; desktop and mobile browser smoke passed; not a full WCAG audit |
| 7. Advanced analytics | Complete; shared filters, drilldowns, what-if, CSV mapping, baseline forecast with backtest |
| 8. Backend security and API routing | Core implementation complete; distributed quotas and real authenticated integration verification remain follow-ups |
| 9. QA and CI | Core checks complete; authenticated end-to-end QA remains unverified |
| 10. Merge | Complete |
| 11. Production deploy | Complete; existing alias and API smoke verified |

## Release evidence (2026-12-21)

- Feature head `69545501`, [CI run 50697961829](https://github.com/awaismumtaz1406/SalesMatrix/actions/runs/50697961829): lint, all regression tests, production build and Chromium smoke passed.
- Preview homepage and API health: HTTP 200.
- Merged commit `61c61778`, [main CI run 50853154552](https://github.com/awaismumtaz1406/SalesMatrix/actions/runs/50853154552): success.
- Vercel production deployment `dpl_6wXzTRcFHR51inHPnYHRpcjEMjrh` READY; existing domain resolved to the merged commit. Homepage HTTP 200, /api/health HTTP 200 JSON. Error/fatal runtime log query returned no records in the 30-minute window.
- Supabase and Gemini variable names are configured for Production and Preview. No secret values retrieved or exposed. Actual sign-in, private dashboard persistence and authenticated Gemini generation have not been validated with a real test account.
- Do not reopen or change the merged feature branch. Any follow-up fixes should begin from main on a new feature branch and pass CI. Do not claim comprehensive security/accessibility audits or distributed rate limiting without evidence.

## Historical development notes

## 2026-12-19 security verification

- Product payload and canonical reference image validation implemented; push CI at `e24ff95` passed ([run 50355885876](https://github.com/awaismumtaz1406/SalesMatrix/actions/runs/50355885876)).
- `2e5a0d1` moves AI client initialization after reference image validation so invalid images return 400 even when Gemini configuration is missing. New CI and dedicated endpoint tests remain pending.
- Distributed rate limiting, browser QA and remaining analytics release gates remain open. Vercel production is READY at `15ba4b3`, not the feature branch.

## 2026-12-19 release candidate

- Vercel preview `0c50ebb` was READY but /api/health returned 500 with ERR_MODULE_NOT_FOUND. Commit `980a164` fixed the emitted ESM path; its push CI passed (run 50475972855) and its preview /api/health returned 200 JSON with no-store.
- Added a transparent next-month baseline with walk-forward MAE, one shared dashboard filter scope, validated CSV column mapping and preview, financial CSV round-trip preserving operating expenses, and API route regression tests. Final CI and preview verification are required before merge.
- Distributed rate limiting remains an infrastructure limitation; per-instance API limits and Supabase Bearer verification are implemented.

## 2026-12-19 browser release gate

- Push CI run [50476278020](https://github.com/awaismumtaz1406/SalesMatrix/actions/runs/50476278020) succeeded for `989e2a8`; matching Vercel preview is READY.
- `8909de1` fixes light navigation contrast and exposes selected view to assistive technology.
- `1e96304` adds Chromium smoke coverage for all nine views, keyboard selection, empty search/reset, what-if controls and mobile rendering. `3952d59` runs it against the built app in CI. Browser results are pending; this is not a full WCAG audit or authenticated workflow test.
- Distributed quotas, authenticated workflow QA, merge and production verification remain open.

## 2026-12-20 CI diagnosis

- Run [50515278899](https://github.com/awaismumtaz1406/SalesMatrix/actions/runs/50515278899) passed type checks, all 13 regression tests and production build. Chromium never launched: Playwright 1.51.1 rejected Ubuntu 26.04 during dependency installation.
- `db8a6d1` pins Ubuntu 24.04, a supported runner for the pinned Playwright version. No test assertions or release gates removed. New CI must pass before merge.

## 2026-12-20 browser gate results

- Push CI [50527035683](https://github.com/awaismumtaz1406/SalesMatrix/actions/runs/50527035683) succeeded at `81d4f73`, including Chromium smoke, lint, regression tests and build. Matching Vercel preview is READY.
- `6dfa62e` extends browser assertions to the skip-navigation target and main landmark; new CI pending. This is not a comprehensive accessibility audit.
- Authenticated workflow QA and distributed quotas remain open; no merge or production verification claimed.

## 2026-12-20 API abuse regression

- Push CI [50533312760](https://github.com/awaismumtaz1406/SalesMatrix/actions/runs/50533312760) passed at `46429d2`, including the new skip-navigation and main-landmark assertions. Matching Vercel preview is READY.
- `0058fff` adds regression assertions for the 20-request local abuse window, HTTP 429, Retry-After and continued health endpoint availability. New CI pending; this does not implement distributed quotas or verify real authenticated sessions.
- PR remains draft; production unchanged.

## 2026-12-20 latest browser verification

- Push CI [50641088597](https://github.com/awaismumtaz1406/SalesMatrix/actions/runs/50641088597) completed successfully at `50001b7`, which asserts skip-link keyboard focus transfer, regional drilldown/reset, mobile document overflow and nine-view navigation.
- This is browser smoke coverage, not a full accessibility audit. Distributed quotas and real authenticated workflow QA remain open. PR #1 remains draft; production has not been released from this branch.

## 2026-12-21 mobile keyboard gate

- Push CI [50679075626](https://github.com/awaismumtaz1406/SalesMatrix/actions/runs/50679075626) succeeded at `d5202f5`; matching Vercel preview is READY (`sales-matrix-emx3dd2go-awais-mumtaz.vercel.app`).
- `450c1f4` adds mobile viewport keyboard navigation and single-selection assertions. New CI pending; preview readiness is not production smoke verification.
- Distributed quotas, authenticated workflow QA and comprehensive accessibility verification remain open. PR stays draft.

## 2026-12-22 accessibility release verification

- PR [#2](https://github.com/awaismumtaz1406/SalesMatrix/pull/2) merged at `38baeb83f2a25e232cfb654606a7f3102701569d`. Post-merge [CI run 50940566249](https://github.com/awaismumtaz1406/SalesMatrix/actions/runs/50940566249) succeeded.
- Production deployment `dpl_BRxuqXS8d6uDGadBqJm3FhcyQPXM` READY, existing alias resolves to that exact merge commit. Fresh homepage and /api/health checks both HTTP 200 on December 22; health JSON status ok. Sequential keyboard navigation regression is released.
- Remaining: real authorized test account for sign-in, CSV persistence, saved dashboards and Gemini; comprehensive accessibility QA; shared atomic quota store. Vercel WAF counters are regional (https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting), not a strict global quota. No protection or infrastructure changes made. Overall 9/11 fully verified.
