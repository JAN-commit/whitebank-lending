# WhiteBank Lending MVP - Build Plan

Status: approved by John (28 Nov 2026). Confirmed: TypeORM; prototype-derived numbers (7.2); officer records borrower acceptance (7.3); two approvers, Rina PHP 1M as in the PRD and Miguel Torres PHP 150k as a junior approver for the limit demo (section 1; Jose Santos PHP 250k and Teodoro Lim PHP 5M were replaced on 28 Nov 2026 to match the test workbook); booking checker is any loan operations user who did not prepare the booking (7.5; on 28 Nov 2026 John made it a separate supervisor role, and on 30 Nov 2026 he went back to one loan operations role so the roles match the PRD 4.1 table). No separate challenge dev environment was provided; the MVP is deployed on Render (section 10). Deadline: Tue 1 Dec 2026, 12:00 noon. Scope narrowed on 28 Nov 2026 by John to the required slice (section 10, "Scope narrowed"); on 30 Nov 2026 John restored flows F3 to F8, Reports and the four other PRD 4.1 roles from his earlier full-scope build (section 10, "Deferred flows restored"), eight roles in all (section 1).

Scope in one line: a staff web app that takes a **personal loan** from application, through an automated credit decision, through referral review and approval within authority limits, to idempotent booking and disbursement in a simulated core banking service. Flows F1 (auto-approve) and F2 (referred, counter-offer) from the PRD, plus one failure case (bureau outage) and one safe-retry case (core banking timeout during booking). That slice is the core of the submission. Since 30 Nov 2026 the same app also runs the other PRD flows on the same engine, case history, ports and booking path: F3 branch-assisted capture, F4 partner intake, F5 secured home loan and credit committee, F6 AML escalation, F7 collections, F8 rule set governance, and Reports LND-RPT-001 to 005.

Sources: challenge mechanics (official rules), PRD excerpt v0.1, participant guide (stack), prototype (reference only). Where they are silent, the assumption is listed in section 7.

---

## 1. Roles and users (seeded, synthetic)

| Role | Seeded user | Can | Cannot |
|---|---|---|---|
| `BRANCH_OFFICER` | Grace Lim | Create/edit draft, submit, view all applications; scan ID and payslip (F3); partner spreadsheet and email intake (F4) | Review, recommend, retry decision, record acceptance, approve, book |
| `LOAN_OFFICER` | Paolo Tan, Andrea Lim | Create/edit draft, submit, view all applications, review referrals, recommend approve/decline/counter-offer, record borrower acceptance (simulated e-sign), retry decision after outage; scan and intake (F3, F4); register collateral and request the appraisal (F5); reports | Approve, vote in committee, book, disburse |
| `APPROVER` | Rina Aquino (limit PHP 1,000,000, PRD F2), Miguel Torres (limit PHP 150,000), Ben Castro (limit PHP 1,000,000, third committee member) | View recommended cases, approve or decline within own authority limit, return to officer; vote on secured cases in the credit committee (F5); approve or reject restructures and write-offs within authority (F7); reports | Create applications, recommend, change the recommended terms, book, a single approval of a secured case (`409 COMMITTEE_REQUIRED`) |
| `LOAN_OPS` | Marco Bautista, Ella Reyes, Lorna Pineda | View approved cases, prepare a booking (maker), confirm or retry a booking another loan ops user prepared (checker), follow up booking exceptions; record lien, fire and MRI insurance and committee conditions on a secured case (F5) | Confirm or retry a booking they prepared (`403 MAKER_CHECKER`), create, recommend, approve, reports |
| `COMPLIANCE` | Diane Yu | Read every case and the audit log; review and export AML escalations (F6); read the Decisioning screen and run the harness with full names (F8); reports | Any case-changing action (`403`), draft or publish rule sets, switch automation |
| `CREDIT_RISK` | Celia Ortiz | Draft personal loan rule sets, run the harness, submit; publish or reject another person's draft; set automation mode and kill switch (F8); reports | Approve own draft (`403 MAKER_CHECKER`), any case work |
| `TENANT_ADMIN` | Leo Santiago | Publish or reject rule set drafts (never own), automation mode and kill switch, run the harness (F8); reports | Draft rule sets, any case work |
| `COLLECTIONS` | Jun Ramos | Load the delinquency feed, work the collector queue, log calls and promises, propose restructures, recommend write-offs, record recoveries, set the collections demo clock (F7); reports | See applications, approve a restructure or write-off |

The first four roles are the PRD 4.1 rows the required slice (F1, F2, failure case) uses; since 30 Nov 2026 loan operations is one role (change `merge-loan-ops-roles`). The other four PRD 4.1 role templates were deferred on 28 Nov 2026 and restored on 30 Nov 2026 with flows F6, F7 and F8 and Reports; the platform operator is phase 2 in the PRD. Every staff role may change a simulator mode (a demo control). Report access (LND-RPT-001 to 005) follows PRD 4.1: loan officer, approver, collections, credit risk, compliance and tenant admin.

The PRD's platform operator (Kim Navarro) is phase 2 and not seeded.

Staff names follow the PRD 4.1 personas (Grace Lim, Paolo Tan, Rina Aquino, Marco Bautista, Jun Ramos, Celia Ortiz, Diane Yu, Leo Santiago), the prototype (Andrea Lim, Ella Reyes, Ben Castro) and the test workbook (Miguel Torres, Lorna Pineda). Seeded applicants use the PRD personas: Maria Santos (F1, PHP 150,000), Joel Reyes (F2, PHP 200,000), Ramon Cruz (F6 sanctions decline, PHP 50,000) and Carlo Mendoza (`CUST-017`, F5 home loan, PHP 4,500,000 over 180 months). F3 uses Liza Navarro (declared PHP 85,000, payslip PHP 64,000); F4 uses the Cordillera Foods spreadsheet (Hannah Lopez, Mark Dela Cruz, Ana Dizon) and Paulo Esguerra's emailed bundle. F7 uses synthetic feed loans (for example LN-2025-0387 at 34 days past due, LN-2024-0874 at 128, LN-2024-0918 at 102 with PHP 186,500 outstanding, which shows Miguel Torres' write-off authority block); feed borrowers have synthetic names that reuse no seeded staff or applicant name. The PHP 400,000 personal loan authority-limit case uses Rafael Gomez (the tests and the README use PHP 400,000; his seeded demo request is PHP 500,000, and both are above Miguel's PHP 150,000 limit).

Known differences from PRD 4.1 (kept on purpose, see section 7): the branch officer sees all applications, not only own and branch queues (no branch scoping); counter-offers are proposed by the loan officer and approved as recommended, so the approver does not change terms.

Sign-in: email + shared demo password (documented in README, seed only), API issues a JWT. Every request re-loads the user and role from the DB; the token is not trusted for role.

---

## 2. Loan lifecycle (state machine)

```
                 edit
               +------+
               v      |
            [DRAFT] --+
               | submit (validates product limits, completeness)
               v
          [SUBMITTED] ---- decision engine runs (synchronous) ----+
               |                     |                  |         |
     approve band, no triggers   any referral trigger   knockout or   KYC/AML or bureau outage/timeout
               v                     v               score < 600       v
        (auto-approve)          [REFERRED]              v        [PENDING_MANUAL_REVIEW]
               |                     |            [DECLINED]          |  officer: retry decision
               |                     | <-> [INFO_REQUESTED]           |
               |                     |   (documents, F2 steps 3-5)    |
               |                     | officer recommends             |  (new decision record)
               |                     v   (approve / decline /         +--> back through engine
               |              [RECOMMENDED]   counter-offer)
               |                |    |    \ approver: return to officer -> [REFERRED]
               |  approver approves  |  approver declines
               |   within limit      v      (secured: credit committee, 3 votes, majority decides)
               |                |  [DECLINED]
               v                v
             [APPROVED] (approved amount/tenor/rate frozen on the application)
               | officer records borrower acceptance + e-sign (simulated)
               v
        [READY_FOR_BOOKING]
               | loan ops prepares booking (maker) -> creates booking request + idempotency key
               v
        [BOOKING_PENDING_CHECK]
               | another loan ops user, not the maker, confirms (checker) -> core.createLoan + disbursement.disburse
               v                                  \ core/disbursement failure
           [BOOKED] -> [DISBURSED]               [BOOKING_FAILED] -- retry (same key) --> back to confirm path
```

Rules:
- Every transition is a single DB transaction: `SELECT ... FOR UPDATE` on the application row, state check, update, case activity row. A transition from the wrong state returns `409 INVALID_STATE`.
- An auto-approved case goes straight from `SUBMITTED` to `APPROVED` (the decision record shows it was automatic); there is no separate `AUTO_APPROVED` status.
- A disbursement failure after a successful booking leaves the case `BOOKED`; the same confirm call retries only the payout.
- `DECLINED` and `DISBURSED` are terminal.
- An approver whose limit is below the approved amount gets `403 AUTHORITY_LIMIT_EXCEEDED`; the case stays `RECOMMENDED`; the screen tells that approver "Above your approval limit. Needs a higher approver." (escalation = another approver with enough authority acts).
- Bureau outage never declines. Knockouts that do not need the bureau (age, sanctions) still decline during an outage.
- Routing (F8): after the engine runs, the product's automation mode and kill switch decide where the case goes. Knockout declines and manual review always apply as decided; any other outcome goes to `REFERRED` when the kill switch is on or the mode is `SHADOW` or `OFF`, with the engine's outcome kept as the reason. The routing is stored on the decision record.
- Every decline logs `BORROWER_NOTIFIED` with a plain notice (no sanctions, scores or codes). A `KO_SANCTIONS` decline also opens one AML escalation for Compliance in the same transaction (F6).
- F3: a draft can carry an ID and a payslip scan. When the payslip income differs from the declared income by more than the rule set tolerance, submit is refused until the officer chooses the payslip or the declared income (`INCOME_CONFIRMED`). F4 intake creates `DRAFT` applications with channel Email intake.
- F5: a secured case is never auto-approved. Before recommending, the loan officer registers the collateral and gets the appraisal (LTV within 80%). A recommended secured case is decided by three approver votes, not a single approval; the approved case needs lien, insurance and committee conditions recorded before the booking is prepared, and pays out to the developer account.
- Outside the application: rule sets go `DRAFT` -> `IN_REVIEW` -> `PUBLISHED` or `REJECTED` (four eyes, F8). Collections (F7) works feed loans, not applications: a restructure goes `REQUESTED` -> `PROPOSED` -> approved and `BOOKED` once in core servicing, or `REJECTED`; a write-off goes `RECOMMENDED` -> approved -> `WRITTEN_OFF`, then recoveries. Every collections step writes a collections activity row.

---

## 3. Data model (PostgreSQL via TypeORM, money = `bigint` centavos)

| Table | Key columns | Notes |
|---|---|---|
| `users` | id, email (unique), name, role, `authority_limit_centavos` (approvers), password_hash | Seeded |
| `applicants` | id, full_name, first_name, middle_name, last_name (name parts as in core, for sorting by last name; change `revamp-ui`), ref, cif, birth_date, employer, employment_years, declared_monthly_income_centavos, verified_monthly_income_centavos, monthly_obligations_centavos, existing_default, salary_crediting_customer, bureau_profile_key, demo_hint (json, never selected by default) | Seeded synthetic. `bureau_profile_key` selects the simulated bureau response |
| `products` | id, code `PL`, name, min/max_amount_centavos, min/max_tenor_months, auto_approve_limit_centavos, active_rule_set_version, version (rates by grade live in the rule set) | Seeded: PL, PHP 20,000-500,000, 6-36 months, auto-approve limit PHP 300,000 |
| `rule_sets` | id, version (unique, e.g. `PL-RS-1`), config (json: knockouts, triggers, scorecard, bands, thin-file cap), created_at | Seeded and immutable; a change is a new version; decisions reference it |
| `applications` | id, ref (`APP-0001`), applicant_id, product_id, requested_amount_centavos, requested_tenor_months, purpose, status, version, approved_amount/tenor/rate_bp, created_by, timestamps | Status = state machine above |
| `decision_records` | id, application_id, sequence, rule_set_version, engine_version, inputs (json snapshot: applicant attrs, application terms, bureau response or outage marker), score, grade, outcome (`APPROVE`/`REFER`/`DECLINE`/`PENDING_MANUAL_REVIEW`), result (json: rule results, reason codes, triggers, suggestion), created_at | Append-only. `GET /decisions/:id/replay` re-runs the pure engine on stored inputs and must match |
| `recommendations` | id, application_id, decision_record_id, officer_id, action (`APPROVE`/`DECLINE`/`COUNTER_OFFER`), amount/tenor, is_override, override_reason_code, note, active | Override = differs from engine suggestion; reason required (400 otherwise) |
| `approvals` | id, application_id, recommendation_id, approver_id, action (`APPROVE`/`DECLINE`/`RETURN`), amount_centavos, limit_at_time_centavos, note | Stores the limit used for the check |
| `case_activities` | id, application_id, actor_id (null = system), action, from_status, to_status, details (json), created_at | Written in the same transaction as each change |
| `bookings` | id, application_id (unique), booking_key (unique, `BK-` + application), prepared_by_id, checked_by_id, status (`PENDING_CHECK`/`FAILED`/`BOOKED`/`DISBURSED`), attempts, last_error | DB check: `checked_by <> prepared_by` |
| `loan_accounts` | id, application_id (unique), core_reference (unique), principal_centavos, total_interest_centavos, rate_bp_monthly, tenor_months, booked_at | Unique constraints are the last line against duplicates |
| `repayment_schedule` | id, loan_account_id, installment_no, due_date, principal_centavos, interest_centavos, total_centavos | unique(loan_account_id, installment_no) |
| `disbursements` | id, loan_account_id (unique), amount_centavos, external_reference (unique), destination, disbursed_at | One per loan |
| `idempotency_keys` | key (pk), scope, request_hash, response_status, response (json), created_at | Same key + different body = `422`; same key + same body = replay stored response |
| `case_documents` | id, application_id, kind, title, source (`GENERATED`/`BORROWER_UPLOAD`), content, sha256, signature_ref, created_at | unique(application_id, kind); update and delete blocked by a trigger |
| `simulator_settings` | service (`credit_bureau`, `kyc_aml`, `core_banking`, `disbursement`, `e_signature`, `statement_analysis`, and since 30 Nov 2026 the OCR, appraisal, delinquency feed and core servicing services), mode (`normal`/`outage`/`timeout`) | Changed by any signed-in staff user (demo control) |

Simulated core banking keeps its own tables (`sim_core_loans`, keyed by our idempotency key) so it behaves like an external system: calling it twice with the same key returns the same account. Simulated core servicing does the same for restructures and write-offs.

**Added on 30 Nov 2026 by one migration, `RestoreFullScope`, after `ApplicantNameParts`** (design D2: `Init` is not edited, so an existing database migrates forward; `down()` drops everything it adds):

| Area | Tables and columns |
|---|---|
| F3 capture | On `applications`: the scans (ID and payslip readings) and the income choice (`VERIFIED`/`DECLARED`); scans are also stored as case documents |
| F4 intake | `applications.channel` also allows `EMAIL_INTAKE`, with the intake source and row flags; the intake file is a case document |
| F5 home loan | On `products`: secured flag, pricing method (`ADD_ON`/`AMORTIZING`), annual rate in bp, LTV limit. `collaterals` (one per application: title, appraisal value and reference, lien, fire and MRI insurance, developer account). `committee_votes` (unique per application and approver). On `applications`: approved annual rate and the committee resolution; on `loan_accounts`: `rate_bp_annual` |
| F6 compliance | `aml_escalations` (one per application, `OPEN`/`EXPORTED`, reviewer, note, export reference) |
| F8 governance | On `rule_sets`: status (`DRAFT`/`IN_REVIEW`/`PUBLISHED`/`REJECTED`), base version, author, reviewer, notes, with a check that the reviewer is not the author. On `products`: automation mode and kill switch. On `decision_records`: `routing`. A configuration change log with actor, role and time |
| F7 collections | `collection_accounts`, `collection_activities`, `collection_contacts`, `collection_promises`, `restructures`, `write_offs`, `recoveries` (idempotency key unique), `collection_feed_runs`, and the simulated `sim_core_servicing` |

Seeds add the home loan product with rule set `HL-RS-1`, the new users and applicants (section 1), sample intake files, feed loans, appraisal titles and KYC profiles.

---

## 4. Decision engine (pure function, versioned)

`decide(inputs, ruleSet) -> DecisionResult`. No DB, no clock, no randomness inside; the service gathers inputs (applicant, application, bureau response) and stores both inputs and result. Engine version `engine-1.2.0` since 30 Nov 2026 (design D3): the inputs added for F3, F5 and F8 are optional, so records stored by `engine-1.1.0` still replay as matching. The values below are those of `PL-RS-2`; since F8 a published rule set can change them for new submissions, and each case keeps the version pinned at submit.

1. **Knockouts** (decline, reason code each): age outside 21-65 at application date (`KO_AGE`); sanctions/watchlist match from the KYC and AML screening (`KO_SANCTIONS`; not run if the screening failed); existing default (`KO_DEFAULT`); DTI including the new installment above 50% (`KO_DTI`).
2. **Services**: if the KYC and AML screening or the bureau call failed (outage/timeout), stop -> `PENDING_MANUAL_REVIEW` with `RF_KYC_UNAVAILABLE` and/or `RF_BUREAU_UNAVAILABLE` (screening first).
3. **Scorecard** (`PL-SC-2` in the active `PL-RS-2`; `PL-SC-1` stays for replay of older records; integer points, calibrated so the PRD examples score as in the PRD: Maria 742 (A), Joel 612 (C)): base + bureau file depth + delinquencies (24m) + utilisation + DTI band + employment years + existing salary-crediting customer.
4. **Bands**: score >= 700 approve band, 600-699 referral band, < 600 decline (`DC_LOW_SCORE`). Grade A >= 740, B 700-739, C 600-699 (matches the PRD examples: Maria 742 is A, Joel 612 is C).
5. **Referral triggers** (any one refers, each with a code): score in referral band (`RF_GREY_SCORE`), thin file or no hit (`RF_THIN_FILE`), amount above product auto-approve limit (`RF_ABOVE_AUTO_LIMIT`), DTI 40-50% (`RF_DTI`), declared vs verified income gap > 15% (`RF_INCOME_MISMATCH`), identity not verified by KYC (`RF_KYC_IDENTITY`), officer kept a declared income above the verified one (`RF_DECLARED_INCOME_KEPT`, F3), secured product (`RF_SECURED_COMMITTEE`, F5: every home loan that is not declined goes to committee). Knockouts and the low-score decline win over every trigger.
   Verified income is the payslip scan's income when it is above zero (source `PAYSLIP_SCAN`), otherwise the applicant record (`APPLICANT_RECORD`); the source and the officer's income basis are stored in the inputs. When the officer chose `DECLARED`, affordability uses the declared income.
6. **Suggestion** for referred cases: approve at requested amount, or capped (thin file cap PHP 100,000; DTI cap = max amount that keeps DTI <= 40%), rounded down to PHP 1,000. This is what an officer's recommendation is compared to for override detection.
7. **Pricing**: personal loan: monthly add-on rate by grade (A 1.20%, B 1.40%, C 1.60%), stored as basis points. Home loan (`HL-RS-1`): 8.00% a year amortizing (800 bp a year, ADR-001 R3a); affordability uses the amortizing installment.
8. **Routing** (F8, `routing.ts`): automation mode (`LIVE`/`SHADOW`/`OFF`) and kill switch, applied after the outcome (section 2). Stored on the decision record and replayed with it.
9. **Harness** (F8, `harness.ts`): re-decides the latest decision of every past personal loan case from its stored inputs with a candidate rule set, and returns before and after per outcome. It changes no case.

---

## 5. Money and schedule (integer centavos)

- All amounts are integer centavos (`bigint` in DB, `bigint` in arithmetic). API accepts and returns centavos; the UI formats `PHP 150,000.00`.
- Add-on interest: `total_interest = round_half_up(principal * rate_bp * tenor / 10_000)` computed in integers.
- Installments: `principal_i = floor(P / n)`, `interest_i = floor(I / n)` for i < n; the last installment takes the remainder. So `sum(principal_i) = P` and `sum(interest_i) = I` exactly.
- Due dates: monthly from the booking date, same day of month, clamped to month end.
- Example to pin in tests: PHP 150,000 x 24 months at 1.20%/month -> interest PHP 43,200.00, installment PHP 8,050.00.
- Amortizing (home loan, restored 30 Nov 2026, ADR-001 R3a and R4): monthly interest `round_half_up(balance * annual_bp / 120_000)` on the declining balance; the installment is the smallest whole-centavo payment whose last installment is not larger; the last row takes the remaining balance, so the schedule reconciles exactly. Pinned: PHP 4,500,000 x 180 months at 800 bp a year -> first interest PHP 30,000.00, installment PHP 43,004.35. The loan account stores the annual rate only.
- LTV is stored in tenths of a percent, rounded half up (PHP 4,500,000 on a PHP 5,600,000 appraisal = 80.4%). Report rates are integer tenths of a percent, half up, `null` on a zero denominator.
- Disclosed limitation: add-on rate; core shows an indicative effective monthly rate (IRR, display only), not a regulatory EIR/APR; no penalties, no accrual (core owns those per PRD).

---

## 6. Acceptance criteria

### F1 - auto-approved personal loan (Maria Santos, PHP 150,000 / 24 months)
1. GIVEN officer Paolo signed in, WHEN he creates and submits Maria's application within product limits, THEN status becomes `APPROVED` (automatically) with a decision record (score in approve band, grade, rule set `PL-RS-2` pinned at submission, all rule results, no triggers).
2. GIVEN the stored decision record, WHEN replay is called, THEN the recomputed result equals the stored one.
3. WHEN Paolo records borrower acceptance and e-sign (simulated), THEN status `READY_FOR_BOOKING`.
4. WHEN Marco (loan ops) prepares booking and Ella (loan ops) confirms, THEN one loan account, 24 schedule rows summing exactly to principal + interest, and one disbursement exist; status `DISBURSED`.
5. WHEN Marco tries to confirm or retry his own booking, THEN `403 MAKER_CHECKER` and nothing is booked. WHEN Ella prepares and Marco confirms, THEN the loan is booked once with Ella as preparer and Marco as checker.
6. Case history lists every step with actor and time.

### F2 - referred thin-file applicant with counter-offer (Joel Reyes, PHP 200,000 / 36 months)
1. WHEN Paolo submits Joel's application, THEN status `REFERRED` with reason codes `RF_THIN_FILE` (and `RF_GREY_SCORE` if the score lands there) and suggestion approve PHP 100,000 / 36.
2. The case review screen shows applicant data, rule results, score, reason codes, referral trigger, and suggestion.
3. WHEN Paolo recommends a counter-offer of PHP 120,000 / 36 without a reason, THEN `400 OVERRIDE_REASON_REQUIRED`; with a reason code and note, THEN `RECOMMENDED` and the override is recorded.
4. WHEN approver Rina (limit PHP 1,000,000, as in the PRD) approves, THEN `APPROVED` with approved terms PHP 120,000 / 36 frozen on the application.
5. Booking as in F1 uses the approved terms, not the requested ones.

### Negative and failure criteria (all automated)
- Amount below PHP 20,000 or above PHP 500,000, tenor outside 6-36, missing fields -> `400` with field errors; nothing is persisted as submitted.
- Officer calling approve, approver calling book, ops calling recommend -> `403`.
- Approver above limit (Miguel, PHP 150,000, on a PHP 400,000 case) -> `403 AUTHORITY_LIMIT_EXCEEDED`; Rina can approve it.
- Same user as recommender and approver, or preparer and checker -> `403 MAKER_CHECKER`.
- Booking confirm by the maker with the key of an earlier confirm -> `403 MAKER_CHECKER`, never the stored response.
- Booking confirm sent twice (same key, or two concurrent requests) -> exactly one loan account and one disbursement; the second call returns the first result.
- Bureau outage on -> new submission goes to `PENDING_MANUAL_REVIEW` (not declined); after restore, retry produces a second decision record and a normal outcome.
- Core banking `timeout` mode (account created in core, response lost) -> booking `FAILED`; retry with the same key finds the existing core account, no duplicate.
- Sanctions hit, age 67, DTI 55% -> `DECLINED` with knockout reason codes.
- More than 10 sign-in attempts, or more than 300 requests to one route, from one address within 60 s -> `429 RATE_LIMITED` with `Retry-After`; the screen says "Too many attempts". Counted before the auth check, so requests with no token count too (added to scope 28 Nov 2026, John).

---

## 7. Assumptions (to record in design notes)

1. The required slice is the personal loan (`PL`). Salary loans are out of scope. The secured home loan (`HL`, flow F5), deferred on 28 Nov 2026, was restored on 30 Nov 2026; its terms are item 14.
2. Product limits, auto-approve limit, bands, scorecard, rates and approver limits are not in the PRD; values above are mine (shaped by the prototype) and live in seeded, versioned config.
3. Staff capture the application (branch/officer-assisted). There is no borrower app: borrower actions (consent, uploading requested documents, accepting and e-signing the offer) are recorded by staff as simulated steps. Bank statement analysis, e-signature and document reading (OCR, for F3 scans and F4 intake files) are simulated services behind ports; intake reads sample files, there is no real upload.
4. KYC and AML screening is a simulated service behind its own port (`KycAmlPort`, toggle `kyc_aml`), with canned results per applicant (added 28 Nov 2026, change `add-kyc-aml-screening`). The existing-default flag stays on the applicant (credit history), and fraud checks are deferred. The services called live, each with an outage/timeout toggle, are KYC and AML screening, the bureau, core banking, disbursement, e-signature and statement analysis, and since 30 Nov 2026 OCR, appraisal, the delinquency feed and core servicing. The F6 AML export is a second call on the KYC and AML port and shares the `kyc_aml` toggle, because it is the same simulated AML provider (design D4). John's policy (28 Nov 2026): identity not verified refers to a loan officer (never a decline on its own); while screening is unavailable the case waits in manual review and can only be retried, so no loan is approved without a completed screening.
5. Booking maker-checker: one loan ops user prepares and another loan ops user who did not prepare it confirms. PRD 4.1 lists one "Loan operations" role and adds that "a loan operations supervisor approves each booking as checker". John's reading (30 Nov 2026, change `merge-loan-ops-roles`): the supervisor capacity is not modelled, any second loan ops user is the checker, and maker-checker holds in the API and the database. This reverses the 28 Nov 2026 separate `LOAN_OPS_SUPERVISOR` role; a supervisor flag on the user was also considered and not taken (the mechanics only require that the preparer cannot approve). Limitation: any second loan ops user can release a loan; a supervisor-only checker is a next step.
6. Booking and first disbursement happen in the same checker action; disbursement is a single full amount to the borrower's account, or to the developer account for a secured home loan.
7. One loan officer can work any case, and the branch officer sees all applications (no branch scoping or assignment queues).
8. All amounts in PHP; dates in Asia/Manila.
9. An approver above their authority limit is blocked (`403 AUTHORITY_LIMIT_EXCEEDED`, audited); the case stays in the shared approver queue for an approver with a higher limit. There is no automatic escalation routing.
10. The borrower can only accept an approved offer or counter-offer; rejecting it in the app is not modelled.
11. A bureau or screening outage goes to `PENDING_MANUAL_REVIEW`, where the loan officer can only retry the decision. This is John's reading of LND-NFR-005 and LND-IH-003 ("degrade to referral", "refer to human") and the mechanics' "manual review instead of declining it": a person handles the case and it is never declined, but no one approves without a bureau report and score. Limitation: a long outage stalls the case; escalation to referral after the SLA is a next step, not built.

Added 30 Nov 2026 with the restored flows (John's decisions, recorded as assumptions because the PRD is silent on the values):

12. **Credit committee (design D11).** Any approver may vote on a committee case, whatever their single-approval limit: the authority for a secured decision is the three-vote committee, not one approver's limit. One vote per approver; at three votes the majority decides, and approve with conditions counts as approve. Seeded committee: Rina Aquino, Miguel Torres, Ben Castro. Option not taken: only approvers whose limit covers the amount (needs three PHP 4.4M+ approvers, and no source asks for it).
13. **Fair collection rules and collections bounds (design D12).** Calls only 08:00 to 20:00 Manila time, never on Sundays, at most 3 staff calls per account a day; promises dated today up to 30 days ahead, at most the outstanding balance. Write-off only at 91 days past due or more. Restructure tenor 3 to 36 months with a payment holiday of up to 3 months. These come from common fair debt collection practice, not from the PRD.
14. **Home loan (design D13).** PHP 1,000,000 to 15,000,000, 60 to 240 months, 8.00% a year amortizing, LTV limit 80%, never automatically approved (always referred with `RF_SECURED_COMMITTEE`), fire and MRI insurance and the lien before booking, payout to the developer account. LTV exceptions are not offered (deferred, section 8): a recommendation above the LTV limit is refused with the largest amount within it, rounded down to PHP 100,000.
15. **Rule set parameter bounds (design D12, F8).** Decline-below score 300 to 900; approve-minimum above it, at least 700 and at most 900; minimum age 18 to 30; maximum age 55 to 75 and above the minimum; debt-to-income cap 30% to 80%; DTI referral at least 20% and below the cap; income mismatch tolerance 5% to 50%; thin-file cap within product limits. Only personal loan rule sets are governed; `HL-RS-1` is seeded and not editable.
16. **Intake files (design D13, F4).** Spreadsheets `xlsx` or `csv`, email bundles `pdf`, `jpg`, `jpeg`, `png` or `eml`, each up to 10 MB (declared size; real upload stays deferred). Consents are never taken from a file; staff record them on the draft.
17. **Collections demo clock (design D14).** Only `COLLECTIONS` may set or clear a simulated time, only while demo controls are on (off in production), and it affects the collections rules only (contact hours, Sundays, promise dates, days past due), never a loan decision. Every set and clear is logged. Option not taken: the tenant admin sets it (needs a second sign-in during the demo).
18. **Simulator control (design D7).** Every signed-in staff user, the restored roles included, reads and changes the simulator modes, as before the restore (John, 29 Nov: a demo control; a real bank would limit it to an admin).

## 8. Explicit deferrals (vs PRD)

Current list, the same as the deferrals in design notes section 1. Section 10 records what was added after this plan was approved (F2 information requests, PRD alignment, rate limiting), the scope cut of 28 Nov 2026 and the restore of 30 Nov 2026.

Flows F3 to F8, Reports LND-RPT-001 to 005 and the `COLLECTIONS`, `COMPLIANCE`, `CREDIT_RISK` and `TENANT_ADMIN` roles were deferred on 28 Nov 2026 and restored on 30 Nov 2026 (section 10). A restored flow that is not finished and tested by the freeze (1 Dec 2026, 09:00) is removed and listed here again, with the reports that depend on it (design D10).

Still deferred: borrower apps and self-service (borrower actions are simulated buttons); borrower rejection of a counter-offer; salary loans; real document upload (scans and intake read simulated sample files); credit memo; case assignment, SLA escalation and notifications; second approver for large overrides and approval limits by grade; LTV exceptions on home loans; editing the home loan rule set; fraud checks, PEP and adverse media screening, and ongoing KYC monitoring; collections SMS, field visits, agency assignment, strategy configuration and payment allocation from core (so promises are never marked kept); model registry, drift and fairness monitoring; reconciliation report against core; repayments and accruals; split disbursements; report metrics without data (vintage curves, roll rates, NPL ratio, promise-kept and cure rates, auto-approved loan performance: returned as not available with the reason), report date filters, LND-RPT-006 scheduled exports and LND-RPT-007 regulatory extracts; a separate admin app (its screens are in the back office); multi-tenancy and a tenant id on every record; SSO/MFA; raw external call logs; PD output; real integrations of any kind.

---

## 9. Ordered build list

Backend first; each item lands with its tests.

1. **Foundation**: TypeORM migrations, entities from section 3, seed script (users, applicants, product, rule set), auth (login + JWT), `RolesGuard` + current-user decorator, error format (RFC 9457 problem details), case activity writer.
2. **Simulator interfaces**: `CreditBureauPort`, `CoreBankingPort`, `DisbursementPort` with fake adapters, `simulator_settings` toggle (`normal`/`outage`/`timeout`) + endpoint. Unit tests per mode.
3. **Applications**: create/update draft, submit with validation against product limits. Tests: valid, out-of-limit, incomplete, wrong role.
4. **Decision engine** (pure) + decision service (gather inputs, store record, transition) + replay. Tests: each knockout, each trigger, each band, outage -> pending, replay equality, F1/F2 seeded applicants.
5. **Referral workflow**: recommend (override detection + reason), approve/decline/return with authority limit and maker-checker. Tests: limit breach, escalation to higher approver, override without reason, self-approval, role boundaries.
6. **Money + schedule**: centavo math module with property-style tests (sum reconciles for many principal/rate/tenor combos), pinned examples.
7. **Booking**: acceptance step, prepare (maker), confirm (checker) with idempotency keys, row lock, unique constraints, core + disbursement calls, failure -> `BOOKING_FAILED`, retry. Tests: duplicate confirm, concurrent confirm, timeout-then-retry, self-check rejected.
8. **E2E API tests** for F1 and F2 against a real Postgres (supertest).
9. **Web UI** (Next.js): email and password sign-in (demo credentials in the README), work queues per role, application form, case view (applicant, rule results, score, reasons, decision record, history), recommend/approve/book actions with confirm dialogs and clear errors, simulator control panel with a visible "SIMULATED" banner.
10. **Deploy** to the dev environment (Render, `render.yaml`), seed, smoke test there.
11. **Design notes** (4-6 pages), **AI evidence log** finalization, **video** (F1, F2, bureau outage, booking retry, decision record, loan account, history), submission form.

Time plan (rough): Fri night setup + plan; Sat items 1-6; Sun items 7-9; Mon item 9 finish, 10, 11; Tue morning buffer and submit.

---

## 10. Implementation status (updated 1 Dec 2026)

Backend items 1-8 are done (`apps/api`). On 30 Nov 2026, `pnpm turbo test --force` and `pnpm turbo lint --force` (17 tasks each, 0 cached) ran 472 tests, all passing (config's 18 counted by `node --test`; API e2e against a real Postgres 116, API unit 5, base 13, decision 25, shared 16, core 11, ui 192, backoffice 72, web 4, config 18; E11). Later on 30 Nov 2026, `pnpm turbo test lint --force` (28 tasks, 0 cached) ran 477 tests, all passing, after two tests in `packages/shared/src/version.spec.ts` (E13) and three in `packages/core/src/problem-details.filter.spec.ts` (E15) were added; lint has 0 errors (warnings only). Both runs are from before the restore of 30 Nov 2026 (below); the first full run with the restored flows is recorded in `docs/ai-evidence-log.md`. On 1 Dec 2026, with the restored flows and the walk fixes, `pnpm turbo test lint --force` (28 tasks, 0 cached) ran 814 tests, all passing, and after the video dry-run fixes 819 (API e2e 277, API unit 22, base 56, decision 43, shared 21, core 14, ui 239, backoffice 125, web 4, config 18; E17); lint has 0 errors. Every acceptance criterion in section 6 has at least one automated test:

| Area | Test file |
|---|---|
| Decision rules, bands, reason codes, outage, determinism | `packages/decision/src/engine.spec.ts` |
| Money, rounding, schedule reconciliation (2,000 random cases) | `packages/shared/src/money.spec.ts` |
| F1, F2, declines, bureau outage, decision replay and tamper detection | `test/flows.e2e-spec.ts` |
| Roles, visibility, validation, authority limits, maker-checker, overrides | `test/security.e2e-spec.ts` |
| Idempotent booking, concurrent confirms, core/disbursement timeout and outage retries | `test/booking.e2e-spec.ts` |

Web UI (item 9) is done (`apps/backoffice`; the simulator toggles are a screen in it since 29 Nov 2026, PRD 5.1): email and password sign-in with a Demo accounts dialog that fills the form (change `restore-demo-shortcuts`, after the demo shortcut removal in PR #1; the API has no public staff list), role queues, application form (the customer picker shows each customer's planned outcome and reason and fills the seeded request), case screen (decision record with replay, rule results, reasons, suggestion, review and approval, booking, loan account, schedule with reconciliation badge, case history), confirm dialogs on every consequential action, and a simulator control panel (a back office screen). Every screen labels simulated services. The look and screen structure follow the project prototype (queue and case layouts), restyled for production on 29 Nov 2026: shared WhiteBank design tokens, light and dark themes with a theme toggle (back office), and no raw hex colors in screen code (tested per package); see change `polish-ui-production`.

Done since: design notes (with PDF) and the AI evidence summary. Dev deployment (item 10) is on Render: on 30 Nov 2026 the API health check returned 200 with the database up and version 0.1.0, staff sign-in worked, and a request without a token got 401. The video walkthrough was re-recorded on the restyled UI on 30 Nov 2026 (6 min 30 s, under the 10-minute limit).

### PRD alignment additions (28 Nov 2026)

After a full read of the PRD against the code, five gaps in the F1/F2 path were closed, each with tests in `apps/api/test/prd-alignment.e2e-spec.ts`:

| PRD | What was added |
|---|---|
| LND-INT-006 consent | Three separate consents on the application (credit bureau check, data processing, terms), each stored with its own time, plus consent version (`PL-CONSENT-v2`) and channel; withdrawing one on a draft is logged; submission refused until all three are given. Stored on the application; no backfill is needed since the schema starts at one `Init` migration |
| LND-INT-007 duplicates | One open application per customer and product (row lock makes concurrent creates safe); `409 DUPLICATE_APPLICATION` links to the existing case |
| LND-PC-006 version pinning | Rule set version stored on the application at submit; retries after a rule change still use it |
| LND-BKG-001 pre-booking checklist | Consent, approval, terms within limits, borrower signed, no existing loan; evaluated by the server on prepare (`409 PRE_BOOKING_CHECK_FAILED`) and shown on the case |
| LND-CMP-002 disclosure | `GET /applications/:id/offer-quote` asks (simulated) core for amount financed, total interest, total payable, installment and an indicative effective rate; shown before acceptance and stored with the signature event |

F2 steps 3-5 (information request, statement analysis), the SLA watch and the booking exception queue are built (see the sections below). The current deferral list is section 8.

### Prototype alignment (28 Nov 2026)

John asked for the app to match the prototype's flow, labels and values for the screens in scope (decisions recorded with him: MVP screens only, add a Branch officer role, real but simple SLA watch, match personas and labels while keeping the rule set versioning and the 50% DTI knockout). Tests in `apps/api/test/prototype-alignment.e2e-spec.ts` and `packages/base/src/applications/sla.spec.ts`.

| Area | What changed |
|---|---|
| Roles | `BRANCH_OFFICER` (Grace Lim): create, edit, submit. Second loan officer renamed Andrea Lim (prototype staff) |
| Navigation | Prototype sidebar per role with counts: My work (Work queues, SLA watch, Approvals), Applications (All applications, New assisted application), Closing and booking (Booking, Disbursements, Booking exceptions) |
| Stages | Prototype stage names in tables and the case tracker: Draft, Checks, Review, Approval, Offer, Documentation, Booking, Pending checker, Booking failed, Disbursed, Declined |
| SLA | `status_changed_at` set on every transition; `sla.ts` (SLA-1) gives hours left per status; shown in queues, SLA watch and the case header |
| Personas | Prototype names, CIFs, employers, incomes and amounts (the 16 workbook applicants CUST-001 to CUST-016: Maria Santos, Joel Reyes, Rafael Gomez, Ramon Cruz, Ben Ocampo, Jessa Manalo, Lito Garcia, Liza Navarro, Nico Villareal, Bea Ramirez, Paulo Esguerra, Hannah Lopez, Mark Dela Cruz, Kristine Uy, Ana Dizon, Ivy Domingo). Rule set PL-RS-2 (scorecard PL-SC-2) keeps the prototype scores; PL-RS-1 is kept unchanged for replay |
| Product | Name "Personal loan", config version v6 |
| Data | `status_changed_at`, `channel` (check constraint, `BRANCH` only), applicant `cif` (in the `Init` migration) |

Known differences from the prototype, by design: debt-to-income includes the new installment (Nico shows 47%, not 43%); the engine suggests the full PHP 500,000 for Rafael (the prototype's AI suggests 400,000); no individual case assignment, so the Unassigned tab and Pick action are not built; no notifications bell (a search box and stage filter on every list came later, change `revamp-ui`); screens for committee, collateral, collections, reports, compliance, configuration and intake were not shown from 28 to 30 Nov 2026 and came back with the restore (below).

### F2 information request and the F1 document repository (28 Nov 2026)

Tests: `apps/api/test/f2-info-request.e2e-spec.ts` and `apps/api/test/f1-documents.e2e-spec.ts`.

| Flow | What was added |
|---|---|
| F1 | Case document repository: loan agreement, disclosure and promissory note stored at acceptance with SHA-256 and the e-signature reference; borrower uploads too. A database trigger blocks updates and deletes |
| F2 | `INFO_REQUESTED` status (SLA paused), request shown to the borrower (simulated), simulated borrower upload, `StatementAnalysisPort` (simulated) sets salary and obligations, case returns to review |

### Scope narrowed to the required slice (28 Nov 2026, John)

F3 to F8, Reports and the four extra roles are deferred and not built (OpenSpec change `narrow-to-required-slice`, 28 Nov 2026). John's reason: every part of the submission should be something he can explain and defend in full, and the challenge asks for F1, F2 and the failure case. The deferral list is section 8.

| Area | Right after the cut (28 Nov 2026; restored 30 Nov, below) |
|---|---|
| Roles | `BRANCH_OFFICER`, `LOAN_OFFICER`, `APPROVER`, `LOAN_OPS` (the separate supervisor role was removed on 30 Nov 2026) |
| Decision | Engine inputs without income basis, secured or amortizing pricing; outcome maps straight to status (no automation mode or kill switch); a sanctions decline is logged, with no AML escalation |
| Money | Add-on interest only (ADR-001 R3a removed) |
| Simulated services | KYC and AML screening (added after the cut), credit bureau, core banking, disbursement, e-signature, statement analysis |
| Database | One `Init` migration for the slice, plus `ApplicantNameParts` (revamp-ui); a database created by the earlier migrations must be recreated (`pnpm db:down -v`, then `pnpm db:up`) |
| Admin console | Removed on 29 Nov 2026: the simulator toggles are a back office screen (PRD 5.1), open to every role |

### Deferred flows restored (30 Nov 2026, John)

On 30 Nov 2026 John decided to restore the flows deferred on 28 Nov from his earlier full-scope build, so that the submission covers the whole PRD excerpt (OpenSpec change `restore-full-scope`). The code is ported and adapted to the current packages, the single `Init` migration and the current back office, not written again (design D1). The flows are built in parallel tracks on one shared foundation (roles, ports, entities, one `RestoreFullScope` migration, seeds). A flow counts as restored only when its API, its back office screen and its e2e test are green; at the freeze (1 Dec 2026, 09:00) any flow that is not is removed from the change (its spec, its scenarios in the shared specs and its code) and stays in section 8 (design D10). Reports LND-RPT-003 drops if F8 drops, and LND-RPT-004 and 005 drop if F7 drops. The tables and seeds of a dropped flow stay, unused, so the one migration does not change after the freeze. The migration is deployed to Render only after the change is merged. Acceptance criteria for each restored flow are the Scenarios in its spec under `openspec/specs/` (`compliance-escalation`, `rule-governance`, `branch-assisted-capture`, `partner-intake`, `home-loan-committee`, `collections`, `reporting`), each with a test of the same name.

| Area | Now |
|---|---|
| Roles | Eight: the four of the slice (one `LOAN_OPS` role since 30 Nov 2026, change `merge-loan-ops-roles`) plus `COMPLIANCE` (Diane Yu), `CREDIT_RISK` (Celia Ortiz), `TENANT_ADMIN` (Leo Santiago), `COLLECTIONS` (Jun Ramos). Approver Ben Castro (PHP 1,000,000) joins as the third committee member; Teodoro Lim stays removed as decided on 28 Nov |
| F6 | `KO_SANCTIONS` opens one AML escalation; plain borrower notice on every decline; Compliance reviews and exports through the KYC and AML port; audit log for Compliance only. Tests: `apps/api/test/f6-compliance.e2e-spec.ts` |
| F8 | Rule set drafts with coherence checks, harness on past cases, four-eyes publish (`403 MAKER_CHECKER`, `409 STALE_RULE_SET_BASE`), automation mode and kill switch, configuration change log. Screen: Decisioning (`/decisioning`). Tests: `f8-governance.e2e-spec.ts`, `packages/decision/src/harness.spec.ts` |
| F3 | ID and payslip scan on a draft (`OcrPort`), income mismatch confirmed before submit, verified income source in the decision inputs. Tests: `f3-branch-assisted.e2e-spec.ts` |
| F4 | Partner spreadsheet (one draft per row, row flags and row errors) and email bundle intake, channel Email intake. Screen: `/intake`. Tests: `f4-intake.e2e-spec.ts` |
| F5 | Home loan product and `HL-RS-1`, collateral and appraisal (`AppraisalPort`), LTV check, three-vote committee with minutes, lien, insurance and conditions before booking, amortizing schedule, payout to the developer. Screen: `/committee` and the case detail tabs. Tests: `f5-home-loan.e2e-spec.ts`, `money.spec.ts` "Amortizing schedule figures" |
| F7 | Delinquency feed (`DelinquencyFeedPort`), collector queue, fair collection rules, promises, restructuring and write-off within approver authority, booked once in core servicing (`CoreServicingPort`), recoveries, demo clock. Screens: `/collections`, `/collections/queue`, `/collections/restructuring`, `/collections/write-off`, `/loans/[no]`. Tests: `collections.e2e-spec.ts` |
| Reports | LND-RPT-001 to 005, read-only, computed live per request, for the six PRD 4.1 report roles; metrics without data say why. Screens: `/reports/*`. Tests: `reports.e2e-spec.ts` |
| Simulators | Unchanged: every staff role, the restored roles included, changes a mode and sees the Simulated services link (design D7). Tests: `nav.test.ts`, `can.spec.ts` |
| Decision | `engine-1.2.0`: income basis and verified income source, secured trigger, amortizing affordability, routing. `engine-1.1.0` records replay unchanged |
| Money | ADR-001 R3a restored (annual rate in basis points for amortizing loans) and R4 amended (amortizing schedule) |
| Database | One new migration `RestoreFullScope` after `ApplicantNameParts` (section 3); `Init` is not edited, so the Render database migrates forward without a reset |

Flows that did not make the freeze: none. F3 to F8 and LND-RPT-001 to 005 all made the 1 Dec 2026 freeze; the walk of every restored Scenario and the walk fixes are in `docs/ai-evidence-log.md` (E17).

### Rate limiting (28 Nov 2026, added to scope by John)

Part of matching the participant guide's reference stack (OpenSpec change `adopt-reference-stack`, capability `api-rate-limiting`). `@nestjs/throttler` with `ThrottlerGuard` registered before `AuthGuard`: 300 requests per 60 s per address and route, sign-in 10 per 60 s, overridable by `THROTTLE_TTL_MS`, `THROTTLE_LIMIT` and `THROTTLE_LOGIN_LIMIT`. A blocked request gets `429 RATE_LIMITED` (problem details with `retryAfterSeconds` and a `Retry-After` header). `TRUST_PROXY` stays 0 until the deployment's proxy hop count is confirmed, so a forged `X-Forwarded-For` cannot buy a fresh counter.

Limits (design notes section 7): counters are per address and in memory, so staff behind one NAT share a budget and counters reset on restart; behind a real proxy with `TRUST_PROXY=0` everyone shares the proxy's address. Next step: a Redis store and per-user keys.

Tests: `apps/api/test/rate-limit.e2e-spec.ts` (one per spec Scenario), `packages/core/src/throttle-config.spec.ts` (env defaults and invalid values), `packages/ui/src/errors.spec.ts` ("Too many attempts" text).

