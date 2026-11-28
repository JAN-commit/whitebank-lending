---
name: defense-prep
description: Prepare John for the Demo Day technical defense (rubric B1 to B3). Explains one feature, rule or decision in Taglish, example first, traced from UI to API check to database to test, with alternatives, risks, what the AI did versus what John decided, and likely panel questions. Has a drill mode that asks one question at a time and checks John's answer against the code. Use when the user says "defense prep", "/defense-prep <topic>", "i-prepare mo ako sa defense", "paano ko i-explain ang ...", "mock panel", "drill me", or asks how to defend a part of the app.
---

# Defense prep

Question this answers: "Can John explain, defend and debug this part of the app on his own, without the AI, on Demo Day?"
It is not a code review (`/code-review`) or a docs sync (`/wb-done`). It never changes app code, tests or specs.

## Demo Day format (Program Mechanics, about 20 minutes)
| Segment | Time | What the panel wants |
|---|---|---|
| Solution demonstration | 5 min | A referred case from application to booking, then its decision record, loan account and case history |
| Decision and implementation walkthrough | 7 min | One key behavior (for example the authority-limit check or duplicate booking protection) traced through UI, backend validation, data persistence and tests |
| Wrap-up | 2 min | Limitations, what is still uncertain, what must still be validated |
| Panel Q&A | 6 min | AI assistance, debugging, limitations, alternative decisions |

Scoring: B1 technical explanation and decision defense (20), B2 debugging and engineering judgment (15), B3 communication and ownership (15).
B3 rewards saying "I don't know yet, here is how I would check" over a confident guess. Teach that habit.

## Input
- A topic: a feature, rule, decision or file. Examples: `authority-limit`, `duplicate-booking`, `maker-checker`, `decision-replay`,
  `money-rounding`, `bureau-outage`, `role-guard`, `simulator-ports`, `case-activity`, `ADR-001`, `packages/base/src/booking/booking.service.ts`.
- Optional mode word: `explain` (default), `drill`, `debug`, `wrap-up` or `full`.
- No topic: list the topics above with one line each and ask John which one, using AskUserQuestion. Put the two the mechanics name first
  (authority-limit, duplicate-booking).

## Rules
1. **Evidence before words.** Read the actual code, tests, ADRs and `docs/design-notes.md` before explaining. Every claim gets a `file:line`.
   If you cannot find the code for a claim, say so; never describe behavior from memory or from the spec alone.
2. **Run the proving test.** Run the narrowest test that covers the topic and report the real result:
   - Unit, Jest (`shared`, `core`, `decision`, `base`, `apps/api`): `cd <package dir> && pnpm exec jest -t "<test name>"`.
   - Unit, Vitest (`packages/ui`, `apps/backoffice`): `cd <package dir> && pnpm exec vitest run -t "<test name>"`.
   - Lint rule tests (`packages/config`): `pnpm --filter @whitebank/config test`.
   - One e2e file: `pnpm db:up` first (Docker Postgres on port 5433; `pg_isready -h localhost -p 5433`), then
     `cd apps/api && pnpm exec jest --config test/jest-e2e.json <file-name-part>`. `pnpm --filter ... test:e2e -- <file>` does not work.
   - Whole suite: `pnpm turbo test --force`. Plain `pnpm test` can replay a cached Turborepo result, so a green run there is not proof the
     tests ran today. Never report a cached result as a fresh run.
   If the DB is down and e2e cannot run, say that plainly.
3. **AI versus John comes only from `docs/ai-evidence-log.md`.** Quote the entry number (E<n>). If the log does not say who decided something,
   write "not recorded in the evidence log" and ask John. Never invent ownership in either direction.
4. **Alternatives come from ADRs and the design notes** (D1 to D3, ADR "Alternatives" sections). If an alternative was never recorded,
   list it under "Not yet decided or recorded" for John, not as something he considered.
5. **Code, spec and docs disagree?** Stop and flag it as a defense risk (A6). Do not pick one.
6. **Taglish, example first.** Start with a concrete case using seeded synthetic data (Maria Santos F1, Joel Reyes F2, real peso amounts),
   then the mechanism. Plain words; explain lending terms the first time.
7. **Never show raw codes as UI text** in explanations of what the user sees (say "Pending manual review", not `PENDING_MANUAL_REVIEW`).
   Raw codes are fine when naming code or API error codes.
8. Plain hyphens only, no em or en dashes.

## Mode: explain (default)
Output these sections, in order:

1. **Halimbawa muna** - one real scenario, 3 to 5 lines, with the seeded user, amount and what happens on screen.
2. **Trace** - a table: Layer | What happens | Where (`file:line`). Layers: UI (what the user clicks and sees), API route and role guard,
   service rule check, database (transaction, lock, unique constraint, stored record), case activity row, test that proves it.
3. **Bakit ganito** - the reason, and the alternatives with why they were not chosen (rule 4). Cite the ADR rule (for example ADR-001 R3).
4. **Saan ito puwedeng masira** - 2 to 4 honest risks or limits, from design notes section 7 or found while reading. Mark which ones are
   already documented and which are new (new ones go to John as a possible design notes update).
5. **AI vs John** - per rule 3.
6. **Malamang itanong ng panel** - 5 to 8 questions, at least one each for B1 (why/alternative), B2 (debugging: "if X broke in the demo,
   where do you look first?") and B3 (AI assistance, uncertainty). For each: a 2 to 3 line model answer in English (the defense language),
   with the `file:line` John can open live.
7. **Isang linya para sa defense** - one English sentence John can say to open this topic.
8. **Hindi pa verified** - what you could not check (test not run, screen not walked, behavior only read).

## Mode: drill
Ask one panel question at a time (AskUserQuestion is not needed; plain chat is fine). Wait for John's answer. Then:
- Check it against the code and tests, citing `file:line`.
- Say what was right, what was missing, what was wrong, and a tighter version he could say (English, 2 to 3 lines).
- Score it 0 to 4 on the matching B criterion with a one-line reason, using the rubric scale (0 absent, 1 major gaps, 2 some sound reasoning
  with material gaps, 3 coherent and meets the role standard, 4 strong traceable judgment).
Ask 5 questions unless John says otherwise, mixing B1, B2 and B3. End with the two weakest answers and what to reread for each.

## Mode: debug (B2 practice)
Describe a realistic symptom for the topic without naming the cause (for example "the approver clicks Approve on a PHP 200,000 case and
gets 'above your approval authority', but their limit says PHP 250,000"). Let John investigate by asking you for logs, queries or files.
Answer only what he asks, from the real code. At the end, show the evidence path an expert would take and name the risks and the
validation still needed. Do not plant the bug in the code; this is a tabletop exercise.

## Mode: wrap-up
Draft the 2-minute wrap-up from `docs/design-notes.md` section 7, the build plan and the latest evidence log entries: 3 limitations,
2 uncertainties, 2 things that must still be validated. Flag any line that no longer matches the code.

## Mode: full
Run explain for the two mechanics topics (authority-limit, duplicate-booking), then wrap-up, then a 5-question drill across all topics.

## Saving
Output goes to chat. If John asks to save, write to `_brief/defense/<topic>.md` (gitignored, so personal notes never reach the submitted repo).

## Output footer (every mode)
```
Rubric: <B criteria this practiced>; <any A-criterion risk found, for example docs out of sync = A6>
Verified: <tests run and results, files read>
Not verified: <what and why>
For John: <decisions or doc updates he needs to make>
```
