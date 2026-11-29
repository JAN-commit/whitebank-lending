# Tasks

Test levels (D8 of `revamp-ui`, kept): pure rules get unit tests next to the code (`packages/ui/src/*.spec.ts`, `apps/*/lib/*.test.ts`); behavior that only exists in the rendered page is walked in the app on :3100 and :3102, as the named role, and recorded in `docs/ai-evidence-log.md`. Test and lint suites run only with Andrei's OK (`pnpm turbo test --force`, `pnpm lint`).

## 1. Types and pure helpers (contracts first)

- [x] 1.1 `packages/ui/src/theme.ts`: `Theme` type, `resolveTheme(stored, prefersDark)`, `readStoredTheme()` and `storeTheme(theme)` (both wrapped in try/catch), the `THEME_KEY` and the inline head script text; export `./theme` from `packages/ui/package.json`
- [x] 1.2 `signInRedirect(hadSession)` in `packages/ui/src/sign-in.ts` (D6)
- [x] 1.3 `primaryActionFor(role)` in `apps/backoffice/lib/home.ts` (D6)
- [x] 1.4 `canOpenStep(target, current)` in `packages/ui/src/schemas/application.ts` (D6)
- [x] 1.5 `serviceSummary(modes)` in `apps/admin/lib/` (D6)

## 2. Tokens, fonts and dark mode

- [x] 2.1 Rewrite the tokens section of `packages/ui/src/wb.css` per D2 to D4 (light in `:root`, dark under `[data-theme=dark]` and `prefers-color-scheme: dark` guarded by `:root:not([data-theme=light])`), remove the navy and gold palette, map the shadcn theme variables onto the tokens, focus ring per D2, motion 250 ms or less and off under reduced motion
- [x] 2.2 Restyle every section of `wb.css` (shell, page header, cards, lists, badges per D3, forms, states and dialogs, case screen, stepper, sign-in, landing) on the new tokens; no raw hex outside the tokens section
- [x] 2.3 Inter and JetBrains Mono in the back office and admin layouts; the head theme script and `suppressHydrationWarning` on `<html>`; `apps/web` layout sets `data-theme="light"`
- [x] 2.4 `ThemeToggle` in the `ui.tsx` facade (SVG sun and moon icons, accessible name "Switch to dark theme" or "Switch to light theme", 44 px); placed in the shell top bar (`app-shell.tsx`) and the sign-in top bar (`login-screen.tsx`)

## 3. Shell, navigation and page header

- [x] 3.1 Shell: light sidebar on `--surface` with the accent-soft active item and `aria-current="page"`, counts as neutral badges, top bar with breadcrumb, theme toggle and user chip; menu button under 1024 px that closes on Escape and returns focus
- [x] 3.2 Page header: one title, optional description, one primary action slot, quieter secondary actions; apply on every back office and admin screen; Home uses `primaryActionFor(role)`
- [x] 3.3 44 px targets under 820 px for shell, header and list toolbar controls; visible focus on every interactive element

## 4. Lists

- [x] 4.1 (CSS only; whole-row links, Enter and the states came from `revamp-ui`) `CaseList` table: sticky header inside the card, amount right-aligned in tabular mono, labelled stage badges, rows as links (whole row, Enter opens), 44 px rows; phone cards restyled
- [x] 4.2 Loading (skeleton rows), empty (title, one line, action where the role has one), error (problem text and Retry) states on applications, work queues, approvals, booking, disbursements, booking exceptions and SLA watch

## 5. Case page and stepper

- [x] 5.1 Case header: compact sticky header at 1024 px and wider (name, status, SLA, actions), facts row hidden while stuck; tabs, cards and banners restyled; dialogs restyled
- [x] 5.2 Stepper: step indicator buttons for done and current steps using `canOpenStep`; later steps rendered as plain items; action bar restyled; disabled and busy state on Submit and Save draft kept (no double submit)

## 6. Admin console and sign-in

- [x] 6.1 Simulators screen: summary banner from `serviceSummary`, "Set all to normal" (existing mode endpoint per non-normal service, one toast, problem text on failure, modes as the API reports), cards restyled with the segmented mode control at 44 px
- [x] 6.2 Sign-in screens restyled with the top bar theme toggle and the D8 background (faint dot grid and soft indigo wash, light and dark); `api.ts` uses `signInRedirect(hadSession)` on `401`

## 7. Unit tests (one per Scenario with logic)

- [x] 7.1 `packages/ui/src/theme.spec.ts`: Scenarios "Device in dark mode", "Stored choice wins", "Unknown stored value" (`resolveTheme`), "Storage blocked" (`storeTheme` and `readStoredTheme` with a throwing storage)
- [x] 7.2 `packages/ui/src/tokens.spec.ts`: Scenario "Token contrast": parse the light and dark token blocks of `wb.css` and assert every text and background pair in D2, every badge pair in D3, control outlines and focus at their ratios
- [x] 7.3 `packages/ui/src/sign-in.spec.ts`: Scenarios "Back after sign-out" and "Expired session still explained" (`signInRedirect`)
- [x] 7.4 `apps/backoffice/lib/home.test.ts`: Scenarios "Loan officer Home action", "Approver Home action" and "Loan operations Home action" (`primaryActionFor`)
- [x] 7.5 `packages/ui/src/schemas/schemas.spec.ts`: Scenarios "Back to Customer from Preview" (done step opens) and "Later step is not a shortcut" (`canOpenStep`)
- [x] 7.6 `apps/admin/lib/summary.test.ts`: Scenarios "One service in outage", "All normal" and "Set all to normal" (which services the button changes) (`serviceSummary`)

## 8. Walks, screenshots and checks

- [x] 8.1 (29 Nov, scripted with a local walk script on :3100 and :3102, light and dark, as Paolo, Rina, Miguel, Marco and Ella, at 1440, 768 and 375 px: every listed Scenario PASS except as noted; console errors only the expected 401 of "Expired session still explained" and the aborted call of "Change fails"; "Open a case by keyboard" failed once on a list still loading, passed after waiting for the list; "Escape goes back to the form" re-checked after the ConfirmDialog lint fix (form back, nothing sent); "Actions in view on a long tab" walked after adding one synthetic case for Rina (APP-1024, Liza Navarro, submitted and recommended through the API as Paolo): at 1440 by 560 px, scrolled 319 px to the bureau card, the name, "Awaiting approval" and "Review and decide" stayed in view, light and dark) Walk on :3100 and :3102 as Paolo, Rina, Miguel, Marco and Ella, in light and dark, at 1440, 768 and 375 px, with the console checked for errors and scroll width equal to window width: Scenarios "Switch to dark", "Storage blocked" (storage blocked in the browser), "Admin console toggle", "Status in dark mode", "Reduced motion", "Applications screen for a loan officer", "Applications screen for an approver", "Long list keeps its header", "Open a case by keyboard", "Current page marked", "Close the menu with Escape", "Phone targets", "Focus is visible", "One service in outage", "Set all to normal", "All normal", "Change fails", "Loan officer Home action", "Approver Home action", "Loan operations Home action", "Actions in view on a long tab", "Compact header with no action", "Phone keeps the normal header", "Back to Customer from Preview", "Later step is not a shortcut", "Back after sign-out", "Expired session still explained", "Device in dark mode", "Stored choice wins"
- [x] 8.2 AFTER screenshots with the BEFORE names locally (not kept in the repo), light and dark (`<screen>-<width>.png` and `<screen>-<width>-dark.png`)
- [x] 8.3 A test per package that fails on raw hex colors in its own `.tsx` files: `packages/ui/src/tokens.spec.ts` (ui), `apps/backoffice/lib/no-hex.test.ts`, `apps/admin/lib/no-hex.test.ts`
- [x] 8.4 (29 Nov, with Andrei's OK: `pnpm turbo test --force` 18/18 tasks, 391 tests; `pnpm lint` 18/18, 0 errors, after fixing two pre-existing react-hooks errors in `ConfirmDialog` (context value mutated; now a `setCancel` callback) and clearing stale generated `.next/types` of removed pages, as in E42) With Andrei's OK: `pnpm turbo test --force` and `pnpm lint` pass

## 9. Docs

- [x] 9.1 (README and design notes done 29 Nov; build-plan line updated 29 Nov with Andrei's OK) Propose to Andrei the `docs/build-plan.md` look line (section 10 "Implementation status", "WhiteBank design tokens, dark sidebar shell") and update it only with his OK; README (theme toggle, screens), `docs/design-notes.md` UI section (tokens, themes, deferrals)
- [x] 9.2 (E48) New `E<n>` entry in `docs/ai-evidence-log.md`: what the AI did, what Andrei decided (option A, scope, Step 0 calls), what was corrected, what was not verified
