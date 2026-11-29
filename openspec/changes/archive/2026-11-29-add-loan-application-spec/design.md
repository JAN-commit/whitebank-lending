# Design

## Context

See proposal.md - Why. The behavior is in the applications module of the API (create, edit, submit) and is called by the new application screen. Tests that cover it today are spread over `security.e2e-spec.ts` (roles, product limits, incomplete draft), `prd-alignment.e2e-spec.ts` (consents, duplicates, rule set pinning), `prototype-alignment.e2e-spec.ts` (branch officer) and `flows.e2e-spec.ts` (case history of a full F1).

## Goals / Non-Goals

**Goals:** one place that says what the application API does, each rule with a Scenario and a test.

**Non-Goals:** changing behavior, renaming error codes, or moving existing tests.

## Decisions

**D1. A new capability, not more requirements in `assisted-application-stepper`.** The stepper spec is about the screen; API rules hold for any caller (Postman, another screen). Alternative: add API requirements to the stepper spec. Not taken: that spec is also changed by two other open changes on this branch (`polish-ui-production`, `searchable-customer-picker`), so a third delta on it risks archive conflicts, and it would mix screen and API rules.

**D2. Spec what the code does today.** The spec was written from the code and the existing tests, and checked against `docs/build-plan.md` (section 1 roles, item 3 of section 9, LND-INT-006, LND-INT-007). No disagreement was found. Two points worth knowing for the defense:
- The duplicate rule is one open application per customer **and product**. With one product (personal loan) this reads the same as "per customer" in the stepper spec.
- Submitting runs the automated decision in the same request, so the response is the decided case, not a `SUBMITTED` one.

**D3. Existing tests are linked only where they prove the whole Scenario.** A Scenario whose every THEN clause an existing test asserts names that test. Where an existing test proves only part of it (for example it checks the 403 but not that no application was created), the full Scenario gets a new test in one new file, so no existing test is edited. The proposal verifier found five such partial links on the first draft; they moved to the new file.

**D4. Overlap with `align-seed-with-test-cases`.** That open change adds a demo-data Scenario "Unknown applicant is refused". This change owns the API rule (`loan-application` "Unknown customer or product"); the demo-data Scenario is about the seed and can cite this one. That change also removes `CUST-004`, which today's decline test uses; whichever change lands second updates the customer ref, through the same `h.applicantId` helper.

## Risks / Trade-offs

- [A new test fails because the code differs from the spec] → Stop and flag to Andrei (AGENTS.md: if code and spec disagree, do not silently pick one).
- [`align-seed-with-test-cases` renames customer refs] → See D4.
