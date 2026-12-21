# SalesMatrix release tracker

Updated 2026-12-18. PR [#1](https://github.com/awaismumtaz1406/SalesMatrix/pull/1) remains draft.

Previously recorded milestones 1–5: audit, feature branch, financial correctness, executive overview, regression tests. Push CI for authentication commit `eeb27a9` succeeded ([run 50188744101](https://github.com/awaismumtaz1406/SalesMatrix/actions/runs/50188744101)).

- [ ] 6. Finish consistent accessible light UI and browser review.
- [ ] 7. Advanced analytics: leading-segment quick drilldowns added in `501a4ba`; verify keyboard and filter behavior. Chart cross-filtering, what-if, CSV mapping and forecasting require verification.
- [ ] 8. Verify backend authorization, input validation and Vercel API routing.
- [ ] 9. Verify CI, build, accessibility and functional smoke tests at final head.
- [ ] 10. Merge only after release gates pass.
- [ ] 11. Verify production deployment commit, readiness and smoke tests.

New drilldown commit has not yet been tested. No production release is claimed. Do not bypass failing checks or expose secrets.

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
