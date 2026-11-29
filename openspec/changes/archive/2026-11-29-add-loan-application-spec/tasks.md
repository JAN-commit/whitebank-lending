# Tasks

No API code changes (proposal, Out of scope). If a new test fails because the code differs from the spec, stop and flag it to Andrei before changing either one.

## 1. Contracts

- [x] 1.1 No port, DTO or type change. Confirm by reading `packages/base/src/applications/dto.ts` against the spec (amount and tenor whole numbers of at least 1, purpose up to 200 characters, three consent flags, unknown fields refused)

## 2. Implementation

- [x] 2.1 No implementation change. `pnpm exec openspec validate add-loan-application-spec --strict` passes

## 3. Tests

Already covered: the linked test asserts every THEN clause (link only, no change):

- [x] 3.1 "Branch officer captures and submits": `prototype-alignment.e2e-spec.ts` "captures and submits an application; the decision runs as usual"
- [x] 3.2 "Incomplete draft is saved" and "Incomplete draft is refused on submit": `security.e2e-spec.ts` "saves an incomplete draft but refuses to submit it, and keeps it after re-entry"
- [x] 3.3 "Out of limits on create": `security.e2e-spec.ts` "validation against product limits" (`rejects %o`)
- [x] 3.4 "One consent missing": `prd-alignment.e2e-spec.ts` "LND-INT-006 consent capture" first test (`partial` assertion)
- [x] 3.5 "Consents recorded and withdrawn": `prd-alignment.e2e-spec.ts` "logs a withdrawn consent on a draft and requires it again before submit"
- [x] 3.6 "Second open application", "Concurrent creates": `prd-alignment.e2e-spec.ts` "LND-INT-007 duplicate application detection"
- [x] 3.7 "New application after a decline": `prd-alignment.e2e-spec.ts` "allows a new application once the previous one is declined" (customer ref per design D4)

New, in `apps/api/test/loan-application.e2e-spec.ts` (each test title starts with `spec loan-application "<Scenario>"`):

- [x] 3.8 "Approver or loan ops creates an application": Rina, Marco and Ella (loan ops supervisor) each get `403 FORBIDDEN_ROLE`, and the application count is unchanged
- [x] 3.9 "Approver edits or submits a draft": Rina edit and submit both get `403 FORBIDDEN_ROLE`; the draft's amount and status are unchanged
- [x] 3.10 "Unknown customer or product": a random UUID for each gets `400 VALIDATION_FAILED` with the error on `applicantId` / `productId`; application count unchanged
- [x] 3.11 "Message names the product limits": PHP 500,001 gives the error "Amount must be between ₱20,000.00 and ₱500,000.00" on `requestedAmountCentavos`
- [x] 3.12 "Money that is not whole centavos": `400 VALIDATION_FAILED`; application count unchanged
- [x] 3.13 "Purpose too long or an unknown field": a 201-character purpose and an unknown field each get `400 VALIDATION_FAILED` (the purpose one with its error on `purpose`); application count unchanged
- [x] 3.14 "Out of limits on edit": edit to PHP 600,000 gets `400` on `requestedAmountCentavos`; draft keeps PHP 150,000
- [x] 3.15 "Edit after submit": edit of a decided application gets `409 INVALID_STATE`; amount unchanged
- [x] 3.16 "Submit twice": second submit gets `409 INVALID_STATE`; decision record count stays 1
- [x] 3.17 "Consents given in two steps": after step one only the credit check and data processing times are set; after the final submit the terms time is set and the first two times are unchanged, version `PL-CONSENT-v2`, channel `BRANCH_ASSISTED`
- [x] 3.18 "Submit and decide": the submit response shows status `APPROVED` and the same rule set version on the application and the latest decision
- [x] 3.19 "History of a submitted application": the first three history rows are application created, consent recorded, application submitted, each with actor Paolo Tan and a time
- [x] 3.20 "Draft edit is logged": edit amount to PHP 200,000 adds a `DRAFT_UPDATED` row by Paolo Tan with the new amount
- [x] 3.21 Ask Andrei before running; then `pnpm db:up` and `pnpm --filter api test:e2e -- loan-application` pass

## 4. Docs

- [x] 4.1 `docs/ai-evidence-log.md`: new `E<n>` entry (what the AI wrote, what Andrei decided: new capability, lands with this branch; what was verified)
- [x] 4.2 Change summary: design notes, README, build plan, seed and ADRs need no update (no behavior, scope, role or data change); say so
