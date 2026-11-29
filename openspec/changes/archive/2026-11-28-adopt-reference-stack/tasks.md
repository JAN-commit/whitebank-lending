## 1. ESLint 9 (D1)

- [x] 1.1 First, a dated amendment line in ADR-002 R2 stating the rule inline: `packages/config` also holds the
  shared ESLint config (ADR-003 in task 3.2 restates it). Then `packages/config`: add `@eslint/js`, `typescript-eslint`, `eslint-config-next` as
  dependencies and `eslint` as a devDependency and a peer; add ESM flat configs `eslint/base.mjs` (ignores `dist/**`,
  `coverage/**`, `.next/**`, `.turbo/**`, `next-env.d.ts`) and `eslint/next.mjs` (Next rule globs relative to the app
  folder, D1); add both, plus `./tsconfig.base.json`, to `exports` and `files` in `package.json`; `packages/config/eslint.config.mjs` imports
  `./eslint/base.mjs`; its own `lint` script is `eslint .` (no tsconfig, plain JS). Verify
  `pnpm --filter @whitebank/config lint` passes.
- [x] 1.2 Every other app and package: add devDependencies `eslint` and `@whitebank/config` (`workspace:*`), a
  one-line `eslint.config.mjs`, and change `lint` to `eslint . && tsc --noEmit`. Verify `pnpm install` succeeds and
  `pnpm lint` runs ESLint in every workspace (no "command not found", no unresolved config import).
- [x] 1.3 Fix existing lint errors, one commit per package. Any disable comment is single-line with a reason.
- [x] 1.4 Verify: `pnpm lint` passes from the root; `pnpm build` and `pnpm test` unchanged (record counts).

## 2. Rate limiting (D2, D3, D4)

- [x] 2.1 Add `@nestjs/throttler` to `apps/api` and `packages/base` (the login controller lives there); add
  `THROTTLE_TTL_MS`, `THROTTLE_LIMIT`, `THROTTLE_LOGIN_LIMIT` and `TRUST_PROXY` to `apps/api/.env.example` as
  commented-out lines with their defaults and a comment on hop count, so a copied `.env` sets none of them.
- [x] 2.2 Add a `throttleConfig(env)` function in `packages/core` that returns the three limits and `trustProxy` with
  defaults (300, 10, 60000, 0). Jest unit test `packages/core/src/throttle-config.spec.ts` (Scenario "Defaults when env
  is missing", plus a set value and a non-number falling back to the default).
- [x] 2.3 `ProblemDetailsFilter`: map any `HttpException` with status 429 to `RATE_LIMITED` with `retryAfterSeconds`
  (by status, so `packages/core` needs no throttler dependency); keep the `Retry-After` header and read the
  seconds from it (`ThrottlerException` carries none). Jest unit test in `packages/core` with a mock response that
  already has `Retry-After` (Scenario "Body and header", body part).
- [x] 2.4 Before the guard is on: the shared e2e app (`apps/api/test/helpers.ts`) sets `THROTTLE_LIMIT` and
  `THROTTLE_LOGIN_LIMIT` to 100000 on every `start()`, overriding any `.env` value, unless the caller passes overrides
  (`start({ env })`, used only by the rate-limit spec); add
  `Harness.seedOnly()` (`resetAndSeed` and the catalog of product and applicant ids, without `loginAll()`) and
  `Harness.tokenFor(who)` (signs a JWT with the app's `JwtService` for a seeded user and stores it, so `as()` works). Verify the full e2e suite passes, also with a README-style `apps/api/.env` copied
  from `.env.example` with the throttle lines uncommented.
- [x] 2.5 Wire `ThrottlerModule.forRootAsync` in `app.module.ts`; register `ThrottlerGuard` as the first `APP_GUARD`,
  before `AuthGuard`; `main.ts` sets Express `trust proxy` from `throttleConfig`. Add `@Throttle` on
  `POST /api/auth/login` with `limit` and `ttl` as resolvable functions that call `throttleConfig(process.env)` per
  request (D4). Verify `pnpm test` (unit + e2e) is green with the guard on.
- [x] 2.6 New `apps/api/test/rate-limit.e2e-spec.ts`. Each Scenario builds a fresh `Harness` with its own values
  (`start({ env })`, all four `THROTTLE_*`/`TRUST_PROXY` given explicitly; so the same `api` prefix and `ValidationPipe` as the API) and calls `seedOnly()`, and closes it after;
  tokens come from `tokenFor()`, never from sign-in (D4). One test per Scenario: "Under the
  limit", "Over the limit", "Unauthenticated flood is limited" (protected route, no token, proves the guard order),
  "Rejected write does not change data" (row counts before and after), "Window resets" (TTL 1000 ms, wait past it),
  "Repeated wrong passwords", "Sign-in limit is stricter than the general limit" (`THROTTLE_LIMIT=100`), "Body and
  header", "Forged forwarded header with TRUST_PROXY unset". Verify all e2e tests pass.
- [x] 2.7 Add Vitest to `packages/ui` with a `"test": "vitest run --passWithNoTests"` script; test files sit next to the code as
  `packages/ui/src/**/*.spec.ts`. Verify `pnpm test` from the root runs the `@whitebank/ui` test task.
- [x] 2.8 The UI shows `errorTitle(code)`, never the server `title` (the filter sends `title: code`). Add the "Too many attempts" title for `RATE_LIMITED` in `packages/ui/src/errors.ts`, with the wait time from
  `retryAfterSeconds`. Vitest test `packages/ui/src/errors.spec.ts` that the title is "Too many attempts", the
  message contains the seconds from `retryAfterSeconds`, and neither has a raw code
  (Scenario "Sign-in screen after too many attempts").

## 3. Docs for the stack decision (D7, D8)

- [x] 3.1 ADR-001: dated amendment R7, decimal.js considered and rejected, with the reason.
- [x] 3.2 New `docs/adr/003-reference-stack.md` with numbered rules (stack, deviation, throttler defaults, component
  facade, form rule, PR title format, ESLint config in `packages/config`, citing the ADR-002 R2 amendment from task 1.1).
- [x] 3.3 AGENTS.md: PR title format `<type>: <summary> (<change-id>)` next to the commit rule (D9); "Where to edit"
  rows for `packages/ui/src/components/ui/` and `packages/ui/src/schemas/`.
- [x] 3.4 Design notes: rate limiting as a security boundary, the per-IP and shared-NAT limitation, in-memory storage
  and Redis as the upgrade path, `TRUST_PROXY` unset until the dev hop count is confirmed; README: new env vars and
  `pnpm lint`.
  Done 28 Nov 2026: design notes section 5 (rate limiting row with in-memory counters and TRUST_PROXY unset until the hop count is confirmed) and section 7 (per-IP, shared NAT, Redis next); README "API settings" table and `pnpm lint` line.

## 4. Component library on shadcn/ui (D5)

- [x] 4.1 Add every `packages/ui` dependency from the design Dependencies table (Radix slot, label, select, checkbox,
  dialog, tabs; `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`; `react-hook-form`,
  `@hookform/resolvers`, `zod`) in this one step; add Tailwind 4 `@theme` tokens in `wb.css` with the current WhiteBank
  colours, radius and font (admin and backoffice already have `@source` for `packages/ui`; web gets it
  only when it starts using `@whitebank/ui`). Verify `pnpm --filter @whitebank/ui lint` passes.
- [x] 4.2 Generate shadcn primitives (if the CLI now emits the unified `radix-ui` package or `field` instead of `form`,
  update the design Dependencies table and 4.1 first, never add packages silently) into `packages/ui/src/components/ui/` (button, input, select, textarea, checkbox,
  dialog, tabs, badge, card, label, form). Rewrite generated `@/` imports to package-relative
  paths (D5). Verify `tsc --noEmit` in `packages/ui` and `next build` in backoffice.
  Done by hand from the shadcn new-york sources, not the CLI: the CLI writes `@/` aliases that a source-only package
  cannot use (D5). Browser walk found unlayered `button{color:inherit}` in `wb.css` beating the utilities; resets moved
  to `@layer base`.
- [x] 4.3 Interfaces first: rebuild the exports in `ui.tsx` (`Button`, `Card`, `Field`, `Badge`, `StatusBadge`, `Banner`,
  `ErrorBanner`, `ConfirmDialog`, `Tabs`) on those primitives with the same props and variants, and add facade controls
  `Input`, `Textarea`, `Select` (props `value`, `onValueChange`, `options: [value, label][]`, `placeholder`,
  `disabled`) and `Checkbox` (props `checked`, `onCheckedChange`, `label`). `Field` keeps wrapping any control (label,
  hint, error). Add `exports` entries `./schemas/*` and `./form` to `packages/ui/package.json` now, so later imports
  resolve. Verify `tsc --noEmit` in `packages/ui` and `next build` in backoffice and admin.
- [x] 4.4 Swap raw `input`, `select`, `textarea`, `button` for the facade on screens group 5 does not rewrite:
  `apps/admin/app/simulators`, `apps/backoffice/app/audit` (search filter), `apps/backoffice/app/cases/[id]`. Verify
  `next build` and each screen in the browser.
- [x] 4.5 Screenshot check of login, queue, case page and loan page in backoffice and admin against the current look.
  Checked 28 Nov 2026 in Chrome: login, queue, case page (with confirm dialog), audit, admin simulators and decisioning.
  The dev database had no loan account, so the loan page is checked in the 6.2 walk after an F1 booking. The walk also
  moved all prototype component CSS into `@layer components`, so facade utilities win where they overlap.

## 5. Forms on react-hook-form and Zod (D6)

- [x] 5.1 Add `packages/ui/src/schemas/money.ts` (peso string to centavos with `pesosToCentavos`; dependencies came in
  4.1). Verify `tsc --noEmit` in `packages/ui`.
- [x] 5.2 Vitest tests (`packages/ui/src/schemas/money.spec.ts`, run by task 2.7) for the money schema: "Pesos with commas and centavos" (`150,000.50` -> `15000050`),
  "Three decimals", letters and negative rejected.
- [x] 5.3 `packages/ui/src/form.tsx` (exported as `./form` in 4.3) re-exports `useForm`, `Controller`, `FormProvider`,
  `z` and a `useZodForm(schema, options)` helper wired to `zodResolver`, so apps never import react-hook-form or Zod
  directly (one copy, D6); verify `tsc --noEmit` in backoffice imports them. Add `applyServerErrors(form, problem)` there; Vitest tests (`packages/ui/src/form.spec.ts`) for "Server field error mapped" and
  "Business rule error goes to the banner" (no raw code in the text), plus a `FORBIDDEN_ROLE` case that shows "Not
  allowed for your role" and not the code (banner part of Scenario "Wrong role still blocked by the API").
- [x] 5.4 Schemas first, no UI yet: `packages/ui/src/schemas/` gets `applicationSchema(product)`,
  recommendation, approval note, document request, AML, committee vote, collections forms and rule change. Vitest
  tests (`packages/ui/src/schemas/*.spec.ts`) for "Required field left empty", "Amount outside product limits" (min
  PHP 20,000), "Override reason note too short". Verify tests pass.
  No sign-in schema: the sign-in screen is a demo-user picker with no email or password fields, and the current spec
  has no sign-in form requirement. Schemas for the other forms are added with their rewrite in 5.5 and 5.6.
- [x] 5.5 Form rewrite on those schemas with react-hook-form `handleSubmit` (an invalid form never calls the API):
  login, `ApplicationForm`, case `ActionPanel`, `DecisionPanel`, `SecuredPanels`. Verify `next build` and the form
  Scenarios in the browser.
  Done: `ApplicationForm` (earlier), `ActionPanel` (info request, recommendation, approval), `SecuredPanels` (collateral pick, lien, conditions met, committee vote), `DecisionPanel` (record picker and breakdown button on the facade, no form). Login has no input fields (demo-user picker, see 5.4). Verified: `tsc --noEmit`, `next build` backoffice, schema Vitest tests; browser walk is task 6.2.
- [x] 5.6 Form rewrite: loan servicing page, intake, AML, admin decisioning. The audit search filter was already swapped in
  4.4. Verify `next build` for backoffice and admin.
  Done: loan page dialogs in `components/loan/LoanActionDialog.tsx` on `FormDialog`, intake file picker, AML export note, admin rule draft plus review and automation dialogs. Verified: `next build` backoffice and admin in `pnpm turbo build lint test --force`.
- [x] 5.7 Confirm the existing e2e test for `requestedAmountCentavos: 0` still returns `400 VALIDATION_FAILED`
  (Scenario "Server still rejects when the client check is skipped"); add one if missing.
  Added the `requestedAmountCentavos: 0` row to the product-limits table in `apps/api/test/security.e2e-spec.ts` (expects 400 VALIDATION_FAILED with a field error on `requestedAmountCentavos`); e2e 136/136 pass.
- [x] 5.8 Confirm `403` for a wrong-role recommendation is still covered in e2e, and add one if missing (API part of
  Scenario "Wrong role still blocked by the API"; the banner part is the Vitest case in 5.3).
  Existing check was on a RECOMMENDED case without the code; added a test where loan ops sends a valid recommendation on a REFERRED case: 403 FORBIDDEN_ROLE and the status stays REFERRED. e2e 136/136 pass.
- [x] 5.9 Now that every screen is swapped: add `react/forbid-elements` for raw `button`, `input`, `select`, `textarea`
  to the Next lint config with `files: ['app/**/*.tsx', 'components/**/*.tsx']` (relative to each app, D1). Verify
  `pnpm lint` passes (grep shows no raw elements left in `apps/*/app` and `apps/*/components`).
  Rule added to `packages/config/eslint/next.mjs`. `pnpm lint` 0 errors in every workspace; grep finds no raw button, input, select or textarea in `apps/*/app` or `apps/*/components`.
- [x] 5.10 Test for Scenario "Lint blocks a raw input", with no fixture file on disk (a real one would fail
  `pnpm lint` for good): Vitest test `apps/backoffice/lint.spec.ts` (run by the app's existing `vitest run` script,
  timeout 30 s because loading `eslint-config-next` is slow) creates `new ESLint({ cwd: <apps/backoffice folder> })` so
  it loads the real `apps/backoffice/eslint.config.mjs`, calls `lintText` with a raw `<input>` and `filePath`
  `app/__probe__/page.tsx`, and asserts a `react/forbid-elements` error with its line; a second case with the same
  text and `filePath` `lib/x.tsx` asserts no `react/forbid-elements` error (other rules may fire on the snippet).
  `apps/backoffice/lint.spec.ts`: 2 tests pass (error on line 4 for `app/__probe__/page.tsx`, none for `lib/x.tsx`).

## 6. Verify and close

- [x] 6.1 `pnpm build`, `pnpm lint`, `pnpm test` (unit + e2e) all pass; test counts recorded.
  28 Nov 2026, `pnpm turbo build lint test --force`: 34/34 tasks. Unit: shared 9, core 8, decision 24, base 37, api 4, ui 44, backoffice 5, config 18. e2e 136 in 15 suites. Lint 0 errors, 63 complexity warnings (ui 3, core 1, admin 4, backoffice 30, decision 3, base 22).
- [x] 6.2 (walked 29 Nov 2026 (E62 fourth pass) on a separate walk database with the demo cases: in the back office, replay, bureau outage then retry, low score decline, override without and with a reason, counter-offer outside limits, three decimals, short note, maker and checker notes, the "Too many attempts" sign-in screen; the API-only Scenarios by a 30-check API script, all passing) Walk every Scenario in `credit-decision`, `referral-approval`, `loan-booking` and both new specs in the app
  (Scenario "Existing flows still work after the switch"). This Scenario is checked by hand on purpose: there is no
  browser test suite. The automated backstop is the unchanged API e2e suite (tasks 2.4, 6.1); screenshots go in the
  evidence log.
- [x] 6.3 `/wb-done`: README, design notes, build plan (rate limiting added to scope and acceptance criteria; John
  approved this scope change on 27 Nov 2026), AI evidence log entry, CHANGELOG.
  Partly done here: README and design notes updated (see 3.4). Build plan line added 28 Nov 2026 on John's go-ahead (section 6 negative criteria and a "Rate limiting" status section). Was open: `docs/build-plan.md` had no rate-limiting line yet
  (source of truth, left for John), and the AI evidence log entry and CHANGELOG are written by the main session.
- [ ] 6.4 PR notes name the Scenarios tested by proxy: "Existing flows still work" (hand walk plus API e2e), "no
  request while invalid" (schema tests plus `handleSubmit` plus browser walk), "Sign-in screen after too many
  attempts" (`errors.ts` test plus browser), "Lint blocks a raw input" (ESLint API with the real app config), "Required field left empty", "Amount outside product limits", "Override
  reason note too short", "Server field error mapped" and "Business rule error goes to the banner" (schema or helper
  Vitest tests, not the rendered form), "Defaults when env is missing" and "Value that is
  not a number" (`throttleConfig` unit tests, not a real start), "Forged forwarded header with TRUST_PROXY unset" (the
  harness does not run `main.ts`, so the `trust proxy` wiring is not exercised).
  Notes drafted and handed to the main session for the PR body; ticked when the PR is opened.
