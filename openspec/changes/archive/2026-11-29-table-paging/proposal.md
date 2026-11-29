Staff work queues for F1 and F2 (docs/build-plan.md section 9 item 9, spec case-list-search): every case list shows 10 rows per page with Previous and Next.

## Why

The list screens draw every case at once; with the demo cases, All applications and the queues outgrow a screen. Andrei chose paging in the browser over server paging on 29 Nov 2026: it fixes the screens before the deadline without changing the API or the sidebar counts, which are counted from the full list.

## What Changes

- Every case list screen shows at most 10 cases per page.
- Under a list longer than 10, a pager says "Showing 11-20 of 22" with Previous and Next buttons. Previous is disabled on the first page, Next on the last. A list of 10 or fewer has no pager.
- On a screen with one list, the page and the tab (Applications, Work queues) are kept in the address as `page` and `tab`, so Back from a case reopens the same tab and page. A new search, stage filter or tab goes back to page 1. A bad page shows page 1, a page past the end shows the last page, and an unknown tab shows the default tab.
- The booking screen has two lists, so each one keeps its own page on the screen, not in the address.
- The counts above a list are unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `case-list-search`: adds "Long lists split into pages", "Page and tab kept in the address" and "Paging changes only what is drawn".

## Impact

Modules (AGENTS.md "Where to edit", staff screens):

- `apps/backoffice/lib/list-query.ts` (+ test): page and tab in the address, and a pure page cutter.
- `apps/backoffice/lib/use-list-view.ts`: sets page and tab; search, stage or tab resets the page.
- `apps/backoffice/components/CaseList.tsx`: shows one page and the pager.
- `apps/backoffice/app/{applications,queues,sla,approvals,disbursements,exceptions}/page.tsx`: pass the page; Applications and Work queues read the tab from the address.
- `docs/design-notes.md`: the "no paging" limitation becomes "no server paging".
- `docs/ai-evidence-log.md`: new entry.

No API, entity, migration, seed or role change.

## Out of scope

- Server-side paging, a counts endpoint, and a search index. The API still returns the whole list a role may see (a documented limitation).
- Numbered page buttons, a page size picker, and column sorting.
- Tables inside a case (repayment schedule).
