# AI-Assisted Development and Verification Log

Tool: Claude Code (Claude Opus 5.5), the only AI tool used. John Nicolas owns every decision and reviews every change before it is kept.

One entry per stage of the `main` history, in commit order. Format per entry: task, context given to the AI, what the AI produced, how it was verified, corrections, what John decided, and what was not verified. Commit hashes are short ids on `main`.

---

## E1 - Workspace, tooling, build plan and AI controls (Sat 28 Nov 2026)

Commit: `chore: initial repo with workspace, tooling and build plan`.

**Task.** Set up the repository before any feature code: workspace, shared tooling, the build plan, the accepted decisions, and the controls the AI works under.

**Context given.** Challenge mechanics, WhiteBank Lending PRD Draft v0.1, participant guide (reference stack) and the project prototype (visual reference only). Instructions: web only, pnpm and Turborepo, NestJS API, Next.js screens, PostgreSQL, OpenSpec, money as integer centavos.

**What the AI produced.**
- Workspace: `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `docker-compose.yml` (PostgreSQL), `docker-compose.prod.yml`, `render.yaml`, `.github/workflows/ci.yml` (affected packages only) and the PR template.
- `packages/config`: shared TypeScript and ESLint config with the package boundary matrix (`eslint/boundaries.mjs`).
- `AGENTS.md` (non-negotiables, where to edit, working process, the tests-and-docs sync table), `CLAUDE.md`, `README.md`, `CHANGELOG.md`.
- `docs/build-plan.md` (lifecycle, data model, acceptance criteria, build order), ADR-001 to ADR-004, design notes with the PDF render script, `docs/system-view.svg` and `docs/ai-workflow.svg`.
- AI controls in `.claude/`: the house `/code-review`, `/spec-review`, `/wb-done` and `/defense-prep` skills, the OpenSpec skills and `/opsx:*` commands, and the read-only `proposal-verifier` agent, which judges a proposal before any code is written and never edits it.

**What John decided.** Recorded as numbered rules so they can be cited in reviews:
- Money is integer centavos with one rounding function, and no decimal library, including the guide's `decimal.js` (ADR-001 R1 to R7).
- Apps hold wiring only; packages depend one way; `base` never imports `fixtures` or a fake (ADR-002).
- The participant guide stack: NestJS 11, TypeORM 0.3, class-validator, Swagger, throttling, shadcn/ui, react-hook-form with Zod (ADR-003).
- Package boundaries and decision engine purity are lint errors, size and complexity are warnings (ADR-004).
- Rule values (limits, score bands, rates) are prototype-derived assumptions, not PRD facts (build plan 7.2). Approver limits PHP 1,000,000 and PHP 150,000; a loan operations supervisor is the booking checker; a bureau outage goes to manual review.
- Scope: F1, F2 and the failure case with five roles; the other PRD flows are deferred (build plan section 8).

**Not verified at this commit.** There is no app code yet, so nothing was run. Lint and tests first run with the core slice.

---

## E2 - OpenSpec specs and change records (Sun 29 Nov 2026)

Commit: `docs: add OpenSpec specs for the core features`.

**Task.** Commit the specs the code is checked against, so every later review can cite a Scenario.

**Context given.** The build plan, the PRD flows F1 and F2, the failure case, ADR-001 to ADR-004.

**What the AI produced.** 17 capability specs in `openspec/specs/` with 270 Scenarios in this commit: loan application, credit decision, referral approval, loan booking, API rate limiting, code standards, and the staff screens (sign-in, home, layout, case list, case detail, assisted application stepper, permission-aware actions, form validation, feedback, theme, public landing). Also 13 archived change records in `openspec/changes/archive/` (proposal, design, spec deltas and tasks per change).

**Verification.** The change records carry the proposal-verifier results, for example `revamp-ui` task 9.5 (REJECT, issues fixed, then APPROVE) and `enforce-code-standards` design D (the verifier asked whether Next apps may import `shared`; John chose `ui` only).

**Not verified.** `openspec validate` is not recorded for this commit. The specs describe the full target app, including the screens that land with the UI/UX PR, so until then the specs are ahead of the code.
