# WhiteBank Lending

Staff web app (back office) and API for a bank's personal loan origination: application, automated
credit decision, referral review and approval within authority limits, and idempotent booking and disbursement. It
implements the challenge's required slice of the WhiteBank Lending PRD (flows F1 and F2 and the failure case) and, on
the same engine, case history and booking path, flows F3 to F8 and Reports, with nine staff roles.

**Every external service is simulated, and all data is synthetic.** No real provider is called. No real person,
credential or account is used.

- Version: 0.2.0 (shown in the back office sidebar, on the sign-in screen, in the landing page footer and by `GET /api/health`); see [CHANGELOG.md](CHANGELOG.md)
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

### Other PRD flows

John deferred these on 28 Nov 2026 to keep the submission to the required slice, and restored them on 30 Nov 2026
from his earlier full-scope build ([build plan section 10](docs/build-plan.md)). A flow not finished and tested by
the freeze (1 Dec 2026, 09:00) is removed and listed in [build plan section 8](docs/build-plan.md#8-explicit-deferrals-vs-prd).

| Flow | What you can run | Persona |
|---|---|---|
| F3 | Branch-assisted capture: ID and payslip scan, income mismatch the officer must confirm before submit | Liza Navarro (declared PHP 85,000, payslip PHP 64,000), as Grace Lim |
| F4 | Partner spreadsheet (one draft per row, row flags and errors) and email bundle intake into drafts | Cordillera Foods file (Hannah Lopez, Mark Dela Cruz, Ana Dizon); Paulo Esguerra's email, as Paolo Tan |
| F5 | Home loan: collateral, appraisal (LTV 80.4% vs 80%), counter-offer PHP 4,400,000, three-vote credit committee, lien and insurance, amortizing schedule, payout to the developer | Carlo Mendoza, PHP 4,500,000 / 180 months; committee Rina Aquino, Ben Castro, Miguel Torres |
| F6 | Sanctions decline opens an AML escalation; plain borrower notice on every decline; Compliance exports and reads the audit log | Ramon Cruz, as Diane Yu |
| F7 | Delinquency feed, collector queue, fair collection rules, promises, restructuring and write-off within authority, recoveries | Feed loans LN-2025-0387, LN-2024-0791, LN-2024-0874, LN-2024-0918, as Jun Ramos and Rina Aquino |
| F8 | Rule set draft, harness on past cases, four-eyes publish, automation mode and kill switch | Celia Ortiz drafts, Leo Santiago publishes |
| Reports | Origination funnel, turnaround and SLA, decision mix, portfolio quality, collections performance (LND-RPT-001 to 005, read-only; metrics without data say why) | Any of the six report roles |

The Cordillera Foods applicants already have open cases in the full demo set (`--demo-cases`), so walk F4 on a
database seeded without it.

## Roles and demo users

Sign in with email and password at `/login`. Every user has the test-only password `demo1234`. Everyone signs in on
the back office (http://localhost:3000/login), where every role lands on Home, which shows that role's own work. The simulator toggles are a back office screen
that only the loan operations supervisor and the tenant admin see (sidebar: Integrations, Simulated services) and only they can change; the API lets every
signed-in user read the modes. The sign-in screen has a
"Demo accounts" button that opens a dialog: picking a user fills the email and the shared test password, then press Sign in. The API still has no public
staff list.
A wrong email or password always shows "Email or password is incorrect"; too many attempts show the wait the API returns.

| Role | Users | Can |
|---|---|---|
| Branch officer | Grace Lim | Capture and submit |
| Loan officer | Paolo Tan, Andrea Lim | Capture, review referrals, request documents, recommend, record borrower acceptance, retry a decision after an outage |
| Approver | Rina Aquino (PHP 1,000,000), Miguel Torres (PHP 150,000), Ben Castro (PHP 1,000,000) | Approve, decline or return within authority; vote in the credit committee (any approver, whatever the limit); decide restructures and write-offs within authority |
| Loan operations | Marco Bautista, Ella Reyes, Lorna Pineda | Prepare a booking (maker), confirm or retry a booking another loan ops user prepared (checker), follow up booking exceptions, record lien, insurance and committee conditions. Never confirm your own booking |
| Compliance | Diane Yu | Read-only on cases; AML escalations, audit log, Decisioning (read-only), reports |
| Credit risk | Celia Ortiz | Draft rule sets, run the harness, publish someone else's draft, automation mode and kill switch; reports |
| Tenant admin | Leo Santiago | Publish or reject rule set drafts (never own), automation mode and kill switch; reports |
| Collections | Jun Ramos | Load the delinquency feed, calls and promises, propose restructures, recommend write-offs, record recoveries, demo clock; reports |

These are the PRD 4.1 roles; the platform operator is phase 2 in the PRD. The loan officer, approver, collections, credit risk, compliance and tenant admin roles also see Reports (PRD 4.1). Every role may change a simulator mode (a demo control).

Workbook users sign in as `<username>@whitebank.test`: `paolo.tan`, `rina.aquino`, `miguel.torres`, `marco.bautista`,
`ella.reyes`. Grace Lim (`grace.branch`) and Andrea Lim (`andrea.officer`) are kept from the prototype. The restored
roles and Ben Castro follow the same pattern (for example `diane.yu`, `celia.ortiz`, `leo.santiago`, `jun.ramos`,
`ben.castro`); the Demo accounts dialog lists them all. Lorna Pineda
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
| `apps/backoffice/` | Staff screens: queues, SLA watch, applications, approvals, booking, disbursements, booking exceptions, intake, committee, AML escalations, audit log, collections, loans, reports, Decisioning, simulated services (port 3000) |
| `apps/web/` | Public landing page (static, one "Staff sign in" link, no form); borrower self-service is deferred (port 3003) |
| `packages/base/` | API feature modules, entities and the migrations (`src/database/migrations/`, registered in `index.ts`, run on API boot) |
| `packages/decision/` | Pure decision engine, rule sets, routing and the harness |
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
| Back office :3000 | Landing (signed out), Sign-in, Home, Work queues, SLA watch, All applications, New application (steps: Customer, Loan request, Preview; ID and payslip scan with the income choice; Submit opens the consent confirmation), Intake (`/intake`), Approvals, Committee (`/committee`), Booking, Disbursements, Booking exceptions, AML escalations (`/aml`), Audit log (`/audit`), Collections (`/collections`, `/collections/queue`, `/collections/restructuring`, `/collections/write-off`), Loan (`/loans/[no]`), Reports (`/reports/funnel`, `/turnaround`, `/decisions`, `/portfolio`, `/collections`), Decisioning (`/decisioning`, under Administration), Simulated services (a summary says which services are not normal, with "Set all to normal"), Case detail (tabs Overview, Decision, Documents, Booking, History; `?tab=` in the address; the case actions sit in the header, which stays in view in compact form on wide screens) |

Light and dark themes: the back office follows the device setting until you press the sun or moon button in the top
bar (also on sign-in), which switches at once and remembers the choice in this browser (`wb-theme` in local storage,
nothing personal). The customer landing page stays light. Before and after screenshots were taken locally for
the walkthrough and are not kept in the repo.

Every confirm or irreversible action opens a dialog with the applicant, amount and outcome before anything is sent;
outcomes show as toasts; lists and the case screen have loading, empty and error states with a retry.

Every case list has a search box (applicant name or application number, sent to the API as `GET /applications?q=`)
and, where it holds more than one stage, a stage filter. Both stay in the page address, so a link or Back reopens the
same view. When a list is narrower than 820 px (always on a phone) it shows one card per case instead of a table.

On every boot, the API runs migrations and upserts the seed data: users, the personal loan and home loan products,
rule sets (`PL-RS-n`, `HL-RS-1`), applicants, sample intake files, feed loans and simulator settings. It never touches cases.

The schema is one `Init` migration, then `ApplicantNameParts` (last, first and middle name on applicants, filled by
the seed on boot), then `RestoreFullScope` (30 Nov 2026: the tables and columns of the restored flows). An existing
database, including the Render one, migrates forward on the next boot with no reset; `RestoreFullScope.down()` drops
what it added. To start from a clean database: `pnpm db:down -v` (deletes the local volume), then `pnpm db:up`, and recreate `whitebank_test`.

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
| api | `DATABASE_URL`, `JWT_SECRET` (required), `WEB_ORIGINS` (the back office URL), `PORT`, `TRUST_PROXY` once the proxy hop count is known, `DEMO_CONTROLS=on` to keep the collections demo clock in production |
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
it is created. A sleeping API also resets the in-memory rate-limit counters and the collections demo clock.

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

Each service sits behind its own interface, so a real provider can replace it without changing the workflow. The loan
operations supervisor and the tenant admin toggle modes on the back office Simulated services screen (sidebar:
Integrations) or with `PUT /api/simulators/{service}` and the body `{"mode": "normal" | "outage" | "timeout"}`; any other
role gets `403`. Every signed-in user can read the modes with `GET /api/simulators`.

| Service key | Stands in for |
|---|---|
| `kyc_aml` | KYC and AML screening: identity check and sanctions or watchlist screening (outage sends new decisions to manual review), and the AML escalation export (F6) |
| `credit_bureau` | Credit bureau report |
| `core_banking` | Core banking: offer quotes and loan creation |
| `disbursement` | Payout to the borrower, or to the developer account for a home loan |
| `e_signature` | Borrower signature |
| `statement_analysis` | Bank statement analysis |
| `ocr` | Document reading: ID and payslip scans, partner spreadsheets and email bundles (F3, F4) |
| `appraisal` | Property appraisal (F5) |
| `delinquency_feed` | Core banking's daily delinquency feed (F7) |
| `core_servicing` | Core servicing: restructure and write-off booking (F7) |

The collections screens also have a demo clock to show the contact-hours and Sunday rules. Only collections can set
it, it affects the collections rules only, every change is logged, and it is off in production unless `DEMO_CONTROLS=on`.

## Design rules

- **Money:** integer centavos everywhere, with rounding only in `money.ts`
  ([ADR-001](docs/adr/001-money-as-integer-centavos.md)). Add-on rates are monthly basis points (R3); home loan rates
  are annual basis points on an amortizing schedule (R3a).
- **Decisions:** every decision stores its inputs, rule set version and outcome. `GET /api/decisions/:id/replay`
  re-runs it and must match. Rule sets are versioned (`PL-RS-n`, `HL-RS-1`). A published version never changes,
  a new one is published only by a second person, and cases keep the version they were submitted under.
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
