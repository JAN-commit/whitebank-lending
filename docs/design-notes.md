# WhiteBank Lending MVP - Product and Technical Design Notes

John Andrei Nicolas · AI'm Ready Product Engineer Challenge
Repository: https://github.com/JAN-commit/whitebank-lending · Version 0.2.0

---

## 1. Problem and scope

**Problem.** WhiteBank wants to see a working slice before committing to the full lending platform. The slice has to show that a personal loan can go from application to booking with decisions that are consistent and explainable, controls that hold even if someone bypasses the UI, and money that is never a centavo out or booked twice.

**Intended users (bank staff, in one back office app; the simulator toggles are a screen in it, PRD 5.1, ADR-002).**

| Role | Seeded users | Job |
|---|---|---|
| Branch officer | Grace Lim | Captures, scans (F3) and imports (F4) applications and submits them; cannot review or approve |
| Loan officer | Paolo Tan, Andrea Lim | Also reviews referrals, recommends, registers collateral (F5), records borrower acceptance |
| Approver | Rina Aquino (PHP 1,000,000, as in the PRD), Miguel Torres (PHP 150,000), Ben Castro (PHP 1,000,000) | Decides recommended cases within authority; votes in the credit committee (F5); decides restructures and write-offs (F7) |
| Loan operations | Marco Bautista, Ella Reyes, Lorna Pineda | Prepares a booking (maker) or confirms one another user prepared (checker); records lien and insurance (F5); follows up exceptions |
| Compliance | Diane Yu | Read-only on cases; AML escalations and audit log (F6) |
| Credit risk, tenant admin | Celia Ortiz, Leo Santiago | Drafts rule sets and runs the harness; the other person publishes; automation mode and kill switch (F8). |
| Collections | Jun Ramos | Delinquency feed, calls, promises, restructure and write-off proposals (F7) |

Borrowers are not users of WhiteBank Lending (PRD section 4). The challenge allows staff-assisted capture, so the borrower's consent, acceptance and signature are recorded by the officer as simulated steps.

**Chosen scope.** The core is the required slice: F1 (auto-approved, Maria Santos, PHP 150,000), F2 (thin file, statement analysis, counter-offer PHP 120,000) and the failure case (bureau outage to manual review; core timeout during booking retried with no duplicate). On the same engine, history, ports and booking path the app also runs F3 (payslip scan, income mismatch), F4 (partner intake), F5 (home loan: collateral, LTV, committee, amortizing schedule), F6 (AML escalation, borrower notice), F7 (collections), F8 (rule set governance, kill switch) and Reports RPT-001 to 005. Every simulated service has an outage and timeout mode.

**Success criteria.** (1) F1 and F2 run end to end in the UI, every state change in case history with actor and time. (2) Every decision replays from its stored inputs and rule set version with an identical result. (3) Roles, maker-checker and authority limits are enforced by the API and proven by tests that call it directly. (4) Schedules equal principal plus interest to the centavo; repeated or concurrent bookings create one loan and one payout. (5) A simulated outage never declines a customer and never duplicates a booking.

**Assumptions** (the PRD is silent on these; values live in seeded, versioned config).
- Product PL: PHP 20,000 to 500,000, 6 to 36 months, auto-approval limit PHP 300,000.
- Rule set PL-RS-2 (active; PL-RS-1 kept unchanged so its decisions replay): knockouts age 21-65, sanctions (from the KYC and AML screening), existing default, DTI above 50%. Bands: decline below 600, refer 600-699, approve 700 and above. Referral triggers: grey score, thin file or no hit, amount above auto limit, DTI 40-50%, declared vs verified income gap above 15%. Verified income is the figure on the applicant record (simulated KYC); without one, the declared income is used.
- Scorecard PL-SC-2 is an expert scorecard (PRD cold-start mode, LND-AIS-004), calibrated so the personas score as in the PRD and prototype: Maria 742 (A), Joel 612 (C). Debt-to-income includes the new installment, so it reads higher than the prototype's.
- SLA timers (SLA-1, wall-clock hours in the current status): manual review 4, referred 8, approval 4, offer 24, ready for booking 8, booking steps 2.
- Pricing: personal loan add-on rate per month by grade (A 1.20%, B 1.40%, C 1.60%). Home loan: PHP 1M to 15M, 60 to 240 months, 8.00% a year amortizing, LTV limit 80%, never auto-approved, paid to the developer account.
- Committee: any approver may vote whatever their limit; three votes, majority decides (John, 30 Nov). Collections: calls 08:00 to 20:00 Manila, no Sundays, 3 a day per account; promises up to 30 days ahead; write-off from 91 days past due; restructure 3 to 36 months. These follow common fair collection practice, not the PRD (build plan section 7).
- KYC and AML screening is a simulated service (identity check and sanctions screening, canned per applicant). Identity not verified refers the case. The existing-default flag stays on the applicant. Simulated services behind their own ports: KYC and AML screening (also the AML export), credit bureau, core banking, disbursement, e-signature, statement analysis, OCR, appraisal, delinquency feed, core servicing.
- Outage: never declined; the officer sees the case and can only retry, so no loan is approved without a score or screening (John's reading of "degrade to referral", LND-NFR-005).
- Booking and first disbursement happen in one checker action; disbursement is the full amount to the borrower.

**Explicit deferrals against the PRD.** Borrower apps (borrower actions are simulated buttons) and rejecting a counter-offer; salary loans; real document upload; credit memo; case assignment, SLA escalation, notifications; approval limits by grade; LTV exceptions; fraud, PEP and adverse media screening; collections SMS, field visits, agencies, payment allocation; model monitoring; reconciliation against core; repayments and accruals; RPT-006 and 007 and metrics without data; multi-tenancy; SSO/MFA; real integrations.

**Scope history.** On 28 Nov 2026 John cut the app to the required slice so every part could be defended line by line; on 30 Nov he restored F3 to F8 and Reports from his earlier full-scope build, so the submission covers the PRD excerpt. A flow not finished and tested by the freeze (1 Dec, 09:00) stays deferred. The risk taken is more code to explain in review.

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
    S8 --> S9["Ella, loan ops<br/>confirms: loan + payout<br/>(checker)"]
  end
  R --> B
  classDef check fill:#fff3cd,stroke:#b8860b
  class S6,S9 check
```

Highlighted steps are the two independent approvals. Amounts are PHP.

| # | Given / When / Then | Test |
|---|---|---|
| AC1 | Given Joel's complete application with consent, when Paolo submits, then status is REFERRED with reason codes RF_THIN_FILE and RF_GREY_SCORE, score 612, grade C, and suggestion PHP 100,000 / 36 | `flows.e2e-spec.ts` |
| AC2 | When Paolo requests bank statements, then INFO_REQUESTED with the SLA paused and recommending refused (409); when the upload is simulated, the statements are analysed (PHP 56,000 salary) and the case is back in REFERRED; a timeout is safe to retry | `f2-info-request.e2e-spec.ts` |
| AC3 | When Paolo recommends PHP 120,000 / 36 without a reason, then 400 OVERRIDE_REASON_REQUIRED and the case stays REFERRED; with a reason code and note, then RECOMMENDED with `isOverride = true` | `flows.e2e-spec.ts` |
| AC4 | When Paolo (a loan officer) calls approve, then 403; when Miguel (PHP 150,000) approves a PHP 400,000 case, then 403 AUTHORITY_LIMIT_EXCEEDED, the attempt is in history, and Rina can approve | `security.e2e-spec.ts` |
| AC5 | When Rina approves, then APPROVED with PHP 120,000 / 36 / 1.60% frozen on the application; when she returns it with a note, then it is back in REFERRED | `flows.e2e-spec.ts` |
| AC6 | Before acceptance, the officer sees core's disclosure (total interest PHP 69,120.00, total payable, installment), stored with the signature | `flows.e2e-spec.ts`, `prd-alignment.e2e-spec.ts` |
| AC7 | When Marco prepares, the server checks the pre-booking checklist; when Marco tries to confirm his own booking, then 403 MAKER_CHECKER; when Ella (another loan ops user) confirms, then one loan account for PHP 120,000 with a 36-row schedule that reconciles, and one disbursement | `booking.e2e-spec.ts`, `flows.e2e-spec.ts` |
| AC8 | Every step is in case history with actor, role, time and status change | `flows.e2e-spec.ts` |

---

## 3. System view

![System view: browser UI, NestJS API with guard, workflow, decision engine and booking, ports to simulated providers, PostgreSQL](system-view.svg)

- The UI hides actions a role cannot take; the API re-checks every rule (section 5).
- Each external service has its own interface (`packages/contracts/src/ports.ts`) bound to a simulated adapter in one module (`apps/api/src/simulators/`); a real provider replaces one binding. The feature modules (`packages/base`) cannot import a fake: the package dependencies forbid it (ADR-002). Each has `normal`, `outage` and `timeout` modes, switched on screen by the tenant admin or the loan operations supervisor, and simulated values are labelled in the UI. The F6 AML export is a second call on the KYC and AML port (same simulated provider, same toggle).
- Simulated core, core servicing and disbursement remember what they did per idempotency key, like real external systems. Per PRD principle P2, core calculates the schedule and quote; lending keeps a read-only snapshot taken at booking.
- Errors are RFC 9457 problem details with a stable `code`; the UI shows a plain-language title and the `detail`, never the code.

---

## 4. Application lifecycle and data

```mermaid
stateDiagram-v2
  [*] --> DRAFT: officer creates (one open per customer and product)
  DRAFT --> SUBMITTED: submit (limits, 3 consents), rule set pinned
  SUBMITTED --> APPROVED: engine APPROVE
  SUBMITTED --> REFERRED: engine REFER, or routed (kill switch, SHADOW, OFF)
  SUBMITTED --> DECLINED: knockout or score < 600
  SUBMITTED --> PENDING_MANUAL_REVIEW: KYC/AML screening or bureau outage/timeout
  PENDING_MANUAL_REVIEW --> APPROVED: retry decision (new record)
  PENDING_MANUAL_REVIEW --> REFERRED
  PENDING_MANUAL_REVIEW --> DECLINED
  REFERRED --> INFO_REQUESTED: officer requests documents (SLA paused)
  INFO_REQUESTED --> REFERRED: documents received, statement analysed
  REFERRED --> RECOMMENDED: officer recommends (override needs reason)
  RECOMMENDED --> APPROVED: approver within authority, or committee (secured)
  RECOMMENDED --> DECLINED: approver or committee declines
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

Each transition is one transaction: row lock on the application, state check (`409 INVALID_STATE` otherwise), update, and a `case_activities` row (actor, role, from/to status, details). A decline also logs the borrower notice and, for `KO_SANCTIONS`, opens the AML escalation in the same transaction. A secured case needs an appraisal within LTV before it is recommended, and lien, insurance and conditions before it is prepared. Rule sets (draft, in review, published) and collections (restructure, write-off) have their own small state machines with the same lock, check and activity row.

**How the decision record is created.** The decision service gathers inputs (applicant attributes, verified income from the payslip scan or else the applicant record, the officer's income basis, application terms, product limits, bureau report or the outage marker, and the as-of date in Asia/Manila), loads the rule set by the version pinned on the application, runs the pure engine and writes an append-only `decision_records` row with the full inputs snapshot, the result (rule results, score breakdown, reasons, suggestion, price), the routing (automation mode, kill switch) and the rule set and engine versions, in the same transaction as the status change. `GET /decisions/:id/replay` re-runs the engine on the stored inputs and compares structurally; a test that tampers with a stored input shows `matches: false`.

**How the loan account is created.** The maker's prepare evaluates the pre-booking checklist (consent, approval, terms within limits, signed, no existing loan) and creates one `bookings` row with a stable key `BK-<ref>`. The checker's confirm sends that key to core `createLoan`, verifies the returned schedule reconciles with the approved terms, then writes `loan_accounts` and `repayment_schedule`, then calls disbursement with key `DS-BK-<ref>` and writes `disbursements`.

**Main tables** (money columns are `bigint` centavos): applications, decision_records (append-only), recommendations, approvals (with the limit used), case_activities, bookings (unique per application; DB check maker <> checker), loan_accounts and disbursements (unique per application/loan), repayment_schedule, idempotency_keys, rule_sets (a published version never changes), case_documents (signed documents, scans, intake files and committee minutes with a SHA-256 hash; update and delete blocked by a trigger). Restored flows add collaterals, committee_votes, aml_escalations, a configuration change log and the collections tables, in one migration after `Init`.

---

## 5. Security boundaries

| Control | Rule | Where enforced | Proof |
|---|---|---|---|
| Authentication | Every route needs a valid JWT except login and the health check | Global `AuthGuard` | 401 test |
| Role permissions | Create, scan, intake, submit: branch or loan officer. Recommend, collateral, acceptance: loan officer. Approve, committee vote, restructure and write-off decisions: approver. Prepare booking, lien, insurance, confirm or retry booking: loan ops (never confirm your own). AML escalations and audit log: compliance only, read-only on cases. Rule set drafts: credit risk. Collections work: collections only, no applications. Reports: the six PRD 4.1 roles. Customer catalog: branch and loan officers only (income and obligations) | `@Roles()` on each route, checked by the guard after reloading the user from the DB (the token's claims are not trusted for role) | `security.e2e-spec.ts` and one e2e spec per restored flow, each with wrong-role `403` tests |
| Visibility | Approvers see a case only after it is recommended; loan ops only after it is approved. The list search (`?q=`, revamp-ui D13) repeats these conditions on every search branch, so it can only narrow what a role already sees | `canView()` in list and detail queries; `searchWhere()` in the list query | 403 and empty-list tests; `case-list-search.e2e-spec.ts` "Search never widens what a role sees" |
| Maker-checker: override | The officer recommends; a different user with the approver role decides; the service also rejects approver = recommender | `ReviewService.decideApproval` | role + service checks |
| Maker-checker: booking | The preparer cannot confirm or retry; any other loan ops user can (one PRD 4.1 role). Checked before the idempotency replay | `BookingService.confirm` and a DB check constraint `checked_by_id <> prepared_by_id` | API test and a direct SQL test |
| Authority limit | Approval amount must be at or below the approver's limit; the blocked attempt is audited in its own transaction. The same check, against the outstanding balance, applies to restructures and write-offs (F7) | `ReviewService.decideApproval`, collections service | at-limit and above-limit tests; Miguel blocked on a PHP 186,500 write-off |
| Secured decision | A single approval of a home loan gets `409 COMMITTEE_REQUIRED`; one vote per approver (`409 ALREADY_VOTED`, unique constraint); any approver may vote (John: the committee is the authority) | Collateral and approval services | `f5-home-loan.e2e-spec.ts` |
| Four eyes beyond cases | Rule set publish by someone other than the author (`403 MAKER_CHECKER`, DB check); a write-off or restructure is never approved by the collector who proposed it | Governance and collections services | `f8-governance.e2e-spec.ts`, `collections.e2e-spec.ts` |
| Override reason | A recommendation that differs from the engine suggestion needs a reason code and a note of 10+ characters | `ReviewService.recommend` | 400 test |
| Input validation | Amounts and tenors within product limits, integer centavos only, unknown fields rejected | DTO validation pipe + service checks against the product | 400 tests |
| Client form checks | Convenience only: shared Zod schemas send nothing while invalid; the API re-checks everything | `packages/ui/src/schemas/` | Schema tests; the 400 tests pass with no client |
| Rate limiting | 300 requests per 60 s per address and route, sign-in 10; counted before the auth check. `TRUST_PROXY` stays 0, so a forged `X-Forwarded-For` cannot buy a fresh counter | `ThrottlerGuard` before `AuthGuard` | `rate-limit.e2e-spec.ts` |
| Simulator toggles | Only the tenant admin and the loan operations supervisor change a mode (John, 30 Nov); other roles get `403`. Only those two see the Simulated services screen, while the API still lets every staff role read the modes: a deliberate UI-only difference, since reading changes nothing | `@Roles` on `PUT /simulators/:service`; `GET` open to signed-in staff | `simulators.e2e-spec.ts`, `permissions.spec.ts` |

**Code boundaries (ADR-004).** `pnpm lint` fails on a package import ADR-002 R2 does not allow, and on clock, randomness or NestJS/TypeORM in the engine and `shared` (lint, not a runtime sandbox).

**What the screens hide (cosmetic).** One shared rule, `can(user, action, case)` in `packages/ui/src/can.ts`, decides every button in the API's order; where a rule stops the user, a short note replaces the button, and links a role can never use are not rendered. One deliberate difference: above the approver's limit the screen hides approve, decline **and** return, while the API refuses only approve. John's decision: an over-limit case is read-only for that approver. The option not taken was hiding approve only.

Demo sign-in is an email and password form over seeded users with a shared test password and a "Demo accounts" dialog that fills the form ("equivalent controlled demo access"); production would use the bank's SSO with MFA (LND-PLT-001).

---

## 6. Three technical decisions

**D1. Money as integer centavos, add-on interest for personal loans, amortizing for secured home loans.**
- *Alternatives.* Postgres `numeric` with a decimal library; amortizing (declining balance) interest for personal loans too. Amortizing is used for the secured home loan (F5, ADR-001 R3a and R4 as amended 30 Nov 2026): integer annual basis points, monthly interest rounded half up, smallest whole-centavo installment, last row takes the rest; PHP 4,500,000 x 180 months at 8% gives PHP 43,004.35 a month and reconciles exactly.
- *Rationale.* Integers make exactness a property of the type: there is no rounding except where we choose it. Interest = principal x monthly rate x months, computed with BigInt and rounded once, half up. Each installment gets the floored share; the last takes the remainder, so the schedule sums to principal and interest exactly. A test checks this for 2,000 random amount/rate/tenor combinations, plus the pinned F1 example (PHP 150,000 x 1.20% x 24 = PHP 43,200.00 interest, PHP 8,050.00 a month).
- *Trade-offs and risks.* Add-on pricing hides a much higher effective rate, so the disclosure shows an indicative effective rate (IRR, display only). `bigint` maps to JS numbers behind a safe-integer guard (fine below PHP 90 trillion).
- *Reconsider if* the core product uses declining balance, fees or penalties, in which case lending must take every figure from the real core calculation API (already the pattern through `CoreBankingPort.quote`).

**D2. Layered duplicate protection for booking.**
- *Alternatives.* An idempotency key alone; optimistic locking with a version column; an outbox or saga.
- *Rationale.* Each layer covers a different failure: the row lock serialises concurrent confirms; the Idempotency-Key replays the stored response for a repeated request; the state check refuses a new request after disbursement (409 ALREADY_BOOKED); the stable booking key makes core and disbursement idempotent, which makes a retry after a timeout safe (core created the loan but the response was lost; the retry gets the same loan back); unique constraints are the last line if code is wrong. Tests fire five concurrent confirms and get one loan and one payout. Restructures, write-offs and recoveries (F7) use the same key pattern with core servicing.
- *Trade-offs and risks.* The external call happens while the application row is locked. With in-process simulators that is safe and simple; with a real core that can hang, it would hold a DB connection and block other actions on that case. Idempotency keys are stored only on success, so a failed attempt can be retried with any key.
- *Reconsider if* booking talks to a real network service: move to an outbox (commit "booking requested", call core from a worker with retries and backoff, reconcile from core events), keeping the same booking key.

**D3. Decision engine as a pure, versioned function with stored inputs.**
- *Alternatives.* A rules-engine library or DSL; rules stored as editable rows; an external decision service.
- *Rationale.* `decide(inputs, ruleSet)` reads nothing from the DB or clock, so the same inputs and rule set always give the same result: the decision record is replayable by construction and the engine is unit-tested without a database. The rule set version is pinned on the application at submission (LND-PC-006), so a rule change never changes an in-flight case. Order follows the PRD: knockouts first (they still apply during a bureau outage), then bureau availability, scorecard, bands, referral triggers. A bureau failure is an input and sends the case to Pending manual review, never a decline (LND-NFR-005).
- *Trade-offs and risks.* F8 lets credit risk change personal loan parameters through a draft, a harness that re-decides past cases from their stored inputs, and a four-eyes publish; structural changes (a new rule, the scorecard, the home loan rule set) still need code and a deploy. Routing (automation mode, kill switch) is applied after `decide()` by a second pure function and stored, so replay still holds. The scorecard is an expert scorecard, not a trained model, and returns no probability of default.
- *Reconsider if* risk teams need new rule types: a rules DSL behind the same draft, harness and publish flow.

---

## 7. Limitations and next steps

Fit for a demo on synthetic data, not for real borrowers. Each limit below is known, contained, and has a next step.

| Area | Limitation | What contains it today, or the next step |
|---|---|---|
| Sign-in token | 8-hour bearer token in session storage, no server-side revocation | The API refuses to start in production without `JWT_SECRET`. Next: the bank's SSO with MFA |
| Simulated services | KYC and AML, bureau and statement analysis answers are canned per persona; fraud, PEP and adverse media checks are not built | Each sits behind its own port; a real provider replaces one binding (section 3) |
| Demo controls | Any signed-in staff user can switch a simulated service to outage or timeout; only collections sets the collections demo clock (off in production, logged) | Demo only; with real providers and a real clock these switches would not exist. A real bank would limit simulator changes to an admin |
| Booking checker | Any second loan ops user can confirm; the PRD's supervisor checker is not modelled | Maker-checker in API and DB. Next: a supervisor flag |
| Restored flows | Restored on 30 Nov, a day before the deadline; OCR and intake read sample files; reports compute live with no date filter; vintage, roll rates, NPL and cure rates are not available (no history from core) | Each flow has its own e2e spec. Next: real upload behind the OCR port, report snapshots |
| Booking calls | Core and disbursement are called inside the transaction, with no automatic retry or circuit breaker | Layered duplicate protection (D2). Next: an outbox with retries and backoff |
| Outages and SLA | SLA timers are shown but never escalate; no notifications. A long outage stalls cases in manual review | The officer sees the case and can retry. Next: escalate to referral after the SLA, and notify team leads |
| Own loans in DTI | Loans booked at WhiteBank are not added to the obligations, so a customer with a disbursed loan can be approved for a second one | Next: add the customer's active installments, read from core |
| Draft edits | No optimistic lock on drafts: the last save wins | Steps after submit are row-locked and state-checked |
| Schedule dates | Same day each month, no holiday adjustment | Core owns the schedule (PRD P2) and its calendar |
| Rate limiting | Counters per IP and in memory: staff behind one NAT or proxy share a budget; counters reset on restart | Next: a Redis store and per-user keys |
| List search and paging | `ILIKE` search, no index, no server paging | Fine at demo volume. Next: a trigram index and paging |
| UI verification | No browser tests; `can()`, messages and navigation have Vitest tests; screens are walked by hand | Walks are logged in `docs/ai-evidence-log.md`. Next: Playwright |
| Demo hints | The customer list shows each seeded customer's planned outcome, to branch and loan officers only (e2e tested) | Demo aid by John's decision; a real bank would not show it |
| Hosting | Render free plan: services sleep after 15 minutes idle; the free database expires after 30 days | The back office waits and retries `GET /api/health` |

**Deployment.** The API and back office ship as container images; the dev deployment is Render (`render.yaml`). A serverless API was not chosen: it would run migrations on every cold start and split the in-memory state. **Staff UI.** Every irreversible action asks for confirmation in a dialog and ends in a result; light and dark themes are contrast-tested at 4.5:1.

**Next most valuable improvements.** (1) Outbox-based booking with retries and a reconciliation report against core (removes the D2 risk, LND-BKG-005). (2) Approval matrix by amount and grade (PRD 7.4). (3) Real document upload with virus scan behind a port. (4) Notifications and SLA escalation. (5) Playwright tests for F1, F2 and the failure case.

---

**References.** WhiteBank Lending PRD Draft v0.1 (25 Nov 2026); challenge mechanics; participant guide; WhiteBank prototype (visual reference). Build plan and latest counted test run: `docs/build-plan.md`. AI assistance: `docs/ai-evidence-log.md`. Tests: next to the code, e2e in `apps/api/test/` (real PostgreSQL).
