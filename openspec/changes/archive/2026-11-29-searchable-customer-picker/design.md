# Design: searchable-customer-picker

## Context

See proposal.md for why. Today the customer field in `ApplicationForm.tsx` is the facade `Select` (Radix Select) fed by `byLastName(applicants)`, each option labelled `listName(a) · demoLabel(...)`. Radix Select has typeahead on the first letters only and no text box. The facade (ADR-003 R5) is the only way apps get primitives; `react/forbid-elements` blocks raw `input` in apps. The 16 synthetic customers are already loaded in the browser from `/catalog/applicants`.

## Goals / Non-Goals

**Goals:** a reusable `Combobox` in the facade with the same look as `Select`; matching that is a pure, unit tested function; no change to what happens after a customer is picked.

**Non-Goals:** replacing other `Select`s; server-side search; fuzzy or ranked matching.

## Decisions

**D1. shadcn Combobox (Popover + Command), chosen by Andrei (29 Nov).** Copy the shadcn `popover.tsx` and `command.tsx` primitives into `packages/ui/src/components/ui/` (adds `@radix-ui/react-popover` and `cmdk`). The facade `Combobox({ value, onValueChange, options, placeholder, searchPlaceholder, emptyText, filter, disabled, invalid, 'aria-label' })` renders a trigger button styled like `SelectTrigger`, and a popover with a search input and a list. cmdk gives the listbox roles, `aria-activedescendant`, arrow keys and Enter; Radix Popover gives focus move into the popover, Escape and focus return to the trigger.
Not chosen: a hand-built input plus listbox (no new dependencies, but we would own the keyboard and ARIA behavior and its tests); a search input inside Radix Select content (Select's typeahead takes the keystrokes); a native `datalist` (no demo outcome label, looks different per browser).

**D2. Our filter, not cmdk's.** cmdk ranks with its own fuzzy scorer by default, which reorders results and matches loose letters ("grc" finds Garcia). The spec asks for word matching in last name order, so `Combobox` passes `shouldFilter={false}` and filters `options` with a `filter(option, query)` prop. For customers that is `matchesCustomer(applicant, query)` in `packages/ui/src/format.ts`: normalize both sides (lower case, trim, collapse spaces, strip accents with `normalize('NFD')`), split the query into words, and require every word to appear in the joined last, first and middle name, `ref` or `cif`. An empty query matches everyone. Being pure, it is unit tested in `format.spec.ts`.

**D3. Option shape.** Options stay `[value, label]` pairs like `Select`, plus the item the filter reads, so the form keeps `byLastName` for order and `listName`/`demoLabel` for the label. Filtering keeps the input order, so matches stay in last name order without re-sorting.

**D4. Same form wiring.** The `Controller` keeps `field.onChange(v); chooseCustomer(v)`, so the details panel, step 2 defaults and the open application dialog are unchanged. `disabled={!!draft}` keeps the field locked on a draft (the popover cannot open). `chooseCustomer` already opens the conflict dialog after the list closes, so the Enter that picks cannot press a dialog button; the walk checks this still holds with the popover.

**D5. Empty state.** `emptyText(query)` renders "No customer matches "<query>"" inside the list (cmdk `Command.Empty`). The search text resets when the popover closes.

**D6. Extras found in spec review.** The search box keeps 100 characters (the same cap as the case list `SearchInput`), and an empty customer list with nothing typed says "No customers to show" instead of `No customer matches ""`. Both are now in the spec delta.

**D7. Test levels (Andrei, after `/spec-review`, 29 Nov).** Matching is unit tested. Scenarios that exist only on screen (keyboard, the open application dialog, the draft lock, the approver note, the 100-character cap, the empty list) are walked and logged, per D8 of `revamp-ui`; the repo has no DOM test library. Not chosen: adding jsdom and Testing Library for component tests now (stronger, but a repo-wide test setup outside this change's scope).

## Risks / Trade-offs

- [Two new dependencies in `packages/ui`] → both are the ones shadcn itself uses for its Combobox; pinned by the lockfile. Andrei accepted this for built-in keyboard and ARIA.
- [cmdk and Radix Popover inside the stepper card could clip or sit under a dialog] → popover portals to `body` like `SelectContent`; walk checks it in light and dark themes.
- [Keyboard and screen reader behavior is not unit tested] → walked in the app as Paolo (D8 of `revamp-ui`: rendered-only behavior is walked and recorded in `docs/ai-evidence-log.md`).
- [Install needs network] → `pnpm install` once at apply; if it fails, stop and report rather than hand-vendoring the packages.

## Migration Plan

No data or API migration. Rollback is reverting the commit (the form goes back to `Select`).
