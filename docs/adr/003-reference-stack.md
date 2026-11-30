# ADR-003: Reference stack alignment

Status: Accepted, 28 Nov 2026, from decisions by John the same day (gap check against the participant guide reference
stack). Change: `openspec/changes/archive/2026-11-29-adopt-reference-stack/`.

## Context
The challenge rules require the participant guide reference stack. A gap check found five differences: no ESLint 9, no
`@nestjs/throttler`, no `decimal.js`, a hand-made UI instead of shadcn/ui on Radix with react-hook-form and Zod, and no
PR title format. John chose to close four and keep `decimal.js` out as a recorded deviation. This ADR states the rules
so reviews and PRs can cite them.

## Decision
- **R1.** Stack in use: NestJS 11, TypeORM 0.3 on PostgreSQL, class-validator DTOs, Swagger, `@nestjs/throttler`
  (API); Next.js 16, React 19, Tailwind CSS 4, shadcn/ui on Radix, react-hook-form with Zod (web apps); pnpm 9 workspaces,
  Turborepo, ESLint 9, Jest (backend) and Vitest (web), OpenSpec, Claude Code (tooling).
- **R2.** Deviation: no `decimal.js`. Money stays integer centavos (ADR-001 R7).
- **R3.** Lint: one shared ESLint 9 flat config in `packages/config` (`eslint/base.mjs` for Node packages and the API,
  `eslint/next.mjs` for the Next.js apps and `packages/ui`). Every workspace runs `eslint . && tsc --noEmit` as `lint`.
  Problems are fixed, not silenced; a disable comment is one line with a reason. This widens `config` beyond the
  TypeScript base config named in ADR-002 R2 (amended there on 28 Nov 2026).
- **R4.** Rate limits: `ThrottlerGuard` is the first global guard, before `AuthGuard`, so requests with no token are
  counted. The counter key is route plus client address, in memory, one API instance. Defaults chosen by John: 300
  requests and 10 sign-ins per 60 s window (`THROTTLE_LIMIT`, `THROTTLE_LOGIN_LIMIT`, `THROTTLE_TTL_MS`). `TRUST_PROXY`
  stays unset (0) until the dev environment hop count is confirmed. Over the limit the API answers `429 RATE_LIMITED`
  as RFC 9457 with `retryAfterSeconds` and a `Retry-After` header; the UI shows "Too many attempts".
- **R5.** UI kit: shadcn/ui primitives are copied into `packages/ui/src/components/ui/`. Apps use the facade exports of
  `@whitebank/ui/ui` (`Button`, `Card`, `Field`, `Input`, `Select`, ...), never the primitives or raw `button`, `input`,
  `select`, `textarea` elements. ESLint enforces it in `apps/*/app` and `apps/*/components` (`react/forbid-elements`
  in `packages/config/eslint/next.mjs`, on since 28 Nov 2026; proved by `apps/backoffice/lint.spec.ts`).
- **R6.** Forms: react-hook-form with a Zod schema from `packages/ui/src/schemas/`. Apps import `useForm`, `Controller`,
  `z` and `useZodForm` (plus `FormDialog` for a form inside a confirm dialog and `useServerErrors` for the banner) from
  `@whitebank/ui/form` only, so there is one copy. Each schema rule names the API DTO or service check it repeats, and
  repeats it exactly. Client checks are convenience; the API stays the authority for every rule (AGENTS.md).
- **R7.** PR titles are `<type>: <summary> (<change-id>)`, the commit format plus the OpenSpec change id. A PR with no
  change uses the commit format alone. Commit messages never carry the change id.

## Alternatives considered
- Biome instead of ESLint: not in the reference stack, no Next.js rule set.
- Rate limit at a reverse proxy, or per-username lockout: the first is not in the repo and not testable in e2e; the
  second lets anyone lock out a real staff user by typing their username.
- Rewrite every page to call shadcn primitives directly: larger diff, same result on screen, more regression risk.
- Shared Zod schemas between API and web, dropping class-validator: out of scope and touches every DTO.
- PR title with a capitalised type or a `[change-id]` prefix: extra rule to remember, or loses the type at a glance.

## Consequences
- `pnpm lint` catches React hook misuse and unused code that `tsc` missed (it found 13 errors on first run).
- In-memory counters reset on restart and do not work across instances; Redis storage is the upgrade path.
- All users behind one NAT share a counter; the generous defaults keep that usable.
- The UI migration touches every screen; every Scenario is walked in the app again before the change is done.
