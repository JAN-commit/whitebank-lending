/**
 * Search and stage filter state of a list screen, kept in the page address (spec case-list-search, revamp-ui D13).
 * Pure: the screens read it with `readListQuery`, change it with `writeListQuery`, and narrow rows with `byStage`.
 */
import { STAGE } from '@whitebank/ui/format';
import type { Status } from '@whitebank/ui/types';

export interface ListQuery {
  /** Search text sent to the API as `q`; '' means no search. */
  q: string;
  /** A stage key from `stageKey`, or null for every stage. */
  stage: string | null;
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
  return { q, stage: stage && /^[a-z0-9-]+$/.test(stage) ? stage : null };
}

/** The address query after a change, keeping other parameters (such as `tab`). Blank values are removed. */
export function writeListQuery(params: URLSearchParams | string, next: Partial<ListQuery>): string {
  const out = new URLSearchParams(params.toString());
  if (next.q !== undefined) {
    const q = next.q.trim().slice(0, SEARCH_MAX);
    if (q) out.set('q', q); else out.delete('q');
  }
  if (next.stage !== undefined) {
    if (next.stage) out.set('stage', next.stage); else out.delete('stage');
  }
  return out.toString();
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
