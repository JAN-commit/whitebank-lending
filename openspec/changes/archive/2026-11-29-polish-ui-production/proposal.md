F1, F2 and the failure case (docs/build-plan.md), staff screens: production-grade polish of the back office and admin console, with light and dark themes.

## Why

The staff apps work, but the navy and gold look has no dark mode, and some flows cost clicks: no compact header on a long case, no way back to a finished step, an admin console that hides which services are down, and a "session ended" note after a deliberate sign-out. The screens should read like a calm fintech ops tool in both themes.

## What Changes

- New design system (D1 to D4, Andrei's pick): neutral grays, indigo accent, Inter and JetBrains Mono, status colors per case state, 4.5:1 in both themes.
- Light and dark themes: system default, a remembered toggle in the shell and on sign-in.
- Every screen: one title and one primary action, quieter secondary actions, loading, empty, error and success states, visible focus, 44 px touch targets, reduced motion respected.
- Lists: sticky table header, money right-aligned in tabular numbers, keyboard Enter opens the case.
- Navigation: current page marked, the narrow-screen menu closes with Escape and returns focus.
- Home: one role-based primary action.
- Case page: a compact header that stays in view while scrolling.
- Stepper: a finished step can be reopened from the step indicator.
- Admin console: a service summary and "Set all to normal".
- Sign-in: no "session ended" note after a deliberate sign-out.

## Capabilities

### New Capabilities
- `ui-theme`: light and dark themes, the toggle, contrast and motion.
- `staff-screen-layout`: page header, case tables, navigation, touch and focus, admin console summary.

### Modified Capabilities
- `staff-home`, `case-detail-layout`, `assisted-application-stepper`, `staff-sign-in`: one ADDED Requirement each. No existing Requirement or Scenario changes.

## Impact

- `packages/ui/src/`: `wb.css` tokens and classes, new `theme.ts` and `ThemeToggle`, `app-shell.tsx`, `login-screen.tsx`, `ui.tsx` facade, `api.ts` and `sign-in.ts` (redirect reason), `schemas/application.ts` (step jump), shadcn primitives' theme.
- `apps/backoffice/`: layout (theme script, fonts), screens, `components/`, `lib/home.ts` (home action).
- `apps/admin/`: layout, simulators screen, `lib/` (service summary).
- `apps/web/`: shares tokens, stays light.
- Tests next to the code; before and after screenshots (local, not in the repo); README, design notes, evidence log.

## Out of scope

- API, roles, authority limits, maker-checker, money handling, decision and booking logic: unchanged, still enforced in the API (UI hiding stays cosmetic).
- The customer landing page design, a browser test runner, new screens or reports.
