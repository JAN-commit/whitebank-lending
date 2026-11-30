# Tasks

Groups 1 and 2 are the shared foundation; then the flows run in parallel tracks (design D10). At the 09:00 freeze on
1 Dec, a flow whose test group is not green is removed from this change (its spec folder, its requirements in the shared
deltas and its tasks deleted, code not merged; Reports parts that need it drop too).
Source for every port: commit `a0c8c33` (design D1), adapted to the current packages.

## 1. Contracts, roles and types

- [x] 1.1 Add `COMPLIANCE`, `CREDIT_RISK`, `COLLECTIONS`, `TENANT_ADMIN` and `REPORT_ROLES` to `packages/shared/src/roles.ts` and the role names in `packages/core/src/`. Verify: `pnpm --filter @whitebank/shared test` and typecheck pass.
- [x] 1.3 Ports and tokens in `packages/contracts/src/`: `OcrPort`, `AppraisalPort`, `DelinquencyFeedPort`, `CoreServicingPort`, and `exportEscalation` on `KycAmlPort` (design D4, D5). Verify: typecheck.
- [x] 1.4 Decision types in `packages/decision/src/`: income basis, verified income source, secured pricing, routing, harness types; `ENGINE_VERSION` `engine-1.2.0` (design D3). Verify: typecheck.
- [x] 1.5 UI types, role labels and reason labels in `packages/ui/src/` for the new roles, statuses, reason codes and actions (plain language, no raw codes). Verify: `pnpm --filter @whitebank/ui test`.

## 2. Data and shared money

- [x] 2.1 Entities for the restored modules and new columns, and one migration `RestoreFullScope` in `packages/base/src/database/migrations/`, registered in `index.ts` (design D2). Verify: on a fresh DB migrate up, down and up again with no error.
- [x] 2.2 Seeds in `packages/fixtures/src/`: users and applicants of design D8, home loan product and `HL-RS-1`, sample intake files, feed loans, appraisal titles, KYC profiles. Verify: `pnpm --filter @whitebank/api seed` twice on a fresh DB, no duplicates.
- [x] 2.3 Fakes in `apps/api/src/simulators/` for each new port, each with `normal|outage|timeout`; register services in `SIMULATED_SERVICES`. Verify: fake unit specs.
- [x] 2.4 Amortizing schedule implementation in `packages/shared/src/money.ts` (restore ADR-001 R3a). Verify: `money.spec.ts` case "Amortizing schedule figures" (PHP 4,500,000, 180 rows, first interest PHP 30,000, installment PHP 43,004.35, reconciles).

## 3. F6 compliance escalation

- [x] 3.1 `packages/base/src/compliance/` module: escalation on `KO_SANCTIONS` in the decision transaction, borrower notice on every decline, export through `KycAmlPort`, audit log; `COMPLIANCE` read access to cases. Verify: group 10.
- [x] 3.2 Back office `/aml` and `/audit`, Compliance sidebar group. Verify: tasks 10.x for the screen requirement.

## 4. F8 rule governance

- [x] 4.1 `packages/decision/src/` `routing.ts` and `harness.ts`; decision service stores routing. Verify: groups 11 and 12.
- [x] 4.2 `packages/base/src/governance/` module: drafts, validation, harness, submit, review, automation, change log. Verify: group 11.
- [x] 4.3 Back office `/decisioning` (design D6). Verify: tasks 11.x for the screen requirement.

## 5. F3 branch-assisted capture

- [x] 5.1 Scan endpoint, income choice, submit check, verified income source in `packages/base/src/applications/` and `decision/`. Verify: groups 12, 13 and 21.
- [x] 5.2 Scan and income choice on the back office new application screen. Verify: task 13.x for the screen requirement.

## 6. F4 partner intake

- [x] 6.1 `packages/base/src/intake/` module (spreadsheet, email bundle, file rules, row errors), Email intake channel. Verify: groups 14 and 21.
- [x] 6.2 Back office `/intake`. Verify: task 14.x for the screen requirement.

## 7. F5 home loan and committee

- [x] 7.1 `packages/base/src/collateral/` module (collateral, appraisal, LTV, committee votes, minutes), committee check in approvals, secured checklist and amortizing booking in `booking/`. Verify: groups 15, 16, 17 and 21.
- [x] 7.2 Back office `/committee`, collateral, appraisal and committee votes inside the existing case detail tabs, with each action as a header button opening a dialog (spec `case-detail-layout`), lien, insurance and conditions on booking. Verify: task 15.x for the screen requirement.

## 8. F7 collections

- [x] 8.1 `packages/base/src/collections/` module (feed, queue, contacts, promises, restructure, write-off, recovery, demo clock). Verify: group 18.
- [x] 8.2 Back office `/collections`, `/collections/queue`, `/collections/restructuring`, `/collections/write-off`, `/loans/[no]`. Verify: task 18.x for the screen requirement.

## 9. Reports and navigation

- [x] 9.1 `packages/base/src/reports/` module and back office `/reports/*`. Verify: group 19.
- [x] 9.3 Sidebar, Home primary action and shortcuts for the new roles in `packages/ui/src/`. Verify: groups 22 and 23.

## 10. Tests: `compliance-escalation` (F6)

Test files: `apps/api/test/f6-compliance.e2e-spec.ts`. Each new test is named after its Scenario and fails without the change.

- [x] 10.1 Test "Sanctions match escalates (F6)" (requirement "Sanctions decline opens one AML escalation"). Verify: the test passes.
- [x] 10.2 Test "Age decline does not escalate" (requirement "Sanctions decline opens one AML escalation"). Verify: the test passes.
- [x] 10.3 Test "Sanctions decline notice hides the reason" (requirement "Plain decline notice to the borrower"). Verify: the test passes.
- [x] 10.4 Test "Age decline notice states the range" (requirement "Plain decline notice to the borrower"). Verify: the test passes.
- [x] 10.5 Test "Diane exports an escalation" (requirement "Compliance reviews and exports an escalation"). Verify: the test passes.
- [x] 10.6 Test "Export twice" (requirement "Compliance reviews and exports an escalation"). Verify: the test passes.
- [x] 10.7 Test "Note too short" (requirement "Compliance reviews and exports an escalation"). Verify: the test passes.
- [x] 10.8 Test "Other roles cannot see escalations" (requirement "Compliance reviews and exports an escalation"). Verify: the test passes.
- [x] 10.9 Test "AML service outage then retry" (requirement "AML export fails safely"). Verify: the test passes.
- [x] 10.10 Test "Compliance reads a case" (requirement "Compliance is read-only on cases and reads the audit log"). Verify: the test passes.
- [x] 10.11 Test "Compliance cannot act on a case" (requirement "Compliance is read-only on cases and reads the audit log"). Verify: the test passes.
- [x] 10.12 Test "Audit log for Compliance only" (requirement "Compliance is read-only on cases and reads the audit log"). Verify: the test passes.
- [x] 10.13 Manual walk "Compliance sidebar" (requirement "Compliance screens") in the back office per `revamp-ui` D8, result recorded in `docs/ai-evidence-log.md`; any API status in it is also asserted in the e2e file. Verify: evidence entry and test.
- [x] 10.14 Manual walk "Export from the screen with an empty note" (requirement "Compliance screens") in the back office per `revamp-ui` D8, result recorded in `docs/ai-evidence-log.md`; any API status in it is also asserted in the e2e file. Verify: evidence entry and test.

## 11. Tests: `rule-governance` (F8)

Test files: `apps/api/test/f8-governance.e2e-spec.ts`, `packages/decision/src/harness.spec.ts`. Each new test is named after its Scenario and fails without the change.

- [x] 11.1 Test "Celia drafts a change" (requirement "Draft a rule set"). Verify: the test passes.
- [x] 11.2 Test "Incoherent parameters" (requirement "Draft a rule set"). Verify: the test passes.
- [x] 11.3 Test "Someone else edits the draft" (requirement "Draft a rule set"). Verify: the test passes.
- [x] 11.4 Test "Wrong role drafts" (requirement "Draft a rule set"). Verify: the test passes.
- [x] 11.5 Test "Age range out of bounds" (requirement "Rule set parameters are coherent"). Verify: the test passes.
- [x] 11.6 Test "Harness shows the effect" (requirement "Harness on past cases"). Verify: the test passes.
- [x] 11.7 Test "Harness by a loan officer" (requirement "Harness on past cases"). Verify: the test passes.
- [x] 11.8 Test "Harness on an unknown or non-personal-loan version" (requirement "Harness on past cases"). Verify: the test passes.
- [x] 11.9 Test "Leo publishes Celia's draft (F8)" (requirement "Four-eyes publish"). Verify: the test passes.
- [x] 11.10 Test "Author approves her own draft" (requirement "Four-eyes publish"). Verify: the test passes.
- [x] 11.11 Test "Review before submit" (requirement "Four-eyes publish"). Verify: the test passes.
- [x] 11.12 Test "Stale base" (requirement "Four-eyes publish"). Verify: the test passes.
- [x] 11.13 Test "Review note too short" (requirement "Four-eyes publish"). Verify: the test passes.
- [x] 11.14 Test "Kill switch on" (requirement "Automation mode and kill switch"). Verify: the test passes.
- [x] 11.15 Test "Knockouts still decline in shadow mode" (requirement "Automation mode and kill switch"). Verify: the test passes.
- [x] 11.16 Test "Compliance cannot switch automation" (requirement "Automation mode and kill switch"). Verify: the test passes.
- [x] 11.17 Test "Reason too short or unknown mode" (requirement "Automation mode and kill switch"). Verify: the test passes.
- [x] 11.18 Manual walk "Compliance sees a read-only screen" (requirement "Decisioning screen") in the back office per `revamp-ui` D8, result recorded in `docs/ai-evidence-log.md`; any API status in it is also asserted in the e2e file. Verify: evidence entry and test.
- [x] 11.19 Manual walk "Draft form error" (requirement "Decisioning screen") in the back office per `revamp-ui` D8, result recorded in `docs/ai-evidence-log.md`; any API status in it is also asserted in the e2e file. Verify: evidence entry and test.

## 12. Tests: `credit-decision` (F3/F5/F8)

Test files: `packages/decision/src/engine.spec.ts`, `apps/api/test/f3-branch-assisted.e2e-spec.ts`. Each new test is named after its Scenario and fails without the change.

- [x] 12.1 Existing test "Sanctions match during a bureau outage" (requirement "Knockouts decline before the bureau is consulted") still passes after the change. Verify: the test passes.
- [x] 12.2 Existing test "Several knockouts at once" (requirement "Knockouts decline before the bureau is consulted") still passes after the change. Verify: the test passes.
- [x] 12.3 Test "Published rule set changes a knockout" (requirement "Knockouts decline before the bureau is consulted"). Verify: the test passes.
- [x] 12.4 Existing test "Low score" (requirement "Score and grade") still passes after the change. Verify: the test passes.
- [x] 12.5 Existing test "Thin-file referral (F2)" (requirement "Referral triggers") still passes after the change. Verify: the test passes.
- [x] 12.6 Existing test "Identity not verified with a score below 600" (requirement "Referral triggers") still passes after the change. Verify: the test passes.
- [x] 12.7 Existing test "Debt-to-income cap" (requirement "Suggestion for referred cases") still passes after the change. Verify: the test passes.
- [x] 12.8 Existing test "Sanctions decline writes case activity" (requirement "Decision is logged in case activity") still passes after the change. Verify: the test passes.
- [x] 12.9 Test "Kill switch decision is logged as a referral" (requirement "Decision is logged in case activity"). Verify: the test passes.
- [x] 12.10 Existing test "Auto-approve (F1)" (requirement "Automatic approval") still passes after the change. Verify: the test passes.
- [x] 12.11 Test "Clean case with the kill switch on" (requirement "Automatic approval"). Verify: the test passes.
- [x] 12.12 Test "Declared income kept (F3)" (requirement "Referral for a kept declared income and for secured products"). Verify: the test passes.
- [x] 12.13 Test "Secured product always refers (F5)" (requirement "Referral for a kept declared income and for secured products"). Verify: the test passes.
- [x] 12.14 Test "Low score still declines a secured product" (requirement "Referral for a kept declared income and for secured products"). Verify: the test passes.
- [x] 12.15 Test "Scan differs from the record" (requirement "Verified income comes from the payslip scan"). Verify: the test passes.
- [x] 12.16 Test "No scan" (requirement "Verified income comes from the payslip scan"). Verify: the test passes.
- [x] 12.17 Test "Payslip read as zero" (requirement "Verified income comes from the payslip scan"). Verify: the test passes.
- [x] 12.18 Test "Replay with routing" (requirement "Decision record keeps the income basis and routing"). Verify: the test passes.
- [x] 12.19 Test "Older record still replays" (requirement "Decision record keeps the income basis and routing"). Verify: the test passes.

## 13. Tests: `branch-assisted-capture` (F3)

Test files: `apps/api/test/f3-branch-assisted.e2e-spec.ts`. Each new test is named after its Scenario and fails without the change.

- [x] 13.1 Test "Grace scans Liza's payslip (F3)" (requirement "Scan a document on a draft"). Verify: the test passes.
- [x] 13.2 Test "OCR outage" (requirement "Scan a document on a draft"). Verify: the test passes.
- [x] 13.3 Test "Scan after submit" (requirement "Scan a document on a draft"). Verify: the test passes.
- [x] 13.4 Test "Approver scans" (requirement "Scan a document on a draft"). Verify: the test passes.
- [x] 13.5 Test "Unknown document type" (requirement "Scan a document on a draft"). Verify: the test passes.
- [x] 13.6 Test "Rescan after a choice" (requirement "A new payslip scan clears the income choice"). Verify: the test passes.
- [x] 13.7 Test "Submit without a choice" (requirement "Income mismatch must be confirmed before submit"). Verify: the test passes.
- [x] 13.8 Test "Keep the declared income" (requirement "Income mismatch must be confirmed before submit"). Verify: the test passes.
- [x] 13.9 Test "Choice without a mismatch" (requirement "Income mismatch must be confirmed before submit"). Verify: the test passes.
- [x] 13.10 Test "Unreadable payslip blocks nothing" (requirement "Income mismatch must be confirmed before submit"). Verify: the test passes.
- [x] 13.11 Manual walk "Mismatch choice on screen" (requirement "Assisted capture screen") in the back office per `revamp-ui` D8, result recorded in `docs/ai-evidence-log.md`; any API status in it is also asserted in the e2e file. Verify: evidence entry and test.
- [x] 13.12 Manual walk "OCR unavailable on screen" (requirement "Assisted capture screen") in the back office per `revamp-ui` D8, result recorded in `docs/ai-evidence-log.md`; any API status in it is also asserted in the e2e file. Verify: evidence entry and test.

## 14. Tests: `partner-intake` (F4)

Test files: `apps/api/test/f4-intake.e2e-spec.ts`. Each new test is named after its Scenario and fails without the change.

- [x] 14.1 Test "Cordillera Foods spreadsheet (F4)" (requirement "Partner spreadsheet creates one draft per row"). Verify: the test passes.
- [x] 14.2 Test "Same file again" (requirement "Partner spreadsheet creates one draft per row"). Verify: the test passes.
- [x] 14.3 Test "Wrong file type and size" (requirement "Partner spreadsheet creates one draft per row"). Verify: the test passes.
- [x] 14.4 Test "OCR outage on intake" (requirement "Partner spreadsheet creates one draft per row"). Verify: the test passes.
- [x] 14.5 Test "Approver uploads" (requirement "Partner spreadsheet creates one draft per row"). Verify: the test passes.
- [x] 14.6 Test "Email with a low-confidence field" (requirement "Email bundle creates one draft"). Verify: the test passes.
- [x] 14.7 Test "Email for an unknown customer" (requirement "Email bundle creates one draft"). Verify: the test passes.
- [x] 14.8 Test "Email bundle by an approver" (requirement "Email bundle creates one draft"). Verify: the test passes.
- [x] 14.9 Manual walk "Results on screen" (requirement "Intake screen") in the back office per `revamp-ui` D8, result recorded in `docs/ai-evidence-log.md`; any API status in it is also asserted in the e2e file. Verify: evidence entry and test.
- [x] 14.10 Manual walk "Approver has no Intake link" (requirement "Intake screen") in the back office per `revamp-ui` D8, result recorded in `docs/ai-evidence-log.md`; any API status in it is also asserted in the e2e file. Verify: evidence entry and test.

## 15. Tests: `home-loan-committee` (F5)

Test files: `apps/api/test/f5-home-loan.e2e-spec.ts`. Each new test is named after its Scenario and fails without the change.

- [x] 15.1 Test "Carlo's home loan refers (F5)" (requirement "Home loan product and referral"). Verify: the test passes.
- [x] 15.2 Test "Home loan amount outside limits" (requirement "Home loan product and referral"). Verify: the test passes.
- [x] 15.3 Test "Appraisal stores the LTV" (requirement "Collateral, appraisal and LTV"). Verify: the test passes.
- [x] 15.4 Test "Appraisal outage" (requirement "Collateral, appraisal and LTV"). Verify: the test passes.
- [x] 15.5 Test "Wrong role registers collateral" (requirement "Collateral, appraisal and LTV"). Verify: the test passes.
- [x] 15.6 Test "Collateral on a personal loan" (requirement "Collateral, appraisal and LTV"). Verify: the test passes.
- [x] 15.7 Test "Recommend before appraisal" (requirement "Recommendation within the LTV limit"). Verify: the test passes.
- [x] 15.8 Test "LTV above the limit" (requirement "Recommendation within the LTV limit"). Verify: the test passes.
- [x] 15.9 Test "Counter-offer within the limit" (requirement "Recommendation within the LTV limit"). Verify: the test passes.
- [x] 15.10 Test "Committee approves with conditions" (requirement "Credit committee decides secured loans"). Verify: the test passes.
- [x] 15.11 Test "Committee declines" (requirement "Credit committee decides secured loans"). Verify: the test passes.
- [x] 15.12 Test "Approver below the amount votes" (requirement "Any approver may vote"). Verify: the test passes.
- [x] 15.13 Test "Single approval refused" (requirement "Committee vote errors"). Verify: the test passes.
- [x] 15.14 Test "Vote twice" (requirement "Committee vote errors"). Verify: the test passes.
- [x] 15.15 Test "Conditions too short" (requirement "Committee vote errors"). Verify: the test passes.
- [x] 15.16 Test "Loan officer votes" (requirement "Committee vote errors"). Verify: the test passes.
- [x] 15.17 Test "Vote after the decision" (requirement "Committee vote errors"). Verify: the test passes.
- [x] 15.18 Manual walk "Committee list" (requirement "Committee screen") in the back office per `revamp-ui` D8, result recorded in `docs/ai-evidence-log.md`; any API status in it is also asserted in the e2e file. Verify: evidence entry and test.
- [x] 15.19 Manual walk "Loan officer has no Committee link" (requirement "Committee screen") in the back office per `revamp-ui` D8, result recorded in `docs/ai-evidence-log.md`; any API status in it is also asserted in the e2e file. Verify: evidence entry and test.

## 16. Tests: `referral-approval` (F5)

Test files: `apps/api/test/f5-home-loan.e2e-spec.ts`. Each new test is named after its Scenario and fails without the change.

- [x] 16.1 Existing test "Counter-offer outside product limits" (requirement "Officer recommendation") still passes after the change. Verify: the test passes.
- [x] 16.2 Existing test "APPROVE with changed terms" (requirement "Officer recommendation") still passes after the change. Verify: the test passes.
- [x] 16.3 Existing test "Wrong role recommends" (requirement "Officer recommendation") still passes after the change. Verify: the test passes.
- [x] 16.4 Test "Secured case without appraisal" (requirement "Officer recommendation"). Verify: the test passes.
- [x] 16.5 Existing test "Approver above limit, then escalation" (requirement "Approval within authority limit") still passes after the change. Verify: the test passes.
- [x] 16.6 Existing test "Approving a recommended decline" (requirement "Approval within authority limit") still passes after the change. Verify: the test passes.
- [x] 16.7 Existing test "Wrong role approves" (requirement "Approval within authority limit") still passes after the change. Verify: the test passes.
- [x] 16.8 Test "Single approval of a home loan" (requirement "Approval within authority limit"). Verify: the test passes.
- [x] 16.9 Test "Single decline of a home loan" (requirement "Approval within authority limit"). Verify: the test passes.

## 17. Tests: `loan-booking` (F5)

Test files: `apps/api/test/f5-home-loan.e2e-spec.ts`, `packages/shared/src/money.spec.ts` (scenario "Amortizing schedule figures"). Each new test is named after its Scenario and fails without the change.

- [x] 17.1 Existing test "Prepare a ready case" (requirement "Loan operations prepares after the pre-booking checklist") still passes after the change. Verify: the test passes.
- [x] 17.2 Existing test "Another loan ops user prepares" (requirement "Loan operations prepares after the pre-booking checklist") still passes after the change. Verify: the test passes.
- [x] 17.3 Existing test "Wrong role prepares" (requirement "Loan operations prepares after the pre-booking checklist") still passes after the change. Verify: the test passes.
- [x] 17.4 Test "Prepare before the lien" (requirement "Secured loans need lien, insurance and conditions before booking"). Verify: the test passes.
- [x] 17.5 Test "Approver records a lien" (requirement "Secured loans need lien, insurance and conditions before booking"). Verify: the test passes.
- [x] 17.6 Test "Conditions note of spaces" (requirement "Secured loans need lien, insurance and conditions before booking"). Verify: the test passes.
- [x] 17.7 Test "Second lien" (requirement "Secured loans need lien, insurance and conditions before booking"). Verify: the test passes.
- [x] 17.8 Test "Amortizing schedule figures" (requirement "Amortizing schedule for secured loans"). Verify: the test passes.
- [x] 17.9 Test "Carlo's booking" (requirement "Amortizing schedule for secured loans"). Verify: the test passes.
- [x] 17.10 Test "Confirm sent twice" (requirement "Amortizing schedule for secured loans"). Verify: the test passes.

## 18. Tests: `collections` (F7)

Test files: `apps/api/test/collections.e2e-spec.ts`. Each new test is named after its Scenario and fails without the change.

- [x] 18.1 Test "Load the feed" (requirement "Daily delinquency feed"). Verify: the test passes.
- [x] 18.2 Test "Load twice" (requirement "Daily delinquency feed"). Verify: the test passes.
- [x] 18.3 Test "Feed outage" (requirement "Daily delinquency feed"). Verify: the test passes.
- [x] 18.4 Test "Call and promise" (requirement "Calls and promises within fair collection rules"). Verify: the test passes.
- [x] 18.5 Test "Call on Sunday" (requirement "Calls and promises within fair collection rules"). Verify: the test passes.
- [x] 18.6 Test "Promise out of range" (requirement "Calls and promises within fair collection rules"). Verify: the test passes.
- [x] 18.7 Test "Above authority, then approved" (requirement "Restructuring within authority"). Verify: the test passes.
- [x] 18.8 Test "Approve before a proposal" (requirement "Restructuring within authority"). Verify: the test passes.
- [x] 18.9 Test "Proposal out of bounds" (requirement "Restructuring within authority"). Verify: the test passes.
- [x] 18.10 Test "Reject note too short" (requirement "Restructuring within authority"). Verify: the test passes.
- [x] 18.11 Test "Approve sent twice" (requirement "Restructure booked once in core servicing"). Verify: the test passes.
- [x] 18.12 Test "Core timeout then retry" (requirement "Restructure booked once in core servicing"). Verify: the test passes.
- [x] 18.13 Test "Write-off approved" (requirement "Write-off and recovery with maker-checker"). Verify: the test passes.
- [x] 18.14 Test "Not eligible" (requirement "Write-off and recovery with maker-checker"). Verify: the test passes.
- [x] 18.15 Test "Justification too short" (requirement "Write-off and recovery with maker-checker"). Verify: the test passes.
- [x] 18.16 Test "Recovery before write-off" (requirement "Write-off and recovery with maker-checker"). Verify: the test passes.
- [x] 18.17 Test "Recovery above the unrecovered balance" (requirement "Write-off and recovery with maker-checker"). Verify: the test passes.
- [x] 18.18 Test "Collector approves a write-off" (requirement "Write-off and recovery with maker-checker"). Verify: the test passes.
- [x] 18.19 Test "Write-off above authority" (requirement "Write-off and recovery with maker-checker"). Verify: the test passes.
- [x] 18.20 Test "Write-off approve sent twice" (requirement "Write-off booked once in core servicing"). Verify: the test passes.
- [x] 18.21 Test "Core outage on write-off" (requirement "Write-off booked once in core servicing"). Verify: the test passes.
- [x] 18.22 Test "Restructure history" (requirement "Every collections step is logged"). Verify: the test passes.
- [x] 18.23 Test "Loan officer on collections" (requirement "Collections role boundaries"). Verify: the test passes.
- [x] 18.24 Test "Collector approves" (requirement "Collections role boundaries"). Verify: the test passes.
- [x] 18.25 Test "Jun sets a Sunday" (requirement "Collections demo clock"). Verify: the test passes.
- [x] 18.26 Test "Demo controls off" (requirement "Collections demo clock"). Verify: the test passes.
- [x] 18.27 Test "Approver sets the clock" (requirement "Collections demo clock"). Verify: the test passes.
- [x] 18.28 Manual walk "Blocked call on screen" (requirement "Collections screens") in the back office per `revamp-ui` D8, result recorded in `docs/ai-evidence-log.md`; any API status in it is also asserted in the e2e file. Verify: evidence entry and test.

## 19. Tests: `reporting` (Reports)

Test files: `apps/api/test/reports.e2e-spec.ts`. Each new test is named after its Scenario and fails without the change.

- [x] 19.1 Test "Allowed role reads a report" (requirement "Report access by role"). Verify: the test passes.
- [x] 19.2 Test "Branch officer is refused" (requirement "Report access by role"). Verify: the test passes.
- [x] 19.3 Test "Loan ops is refused" (requirement "Report access by role"). Verify: the test passes.
- [x] 19.4 Test "Loan ops is refused" (requirement "Report access by role") also covers Ella Reyes, now loan operations, for the `403`; the sidebar half is a manual walk per `revamp-ui` D8 recorded in `docs/ai-evidence-log.md`. Verify: the test passes and the evidence entry exists.
- [x] 19.5 Test "No token" (requirement "Report access by role"). Verify: the test passes.
- [x] 19.6 Test "Rounding" (requirement "Rates from integer counts"). Verify: the test passes.
- [x] 19.7 Test "Empty denominator" (requirement "Rates from integer counts"). Verify: the test passes.
- [x] 19.8 Test "Counts by channel and product" (requirement "Origination funnel (LND-RPT-001)"). Verify: the test passes.
- [x] 19.9 Test "One referred stage" (requirement "Stage turnaround and SLA (LND-RPT-002)"). Verify: the test passes.
- [x] 19.10 Test "Stage past its SLA" (requirement "Stage turnaround and SLA (LND-RPT-002)"). Verify: the test passes.
- [x] 19.11 Test "Credited to the person who moved the case on" (requirement "Turnaround by team and person (LND-RPT-002)"). Verify: the test passes.
- [x] 19.12 Test "Open case past its SLA" (requirement "Turnaround by team and person (LND-RPT-002)"). Verify: the test passes.
- [x] 19.13 Test "Latest decision wins" (requirement "Decision routing mix (LND-RPT-003)"). Verify: the test passes.
- [x] 19.14 Test "Kill switch is not straight-through" (requirement "Decision routing mix (LND-RPT-003)"). Verify: the test passes.
- [x] 19.15 Test "Record without routing" (requirement "Decision routing mix (LND-RPT-003)"). Verify: the test passes.
- [x] 19.16 Test "Override counted with its reason" (requirement "Reasons, overrides and rates (LND-RPT-003)"). Verify: the test passes.
- [x] 19.17 Test "Restructured loan now current" (requirement "One delinquency definition"). Verify: the test passes.
- [x] 19.18 Test "Buckets from the feed" (requirement "Portfolio quality (LND-RPT-004)"). Verify: the test passes.
- [x] 19.19 Test "Metric without data" (requirement "Portfolio metrics without data (LND-RPT-004)"). Verify: the test passes.
- [x] 19.20 Test "Contact rate" (requirement "Collections performance (LND-RPT-005)"). Verify: the test passes.
- [x] 19.21 Test "Recovery rate" (requirement "Collections performance (LND-RPT-005)"). Verify: the test passes.
- [x] 19.22 "Override without a reason code" (requirement "Reports screens content"): no manual walk, because the screens require a reason code on every override, so the state cannot be made there; tests stand in for the walk (`reports.e2e-spec.ts` "Override without a reason code", `restored-labels.spec.ts` "No reason code"), noted in `docs/ai-evidence-log.md` E17. Verify: both tests pass.
- [x] 19.23 Manual walk "Reasons grouped by code" (requirement "Reports screens content") in the back office per `revamp-ui` D8, result recorded in `docs/ai-evidence-log.md`; any API status in it is also asserted in the e2e file. Verify: evidence entry and test.
- [x] 19.24 Manual walk "Credit risk signs in" (requirement "Reports navigation and sign-in") in the back office per `revamp-ui` D8, result recorded in `docs/ai-evidence-log.md`; any API status in it is also asserted in the e2e file. Verify: evidence entry and test.
- [x] 19.25 Manual walk "Branch officer has no Reports link" (requirement "Reports navigation and sign-in") in the back office per `revamp-ui` D8, result recorded in `docs/ai-evidence-log.md`; any API status in it is also asserted in the e2e file. Verify: evidence entry and test.

## 21. Tests: `loan-application` (F3/F4/F5)

Test files: `apps/api/test/loan-application.e2e-spec.ts`. Each new test is named after its Scenario and fails without the change.

- [x] 21.1 Existing test "Unknown customer or product" (requirement "Create a draft") still passes after the change. Verify: the test passes.
- [x] 21.2 Existing test "Incomplete draft is saved" (requirement "Create a draft") still passes after the change. Verify: the test passes.
- [x] 21.3 Test "Intake draft channel" (requirement "Create a draft"). Verify: the test passes.
- [x] 21.4 Existing test "Out of limits on create" (requirement "Terms within product limits on every save") still passes after the change. Verify: the test passes.
- [x] 21.5 Existing test "Message names the product limits" (requirement "Terms within product limits on every save") still passes after the change. Verify: the test passes.
- [x] 21.6 Existing test "Money that is not whole centavos" (requirement "Terms within product limits on every save") still passes after the change. Verify: the test passes.
- [x] 21.7 Existing test "Out of limits on edit" (requirement "Terms within product limits on every save") still passes after the change. Verify: the test passes.
- [x] 21.8 Test "Home loan limits" (requirement "Terms within product limits on every save"). Verify: the test passes.
- [x] 21.9 Existing test "Incomplete draft is refused on submit" (requirement "Submit needs a complete application") still passes after the change. Verify: the test passes.
- [x] 21.10 Existing test "One consent missing" (requirement "Submit needs a complete application") still passes after the change. Verify: the test passes.
- [x] 21.11 Test "Income choice missing" (requirement "Submit needs a complete application"). Verify: the test passes.

## 22. Tests: `permission-aware-actions` (UI)

Test files: `packages/ui/src/can.spec.ts`, `apps/backoffice/lib/nav.test.ts`. Each new test is named after its Scenario and fails without the change.

- [x] 22.1 Existing test "Loan officer on a recommended case" (requirement "Hide actions a role can never use") still passes after the change. Verify: the test passes.
- [x] 22.2 Existing test "Loan operations user on a booking another user prepared" (requirement "Hide actions a role can never use") still passes after the change. Verify: the test passes.
- [x] 22.3 Existing test "Navigation for an approver" (requirement "Hide actions a role can never use") still passes after the change. Verify: the test passes.
- [x] 22.6 Test "Navigation for the restored roles" (requirement "Hide actions a role can never use"). Verify: the test passes.
- [x] 22.7 Existing test "Simulated services link for every role" (requirement "Hide actions a role can never use") now also covers the four restored roles (design D7). Verify: the test passes.

## 23. Tests: `staff-home` (UI)

Test files: `apps/backoffice/lib/home.test.ts`. Each new test is named after its Scenario and fails without the change.

- [x] 23.1 Existing test "Queue has cases" (requirement "Next cases to act on") still passes after the change. Verify: the test passes.
- [x] 23.2 Existing test "Nothing to do" (requirement "Next cases to act on") still passes after the change. Verify: the test passes.
- [x] 23.3 Test "Cases cannot load" (add it if missing) (requirement "Next cases to act on") still passes after the change. Verify: the test passes.
- [x] 23.4 Existing test "Queue by stage" (requirement "Queue by stage") still passes after the change. Verify: the test passes.
- [x] 23.5 Test "No queue by stage for credit risk" (requirement "Queue by stage"). Verify: the test passes.
- [x] 23.6 Existing test "Loan officer Home action" (requirement "Home has one primary action for the role") still passes after the change. Verify: the test passes.
- [x] 23.7 Existing test "Approver Home action" (requirement "Home has one primary action for the role") still passes after the change. Verify: the test passes.
- [x] 23.8 Existing test "Loan operations Home action" (requirement "Home has one primary action for the role") still passes after the change. Verify: the test passes.
- [x] 23.9 Test "Compliance Home action" (requirement "Home has one primary action for the role"). Verify: the test passes.
- [x] 23.10 Test "Credit risk Home action" (requirement "Home has one primary action for the role"). Verify: the test passes.
- [x] 23.11 Test "Tenant admin Home action" (requirement "Home has one primary action for the role"). Verify: the test passes.
- [x] 23.12 Test "Collections Home action" (requirement "Home has one primary action for the role"). Verify: the test passes.
- [x] 23.13 Test "Compliance Home" (requirement "Home for the restored roles"). Verify: the test passes.
- [x] 23.14 Test "Collections Home before the feed" (requirement "Home for the restored roles"). Verify: the test passes.

## 24. Docs (same PR)

- [x] 24.1 `docs/build-plan.md` sections 1 (roles), 2 (lifecycle), 3 (data model), 4 (engine), 5 (money), 7 (drop item 1 'home loans out of scope'; item 6 disbursement: developer account for secured loans), 8 (deferrals) and 10 (history), with the honest history (deferred 28 Nov, restored 30 Nov, what did not make the freeze). Shown to John first (source of truth). Verify: read.
- [x] 24.2 `docs/adr/001-*`: amendment restoring R3a (annual rate in integer basis points a year for amortizing loans) and amending R4 (the amortizing installment is the smallest whole-centavo payment whose last installment is not larger; monthly interest rounded half up; last row takes the remaining balance). Add-on loans keep R4 as is. Verify: read.
- [x] 24.3 `docs/adr/002-*`: amendment for R2 (`decision` has routing and a harness again), R1 (back office screen list: Decisioning, AML escalations, audit log, intake, committee, collections, reports) ; the 29 Nov note (every role can toggle the simulators) stays as is (design D7). Verify: read.
- [x] 24.4 `docs/build-plan.md` section 7 assumptions: any approver may vote on a committee case (design D11); fair collection rules 08:00 to 20:00 Manila, no Sundays, 3 staff calls a day, promises up to 30 days ahead; write-off at 91 days past due; restructure 3 to 36 months with up to 3 months holiday; rule set parameter bounds; LTV exceptions deferred (design D12); home loan terms, insurance, developer payout and the 10 MB intake cap (design D13); the collections demo clock (design D14). Verify: read.
- [x] 24.5 `docs/design-notes.md` (scope, roles, lifecycle, security boundaries, limitations, still 4 to 6 pages), `docs/system-view.svg` if ports changed, and regenerate `design-notes.pdf`. Verify: read and page count.
- [x] 24.6 `README.md`: demo users, screens, simulated services and the migration step. Verify: read.
- [x] 24.7 `docs/ai-evidence-log.md` new E entry and `docs/ai-evidence-summary.md`; `CHANGELOG.md` Unreleased. Verify: read.
- [x] 24.8 Full suite: `pnpm turbo test --force` with `pnpm db:up`, and lint. Verify: all green, output kept for the evidence log.

## 25. Walk every Scenario

Planned as John's walk. On 1 Dec Andrei asked the AI to do it: the AI walked each flow in the built-in browser against the
local API and back office as the named demo users and recorded the result in `docs/ai-evidence-log.md` (E17, "Manual
walk of every restored Scenario"). Andrei still owns the walk on Render before the demo. 14.9 (and so 6.2) could not be seen
on the dev database (earlier test drafts for the same three people make every row a duplicate), so it was walked on a
fresh database made for the demo video recording (`whitebank_fullscope_video`, Andrei's dev database untouched). 19.22 cannot be produced from the screens (every override needs
a reason code); it rests on `reports.e2e-spec.ts` and `restored-labels.spec.ts`. 27.7's message was not seen (the walked
items were booked without a core timeout).

- [x] 25.1 Walk F6 (Ramon Cruz decline, Diane exports, AML outage and retry).
- [x] 25.2 Walk F8 (Celia drafts, harness, Leo publishes, kill switch).
- [x] 25.3 Walk F3 and F4 (Liza Navarro mismatch, Cordillera Foods spreadsheet).
- [x] 25.4 Walk F5 and F7 (Carlo Mendoza committee and booking, collections restructure and write-off).
- [x] 25.5 Walk Reports and the Simulated services link (every role sees it; for example Jun Ramos sets an outage and back to normal).

## 26. Code review fixes (1 Dec, house `/code-review`, Andrei: fix inside this change)

- [x] 26.1 Loan agreement states a secured loan's annual amortizing rate, not "0.00% a month (add-on)" (`packages/base/src/documents/documents.ts`). Verify: `documents.spec.ts` and the F5 e2e "signed home loan agreement" test pass.
- [x] 26.2 Restructure and write-off approval: a retry after a booking attempt keeps the amount already sent to core instead of re-reading the balance (`workout.service.ts`). Verify: the two "feed change between a core timeout and the retry" e2e tests in `collections.e2e-spec.ts` pass.
- [x] 26.3 Write-off approve confirm shows the amount that will be booked (`writeOffBookingAmount` in `apps/backoffice/lib/collections.ts`). Verify: `collections.test.ts` passes.
- [x] 26.4 Role text in the audit log, Turnaround report, Decisioning history and loan history goes through `roleLabel()`, so old supervisor rows read "Loan operations". Verify: `reports.test.ts` passes.
- [x] 26.5 AML escalation match summary in plain words, no `KO_SANCTIONS` (`decision.service.ts`). Verify: F6 e2e "Sanctions match escalates" passes.
- [x] 26.6 Feed run logs `FEED_UPDATED` when the outstanding or overdue balance changes at the same days past due, and the loan history shows the balance change. Verify: e2e "balance change with the same days past due" passes.
- Not done, left to Andrei: committee vote confirm summary (`SecuredPanels.tsx:124`), intake upload confirm, and the review nits.

## 27. Code review #2 fixes (1 Dec, second house `/code-review`, Andrei: fix)

- [x] 27.1 Restructure and write-off cannot be rejected once an approval sent them to core (`409 BOOKING_ALREADY_SENT`, `workout.service.ts`); the loan page hides Reject then. Spec delta: collections "Reject after a booking attempt" and "Reject a write-off after a booking attempt". Verify: the three new e2e tests in `collections.e2e-spec.ts` pass.
- [x] 27.2 The "above your approval limit" note, the restructuring list badge and the restructure confirm use the amount the API checks and books (`restructureBookingAmount`, `writeOffBookingAmount`). Verify: `collections.test.ts` passes.
- [x] 27.3 The engine decline notice names Kalinaw Bank and the product applied for (one `TENANT_BANK` constant, also used by the loan documents and the committee notice). Verify: `borrower-notice.spec.ts` passes.
- [x] 27.4 `maxLoanWithinLtv` rounds through the shared `roundDownToStep` (ADR-001). Verify: `ltv.spec.ts` passes unchanged.
- [x] 27.5 (code review #3) On a retry after a booking attempt, `RESTRUCTURE_APPROVED` and `WRITE_OFF_APPROVED` log the proposed or recommended amount read from the proposal history, not the first attempt's figure; the write-off-in-progress message says to retry the approval when the terms were already sent to core. Verify: the two "history keeps the ... amount" e2e tests pass.
- [x] 27.6 (code review #3) The write-off list shows the amount the approval books for a recommended write-off (`writeOffBookingAmount`). Verify: lint and `collections.test.ts` pass.
- [x] 27.7 (code review #3) The loan page says why Reject is gone once an item was sent to core. Verify: read only (the message was not seen in the 25.4 walk, which had no core timeout).
- [x] 27.8 (CI) `apps/backoffice/lint.spec.ts` timed out at 30 s on CI (cold type-aware ESLint load, 28 to 31 s; local about 1 s); timeout raised to 120 s, assertions unchanged. Verify: CI green on the PR.
- Not done, left to Andrei: home loan suggest loop speed (not measured), confirms for Load feed and Submit for review, committee vote summary, and the nits.

## 28. Manual walk fixes (1 Dec, found in the group 25 walk, Andrei: fix)

- [x] 28.1 The disclosure in "Record acceptance" labels a home loan rate "Interest rate (amortizing)", not "Add-on rate" (`rateLabelOf` in `packages/ui/src/format.ts`, used by `ActionPanel.tsx`; LND-CMP-002). Verify: `restored-labels.spec.ts` passes.
- [x] 28.2 Every API code of the restored flows has a plain title in `packages/ui/src/errors.ts` (the LTV refusal read "Ltv above limit"). Verify: `errors.spec.ts` passes.
- [x] 28.3 The recommend confirm and result on a secured case say the credit committee decides next, not "an approver with enough authority" (`action-text.ts`). Verify: `action-text.spec.ts` passes.
- [x] 28.4 Picking a home loan customer validates amount and tenor after the home loan limits apply (deferred `form.trigger`, as the Product select does), and the estimate says "at 8.00% a year fixed", not "grade C pricing" (`pricingPhrase`, `ApplicationForm.tsx`). Code by the forked session, helper and test by the AI. Verify: `restored-labels.spec.ts` passes; browser (the AI, dev database): Carlo Mendoza shows PHP 1,000,000 to 15,000,000 and 60 to 240 months with no limit error, two tries.
- [x] 28.5 An intake draft shows its document reader flags under the status banner, only while it is a draft (`intakeFlagNotice`, case page; PRD F4 "staff complete and submit them"; spec delta partner-intake "Flags on the draft"). Code by the forked session, helper, draft-only rule and test by the AI (code review #4). Verify: `restored-labels.spec.ts` passes; browser: APP-1087 on the dev database shows "Government ID number missing".
- [x] 28.6 (code review #4) A secured case is detected by `product.secured` in `action-text.ts`, as on the case page; the intake banner title has no nested brackets; a stale pricing comment fixed. Verify: `action-text.spec.ts` and `restored-labels.spec.ts` pass.

## Workflow follow-up

- `/spec-review restore-full-scope`, `/code-review` in a separate agent, `/wb-done`, `/opsx:archive`, PR by John.
