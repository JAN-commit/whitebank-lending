## Context

`revamp-ui` (archived 29 Nov) gave the staff apps one stylesheet (`packages/ui/src/wb.css`, design D15 there), a shadcn facade (`ui.tsx`, ADR-003 R5), tabs, a stepper, search and phone cards. This change keeps that structure and replaces the look, adds dark mode, and makes the smaller flow fixes listed in the proposal. BEFORE screenshots (1440 and 375 px) were taken locally and are not kept in the repo. The prototype's tokens (warm ink, amber gold, Manrope) were read from the challenge prototype and used as the reference for density and screen structure, not for color.

## Goals / Non-Goals

**Goals:** a calm fintech ops look (neutral grays, one accent, dense tables, clear badges); light and dark themes from tokens only; contrast 4.5:1 for text in both themes, 3:1 for control borders and focus; every new Scenario tested (unit test where there is logic, walk where it is only rendering, D8 of `revamp-ui`).

**Non-Goals:** any API, role, money, decision or booking change; the customer landing page design; a browser test runner.

## Decisions

**D1. Accent and type: indigo, Inter, JetBrains Mono (Andrei's pick, option A).**
- Accent `#4F46E5` light (white text 6.29:1), `#818CF8` dark (dark text 6.52:1). Inter 400/500/600 for text, JetBrains Mono 400/500 for money, references and codes, with tabular numbers.
- Not chosen: B amber gold + Manrope (closest to the prototype, but gold sits next to the amber "Referred" badge, so referred would have to move to blue); C teal + IBM Plex (smallest change, but teal reads like the green "Approved"). Option A is the most neutral for a dense ops tool and leaves amber, green and red free to mean status.

**D2. Tokens (light / dark).** All colors are CSS variables in `wb.css`; components never use raw hex (checked by a test, task 8.3).

| Token | Light | Dark | Use |
|---|---|---|---|
| `--page` | `#FAFAFA` | `#0B0D12` | page background |
| `--surface` | `#FFFFFF` | `#12151C` | cards, tables, dialogs |
| `--sunken` | `#F4F4F5` | `#181C25` | table header, inputs at rest, chips |
| `--text-strong` | `#18181B` | `#F4F4F5` | titles, values |
| `--text` | `#3F3F46` | `#D4D4D8` | body |
| `--muted` | `#6B6B74` | `#A1A1AA` | labels, helper text |
| `--border` | `#E4E4E7` | `#262B36` | dividers (decorative) |
| `--border-ctl` | `#8A8A93` | `#71717A` | input and button outlines |
| `--accent` / `--on-accent` | `#4F46E5` / `#FFFFFF` | `#818CF8` / `#0B0D12` | primary button, focus, active nav |
| `--accent-text` | `#4338CA` | `#A5B4FC` | links |
| `--accent-soft` | `#EEF2FF` | `#1E1B4B` | active nav background, selection |

Contrast (text on page / surface / sunken): strong 16.97 / 17.72 / 16.12 light, 17.68 / 16.62 / 15.51 dark; body 10.01 / 10.44 / 9.5 light, 13.15 / 12.36 / 11.54 dark; muted 5.05 / 5.28 / 4.8 light, 7.58 / 7.13 / 6.65 dark; link 7.57 / 7.9 / 7.19 light, 9.75 / 9.16 / 8.55 dark. Control borders 3.42 light, 3.78 dark (3:1 needed). Focus ring is the accent, 2 px with a 2 px offset (6.29 / 6.12 on surface).

**D3. Status colors for every case state.** Badges always show the text label (color is never the only signal). Tone per state (`STATUS_META` keeps the labels):

| Tone | States | Light bg / text (ratio) | Dark bg / text (ratio) |
|---|---|---|---|
| gray | Draft | `#F4F4F5` / `#3F3F46` (9.5) | `#27272A` / `#D4D4D8` (10.08) |
| blue | Submitted, Ready for booking | `#EFF6FF` / `#1D4ED8` (6.16) | `#172554` / `#93C5FD` (8.15) |
| amber | Pending manual review, Referred, Waiting for borrower documents, Booked (payout pending) | `#FFFBEB` / `#B45309` (4.84) | `#451A03` / `#FCD34D` (10.39) |
| green | Approved, Booked and disbursed | `#F0FDF4` / `#15803D` (4.79) | `#052E16` / `#86EFAC` (10.62) |
| red | Declined, Booking failed (retry) | `#FEF2F2` / `#B91C1C` (5.91) | `#450A0A` / `#FCA5A5` (8.51) |
| violet | Awaiting approval, Booking: awaiting checker | `#FAF5FF` / `#7E22CE` (6.51) | `#3B0764` / `#D8B4FE` (8.48) |

Violet is purple (`#7E22CE`), not the indigo accent, so a status badge never looks like a button.

**D4. Scale.** Spacing 4, 8, 12, 16, 20, 24, 32, 40 px (`--sp-1` to `--sp-10`, unchanged names). Radii 6 (controls), 8 (cards), 12 (dialogs). Shadows: none on cards in dark (borders carry the edge), `0 1px 2px` light; dialogs `0 16px 40px -12px`. Type scale 12 / 13 / 14 (body) / 16 / 20 / 24 px, weights 400, 500, 600; nothing under 12 px. Line height 1.5 body, 1.25 titles. Touch targets 44 px at widths under 820 px; dense table rows stay 44 px or taller at every width.

**D5. Theme mechanics.** `data-theme="light|dark"` on `<html>`. Without a stored choice the CSS follows `prefers-color-scheme` (`:root:not([data-theme=light])` inside the media query). A tiny inline script in each staff app's `<head>` reads the stored choice (try/catch) and sets the attribute before paint, so there is no flash. The toggle (shell top bar and sign-in top bar) cycles Light and Dark and stores `wb-theme`; a pure `theme.ts` (`resolveTheme`, `readStoredTheme`, `storeTheme`) is unit tested, including storage that throws. The shadcn theme variables map onto the same tokens, so primitives follow. `apps/web` sets `data-theme="light"` and has no toggle (landing out of scope).
- Not chosen: `next-themes` (a new dependency for one attribute and one key), and a three-way Light / Dark / System toggle (more states to test; clearing the stored value is not needed for the demo).

**D6. Flow fixes.**
- Sign-out: `api.ts` adds `?reason=expired` only when a session was stored and the API then refused it; with no stored session it goes to `/login` with no reason. Pure `signInRedirect(hadSession)` in `sign-in.ts`, unit tested.
- Home primary action: pure `primaryActionFor(role)` in `apps/backoffice/lib/home.ts` (capturing roles: New application; approver: Approvals; loan ops: Booking).
- Stepper: the step indicator buttons open a step that is done or current; later steps are not buttons. Pure `canOpenStep(target, current)` in `schemas/application.ts`. Values stay because the form is one instance (D12 of `revamp-ui`).
- Case header: on screens 1024 px and wider the header sticks under the top bar in a compact form (name, status, SLA, actions); the facts row hides while stuck.
- Admin console: pure `serviceSummary(modes)` in `apps/admin/lib/`; "Set all to normal" calls the existing per-service mode endpoint for each service not in Normal, then shows one outcome toast; a failed call leaves the shown mode as the API reports it.

**D7. Lists.** Table header `position: sticky` inside the list card; amount column right-aligned with tabular numbers; rows are links (whole row clickable, Enter opens). Phone cards (under 820 px) stay as specified in `case-list-search`.

**D8. Sign-in background (Andrei's pick, 29 Nov).** A faint dot grid (accent at low alpha, 20 px pitch) under a soft radial indigo wash centered behind the card, drawn with CSS gradients from the tokens, so it follows the theme and needs no image. The card stays on `--surface`, so form text keeps the D2 ratios. Not chosen: a split layout with a brand panel (more layout to keep usable at 375 px).

**D9. Changes made during apply (recorded, not silent).**
- Labels, table headers and sidebar group names are sentence case, not uppercase: calmer and easier to read in a dense table.
- The case table scrolls inside its card, so the sticky header (D7) works without clipping wide tables at 820 to 1280 px.
- Extra tokens inside the token blocks: `--accent-hover`, `--shadow-card`, `--shadow-pop`, `--shadow-lg`, `--overlay`; a second `:root` block holds derived mixes and non-color tokens.
- The simulator mode segment uses ghost buttons with a pressed state, so the admin cards show no primary button (one primary per screen); the mode box is neutral (`--sunken`), not blue.
- `apps/web` also loads Inter and JetBrains Mono, because the shared CSS no longer names IBM Plex and the landing would fall back to system fonts.
- A failed "Set all to normal" shows the problem banner only (one message), not also an error toast.
- Opening the narrow-screen menu moves focus to its first link, and the page content is `inert` while it is open (the top bar stays reachable, so Escape can return focus to the menu button).
- After a failed "Set all to normal" the screen reads the modes from the API again, so it shows them as the API reports.
- Code review fixes (29 Nov): `ConfirmDialog` keeps `busy` and `onCancel` in a ref so a parent re-render never pulls focus back to Confirm; compact action dialogs stay open on failure with the problem text (closed only on success, error cleared on reopen); the recommendation sentence uses the label map, not the raw code; each simulator mode group is named after its service.
- The raw `<button>` in the simulators screen (the reason CI lint failed on main) is now the facade `Button` (ADR-003 R5).

## Risks / Trade-offs

- [The whole look changes two days before the deadline] -> one stylesheet and the facade keep the change mostly in CSS; BEFORE and AFTER screenshots and a walk per role catch regressions.
- [Dark mode misses a hard-coded color] -> the no-raw-hex test (task 8.3) and an AFTER screenshot of every screen in dark.
- [Google Fonts unavailable offline] -> system font fallback in the stack.
- [`apps/web` shares the tokens] -> forced light; its look changes only through the shared palette.
