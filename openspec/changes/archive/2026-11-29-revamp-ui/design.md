# Design

## Context

See proposal.md for why. Today:
- `packages/ui/src/wb.css` holds hand-written tokens (ink and gold, Manrope and Bricolage Grotesque). shadcn primitives in `components/ui/` read Tailwind theme variables.
- `login-screen.tsx` lists `/auth/demo-users` and signs in with the seeded password in one click.
- `ActionPanel.tsx` (backoffice) decides per role and status inline. It deliberately shows "Approve (will be blocked)" and "Try to confirm anyway" so a reviewer can watch the API refuse.
- `apps/backoffice/lib/booking.ts` (`confirmBlock`) and `lib/nav.ts` (`navFor`) already hold pure rules with unit tests.
- The session carries `role`, `authorityLimitCentavos` and `id`. Case detail returns `recommendations[]` with `officerId` (spread from the entity, missing from the UI type) and `booking.preparedById`.
- `api.ts` already clears the session and goes to `/login` on any `401` outside sign-in.
- The tokens expire after 8 hours (`app.module.ts`). Sign-in is rate limited (`THROTTLE_LOGIN_LIMIT`, spec `api-rate-limiting`).

## Goals / Non-Goals

**Goals:** one visual system in all three apps; one pure permission module; every scenario in the new specs covered by a unit or e2e test where it has logic to test, and walked in the app where it is UI only (D8).

**Non-Goals:** guard, token or rule changes, and any API or data change beyond the `q` filter (D13) and the applicant name parts (task 9.7); browser (Playwright) tests; dark mode; deploying `apps/web`.

## Decisions

**D1. Design direction A, Navy and Gold (John's choice).** Navy `#0F172A`, blue `#1E3A8A`, gold `#A16207` accent, page `#F8FAFC`, border `#E2E8F0`, destructive `#DC2626`. IBM Plex Sans for the UI and IBM Plex Mono for money and references (tabular figures). Swiss and minimal, dense spacing, motion of 150 to 250 ms only on state changes, and none under `prefers-reduced-motion`.
- The tokens live once in `wb.css` as CSS variables that are also mapped to the shadcn theme variables, so primitives and hand-written classes agree.
- Not chosen: B, Slate and Teal (Lexend and Source Sans 3). It is more modern but less "bank", and it is a bigger visual jump from today. Also not chosen: the skill's top match (gold and violet on dark). It breaks the skill's own "no purple gradients" rule and is hard to read in dense tables.

**D2. One pure permission module, `packages/ui/src/can.ts`.**
- `can(user, action, detail)` returns `{ show: boolean; note?: string; reason?: 'role' | 'status' | 'maker' | 'limit' }`. `screensFor(role)` returns the screens a role may open.
- The order mirrors the API: role, then status, then maker-checker, then the limit. The API order is in `review.service.ts` and `booking.service.ts` design D4.
- `confirmBlock` moves into it, and `navFor` filters its items through `screensFor`. That gives one place, unit tested with Vitest.
- No React inside it, so it stays testable and cannot drift per screen.
- Alternative not taken: a `<Can>` wrapper component per screen. It is still per-screen logic and harder to test.

**D3. Over-limit hides approve, decline and return (John's decision, stricter than the API).**
- The API refuses only `APPROVE` above the limit (`review.service.ts`, spec `referral-approval` "Approval within authority limit"). Decline and return still go through when called directly.
- John chose to make over-limit cases read-only in the UI, so the whole decision goes to a higher approver.
- The difference is recorded in `docs/design-notes.md` section 5. The API is not changed.
- Not chosen: hiding approve only, which would match the API exactly.

**D4. Demo affordances that showed the API refusing are removed.**
- "Approve (will be blocked)" and "Try to confirm anyway" go. The brief says a button the user can never press must not be shown.
- The API gate stays proven by the e2e tests named after the permission-aware-actions scenarios, and by `curl` in the walkthrough.
- "Send a second booking request" on a disbursed case stays. The API accepts it and replays the same loan, so it is a usable action, not a blocked one.

**D5. Sign-in.**
- A Zod schema `signInSchema` (email format, password required) goes in `packages/ui/src/schemas/`, used through `useZodForm` (ADR-003 R6).
- Any `401` from `/auth/login` shows the fixed text "Email or password is incorrect". A `429` shows "Too many attempts. Try again in N seconds." from `retryAfterSeconds`, keeping the `api-rate-limiting` rule "Staff see a plain message when limited" (John chose the real wait over the brief's fixed "in a minute", which is only the fallback). The server text is not shown for a `401`.
- `api.ts` adds `?reason=expired` to its existing `401` redirect, and the sign-in screen reads that to show the timeout message. There is no change to tokens or `AuthGuard`.
- The demo users list opens in the shared `ViewDialog` from a "Demo users" button, not an inline collapsible. John chose this on 28 Nov. Choosing a user fills the form and closes the dialog.
- The demo hint renders when `process.env.NODE_ENV !== 'production'` or `NEXT_PUBLIC_SHOW_DEMO_USERS === 'true'`. `render.yaml` and the Dockerfiles set the flag for the challenge dev deployment, so reviewers can still sign in. A real production build leaves it unset.
- Sign-in still uses `/auth/demo-users` for the hint only.

**D6. New primitives behind the facade (ADR-003 R5).**
- `alert-dialog.tsx` and `skeleton.tsx` (shadcn, Radix `@radix-ui/react-alert-dialog`) and `sonner.tsx` (the `sonner` package) are added under `components/ui/`.
- `ui.tsx` exports `ConfirmDialog` (rebuilt on AlertDialog, same props plus `summary`), `Toaster`, `toast`, `Skeleton`, `EmptyState`, `ErrorState` and `PageHeader`.
- Apps never import the primitives directly. The existing lint rule blocks raw controls (spec `staff-form-validation`).

**D7. Landing page in `apps/web` (John amends ADR-002 R1).**
- ADR-002 R1 says `apps/web` is an empty shell. John chose to amend it: `apps/web` may hold a static public landing page with no form, no session and no API call; borrower self-service stays deferred. Not chosen: dropping the landing page from this change.
- A static server component that imports `@whitebank/ui/wb.css` tokens and `Button` (ADR-002 R2 allows web -> ui). It has no session and makes no API call.
- The back office sign-in URL comes from `NEXT_PUBLIC_BACKOFFICE_URL` (default `http://localhost:3000`).

**D8. Test level.**
- `can.ts`, `signInSchema`, the sign-in message mapping and the landing content each get Vitest tests. Component behavior (dialog focus, toasts, skeletons) is checked by walking the scenarios in the app.
- The API gates get e2e tests. There are no browser tests in this repo (design notes section 7).

**D9. One landing component, two places (John's decision).**
- The landing markup and copy move from `apps/web/app/` to `packages/ui/src/landing.tsx` (static, no hooks). `apps/web` renders it at `/`.
- The back office renders it at `/` for a signed-out visitor; a signed-in user is sent to `/home`. The sign-in link is relative (`/login`) on the back office and points at `NEXT_PUBLIC_BACKOFFICE_URL` on the customer site.
- The ADR-002 R1 amendment (task 6.0) is widened to say the back office root also shows this page to signed-out visitors.
- Not chosen: landing on :3003 only (John wanted it in front of the staff sign-in).

**D10. Home dashboard from existing data.**
- New `apps/backoffice/app/home/page.tsx`. Counts come from `navCounts` and the next items from `myQueue` (both in `lib/queues.ts`, already tested), sorted by SLA hours left. Shortcuts come from `screensFor(role)` in `can.ts`.
- `LANDING` maps every role to `/home`. The admin console keeps `/simulators`.
- No new API call: it reads the shared case list (`useApps`).

**D11. Case tabs in the URL, next action in the header (revised by Andrei's review, task 9.8).**
- `?tab=overview|decision|documents|booking|history`, read with `useSearchParams` (wrapped in `Suspense`) and changed with `router.replace` so Back works. A pure `tabFor(param, status)` returns the tab to open and the tabs to show (Booking only from `APPROVED` on); an unknown or hidden tab opens Overview. Unit tested.
- Layout: the case header holds the applicant, status and the next action as buttons (`CaseActions`), each opening its form in a `PanelDialog`; a wrapping stage tracker and the status banner follow, with the blocked-action note (`CaseActionNote`) under the banner; the tabs then use the full width. The computation card was removed and the scorecard breakdown opens in a `ViewDialog`.
- Not chosen: the first version, a sticky action column beside the tabs (moved above them below 1100 px). Andrei found it took a third of the width on every tab and left an empty column for users with no action.
- The tabs use the existing shadcn Tabs primitive through the facade `Tabs`.

**D12. Stepper on one form, consents in the modal (John's decision).**
- `ApplicationForm` keeps one react-hook-form instance and one schema. Each step lists its fields; Next calls `trigger(fields)` and moves only when they are valid, so step data survives Back. A pure `stepFields(step)` is unit tested.
- A `Stepper` component (ordered list with the current step marked `aria-current="step"`) is added to the `ui.tsx` facade.
- The three consent checkboxes move from the form into the Submit confirmation. Confirm checks all three (same rule as the submit schema), then saves the draft with the consents and submits. Save draft leaves the three consent fields out of the request; the API's `applyConsents` changes a consent only when it receives `true` or `false`, so consents already recorded stay and no `CONSENT_WITHDRAWN` row is written. The modal opens with the recorded consents ticked; confirming with fewer than three sends nothing, so the modal never withdraws a consent.
- Consent capture is unchanged in the API (LND-INT-006): each consent is stored with its time, and submission is refused without all three. Only where the officer ticks them moves.
- Not chosen: consents as a fourth step (John wanted them at the moment of submitting).

**D13. Search through the API (Andrei's choice), stage filter in the browser.**
- `GET /applications` takes `q`. The service adds one `ILIKE` condition on the application number and the applicant's full, first, middle and last name, inside the same `where` the role already gets, so search can only narrow what a role sees. `%`, `_` and `\` in `q` are escaped so they match literally. `q` is trimmed; blank means absent; over 100 characters is a `400` on `q`.
- The list screens keep the sidebar counts on the shared full list (`useApps`). A search runs its own request through `useCaseSearch(q)`, 300 ms after the last keystroke, and the result replaces the list on that screen only.
- The stage filter works on the list already loaded, because each screen already narrows by status in the browser (for example Booking shows two statuses). `q` and `stage` live in the page address, so a link or Back reopens the same view.
- Not chosen: search only in the browser (no API change). It was simpler, but Andrei asked for an API, and an API search still works once the list is paged.

**D14. Phone lists are cards from the same component.**
- One `CaseList` component renders a table and a card list from the same column data. A CSS container query shows the table when the list itself is at least 820 pixels wide and the cards when it is narrower, so phones, tablets and the half-width lists on Booking all get cards, no screen keeps its own phone markup, and no table scrolls sideways at 768 pixels (found in the walk: a 10-column table at tablet width).
- Not chosen: hiding columns on small screens. It keeps a table, but the applicant name still wraps into three lines at 375 pixels.

**D15. One stylesheet in a fixed order, with tokens for spacing and type.**
- `packages/ui/src/wb.css` is rewritten in this order: tokens, base, shell, page header, cards and grids, tables and case lists, badges, forms, states and dialogs, case screen, stepper, sign-in, landing. Each selector is defined once; rules that were added later to override earlier ones are merged into the first.
- Spacing uses a 4 pixel scale (`--sp-1` 4 px to `--sp-8` 32 px). Text is 12 pixels or larger everywhere (labels were 10.5 to 11.5 px), body 14 px, table cells 14 px.
- Static inline `style` props move into named classes, or Tailwind spacing utilities for one-off margins (Tailwind is already in every app for the shadcn facade); only computed values (a meter width, the score marker) stay inline. Classes no component uses are removed.
- Not chosen: moving every class to Tailwind utilities. It would touch every page for no visible change, close to Demo Day.

**D16. No wasted space (Andrei's follow-up).**
- The content area uses the whole window; the 1440 px cap left a blank strip on wide screens.
- Where a screen had one short thing in a wide card, it gets two columns instead of a narrower card: New application puts the field on the left and what it loads or computes on the right; policy rules flow into as many columns as fit, so a label is never far from its value; History sits beside Review and approval.
- Home's right column gains "Your queue by stage", built from the same `stageOptions` as the list filter, each stage opening Work queues with `?stage=`. Not chosen: more rows in "Next to act on" (the spec caps it at five).
- Vertical space below a short page is left as is: filling it would mean inventing content.

**D17. One dialog at a time, steps sized to their content (Andrei's review).**
- `ConfirmDialog` reads a context that `PanelDialog` provides. Inside a panel it renders, through a portal, into a slot at the top of the panel's body, and CSS (`:has`) hides the form while the slot has content; Escape and a click outside run the confirm's cancel instead of closing the panel. Outside a panel it is the same AlertDialog as before, so no call site changed. Not chosen: closing the panel and then opening the confirm dialog (the form's values and errors would be lost on Cancel).
- A card placed in a panel drops its frame and title (the panel has both), so there is no box in a box.
- New application: the action bar sits right under the step and is sticky, so it stays in view on a long step and never leaves an empty band on a short one; it replaced a bar fixed to the bottom of the window. Customer: select and the customer's identity on the left, core facts on the right, a dashed placeholder until a customer is chosen. Loan request: fields on the left (amount and tenor side by side), a repayment estimate panel on the right that shows no figure while the terms are outside the product limits.

## Risks / Trade-offs

- A large UI diff close to Demo Day could break a working flow (A1). → The tasks keep each screen's API calls unchanged, and the scenarios of `referral-approval`, `loan-booking` and the new specs are walked in the app before `/code-review`.
- The UI is stricter than the API on over-limit decline and return (D3). → It is documented, and an e2e test asserts the API side.
- Removing the "will be blocked" buttons hides the API gate from a live demo. → The e2e tests and a `curl` step in the walkthrough show it instead.
- The demo flag on in the dev deployment exposes seeded test emails and the shared demo password. → They are synthetic, test-only and already documented in the README; it is off in a real production build.
- Consents move into the submit confirmation (D12). If staff tick them without reading, the record is the same as before. -> The modal shows each consent's full text and the version, and the API rules are unchanged.
- The Home screen is built from the full case list, so it is as slow as the queues. -> Same request as the sidebar counts, shared by `useApps`.
- The stylesheet rewrite (D15) touches every screen at once. -> Class names stay the same, and every screen is walked at 375, 768 and 1440 pixels in both staff apps before `/code-review`.
- A search request per pause could load the API. -> 300 ms debounce, one request in flight per screen, and `q` is capped at 100 characters.
- `ActionPanel` is the largest component (ADR-004 R4 warning). → It is split along the panels it already has (draft, review, approval, booking), with no behavior change beyond the specs.

**D18. Admin console root shows the landing page when signed out (Andrei's review, task 9.1).**
- `apps/admin/app/page.tsx` renders the shared `Landing` with sign-in at the admin console's `/login`, and sends a signed-in user to the simulators. ADR-002 R1 is amended for this, as task 6.0 did for the back office root.
- Not chosen: the admin root going straight to sign-in. Andrei wanted both staff apps to open the same way.
