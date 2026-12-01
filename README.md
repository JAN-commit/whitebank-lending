# WhiteBank Lending

Staff web app (back office) and API for a bank's personal loan origination: application, automated
credit decision, referral review and approval within authority limits, and idempotent booking and disbursement. It
implements the challenge's required slice of the WhiteBank Lending PRD: flows F1 and F2 and the failure case, with five
staff roles.

**Every external service is simulated, and all data is synthetic.** No real provider is called. No real person,
credential or account is used.

- Version: 0.1.0 (shown in the back office sidebar, on the sign-in screen, in the landing page footer and by `GET /api/health`); see [CHANGELOG.md](CHANGELOG.md)
- Tenant bank: Kalinaw Bank (synthetic), named in the loan documents and borrower notices

## What it does

```
application -> automated decision -> (referral review -> approval) -> offer and e-signature
            -> pre-booking checklist -> booking (maker-checker) -> disbursement
```

### Required slice (Program Mechanics)

Start here.

| Flow | What you can run | Persona |
|---|---|---|
| F1 | Auto-approved personal loan: application, automated decision, borrower acceptance, booking (maker-checker) and disbursement | Maria Santos, PHP 150,000 / 24 months |
| F2 | Referred loan: officer review, counter-offer with override reason, approval within authority, booking | Joel Reyes, PHP 200,000 / 36 months |
| Failure | A credit bureau outage sends the case to manual review instead of declining it; a core banking timeout during booking is retried with the same idempotency key and no duplicate loan is created | any case, toggles on the back office Simulated services screen |
| Controls | Roles, maker-checker and authority limits enforced by the API (Miguel Torres, limit PHP 150,000, is blocked on Rafael Gomez's PHP 400,000 case and Rina Aquino approves it; the booking maker cannot confirm his own booking) | Rafael Gomez, PHP 400,000 / 36 months (the picker fills his seeded PHP 500,000; either is above Miguel's limit) |

On a new application the customer list shows each customer with the planned outcome and a short reason (for example
"Garcia, Lito Mendoza | Decline: credit score below 600"), and picking one fills amount, tenor and purpose from the seeded request; change
them to try other terms (for Rafael Gomez's controls case, type PHP 400,000).

Every simulated service has an outage mode and a timeout mode. Where each required capability is enforced and tested:
[design notes, section 5](docs/design-notes.md#5-security-boundaries) and the tests listed in section 2.

### Also in the slice

| Flow | What you can run | Persona |
|---|---|---|
| F1 extra | Signed documents stored with a hash in the case document repository | Maria Santos |
| F2 extra | Documents requested, simulated borrower upload, bank statements analysed | Joel Reyes |
| Declines | Knockouts (sanctions from the KYC and AML screening, age, existing default; debt-to-income is covered by tests) and a low score decline with reason codes | Ramon Cruz (sanctions), Ben Ocampo (age), Jessa Manalo (existing default), Lito Garcia (low score) |
| KYC and AML | A screening outage or timeout goes to manual review and is retried; identity not verified refers the case (no seeded applicant has it, the tests cover it) | Kristine Uy, PHP 40,000 / 12 months, with the `kyc_aml` toggle |

### Not in this build

The other PRD flows (F3 OCR scan, F4 intake, F5 home loan and credit committee, F6 AML escalation, F7 collections,
F8 rule set governance) and Reports are not built: John deferred them on 28 Nov 2026 to keep the submission to
the required slice. They are deferred: see [build plan section 8](docs/build-plan.md#8-explicit-deferrals-vs-prd).

## Roles and demo users

Sign in with email and password at `/login`. Every user has the test-only password `demo1234`. Everyone signs in on
the back office (http://localhost:3000/login), where every role lands on Home, which shows that role's own work. The simulator toggles are a back office screen
that every role opens from the sidebar (Integrations, Simulated services). The sign-in screen has a
"Demo accounts" button that opens a dialog: picking a user fills the email and the shared test password, then press Sign in. The API still has no public
staff list.
A wrong email or password always shows "Email or password is incorrect"; too many attempts show the wait the API returns.

| Role | Users | Can |
|---|---|---|
| Branch officer | Grace Lim | Capture and submit |
| Loan officer | Paolo Tan, Andrea Lim | Capture, review referrals, request documents, recommend, record borrower acceptance, retry a decision after an outage |
| Approver | Rina Aquino (PHP 1,000,000), Miguel Torres (PHP 150,000) | Approve, decline or return within authority |
| Loan operations | Marco Bautista, Ella Reyes, Lorna Pineda | Prepare a booking (maker), confirm or retry a booking another loan ops user prepared (checker), follow up booking exceptions. Never confirm your own booking |

These are the PRD 4.1 roles the slice uses. Collections, credit risk manager, compliance/audit and tenant administrator are deferred; the platform operator is phase 2 in the PRD.

Workbook users sign in as `<username>@whitebank.test`: `paolo.tan`, `rina.aquino`, `miguel.torres`, `marco.bautista`,
`ella.reyes`. Grace Lim (`grace.branch`) and Andrea Lim (`andrea.officer`) are kept from the prototype. Lorna Pineda
(`lorna.pineda`) is a third loan ops user. Demo: Marco prepares, Ella confirms. Rowena Dizon (loan officer and approver) from the test workbook is not seeded: a user has one role.
`pnpm --filter @whitebank/api seed -- --reset` wipes case data and removes users and applicants no longer in the seed. Roles, maker-checker and authority limits are enforced by the API; the UI only hides what a user cannot do (one
shared rule, `packages/ui/src/can.ts`): actions for the wrong role or status are not shown, the maker sees a note
instead of the checker step, and an approver sees "Above your approval limit. Needs a higher approver." instead of
approve, decline and return on a case above their limit. The API is less strict on that last point (it refuses only
approve), see [design notes section 5](docs/design-notes.md#5-security-boundaries).

## Stack

- pnpm workspaces and Turborepo
- API: NestJS 11, TypeORM 0.3, PostgreSQL
- Web: Next.js 16, React 19
- Specs: OpenSpec (`openspec/`)

## Repository layout

| Path | What |
|---|---|
| `apps/api/` | NestJS bootstrap and wiring, simulated adapters (`src/simulators/`), seed runner (`src/seed/`), e2e tests (`test/`, one spec per area) |
| `apps/backoffice/` | Staff screens: queues, SLA watch, applications, approvals, booking, disbursements, booking exceptions, simulated services (port 3000) |
| `apps/web/` | Public landing page (static, one "Staff sign in" link, no form); borrower self-service is deferred (port 3003) |
| `packages/base/` | API feature modules, entities and the migrations (`src/database/migrations/`, registered in `index.ts`, run on API boot) |
| `packages/decision/` | Pure decision engine and rule sets |
| `packages/shared/` | Money and rounding (ADR-001), roles; no framework |
| `packages/contracts/` | Port interfaces and tokens for every external service |
| `packages/core/` | `DomainError`, problem-details filter, role and user decorators |
| `packages/fixtures/` | Synthetic seed data (users, applicants, products, bureau profiles) |
| `packages/ui/` | Shared React components, API client, session and formatting for the two web apps |
| `packages/config/` | Shared TypeScript and ESLint config, package boundary matrix (ADR-004) |
| `docs/` | Build plan, design notes, ADRs, AI evidence log |

Dependencies between packages go one way only (ADR-002 R2): for example `base` uses ports from `contracts` and never
imports a simulator or `fixtures`.

## Run locally

Requires Node 22+, pnpm 9.15.9 (pinned in `packageManager`) and Docker.

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/backoffice/.env.example apps/backoffice/.env.local
pnpm db:up          # Postgres on localhost:5433
pnpm dev            # builds the packages, then API :3001 (/api/health, /api/docs), back office :3000, web :3003
```

Open http://localhost:3003 (or http://localhost:3000 when signed out) for the landing page; its "Staff sign in"
button opens the back office sign-in (`NEXT_PUBLIC_BACKOFFICE_URL` on the customer site, default http://localhost:3000).
After sign-in every back office role lands on Home: its own counts, the next five cases by SLA, and shortcuts.

Screens (one design system in both apps: neutral grays, one indigo accent, Inter and JetBrains Mono; change `polish-ui-production`):

| App | Screens |
|---|---|
| Web :3003 | Landing page: how it works, benefits, FAQ |
| Back office :3000 | Landing (signed out), Sign-in, Home, Work queues, SLA watch, All applications, New application (steps: Customer, Loan request, Preview; Submit opens the consent confirmation), Approvals, Booking, Disbursements, Booking exceptions, Simulated services (a summary says which services are not normal, with "Set all to normal"), Case detail (tabs Overview, Decision, Documents, Booking, History; `?tab=` in the address; the case actions sit in the header, which stays in view in compact form on wide screens) |

Light and dark themes: the back office is light by default, even on a device set to dark mode, until you press the
sun or moon button in the top bar (also on sign-in), which switches at once and remembers the choice in this browser
(`wb-theme` in local storage, nothing personal). The customer landing page stays light. Before and after screenshots
were taken locally for the walkthrough and are not kept in the repo.

Every confirm or irreversible action opens a dialog with the applicant, amount and outcome before anything is sent;
outcomes show as toasts; lists and the case screen have loading, empty and error states with a retry.

Every case list has a search box (applicant name or application number, sent to the API as `GET /applications?q=`)
and, where it holds more than one stage, a stage filter. Both stay in the page address, so a link or Back reopens the
same view. When a list is narrower than 820 px (always on a phone) it shows one card per case instead of a table.

On every boot, the API runs migrations and upserts the seed data: users, the personal loan product, rule sets,
applicants and simulator settings. It never touches cases.

The schema is one `Init` migration plus `ApplicantNameParts` (last, first and middle name on applicants, filled by the seed on boot). To start from a clean database: `pnpm db:down -v` (deletes the local volume), then `pnpm db:up`, and recreate `whitebank_test`.

- To load sample cases (Joel and Liza referred, three declines): `node apps/api/scripts/demo-cases.mjs`
- To wipe all cases and re-seed: `pnpm --filter @whitebank/api seed -- --reset`
- To wipe all cases and load the full demo set (17 cases, every stage): `pnpm --filter @whitebank/api seed -- --reset --demo-cases`.
  The cases go through the real API (an in-process copy on a free local port) as the demo users, so decisions,
  maker-checker and case history are real. Set `DATABASE_URL` to pick the database. The list is
  `packages/fixtures/src/demo-cases.ts`:

  | Stage | Customers |
  |---|---|
  | Pending checker (confirm books and pays out) | Maria Santos (prepared by Marco), Bea Ramirez (prepared by Ella, so Marco or Lorna confirms) |
  | Ready for booking | Paulo Esguerra, Mark Dela Cruz |
  | Booking exceptions | Joel Reyes (booking failed while core banking was down), Kristine Uy (booked, payout failed while disbursement was down) |
  | Approved, waiting for acceptance | Rafael Gomez (PHP 500,000, approved by Rina) |
  | Recommended, waiting for an approver | Nico Villareal (over Miguel's PHP 150,000 limit) |
  | Referred / documents requested | Hannah Lopez / Liza Navarro |
  | Disbursed | Ana Dizon, Ivy Domingo (confirmed by Lorna) |
  | Declined | Ramon Cruz (sanctions), Lito Garcia (score), Ben Ocampo (age) |
  | Draft | Jessa Manalo (by Grace), Ana Dizon again (repeat borrower, by Andrea) |

## Deploy (containers)

The API and back office each have a Dockerfile (`apps/<app>/Dockerfile`, built from the repo root).
`docker-compose.prod.yml` runs them with Postgres 16, the same way any host would:

```bash
JWT_SECRET=$(openssl rand -hex 32) docker compose -f docker-compose.prod.yml up --build -d
```

It uses its own project name and volume, so it never touches the dev database. Stop `pnpm dev` first, since it uses the
same ports (3000, 3001).

| Service | Settings |
|---|---|
| api | `DATABASE_URL`, `JWT_SECRET` (required), `WEB_ORIGINS` (the back office URL), `PORT`, `TRUST_PROXY` once the proxy hop count is known |
| backoffice | Build argument `NEXT_PUBLIC_API_URL` (the API URL ending in `/api`). The browser reads it, so Next.js bakes it in at build time: a new API address needs a rebuild |

On start the API runs pending migrations and upserts the seed reference data, so a fresh database is ready without a
separate step. The health check is `GET /api/health` (it also checks the database and returns the product `version`).

### Deploy on Render (free plan)

This is the MVP's dev deployment: API `https://wb-lending-api.onrender.com/api`, back office
`https://wb-lending-backoffice.onrender.com`. `render.yaml` is a Render Blueprint with all three
pieces in the Singapore region: `wb-lending-db` (Postgres 16, private network only), `wb-lending-api` and
`wb-lending-backoffice`, built from the Dockerfiles above. A `wb-lending-admin` service left from an earlier blueprint
is no longer used: delete it by hand in the Render dashboard (Render does not remove it on its own).

1. In Render, New, Blueprint, pick this repository and branch, and apply. Render creates the database and the two
   services and generates `JWT_SECRET`.
2. Check the service URLs. If Render added a suffix to a name that was taken, update `NEXT_PUBLIC_API_URL` on the
   back office (then redeploy it, since it is baked in at build time) and `WEB_ORIGINS` on the API.
3. Smoke test: `GET https://wb-lending-api.onrender.com/api/health`, sign in on the back office, then load sample cases
   with `node apps/api/scripts/demo-cases.mjs https://wb-lending-api.onrender.com/api`.
   After a quiet spell the back office shows "Please wait, connecting to the server..." for about a minute while the
   API wakes (it gives up after about 90 seconds with a retry button); the landing page at the root is not held back.

Free plan limits: each service sleeps after 15 minutes idle and takes about a minute to wake, so the first page load
after a quiet spell is slow (open both service URLs a few minutes before a demo). The free database expires 30 days after
it is created. A sleeping API also resets the in-memory rate-limit counters.

## Tests

```bash
docker compose exec db psql -U whitebank -c "CREATE DATABASE whitebank_test"   # once
pnpm test           # unit tests and API end-to-end tests (against whitebank_test)
```

- Each e2e run holds a Postgres advisory lock on the test database (`apps/api/test/global-setup.ts`). A second run
  started at the same time waits instead of wiping the first run's data.
- To run in parallel with someone else, point at your own database:
  `TEST_DATABASE_URL=postgres://whitebank:whitebank@localhost:5433/<your_db> pnpm --filter @whitebank/api test`.
- Lint and type check everything (packages and apps): `pnpm lint` (ESLint 9 with the shared config in
  `packages/config`, then `tsc --noEmit`). One app: `pnpm --filter @whitebank/backoffice lint`. Lint fails on package
  boundary breaks (ADR-004) and on raw `button`, `input`, `select` or `textarea` in a staff screen (ADR-003 R5).

## API settings

`apps/api/.env.example` lists every setting. The rate-limit lines are commented out, so the defaults apply:

| Variable | Default | Meaning |
|---|---|---|
| `THROTTLE_TTL_MS` | `60000` | Length of the counting window in milliseconds |
| `THROTTLE_LIMIT` | `300` | Requests per window, per client address and route |
| `THROTTLE_LOGIN_LIMIT` | `10` | Sign-in attempts per window, per client address |
| `TRUST_PROXY` | `0` | Proxy hops in front of the API. Leave at 0 until the deployment's hop count is confirmed |

Over the limit the API answers `429` with a `Retry-After` header, and the back office shows "Too many attempts" with
the wait time.

## Simulated services

Each service sits behind its own interface, so a real provider can replace it without changing the workflow. You can
toggle modes on the back office Simulated services screen (sidebar: Integrations) or with `PUT /api/simulators/{service}` and the body
`{"mode": "normal" | "outage" | "timeout"}`.

| Service key | Stands in for |
|---|---|
| `kyc_aml` | KYC and AML screening: identity check and sanctions or watchlist screening (outage sends new decisions to manual review) |
| `credit_bureau` | Credit bureau report |
| `core_banking` | Core banking: offer quotes and loan creation |
| `disbursement` | Payout to the borrower |
| `e_signature` | Borrower signature |
| `statement_analysis` | Bank statement analysis |

## Design rules

- **Money:** integer centavos everywhere, with rounding only in `money.ts`
  ([ADR-001](docs/adr/001-money-as-integer-centavos.md)). Add-on rates are monthly basis points (R3).
- **Decisions:** every decision stores its inputs, rule set version and outcome. `GET /api/decisions/:id/replay`
  re-runs it and must match. Rule sets are versioned (`PL-RS-n`). A seeded version never changes, and
  cases keep the version they were submitted under.
- **Booking:** booking and disbursement are idempotent (idempotency key, unique constraints, row lock), and core
  schedules must reconcile to the centavo.
- **Audit:** every state change writes an activity row with who, what and when, in the same transaction.

## Docs

| Document | What |
|---|---|
| [AGENTS.md](AGENTS.md) | Working rules for people and AI agents in this repo |
| [CHANGELOG.md](CHANGELOG.md) | Versions and the versioning policy |
| [docs/build-plan.md](docs/build-plan.md) | Lifecycle, data model, acceptance criteria, build log per flow |
| [docs/design-notes.md](docs/design-notes.md) | Product and technical design notes |
| [docs/adr/](docs/adr/) | Architecture decision records |
| [docs/ai-evidence-log.md](docs/ai-evidence-log.md) | AI assistance and verification log |
| [docs/ai-evidence-summary.md](docs/ai-evidence-summary.md) | AI-assisted development evidence: 500-word summary and workflow diagram |
| [docs/technical-documentation.pdf](docs/technical-documentation.pdf) | Submission upload: title page, design notes (Part 1) and AI evidence summary (Part 2) in one PDF; rebuild with `node docs/render-pdf.mjs` |

## Contributing

- Read `AGENTS.md` first.
- Keep changes small, with a test for each change; `pnpm test` must pass before you commit.
- Commit messages use `<type>: <summary>` (feat, fix, test, docs, chore, refactor).
- Use plain hyphens only, never em or en dashes.
- Add a line to `CHANGELOG.md` under Unreleased for every merged change.
