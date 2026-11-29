F2 (docs/build-plan.md), staff screens: a case action's confirmation opens as its own modal over the action panel, and every confirmed case action ends with a result modal.

## Why

Andrei read the confirmation that swaps into the panel as "no confirmation, only a toast" (APP-1024), and after disbursing APP-1017 saw no clear sign that the money was released, only a corner toast (29 Nov 2026).

## What Changes

- The confirmation opens as its own modal over the panel; the panel and what was typed stay behind it. Cancel or Escape closes only the confirmation and sends nothing. Actions without a panel keep their single confirm modal.
- When a confirmed case action succeeds, the confirmation and panel close and a result modal shows the outcome, applicant, application, new stage and what was created (for a booking: loan account, disbursement, amount released, schedule rows), with a Done button. It replaces the success toast. A replayed booking says nothing new was created.
- A refusal closes only the confirmation; the panel keeps its error banner, and the failure toast stays. No result modal.

Modules:
- `packages/ui/src/types.ts`, `packages/ui/src/action-text.ts` (+ spec): booking result and outcome-with-rows types; `outcomeToast` becomes `outcomeSummary`.
- `packages/ui/src/ui.tsx`, `packages/ui/src/wb.css`: `ConfirmDialog` always its own modal, in-panel confirm removed; new `showResult()` and `ResultHost`.
- `apps/backoffice/components/case/ActionPanel.tsx`: success calls `showResult()` instead of `toast.success()`.
- `apps/backoffice/app/layout.tsx`: renders `ResultHost`. `apps/backoffice/app/cases/[id]/page.tsx`: the case heading can take focus.
- `openspec/specs/staff-screen-feedback/spec.md` via the spec delta.
- `docs/design-notes.md`, `docs/ai-evidence-log.md`.

## Capabilities

### Modified Capabilities
- `staff-screen-feedback`: removes "Dialogs never stack"; adds "Confirmation opens over the action panel" and "Result modal after a confirmed case action"; renames "Toast for every action outcome" to "Clear outcome after every action" and changes it; changes "Keyboard and screen reader access" for dialogs with no opener.

## Out of scope

- Which actions need a confirmation and what it shows: unchanged.
- API, roles, maker-checker, money and decision logic: unchanged (endpoints already return the status and booking details).
- Admin console, the Submit consent confirmation, and the toasts for saving a draft, submitting and switching a simulator: unchanged.

## Impact

Back office case actions only. No API, migration or seed change. Andrei's trade-offs (two dialogs open at once; one more click per action for one consistent outcome) are in design.md.
