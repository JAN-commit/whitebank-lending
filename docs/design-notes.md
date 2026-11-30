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

F2 takes Joel Reyes (thin file, score 612, grade C) from a PHP 200,000 request to a booked PHP 120,000 counter-offer. Four staff roles hand off nine steps, and no one approves their own work: the approver is never the recommending officer, and the checker is never the maker.

```mermaid
flowchart TB
  subgraph R["Decision and approval"]
    direction LR
    S1["Paolo, loan officer<br/>submits 200,000 / 36"] --> S2["System<br/>refers: thin file,<br/>grey score"]
    S2 --> S3["Paolo<br/>requests 3 months<br/>of statements"]
    S3 --> S4["System<br/>analyses statements,<br/>back to review"]
    S4 --> S5["Paolo<br/>recommends 120,000 / 36<br/>with a reason"]
    S5 --> S6["Rina, approver<br/>approves within<br/>1,000,000"]
    S6 -. returns with a note .-> S5
  end
  subgraph B["Acceptance and booking"]
    direction LR
    S7["Paolo<br/>records acceptance<br/>and e-signature"] --> S8["Marco, loan ops<br/>prepares booking<br/>(maker)"]
    S8 --> S9["Ella, ops supervisor<br/>confirms: loan + payout<br/>(checker)"]
  end
  R --> B
  classDef check fill:#fff3cd,stroke:#b8860b
  class S6,S9 check
```

Highlighted steps are the two independent approvals. Amounts are PHP.

| # | Given / When / Then | Test |
|---|---|---|
| AC1 | Given Joel's complete application with consent, when Paolo submits, then status is REFERRED with reason codes RF_THIN_FILE and RF_GREY_SCORE, score 612, grade C, and suggestion PHP 100,000 / 36 | `flows.e2e-spec.ts` |
| AC2 | When Paolo requests three months of bank statements, then INFO_REQUESTED with the SLA paused, and a recommendation is refused (409) while waiting; when the borrower's upload is simulated, the statements are analysed (PHP 56,000 salary) and the case is back in REFERRED. A statement analysis timeout leaves it in INFO_REQUESTED, safe to retry | `f2-info-request.e2e-spec.ts` |
| AC3 | When Paolo recommends PHP 120,000 / 36 without a reason, then 400 OVERRIDE_REASON_REQUIRED and the case stays REFERRED; with a reason code and note, then RECOMMENDED with `isOverride = true` | `flows.e2e-spec.ts` |
| AC4 | When Paolo (a loan officer) calls approve, then 403; when Miguel (PHP 150,000) approves a PHP 400,000 case, then 403 AUTHORITY_LIMIT_EXCEEDED, the attempt is in history, and Rina can approve | `security.e2e-spec.ts` |
| AC5 | When Rina approves, then APPROVED with PHP 120,000 / 36 / 1.60% frozen on the application; when she returns it with a note, then it is back in REFERRED | `flows.e2e-spec.ts` |
| AC6 | Before acceptance, the officer sees a disclosure from core (amount financed, total interest PHP 69,120.00, total payable, installment); it is stored with the signature event | `flows.e2e-spec.ts` (PHP 69,120.00), `prd-alignment.e2e-spec.ts` (Maria's disclosure) |
| AC7 | When Marco prepares, the server checks the pre-booking checklist; when Marco tries to confirm his own booking, then 403 MAKER_CHECKER; when Ella (loan ops supervisor) confirms, then one loan account for PHP 120,000 with a 36-row schedule that reconciles, and one disbursement | `booking.e2e-spec.ts`, `flows.e2e-spec.ts` |
| AC8 | Every step is in case history with actor, role, time and status change | `flows.e2e-spec.ts` |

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
  BOOKING_FAILED --> BOOKED: retry books, payout fails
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

The slice is fit for a demo on synthetic data, not for real borrowers: sign-in is a demo form over seeded users, and every external service is simulated. Each limit below is known, contained, and has a next step.

| Area | Limitation | What contains it today, or the next step |
|---|---|---|
| Sign-in token | 8-hour bearer token in the browser's session storage, no server-side revocation; sign-out only clears it locally. Demo sign-in over seeded users | The API refuses to start with `NODE_ENV=production` and no `JWT_SECRET`. Production would use the bank's SSO with MFA (section 5) |
| Simulated services | KYC and AML, bureau and statement analysis answers are canned per persona; fraud, PEP and adverse media checks are not built | Each sits behind its own port; a real provider replaces one binding (section 3) |
| Simulator toggles | Any signed-in staff user can switch a service to outage or timeout | Demo control only; with real providers this switch would not exist |
| Booking calls | Core and disbursement are called inside the transaction, with no automatic retry or circuit breaker | Layered duplicate protection (D2). Next: an outbox with retries and backoff |
| Outages and SLA | SLA timers are shown but never escalate; no notifications. A long outage stalls cases in manual review | The officer sees the case and can retry. Next: escalate to referral after the SLA, and notify team leads |
| Draft edits | No optimistic lock (`PATCH` ignores the `version` column), so the last save wins | Steps after submit are row-locked and state-checked |
| Schedule dates | Due dates keep the same day each month, clamped to month end, with no weekend or holiday adjustment | Core owns the schedule (PRD P2), so a real core applies the bank's calendar |
| Rate limiting | Counters are per IP address and in memory: staff behind one NAT share a budget, counters reset on restart, and with `TRUST_PROXY=0` behind a real proxy every user shares the proxy's address | `TRUST_PROXY` stays 0 until the hop count is confirmed, then is set per environment. Next: a Redis store and per-user keys |
| List search and paging | `GET /applications?q=` is a case-insensitive `ILIKE` on five columns, no index, no server paging; the API returns the whole list a role may see, and sidebar counts and KPIs are counted from it | Fine at demo volume; the browser shows 10 rows per page (table-paging D1). The filter already runs in the API, so a trigram index, server paging and a counts endpoint can follow without changing the screens' contract |
| UI verification | No browser tests. `can()`, sign-in messages, dialog and toast text and landing content have Vitest tests; dialog focus, result modals, toasts and loading states are only walked by hand | Walks are logged in `docs/ai-evidence-log.md`. Next: Playwright (item 5 below) |
| Code size | Complexity and function size are lint warnings only (ADR-004 R4); worst are `ActionPanel`, `activitySummary` and the engine's `decide()` | Refactors are separate changes |
| Applicant names | Name parts (migration `ApplicantNameParts`, after `Init`) are nullable | Rows without them fall back to a display-only split of `full_name` |
| Demo data | The full demo case set (`seed -- --reset --demo-cases`) needs direct database access | On a remote deployment, `apps/api/scripts/demo-cases.mjs` loads five cases through the API. Two ops supervisors (Ella Reyes, Lorna Pineda) are seeded so each can check the other's booking |
| Hosting | Render free plan: services sleep after 15 minutes idle (about a minute to wake, rate-limit counters reset); the free database expires 30 days after creation | The back office shows a waiting screen, checks `GET /api/health` every 3 s and offers a retry after about 90 s (change `backoffice-api-wake-gate`, John's choice over an auto-retry on each screen). It checks once per page load; an API that stops mid-use is caught by each screen's own error with retry |
Recorded in other sections: debt-to-income includes the new installment (section 1), no tenant identifier (section 1), and the screens are stricter than the API on an over-limit decline or return (section 5).

**Deployment.** The API and back office ship as container images (`apps/<app>/Dockerfile`, `docker-compose.prod.yml` with Postgres 16), so any host only sets environment values. The dev deployment is Render (`render.yaml`); no separate challenge environment was provided. Vercel was not chosen for the API: a serverless API would run migrations on every cold start and split the in-memory state. The staff apps bake the API address in at build time (`NEXT_PUBLIC_API_URL`), so moving the API means rebuilding them. The API does not turn on TLS to Postgres itself; a database that requires it needs the setting in `DATABASE_URL` or a code change.

**Staff UI (change `polish-ui-production`).** UI hiding stays cosmetic; every rule is still checked in the API.
- *Themes.* Light and dark from one token stylesheet (`packages/ui/src/wb.css`); the device setting decides until the user picks. Tests check every text and badge color pair at 4.5:1 in both themes, and that component code holds no raw colors.
- *Confirmations.* Every irreversible action asks first, in its own modal; the panel hides until it closes and keeps what was typed (changes `confirm-over-panel`, `hide-panel-during-confirm`; John's pick over an in-panel step he found unclear).
- *Result modal* (`showResult()`). After a case action succeeds, it shows the outcome, applicant, new stage and what was created (for a booking: loan account, disbursement, amount, schedule rows), then focus returns to the case heading. Failures keep the toast and banner; non-case screens keep success toasts. John chose it for every case action over a disbursement-only modal, accepting one extra click.
- *Demo shortcuts* (change `restore-demo-shortcuts`, John's decision). The customer list shows each customer's planned outcome and reason ("Garcia, Lito Mendoza | Decline: credit score below 600"); picking one fills the seeded request, which the officer may change. Only the customer catalog returns this hint, to branch and loan officers (e2e tested). A real bank would show neither.
- *Customer picker* (change `searchable-customer-picker`). A shadcn Combobox filters the 16 loaded customers by name, Customer ID or CIF with the unit-tested `matchesCustomer`; John chose it over a hand-built one for its keyboard and screen reader behavior.
- *Deferred.* A browser test runner (screen-only Scenarios are walked and logged in `docs/ai-evidence-log.md`), dark mode on the landing page, and screenshots at 768 px.

**Next most valuable improvements.**
1. Outbox-based booking with retries, backoff and a reconciliation report against core (removes the D2 risk and covers LND-BKG-005).
2. Approval matrix by amount and grade, and second approver for large overrides (PRD 7.4).
3. Real document upload with virus scan behind a port.
4. Notifications and SLA escalation to team leads.
5. End-to-end browser tests (Playwright) for F1, F2 and the failure case.

---

**References.** WhiteBank Lending PRD Draft v0.1 (25 Nov 2026); challenge mechanics; participant guide reference stack; WhiteBank prototype (visual reference only). Build plan: `docs/build-plan.md`. AI assistance and verification: `docs/ai-evidence-log.md`. Tests: unit tests next to the code, API end-to-end tests in `apps/api/test/` (real PostgreSQL); latest counted run in build plan section 10.
