/**
 * Search, stage filter, tab and page of a list screen, kept in the page address (spec case-list-search, revamp-ui D13,
 * table-paging D3 and D5). Pure: the screens read it with `readListQuery`, change it with `writeListQuery`, narrow rows
 * with `byStage` and cut a page with `pageOf`.
 */
import { STAGE } from '@whitebank/ui/format';
import type { Status } from '@whitebank/ui/types';

export interface ListQuery {
  /** Search text sent to the API as `q`; '' means no search. */
  q: string;
  /** A stage key from `stageKey`, or null for every stage. */
  stage: string | null;
  /** The tab a screen with tabs shows, or null for its default. Each screen checks it against its own tabs (D5). */
  tab: string | null;
  /** The page asked for, 1 or more. A page past the end is clamped by `pageOf`, not here (D3). */
  page: number;
}

/** Rows on one page of a case list (table-paging D2). */
export const PAGE_SIZE = 10;

/** One page of a list: its rows, the page after clamping, how many pages, the 1-based range shown, and the total. */
export interface Page<T> {
  rows: T[];
  page: number;
  pages: number;
  from: number;
  to: number;
  total: number;
}

export interface StageOption { key: string; label: string; count: number }

/** Same longest search as the API accepts (`SEARCH_MAX` in the applications controller). */
export const SEARCH_MAX = 100;

/** "Pending checker" -> "pending-checker". Statuses that share a label (two kinds of Review) share a key. */
export const stageKey = (s: Status) => STAGE[s].label.toLowerCase().replace(/[^a-z0-9]+/g, '-');

const STAGE_ORDER = Object.keys(STAGE) as Status[];

export function readListQuery(params: Pick<URLSearchParams, 'get'>): ListQuery {
  const q = (params.get('q') ?? '').trim().slice(0, SEARCH_MAX);
  const stage = params.get('stage');
  const tab = params.get('tab');
  const page = params.get('page') ?? '';
  return {
    q,
    stage: stage && /^[a-z0-9-]+$/.test(stage) ? stage : null,
    tab: tab && /^[a-z]{1,20}$/.test(tab) ? tab : null,
    // Only a plain whole number of 1 or more; "abc", "0", "-1" and "1.5" all mean the first page.
    page: /^[1-9][0-9]{0,5}$/.test(page) ? Number(page) : 1,
  };
}

/**
 * The address query after a change, keeping other parameters. Blank values, the default tab (null) and page 1 are
 * removed. Any change to the search, stage or tab drops the page, so the list starts again at page 1 (D3, D5).
 */
export function writeListQuery(params: URLSearchParams | string, next: Partial<ListQuery>): string {
  const out = new URLSearchParams(params.toString());
  if (next.q !== undefined || next.stage !== undefined || next.tab !== undefined) out.delete('page');
  if (next.q !== undefined) {
    const q = next.q.trim().slice(0, SEARCH_MAX);
    if (q) out.set('q', q); else out.delete('q');
  }
  if (next.stage !== undefined) {
    if (next.stage) out.set('stage', next.stage); else out.delete('stage');
  }
  if (next.tab !== undefined) {
    if (next.tab) out.set('tab', next.tab); else out.delete('tab');
  }
  if (next.page !== undefined) {
    if (next.page > 1) out.set('page', String(next.page)); else out.delete('page');
  }
  return out.toString();
}

/**
 * Cuts one page out of `rows` (D2). The page is clamped to 1..last, so a page past the end shows the last page and an
 * emptied list shows page 1. Previous and Next must step from the returned `page`, never from the address value.
 */
export function pageOf<T>(rows: T[], page: number, size = PAGE_SIZE): Page<T> {
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const p = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  const start = (p - 1) * size;
  const slice = rows.slice(start, start + size);
  return { rows: slice, page: p, pages, from: total ? start + 1 : 0, to: start + slice.length, total };
}

/** The stages present in `rows`, in lifecycle order, with how many rows each has. */
export function stageOptions(rows: { status: Status }[]): StageOption[] {
  const counts = new Map<string, StageOption>();
  for (const s of STAGE_ORDER) {
    const n = rows.filter((r) => r.status === s).length;
    if (!n) continue;
    const key = stageKey(s);
    const o = counts.get(key);
    if (o) o.count += n; else counts.set(key, { key, label: STAGE[s].label, count: n });
  }
  return [...counts.values()];
}

/** Rows in the chosen stage; every row when no stage is chosen. */
export function byStage<T extends { status: Status }>(rows: T[], stage: string | null): T[] {
  return stage ? rows.filter((r) => stageKey(r.status) === stage) : rows;
}

/** Whether a search or a stage filter is narrowing the list (to word the empty state). */
export const isFiltered = (q: ListQuery) => q.q !== '' || q.stage !== null;
