# Tasks

Test levels (D8 of `revamp-ui`, kept): the pure match function gets unit tests; behavior that only exists in the rendered page is walked in the back office on :3100 as the named role and recorded in `docs/ai-evidence-log.md`.

## 1. Contracts and primitives

- [x] 1.1 `packages/ui/package.json`: add `cmdk` and `@radix-ui/react-popover`; `pnpm install` succeeds and `pnpm-lock.yaml` updates (D1)
- [x] 1.2 `packages/ui/src/components/ui/popover.tsx` and `command.tsx`: shadcn primitives copied in, matching the style of the existing primitives; `pnpm --filter @whitebank/ui lint` passes (ESLint and tsc) (D1)
- [x] 1.3 `packages/ui/src/ui.tsx`: `ComboboxProps` type and the option shape (`[value, label]` plus the item the filter reads) per D3; `pnpm --filter @whitebank/ui lint` passes

## 2. Implementation

- [x] 2.0 `packages/ui/src/format.ts`: export `matchesCustomer(applicant, query)` per D2 (word match on last, first, middle name, Customer ID, CIF; case, space and accent insensitive; empty query matches all)
- [x] 2.1 `packages/ui/src/ui.tsx`: `Combobox` facade export per D1, D3, D5 (`shouldFilter={false}`, `filter` prop, `emptyText`, search resets on close, `disabled` blocks opening, `invalid` sets `aria-invalid`); `pnpm --filter @whitebank/ui lint` passes
- [x] 2.2 `packages/ui/src/wb.css`: trigger looks like `SelectTrigger` and the list like `SelectContent` in light and dark themes; checked in the walk (3.x)
- [x] 2.3 `apps/backoffice/components/ApplicationForm.tsx`: the "Existing customer" field uses `Combobox` with `byLastName` options, `listName · demoLabel` labels, `matchesCustomer` filter, search placeholder "Search name, Customer ID or CIF", same `Controller` wiring and `disabled={!!draft}` (D4); `pnpm --filter @whitebank/backoffice lint` passes (no raw `input`, ADR-003 R5)

## 3. Tests and walks

- [x] 3.1 `packages/ui/src/format.spec.ts`: unit tests for "Search by name" ("garc" matches only Lito Garcia among the seeded customers), "Search by Customer ID or CIF" ("cust-005" and "0046612"), "Search ignores case, spaces and accents" ("  SANTOS ", "maria villanueva", the accented query "sántos", and a synthetic option "Peña" found by "pena"), and "No customer matches" ("zzz" matches none, empty query matches all); `pnpm --filter @whitebank/ui test` passes
- [x] 3.2 Walk "Choose a customer" and "Search by name" as Paolo on :3100 (list sorted by last name with demo outcomes; picking Garcia loads his record)
- [x] 3.3 Walk "Search by Customer ID or CIF" and "Search ignores case, spaces and accents" as Paolo
- [x] 3.4 Walk "No customer matches" as Paolo (empty message with the text, previous choice kept, clearing shows all) and confirm in the network panel that typing sends no request
- [x] 3.5 Walk "Pick by keyboard" as Paolo (focus lands in the search box, arrows, Enter picks, Escape keeps the previous choice and returns focus to the field)
- [x] 3.6 Walk "Searching for a customer with an open application" and "Customer already has an open application" as Paolo (search "dizon", pick Ana Dizon by Enter; the dialog opens with "Open <her application number>" and the Enter does not press a dialog button)
- [x] 3.7 Walk "Customer locked on a saved draft" as Paolo: save a draft first (or open a seeded draft), reopen it, and check the field is locked
- [x] 3.8 Walk "Approver cannot reach the customer search" as Rina on the new application address
- [x] 3.9 Walk "Search text over 100 characters" as Paolo (paste 120 characters; the box keeps 100 and shows "No customer matches")
- [x] 3.10 "No customers to show": check `emptyText` in `apps/backoffice/components/ApplicationForm.tsx` returns it for an empty query; not walkable without an empty core banking list, so record that in `docs/ai-evidence-log.md`

- [x] 3.11 Record in `docs/ai-evidence-log.md` that the screen-only Scenarios ("Pick by keyboard", "Searching for a customer with an open application", "Customer locked on a saved draft", "Approver cannot reach the customer search", "Search text over 100 characters", "No customers to show") are covered by walks, not automated tests, per D8 of `revamp-ui` (Andrei's decision after `/spec-review`, 29 Nov)

## 4. Docs

- [x] 4.1 `docs/design-notes.md` Staff UI paragraph: the customer list on the new application form is a searchable combobox (client-side, no API call), and why shadcn Combobox
- [x] 4.2 `docs/ai-evidence-log.md`: new entry with what the AI did, Andrei's decisions (shadcn Combobox over hand-built, new change), the walk results and what was not walked
- [x] 4.3 `README.md`: no change expected (no new role, user or screen); confirm and say so in the change summary

## Workflow follow-up

- `/spec-review searchable-customer-picker`, `/code-review`, `/wb-done`, then `/opsx:archive`.
