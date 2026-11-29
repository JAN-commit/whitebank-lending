# Tasks

Test levels as in `revamp-ui` D8: pure functions and the API get automated tests; behavior that only exists on the rendered page is walked in the back office as the named role and recorded in `docs/ai-evidence-log.md`.

## 1. Contracts and data

- [x] 1.1 `packages/fixtures/src/seed-data.ts`: `outcome` and `reason` on `SeedApplicant.demo` and on all 16 applicants (D3); fix the `demo` comment that says the API never returns it
- [x] 1.2 `packages/ui/src/types.ts`: optional `demoHint` on `Applicant` (D4)

## 2. Implementation

- [x] 2.1 `packages/base/src/catalog/catalog.controller.ts`: `listApplicants` selects the demo hint (D4)
- [x] 2.2 `packages/ui/src/format.ts`: `pickerLabel` and `demoRequest` (D5)
- [x] 2.3 `packages/ui/src/login-screen.tsx` and `wb.css`: optional `demoAccounts` prop, a "Demo accounts" button opening a dialog of accounts that fill and do not submit (D2); update the header comment
- [x] 2.4 `apps/backoffice/lib/demo-accounts.ts` and `app/login/page.tsx`: the eight seeded users (D1)
- [x] 2.5 `apps/backoffice/components/ApplicationForm.tsx`: options use `pickerLabel`; customer panel shows the scenario line; `chooseCustomer` fills the request (D6)

## 3. Tests and walks

- [x] 3.1 `packages/ui/src/format.spec.ts`: "Choose a customer" label format and "Customer with no demo hint" (`pickerLabel`); "Picking a customer fills the request" mapping (`demoRequest` gives "150,000", "24", "Home improvement" for Maria, null with no hint)
- [x] 3.2 `apps/backoffice/lib/demo-accounts.test.ts`: "Every seeded staff user has a button"
- [x] 3.3 `apps/api/test/security.e2e-spec.ts`: "Demo hint stays out of cases" (narrow the "seeded demo hint is in no response" test: catalog carries it with an outcome for Grace and Paolo; case list and detail do not); "Other roles cannot read the demo hint" (update the "only branch and loan officers can read the customer catalog" test: drop its `!('demoHint' in a)` check, assert Rina, Marco and Ella get `403` with no hint in the body); "Public staff list is gone" kept
- [x] 3.4 Walk "Pick a demo account", "Close the dialog without a pick", "Demo account then sign in" and "Demo account after a failed sign-in" on the back office
- [x] 3.5 Walk "Choose a customer", "Picking a customer fills the request", "Choosing another customer replaces the request", "Officer changes the filled request", "Next with an empty loan request" and "Reopened draft keeps its values" as Paolo

## 4. Docs

- [x] 4.1 `README.md` sign-in section; `docs/design-notes.md` demo access and staff UI paragraphs; `docs/build-plan.md` section 10 line that names `remove-demo-shortcuts` (flagged to Andrei)
- [x] 4.2 `docs/ai-evidence-log.md`: new entry (what the AI did, what Andrei decided, what was and was not verified)
