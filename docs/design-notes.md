# WhiteBank Lending MVP - Product and Technical Design Notes

John Andrei Nicolas · AI'm Ready Product Engineer Challenge · 1 December 2026
Repository: https://github.com/JAN-commit/whitebank-lending

---

## 1. Problem and scope

**Problem.** WhiteBank wants to see a working slice before committing to the full lending platform. The slice has to show that a personal loan can go from application to booking with decisions that are consistent and explainable, controls that hold even if someone bypasses the UI, and money that is never a centavo out or booked twice.

**Intended users (bank staff, in one back office app; the simulator toggles are a screen in it, PRD 5.1, ADR-002).**

| Role | Seeded users | Job in this slice |
|---|---|---|
| Branch officer | Grace Lim | Captures walk-in applications and submits them; cannot review or approve |
| Loan officer | Paolo Tan, Andrea Lim | Captures the application, reviews referrals, recommends, records borrower acceptance |
| Approver | Rina Aquino (PHP 1,000,000 authority, as in the PRD), Miguel Torres (PHP 150,000) | Approves, declines or returns recommended cases within authority |
| Loan operations | Marco Bautista | Prepares a booking (maker); follows up booking exceptions; cannot confirm a booking |
| Loan operations supervisor | Ella Reyes, Lorna Pineda | Everything loan operations does, plus confirms a booking as checker (never one they prepared), PRD 4.1. Two are seeded so a booking Ella prepares can still be confirmed |

Borrowers are not users of WhiteBank Lending (PRD section 4). The challenge allows staff-assisted capture, so the borrower's consent, acceptance and signature are recorded by the officer as simulated steps.

**Chosen scope.** The challenge's required slice on simulated services: F1 (auto-approved, Maria Santos, PHP 150,000), F2 (thin file, information request and statement analysis, counter-offer PHP 120,000) and the failure case (a bureau outage goes to manual review; a core banking timeout during booking is retried with no duplicate). Every simulated service has an outage and timeout mode. F3 to F8 and Reports are not built, by John's decision on 28 Nov 2026, so that every part of the submission is something he can explain and defend in full; they are listed as deferrals below.

**Success criteria.**
1. F1 and F2 run end to end in the UI, and every state change appears in case history with actor and time.
2. Every decision can be replayed from its stored inputs and rule set version with an identical result.
3. Roles, maker-checker and authority limits are enforced by the API and proven by tests that call the API directly.
4. Schedule totals equal principal plus interest to the centavo; repeated or concurrent booking requests create one loan account and one disbursement.
5. A simulated outage never declines a customer and never duplicates a booking.

**Assumptions** (the PRD is silent on these; values live in seeded, versioned config).
- Product PL: PHP 20,000 to 500,000, 6 to 36 months, auto-approval limit PHP 300,000.
- Rule set PL-RS-2 (active; PL-RS-1 kept unchanged so its decisions replay): knockouts age 21-65, sanctions (from the KYC and AML screening), existing default, DTI above 50%. Bands: decline below 600, refer 600-699, approve 700 and above. Referral triggers: grey score, thin file or no hit, amount above auto limit, DTI 40-50%, declared vs verified income gap above 15%. Verified income is the figure on the applicant record (simulated KYC); without one, the declared income is used.
- Scorecard PL-SC-2 is an expert scorecard (PRD's cold-start mode, LND-AIS-004), calibrated so the PRD and prototype personas score as there: Maria 742 (A), Joel 612 (C), Nico Villareal 668 (C), Rafael Gomez 705 (B), Bea Ramirez 721 (B). Debt-to-income here includes the new installment, so it reads higher than the prototype's figure.
- SLA timers (SLA-1, wall-clock hours from the start of the current status): manual review 4, referred 8, approval 4, borrower offer 24, ready for booking 8, booking check, failed booking and failed payout 2. Amber at 2 hours or less.
- Pricing: an add-on rate per month by grade (A 1.20%, B 1.40%, C 1.60%).
- KYC and AML screening is a simulated service (identity check and sanctions screening, canned per applicant). Identity not verified refers the case. The existing-default flag stays on the applicant. Simulated services behind their own ports: KYC and AML screening, credit bureau, core banking, disbursement, e-signature, statement analysis.
- Outage: never declined; the officer sees the case and can only retry, so no loan is approved without a score or screening (John's reading of "degrade to referral", LND-NFR-005).
- Booking and first disbursement happen in one checker action; disbursement is the full amount to the borrower.

**Explicit deferrals against the PRD.** Flows F3 (OCR scan and income confirmation), F4 (email and spreadsheet intake), F5 (home loan, collateral, credit committee), F6 (AML escalation, borrower decline notice), F7 (collections), F8 (rule set governance, automation mode, kill switch) and Reports (RPT-001 to 007), with the collections, compliance, credit risk and tenant admin roles. Also: borrower apps and self-service (borrower actions are simulated buttons); borrower rejection of a counter-offer; salary loans; real document upload; credit memo; case assignment, SLA escalation and notifications; second approver for large overrides and approval limits by grade; fraud checks, PEP and adverse media screening, ongoing KYC monitoring; model registry, drift and fairness monitoring; reconciliation report against core; repayments and accruals; split disbursements; multi-tenancy and a tenant id on every record; SSO/MFA; raw external call logs; PD output; real integrations of any kind.

**Why the scope is the required slice (28 Nov 2026).** The PRD covers eight flows, but most of them are beyond what the challenge asks and beyond what one person can defend line by line in a live review. John chose depth over breadth: five roles, one product, one Init migration (plus `ApplicantNameParts` later), and every rule on the F1 and F2 path tested and explainable. The option not taken was to build every flow and study only the core; it was rejected because unexplained code in the repo is a risk in review and in the consistency check.

---

## 2. Referred-loan journey (F2) and acceptance criteria

Roles in order: loan officer (capture, recommend, record acceptance), system (decide), approver (approve within authority), loan ops (maker prepares, checker confirms).


| # | Given / When / Then | Test |
|---|---|---|
| A1 | Given Joel's complete application with consent, when Paolo submits, then status is REFERRED with reason codes RF_THIN_FILE and RF_GREY_SCORE, score 612, grade C, and suggestion PHP 100,000 / 36 | `flows.e2e-spec.ts` |
| A2 | When Paolo recommends PHP 120,000 / 36 without a reason, then 400 OVERRIDE_REASON_REQUIRED and the case stays REFERRED; with a reason code and note, then RECOMMENDED with `isOverride = true` | `flows.e2e-spec.ts` |
| A3 | When Paolo (a loan officer) calls approve, then 403; when Miguel (PHP 150,000) approves a PHP 400,000 case, then 403 AUTHORITY_LIMIT_EXCEEDED, the attempt is in history, and Rina can approve | `security.e2e-spec.ts` |
| A4 | When Rina approves, then APPROVED with PHP 120,000 / 36 / 1.60% frozen on the application | `flows.e2e-spec.ts` |
| A5 | Before acceptance, the officer sees a disclosure from core (amount financed, total interest PHP 69,120.00, total payable, installment); it is stored with the signature event | `flows.e2e-spec.ts` (PHP 69,120.00), `prd-alignment.e2e-spec.ts` (Maria's disclosure) |
| A6 | When Marco prepares, the server checks the pre-booking checklist; when Marco tries to confirm his own booking, then 403 MAKER_CHECKER; when Ella (loan ops supervisor) confirms, then one loan account for PHP 120,000 with a 36-row schedule that reconciles, and one disbursement | `booking.e2e-spec.ts`, `flows.e2e-spec.ts` |
| A7 | Every step is in case history with actor, role, time and status change | `flows.e2e-spec.ts` |

---

## 3. System view

![System view: browser UI, NestJS API with guard, workflow, decision engine and booking, ports to simulated providers, PostgreSQL](system-view.svg)

- The UI hides actions a role cannot take; the API re-checks every rule. For the approver above their limit and the maker confirming their own booking, the UI hides the action and shows a note; the API refusal is shown by e2e tests and a direct API call (section 5).
- Each external service has its own interface (`packages/contracts/src/ports.ts`) bound to a simulated adapter in one module (`apps/api/src/simulators/`); a real provider replaces one binding. The feature modules (`packages/base`) cannot import a fake: the package dependencies forbid it (ADR-002). Each has `normal`, `outage` and `timeout` modes, switchable on screen, and simulated values are labelled in the UI.
- Simulated core and disbursement remember what they did per booking key, like real external systems. Per PRD principle P2, core calculates the schedule and quote; lending keeps a read-only snapshot taken at booking.
- Errors are RFC 9457 problem details with a stable `code`; the UI shows a plain-language title and the `detail`, never the code.

---

## 4. Application lifecycle and data

```mermaid
stateDiagram-v2
  [*] --> DRAFT: officer creates (one open per customer and product)
  DRAFT --> SUBMITTED: submit (limits, 3 consents), rule set pinned
  SUBMITTED --> APPROVED: engine APPROVE
  SUBMITTED --> REFERRED: engine REFER
  SUBMITTED --> DECLINED: knockout or score < 600
  SUBMITTED --> PENDING_MANUAL_REVIEW: KYC/AML screening or bureau outage/timeout
  PENDING_MANUAL_REVIEW --> APPROVED: retry decision (new record)
  PENDING_MANUAL_REVIEW --> REFERRED
  PENDING_MANUAL_REVIEW --> DECLINED
  REFERRED --> INFO_REQUESTED: officer requests documents (SLA paused)
  INFO_REQUESTED --> REFERRED: documents received, statement analysed
  REFERRED --> RECOMMENDED: officer recommends (override needs reason)
  RECOMMENDED --> APPROVED: approver within authority
  RECOMMENDED --> DECLINED: approver declines
  RECOMMENDED --> REFERRED: approver returns
  APPROVED --> READY_FOR_BOOKING: officer records acceptance + e-sign (disclosure stored)
  READY_FOR_BOOKING --> BOOKING_PENDING_CHECK: maker prepares (checklist must pass)
  BOOKING_PENDING_CHECK --> DISBURSED: checker confirms (core loan + payout)
  BOOKING_PENDING_CHECK --> BOOKING_FAILED: core failed before/after creating
  BOOKING_FAILED --> DISBURSED: retry (same booking key)
  BOOKING_PENDING_CHECK --> BOOKED: payout failed
  BOOKED --> DISBURSED: retry pays once
  DECLINED --> [*]
  DISBURSED --> [*]
```

Each transition is one transaction: row lock on the application, state check (`409 INVALID_STATE` otherwise), update, and a `case_activities` row (actor, role, from/to status, details).

**How the decision record is created.** The decision service gathers inputs (applicant attributes including verified income from the applicant record, application terms, product limits, bureau report or the outage marker, and the as-of date in Asia/Manila), loads the rule set by the version pinned on the application, runs the pure engine and writes an append-only `decision_records` row with the full inputs snapshot, the result (rule results, score breakdown, reasons, suggestion, price) and the rule set and engine versions, in the same transaction as the status change. `GET /decisions/:id/replay` re-runs the engine on the stored inputs and compares structurally; a test that tampers with a stored input shows `matches: false`.

**How the loan account is created.** The maker's prepare evaluates the pre-booking checklist (consent, approval, terms within limits, signed, no existing loan) and creates one `bookings` row with a stable key `BK-<ref>`. The checker's confirm sends that key to core `createLoan`, verifies the returned schedule reconciles with the approved terms, then writes `loan_accounts` and `repayment_schedule`, then calls disbursement with key `DS-BK-<ref>` and writes `disbursements`.

**Main tables** (money columns are `bigint` centavos): applications, decision_records (append-only), recommendations, approvals (with the limit used), case_activities, bookings (unique per application; DB check maker <> checker), loan_accounts and disbursements (unique per application/loan), repayment_schedule, idempotency_keys, rule_sets (immutable versions), case_documents (signed documents with a SHA-256 hash; update and delete blocked by a trigger).

---

## 5. Security boundaries

| Control | Rule | Where enforced | Proof |
|---|---|---|---|
| Authentication | Every route needs a valid JWT except login and the health check | Global `AuthGuard` | 401 test |
| Role permissions | Create/edit/submit: branch officer or loan officer. Recommend, request documents, retry decision, record acceptance: loan officer. Approve/decline/return: approver. Prepare booking: loan ops or loan ops supervisor. Confirm or retry booking: loan ops supervisor only. Customer catalog and capture quote (`/catalog/applicants`, `/catalog/quote`): branch and loan officers only, since customer records carry income and obligations | `@Roles()` on each route, checked by the guard after reloading the user from the DB (the token's claims are not trusted for role) | `security.e2e-spec.ts` (officer cannot approve, approver cannot book, ops cannot recommend, only officers read the customer catalog) |
| Visibility | Approvers see a case only after it is recommended; loan ops only after it is approved. The list search (`?q=`, revamp-ui D13) repeats these conditions on every search branch, so it can only narrow what a role already sees | `canView()` in list and detail queries; `searchWhere()` in the list query | 403 and empty-list tests; `case-list-search.e2e-spec.ts` "Search never widens what a role sees" |
| Maker-checker: override | The officer recommends; a different user with the approver role decides; the service also rejects approver = recommender | `ReviewService.decideApproval` | role + service checks |
| Maker-checker: booking | The user who prepared a booking cannot confirm it, supervisor or not; checked first | `BookingService.confirm` and a DB check constraint `checked_by_id <> prepared_by_id` | API test and a direct SQL test |
| Booking checker is a supervisor | PRD 4.1: only `LOAN_OPS_SUPERVISOR` confirms or retries a booking. Loan ops gets `403 CHECKER_NOT_SUPERVISOR` and a `BOOKING_CONFIRM_REFUSED` case activity row. Both refusals run before the idempotency replay, so a refused user never gets an earlier stored response. The back office hides the button and shows the reason (revamp-ui); the API is the check | Route admits both loan ops roles so `BookingService.confirm` can audit the refusal; other roles stop at `@Roles` | `booking.e2e-spec.ts` "only a loan operations supervisor confirms" |
| Authority limit | Approval amount must be at or below the approver's limit; the blocked attempt is audited in its own transaction | `ReviewService.decideApproval` | at-limit and above-limit tests |
| Override reason | A recommendation that differs from the engine suggestion needs a reason code and a note of 10+ characters | `ReviewService.recommend` | 400 test |
| Input validation | Amounts and tenors within product limits, integer centavos only, unknown fields rejected | DTO validation pipe + service checks against the product | 400 tests |
| Client form checks | Convenience only, not a control: every staff form checks its fields with a shared Zod schema (react-hook-form `handleSubmit`) and sends nothing while invalid; the API re-checks everything | `packages/ui/src/schemas/`, each rule naming the DTO or service check it repeats | Schema Vitest tests; the 400 tests above still pass with no client in front |
| Rate limiting | 300 requests per 60 s per address and route; sign-in 10 per 60 s; counted before the auth check, so unauthenticated requests count. In-memory counters, one API instance. `TRUST_PROXY` stays unset (0) until the deployment's proxy hop count is confirmed, so a forged `X-Forwarded-For` cannot buy a fresh counter | `ThrottlerGuard` before `AuthGuard`, limits from `throttleConfig(env)` in `core` | `rate-limit.e2e-spec.ts` |
| Simulator toggles | Any signed-in staff user can switch a simulated service to outage or timeout (demo control, so the failure case can be shown from any role) | None by design: `PUT /simulators/:service` has no `@Roles` | Recorded limitation, see section 7 |

**Code boundaries (ADR-004).** The security rules above live in `base` and `core`, so their layering is guarded too. Package imports follow ADR-002 R2, and `pnpm lint` fails on any import the matrix in `packages/config/eslint/boundaries.mjs` does not allow: subpaths, `/src` deep imports, relative paths into another workspace, and backend packages in the Next apps. The decision engine and `shared` may not read the clock, use randomness or import NestJS/TypeORM, which backs the "same inputs, same decision" rule. These are lint checks on ES imports, not a runtime sandbox (`require()` and dynamic `import()` are not seen).

**What the screens hide (cosmetic, revamp-ui).** One shared rule, `can(user, action, case)` in `packages/ui/src/can.ts`, decides every action button and sidebar link, in the API's order: role, status, maker-checker, then the authority limit or the supervisor rule. A button the user can never press is not rendered (not shown disabled); where maker-checker, the limit or the supervisor rule stops them, a short note takes its place. It uses only data the API already returns (session role, id and limit; the active recommendation's officer; the booking's maker). One deliberate difference: above the approver's limit the screen hides approve, decline **and** return, while the API refuses only approve (`AUTHORITY_LIMIT_EXCEEDED`) and still accepts a decline or return sent directly (John's decision: an over-limit case is read-only for that approver, so the whole decision goes to a higher approver; `security.e2e-spec.ts` records the API side). The option not taken was hiding approve only, which would match the API exactly. The earlier "Approve (will be blocked)" and "Try to confirm anyway" buttons, which let a reviewer watch the API refuse, were removed for the same reason; the refusals are now shown by the e2e tests and a direct API call.

**Where consent is captured (revamp-ui D12).** The new application is a stepper (Customer, Loan request, Preview); the three borrower consents are ticked in the Submit confirmation, not on a form step. The API rule is unchanged (LND-INT-006): each consent is stored with its time and version, submission is refused without all three (`prd-alignment.e2e-spec.ts`), and a draft save leaves the consent fields out, so recorded consents stay and no withdrawal is logged. The option not taken was a fourth "Consent" step.

Demo sign-in is an email and password form over seeded users with a shared test password, which the challenge allows ("equivalent controlled demo access"). The sign-in screen has a "Demo accounts" button that opens a dialog of the seeded users (change `restore-demo-shortcuts`, John's decision for Demo Day, reversing the demo shortcut removal in PR #1): a click fills the email and the shared test password and does not submit. The list is a copy of the seeded users kept in the back office (a test fails if it drifts from the seed); the API still has no public list of staff users. John chose to show it in every build, including the deployed one, over a development-only flag. Anyone with the link can sign in as any demo user; production would use the bank's SSO with MFA (LND-PLT-001).

---

## 6. Three technical decisions

**D1. Money as integer centavos with add-on interest and one rounding step.**
- *Alternatives.* Postgres `numeric` with a decimal library; amortising (declining balance) interest.
- *Rationale.* Integers make exactness a property of the type: there is no rounding except where we choose it. Interest = principal x monthly rate x months, computed with BigInt and rounded once, half up. Each installment gets the floored share; the last takes the remainder, so the schedule sums to principal and interest exactly. A test checks this for 2,000 random amount/rate/tenor combinations, plus the pinned F1 example (PHP 150,000 x 1.20% x 24 = PHP 43,200.00 interest, PHP 8,050.00 a month).
- *Trade-offs and risks.* Add-on pricing hides a much higher effective rate, so the disclosure shows an indicative effective rate (IRR, display only). `bigint` maps to JS numbers behind a safe-integer guard (fine below PHP 90 trillion).
- *Reconsider if* the core product uses declining balance, fees or penalties, in which case lending must take every figure from the real core calculation API (already the pattern through `CoreBankingPort.quote`).

**D2. Layered duplicate protection for booking.**
- *Alternatives.* An idempotency key alone; optimistic locking with a version column; an outbox or saga.
- *Rationale.* Each layer covers a different failure: the row lock serialises concurrent confirms (double-click, two tabs); the Idempotency-Key replays the stored response for a repeated request; the state check refuses a new request after disbursement (409 ALREADY_BOOKED); the stable booking key makes core banking and disbursement idempotent, which is what makes a retry after a timeout safe (core created the loan but the response was lost; the retry gets the same loan back, `recoveredExistingCoreLoan: true`); unique constraints are the last line if code is wrong. Tests fire five concurrent confirms and get exactly one loan and one payout.
- *Trade-offs and risks.* The external call happens while the application row is locked. With in-process simulators that is safe and simple; with a real core that can hang, it would hold a DB connection and block other actions on that case. Idempotency keys are stored only on success, so a failed attempt can be retried with any key.
- *Reconsider if* booking talks to a real network service: move to an outbox (commit "booking requested", call core from a worker with retries and backoff, reconcile from core events), keeping the same booking key.

**D3. Decision engine as a pure, versioned function with stored inputs.**
- *Alternatives.* A rules-engine library or DSL; rules stored as editable rows; an external decision service.
- *Rationale.* `decide(inputs, ruleSet)` reads nothing from the DB or clock, so the same inputs and rule set always give the same result, which makes the decision record replayable by construction and the engine unit-testable without a database (25 tests cover every knockout, trigger, band, boundary and the screening and bureau outage paths). Rule sets are immutable versioned JSON rows; the version is pinned on the application at submission (LND-PC-006), so a rule change never changes an in-flight case. Order follows the PRD: knockouts first (they still apply during a bureau outage), then bureau availability, scorecard, bands, referral triggers. A bureau failure is recorded as an input and produces PENDING_MANUAL_REVIEW, never a decline (LND-NFR-005, see section 1).
- *Trade-offs and risks.* Rule sets are seeded from code: any change (even a score band) is a new version, a code change and a deploy; there is no self-service editor in this build (F8 is deferred). The scorecard is an expert scorecard, not a trained model, and returns no probability of default.
- *Reconsider if* risk teams need to change rules themselves: add a draft, test-on-past-cases and four-eyes publish flow over the same versioned config, keeping `decide()` pure so replay still holds.

---

## 7. Limitations and next steps

**Known limitations.** Rate-limit counters are per IP address and kept in memory: staff behind one shared NAT share a budget, counters reset on restart, and with `TRUST_PROXY=0` behind a real proxy every user shares the proxy's address (it stays 0 until the deployment's hop count is confirmed, then is set per environment; a Redis store and per-user keys are the next step). Any signed-in staff user can toggle the simulators; with real providers this switch would not exist. Simulated services only (KYC and AML, bureau and statement analysis responses are canned per persona; fraud, PEP and adverse media checks are not built). External calls in booking happen inside the transaction, with no automatic retry or circuit breaker (D2). Draft edits have no optimistic lock (`PATCH` ignores the `version` column), so the last save wins; steps after submit are row-locked and state-checked. Due dates keep the same day each month, clamped to month end, with no weekend or holiday adjustment. SLA timers are shown but never escalate; no notifications. A long outage stalls cases in manual review (escalating to referral is a next step). Debt-to-income includes the new installment, so it reads higher than the prototype's figures. Demo sign-in, and `JWT_SECRET` must be set outside local development (the API refuses to start with `NODE_ENV=production` and no `JWT_SECRET`). No tenant identifier. Two loan operations supervisors are seeded (Ella Reyes, Lorna Pineda), so a booking one of them prepares can still be confirmed by the other. Demo cases (`seed -- --reset --demo-cases`) are created through the API by an in-process copy of the app, so they need a database URL: they cannot be loaded onto a remote deployment the way `apps/api/scripts/demo-cases.mjs` can (it calls a running API, but makes only five cases). UI flows are verified by hand and by API end-to-end tests, not by browser tests; the revamp-ui rules (`can()`, sign-in messages, dialog and toast text, landing content) have Vitest tests, but dialog focus, result modals, toasts and loading states are checked only by walking them in the app. The screens are stricter than the API on an over-limit decline or return (section 5). The list search (`GET /applications?q=`) is a case-insensitive `ILIKE` on five columns with no index and no server paging: the API returns the whole list a role may see, and the screens show 10 rows per page in the browser (table-paging D1), with the page and tab kept in the address. That is fine at demo volume, but a real case book needs a trigram index, server-side paging and a counts endpoint for the sidebar and KPIs, which are counted from the full list today (the filter already runs in the API, so paging can move to the server without changing the screens' contract). Complexity and function size are lint warnings only (ADR-004 R4): worst `ActionPanel`, `activitySummary` and the engine's `decide()`; refactors are separate changes. The schema starts from one `Init` migration. A second migration, `ApplicantNameParts` (change `revamp-ui`), adds nullable `first_name`, `middle_name` and `last_name` to `applicants` so the new application screen shows the name parts core keeps; `full_name` stays the display name everywhere else, and rows without the parts fall back to a display-only split. Deployment: the API and back office ship as container images (`apps/<app>/Dockerfile`, `docker-compose.prod.yml` with Postgres 16), so any host only sets environment values; the dev deployment is Render's free plan (`render.yaml`; no separate challenge environment was provided): services sleep after 15 minutes idle (about a minute to wake, and the in-memory rate-limit counters reset). While the API sleeps, every back office screen except the root shows "Please wait, connecting to the server..." and checks `GET /api/health` every 3 s, then shows "Cannot reach the server" with a retry after about 90 s (change `backoffice-api-wake-gate`, John's choice over an auto-retry on each screen or waiting with no limit). The landing page at the root calls no API, so it is not gated and the wait starts at Sign in. The gate checks once per page load; an API that stops mid-use is caught only by each screen's own error with retry. Also on that plan, the free database expires 30 days after creation. Vercel was not chosen for the API: a serverless API would run migrations on every cold start and split the in-memory state. The staff apps bake the API address in at build time (`NEXT_PUBLIC_API_URL`), so moving the API means rebuilding them. The API does not turn on TLS to Postgres itself; a managed database that requires it needs the setting in `DATABASE_URL` or a code change.

**Staff UI (change `polish-ui-production`).** One stylesheet of tokens (`packages/ui/src/wb.css`) drives a light and a dark theme; the device setting decides until the user picks one, and a unit test checks every text and badge color pair at 4.5:1 in both themes. Component code holds no raw colors (a test per package). Every irreversible action asks first: when its form is in a panel, the confirmation opens as its own modal over the panel (change `confirm-over-panel`, John's pick over an in-panel step he found unclear). After a confirmed case action succeeds, a result modal (one host in the back office layout, opened by `showResult()`) shows the outcome, applicant, application, new stage and what was created (for a booking: loan account, disbursement, amount released, schedule rows); it replaces the success toast, and focus goes to the case heading when it closes. Failures keep the toast and the banner, and screens that are not case actions (save draft, submit, simulator toggles) keep their success toasts. John chose one result modal for every case action over a disbursement-only modal, accepting one extra click (Done) per action. The customer list on the new application form shows each customer with the planned demo outcome and a short reason ("Garcia, Lito Mendoza | Decline: credit score below 600"), the customer panel shows the scenario line, and picking a customer fills amount, tenor and purpose from the seeded request, which the officer may change (change `restore-demo-shortcuts`, John's decision for a faster demo). Only the customer catalog returns this demo hint, to branch and loan officers; the case list and case detail never do (e2e tested). A real bank would show neither; it is demo scaffolding over synthetic data. The customer list is a searchable combobox (change `searchable-customer-picker`): every word typed must appear in the name, Customer ID or CIF, ignoring case, spaces and accents, in last name order. It filters the list already loaded, so typing sends no request; with 16 synthetic customers a server-side search is not needed. John chose the shadcn Combobox (cmdk with a Radix popover, two new packages in `packages/ui`) over a hand-built one, for keyboard and screen reader behavior that comes built in; cmdk's fuzzy filter is off and our pure `matchesCustomer` (unit tested) decides matches. UI hiding stays cosmetic; every rule is still checked in the API. Deferred: a browser test runner (Scenarios that exist only on screen are walked and logged in `docs/ai-evidence-log.md`), dark mode on the customer landing page, and screenshots at 768 px (walked, not captured).

**Next most valuable improvements.**
1. Outbox-based booking with retries, backoff and a reconciliation report against core (removes the D2 risk and covers LND-BKG-005).
2. Approval matrix by amount and grade, and second approver for large overrides (PRD 7.4).
3. Real document upload with virus scan behind a port.
4. Notifications and SLA escalation to team leads.
5. End-to-end browser tests (Playwright) for F1, F2 and the failure case.

---

**References.** WhiteBank Lending PRD Draft v0.1 (25 Nov 2026); challenge mechanics; participant guide reference stack; WhiteBank prototype (visual reference only). Build plan: `docs/build-plan.md`. AI assistance and verification: `docs/ai-evidence-log.md`. Tests: unit tests next to the code, API end-to-end tests in `apps/api/test/` (real PostgreSQL); latest counted run in build plan section 10.
