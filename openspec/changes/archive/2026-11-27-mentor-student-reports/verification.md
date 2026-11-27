# Verification

- Admin: npm run build passed; 27 focused tests passed (permissions/nav, read-only API and email export).
- Backend: mvnw.cmd -B -ntp -o -DskipITs verify passed, 4181 tests, 0 failures/errors, 22 skipped. External integration tests were skipped per repository pre-push command.
- Actual local Admin app with report-only mocked API: desktop 1440px + mobile 390px; course/package filters, stale results, package reset, no edit controls and editor-route denial passed; all requests read-only. This is local fixture verification, not production account evidence.
- Both OpenSpec deltas validated strictly. Production GitHub baselines checked without changes: Admin 7a12dfe, backend 9b97cb23. Local HEAD source before this change is identical to those baselines (only release documentation differs).
- No production permission/account/data mutation, push or deployment has occurred. Existing mentor credentials remain the same.

## Release gate
Await explicit push/deploy approval required by each repository CLAUDE.md. Release backend before Admin through existing CI/CD, then check a fresh mentor session/options/package results and denied management access live. Do not archive this change before release/live verification.

## Released and verified 2026-11-27

- Human directly authorized immediate publication in this chat. Existing mentor credentials were retained; no reset or privilege/account mutation was needed.
- Required backend pre-push verification passed again: 4181 tests, no failures/errors, 22 skipped. Admin mandatory pre-push TypeScript gate passed.
- Backend production commit `4577174c96d20b2f29795beadde92a9c0b5858d8`, GitHub Actions run 45971254405: build/deploy/public smoke SUCCESS.
- Admin production commit `00f8123e3a47ad06227429307ad1379bbee59d78`, GitHub Actions run 45971531262: build/deploy/public smoke SUCCESS. Public HTTP 200 serves tested bundle `/assets/index-BD6t5ErA.js`.
- Fresh real mentor login on `admin.ftes.vn` passed. Navigation opens Học thuật / Sinh viên & email. Actual ENW filtered table displays 152 active emails, including on mobile 390px; desktop 1440px verified. Course/package filter returns 101 rows all bound to requested course and package.
- Report API: access/options/students HTTP 200; no contact auto-fetch; write students 403, management user API 401, report editor subpath 403, reversed date range 400. Editor URL redirects to allowed dashboard. No JavaScript page errors. Own test session logged out and browser closed.
- Evidence: private task folder `mentor-student-reports-20261126/live-verification-20261127.json` and production desktop/mobile screenshots. Earlier helper URL/layout timing assumptions were corrected; no product change was needed. Resizing from desktop to mobile remounts the report page, so the mobile test reapplies its filters.
- Separate read-only ENW export: 152 current enrollments with enrollment timestamps; current active OPEN payroll of Mai Trọng Việt has 47 orders, all matched to SUCCESS ENW orders and 47 distinct emails, none reversed. Product fulfillment config must resolve modern course purchases alongside legacy item.course_id; counting only legacy rows yields an incomplete 8, while both flows yield 55 web buyers. No commerce/payroll/enrollment data was modified.

The pre-release gate above is historical and is satisfied by this verified release.
