# Proposal

## Why
The challenge rules require the participant guide reference stack. A gap check (28 Nov 2026) found five differences.
John decided to close four and keep decimal.js as a recorded deviation. He also set the limit values, proxy setting
and PR title format (design.md D2, D9).

## What Changes
- ESLint 9 flat config in every app and package. `pnpm lint` runs ESLint plus `tsc --noEmit` through Turborepo.
- `@nestjs/throttler`: a per-IP limit on every API route and a stricter one on `POST /api/auth/login`. Over the limit
  the API answers `429` with an RFC 9457 body (`code: RATE_LIMITED`) and a `Retry-After` header. Limits come from env.
- UI: `packages/ui` is rebuilt on shadcn/ui (Radix primitives, `cva`, Tailwind 4 tokens matched to the current
  WhiteBank look). The web, admin and backoffice apps use only these components.
- Forms: every staff form uses react-hook-form with a Zod schema kept in `packages/ui/src/schemas/`. Field errors show
  before the request is sent; API field errors map back onto the same fields.
- `decimal.js` is not adopted. ADR-001 gets a dated amendment: alternative considered and why it was rejected.
- AGENTS.md gets a PR title format, separate from the commit format.

## Capabilities
### New Capabilities
- `api-rate-limiting`: per-IP request limits, the stricter sign-in limit, and the 429 response contract.
- `staff-form-validation`: client-side field validation on staff forms and how server field errors are shown.

### Modified Capabilities
None. Decision, referral and booking rules, roles, maker-checker and authority limits do not change.

## Out of scope
- Any change to business rules, money rounding, migrations or seed values.
- decimal.js or any other money library (ADR-001 stays the rule).
- GitHub Actions CI (separate decision).
- Distributed throttler storage (Redis). One API instance, in-memory counters.
- Visual redesign. The prototype look stays.
- Customer self-service screens in `apps/web` beyond the current shell.

## Impact
- Code: API wiring, problem filter, auth controller, all of `packages/ui`, every screen in the three web apps.
- Dependencies: throttler, ESLint 9, Radix, react-hook-form, Zod and helpers (design.md, Dependencies table).
- Env: `THROTTLE_TTL_MS`, `THROTTLE_LIMIT`, `THROTTLE_LOGIN_LIMIT`, `TRUST_PROXY`.
- Docs: ADR-001 amendment, ADR-003, AGENTS.md, README, design notes, build plan, CHANGELOG, evidence log.
- Risk: the UI rewrite touches every screen before the deadline; every existing Scenario is walked again.
