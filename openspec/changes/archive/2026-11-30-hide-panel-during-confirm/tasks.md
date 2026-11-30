# Tasks

The code already exists (commit a4a27c6, PR #10). This change only brings the spec and docs in line. Test level as in `revamp-ui` D8: behavior that exists only in the rendered page is walked in the back office and recorded in `docs/ai-evidence-log.md`.

## 1. Spec and docs

- [x] 1.1 Spec delta for `staff-screen-feedback` (this folder). Verify: `openspec validate hide-panel-during-confirm --strict` passes.
- [x] 1.2 `docs/design-notes.md` section 7 (Staff UI): the confirmation hides the panel while open. Verify: read.
- [x] 1.3 `CHANGELOG.md` Unreleased: a line for PR #10. Verify: read.
- [x] 1.4 `docs/ai-evidence-log.md`: an entry for PR #10 and this change. Verify: read.

## 2. Walk every Scenario

Walked 30 Nov 2026 by the AI at Andrei's request, with a Playwright script in the real back office on an isolated stack (`docs/ai-evidence-log.md` E16).

- [x] 2.1 Walk "Request documents opens a confirmation in place of the panel" as Paolo Tan on APP-1022.
- [x] 2.2 Walk "Escape closes only the confirmation" from 2.1.
- [x] 2.3 Walk "Approve opens a confirmation in place of the decision panel" as Rina Aquino.
- [x] 2.4 Walk "Confirmed action closes both" from 2.3.
- [x] 2.5 Walk "Refused action keeps the panel": as Rina Aquino, open the same recommended case in two tabs, approve it in the first, then confirm Approve in the second; the API refuses with 409 and the second tab shows the panel again with the error banner.
