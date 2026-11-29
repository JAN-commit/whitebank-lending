# Tasks

Test levels (D8 of `revamp-ui`, kept): pure functions get a Vitest unit test. Behavior that only exists in the rendered page is walked in the back office as the named role and recorded in `docs/ai-evidence-log.md`. Data: `pnpm --filter @whitebank/api seed -- --reset --demo-cases`.

## 1. Contracts

- [x] 1.1 `apps/backoffice/lib/list-query.ts`: `PAGE_SIZE = 10`, `ListQuery.page`, `ListQuery.tab`, and the `Page<T>` result type (`rows`, `page`, `pages`, `from`, `to`, `total`) (D2, D3, D5). Verify: `pnpm --filter @whitebank/backoffice exec tsc --noEmit` passes.

## 2. Implementation

- [x] 2.1 `list-query.ts`: `readListQuery` reads `page` (a whole number of 1 or more, else 1) and `tab` (a short lowercase word, else null). `writeListQuery` takes `page` and `tab`, drops `page=1`, and removes `page` whenever `q`, `stage` or `tab` changes. `pageOf(rows, page, size)` clamps and slices (D2, D3, D5). Verify: unit tests in 3.1.
- [x] 2.2 `apps/backoffice/lib/use-list-view.ts`: `setPage(n)` and `setTab(t)`. The typed search write also resets the page through `writeListQuery` (D3, D5). Verify: walk 4.4.
- [x] 2.3 `apps/backoffice/components/CaseList.tsx`: optional `page` / `onPage`, falling back to its own state. Shows `pageOf(...).rows` in the table and the cards. The pager (`nav`, range text in a live region, Previous and Next `Button`s disabled at the ends) shows only above `PAGE_SIZE` rows. Previous and Next step from the clamped page `pageOf` returns, never from the raw address value, so Previous from `page=99` on a 3-page list goes to page 2 (D4, D6). Verify: walks 4.1 to 4.3.
- [x] 2.4 `apps/backoffice/app/{applications,queues,sla,approvals,disbursements,exceptions}/page.tsx`: pass `page={view.query.page}` and `onPage={view.setPage}`. Applications and queues replace their tab state with `view.query.tab` (checked against their tabs, default In progress / My queue) and `view.setTab` (D4, D5). Booking is unchanged (own state per list, D7). Verify: walks 4.4 and 4.7.

## 3. Unit tests

- [x] 3.1 `apps/backoffice/lib/list-query.test.ts`, one test per Scenario that needs no screen: "Long list shows the first page" (22 rows: rows 1-10, from 1, to 10, pages 3), "Next page" (page 2: rows 11-20), "Last page" (page 3: rows 21-22, to 22), "Short list has no pager" (10 rows: pages 1), "Page not a whole number" (`abc`, `0`, `-1`, `1.5` read as 1), "Page past the end" (`pageOf` with 99 gives page 3, rows 21-22), "Search, stage or tab returns to the first page" (a `q`, `stage` or `tab` write removes `page`; `page: 1` is dropped; an unrelated parameter is kept), and the tab read for "Link reopens the same tab and page" and "Unknown tab" (`tab=all` read and written back; `tab=<script>` read as null). Verify: `pnpm --filter @whitebank/backoffice test` passes.

## 4. Walk every Scenario

- [x] 4.1 Walk "Long list shows the first page" as Paolo on All applications, All tab (record the real total).
- [x] 4.2 Walk "Next page" as Paolo (the address shows `page=2`).
- [x] 4.3 Walk "Last page" as Paolo on the last page (page 3 if the total is over 20, else page 2), with Next disabled.
- [x] 4.4 Walk "Search, stage or tab returns to the first page" as Paolo from page 2: once by typing a search, once by picking a stage, once by changing the tab.
- [x] 4.5 Walk "Link reopens the same tab and page" as Paolo: open a case from page 2 of the All tab, then Back.
- [x] 4.6 Walk "Page not a whole number", "Page past the end" and "Unknown tab" as Paolo with `page=abc`, `page=99` and `tab=xyz` typed in the address.
- [x] 4.7 Walk "Short list has no pager" on a list of 10 or fewer (for example Disbursements as Ella), and "Paging never widens what a role sees" as Rina on Approvals with `page=2` (same KPIs and only recommended cases).
- [x] 4.8 Walk "Two lists page on their own" as Ella on Booking, with the ready-to-book rows padded in the browser (fetch override, nothing saved; design Risks); then, on page 2, type a search that leaves 10 or fewer rows, and the list shows a page that exists (D7).
- [x] 4.9 Walk "Pager on a phone" at 375 px on All applications (cards, pager under them, no sideways scroll).

## 5. Docs

- [x] 5.1 `docs/design-notes.md` Known limitations: "no paging" becomes "no server paging; the screens show 10 rows per page in the browser". Verify: the sentence matches D1.
- [x] 5.2 `docs/ai-evidence-log.md`: new entry with Andrei's choices (browser paging, 10 rows, Previous and Next), the walk results, and the padded-response method for 4.8.

## Workflow follow-up

- `/spec-review table-paging`, `/code-review`, `/wb-done`, `/opsx:archive table-paging`, PR.
