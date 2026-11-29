F1 and F2 (docs/build-plan.md), demo access (PRD "equivalent controlled demo access"): bring back demo shortcuts so a Demo Day walk is fast.

## Why

Andrei asked on 29 Nov 2026 for two shortcuts that the earlier change `remove-demo-shortcuts` removed:
1. One-click demo accounts on the sign-in screen that fill the email and the shared test password.
2. The planned outcome next to each customer in the picker with a short reason (for example "Garcia, Lito Mendoza | Decline: credit score below 600"), and the customer's seeded loan request filled in when picked.

Andrei chose "always on" in every build over a development-only flag or a cheat sheet. Typing 16 scenarios by hand during a live demo is slow and error prone.

## What Changes

- Sign-in: a "Demo accounts" button opens a dialog with one button per seeded staff user (name and role). A click fills email and password; it does not submit. The list lives in the back office app; the API still has no public staff list (`GET /api/auth/demo-users` stays `404`).
- Customer picker: each option reads "Last, First Middle | <outcome>: <reason>" (Auto-approve, Refer or Decline, plus a plain-words why). After a pick, the customer panel shows the scenario line (for example "F2: refer, thin file and score 612 (C)").
- Picking a customer on a new application fills amount, tenor and purpose from that customer's seeded request. The officer can still change them. A reopened draft keeps its saved values.
- The seeded `demo` gets an `outcome` and a short `reason`. `GET /catalog/applicants` (branch and loan officers only) returns the demo hint; case list and case detail still never do.

Modules (detail in design.md and tasks.md): `packages/fixtures`, `packages/base/src/catalog`, `packages/ui` (types, format, login screen), `apps/backoffice` (login page, demo account list, application form), `apps/api/test/security.e2e-spec.ts`, specs, `README.md`, `docs/design-notes.md`, `docs/build-plan.md` (section 10 line), `docs/ai-evidence-log.md`.

## Capabilities

### Modified Capabilities
- `staff-sign-in`: replaces "No demo user shortcut" with "Demo accounts fill the form".
- `assisted-application-stepper`: changes "Customer step shows the core banking record" and replaces "Loan request starts empty" with "Picking a customer fills the seeded request".

## Out of scope

- Auto-submit on a demo account click, a public API staff list, decision rules, roles, money, migrations (the `demo_hint` column already exists).
- Searching by outcome.

## Impact

Risk: the deployed sign-in page shows staff emails and the shared test password to anyone with the link. Accepted by Andrei for the demo; all data is synthetic and production would use SSO with MFA (LND-PLT-001).
