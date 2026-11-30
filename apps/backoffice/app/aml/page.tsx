'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@whitebank/ui/icons';
import { Shell } from '@/components/Shell';
import { Badge, Button, Card, Field, ListState, PageHeader, SimTag, Textarea, toast } from '@whitebank/ui/ui';
import { FormDialog } from '@whitebank/ui/form';
import { amlExportSchema } from '@whitebank/ui/schemas/compliance';
import { api } from '@whitebank/ui/api';
import { AML_STATUS_LABEL, dateTime, labelOf } from '@whitebank/ui/format';

type Esc = {
  id: string; applicationId: string; applicationRef: string; subjectName: string; matchSummary: string; status: 'OPEN' | 'EXPORTED';
  openedAt: string; reviewedAt: string | null; reviewedByName: string | null; reviewNote: string | null; exportReference: string | null;
};

/** PRD F6, spec compliance-escalation "Compliance screens": the escalations Compliance reviews and exports. */
export default function AmlPage() {
  return <Shell crumbs={[{ label: 'Compliance' }, { label: 'AML escalations' }]}><Escalations /></Shell>;
}

function Escalations() {
  const [rows, setRows] = useState<Esc[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [open, setOpen] = useState<Esc | null>(null);
  const load = useCallback(() => { setError(null); api<Esc[]>('/compliance/aml-escalations').then(setRows).catch(setError); }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- first load on mount
  useEffect(load, [load]);
  /** Runs only with a valid note (AmlExportDto: 3 to 1000 characters); an API error stays in the dialog. */
  const exportIt = async (esc: Esc, note: string) => {
    const done = await api<Esc>(`/compliance/aml-escalations/${esc.id}/export`, { method: 'POST', body: { note } });
    setOpen(null);
    toast.success('Escalation exported', `Filed with the AML service (simulated) as ${done.exportReference}.`);
    load();
  };
  const openCount = rows?.filter((r) => r.status === 'OPEN').length ?? 0;
  return (
    <>
      <PageHeader icon={<Icon.shield />} title="AML escalations"
        desc="Sanctions or watchlist matches found at decision time. Review each one, then export it to the AML service. The borrower only receives a plain decline notice and is never told about a match." />
      <Card title="Escalations" tag={<span className="inline-flex items-center gap-1.5"><SimTag /> {rows ? `${openCount} open` : 'screening and AML service'}</span>} flush>
        <ListState loading={!rows && !error} error={error} onRetry={load} empty={rows?.length === 0 ? 'No escalations' : false}
          emptyHint="Sanctions matches appear here automatically when a decision declines a case.">
          <div className="tw"><table className="t" aria-label="AML escalations">
            <thead><tr><th>Name</th><th>Case</th><th>Match</th><th>Opened</th><th>Status</th><th><span className="sr-only">Action</span></th></tr></thead>
            <tbody>{(rows ?? []).map((r) => (
              <tr key={r.id}>
                <td><b className="strong">{r.subjectName}</b></td>
                <td><Link className="mono" href={`/cases/${r.applicationId}`}>{r.applicationRef}</Link></td>
                <td className="wide"><small>Sanctions or watchlist match at screening</small></td>
                <td className="muted">{dateTime(r.openedAt)}</td>
                <td className="wide">
                  <Badge tone={r.status === 'OPEN' ? 'red' : 'green'}>{labelOf(AML_STATUS_LABEL, r.status)}</Badge>
                  {r.status === 'EXPORTED' && <><br /><small className="muted"><span className="mono">{r.exportReference}</span> by {r.reviewedByName}{r.reviewedAt ? `, ${dateTime(r.reviewedAt)}` : ''}</small></>}
                  {r.reviewNote && <><br /><small className="muted">{r.reviewNote}</small></>}
                </td>
                <td>{r.status === 'OPEN' && <Button size="sm" onClick={() => setOpen(r)}>Mark reviewed and export</Button>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </ListState>
      </Card>
      {open && (
        <FormDialog key={open.id} schema={amlExportSchema} defaultValues={{ note: '' }} title={`Export the escalation for ${open.subjectName}?`} confirmLabel="Mark reviewed and export"
          send={(v) => exportIt(open, v.note)} onCancel={() => setOpen(null)}>
          {(form) => <>
            <p className="muted mt-0">Files the escalation with the AML service (simulated) and records your review on the case history. This cannot be undone.</p>
            <Field label="Review note" required hint="3 to 1000 characters." error={form.formState.errors.note?.message}>
              <Textarea maxLength={1000} aria-invalid={!!form.formState.errors.note || undefined} {...form.register('note')} />
            </Field>
          </>}
        </FormDialog>
      )}
    </>
  );
}
