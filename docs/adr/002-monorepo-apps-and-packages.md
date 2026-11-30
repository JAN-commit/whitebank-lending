# ADR-002: Monorepo apps and packages

Status: Accepted, 28 Nov 2026 (John chose the layout and the two open points: `apps/web` stays an empty shell, `apps/admin` takes Decisioning and Simulators).
Amended 28 Nov 2026, before any code, from the proposal-verifier review: R2 narrows `fixtures` to seed data and R3 adds
that fake-only data is read through its port; `AuthGuard` sits in `base/auth`, not `core`. For John to confirm in PR review.
Amended 28 Nov 2026 (change `adopt-reference-stack`, task 1.1): R2 widens `config` to also hold the shared ESLint 9
flat config (`eslint/base.mjs`, `eslint/next.mjs`). ADR-003 restates this rule.
Amended 28 Nov 2026 (change `enforce-code-standards`): R2 is enforced by lint; see ADR-004 R1 to R3. The Next apps
import `ui` only and reach `shared` through it.
Amended 28 Nov 2026 (change `narrow-to-required-slice`): with F3 to F8 and Reports removed, R1's `apps/backoffice`
holds applications, approvals, booking, disbursements, booking exceptions, queues and SLA; `apps/admin` holds the
simulator toggles only; R2's `decision` no longer has routing or a harness. The package layout and dependencies do not
change.
Amended 28 Nov 2026 (change `revamp-ui`, John's decision): R1's `apps/web` holds a static public landing page with
one "Staff sign in" link, and no form, session or API call. The back office shows the same page (one component in
`packages/ui/src/landing.tsx`) at its root to visitors who are not signed in; signed-in staff go to Home. Borrower
self-service stays deferred. `web -> ui` was already allowed by R2.
Amended 29 Nov 2026 (change `revamp-ui`, John's decision, design D18): the admin console root also shows that landing
page to visitors who are not signed in, with sign-in at the admin console; signed-in users go to the simulators.
`apps/admin` otherwise still holds only the simulator toggles.
Amended 29 Nov 2026 (John's decision): `apps/admin` is removed. The simulator toggles are a back office screen
(`apps/backoffice/app/simulators/`), because PRD 5.1 says configuration is a section of the same navigation, not a
separate admin app, and the app held one screen at the cost of its own build, image, Render service, CORS origin and
sign-in. Option not taken: keep the app and record the deviation from the PRD. R1's `apps/admin` line and the
Consequences line on admin screens no longer apply. Every role can still toggle the simulators, as before.
Amended 30 Nov 2026 (change `restore-full-scope`, John's decisions, design D6 and D7), restoring flows F3 to F8 and
Reports:
- R1: `apps/backoffice` also holds Decisioning (rule sets, harness, automation mode and kill switch, under an
  Administration group), AML escalations, the audit log, intake, the credit committee, collections (overview, collector
  queue, restructuring, write-off and recovery, loan screen) and reports. The admin screens join the back office
  instead of a new app, so the app list does not change.
- R2: `decision` again holds routing (automation mode and kill switch, stored on each decision record) and the
  harness that re-decides past cases with a candidate rule set; both stay pure. `contracts` gains the ports for OCR,
  appraisal, the delinquency feed and core servicing, and the AML export joins the KYC and AML port. `base` gains the
  `intake`, `collateral`, `compliance`, `collections`, `governance` and `reports` modules. No package and no
  dependency between packages is added, so the ADR-004 boundary matrix does not change.
- The 29 Nov note "every role can still toggle the simulators" no longer holds: every signed-in user still reads the
  modes, but only the tenant admin and the loan operations supervisor change one (`403` for every other role). Option
  not taken: tenant admin only, which would break the recorded walkthrough and three specs where Ella Reyes toggles.

## Context
The repo had one NestJS app (`apps/api`) and one Next.js app (`apps/web`) holding every staff screen. The API folders
import each other freely (for example `common/money.spec.ts` imports a simulator, controllers import sample data from
fakes, the decision engine tests import seed data). Nothing stops a feature module from reaching into a fake instead of
its port, or the pure engine from importing the database. Staff operations, rule administration and (later) borrower
screens have different users and release risk, so they should not share one Next.js app.

## Decision
- **R1.** Apps hold wiring only:
  - `apps/api`: NestJS bootstrap, env, module wiring, simulator fakes (`src/simulators/`, one per port, each with its
    outage/timeout toggle), seed runner (`src/seed/`) and e2e tests (`test/`).
  - `apps/backoffice`: staff operations (applications, approvals, booking, disbursements, booking exceptions, queues,
    SLA; since 30 Nov 2026 also Decisioning, AML escalations, audit log, intake, committee, collections and reports,
    see the amendment above). Port 3000.
  - `apps/admin`: simulator toggles. Port 3002. (Removed 29 Nov 2026; the toggles are a back office screen, see the
    amendment above.)
  - `apps/web`: customer-facing site. A static public landing page only (amended by `revamp-ui`): no form, session or
    API call; borrower self-service stays deferred (`docs/build-plan.md` section 8). Port 3003.
- **R2.** Packages, with one-way dependencies (an arrow means "may import"):
  - `shared`: no framework. Money and rounding (`money.ts`, ADR-001 R4), roles, plain helpers. Imports nothing internal.
  - `contracts`: port interfaces, injection tokens, port data types (including `BureauReport`) and `ExternalServiceError`.
    -> shared.
  - `decision`: the pure decision engine, rule sets, routing and the harness (amended 30 Nov 2026). No NestJS,
    TypeORM, clock or randomness.
    -> shared, contracts.
  - `fixtures`: synthetic seed data (users, applicants, products, bureau profiles). -> shared, contracts. Used by
    `apps/api` (seed runner, fakes) and by `decision` tests only.
  - `core`: backend-only building blocks: `DomainError`, problem-details filter, role and user decorators, bigint
    transformer. -> shared, contracts. The global `AuthGuard` stays in `base/auth` because it reloads the `User` entity.
  - `base`: feature modules, entities, migrations, exported as `BaseModule`, `BASE_ENTITIES`, `MIGRATIONS`.
    -> shared, contracts, decision, core. Never imports `apps/*` or a fake.
  - `ui`: shared React components, API client, session, formatting for the Next.js apps (back office and web). -> shared.
  - `config`: shared TypeScript base config and shared ESLint flat config (amended 28 Nov 2026).
- **R3.** `base` reaches external systems only through `contracts` tokens; `apps/api` binds them to fakes in a global
  `SimulatorsModule`. Data that only a fake knows is read through its port.
- **R4.** No dependency cycles between packages. `fixtures` is a dev dependency of `decision` (tests only).
- **R5.** Backend packages build with `tsc` to `dist/` (CommonJS). `ui` is source-only and compiled by Next.js
  (`transpilePackages`). Jest maps `@whitebank/*` to package sources so tests never run against a stale build.

## Consequences
- Easier: the compiler enforces boundaries that were only conventions (engine purity, ports only, no fake imports).
- Easier: admin screens can ship and be secured apart from staff operations. (No longer applies: `apps/admin` was removed on 29 Nov 2026.)
- Harder: more package.json files; API dev restarts when a package build changes, so `pnpm dev` must run the package
  watchers too (turbo does).
- Harder: all paths in `AGENTS.md`, ADR-001, skills and docs move; the "Where to edit" table is the reference.
- Unchanged: API behaviour, routes, roles, database schema and migrations. Role checks stay in the API; hiding
  admin screens from the backoffice is cosmetic only.
