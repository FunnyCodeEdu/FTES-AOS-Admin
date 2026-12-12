# Verification — 2026-12-11

## Implementation and release state
- Backend/Web/Admin implemented on isolated `codex/course-installments-consultation` worktrees.
- Production deployment NOT performed; no production data/orders/permissions changed, no external messages sent.
- OpenSpec deployment task remains open. New explicit release approval is required by each repository CLAUDE.md.

## Backend
- `mvn -B -ntp -o -DskipITs verify`: BUILD SUCCESS; 4204 tests, 0 failures, 0 errors, 22 conditional skips.
- Infrastructure `*IT` suite was not run (`skipITs`); this is not a claim of full production integration.
- InstallmentPersistenceTest: 7 cases ran against an isolated local PostgreSQL 17 database, with the actual V418 migration, real plan row locks/unique constraints, synthetic data and mocked external/course/order/payment adapters. Checks include simultaneous plan/QR/collection calls, exact amounts, owner restrictions, due dates, refund/replacement and legacy short-code overlap in bank memos.
- Financial content cap is checked after stale FULL caches; direct paid content/challenge entitlement cannot rely on client UI. Manager bypass, free content, 40/70/100 progression and fail-closed errors tested.
- Spring wiring succeeds with circular references disabled. Admin permission tests and architecture/audit/JWT-chain guards passed.
- Owned local PostgreSQL was stopped after testing; no existing database instance was changed.

## Web and Admin
- Web: `npm run build` (Turbopack) passed; 35 tests passed (installment checkout, authentication/account switch, consultation auto-open/dismissal/adviser requests/history, existing course purchase and mascot behavior).
- Admin: `npm run build` (`tsc -b && vite build`) passed; 16 tests passed (debt route permissions, mentor isolation, collection request and exact order-cache invalidation).
- Browser: real local production Web build with synthetic API responses; desktop 1440×1000 and mobile 390×844. Auto greeting, dismissal, card/chat viewport fit and phone validation before checkout passed. No real payment or staff request was submitted. This is not production E2E acceptance.

## Security review
- Parameterized SQL; server-priced tuition; owner-only plan access; exact GET-only public offer chain; commerce read/manage split; existing support permission for adviser responses.
- Phone/email excluded from activity events. Financial writes serialized and auditable; creating a QR never counts as a successful collection.
- Old full-payment paths, finite-stock products, unrelated repositories and production services are preserved. Bank memo matching prefers the longer actual installment code over a contained legacy short code, with a real PostgreSQL regression test.
- Rollback must retain financial caps once any real installment deposit exists; see Backend docs/COURSE-INSTALLMENTS.md.

## Release approval — 2026-12-12
Direct human approval received for installments + FrosTES chat on backend/web/admin. Earlier pending-approval statements above record the historical development state. Pre-release remote production heads match the tested baselines. Release proceeds backend first, then admin/web; production checks will be recorded separately. No real payment, enrollment or staff message is created by release validation.
