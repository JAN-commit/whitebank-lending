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

Everything on `main` since 0.2.0. Lines for flows removed by the scope cut (F3 to F8, Reports) were dropped from this
section, since they no longer describe the product; that work is on the tag `archive/full-scope`.

### Added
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
- Container images for the API, back office and admin console, `docker-compose.prod.yml` and a Render Blueprint
  (`render.yaml`) as the fallback host until the challenge dev environment is provided.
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

### Changed
- Monorepo split into apps and packages (ADR-002, OpenSpec change `restructure-monorepo`): staff screens in
  `apps/backoffice` (:3000), simulator toggles in `apps/admin` (:3002), API code in `packages/base`, `decision`,
  `shared`, `contracts`, `core`, `fixtures`, shared web code in `packages/ui`. The API accepts the three web origins
  (`WEB_ORIGINS`).
- Demo data aligned with the test workbook: approver Miguel Torres (PHP 150,000) replaces Jose Santos and Teodoro
  Lim; applicants CUST-001 to CUST-016 with workbook amounts and purposes. Rule set PL-RS-2 stays active.
- Back office and admin components are built on shadcn/ui (Radix) behind the `@whitebank/ui` exports (ADR-003 R5).
- The duplicate check controls are gone from the staff UI. The duplicate rule stays in the API (booking e2e tests)
  and is shown with a second confirm request in Postman.
- The engine's suggested amount is rounded down through `roundDownToStep` in `money.ts` (ADR-001 R4: all money
  rounding in one place). Same results; decision tests unchanged.
- README rewritten for the required slice: flows, roles and demo users, run and test steps, simulated services.
- Package versions in `package.json` and the version on the health endpoint are not set yet; setting them is open.
- Specs synced with the code by direct edit (Andrei, 29 Nov 2026, no OpenSpec change): eight specs in
  `openspec/specs/` no longer describe the admin console, the Demo users shortcut or demo outcomes in the customer
  list. Three requirements have new names: "Every role lands on Home after sign-in", "Theme toggle on every screen and
  on sign-in" and "Simulators screen says which services are not normal".

### Removed
- Admin console (`apps/admin`, :3002): the simulator toggles are a back office screen at `/simulators` (PRD 5.1,
  ADR-002 amendment, 29 Nov 2026), still open to every role.
- Demo shortcuts: the Demo users button and dialog on sign-in, the public `GET /api/auth/demo-users` endpoint (now
  404), the `NEXT_PUBLIC_SHOW_DEMO_USERS` flag, demo outcome labels in the new application customer list, and the
  prefilled loan request (amount, tenor and purpose start empty).
- Scope narrowed to the required slice (OpenSpec change `narrow-to-required-slice`, John, 28 Nov 2026): flows F3 to F8,
  Reports and the `COLLECTIONS`, `COMPLIANCE`, `CREDIT_RISK` and `TENANT_ADMIN` roles. Kept: F1, F2 and the failure
  case with five roles. Engine inputs lose income basis and secured/amortizing pricing; the decision maps its outcome
  straight to the case status. The admin console keeps the simulator toggles only. The fourteen migrations are replaced
  by one `Init` migration, so an existing database must be recreated. The full build is on the tag `archive/full-scope`.

### Fixed
- An information request message of only spaces is rejected by the API (trimmed first).
- Case history labels borrower messages by kind, so an F2 document request no longer reads as a decline.
- Raw codes on staff screens replaced with words: decision outcomes, override reasons, recommendation actions,
  consent names and channel, referral reason codes and the duplicate application message.
- `apps/api/scripts/demo-cases.mjs` can be run again on the same database and sends the three consent fields.
- Signed documents written in one transaction list in insert order.
- The Retry decision and Simulate borrower upload confirmations no longer say the same thing twice.
- The case header no longer flickers; form fields and preview cards line up; side-by-side cards on Home and the case
  tabs share one height.

## [0.2.0] - 2026-11-27 (pull request #1, merged 27 Nov; its commits were later rewritten and land on `main` through PRs #2 and #3)

Prototype alignment and all eight PRD flows (F1 to F8) on simulated services.

### Added
- Branch officer role (Grace Lim): capture, email and file intake, submit; cannot review or approve.
- Prototype staff shell: sidebar per role with count badges, Work queues, SLA watch, All applications, Approvals,
  Credit committee, Booking, Disbursements, Booking exceptions; prototype stage names and stage tracker.
- SLA timer per status (SLA-1), shown in queues, SLA watch and the case header.
- F1: case document repository. Signed loan agreement, disclosure and promissory note are stored with a SHA-256
  hash and the e-signature reference. Scans, intake files, borrower uploads and committee minutes are stored too.
- F2: information requests (`INFO_REQUESTED`), simulated borrower upload, bank statement analysis.
- F3: ID and payslip scan by OCR; the officer confirms the verified or declared income after a mismatch; loan
  calculator with figures from core banking.
- F4: email bundle intake and partner spreadsheet intake (one draft per row, row errors reported).
- F5: home loan product (8.00% a year, declining balance, integer centavos), collateral and appraisal, LTV check
  with an exception path, credit committee (quorum 3, majority, conditions, minutes), lien and insurance checks,
  disbursement to the developer.
- F6: compliance role (read-only), AML escalations with export to the bank's AML system, audit log, plain-language
  borrower decline notice without scores or screening results.
- F7: collections. Delinquency feed, collector queue, contact rules, promise to pay, restructuring, write-off and
  recovery; collections role (Jun Ramos, Liza Mercado).
- F8: credit risk and tenant admin roles; rule set drafts, test harness on past applications, four-eyes publishing,
  shadow mode and kill switch.
- Granular consent: three separate consents (credit check, data processing, terms), each with its own time.
- Simulated services behind ports, each with an outage and timeout toggle: OCR, statement analysis, appraisal, AML
  case system, delinquency feed, core servicing.
- Rule sets PL-RS-2 (prototype persona scores) and HL-RS-1. PL-RS-1 is kept unchanged so its decisions still replay.
- ADR-001 amendment R3a: annual rate in basis points for amortizing products.
- Migrations: `PrototypeAlignment`, `IncomeConfirmation`, `Collections`, `AmlEscalations`, `RuleGovernance`,
  `InfoRequests`, `CaseDocuments`, `HomeLoans`, `ReviewFixes`.

### Changed
- Seeded personas follow the prototype: names, CIFs, employers, incomes and requested amounts.
- Product name "Personal loan", configuration version v6.
- `GET /applications` returns an empty list for roles without case access.

### Fixed
- House code review findings for PR #1 (3 blocking, 11 should-fix). Highlights:
  - Collections can no longer book both a restructure and a write-off on one loan.
  - A decline recommendation in credit committee is no longer stuck or approved without terms.
  - The collections demo clock is off in production and audited.
  - Rule set publishing refuses a stale base.
  - Recoveries are idempotent.
  - Case documents cannot be deleted.

## [0.1.0] - 2026-11-27

First demo slice: a personal loan from application to booking.

### Added
- Monorepo with NestJS API, Next.js web, PostgreSQL via TypeORM, Docker Compose.
- Roles: loan officer, approver, loan operations; demo sign-in.
- Application capture with product limits, duplicate check and consent; rule set pinned at submission.
- Pure, versioned decision engine (PL-RS-1): knockouts, scorecard, bands, referral triggers, suggestion; decision
  records with stored inputs and replay.
- Referral review with override reasons, approval within authority limits, maker-checker.
- Idempotent booking and disbursement in a simulated core banking service, with a pre-booking checklist and an
  offer disclosure; integer centavo money with add-on interest and a reconciling schedule.
- Simulated credit bureau, core banking, disbursement and e-signature, each with outage and timeout modes.
- Flows F1 (auto-approved, Maria Santos) and F2 (referred thin file with counter-offer, Joel Reyes).
- Design notes, build plan and AI evidence log.

[Unreleased]: https://github.com/JAN-commit/whitebank-lending/commits/main
[0.2.0]: https://github.com/JAN-commit/whitebank-lending/pull/1
[0.1.0]: https://github.com/JAN-commit/whitebank-lending/tree/a626c50
