# Changelog

All notable changes to WhiteBank Lending are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## Versioning policy

- One version for the whole product (API and web together), shown as `MAJOR.MINOR.PATCH`.
- While the product is pre-1.0 (demo and pilot), a **minor** bump marks new flows, roles, screens or API endpoints, or
  any database migration; a **patch** bump marks fixes with no new features and no migration.
- **1.0.0** is the first release used by a real bank tenant. After that, a **major** bump marks a breaking API change
  or a migration that cannot run without downtime.
- Every merged change adds a line under **Unreleased**. Releasing moves those lines under a new version heading with
  the date, and the release is tagged `vX.Y.Z` on `main` after merge.
- Rule set versions (`PL-RS-n`), the engine version and migration names are versioned separately. This
  changelog notes when they change because they affect decisions and replay.

## [Unreleased]

## [0.2.0] - 2026-12-01

Restores flows F3 to F8 and the Reports on top of the 0.1.0 required slice (OpenSpec change `restore-full-scope`).
A minor bump under the policy above: new flows, roles, screens and a migration. Tag `v0.2.0` on `main` after merge.

### Changed
- Staff roles now match the PRD 4.1 rows in scope: the separate loan operations supervisor role is removed. Marco
  Bautista, Ella Reyes and Lorna Pineda are all loan operations; any of them confirms or retries a booking another one
  prepared, and the maker still gets `403 MAKER_CHECKER` (API and database). `403 CHECKER_NOT_SUPERVISOR` is gone.
  Old history rows with the removed role read "Loan operations". OpenSpec change `merge-loan-ops-roles`.
- A decision's case activity row is logged under the outcome after routing (`DECISION_REFER` when the kill switch
  sends a case to a person), and replay also re-derives the routing.

### Fixed
- A browser tab still signed in under the removed supervisor role goes back to sign-in instead of crashing the back
  office (the stored session is checked against the known roles).

### Added
- Product version 0.2.0 in every `package.json` and in `APP_VERSION`.
- Restored flows from the PRD excerpt (OpenSpec change `restore-full-scope`), on top of F1, F2 and the failure case:
  F3 branch-assisted capture (ID and payslip scan, income choice before submit), F4 partner intake (spreadsheet and
  email bundle, `/intake`), F5 home loan with collateral, appraisal, LTV check, three-vote credit committee
  (`/committee`), lien, insurance and conditions, amortizing schedule and payout to the developer account, F6 AML
  escalations, borrower decline notices and the audit log (`/aml`, `/audit`), F7 collections (delinquency feed,
  collector queue, fair collection rules, promises, restructures, write-offs and recoveries, demo clock;
  `/collections/*`, `/loans/[no]`), F8 rule set governance (drafts, harness, four-eyes publish, automation mode and
  kill switch; `/decisioning`), and the five read-only reports LND-RPT-001 to 005 (`/reports/*`).
- Roles Compliance, Credit risk, Tenant admin and Collections, each with its own Home and sidebar, and a third
  approver for the committee. New demo users: Ben Castro, Diane Yu, Celia Ortiz, Leo Santiago, Jun Ramos.
- Simulated services `ocr`, `appraisal`, `delinquency_feed` and `core_servicing`, each with outage and timeout, and
  the AML escalation export on `kyc_aml`.
- Migration `RestoreFullScope` after `ApplicantNameParts` (an existing database migrates forward). Engine version
  `engine-1.2.0`; rule set `HL-RS-1` for the home loan.
- The restored flows follow the single loan operations role: Marco Bautista, Ella Reyes and Lorna Pineda record the
  lien, insurance and conditions of a home loan and any of them confirms a booking another one prepared. Every staff
  role, the four restored roles included, may still change a simulator mode and sees the Simulated services link.

## [0.1.0] - 2026-11-30

First versioned release: the required slice (F1, F2 and the failure case with five roles), everything on `main` from
PRs #1 to #16 plus the release PR that closes OpenSpec change `hide-panel-during-confirm`. Tag `v0.1.0` on `main`
after merge. Flows F3 to F8 and the Reports came back in 0.2.0.

### Added
- Product version 0.1.0 in every `package.json`, one constant `APP_VERSION` in `packages/shared/src/version.ts`
  (a unit test keeps it equal to every `package.json`), shown by `GET /api/health` (`version`) and as a pill at the
  foot of the back office sidebar, under the sign-in form and in the landing page footer.
- Loan operations supervisor as the booking checker (OpenSpec change `add-loan-ops-supervisor-checker`, PRD 4.1):
  only `LOAN_OPS_SUPERVISOR` confirms or retries a booking (`403 CHECKER_NOT_SUPERVISOR`, audited); maker-checker is
  checked first. A second supervisor, Lorna Pineda, confirms a booking Ella Reyes prepared.
- KYC and AML screening as a simulated service behind its own port (OpenSpec change `add-kyc-aml-screening`): toggle
  `kyc_aml` with outage and timeout. Sanctions now come from the screening, not the applicant row; a failed screening
  sends the case to manual review (`RF_KYC_UNAVAILABLE`), and identity not verified refers it (`RF_KYC_IDENTITY`).
  Engine `engine-1.1.0`; rule set unchanged.
- Per-IP rate limiting on every API route and a stricter limit on sign-in (OpenSpec change `adopt-reference-stack`,
  ADR-003). Over the limit the API answers `429 RATE_LIMITED` with `retryAfterSeconds` and `Retry-After`; the UI shows
  "Too many attempts". Limits come from `THROTTLE_TTL_MS`, `THROTTLE_LIMIT`, `THROTTLE_LOGIN_LIMIT`; `TRUST_PROXY` stays
  0. No migration.
- ESLint 9 in every app and package; `pnpm lint` runs ESLint and `tsc --noEmit`. Package boundaries, decision engine
  purity and complexity warnings are lint rules (ADR-004, OpenSpec change `enforce-code-standards`).
- Every staff form on react-hook-form and Zod (OpenSpec change `adopt-reference-stack`): an invalid form never calls
  the API, and a failed submit scrolls to and focuses the first error. Raw `button`, `input`, `select` and `textarea`
  are blocked by lint in the apps.
- CI for affected packages (`.github/workflows/ci.yml`).
- Container images for the API and back office, `docker-compose.prod.yml` and a Render Blueprint
  (`render.yaml`) as the dev deployment host.
- Staff and customer UI revamp (OpenSpec change `revamp-ui`): public landing page (`apps/web`, :3003); Home per role;
  a search box (`GET /applications?q=`) and stage filter on every case list, kept in the address; the new application
  as a stepper (Customer, Loan request, Preview) with the three consents in the submit confirmation; case detail
  tabs. Migration `ApplicantNameParts` (first, middle and last name on applicants).
- Light and dark themes with one set of design tokens, and a production polish of the staff UI (OpenSpec change
  `polish-ui-production`).
- Confirmations open as a modal over the action panel (OpenSpec change `confirm-over-panel`), and a result modal
  shows the outcome after every confirmed case action.
- Bank-style split sign-in screen.
- Searchable customer list on the new application form (OpenSpec change `searchable-customer-picker`); the form
  starts on the picked customer's seeded amount, tenor and purpose.
- Case lists show 10 rows per page, with the page kept in the address (OpenSpec change `table-paging`).
- Demo case set across the lifecycle: `pnpm --filter @whitebank/api seed -- --reset --demo-cases` (17 cases, made
  through the real API).
- Spec for the application API (`openspec/specs/loan-application`) with one e2e test per Scenario.
- `/defense-prep` Claude skill for Demo Day practice. Tooling only; no app behavior changed.
- Demo accounts dialog on sign-in that fills the email and the shared test password, and scenario hints in the new
  application customer list (OpenSpec change `restore-demo-shortcuts`, PR #3). `GET /api/auth/demo-users` still
  answers 404.
- Back office waits for a sleeping API: "Please wait, connecting to the server..." with a health check every 3 s, then
  "Cannot reach the server" with a retry after about 90 s; the landing page is not gated (OpenSpec change
  `backoffice-api-wake-gate`, PR #6).

### Changed
- Monorepo split into apps and packages (ADR-002, OpenSpec change `restructure-monorepo`): staff screens in
  `apps/backoffice` (:3000), simulator toggles in `apps/admin` (:3002), API code in `packages/base`, `decision`,
  `shared`, `contracts`, `core`, `fixtures`, shared web code in `packages/ui`. The API accepts the web origins in
  `WEB_ORIGINS`.
- Demo data aligned with the test workbook: approver Miguel Torres (PHP 150,000); applicants CUST-001 to CUST-016 with workbook amounts and purposes. Rule set PL-RS-2 stays active.
- Back office and admin components are built on shadcn/ui (Radix) behind the `@whitebank/ui` exports (ADR-003 R5).
- The duplicate check controls are gone from the staff UI. The duplicate rule stays in the API (booking e2e tests)
  and is shown with a second confirm request in Postman.
- The engine's suggested amount is rounded down through `roundDownToStep` in `money.ts` (ADR-001 R4: all money
  rounding in one place). Same results; decision tests unchanged.
- README rewritten for the required slice: flows, roles and demo users, run and test steps, simulated services.
- Specs synced with the code by direct edit (John, 29 Nov 2026, no OpenSpec change): eight specs in
  `openspec/specs/` no longer describe the admin console, the Demo users shortcut or demo outcomes in the customer
  list (the demo shortcuts came back as the Demo accounts dialog in PR #3, with spec deltas). Three requirements have new names: "Every role lands on Home after sign-in", "Theme toggle on every screen and
  on sign-in" and "Simulators screen says which services are not normal".
- Render is the dev deployment (no separate challenge environment was provided); two known limitations added to the
  design notes, and the docs aligned with the code after a full scan against the Program Mechanics and the PRD.
- `docs/render-pdf.mjs` also builds `docs/technical-documentation.pdf` (title page, design notes, AI evidence
  summary) for the submission form's single upload; design notes trimmed to the 6-page limit.
- The `LOAN_OFFICER` role is shown as "Loan officer" (was "Loan officer / credit analyst"), matching the README,
  design notes and specs. Display label only; the role code, permissions and stored data are unchanged.

### Removed
- Admin console (`apps/admin`, :3002): the simulator toggles are a back office screen at `/simulators` (PRD 5.1,
  ADR-002 amendment, 29 Nov 2026), still open to every role.
- The public `GET /api/auth/demo-users` endpoint (now 404) and the `NEXT_PUBLIC_SHOW_DEMO_USERS` flag (PR #1). The
  sign-in dialog, customer list outcome labels and prefilled request removed with them came back in PR #3.
- Not in this release: flows F3 to F8 and Reports were deferred to keep the required slice (OpenSpec change
  `narrow-to-required-slice`, John, 28 Nov 2026); 0.2.0 restores them. This release has F1, F2 and the failure case
  with five roles, and one `Init` migration as its starting schema.

### Fixed
- Alt text for the lifecycle diagram in the design notes PDF (PR #4).
- An information request message of only spaces is rejected by the API (trimmed first).
- Case history labels borrower messages by kind, so an F2 document request no longer reads as a decline.
- Raw codes on staff screens replaced with words: decision outcomes, override reasons, recommendation actions,
  consent names and channel, referral reason codes and the duplicate application message.
- `apps/api/scripts/demo-cases.mjs` can be run again on the same database and sends the three consent fields.
- Signed documents written in one transaction list in insert order.
- The Retry decision and Simulate borrower upload confirmations no longer say the same thing twice.
- The case header no longer flickers; form fields and preview cards line up; side-by-side cards on Home and the case
  tabs share one height.
- A confirmation opened from a case action panel no longer overlaps it: the panel hides until the confirmation
  closes and keeps what was typed (PR #10; spec aligned by OpenSpec change `hide-panel-during-confirm`).
- An unexpected server error no longer writes the SQL parameters or the failing row to the API log; the log keeps
  only the error class, the database code, constraint and table, and the stack frames (no personal data).

[Unreleased]: https://github.com/JAN-commit/whitebank-lending/compare/v0.2.0...main
[0.2.0]: https://github.com/JAN-commit/whitebank-lending/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/JAN-commit/whitebank-lending/releases/tag/v0.1.0
