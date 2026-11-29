# Design: confirm-over-panel

**D1. One component, always a modal.** `ConfirmDialog` drops its panel branch (the portal into the panel's confirm slot) and always renders its alert dialog. Inside a `PanelDialog` this is a nested Radix dialog: the top layer owns the focus trap, Escape and outside clicks, so the panel underneath does not react while the confirmation is open. `PanelContext`, the panel's cancel hook and the `.panel-confirm` / `.confirm-step` styles are removed.

**D2. Focus.** The confirmation keeps its existing focus rule: it remembers the element that opened it and gives focus back on close (spec "Dialog focus").

**D3. Outcomes.** Callers already close the confirmation in `finally` and the panel only on success (ActionPanel), so a success closes both and a refusal leaves the panel open with its banner. On success the caller now calls `showResult()` (D4) where it called `toast.success()`; the failure path (toast plus banner) is unchanged.

**D4. Result modal lives in a page-level host.** The component that ran an action often unmounts as soon as the case moves on: header buttons follow `can()`, so after a confirm booking the Confirm booking button and its state are gone. A result modal kept in that component would vanish with it. So `ui.tsx` exports `showResult(outcome)` (a small module-level store, the same shape as `toast`) and `ResultHost`, rendered once in the back office layout next to `Toaster`. Callers change one line. Not chosen: state in each action component (lost on unmount); lifting state into the case page (every action would need a callback prop).

**D5. Content is a pure function.** `outcomeToast` in `action-text.ts` becomes `outcomeSummary(action, detail, result)` and returns `{ title, description, rows }`. `result` carries what the API returned: the new `status` (every action endpoint returns it), and for booking the loan account reference, disbursement reference and amount, schedule rows and `replayed`. Rows always start with Applicant, Application and Now (the status label from `STATUS_META`, never a raw code); approve adds the approved amount and tenor; booking adds Loan account, Disbursement, Amount released (via `php()`) and Schedule. Being pure, it is unit tested in `action-text.spec.ts`.

**D6. Result modal focus.** The result modal is a Radix dialog with one Done button that takes focus when it opens. It is opened by an outcome, not a button, and the button that started the action is usually gone, so on close focus goes to the case page heading (`h1` with `tabIndex={-1}`). Escape and a click outside behave like Done.

**Trade-offs accepted by Andrei (29 Nov).** Two dialogs are open at once, so the top one must own focus and Escape; Radix nested dialogs do this, and the walk checks it. Every confirmed case action costs one more click (Done), in exchange for one consistent outcome.

**At archive.** The `staff-screen-feedback` Purpose line still says "toasts for outcomes"; update it to "a result modal or toast for outcomes" when the delta is merged.

**Not chosen.**
- Close the panel and open the confirmation alone (Cancel reopens the panel): no stacking, but the form flickers away and back, and its values must survive an unmount.
- Keep the in-panel step and restyle it: no spec change, but Andrei found the swap unclear as a confirmation.
- Result modal for the disbursement only: fewer clicks, but Andrei chose one consistent outcome for every case action (29 Nov).
- Result modal plus the success toast: the same message twice.

**Tests.** `outcomeSummary` rows are unit tested (`packages/ui/src/action-text.spec.ts`). The dialogs themselves are UI-only behavior, walked in the app as Paolo, Rina and Lorna per D8 of `revamp-ui`, recorded in `docs/ai-evidence-log.md`.
