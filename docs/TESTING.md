# PinIt bug-fix verification report

**Verification date:** 30 December 2026
**Input:** the supplied PinIt-upgraded(1).zip
**Original HEAD:** `806db067c60438907da1dddce0884afd42fab514` (10 existing commits)

The seven reported issues were inspected and fixed in the supplied source. No new application dependency, package-lock change, schema migration or remote Git push was needed. All tests ran against disposable local PostgreSQL databases, never a live user database.

## Results

| Check | Result |
|---|---|
| Backend clean lockfile installation | PASS — npm ci, exit 0, 162 packages |
| Frontend clean lockfile installation | PASS — npm ci, exit 0, 155 packages |
| Backend startup and /api/health | PASS — HTTP 200, PinIt is up |
| Existing API workflow with new regression assertions | PASS — 117 HTTP status checks and data/authorization assertions |
| Reverse-proxy regression | PASS — 3 additional signup requests and rate-limit assertions |
| Production frontend build | PASS — Vite 8.4.6, 1,613 modules transformed |
| Original owner/student browser workflow | PASS |
| Original invitation/account security/workspace settings browser workflow | PASS |
| New browser regression workflow | PASS |
| Backend npm audit (including development dependencies) | PASS — 0 known vulnerabilities |
| Frontend npm audit (including development dependencies) | PASS — 0 known vulnerabilities |
| Direct-server proxy default and invalid config | PASS — disabled by default; negative value rejected |

Final API runner: 2 tests passed, 0 failed; 117 workflow checks plus 3 separate proxy signup checks. Final Playwright runner: 3 tests passed, 0 failed in approximately 1.3 minutes. The browser suite was run twice successfully; the final run used a newly created disposable test database.

## Issue-by-issue verification

| Reported issue | Fix | Verification |
|---|---|---|
| 1. Detail/reminder dialogs disappear | Workspace and Saved show the loading state only when the query/page changes or before the first response. Actions, Socket.IO events and polling update the existing keyed cards. Late responses from obsolete data requests are ignored. Transient errors are displayed without tearing down available cards. Workspace navigation resets the board via its route key. | Real Chromium browser: opened an unread notice in each view, confirmed the read flag changed and detail dialog remained visible. Kept two reminder dialogs open while another account published a notice, then waited for the actual 30-second poll in each view. The dialogs stayed visible and both prefilled and user-edited values were retained. |
| 2. Oversized upload returns 500 | Multer's file-size error returns HTTP 413 and a clear 5 MB message. Other Multer errors return HTTP 400. | Real API multipart request exceeded 5 MB and returned 413 with the expected message, not a generic 500. Existing valid PDF upload/download, invalid file type and access-control checks still passed. |
| 3. Unicode filenames are garbled | Decode UTF-8 multipart filename bytes received as Latin-1; preserve already-decoded Unicode and invalid UTF-8 fallback. | Uploaded `परीक्षा.pdf`, asserted the exact response and persisted attachment name, downloaded the file and checked filename in Content-Disposition and original bytes. ASCII filename remained unchanged. |
| 4. Scheduled notices cannot be rescheduled | Show the existing date in the edit dialog for unpublished notices, save the new date, validate expiry against the effective publication time, and lock the notice row during updates to coordinate with the scheduler. Clearing a pending schedule publishes immediately. Published notices cannot be rescheduled. | Browser edited a scheduled notice, checked the PATCH response and stored date, reopened editor and checked the new date. API verified the stored date, invalid expiry rejection, nonpublication one millisecond before the new date, publication at the new date, and one notification across repeated scheduler runs. The test advances the scheduler's clock argument rather than overwriting the saved date. Immediate publication and attempts to reschedule a published notice were also checked. |
| 5. Past deadlines prefill invalid reminder dates | Calculate the date when opening the dialog. Use a sufficiently future deadline or default to one hour from now. | Real browser opened reminders for a notice with a past deadline and a notice without a deadline. Both defaults were future dates. Submitted the former unchanged and verified HTTP 201. Existing future-deadline reminder workflow passed. |
| 6. Duplicate membership and publisher requests show vague error | Use find-or-create under existing unique indexes and return specific HTTP 409 conflict messages. | API asserted both the 409 status and distinct messages: already a workspace member; already a pending publisher request. Existing membership count, approval and rejection tests still passed. |
| 7. Reverse proxy rate-limit risk | Add opt-in `TRUST_PROXY_HOPS` configuration, defaulting to disabled; validate nonnegative integer. Document secure deployment topology and header sanitization. | Configured one trusted hop locally. Two signup attempts from one forwarded IP had remaining quotas 19 then 18; a different forwarded IP started at 19 independently. Separate startup checks confirmed default trust disabled and negative value rejected. No external hosting topology was assumed or tested. |

## Existing functionality retained

The original API workflow still covers authentication, invalid input, duplicate accounts, membership and ownership, authorization, notice CRUD, search/categories/tags, attachments, bookmarks, read receipts/counts, publisher requests, role changes, notifications, reminders, scheduled publishing, expiration, invitation rotation, leaving/removal, audit logs, password change, logout and repeat migration. It also checks actual Socket.IO event delivery.

The two original browser workflows were left intact and passed: account and workspace creation, joining, publisher approval, notice creation/editing, attachment, search, bookmarking, read action, reminders, notifications, profile, dark mode, mobile navigation, invitation links, settings, password change, ownership transfer and deletion.

## Environment and reproducibility

- Node.js 24.24.0, npm 11.21.3, PostgreSQL 19.0, headless Chromium 158.0.8127.0, Vite 8.4.6.
- The application was built and tested using installed dependencies from an earlier local copy whose lockfiles exactly matched this ZIP. A fresh offline install initially failed because tarballs were not cached; subsequent separate online clean installations of both identical lockfiles passed. No dependency versions were changed.
- The system Chromium launcher pointed to a missing binary; the first browser launch failed before test code ran. A local headless Chromium executable enabled both successful full reruns. This was an environment issue, not counted as an application test pass.
- Run `npm test` in backend with DATABASE_URL ending in _test and a local test JWT_SECRET; run `npm run build` in frontend; start backend with the disposable development database; then run `npm run test:e2e` from frontend. See README for exact setup, proxy options and browser executable override.
- Run `npm audit` separately in both directories to repeat the vulnerability checks.

## Remaining limitations and decisions

- The default reminder fallback is one hour; clearing a pending schedule publishes immediately. These are chosen behaviors documented in README, not user-supplied specifications.
- A dialog remains open while its notice remains in the displayed list. Deleting, expiring, filtering out or paging away from that notice can still close it, as expected. Notice cards are not forced to remain on a page after they leave the current result set.
- New uploads get corrected filename handling. Existing already-garbled filenames were not silently migrated.
- Proxy trust must be configured for the deployment's actual topology. Direct access should be blocked when forwarding headers are trusted. No real hosting platform, proxy chain or live deployment was tested.
- Browser checks were headless Chromium, not Firefox, Safari or physical phones. The original mobile navigation workflow passed; new standalone mobile layout/overflow testing was not performed.
- No heavy load, formal penetration test, live GitHub CI, or fresh legacy-database upgrade test was performed. The API workflow did test repeat migration on the disposable database.
- Audits found zero known vulnerabilities at verification time; this does not establish perfect security.
- Vite warns that the existing main bundle is about 610 kB minified (186 kB gzip), exceeding its 500 kB warning threshold. Clean backend install reported a deprecated transitive dottie package. Neither blocked tests.
- Full original Git history is retained; no commit was pushed. The ZIP contains source, lockfiles, documentation, tests and Git metadata; node_modules, local environment secrets, databases, build caches and test output directories are intentionally excluded.
