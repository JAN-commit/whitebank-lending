F1 (docs/build-plan.md), assisted application: the customer list on step 1 of the new application stepper becomes searchable, so staff find a customer by typing.

## Why

Andrei asked for a search in the customer list on the new application form (29 Nov 2026): the list is a plain dropdown of every synthetic customer, so picking one means scrolling and reading each row.

## What Changes

- The "Existing customer" field opens a list with a search box on top. Typing filters the list: every word typed must appear in the name (last, first or middle), the Customer ID (for example CUST-007) or the CIF. Matching ignores case, spacing and accents.
- The list stays sorted by last name and keeps each customer's demo outcome label.
- No match shows "No customer matches" with the typed text. Clearing the search shows every customer again.
- Keyboard: the search box takes focus when the list opens; arrow keys move, Enter picks, Escape closes without changing the choice.
- Picking a customer behaves as today: their details load, their demo request fills step 2, and a customer with an open application gets the existing dialog.
- When editing a saved draft the field stays locked, as today.

Modules:
- `packages/ui/src/components/ui/`: two shadcn primitives (command, popover), adding `cmdk` and `@radix-ui/react-popover` to `packages/ui/package.json`.
- `packages/ui/src/ui.tsx`, `packages/ui/src/wb.css`: a `Combobox` facade export (ADR-003 R5), styled like `Select`.
- `packages/ui/src/format.ts` (+ `format.spec.ts`): a pure customer match function, unit tested.
- `apps/backoffice/components/ApplicationForm.tsx`: the customer field uses `Combobox`.
- `openspec/specs/assisted-application-stepper/spec.md` via the spec delta.
- `docs/design-notes.md`, `docs/ai-evidence-log.md`.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities
- `assisted-application-stepper`: changes "Customer step shows the core banking record" (the list is searchable) and "A customer with an open application" (drops a stale application number); adds four search requirements.

## Out of scope

- API, roles, decision, money and seed data: unchanged. The search filters the list already loaded from `/catalog/applicants`; it sends no new request.
- Server-side or paged customer search (the synthetic list has 16 customers).
- The Purpose field and every other `Select`: unchanged.
- Searching by employer, birth date or demo outcome.

## Impact

Back office new application form only. Two new frontend dependencies in `packages/ui`. No API, migration or seed change. Andrei's choices are in design.md.
