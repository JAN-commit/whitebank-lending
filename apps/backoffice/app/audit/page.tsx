'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@whitebank/ui/icons';
import { Shell } from '@/components/Shell';
import { Card, ListState, PageHeader, SearchInput } from '@whitebank/ui/ui';
import { api } from '@whitebank/ui/api';
import { dateTime, ROLE_LABEL, STATUS_META } from '@whitebank/ui/format';
import type { Role, Status } from '@whitebank/ui/types';
import { activityLabel } from '@/components/case/activity-text';

type Row = {
  id: string; createdAt: string; actorName: string; actorRole: string; action: string; details: Record<string, unknown> | null;
  fromStatus: string | null; toStatus: string | null; applicationId: string; applicationRef: string; applicantName: string;
};

const statusText = (s: string | null) => (s ? STATUS_META[s as Status]?.label ?? s : 'New');
const roleText = (r: string) => (r === 'SYSTEM' ? 'System' : ROLE_LABEL[r as Role] ?? r);
const what = (r: Row) => activityLabel(r.action, r.details).replace(/^./, (c) => c.toUpperCase());

/** PRD F6, spec compliance-escalation: the latest case activity rows, newest first, for Compliance only. */
export default function AuditPage() {
  return <Shell crumbs={[{ label: 'Compliance' }, { label: 'Audit log' }]}><Audit /></Shell>;
}

function Audit() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [q, setQ] = useState('');
  const load = useCallback(() => { setError(null); api<Row[]>('/compliance/audit').then(setRows).catch(setError); }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- first load on mount
  useEffect(load, [load]);
  const needle = q.trim().toLowerCase();
  const shown = (rows ?? []).filter((r) => !needle || `${r.actorName} ${what(r)} ${r.applicationRef} ${r.applicantName}`.toLowerCase().includes(needle));
  return (
    <>
      <PageHeader icon={<Icon.list />} title="Audit log"
        desc="Every change on every case: who, what and when, newest first (latest 300 entries). Each entry is written in the same transaction as the change." />
      <Card title="Case activity" tag={rows ? `${shown.length} of ${rows.length}` : undefined} flush>
        <div className="p-3">
          <SearchInput value={q} onChange={setQ} label="Filter the audit log" placeholder="Filter by person, action, reference or name" />
        </div>
        <ListState loading={!rows && !error} error={error} onRetry={load} empty={rows ? (shown.length === 0 ? (rows.length === 0 ? 'No entries yet' : 'No entries match the filter') : false) : false}>
          <div className="tw"><table className="t" aria-label="Audit log">
            <thead><tr><th>When</th><th>Who</th><th>Role</th><th>What</th><th>Status change</th><th>Case</th></tr></thead>
            <tbody>{shown.map((r) => (
              <tr key={r.id}>
                <td className="mono">{dateTime(r.createdAt)}</td>
                <td><b className="strong">{r.actorName}</b></td>
                <td className="muted">{roleText(r.actorRole)}</td>
                <td className="wide">{what(r)}</td>
                <td className="muted">{r.toStatus ? `${statusText(r.fromStatus)} to ${statusText(r.toStatus)}` : '-'}</td>
                <td><Link className="mono" href={`/cases/${r.applicationId}`}>{r.applicationRef}</Link><br /><small className="muted">{r.applicantName}</small></td>
              </tr>
            ))}</tbody>
          </table></div>
        </ListState>
      </Card>
    </>
  );
}
