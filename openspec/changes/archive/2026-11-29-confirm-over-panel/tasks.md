# Tasks

Test levels (D8 of `revamp-ui`, kept): behavior that only exists in the rendered page is walked in the app on :3100 as the named role and recorded in `docs/ai-evidence-log.md`. Pure functions get a unit test.

## 1. Implementation

- [x] 1.1 `packages/ui/src/ui.tsx`: `ConfirmDialog` always renders its own modal; remove the panel branch, `PanelContext`, `PanelHost` and the panel cancel hook from `PanelDialog` (D1, D2)
- [x] 1.2 `packages/ui/src/wb.css`: remove the `.panel-confirm` and `.confirm-step` rules (D1)

## 2. Walk every Scenario (D8)

- [x] 2.1 Walk "Request documents opens a confirmation on top" as Paolo on APP-1022 (cancel at the end)
- [x] 2.2 Walk "Escape closes only the confirmation" as Paolo on APP-1022
- [x] 2.3 Walk "Approve opens a confirmation over the decision panel" as Rina on a case waiting for her approval (cancel at the end)
- [x] 2.4 Walk "Confirmed action closes both" as Rina on a synthetic case created for the walk
- [x] 2.5 Walk "Refused action keeps the panel" with the API refusing (for example a stale case changed in another tab)

## 3. Docs

- [x] 3.1 `docs/design-notes.md` Staff UI paragraph: confirmations open over the panel
- [x] 3.2 `docs/ai-evidence-log.md`: new entry with the walk results and Andrei's decision

## 4. Result modal types

- [x] 4.1 `packages/ui/src/types.ts`: `BookingResult` for the booking confirm response (status, loan account core reference, schedule rows, disbursement reference and amount, replayed) (D5)
- [x] 4.2 `packages/ui/src/action-text.ts`: `Outcome` gains `rows`; `outcomeSummary` signature takes the returned status or `BookingResult` (D5)

## 5. Result modal implementation

- [x] 5.1 `packages/ui/src/action-text.ts`: rename `outcomeToast` to `outcomeSummary` with Applicant, Application, Now, plus approve (amount, tenor) and booking rows (D5)
- [x] 5.2 `packages/ui/src/ui.tsx`: `showResult()` store and `ResultHost` dialog with Done; focus to the page heading on close (D4, D6)
- [x] 5.3 `apps/backoffice/app/layout.tsx`: render `ResultHost` once next to `Toaster` (D4)
- [x] 5.4 `apps/backoffice/app/cases/[id]/page.tsx`: the case `h1` gets `tabIndex={-1}` so focus can land on it (D6)
- [x] 5.5 `apps/backoffice/components/case/ActionPanel.tsx`: every success calls `showResult(outcomeSummary(...))` with the returned status or `BookingResult` instead of `toast.success()`; failures unchanged (D3)

## 6. Tests and walks

- [x] 6.1 `packages/ui/src/action-text.spec.ts`: unit tests for "Disbursement shows the result" rows (references, amount in PHP, schedule rows), "Replayed booking says nothing new was created", "Approve shows the result" rows, and a human stage label, never a raw code (D5)
- [x] 6.2 Walk "Disbursement shows the result" and "Booking succeeds" as Lorna on a seeded case (walked on one Marco prepared, to keep the Ella-prepared showcase case; see the evidence entry)
- [x] 6.3 Walk "Dialog focus" as Rina (Tab stays inside the approve confirmation over the decision panel, Escape returns focus to Approve), then "Approve shows the result" and "Confirmed action closes both" on a synthetic case
- [x] 6.4 Walk "Done closes the result modal" with Done and with Escape, and "Focus after a dialog with no opener" by keyboard
- [x] 6.5 Walk "Failure has no result modal" and "Booking fails while core banking is down" with core banking in outage (admin console)
- [x] 6.6 "Replayed booking says nothing new was created" in the UI: covered by 6.1 (the UI keeps one key per attempt series, so a replay cannot be triggered from a fresh page); note this in the evidence entry

## 7. Docs

- [x] 7.1 `docs/design-notes.md` Staff UI paragraph: result modal after every confirmed case action, toasts for failures and non-case screens
- [x] 7.2 `docs/ai-evidence-log.md`: extend the entry with Andrei's decisions (all actions, modal only, fold into this change), the walks and what was not walked
