# AI-Assisted Development and Verification Log

Tool: Claude Code (Claude Opus 5.5), the only AI tool used. John Andrei Nicolas (John in E1 to E8, Andrei from E9) owns every decision and reviews every change before it is kept.

One entry per stage of the `main` history, in commit order. Format per entry: task, context given to the AI, what the AI produced, how it was verified, corrections, what John decided, and what was not verified. Commits are named by their subject on `main`.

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

---

## E3 - Core lending slice with tests (Sun 29 Nov 2026)

Commit: `feat: add the core lending slice with tests`.

**Task.** Build the slice end to end: application, automated decision, referral review and approval within authority limits, idempotent booking and disbursement, with tests, behind the specs from E2.

**Context given.** `docs/build-plan.md`, the `AGENTS.md` non-negotiables, ADR-001 to ADR-004, the specs from E2.

**What the AI produced.** The parts that carry the most risk:
- `packages/decision/src/engine.ts`: a pure `decide(inputs, ruleSet)` with versioned rule sets (`rule-set.pl-rs-1.ts`, `rule-set.pl-rs-2.ts`). Every decision stores its inputs, rule set version and outcome, and replay compares them structurally.
- `packages/shared/src/money.ts`: integer-centavo add-on interest with one rounding rule; remainders go to the last installment (ADR-001 R4).
- `packages/base/src/applications/`: referral review and approval with override detection, the authority limit and maker-checker, all checked in the API; every state change writes a case activity row.
- `packages/base/src/booking/`: row lock, `Idempotency-Key` replay, unique constraints, and a database check that maker and checker differ, so one application never gets a second loan account.
- `apps/api/src/simulators/`: one fake per port (credit bureau, KYC and AML, statement analysis, e-signature, core banking, disbursement), each with an outage and a timeout toggle.
- Screens: back office (`apps/backoffice`), admin console (`apps/admin`), landing page (`apps/web`) and the shared `packages/ui`.
- Tests: unit tests next to the code and e2e tests on real PostgreSQL in `apps/api/test/` (flows F1 and F2, booking retries, security, rate limits, KYC and AML, case list search).

**Verification.**
| Check | Result |
|---|---|
| `pnpm turbo lint test --force` (no Turborepo cache) | 30 of 30 tasks pass |

**What John decided.** The rule values and authority limits from E1; one checker action books and disburses.

**Not verified.** No browser walk is recorded for this commit. Known limitation for the design notes: calls to the simulated core happen while the application row lock is held (fine for a simulator; a real integration would use an outbox).

---

## E4 - Email and password sign-in, demo shortcuts removed (Sun 29 Nov 2026)

Commit: `feat: replace the demo sign-in picker with email and password and drop the demo shortcuts` (PR #1).

**Task.** John asked for the demo shortcuts to be gone before the slice is merged: no staff picker on sign-in, no expected outcome shown on the application form.

**What the AI produced.** An email and password form in `packages/ui/src/login-screen.tsx`; `GET /auth/demo-users` removed from `auth.controller.ts`; the "Demo scenario: Use these values" banner removed from `ApplicationForm.tsx`.

**Verification.** New e2e test in `security.e2e-spec.ts`: `GET /api/auth/demo-users` returns 404 and no staff email.

**What John decided.** Remove the demo shortcuts in PR #1; land the UI/UX work as a separate PR after it.

**Not verified.** No browser walk of the new sign-in form.

---

## E5 - House code review of PR #1 and its fixes (Sun 29 Nov 2026)

Commits: `fix: limit the customer catalog and quote to branch and loan officers`, `fix: refuse to start the API in production without JWT_SECRET`, `test: assert officers still get the capture quote`, `fix: keep the seeded demo hint out of the customer catalog`, `fix: never select the seeded demo hint so no response carries it`, `docs: log the core slice and its review fixes in the evidence log`.

**Task.** Run `/code-review` on PR #1 in a separate agent (not the one that wrote the code) and fix what it finds.

**Findings in AI-written code, and the corrections.**
1. `/catalog/applicants` and `/catalog/quote` had no `@Roles`, so any signed-in role could read every customer's income, obligations and birth date. Now branch and loan officers only; e2e test: approver and loan operations get 403 `FORBIDDEN_ROLE`, officers still get the list and the quote.
2. The API fell back to a JWT secret that is public in the repository, also in production. Now `jwtSecret()` in `packages/core` refuses to start with `NODE_ENV=production` and no `JWT_SECRET`; unit test `jwt-secret.spec.ts`.
3. The seeded demo hint (the expected outcome, for example "auto-approve, score 742") was still served by the catalog. The AI's first fix stripped it in the catalog controller only. A second review pass found the case list and case detail still carried it through the applicant relation (an AI miss). Fixed at the source: the column is `select: false`, with one e2e test over the catalog, case list and case detail. The demo cases script uses its own terms and logs customer refs instead of names.

**What John decided.** Backend findings are fixed in PR #1; the UI findings (bureau codes on the decision panel, the form's own installment rounding, the activity label wording) go to the UI/UX PR. John merges every PR himself.

**Verification.**
| Check | Result |
|---|---|
| `pnpm turbo lint test --force` after the sign-in change and all review fixes | 30 of 30 tasks, 0 cached; api e2e 91 pass |

**Not verified.** No spec Scenario covers who may read the customer catalog (spec gap). The catalog role fix and the JWT guard change API behavior without an OpenSpec change. Review nits left open: the `asOfDate` comment versus `manilaToday()`, the engine "limit" text built with `/ 100`, e-signature then core quote inside the acceptance lock, em dashes in the Next-generated `apps/*/AGENTS.md`.

---

## E6 - UI/UX enhancement in reviewable steps (Sun 29 Nov 2026)

Commits (PR #2): `feat: revamp the staff screens with a guided application and case tabs`, `feat: polish the staff screens for production use`, `feat: move the case actions into dialogs`, `feat: add a searchable customer picker and paged case lists`, `refactor: fold the simulator toggles into the back office and remove the admin console`, then the UI fixes from E5: `fix: show bureau file depth in plain words on the decision panel`, `fix: compute the capture form estimate with the shared rounding and the API rate`, `fix: name no single service in the manual review activity label`, `fix: move the installment split into shared and test the plain-word labels`, `test: cover the indicative rate on the product catalog`.

**Task.** John asked for the UI/UX work as its own PR after PR #1, split into several commits so each step can be reviewed.

**Context given.** The staff screen specs from E2 (changes `revamp-ui`, `polish-ui-production`, `confirm-over-panel`, `searchable-customer-picker`, `table-paging`), ADR-003 R5 and R6, the prototype layouts, PRD 5.1 for the simulator toggles.

**What the AI produced.** One commit per step: guided application stepper and case tabs; one token stylesheet with light and dark themes; case actions in confirm dialogs; a searchable customer picker and paged case lists; the simulator toggles as a back office screen, with `apps/admin` removed. No step brings back the demo shortcuts removed in E4.

**Corrections.**
1. Bureau file depth showed raw codes (`THIN`, `NO_HIT`) on the decision panel. Now plain words; the stored engine strings keep the code, so decision replay still matches.
2. The capture form computed its estimate with its own rate (160 basis points) and its own rounding, which could drift from the API. Now the rate comes from `GET /catalog/products` and the estimate from `regularInstallment`. The AI first put that function in `packages/ui`; it was then moved into `packages/shared/src/money.ts` so all money rounding stays in one place (ADR-001 R4). Tests: the estimate equals the first row of the booked schedule, and an e2e test checks it against the core quote.
3. The manual review activity label said "Bureau unavailable" even when KYC and AML was the service that failed. Now "Routed to manual review: a service was unavailable", with a unit test.

**What John decided.** One PR at a time; UI fixes in this PR, backend fixes in PR #1; more, smaller commits.

**Verification.**
| Check | Result |
|---|---|
| Revamp commit | tests pass; lint fails with 2 errors (a raw `<button>` in the admin simulators page, a React hooks rule in `ConfirmDialog`), fixed in the polish commit |
| Polish commit | `pnpm turbo lint test --force`: 30 of 30 tasks |
| Case dialogs commit | 30 of 30 tasks |
| Picker and paging commit | 30 of 30 tasks (api e2e 114) |
| Admin console fold and the five fix commits (`apps/admin` removed, so 28 tasks) | `pnpm turbo lint test --force`: 28 of 28 tasks, 0 cached (api e2e 116) |

**Not verified.** No browser walk of each step. The revamp commit does not pass lint on its own (see above). Intermediate commits were not reviewed one by one; the house review covers the branch diff.

---

## E7 - House code review of PR #2 (Sun 29 Nov 2026)

Commit: `docs: sync notes, comments and test numbers with the UI/UX code`.

**Task.** Run `/code-review` on the PR #2 branch diff in a separate agent.

**Result.** No code issue: the demo rules from E4 and the PR #1 fixes from E5 hold. It asked for 5 doc fixes and listed 5 nits. One doc fix was an AI error: the seed-data comment still said the form fills the loan request from the seed.

**What John decided.** Fix all 10: the seed-data comment, design notes on the hidden over-limit and own-booking actions and on how errors are shown, the README demo hint and service count, the build plan test numbers, the `splitName` comment, a test name, and the seed runner no longer printing API details.

**Verification.**
| Check | Result |
|---|---|
| `pnpm turbo lint test --force` after the fixes | 28 of 28 tasks, 0 cached; 452 tests: api e2e 116, api unit 5, base 13, decision 25, shared 16, core 11, ui 176, backoffice 68, web 4, config 18 |

**Not verified.** No browser walk after the fixes.

---

## E8 - Notes and diagrams aligned with the required slice; evidence summary (Sun 29 Nov 2026)

Commit: `docs: align notes and diagrams with the required slice and add the AI evidence summary` (docs only, committed directly to `main`, no PR).

**Task.** After John merged PR #1 and PR #2, check the submission documents against the Program Mechanics and the code, and fix the gaps.

**What the AI did.** Compared the design notes (Markdown and PDF), README, build plan and both diagrams with the mechanics and, through a read-only subagent, with the code and tests for each required capability (all met; over-limit approvals are blocked in the API, which the mechanics allow). Fixes:
1. `docs/design-notes.pdf` was older than the Markdown and still said the UI lets the user try over-limit actions and shows error codes as-is. Rendered again from the current Markdown (6 pages).
2. `INFO_REQUESTED` (the F2 information request, present in the code) was missing from both lifecycle diagrams; added to the design notes and the build plan.
3. `docs/system-view.svg` now shows the statement analysis simulator.
4. Wrote `docs/ai-evidence-summary.md` from this log, under 500 words with the workflow diagram.

**What John decided.** Fix the doc gaps. Repository access, the video and the dev deployment stay with him.

**Not verified.** No tests or lint were run (docs only). The PDF was checked by reading its pages, not printed. Still open outside the docs: reviewers need repository access, the video shows the UI from before the 29 Nov restyle, and the app is not yet on the challenge dev environment (Render is the fallback, `render.yaml`).

---

## E9 - Demo shortcuts restored for Demo Day (Sun 29 Nov 2026)

Change: `openspec/changes/archive/2026-11-29-restore-demo-shortcuts/`. Branch `feat/restore-demo-shortcuts`, PR #3 (five commits, led by `feat: restore the demo account dialog and scenario hints in the customer picker`).

**Task.** Andrei asked for one-click demo accounts on sign-in that fill email and password, and for each customer in the picker to show the planned scenario ("Maria Santos | Auto-approve") with the loan request filled in.

**What the AI did.** Flagged that both requests reverse Andrei's earlier decision to remove the demo shortcuts (E4) and contradict two specs (staff-sign-in "No demo user shortcut", assisted-application-stepper "name only" and "Loan request starts empty"), and offered options. Wrote the OpenSpec change. The proposal-verifier rejected the first draft (proposal over 400 words, no Scenario for roles refused the catalog, one e2e test not named in the tasks); fixed, then approved. Implemented: `outcome` on each seeded demo, the catalog alone selects the demo hint, `pickerLabel` and `demoRequest` helpers, an optional `demoAccounts` list on the sign-in screen, in a dialog opened by a "Demo accounts" button after Andrei asked for a modal (fill only, no submit), the back office demo account list with a drift test against the seed, and the form filling the request on pick.

**What Andrei decided.** Demo accounts always on, in every build including the deployed one, over a development-only flag or a cheat sheet; picker shows name, outcome and a short reason (added after Andrei saw the outcome alone on screen) and fills the request. The AI advised against renaming the customers' `fullName` (it would reach loan accounts, case history and tests); not done.

**Kept.** `GET /api/auth/demo-users` still answers 404; the case list and case detail still never carry the demo hint; the catalog stays limited to branch and loan officers.

**Verification.**
| Check | Result |
|---|---|
| `pnpm turbo lint test --force` | 28 of 28 tasks, 0 cached, 0 lint errors; api e2e 116, api unit 5, base 13, decision 25, shared 16, core 11, ui 181, backoffice 71, web 4 |
| Lint warnings on changed files | `LoginScreen` went from complexity 13 to 16 and over 80 lines; the AI moved the dialog into `DemoAccounts`, back to 13 (same as `main`). `ApplicationForm` warnings were there before |
| `pnpm turbo lint test --force` for ui and backoffice after that refactor | 5 of 5 tasks, 0 cached; ui 181, backoffice 71 |
| Scenario walk (tasks 3.4, 3.5): a Playwright script drove real Chrome on the running back office (:3000) and API (:3001) | 10 of 10 passed: Pick a demo account (no login request sent), Close the dialog without a pick (Escape and Close), Demo account after a failed sign-in, Demo account then sign in (Rina lands on Home), Choose a customer (16 options, all "name \| outcome: reason", last name order, scenario line shown), Picking a customer fills the request, Choosing another customer replaces the request, Next with an empty loan request, Officer changes the filled request (draft saved at PHP 100,000), Reopened draft keeps its values |
| `pnpm exec openspec validate restore-demo-shortcuts --strict` | First run failed on two requirements over 500 characters (found by `/spec-review`); split, then valid |

**House code review** (`/code-review` in a separate agent): clean, no blocking or should-fix. Two of its three nits fixed: the scenario line no longer starts with the flow ids "F1:" and "F2:" (and Nico's now names its outcome), and the drift test also checks the authority limits shown in the approver notes. The third (the test's regex depends on key order) was left: a reformatted seed row still fails the equality check loudly. After the fixes: `pnpm turbo test lint --force` for ui, backoffice and fixtures (8 of 8 tasks, ui 181, backoffice 72) and `pnpm turbo test --force` for api and decision (8 of 8 tasks, api e2e 116, api unit 5, decision 25).

**Second house code review** (on the final branch, separate agent): clean, 4 nits. Fixed: this entry's change path, and the focus move to Sign in now uses a ref instead of a DOM query by class. Left: the archived proposal's old example line (a historical record), and Rafael Gomez's seeded PHP 500,000 request versus the PHP 400,000 controls case in the README (flagged to Andrei).

**Walk notes.** Maria Santos and Joel Reyes already had open applications in the local data, so the stepper walk used the customers with none: Ramon Cruz, then Ben Ocampo (both PHP 50,000 over 12 months, so "replaces the request" was shown by the purpose changing from Travel to Medical). The walk left a draft for Ben Ocampo at PHP 100,000 in the local database. The script was a one-off in the session scratchpad, not a committed test (a browser test runner stays deferred).

**Build plan.** Andrei gave the OK to update `docs/build-plan.md` section 10.

**Not verified.** The walk ran at 1280 px in the light theme only.

---

## E10 - Docs re-aligned after PR #3 (Sun 29 Nov 2026)

No OpenSpec change (docs only). Landed in PR #4, together with `fix: add alt text for the lifecycle mermaid diagram in design notes pdf`.

**Task.** Andrei asked whether all documents were updated and aligned after PR #3.

**What the AI did.** Compared the docs with the code and the git history, read-only first, and reported three gaps: `docs/design-notes.pdf` was rendered before PR #3 and still said the sign-in screen has no demo user shortcut; `docs/ai-evidence-summary.md` covered E1 to E8 only, still listed "Remove demo shortcuts" as Andrei's standing decision and quoted 270 Scenarios; `docs/build-plan.md` section 10 quoted 452 tests. After Andrei's go: ran the tests, updated the build plan numbers, added E9 and E10 to the summary (kept under 500 words), rendered the PDF again and wrote this entry.

**What Andrei decided.** Fix all three in one docs change, and allowed the AI to run the tests for the real numbers.

**Verification.**
| Check | Result |
|---|---|
| `pnpm turbo test --force` | 17 of 17 tasks, 0 cached; 443 tests: api e2e 116, api unit 5, base 13, decision 25, shared 16, core 11, ui 181, backoffice 72, web 4 |
| `node --test "eslint/*.test.mjs"` in `packages/config` (turbo did not print its count) | 18 of 18 passed; total 461 |
| `pnpm turbo lint --force` | 17 of 17 tasks, 0 cached, 0 errors (warnings only) |
| Scenario count | `grep '^#### Scenario' openspec/specs/*/spec.md`: 279 across 17 specs |
| `node docs/render-pdf.mjs` | PDF written; the intermediate HTML contains the new "Demo accounts" paragraph |

**Not verified.** The PDF pages were not opened or read back (no PDF text tool on this machine). `docs/ai-workflow.svg` was checked by grep only; it cites no entries, so it was left unchanged.

**Correction (Mon 30 Nov 2026, PR #5).** The "kept under 500 words" claim above was wrong: a check against the challenge mechanics counted 523 words (headings and tables included, markdown symbols and the diagram line excluded). The AI had not counted after adding E9 and E10. On Andrei's go it trimmed the wording and dropped one minor example (the stale seed comment, E7, which the summary still cites elsewhere) to reach 483 words, and the summary's footer now states the counted number and the method.

---

## E11 - Back office waits for a sleeping API (Mon 30 Nov 2026)

OpenSpec change `backoffice-api-wake-gate` (specs staff-screen-feedback, staff-home). Branch `feat/backoffice-api-wake-gate`, PR #6.

**Task.** Andrei asked for a "please wait" screen in the back office while the backend API is down, so a Render free-plan API that is still waking does not show "Cannot reach the server" on open.

**What the AI did.** Read the API client, the session provider and the health endpoint, and found that two existing Scenarios ("API unreachable", "Cases cannot load") promised "Cannot reach the server" when the API is not running, so the request needed an OpenSpec change instead of a code edit. Wrote the proposal, spec deltas, design and tasks. Implemented a pure helper (`packages/ui/src/server-wait.ts`: timings, `nextStep`, `isUp`, `needsGate`, `healthRequest`) with 8 unit tests, the `ServerGate` component (`packages/ui/src/server-gate.tsx`) and its wiring in `apps/backoffice/app/layout.tsx`, and updated the design notes and README.

**What Andrei decided.** One gate in the layout over an auto-retry on each screen (that would touch every list screen and miss sign-in). Give up after about 90 seconds with a retry, over waiting with no limit (a real outage would look like loading forever). The landing page at the root is not gated, over gating it too.

**Correction.** The first proposal gated every address. The proposal-verifier returned REJECT: the back office root shows the static landing page, and spec public-landing promises it to signed-out visitors with no API condition. The AI had missed it. Andrei chose to let the root skip the gate; the AI added D1a, a Scenario and a walk, and the second verifier run returned APPROVE.

**Verification.**
| Check | Result |
|---|---|
| `pnpm exec openspec validate backoffice-api-wake-gate --strict` | valid |
| `pnpm --filter @whitebank/ui test` | 12 files, 190 tests passed (8 new in `server-wait.spec.ts`) |
| `pnpm turbo test --force` (final, after the review fixes and the render test) | 17 of 17 tasks, 0 cached; 472 tests passed, config's 18 counted by `node --test` directly: api e2e 116, api unit 5, base 13, decision 25, shared 16, core 11, ui 192, backoffice 72, web 4, config 18. `pnpm turbo lint --force`: 0 errors, warnings only |
| `tsc --noEmit` on `@whitebank/ui` and `@whitebank/backoffice`; eslint on the two new files | clean |
| `curl` of the running dev back office | `/` renders its own page (not gated); `/login` renders only the empty gate on the server, no sign-in form |

**House code review.** Run by a separate agent (`/code-review`, read-only): three nits, no blockers. On Andrei's go the AI fixed all three: the "Cannot reach the server" error is now one `networkError()` in `packages/ui/src/api.ts`, used by `api()` and the gate (it had been copied by hand; this touches `api.ts`, outside `tasks.md`, as a review fix); the test named "Retry after giving up" was renamed to what it checks, since the restart itself lives in the component and is covered by walk 4.4; and the design notes and README now say "after about 90 seconds", because the clock is read after each check, so the error shows at up to about 100 s. After the fixes: `tsc --noEmit` on `@whitebank/ui` clean, `pnpm --filter @whitebank/ui test` 190 passed. The complexity warning on `api()` in `api.ts` was there before this change.

**Re-review of PR #6.** A fresh `/code-review` agent on the committed branch confirmed the three nits fixed and found three more in text only: the build plan section heading still said 29 Nov, the PR body said 10 new ui tests (it is 11: 8 in `server-wait.spec.ts`, 2 in `server-gate.spec.ts`, 1 from the existing token check in `tokens.spec.ts` now also running over `server-gate.tsx`), and the PR said "/code-review: Clean" before this re-review. All three were fixed in a follow-up docs commit and the PR body.

**Spec review.** `/spec-review` (run by the AI that wrote the code, so not independent) found that the gate's own rendering had no automated test, only walks. The AI added `packages/ui/src/server-gate.spec.ts` (2 tests, first paint rendered on the server): the root renders its page with no wait message; `/login`, `/queues` and `/home` hold the screen back. The timed loop (waiting, give-up, retry restart) stays covered by the rule tests and the walks. Archived as `2026-11-30-backoffice-api-wake-gate`; main specs now hold 286 Scenarios. `openspec validate --specs --strict` reports one failure, `credit-decision`, which is unchanged from main and outside this change.

**Walks.** The AI had no browser tool, so Andrei walked every Scenario (walks 4.1 to 4.7 and 4.6a in `tasks.md`) after the AI stopped the API at Andrei's request, and reported that all passed. The AI did not see the walks and records them as Andrei reported them.

**Docs.** On Andrei's go the AI updated the dated test line in `docs/build-plan.md` section 10 (now 472 tests), added E11 to `docs/ai-evidence-summary.md` (494 words by its stated method) and rendered `docs/design-notes.pdf` again (the intermediate HTML contains the new Render text).

**Not verified.** The PDF pages were not opened or read back. The spec review was run by the same AI session that wrote the code. The walks are as Andrei reported them.

---

## E12 - Docs checked against the code and git history (Mon 30 Nov 2026)

No OpenSpec change (docs, plus two seed display strings in a separate commit). Branch `docs/align-docs-with-code`; the work started on `fix/align-docs-and-versioning` (PR #7, closed) and was split on Andrei's request so the docs and the versioning (E13) go in separate PRs.

**Task.** Andrei asked whether every document agrees with the code and with the others, and to align them if not.

**What the AI did.** Read the Program Mechanics PDF and ran two read-only audit agents in parallel: docs against code (README, design notes, build plan, ADRs, diagrams, specs) and evidence against git (this log, the summary, CHANGELOG, the workflow diagram). The AI re-checked every high finding in the files before editing. Main fixes: the CHANGELOG had no lines for PRs #3, #4 and #6 and still listed the demo shortcuts as removed; the summary said "Three PRs" (there are six) and that both reviews ran in separate agents (the E11 spec review ran in the writing session); the build plan data model did not match the `Init` migration (booking statuses and key, applicant income columns, `decision_records.result`, `case_documents` missing), named scorecard `PL-SC-1` and said "no EIR"; design notes left the branch officer out of create and submit; two seeded "Demo scenario" lines said an outage refers a case, while the engine sends it to manual review.

**What Andrei decided.** README version reads "unreleased" (no package bump). Docs follow `main` only: F3 to F8 read as deferred and not built, and the CHANGELOG 0.1.0 and 0.2.0 sections are removed. The build plan is aligned to the code (scope and acceptance criteria unchanged). The seed string fix goes in this change. Then "fix everything": the minor items too.

**Minor items, second pass.** Migration dates dropped from the README and design notes (the class-name timestamps read 27 and 30 Nov, the docs said 28 and 29); ADR-004's three warning numbers labelled (44 functions over complexity alone, 58 warnings over all four rules at adoption, no fixed later count); "Andrei" changed to "John" in the project docs (README, CHANGELOG, build plan, design notes, ADR-002) so one name is used; this log keeps both, explained in its header.

**Outage versus the PRD (third pass).** Andrei asked whether the outage flow matches the mechanics and the PRD. The AI read the PRD again and found that it says outages "degrade to referral, not rejection" (LND-NFR-005) and "refer to human if the bureau is unavailable" (LND-IH-003), while the code sends the case to manual review, where the officer can only retry. Both sources share the core rule (never decline, a person handles it), so the code was not changed. But the design notes cited LND-NFR-005 for manual review with no explanation. The AI also corrected its own earlier explanation, which said only that the mechanics require manual review and left out the PRD's wording, and which suggested wrongly that the officer cannot see the case (they see everything except the bureau data; only Retry decision is allowed, `can.ts`). Andrei chose to keep the rule and record it: an assumption in design notes section 1 and build plan section 7 (item 11), the D3 note pointing to it, and a limitation (a long outage stalls the case; escalation to referral after the 4-hour SLA is a next step, not built). The old KYC line on manual review was folded into the new assumption. The first PDF render ran to 7 pages; the AI shortened the new lines until it was back to 6 (PDFKit page count, last page read back). No code, spec or test changed.

**Corrections to the AI.** Fixing the summary first pushed it to 524 words; the AI trimmed it back to 494 (hyphenated words counted separately). The first PDF render ran to 7 pages; the AI shortened the limitations and references to get back to 6.

**Verification.** Grep for stale wording (`built and then`, `fourteen`, `remove-demo-shortcuts`, `0.2.0`) finds none; no em or en dashes in the changed files; `node docs/render-pdf.mjs` wrote the PDF, 6 pages by PDFKit page count, page text read back.

**Not verified.** No tests or lint were run (Andrei runs them before commit). The seed strings are display text only, so no rule changed, but the screen was not walked. Specs were only skimmed for contradictions (6 of 17 read in full).

---

## E13 - Product version 0.1.0 (Mon 30 Nov 2026)

No OpenSpec change (versioning only, ADR-003 R7). Branch `feat/product-version`, split from `fix/align-docs-and-versioning` on Andrei's request so it lands after the docs alignment (E12) in its own PR.

**Task.** Andrei asked for versioning shown in the front end.

**What the AI did.** Picked 0.1.0 under the CHANGELOG policy (pre-1.0 is demo and pilot; first release on `main`), set it in every `package.json`, added `APP_VERSION` in `packages/shared/src/version.ts` with `version.spec.ts` (fails if any `package.json` differs), returned it from `GET /api/health` (unit test updated), and showed it as a "v0.1.0" pill at the foot of the back office sidebar. On Andrei's follow-up the same pill went under the sign-in form and into the landing page footer. The CHANGELOG moved its lines under `[0.1.0] - 2026-11-30`, and the README states the version.

**What Andrei decided.** Versioning shown in the front end; he kept the sign-in "Back to home" link, which the staff-sign-in spec requires; docs and versioning go in separate PRs, docs first. The `v0.1.0` tag is for Andrei after merge.

**Verification.** None run by the AI for this split. `version.spec.ts` and the updated `health.controller.spec.ts` cover the constant and the health response.

**Not verified.** No tests or lint run (Andrei runs them before commit). The pills have no automated test; they read the tested constant and were not walked on screen by the AI.

---

## E14 - Full scan against the mechanics and the PRD, PR #10 spec aligned (Mon 30 Nov 2026)

OpenSpec change `hide-panel-during-confirm` (spec-only). Branch `docs/limitations-and-render`.

**Task.** Andrei asked for a full scan: is everything in the Program Mechanics done, does the app match the PRD, and do the docs agree with the code. Then "fix the design notes, 7 pages" and "do everything".

**Context given to the AI.** The Program Mechanics PDF, the PRD artifact, AGENTS.md, CLAUDE.local.md (rubric) and the repo.

**What the AI did.** Read the PRD flows F1 and F2 and sections 6 and 7, and ran two read-only audit agents in parallel: code and tests against every Mechanics capability, and docs against code. It re-checked every high finding in the files before editing. Findings: every required capability is met, and F1 and F2 reproduce the PRD numbers (Maria 742 A, Joel 612 C); PR #10 (hide the panel while its confirmation is open) had changed behavior the `staff-screen-feedback` spec still described the old way; the build plan claimed a 474-test run that was never recorded (the last run was 472; `version.spec.ts` added 2 later); the summary was over 500 words by `wc -w` (568) and stale (E12, "Six PRs"); this log mentioned local branch names it should not; the CHANGELOG had nothing for PR #10 and still called Render a fallback; ADR-003 and ADR-004 pointed to change folders that are now archived; the lifecycle diagram missed `BOOKING_FAILED -> BOOKED`; the 8-hour sign-in token with no server-side revocation was not listed as a limitation; a code comment said localStorage where the code uses sessionStorage. The design notes PDF was 7 pages (the last held only the end of the References line).

**What the AI changed.** Trimmed section 7 of the design notes and rendered it back to 6 pages; added the token limitation and the missing lifecycle path; reworded the test count to what was actually run; rewrote the summary to 484 words by `wc -w`; fixed the other items above; wrote the spec delta for PR #10 and updated the design notes and CHANGELOG to match.

**Corrections to the AI.** The proposal-verifier rejected the first submission of `hide-panel-during-confirm`: tasks 1.2 to 1.4 were ticked before the docs work was done. The AI finished the docs, named each Scenario in its own walk task and put a flow key in the proposal's first line, then resubmitted.

**What Andrei decided.** Fix everything found; keep the over-limit decline rule and the manual review rule as they are (defense points, already recorded as his decisions).

**Verification.** `openspec validate hide-panel-during-confirm --strict` passes; `node docs/render-pdf.mjs` gives 6 pages by PDFKit page count, last page read back; `wc -w docs/ai-evidence-summary.md` is 484; no em or en dashes in the changed files; Render health check returned 200 with the database up and version 0.1.0.

**Not verified.** No tests or lint run (Andrei runs them before commit), so the 474 total is still unrun. The five Scenarios of the PR #10 requirement are not walked yet (tasks 2.1 to 2.5, for Andrei). The video walkthrough is still to be re-recorded on the current UI.

---

## E15 - Personal data out of the error log, last docs gaps closed (Mon 30 Nov 2026)

No OpenSpec change (a fix to an AGENTS.md non-negotiable plus docs; no spec describes logging).

**Task.** Andrei asked whether the submission is ready. The AI checked the repo against the Program Mechanics and the 30 Nov bug hunt, then Andrei said "fix 2 and 3": the open logging finding and the docs that disagree with the code.

**What the AI did.** Bug hunt finding 1 (major): on an unexpected database error, `ProblemDetailsFilter` logged the whole exception, and a TypeORM `QueryFailedError` carries the SQL, its parameters and the failing row (staff name, free-text note). Added `safeErrorSummary()` in `packages/core/src/problem-details.filter.ts`: it logs only the error class, the database code, constraint and table, and the stack frames, never the message, query, parameters or row. Three unit tests in `problem-details.filter.spec.ts` use a real `QueryFailedError` with a staff name and a note in it. Docs: README and build plan now say the authority-limit tests use PHP 400,000 while Rafael Gomez's seeded request is PHP 500,000 (bug hunt finding 6); the design notes list "Own loans in DTI" as a limitation (bug hunt finding 2: a customer's booked WhiteBank loans are not added to obligations); the build plan no longer says the video is still open (E14 said it was still to be re-recorded; it was re-recorded on 30 Nov, 6 min 30 s); CHANGELOG has the fix. PDFs rebuilt.

**What Andrei decided.** Fix the logging rather than list it as a limitation; document the DTI gap and the PHP 400,000 versus 500,000 wording instead of changing the seed or the rule the day before submission.

**Verification.** `npx jest src/problem-details.filter.spec.ts` in `packages/core`: 6 passed. The new test would fail on the old code by reasoning, not by a run: the old log line contained the driver message ("violates check constraint"), which the test forbids. `node docs/render-pdf.mjs`: design notes still 6 pages, the full PDF still 9 pages (page objects counted, same as before the change). At Andrei's request, `pnpm turbo test lint --force` (28 tasks, 0 cached): 477 tests passed, 0 failed (API e2e 116 on a real Postgres, API unit 5, base 13, decision 25, shared 18, core 14, ui 192, backoffice 72, web 4, config 18); lint 0 errors, warnings only (complexity and function length, none new from this change).

**Not verified.** The AI did not watch the video. Bug hunt findings 3, 4, 5, 7 and 8 (minor) and 10 to 12 (cosmetic) are not fixed. The `hide-panel-during-confirm` walks (tasks 2.1 to 2.5) are still Andrei's to do before that change is archived.

---

## E16 - One loan operations role, as in PRD 4.1 (Mon 30 Nov 2026)

OpenSpec change `merge-loan-ops-roles`. Branch `feat/merge-loan-ops-roles`.

**Task.** Andrei shared the Program Mechanics and the PRD 4.1 role table and asked for a gap check. His point: PRD 4.1 has one "Loan operations" role, but the app had a separate loan operations supervisor role. He decided "loan ops lang": any loan ops user may be maker or checker, never both on one booking.

**Context given to the AI.** The Mechanics PDF, the PRD 4.1 role table pasted in chat (the PRD artifact link could not be opened from Claude Code), AGENTS.md, CLAUDE.local.md and the repo.

**What the AI did.** Mapped every Mechanics capability to code and tests (read-only), compared the app's roles with PRD 4.1, and pointed out that the PRD row also says "a loan operations supervisor approves each booking as checker". It wrote the proposal, 8 spec deltas, design and tasks. Then it implemented them: removed the role from the shared role type, the booking checker rule (now maker-checker, then case visibility), the error code, the seed, the permission rule, nav, queues, Home and screen text; added `roleLabel()` so old history rows read "Loan operations"; rewrote the booking e2e block (Ella prepares and Marco confirms, the maker retrying their own failed booking, 404, other roles); updated the unit tests and the docs, including a PRD 4.1 role table with a status for each role.

**Corrections to the AI.** The proposal-verifier rejected the first version: the `case-detail-layout` spec still named a "supervisor rule" and had no delta, and the tasks missed some screen files and docs lines. The AI added the delta and the missing tasks and resubmitted; the verifier approved. The validator also refused renaming scenarios inside MODIFIED blocks, so those requirements were moved to REMOVED plus ADDED.

**What Andrei decided.** One loan operations role with maker-checker and no supervisor flag. After seeing the Demo accounts dialog he had every label under the names removed ("booking maker", "booking checker", "second checker", "second officer" and the approver limits): maker and checker are steps on one booking, not people, and the dialog now shows only names under each role; the flag was offered and not taken. The other PRD 4.1 roles stay deferred and are listed in the docs. Work started in a git worktree and was moved to branch `feat/merge-loan-ops-roles` in the main checkout at his request; he asked for the full loop (walks, spec review, code review) before archive.

**Verification.** `openspec validate merge-loan-ops-roles --strict` passes. `pnpm turbo test lint --force` (28 tasks, 0 cached): 459 tests passed, 0 failed (API e2e 117 on a real Postgres, API unit 5, base 13, decision 25, shared 17, core 14, ui 192, backoffice 72, web 4); lint 0 errors and 49 warnings, the same count as `main`. After the review fixes (the wrong-role prepare test split into its own test), the final run on the last commit: `pnpm turbo test lint --force`, 28 tasks, 460 tests passed (API e2e 118), lint 0 errors. One Home test failed at first because loan ops now gets a "Bookings to check" tile (expected from design D6); the test and the staff-home spec delta were updated.

Browser walks (Playwright driving the real back office on an isolated copy: back office :3100, API :3101, a fresh database). Required flows: 53 of 54 checks passed; the one failure was the script reading the wrong field (decline reasons are under `result.reasons`; the record holds `KO_SANCTIONS` with its message). F1 Maria auto-approved (742), Marco prepares, has no Confirm and sees the maker note, the API refuses him `403 MAKER_CHECKER`, Ella books: 24 rows reconcile to PHP 150,000 + 43,200, one disbursement, `409 ALREADY_BOOKED` on a second booking. F2 Joel: documents, upload, counter-offer PHP 120,000 / 36 with a reason, Rina approves, Ella prepares and Marco books. Authority: Miguel has no approve button and gets `403 AUTHORITY_LIMIT_EXCEEDED`, Rina approves. Failure: a bureau outage goes to manual review and the retry approves; a core timeout gives `BOOKING_FAILED` with no result modal, and the retry books once and recovers the core loan. Open Scenario walks: `hide-panel-during-confirm` 2.1 to 2.5 and this change's 4.12 and case-header Scenarios all passed. Three first attempts failed for setup reasons and were redone: a copied test row had no decision record, a second browser tab was not signed in (the session is per tab by design), and the focus check ran before the dialog had returned focus (it lands within 100 ms).

Reviews: `/spec-review` (separate agent) found two case-header Scenarios with no recorded walk, leftover "only Lorna may confirm" text and a stale E16; all fixed, and the wrong-role prepare test now starts from `READY_FOR_BOOKING`. `/code-review` (separate agent) found no blocking issue; its should-fix (the staff-home spec did not mention the new "Bookings to check" tile) and two wording nits were fixed.

The `/code-review` re-run on PR #18 found one should-fix: a tab still holding a session saved under the removed role would crash the back office shell (`navFor` had no entry for it), and Sign out sits inside that shell. Fixed: `parseStoredUser()` in `packages/ui/src/api.ts` drops a stored user with an unknown role, which sends the tab to sign-in; two unit tests, and a browser check that a planted supervisor session lands on sign-in with no page error.

**Not verified.** The case-header layout and the paging have no automated test; they rest on the browser walks above. The Render database picks up the new roles only after the next deploy (the seed upsert runs at boot). The video still shows the old supervisor wording.

## E17 - Deferred flows restored in parallel tracks (Mon 30 Nov 2026)

OpenSpec change `restore-full-scope`. Branch `feat/restore-full-scope`.

**Task.** Andrei decided to restore the flows deferred on 28 Nov (F3 to F8 and the five reports) from his earlier full-scope build, so the submission covers the whole PRD excerpt, and to do it in time for the 1 Dec freeze.

**What Andrei decided.** Full scope rather than the required slice only; a shared foundation (roles, ports, entities, one `RestoreFullScope` migration, seeds, fakes) first, then 4+1 parallel tracks (A: F6 and F8 and simulator control; B: F3 and F4; C: F5; D: F7; E: reports, navigation and Home; plus one docs track); port and adapt the earlier code onto the current packages and back office instead of copying it; every Scenario gets a test, and the agents commit locally only (no push, no PR, no approval). The freeze rule (a flow whose tests are not green is removed) is his.

**What the AI did.** An orchestration script ran one Claude agent per track, each in its own git worktree, on its own test database. Each track ported its flow, wrote Scenario-named unit and e2e tests and ticked only the tasks it verified. An integration agent then merged the six track branches into `feat/restore-full-scope` with merge commits, resolved the conflicts (module registrations in `base.module.ts`, the screen list in `can.ts`, the sidebar in `nav.ts` taken from track E, Home labels, test helper users, task checkboxes kept from both sides) and re-checked the docs track against the merged code (demo users, roles, simulator keys, routes, the `DEMO_CONTROLS` switch, test file names, the `RestoreFullScope` tables and the rule set four-eyes check).

**Corrections.** The merge of track B (income basis) and track A (routing) left an unused import in `decision.service.ts`; the build passed but lint failed with 1 error, fixed in its own commit. The first two full runs failed every e2e suite at the migration: Turborepo's strict env mode dropped `TEST_DATABASE_URL`, so the e2e tests reached the default `whitebank_test` database, which holds an older schema. Each migration attempt failed inside its transaction and was rolled back, so that database was not changed. The run was repeated with `--env-mode=loose` on a new scratch database. Tracks recorded their own spec gaps (for example Paulo now scores 676, so the governance test uses Bea and Rafael; the approve-minimum bound follows the spec, 700 to 900); they are reported to Andrei to accept or reject, not yet written into the specs.

**Verification.** After the last merge, in the integration worktree: `pnpm turbo build --force` (9 of 9 tasks), then `TEST_DATABASE_URL=<scratch db> pnpm turbo test lint --force --continue --env-mode=loose`: 28 of 28 tasks, 0 cached, 785 tests passed and 0 failed (API e2e 272 in 19 suites on a real Postgres, API unit 22, base 53, decision 43, shared 23, core 14, ui 213, backoffice 123, web 4, config 18); lint 0 errors, warnings only (complexity and function length). No flow was removed at the freeze check.

**Not verified.** No screen was opened in a browser: every "Manual walk" task (10.13, 10.14, 11.18, 11.19, 13.11, 13.12, 14.9, 14.10, 15.18, 15.19, 18.28, 19.22 to 19.25 and group 25) is Andrei's, and so are tasks 5.2, 6.2, 8.2 and 19.4 that depend on them. The migration has not been run on Render, and the change is not deployed. No `/spec-review` or `/code-review` has run on the merged branch.

**Release follow-up (same night, on Andrei's OK).** A separate agent bumped the version to 0.2.0 (every package.json and `APP_VERSION`; CHANGELOG 0.2.0 section, and the 0.1.0 notes now say it was the required slice), added the four new simulated services to `docs/system-view.svg`, and regenerated `design-notes.pdf` (6 pages) and `technical-documentation.pdf` (9 pages) with `docs/render-pdf.mjs` (task 24.5). Verified: `pnpm turbo test --filter=@whitebank/shared --filter=@whitebank/base --force --env-mode=loose`, 76 tests passed, including `version.spec.ts` and the health version spec; both PDFs read back with "Version 0.2.0" and no em or en dashes. Not verified: UI tests after the bump, and a browser check of the version pill.

**Rebase onto the single loan ops role (30 Nov, on Andrei's OK).** After PR #18 (`merge-loan-ops-roles`) merged, a separate agent rebased this branch onto the new `main` with `git rebase --rebase-merges`, keeping the foundation commits, the six track merges and the follow-ups. What Andrei decided: follow `main`'s one `LOAN_OPS` role everywhere (no supervisor role in code, seeds, tests, screens, specs or docs), and keep simulator changes open to every staff role exactly as on `main` (his 29 Nov demo trade-off; a real bank would limit this to an admin), so the lock this change had added on `PUT /simulators` and the Simulated services link was undone. What the AI did: resolved the conflicts on `main`'s model (role type, labels, nav, queues, Home, `can.ts`, demo accounts with names only, build plan, design notes, README, CHANGELOG and this log, where this entry became E17 because `main` had taken E16); then, in separate commits, removed the last supervisor references in the restored flows and tests, let a stored session of a restored role through `parseStoredUser()` (it knew only the four slice roles, so Diane, Celia, Leo and Jun would have been sent back to sign-in; a unit test now covers all eight roles), removed `SIMULATOR_CONTROL_ROLES`, the `@Roles` on `PUT /simulators` and the simulator e2e spec this change had added, extended `main`'s "Simulated services link for every role" test to the restored roles, and updated the OpenSpec change (the `simulator-control` delta and its tasks deleted, the `permission-aware-actions` delta now MODIFIES `main`'s "Hide actions a role can never use", the `loan-booking` delta follows `main`'s "Loan operations prepares after the pre-booking checklist"). Verified: `openspec validate restore-full-scope --strict` passes; `TEST_DATABASE_URL=<scratch db> pnpm turbo build test lint --force --continue --env-mode=loose`: 31 of 31 tasks, 0 cached, 779 tests passed and 0 failed (API e2e 268 in 18 suites on a real Postgres, API unit 22, base 53, decision 43, shared 21, core 14, ui 215, backoffice 121, web 4, config 18); lint 0 errors, warnings only. Both PDFs regenerated. Not verified: no screen was opened in a browser after the rebase.

**Browser smoke test and a bug it caught (30 Nov, on Andrei's ask).** Andrei asked for the screens to be tested after the rebase. The AI drove a headless Chrome (Puppeteer) against a local preview with a fresh seeded database: it signed in as each of ten demo users (every role), opened every screen in that user's sidebar and recorded page errors, console errors, API responses of 400 or more and error pages. Result: the Decisioning screen (`/decisioning`, Celia, Leo and Diane) called `GET /api/governance` in an endless loop, about 100,000 requests in two minutes, until the rate limit answered 429. Cause: `useZodForm` returns a new object on every render, and the page's `load` callback depended on `[form]`, so the mount effect ran again after every render. Fix: depend on react-hook-form's stable `reset` instead. None of the 779 automated tests caught it, because no test renders that page against a live API. After the fix the same run showed 0 issues for all ten users (7 to 14 screens each), and the Decisioning screen makes 3 to 5 governance requests on load. Also seen, left as is: `ApplicationForm` has the same `[form]` dependency (on `main` too) but settles after 3 catalog requests. The Demo accounts dialog was also redesigned on Andrei's request to one compact row per role with no scroll (checked in a screenshot, dark mode at 1280x800). Not verified: no flow was clicked through end to end; light mode and phone widths of the dialog.

**Full test runs and house code review, review fixes (1 Dec, on Andrei's ask).** Andrei asked whether `main` and `feat/full-scope` meet the nine engineering standards, then to run the tests on both. `pnpm turbo test --force` (17/17 tasks, 0 cached): `main` 480 tests, `feat/full-scope` 779 tests, all passing. The first full-scope run failed in every e2e suite on a stale test database (`relation "collaterals" already exists`: `whitebank_test` held 16 migrations from the earlier full-scope build); the AI reset only the test database schema and reran. Not a code bug. Andrei then asked for `/code-review`: four separate review agents (collections and booking; other base modules and pure packages; `apps/api`; back office and `packages/ui`), each finding checked by the AI against the code before it was reported. Found 1 blocking (the signed home loan agreement said "0.00% a month (add-on)" instead of 8.00% a year amortizing, `documents.ts:18`; no test caught it), 6 should-fix, 10 nits. Andrei decided: fix inside `restore-full-scope`. The AI fixed the blocking and five should-fix items (tasks 26.1 to 26.6: agreement rate, retry after a core timeout keeps the amount core booked, write-off confirm shows the amount to be booked, old supervisor role reads "Loan operations", plain-words AML match summary, `FEED_UPDATED` logs balance changes), each with a test that fails without it. First rerun caught a type error in the AI's own fix (nullable restructure amount); fixed. Verified: `pnpm turbo test lint --force` for base, backoffice and api, 12/12 tasks, base 55, backoffice 123, api unit 22 and e2e 272 passing; lint 0 errors (complexity warnings, most already there). Not done: committee vote confirm summary, intake upload confirm and the nits (Andrei to decide); the full suite across all packages was not rerun after the fixes; the screens were not opened in a browser.

**Second code review and its fixes (1 Dec, on Andrei's ask).** Andrei asked for the PR to be opened at the pre-review commit (PR #20), the first review posted on it, the fixes pushed (`fd509b1`), and the review run again. Four fresh review agents, not shown the first findings, reviewed `fd509b1`; the AI checked each finding against the code and posted the result on PR #20. Review #2: the six first fixes correct; 1 blocking (a restructure or write-off could be rejected after a core timeout had already booked it, so lending said rejected while core held a booking and a new request could book a second time; present since the restore, missed by review #1), 7 should-fix, 6 nits. One should-fix was a regression from the AI's own fix 26.2: the write-off "above your approval limit" note compared a different amount than the API after a booking attempt. Andrei said fix. Tasks 27.1 to 27.4: reject refused with `409 BOOKING_ALREADY_SENT` once an approval sent the item to core (spec delta collections, two new Scenarios; `openspec validate --strict` valid), Reject hidden then; limit notes, list badge and restructure confirm use the amount the API checks and books; the decline notice names Kalinaw Bank and the product; LTV step rounding through `roundDownToStep`. Decision for Andrei to own: the booking key is saved before the core call, so even an outage blocks rejection (lending cannot know whether a real core received it); the option not taken is to allow rejection after asking core by key. Verified: `pnpm turbo test lint --force`, 28/28 tasks, 793 tests passing (API e2e 275), lint 0 errors. Not done: home loan suggest loop speed (not measured), confirms for Load feed and Submit for review, committee vote summary, the nits; screens not opened in a browser.

**Third code review, its fixes and a CI timeout (1 Dec, on Andrei's ask).** Two fresh review agents (backend, frontend) reviewed `f6c2170`: no blocking; both found the two fix commits correct. Two should-fix, checked against the code: after a timeout and retry, `RESTRUCTURE_APPROVED` and `WRITE_OFF_APPROVED` logged the first attempt's amount as the proposed or recommended one (the row's figure is replaced by the first attempt; older than the fixes, but the retry path was now tested), and the write-off list showed the recommended amount, not the amount the approval books. Fixed (27.5, 27.6) without a migration: the original amount is read from the proposal history row, which never changes; plus two nits (27.7: the loan page says why Reject is gone; the write-off-in-progress message no longer says to reject terms that cannot be rejected). CI on PR #20 then failed at `f6c2170` only on `apps/backoffice/lint.spec.ts` timing out at 30 s (the first ESLint run loads the type-aware config: 27.8 s in the previous green CI run, 30.6 s in this one, about 1 s locally); timeout raised to 120 s with the assertions unchanged (27.8). Verified: `pnpm turbo test lint --force`, 28/28 tasks, 795 tests passing (API e2e 277), lint 0 errors; backoffice rerun after the timeout edit, 125 passing. Not verified: CI on the new commit at the time of writing; screens in a browser.

**Manual walk of every restored Scenario in the back office, and three fixes it caught (1 Dec, on Andrei's ask).** Andrei asked the AI to close the open walk tasks and check the change against the PRD. The AI drove the built-in browser against the local API and back office (synthetic seed users, demo accounts dialog, viewport 1280x800) and walked each flow as the named users. CI on PR #20 was green at `9af98c6` (27.8). Results, all as the spec says unless noted:
- F6 (25.1): Grace submitted Ramon Cruz, PHP 50,000 / 12 months: declined, "Not scored: a knockout rule failed first", borrower notice without a score (APP-1090). Diane: sidebar has AML escalations and Audit log, no new application, approval or booking link (10.13); "Mark reviewed and export" with an empty note showed "Write at least 3 characters" and sent no request (10.14); with KYC and AML in Outage the export showed "External service unavailable" in plain words and the escalation stayed Open; back to Normal, the retry exported it (AML-SIM reference on the row).
- F8 (25.2): Diane on Decisioning sees no draft form, submit, review or automation control, only Run harness, which the API allows for Compliance (11.18). Celia: maximum age 90 gave the API's 400 under the field, "Maximum age must be between 55 and 75 and above the minimum age", and no new version (11.19). Celia drafted PL-RS-5 (maximum age 65 to 60), harness 0 of 22 decisions change, submitted; Celia saw "Waiting for a second person" with no approve control; Leo approved and published; kill switch on then off, each with a reason in the change log. The AI did not check that a new case goes to manual review while the kill switch is on (the e2e covers it). PL-RS-5 is still the active personal loan rule set in the local database.
- F3 (25.3, 5.2): Liza Navarro already had an open APP-1085 (Offer), so the duplicate dialog stopped a second one; the AI took APP-1085 through acceptance (Paolo), booking prepared by Marco and confirmed by Ella, to Disbursed, then started a new one as Grace. OCR in Outage: "Document reader unavailable ... Nothing was changed on the draft", no raw code (13.12). OCR back to Normal (by the same `PUT /simulators/ocr` the Simulated services screen sends, from the open page, to keep the wizard), the payslip showed PHP 64,000 against PHP 85,000 declared (24.7% apart) and Submit stayed disabled until "Use payslip income" was picked (13.11); submitted: Referred, pinned to PL-RS-5 (APP-1091).
- F4 (25.3, 6.2): Rina (approver) has no Intake link and `/intake` shows "Not allowed for your role" from the API (14.10). Paolo uploaded the Cordillera Foods spreadsheet: 3 rows read, 0 drafts, 3 row errors, because an earlier test upload had already created APP-1086 to APP-1088 for the same three people (one open application each). The duplicate rule works, but "three drafts with links, Ana's flag" (14.9) was not seen live; it needs a reset database. Also seen: Ana's draft page did not show her intake flag.
- F5 (25.4): Paolo sees no Committee link (15.19). Carlo Mendoza, PHP 4,500,000 / 180 months, referred to the committee (APP-1092, HL-RS-1); collateral registered with the developer account; appraisal gave LTV 80.4% against 80% with a warning; recommending PHP 4.5M was refused with "Recommend PHP 4,400,000.00 or less"; counter-offer PHP 4.4M with a reason. After Rina's vote Ben's Committee screen showed "1 of 3" (15.18); Ben and Miguel voted: approved 3 to 0, minutes in Documents. Prepare booking before the checklist was refused ("Mortgage lien registered; Fire and mortgage redemption insurance ...; Committee conditions met"); after the lien, both policies and the conditions, Marco prepared, Marco had no confirm control, Ella booked: PHP 4,400,000.00 released to "Aster Residences Development Corp. (escrow, simulated)".
- F7 (25.4, 8.2): every collections screen opened. Demo clock on Sunday: logging a call showed "Call blocked. Calls are not allowed on Sundays ..." in plain words (18.28). Teresa Villanueva (34 days, 31 to 60 bucket): borrower request, Jun proposed 18 months with a 1-month holiday, Rina approved and it was booked in core (restructured, current). Rina approved Rodel Panganiban's recommended write-off of PHP 186,500.00 within her PHP 1,000,000 authority; the history also shows Miguel's earlier block above his PHP 150,000 limit. Recovery was not walked.
- Reports (25.5, 19.x): Celia signs in to Home with the Reports group, Decisioning and Simulated services and no case screens (19.24); Grace has no Reports group and `/reports/funnel` shows the not-allowed message (19.25); Marco and Ella have no Reports group and `GET /reports/decisions` answered 403 for Ella (19.4). Decision mix labels "Score below the minimum" with no raw code (19.23; only one such case locally, the count of 2 is the e2e). "Override without a reason code" (19.22) cannot be made from the screens, which require a reason code on every override; it is covered by `reports.e2e-spec.ts` and the label test only. All five reports opened as Rina with no error. Every signed-in role seen had the Simulated services link; toggles were set by Diane and Grace (any signed-in user may, as before).
Fixed by the AI in this change, each with a test that fails without it (28.1 to 28.3): the home loan disclosure in "Record acceptance" said "Add-on rate: 8.00% a year" for an amortizing loan (numbers right: PHP 42,048.70 a month, checked by hand); it now says "Interest rate (amortizing)". The LTV refusal was titled "Ltv above limit" (code turned into words); twelve restored-flow codes now have plain titles. The secured recommendation confirm and result said "An approver with enough authority decides next"; they now name the credit committee. Seen once at that point and not yet fixed in that commit: on the home loan request step the amount and tenor showed personal loan limit errors and "grade C pricing", and an intake draft did not show its flags; a forked session had uncommitted edits for both (adopted in the next paragraph). Verified: `pnpm turbo test lint --filter=@whitebank/ui --filter=@whitebank/backoffice --force`, ui 232 and backoffice 125 passing, lint 0 errors. Not verified at that point: 14.9 live, the full suite after these edits, light mode and phone widths.

**Walk findings adopted, 14.9 on a fresh database, full suite (1 Dec, on Andrei's standing rule to fix every finding that matches the PRD and the mechanics).** A forked session (on Andrei's ask, before he went to sleep) had fixed the two findings above in the working tree; the AI moved the logic into tested helpers (`pricingPhrase`, `intakeFlagNotice` in `packages/ui/src/format.ts`) and recorded them as 28.4 and 28.5. 14.9 was walked by the AI's video agent on a fresh database it created for the recording (`whitebank_fullscope_video`; Andrei's dev database not reset): Paolo uploaded the Cordillera Foods spreadsheet, "3 rows read · 3 drafts", no row errors, APP-1001 to APP-1003 each a link to its case, Ana Dizon's row with "Government ID number missing", Hannah and Mark "Nothing flagged". On that commit (`39caf08`) Ana's draft page had no flag yet; the banner landed in the next commit. Verified: `pnpm turbo test lint --force`, 28 of 28 tasks, 0 cached, 814 tests passing (API e2e 277, API unit 22, base 56, decision 43, shared 21, core 14, ui 234, backoffice 125, web 4, config 18), lint 0 errors (warnings only). Pushed to PR #20 on Andrei's standing OK.

**House code review #4 and its fixes (1 Dec, separate review agent).** Scope `9af98c6..d62d2ac`. Verdict not clean: 0 blocking, 2 should-fix, 4 nits, each checked against the code. Should-fix: the log and tasks did not say who wrote the adopted fixes or which browser checks were the AI's (fixed above and in 28.4, 28.5); the intake banner showed at every status although the flags are frozen at intake, so a disbursed case would still warn "Government ID number missing" (now drafts only, with a test). Nits fixed (28.6): one secured-case signal (`product.secured`), a banner title without nested brackets, a stale comment, and a new spec Scenario "Flags on the draft" in the partner-intake delta. The AI then saw APP-1087 (draft) show "Flagged by the document reader: cordillera-foods-hr-loan-requests-nov2026.xlsx (row 4)" with "Government ID number missing" in the browser; the hidden-after-submit half rests on the unit test (no flagged case had been submitted). Verified: ui 235 and backoffice 125 passing, lint 0 errors, `openspec validate restore-full-scope --strict` valid.

**Spec review (1 Dec, separate agent, read-only).** `/spec-review restore-full-scope` at `b61653e`: 13 capabilities, 71 Requirements, 197 Scenarios; 192 have a test with the Scenario name (about 25 bodies read, each asserts what its Scenario says), the other 5 are UI-only and backed by a recorded walk (revamp-ui D8); no MODIFIED delta drops a main Scenario; roles in the API match the deltas. Verdict not clean: 0 blocking, 1 should-fix, 3 nits, all fixed: the build plan still said the freeze outcome was to come (now "none removed", section 10 dated 1 Dec); task 19.22 claimed a walk that tests replace, and 27.7 a walk that did not show its message (both reworded); two read-only helper endpoints (`GET /catalog/sample-properties`, `GET /collections/clock`) are now named in the screen Requirements. `openspec validate restore-full-scope --strict` valid.

**One more add-on label, found by the video dry run (1 Dec, after the OpenSpec change was closed).** The AI's video agent booked Carlo Mendoza's home loan on its fresh database and saw the Booking tab say "Total interest (add-on)" for an amortizing loan; the AI also found the schedule note there described the add-on formula. Fixed with one tested helper (`scheduleWordsOf` in `packages/ui/src/format.ts`): "Total interest (amortizing)" and the declining-balance rule of ADR-001 R4 for a home loan, the add-on wording unchanged for a personal loan. Seen in the browser on APP-1092 (dev database). Verified: ui 236 and backoffice 125 passing, lint 0 errors. The OpenSpec change was already closed, so this fix has no task line; it is recorded here and in the PR.

**Double period in the booking timeout message, found by the video dry run (1 Dec).** The core banking timeout read "... (simulated timeout).. Safe to retry" on the case banner and "... .. Retrying is safe" in the retry dialog, because the screen added ". " after a message that already ends with a period. Fixed with `asSentence` (`packages/ui/src/format.ts`, tested) in the three places. Verified: ui 237 and backoffice 125 passing, lint 0 errors. Not in the recorded video, which was taken on `ab84913`.

**Four more video dry-run findings fixed (1 Dec).** (1) On a secured case the recommend form showed the engine's pre-appraisal suggestion with no hint that the appraisal put the LTV above the limit; it now shows "Loan-to-value above the limit" with the LTV and limit (`ltvWarning`), and says the recommendation goes to the credit committee. (2) A draft's header read "Draft - Draft" (stage pill and status); the status now shows only when it differs from the stage (`statusBesideStage`). (3) The stage tracker marked "Submitted" as current on a draft; a draft now has no current stage. (4) At 1440 px the Audit log table and the Decisioning rule set table were wider than their cards and cut off; the status change, name and action cells now wrap (`.t td.soft`). Checked in the browser at 1440 x 900: both tables fit (scroll width equals client width), APP-1087's header reads "Draft" once with no stage highlighted. The LTV warning was not seen live (no secured case at the recommend step on the dev database); it rests on the unit test. Verified: ui 239 and backoffice 125 passing, lint 0 errors.

**House code review #5 (1 Dec, separate agent), scope `a230af2..4b91b97`.** Verdict: no blocking or should-fix, 3 nits, all fixed: the payout-pending banner now also goes through `asSentence`; the LTV warning says approving the requested amount will be refused and that a counter-offer must keep the loan-to-value within the limit (it does not recompute LTV for a typed amount, so the API stays the only check); the stage index moved to `packages/ui/src/format.ts` with a test for the draft. Before these nits, `pnpm turbo test lint --force` at `4b91b97`: 28 of 28 tasks, 0 cached, 819 tests passing (API e2e 277, API unit 22, base 56, decision 43, shared 21, core 14, ui 239, backoffice 125, web 4, config 18), lint 0 errors.

**Committee cases missing from the decision mix, found by the video agent (1 Dec).** The Decision mix showed "1 of 1 recommendations" after two overrides (Joel's counter-offer and Carlo's home loan). Cause, checked in the code: when the committee decided, `collateral.service.ts` set the recommendation inactive, while a single approver's approve or decline keeps it active (only a return retires it, spec referral-approval "Return to officer"), and the report counts overrides over active recommendations. The committee path now keeps it active like the approver path; the F5 e2e "Committee approves with conditions" now asserts the recommendation is still active and an override (it fails without the fix). Committee cases decided before this fix on an existing database keep an inactive row until the database is reseeded. Verified: F5 and reports e2e 61 passing, base 56, lint 0 errors.

**House code review #6 (1 Dec, separate agent), scope `69d5764..414b72d`.** No blocking or should-fix: keeping the recommendation active after a committee decision has no side effect (still at most one active row; maker-checker, voting and single approval are gated by status; booking reads the approved terms). One nit fixed: the "Committee declines" e2e now also asserts the recommendation stays active. Verified: full `pnpm turbo test lint --force` at `414b72d`: 28 of 28 tasks, 0 cached, 819 tests passing, lint 0 errors; then F5 e2e 36 passing with the new assertion.
