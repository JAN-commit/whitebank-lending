# Proposal

F2 (referral review and approval actions, docs/build-plan.md) and staff screens (spec staff-screen-feedback, requirement "Confirmation opens over the action panel"): record what PR #10 (commit a4a27c6, `fix: hide the action panel while its confirmation is open`) changed, so the spec, the design notes and the code agree again.

## Why

PR #10 changed the panel dialog so that while a confirmation opened from inside it is showing, the panel and its backdrop are hidden (opacity 0, no pointer events) instead of staying visible behind the confirmation. The two dialogs used to overlap and looked broken. The fix went in without an OpenSpec change, so `openspec/specs/staff-screen-feedback/spec.md` still says "the panel stays open behind it", which the code no longer does (AGENTS.md: if code and spec disagree, stop and flag).

## What Changes

- The requirement says the panel is hidden while its confirmation is open but stays mounted, so what was typed is kept, and shows again when the confirmation closes without success.
- Scenarios "Request documents opens a confirmation on top", "Escape closes only the confirmation", "Approve opens a confirmation over the decision panel" and "Refused action keeps the panel" are reworded to match. "Confirmed action closes both" is unchanged.
- Option not taken (John): keep both dialogs visible and offset the confirmation; rejected because the overlap was the reported problem.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `staff-screen-feedback`: requirement "Confirmation opens over the action panel" (renamed "Confirmation replaces the action panel while open").

## Impact

- No code change: `packages/ui/src/ui.tsx` (`PanelDialog`, `ConfirmDialog`) and `packages/ui/src/components/ui/dialog.tsx` already do this since a4a27c6.
- Docs: `docs/design-notes.md` section 7 (Staff UI), `CHANGELOG.md` Unreleased, `docs/ai-evidence-log.md` (new entry).
- Out of scope: any other dialog behavior, the result modal, confirmations not opened from a panel.
