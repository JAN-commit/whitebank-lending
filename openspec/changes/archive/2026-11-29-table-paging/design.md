# Design

## Context

See proposal.md - Why. Every list screen draws its rows through one component, `CaseList` (`apps/backoffice/components/CaseList.tsx`). It shows a table when it is 820 px or wider and cards when narrower. All screens fetch the same list once through `useApps()`, and the sidebar counts, KPIs and tab counts are counted from that full list. Search text and the stage filter live in the address through `readListQuery` / `writeListQuery` (`apps/backoffice/lib/list-query.ts`) and `useListView()`. Tabs (applications, queues) are kept in component state today, not in the address. The booking screen draws two `CaseList`s with one shared `view`.

## Goals / Non-Goals

**Goals:** cut every case list to 10 rows with one shared rule, keep the counts above the lists exact, and keep the page and tab in the address where one list fills the screen.

**Non-Goals:** fetching less data, changing the API contract, or faster search. See the proposal's out of scope.

## Decisions

**D1. Paging in the browser, not on the server.** The API keeps returning the role's whole list, and `CaseList` shows a slice of it. Alternative: `GET /applications?page=&size=` plus a counts endpoint for the sidebar and KPIs. That is the right answer at real volume. It was not taken now (Andrei, 29 Nov 2026) because every count on the screens comes from the full list, so server paging would also need the counts endpoint, API tests and a contract change two days before the deadline. The API already filters and scopes by role, so moving the slicing to the server later does not change what the screens ask for.

**D2. One pure function cuts the page.** `pageOf(rows, page, size = PAGE_SIZE)` in `list-query.ts` returns the page's rows, the page after clamping (1 to last), the number of pages, the range (`from`, `to`) and the total. `PAGE_SIZE = 10` (Andrei chose 10 so the pager shows with the demo data; 20 or 25 would rarely show it). It is unit tested with no React, the same way the existing search and stage helpers are.

**D3. Page in the address for one-list screens.** `ListQuery` gains `page` (default 1). `readListQuery` accepts only a whole number of 1 or more and turns anything else into 1. A number past the end is clamped by `pageOf`, and the address is not rewritten. `writeListQuery` drops `page=1` from the address, and any change to `q` or `stage` removes `page`, so a search or filter always starts at page 1. `useListView` adds `setPage(n)`. Alternative: page in component state only. Not taken because Back from a case would always land on page 1, which breaks the "a link reopens the same view" rule the list screens already follow.

**D4. `CaseList` takes the page from its screen when given, else keeps its own.** New optional props `page` and `onPage`. One-list screens pass `view.query.page` and `view.setPage`. The booking screen passes nothing, so each of its two lists keeps its page in its own state, because one `page` in the address cannot hold two positions. Alternative: a named parameter per list (`readyPage`, `pendingPage`). Not taken: more address state for a screen that rarely has more than 10 rows per list.

**D5. The tab moves into the address, and a tab change resets the page.** The proposal verifier found that with the page in the address but the tab in screen state, Back from a case opened on page 2 of the All tab would reopen the default tab at page 2, which is a different list. Andrei chose (29 Nov 2026) to keep the tab in the address too. `ListQuery` gains `tab` (a short lowercase word, else none). Each screen checks it against its own tabs and falls back to its default, so `tab=xyz` shows In progress or My queue. `useListView` adds `setTab(t)`, which writes `tab` (the default tab is dropped from the address) and removes `page`. Alternative: keep tabs in state and narrow the Scenario to the default tab. Not taken: Back from another tab would land on the wrong list, which is easy to notice in a demo.

**D6. Pager markup.** It goes below the table and below the cards, inside `CaseList`, only when the list has more than `PAGE_SIZE` rows. It is a `nav` labelled "Pages of <list label>", with the range text in a polite live region and two secondary small `Button`s (Previous, Next) disabled at the ends. It uses existing `ui.tsx` buttons and Tailwind utilities, with no new CSS rules, so `wb.css` (changed by another open change) is not touched. Alternative: numbered pages. Not taken (Andrei): more edge cases on a phone for no demo gain.

**D7. Booking does not reset its pages on search.** Its two lists page in their own state (D4), so a search does not set them back to page 1. `pageOf` clamps each one to its new last page, so a list never shows an empty page. The "returns to the first page" rule is for one-list screens.

## Risks / Trade-offs

- [The browser still downloads the whole list] → Fine at demo volume. The design-notes limitation is reworded from "no paging" to "no server paging", and keeps the trigram index and server paging as the next step.
- [The seed allows only about two ready-to-book cases (one open application per applicant), so "Two lists page on their own" cannot be shown with real data] → The walk pads that list's response in the browser (a fetch override that repeats the ready-to-book rows with new ids; nothing is saved). The evidence entry records the method.
- [The demo data may hold fewer than 21 cases for Paolo] → Unit tests cover the exact 22-row numbers. The walks record the real counts, and walk "Last page" on whichever page is last.
- [A case changes stage while the user is on the last page and the page empties] → `pageOf` clamps to the new last page.
