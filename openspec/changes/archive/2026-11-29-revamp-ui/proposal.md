F1, F2 and the failure case (docs/build-plan.md), staff screens and sign-in: revamp the UI of the back office, admin console and customer site.

## Why

Screens are inconsistent, the case page is one long scroll, sign-in is a demo picker, and staff see buttons the API refuses. The apps need one design system and should show only what the user can do.

## What Changes

- One design system (design D1) in all three apps.
- **BREAKING (UI)** Email and password sign-in with clear errors; seeded users in a demo hint hidden in production unless flagged. Staff land on a new Home; sign-out opens sign-in.
- Confirm dialogs, toasts, and loading, empty and error states.
- **BREAKING (UI)** Actions a user cannot use are hidden, decided by one shared helper.
- Landing page with one "Staff sign in" link and no form, at the customer site and the staff app roots when signed out (ADR-002 R1 amended, John's decision).
- Case page in tabs, next action as header buttons opening dialogs (D11).
- New application as a three-step stepper with a consent modal and the customer's core record (D12).
- Search and a stage filter on every list, phone cards (D13 to D15).
- API change: `q` on `GET /applications`. Data change (Andrei's call): applicant name parts, migration `ApplicantNameParts`.

## Capabilities

### New Capabilities
- `staff-sign-in`: sign-in screen and redirect.
- `permission-aware-actions`: which actions and links a user sees.
- `staff-screen-feedback`: dialogs, toasts, list states.
- `public-landing`: the public landing page.
- `staff-home`: the Home dashboard after sign-in.
- `case-detail-layout`: case tabs, visible next action.
- `assisted-application-stepper`: steps, preview, consent modal.
- `case-list-search`: search, stage filter, phone cards.

### Modified Capabilities
- `staff-form-validation`: scenarios move to reachable paths.
- `loan-booking`: confirm and retry are hidden from non-supervisors instead of disabled.

## Impact

- `packages/ui/src/` (tokens, facade, `can.ts`, sign-in, landing, shell, schemas); `apps/backoffice/`, `apps/admin/`, `apps/web/`.
- `packages/base` (`q`, name columns, migration), `packages/fixtures` (name parts), `apps/api/test/` e2e.
- Staff Dockerfiles, compose, `render.yaml` (demo flag).
- ADR-002, `docs/build-plan.md` (data model, prototype differences), `AGENTS.md`, README, design notes, evidence log.

## Out of scope

- Auth, guard, rule or decision changes; API and data changes beyond the two named above.
- A customer application form or borrower self-service (deferred, build-plan section 8).
- Deploying `apps/web`, dark mode, browser tests.
