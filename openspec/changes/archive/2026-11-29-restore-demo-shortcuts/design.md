# Design: restore-demo-shortcuts

## Context

See proposal.md. `remove-demo-shortcuts` (PR #1) took out the sign-in picker and the `GET /api/auth/demo-users` endpoint, made `Applicant.demoHint` `select: false`, and made the loan request start empty. The `demo_hint` jsonb column and the seed that fills it are still there.

## Decisions

**D1. Demo account list in the back office, not from the API.** `apps/backoffice/lib/demo-accounts.ts` holds name, role label and email for each seeded user plus the shared test password, and the login page passes it to `LoginScreen` as an optional `demoAccounts` prop. The API keeps answering `404` for the old staff list, so no new unauthenticated endpoint exists.
Not chosen: bring back `GET /api/auth/demo-users` (one source of truth, but a public endpoint that lists staff; the security e2e test asserts it is gone).
Drift risk: the list copies `SEED_USERS` because `backoffice` may import only `ui` (ADR-002 R2). A Vitest test reads `packages/fixtures/src/seed-data.ts` as text and checks both lists hold the same emails and that the password equals `DEMO_PASSWORD`, so a seed change that is not copied fails the test. ADR-002 R2 and ADR-004 R2 govern imports; reading the file from disk in a test is not an import, so this is not a boundary escape.

**D2. In a dialog; fill, never submit.** Andrei asked for the accounts in a modal (29 Nov) so the sign-in form stays clean: a "Demo accounts" button under the form opens the facade `ViewDialog`. An account button calls `form.setValue` on email and password (validated), clears the failure message, closes the dialog and focuses Sign in. The normal submit path, rate limit and messages stay the only way in.

**D3. Outcome and reason in the seed.** `demo.outcome: 'Auto-approve' | 'Refer' | 'Decline'` and a short plain-words `demo.reason` (Andrei asked for the why next to the outcome, 29 Nov) are added to each applicant, because the free-text `expected` does not always name the outcome (Nico's reads "Debt-to-income above 40%"). It is the outcome under normal simulators; the outage variants stay in `expected`.

**D4. Catalog only.** `listApplicants` uses a query builder with `addSelect('a.demoHint')`; the entity keeps `select: false`, so the case list and case detail (which load the applicant relation) still never carry it. The e2e test is narrowed to assert that.

**D5. Pure helpers.** `pickerLabel(a)` returns `listName(a)` plus ` | <outcome>: <reason>` when a hint exists (outcome alone with no reason); `demoRequest(a)` returns `{ amount, tenor, purpose }` as form strings or null. Both live in `packages/ui/src/format.ts` with unit tests. `matchesCustomer` is unchanged (no search by outcome).

**D6. Fill on pick, new application only.** `chooseCustomer` sets the three fields from `demoRequest` and clears `otherPurpose`. The picker is disabled on a saved draft, so a reopened draft never gets the seeded values.
