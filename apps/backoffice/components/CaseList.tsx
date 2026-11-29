'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '@whitebank/ui/icons';
import { CHANNEL_LABEL, pesos0 } from '@whitebank/ui/format';
import { Button, Grade, initials, ListState, SearchInput, Select, SlaCell, StagePill } from '@whitebank/ui/ui';
import { isFiltered, pageOf, PAGE_SIZE, SEARCH_MAX, type Page, type StageOption } from '@/lib/list-query';
import type { ListView } from '@/lib/use-list-view';
import type { QueueItem } from '@/lib/types-list';

/**
 * One column of a case list. The same definition draws a table cell (768 px and wider) and a labelled line on the
 * phone card, so the two layouts never drift apart (spec case-list-search "Lists readable on a phone", design D14).
 */
export interface Col {
  h: string;
  cell: (a: QueueItem) => React.ReactNode;
  /** Right-aligned figures in the table. */
  num?: boolean;
  /** Takes the whole card width on a phone (long text such as a reason or an error). */
  wide?: boolean;
  /** Shown in the card head beside the name instead of as a line (the stage and the SLA). */
  head?: boolean;
  /** Whether the phone card shows this line: false never, or a test per case (skip an empty reason). Default always. */
  phone?: false | ((a: QueueItem) => boolean);
}

const amountOf = (a: QueueItem) => a.approvedAmountCentavos ?? a.requestedAmountCentavos;
const tenorOf = (a: QueueItem) => a.approvedTenorMonths ?? a.requestedTenorMonths;

/** The first decision reason, as the prototype shows the first referral trigger. */
export function reasonOf(a: QueueItem): string {
  const d = a.latestDecision;
  if (d?.reasons?.length) return d.reasons[0].message;
  return a.status === 'DRAFT' ? 'Draft, not submitted' : '';
}

const dash = <span className="subtle">-</span>;

/** Reusable columns. Screens pick the ones they need, in the order they want. */
export const COL = {
  product: { h: 'Product', phone: false, cell: (a) => <>{a.product?.name}<small className="cell-sub">{CHANNEL_LABEL[a.channel] ?? 'Branch'}</small></> },
  amount: { h: 'Amount', num: true, cell: (a) => { const v = amountOf(a); return v == null ? dash : <><span className="money strong">{pesos0(v)}</span><small className="cell-sub">{tenorOf(a) ?? '-'} months</small></>; } },
  stage: { h: 'Stage', head: true, cell: (a) => <StagePill status={a.status} /> },
  reason: { h: 'Reason', wide: true, phone: (a) => !!reasonOf(a), cell: (a) => { const r = reasonOf(a); return r ? <span className="cell-note">{r}</span> : dash; } },
  grade: { h: 'Grade', cell: (a) => <Grade g={a.latestDecision?.grade} /> },
  sla: { h: 'SLA', head: true, cell: (a) => <SlaCell sla={a.sla} /> },
} satisfies Record<string, Col>;

export const DEFAULT_COLS: Col[] = [COL.product, COL.amount, COL.stage, COL.reason, COL.grade, COL.sla];

function Who({ a }: { a: QueueItem }) {
  const name = a.applicant?.fullName ?? a.ref;
  return (
    <div className="who">
      <span className="ini" aria-hidden="true">{initials(name)}</span>
      <div className="who-t"><b>{name}</b><small className="mono">{a.ref}</small></div>
    </div>
  );
}

/**
 * Case list: a table when the list is at least 820 px wide, one card per case when narrower (design D14). The switch
 * follows the list's own width (a container query), so a half-width list on a wide screen also gets cards. A row or card opens the case. Loading, error
 * and empty states come from `ListState`; a search or stage filter with no match says so and offers to clear it.
 * Shows `PAGE_SIZE` rows at a time with a pager under a longer list (spec case-list-search, table-paging D4 and D6):
 * the page comes from the screen (`page`, `onPage`, kept in the address) or, when not given, from the list's own state.
 */
export function CaseList({ rows: all, columns = DEFAULT_COLS, loading, error, onRetry, empty = 'Queue is clear', emptyHint, view, noun = 'cases', label, page: asked, onPage }: {
  rows: QueueItem[]; columns?: Col[]; loading?: boolean; error?: unknown; onRetry?: () => void; empty?: string; emptyHint?: React.ReactNode;
  /** The screen's search and filter, to word the empty state and offer "Clear search". */
  view?: Pick<ListView, 'query' | 'clear'>; noun?: string;
  /** Accessible name of the table, such as "Applications". */
  label?: string;
  /** The page from the address, with `onPage` to change it. Leave both out to page in the list's own state (D4). */
  page?: number; onPage?: (page: number) => void;
}) {
  const [own, setOwn] = useState(1);
  const pg = pageOf(all, asked ?? own);
  const rows = pg.rows;
  const go = onPage ?? setOwn;
  const router = useRouter();
  const open = (a: QueueItem) => router.push(`/cases/${a.id}`);
  const filtered = !!view && isFiltered(view.query);
  const emptyTitle = !filtered ? empty : view!.query.q ? `No ${noun} match "${view!.query.q}"` : `No ${noun} in this stage`;
  const lines = columns.filter((c) => !c.head);
  const heads = columns.filter((c) => c.head);
  return (
    <ListState loading={!!loading} error={error} onRetry={onRetry} empty={!all.length && emptyTitle}
      emptyHint={filtered ? 'Check the spelling, search by last name or application number, or clear the filters.' : emptyHint}
      emptyAction={filtered && <Button variant="secondary" size="sm" onClick={view!.clear}>Clear search</Button>}>
      <div className="cl-wrap">
        <div className="cl-table">
          <table className="t" aria-label={label}>
            <thead><tr><th scope="col">Applicant</th>{columns.map((c) => <th key={c.h} scope="col" className={c.num ? 'r' : undefined}>{c.h}</th>)}</tr></thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} className="cl" onClick={() => open(a)}>
                  <td><Link href={`/cases/${a.id}`} className="row-link" onClick={(e) => e.stopPropagation()}><Who a={a} /></Link></td>
                  {columns.map((c) => <td key={c.h} className={c.num ? 'r' : c.wide ? 'wide' : undefined}>{c.cell(a)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="cl-cards" aria-label={label}>
          {rows.map((a) => (
            <li key={a.id}>
              <Link href={`/cases/${a.id}`} className="cl-card">
                <div className="cl-card-h"><Who a={a} />{heads.length > 0 && <span className="cl-card-tags">{heads.map((c) => <span key={c.h}>{c.cell(a)}</span>)}</span>}</div>
                <dl className="cl-card-b">
                  {lines.filter((c) => c.phone === undefined || (c.phone !== false && c.phone(a))).map((c) => (
                    <div key={c.h} className={c.wide ? 'wide' : undefined}><dt>{c.h}</dt><dd>{c.cell(a)}</dd></div>
                  ))}
                </dl>
                <span className="cl-card-go" aria-hidden="true"><Icon.chevronRight /></span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      {pg.total > PAGE_SIZE && <Pager pg={pg} label={label} onPage={go} />}
    </ListState>
  );
}

/**
 * "Showing 11-20 of 22" with Previous and Next, under the table or the cards (D6). Steps from the clamped page, so
 * Previous from `page=99` on a three-page list goes to page 2.
 */
function Pager({ pg, label, onPage }: { pg: Page<unknown>; label?: string; onPage: (page: number) => void }) {
  return (
    <nav className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3" aria-label={label ? `Pages of ${label}` : 'Pages'}>
      <p className="muted m-0 text-[13px]" aria-live="polite">Showing {pg.from}-{pg.to} of {pg.total}</p>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" disabled={pg.page <= 1} onClick={() => onPage(pg.page - 1)}>Previous</Button>
        <Button variant="secondary" size="sm" disabled={pg.page >= pg.pages} onClick={() => onPage(pg.page + 1)}>Next</Button>
      </div>
    </nav>
  );
}

/**
 * Search box, stage filter and count above a case list (spec case-list-search "Search box and stage filter").
 * `stages` lists the stages present before filtering; leave it out on a screen that holds one stage.
 */
export function ListToolbar({ view, stages, shown, total, placeholder = 'Search by name or application number' }: {
  view: ListView; stages?: StageOption[]; shown: number; total: number; placeholder?: string;
}) {
  const ready = !!view.apps;
  const picked = view.query.stage;
  // A stage from the address that the current rows no longer hold stays selectable, so the filter never looks blank.
  const options = stages && picked && !stages.some((s) => s.key === picked) ? [...stages, { key: picked, label: picked.replace(/-/g, ' '), count: 0 }] : stages;
  return (
    <div className="list-bar">
      <SearchInput value={view.text} onChange={view.setText} label="Search cases" placeholder={placeholder} maxLength={SEARCH_MAX} busy={view.searching} />
      {options && (options.length > 1 || picked) && (
        <Select aria-label="Filter by stage" className="list-bar-stage w-auto min-w-[200px]" value={picked ?? 'all'} onValueChange={(v) => view.setStage(v === 'all' ? null : v)}
          options={[['all', `All stages (${options.reduce((n, s) => n + s.count, 0)})`], ...options.map((s): [string, string] => [s.key, `${s.label} (${s.count})`])]} />
      )}
      <p className="list-bar-n" aria-live="polite">
        {!ready ? (view.searching ? 'Searching...' : '') : shown === total ? `${total} ${total === 1 ? 'case' : 'cases'}` : `${shown} of ${total} cases`}
      </p>
    </div>
  );
}
