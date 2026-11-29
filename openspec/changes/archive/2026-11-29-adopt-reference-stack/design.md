## Context

The challenge rules say to build with the participant guide reference stack. The gap check on 28 Nov 2026 (see
proposal) found four gaps to close and one to keep as a recorded deviation. Current state:

- `pnpm lint` runs only `tsc --noEmit` in every package. No ESLint anywhere.
- The API has no request limits. `POST /api/auth/login` (public, `apps/api` global prefix `api`) can be called without
  bound. Errors go through `ProblemDetailsFilter` in `packages/core`, which already maps `HttpException` to RFC 9457.
- `packages/ui/src/ui.tsx` is hand-made: `Button`, `Card`, `Field`, `Badge`, `Banner`, `ConfirmDialog`, `Tabs` and
  more, styled by `wb.css`. Pages import these by name.
- Staff forms hold each field in `useState`. Validation happens only on the server. `ApplicationForm` already maps
  `VALIDATION_FAILED` field errors (`errors[].field`) onto fields; the other forms show a banner only.
- Forms with inputs: login (`packages/ui/src/login-screen.tsx`), `ApplicationForm`, case `ActionPanel`,
  `DecisionPanel`, `SecuredPanels`, loan servicing (`apps/backoffice/app/loans/[no]`), intake, AML, admin decisioning.
  The audit page input is a search filter, not a form: it gets the component swap only, no schema.
- Deadline 1 Dec 2026 12:00. Every existing Scenario in `credit-decision`, `referral-approval` and `loan-booking`
  must still pass after this change.

## Goals / Non-Goals

**Goals:**
- `pnpm lint` runs ESLint 9 and `tsc --noEmit` in every app and package, and passes.
- Per-IP request limits on the API, a stricter limit on sign-in, and a clear `429` contract the UI can show.
- `packages/ui` built on shadcn/ui (Radix, `cva`, Tailwind 4 tokens) with the current look kept.
- Staff forms validate on the client with react-hook-form and Zod, and show server field errors on the same fields.
- The one deviation (decimal.js) is written down with its reason.

**Non-Goals:**
- Moving API validation to Zod. `class-validator` DTOs stay the authority (AGENTS.md: rules live in the API).
- Visual redesign, new screens, Redis-backed limits, CI, any business rule, money or migration change.

## Decisions

### D1. One shared ESLint flat config in `packages/config`
`packages/config/eslint/base.mjs` (typescript-eslint recommended) and `next.mjs` (adds `eslint-config-next`). Each app
and package has a one-line `eslint.config.mjs` that imports one of them. `lint` script becomes
`eslint . && tsc --noEmit`, run by Turborepo as today; `packages/config` itself is plain JavaScript with no
`tsconfig.json`, so its script is `eslint .` only.
- Resolution under pnpm's strict layout: the rule packages (`@eslint/js`, `typescript-eslint`, `eslint-config-next`)
  are `dependencies` of `packages/config`, so they resolve from there. Every workspace that runs `eslint` lists
  `eslint` and `@whitebank/config` (`workspace:*`) as its own devDependencies; `packages/config` lists `eslint` as a
  devDependency too (it lints itself), plus the peer for consumers.
- `base.mjs` ignores `dist/**`, `coverage/**`, `.next/**`, `.turbo/**` and `next-env.d.ts`, because `turbo lint` runs
  after `^build` and must not lint compiled output.
- Flat-config `files` globs resolve from the folder of the config file that runs, which for an app is the app folder.
  So the Next rules use `app/**` and `components/**`, not `apps/*/app/**`.
- Alternative: one root `eslint.config.mjs` for the whole repo. Rejected: Next apps need their own plugin set and
  Turborepo caches per package, so per-package configs fit the current layout (ADR-002).
- Existing violations are fixed, not silenced. A disable comment is allowed only on one line with a reason.

### D2. `@nestjs/throttler` as a global guard, registered before `AuthGuard`
`ThrottlerModule.forRootAsync` reads `THROTTLE_TTL_MS` (default 60000) and `THROTTLE_LIMIT` (default 300).
`ThrottlerGuard` is the first `APP_GUARD`, so unauthenticated floods are counted before the auth check. The login
route gets `@Throttle({ default: { limit: THROTTLE_LOGIN_LIMIT, ttl: THROTTLE_TTL_MS } })` (default 10). The counter
key is the throttler default: route plus client IP, so the general limit applies per route. In-memory storage, one API
instance.
- Values chosen by John (28 Nov 2026): 300 per minute general, 10 per minute sign-in, 60000 ms window. Rejected:
  120 and 5, which risks locking out a demo user with several tabs open.
- Client IP: `main.ts` sets Express `trust proxy` from `TRUST_PROXY` (number of proxy hops). John chose to leave it
  unset (0) until the dev environment is reachable and its hop count is confirmed. With 0, `X-Forwarded-For` is
  ignored, so a client cannot fake a new address to get a fresh counter. Rejected: setting 1 now, which lets a client
  that reaches the API directly spoof the header.
- Alternative: per-username lockout on login. Rejected for now: it lets anyone lock out a real staff user by typing
  their username. Per-IP limits slow guessing without that risk. Recorded as a limitation in design notes.
- Alternative: rate limit at a reverse proxy. Rejected: no proxy in the dev deployment and it would not be testable
  in the e2e suite.

### D3. `429` goes through the existing problem filter
`ProblemDetailsFilter` gets one branch: `ThrottlerException` (status 429) -> `code: RATE_LIMITED`,
`detail: "Too many requests. Try again in N seconds."`, `retryAfterSeconds: N`, where N is read from the `Retry-After` header the guard already set on the response
(`ThrottlerException` carries no wait time). The `Retry-After` header set by the
throttler guard is kept. `packages/ui/src/errors.ts` gets the title "Too many attempts". The code is never shown in UI
text (review rule).
- Alternative: let the throttler send its default body. Rejected: every other error is RFC 9457; the client relies on
  `code`.

### D4. e2e tests run with high limits; one suite runs with low limits
The shared test app sets `THROTTLE_LIMIT` and `THROTTLE_LOGIN_LIMIT` high (e2e logs in many times from one IP).
A new `rate-limit.e2e-spec.ts` builds its own app with low limits to prove the 429 contract.
- Values are read when the app module is built, not when a file is imported: `throttleConfig(env)` lives in
  `packages/core` (so both `apps/api` and the login controller in `packages/base` can use it), the general limit comes
  through `ThrottlerModule.forRootAsync`, and the login `@Throttle` passes `limit` and `ttl` as throttler resolvable
  functions that call `throttleConfig(process.env)` per request. So each e2e file can set its own values before it
  builds its app.
- Counters are in memory per app, so `rate-limit.e2e-spec.ts` builds a fresh app per Scenario with that Scenario's env
  set first, using the shared `Harness` so the `api` prefix and `ValidationPipe` match. The harness sets its high
  limits on every `start()`, overriding any `.env` value (a copied `.env.example` would otherwise keep the login limit
  at 10 and break `loginAll()`), unless the spec passes its own with `start({ env })`; it seeds without signing anyone in (`seedOnly()`), and issues tokens with the app's
  `JwtService` (`tokenFor()`), so the sign-in counter under test starts at zero.
- Spending a limit on a write route uses requests that fail validation (`400`, nothing stored), so the "Rejected write
  does not change data" test can count rows before and after without hitting the one-open-application rule.
- Alternative: `@SkipThrottle` in tests. Rejected: tests would not exercise the real guard order.

### D5. shadcn/ui copied into `packages/ui`, existing component names kept as the public API
shadcn primitives (button, input, select, textarea, checkbox, dialog, tabs, badge, card, label, form) are generated
into `packages/ui/src/components/ui/`. `ui.tsx` keeps its exports (`Button`, `Card`, `Field`, `Badge`, `Banner`,
`ConfirmDialog`, `Tabs`, ...) but each one is rebuilt on those primitives with `cva` variants that match today's
variants (`primary`, `secondary`, `danger`, `accent`; `sm`). Tailwind 4 `@theme` tokens in `wb.css` carry the current
WhiteBank colours, radius and font.
- `packages/ui` is source-only and compiled by each app (ADR-002 R5), where `@/*` points at the app. So generated
  shadcn files use package-relative imports (`../../lib/utils`), never `@/`. Each app's `globals.css` has
  `@source "../../../packages/ui/src"` so Tailwind 4 scans the package (admin and backoffice have it; web gets it only when it starts using `@whitebank/ui`).
- Alternative: rewrite every page to call shadcn primitives directly. Rejected: touches every screen's markup four days
  before the deadline for no user-visible gain. Keeping the names means pages that already use them do not change. Raw
  controls are a separate cost: about 52 raw `input`, `select`, `textarea` and `button` elements in 11 files move to
  new facade controls (`Input`, `Textarea`, `Select`, `Checkbox`) exported from `ui.tsx`. Form screens get the swap as
  part of their react-hook-form rewrite; the three non-form screens (simulators, audit filter, case page) get it
  first. The lint rule is turned on last, once nothing raw is left.
- "Apps use only these components" is enforced by an ESLint rule in the Next config: `react/forbid-elements` on raw
  `button`, `input`, `select`, `textarea`, with `files: ['app/**/*.tsx', 'components/**/*.tsx']` (relative to each app,
  see D1). The rule is proved by a Vitest test inside `apps/backoffice` that builds `new ESLint({ cwd: <app folder> })`,
  so it loads the real `apps/backoffice/eslint.config.mjs`, and lints in-memory text with `lintText`. No fixture file is
  written to disk, so `pnpm lint` stays green.

### D6. react-hook-form + Zod, schemas in `packages/ui/src/schemas/`
One schema file per form. Money fields are typed as peso strings and turned into centavos with the existing
`pesosToCentavos` (integer, no floats, ADR-001 R2); a value it cannot parse is a field error. Limits that depend on
data (product min/max amount and tenor) come from a schema factory, for example `applicationSchema(product)`.
A helper `applyServerErrors(form, problem)` maps `VALIDATION_FAILED` `errors[].field` onto `form.setError`; a field the
form does not have, or any other error code, goes to the existing `ErrorBanner`.
- Alternative: share Zod schemas with the API and drop `class-validator`. Rejected: out of scope, touches every DTO,
  and the server must stay the authority even if the client check is skipped.
- Zod checks are UX only. No rule that the API enforces (roles, maker-checker, authority limits, override reason) is
  moved out of the API; the client may repeat a simple shape check such as "note at least 10 characters".

### D7. decimal.js not adopted
ADR-001 gets a dated amendment (R7): decimal.js was considered for money; rejected because all money is integer
centavos and all rates are integer basis points, so the only non-integer step is rounding, which already lives in one
tested function (R4). A decimal library would add a second money type to keep in sync.

### D8. New ADR-003 for the reference stack
Numbered rules: the stack list, the decimal.js deviation (pointing to ADR-001 R7), the throttler defaults, the
shadcn facade rule (D5), the form rule (D6), the PR title format (D9), and that `packages/config` now also holds the
shared ESLint config (ADR-002 R2 said TypeScript only; ADR-002 gets a dated pointer). AGENTS.md "Where to edit" gets
`packages/ui/src/components/ui/` and `packages/ui/src/schemas/`.

### D9. PR title format: commit format plus the change id
PR titles are `<type>: <summary> (<change-id>)`, for example
`feat: align with the participant guide reference stack (adopt-reference-stack)`. A PR with no OpenSpec change uses
the commit format alone. Commit messages never carry the change id. Written in AGENTS.md next to the commit rule.
Chosen by John (28 Nov 2026). Rejected: a capitalised type (`Feat: ...`), an extra rule to remember for no gain; and a
`[change-id]` prefix with no type, which loses the type at a glance.

### Dependencies
| Package | Adds |
|---|---|
| `packages/config` | dependencies `@eslint/js`, `typescript-eslint`, `eslint-config-next`, `globals` (Node and Jest globals for the base config, added during apply); peer and dev `eslint` |
| every app and package that lints | devDependencies `eslint`, `@whitebank/config` (`workspace:*`) |
| `apps/api`, `packages/base` | `@nestjs/throttler` (`packages/core` maps 429 by status and needs none) |
| `packages/ui` | `@radix-ui/react-slot`, `react-label`, `react-select`, `react-checkbox`, `react-dialog`, `react-tabs`; `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`; `react-hook-form`, `@hookform/resolvers`, `zod`; dev `vitest`. `tw-animate-css` left out on purpose: no open/close animations |
| `apps/backoffice`, `apps/admin` | none for forms: they import `useForm`, `Controller`, `z` and `useZodForm` from `@whitebank/ui/form`, so there is one copy of react-hook-form and its context |

All UI dependencies are added in one step before the shadcn primitives are generated, because the `form` primitive
imports `react-hook-form` and the others import `clsx`, the Radix slot and label, and `lucide-react`.

## Risks / Trade-offs

- [UI rewrite breaks a flow four days before the deadline] -> Facade approach (D5) keeps existing component calls, but
  about 52 raw controls in 11 files still change (D5); UI work is the last task groups, after throttler and lint are merged; every Scenario in the three existing specs is walked in the
  app again; if time runs out, the UI group can be split into its own change without touching the rest.
- [ESLint finds many existing errors] -> Fix in a separate commit per package; lint group goes first so the count is
  known early.
- [All users behind one office NAT share one IP and hit the limit] -> Defaults are generous (300 per minute general,
  10 per minute login) and set by env. Recorded as a limitation.
- [In-memory counters reset on restart and do not work across instances] -> One instance in this MVP; Redis storage
  named as the upgrade path in design notes.
- [Client and server validation drift] -> Server stays the authority; e2e tests still cover every `400`; the field
  mapping test proves a server error still lands on the field.
- [Behind a hosting proxy every request shows the proxy IP, so all users share one counter] -> `TRUST_PROXY` (D2)
  fixes it once the hop count is known. Until then the generous defaults keep a shared counter usable.
- [`TRUST_PROXY` set higher than the real hop count] -> a client can fake `X-Forwarded-For`. Kept unset by default;
  the e2e harness builds its own app and does not run `main.ts`, so the setting is covered by a unit test of the
  config function only. Stated as not verified end to end.

## Migration Plan

No data migration. Order: lint (D1) -> throttler (D2-D4) -> docs (D7, D8) -> UI facade (D5) -> forms (D6). Each group
leaves `pnpm build`, `pnpm lint` and `pnpm test` green. Rollback is a revert of that group's commits; no schema change.

## Open Questions

- How many proxy hops sit in front of the API in the dev environment? Answered when access is available; the answer
  only sets the `TRUST_PROXY` value (D2) and is recorded in design notes. It does not change the specs or tasks.
