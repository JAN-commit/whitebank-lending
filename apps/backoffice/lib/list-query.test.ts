import { describe, expect, it } from 'vitest';
import type { Status } from '@whitebank/ui/types';
import { byStage, isFiltered, readListQuery, SEARCH_MAX, stageKey, stageOptions, writeListQuery } from './list-query';

const rows = (...s: Status[]) => s.map((status, i) => ({ id: String(i), status }));

describe('list search and stage filter (spec case-list-search, revamp-ui D13)', () => {
  it('reads q and stage from the address, trimming q and ignoring a bad stage', () => {
    expect(readListQuery(new URLSearchParams('q=%20esguerra%20&stage=draft'))).toEqual({ q: 'esguerra', stage: 'draft' });
    expect(readListQuery(new URLSearchParams('stage=<script>'))).toEqual({ q: '', stage: null });
    expect(readListQuery(new URLSearchParams(`q=${'a'.repeat(150)}`)).q).toHaveLength(SEARCH_MAX);
  });

  it('round trips through the address and keeps other parameters such as tab', () => {
    const qs = writeListQuery('tab=closed', { q: 'esguerra', stage: 'review' });
    expect(qs).toBe('tab=closed&q=esguerra&stage=review');
    expect(readListQuery(new URLSearchParams(qs))).toEqual({ q: 'esguerra', stage: 'review' });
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
    expect(isFiltered({ q: '', stage: null })).toBe(false);
    expect(isFiltered({ q: 'x', stage: null })).toBe(true);
    expect(isFiltered({ q: '', stage: 'draft' })).toBe(true);
  });
});
