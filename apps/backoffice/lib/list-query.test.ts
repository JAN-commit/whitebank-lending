import { describe, expect, it } from 'vitest';
import type { Status } from '@whitebank/ui/types';
import { byStage, isFiltered, PAGE_SIZE, pageOf, readListQuery, SEARCH_MAX, stageKey, stageOptions, writeListQuery } from './list-query';

const rows = (...s: Status[]) => s.map((status, i) => ({ id: String(i), status }));

describe('list search and stage filter (spec case-list-search, revamp-ui D13)', () => {
  it('reads q and stage from the address, trimming q and ignoring a bad stage', () => {
    expect(readListQuery(new URLSearchParams('q=%20esguerra%20&stage=draft'))).toEqual({ q: 'esguerra', stage: 'draft', tab: null, page: 1 });
    expect(readListQuery(new URLSearchParams('stage=<script>'))).toEqual({ q: '', stage: null, tab: null, page: 1 });
    expect(readListQuery(new URLSearchParams(`q=${'a'.repeat(150)}`)).q).toHaveLength(SEARCH_MAX);
  });

  it('round trips through the address and keeps other parameters such as tab', () => {
    const qs = writeListQuery('tab=closed', { q: 'esguerra', stage: 'review' });
    expect(qs).toBe('tab=closed&q=esguerra&stage=review');
    expect(readListQuery(new URLSearchParams(qs))).toEqual({ q: 'esguerra', stage: 'review', tab: 'closed', page: 1 });
    expect(writeListQuery(qs, { q: '  ', stage: null })).toBe('tab=closed');
  });

  it('spec case-list-search "Stage filter": only rows of the chosen stage remain', () => {
    const list = rows('DRAFT', 'REFERRED', 'DRAFT', 'APPROVED');
    expect(byStage(list, 'draft').map((r) => r.status)).toEqual(['DRAFT', 'DRAFT']);
    expect(byStage(list, null)).toHaveLength(4);
  });

  it('lists the stages present, in lifecycle order, merging statuses that share a label', () => {
    expect(stageOptions(rows('APPROVED', 'REFERRED', 'PENDING_MANUAL_REVIEW', 'DRAFT'))).toEqual([
      { key: 'draft', label: 'Draft', count: 1 },
      { key: 'review', label: 'Review', count: 2 },
      { key: 'offer', label: 'Offer', count: 1 },
    ]);
    expect(stageKey('BOOKING_PENDING_CHECK')).toBe('pending-checker');
  });

  it('knows when the list is narrowed', () => {
    const none = { q: '', stage: null, tab: null, page: 1 };
    expect(isFiltered(none)).toBe(false);
    expect(isFiltered({ ...none, q: 'x' })).toBe(true);
    expect(isFiltered({ ...none, stage: 'draft' })).toBe(true);
    // A tab or a page is not a filter: the empty state keeps its normal wording.
    expect(isFiltered({ ...none, tab: 'all', page: 2 })).toBe(false);
  });
});

/** 22 cases, numbered 1 to 22 in list order. */
const cases = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

describe('case list paging (spec case-list-search, table-paging D2, D3, D5)', () => {
  it('pages hold 10 rows', () => {
    expect(PAGE_SIZE).toBe(10);
  });

  it('"Long list shows the first page": rows 1-10 of 22, three pages', () => {
    expect(pageOf(cases(22), 1)).toEqual({ rows: cases(10), page: 1, pages: 3, from: 1, to: 10, total: 22 });
  });

  it('"Next page": page 2 holds rows 11-20', () => {
    const p = pageOf(cases(22), 2);
    expect(p.rows).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    expect([p.page, p.from, p.to]).toEqual([2, 11, 20]);
    expect(writeListQuery('', { page: 2 })).toBe('page=2');
  });

  it('"Last page": page 3 holds rows 21-22 and is the last', () => {
    const p = pageOf(cases(22), 3);
    expect(p.rows).toEqual([21, 22]);
    expect([p.page, p.pages, p.from, p.to]).toEqual([3, 3, 21, 22]);
  });

  it('"Short list has no pager": 10 or fewer rows fit on one page', () => {
    expect(pageOf(cases(10), 1)).toMatchObject({ rows: cases(10), pages: 1, from: 1, to: 10 });
    expect(pageOf([], 1)).toMatchObject({ rows: [], page: 1, pages: 1, from: 0, to: 0, total: 0 });
  });

  it('"Page not a whole number": abc, 0, -1 and 1.5 read as page 1', () => {
    for (const bad of ['abc', '0', '-1', '1.5', '', '2e3', ' 2']) {
      expect(readListQuery(new URLSearchParams({ page: bad })).page).toBe(1);
    }
    expect(readListQuery(new URLSearchParams('page=2')).page).toBe(2);
  });

  it('"Page past the end": page 99 shows the last page, and Previous steps from it', () => {
    const p = pageOf(cases(22), readListQuery(new URLSearchParams('page=99')).page);
    expect([p.page, p.from, p.to]).toEqual([3, 21, 22]);
    expect(p.rows).toEqual([21, 22]);
    // Previous is page - 1 of the clamped page, so it lands on 2, not 98.
    expect(writeListQuery('page=99', { page: p.page - 1 })).toBe('page=2');
  });

  it('"Search, stage or tab returns to the first page": the page is dropped, other parameters kept', () => {
    expect(writeListQuery('view=compact&page=2', { q: 'esguerra' })).toBe('view=compact&q=esguerra');
    expect(writeListQuery('view=compact&page=2', { stage: 'draft' })).toBe('view=compact&stage=draft');
    expect(writeListQuery('view=compact&page=2', { tab: 'closed' })).toBe('view=compact&tab=closed');
    expect(writeListQuery('view=compact&page=2', { q: '' })).toBe('view=compact');
    expect(writeListQuery('view=compact&page=3', { page: 1 })).toBe('view=compact');
  });

  it('"Link reopens the same tab and page": tab and page survive a round trip through the address', () => {
    const qs = writeListQuery(writeListQuery('', { tab: 'all' }), { page: 2 });
    expect(qs).toBe('tab=all&page=2');
    expect(readListQuery(new URLSearchParams(qs))).toMatchObject({ tab: 'all', page: 2 });
    // The default tab is written as null, which keeps it out of the address.
    expect(writeListQuery('tab=all&page=2', { tab: null })).toBe('');
  });

  it('"Unknown tab": a tab that is not a short lowercase word reads as the default', () => {
    expect(readListQuery(new URLSearchParams('tab=<script>')).tab).toBeNull();
    expect(readListQuery(new URLSearchParams(`tab=${'a'.repeat(21)}`)).tab).toBeNull();
    // A well formed but unknown tab (xyz) passes here; each screen checks it against its own tabs (D5).
    expect(readListQuery(new URLSearchParams('tab=xyz')).tab).toBe('xyz');
  });
});
