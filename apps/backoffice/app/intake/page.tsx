'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from '@whitebank/ui/icons';
import { Shell } from '@/components/Shell';
import { api } from '@whitebank/ui/api';
import { Badge, Button, Card, EmptyState, ErrorBanner, ErrorState, Field, PageHeader, Select, SimTag, Skeleton, toast } from '@whitebank/ui/ui';

/** A synthetic file the simulated picker offers (real upload stays deferred: a name and a declared size). */
interface SampleFile { fileName: string; sizeBytes: number; description: string }
/** What `POST /intake/spreadsheet` and `POST /intake/email` return. */
interface IntakeResult {
  batchId: string; kind: 'SPREADSHEET' | 'EMAIL'; fileName: string; rows: number;
  created: { row: number; id: string; ref: string; applicantName: string; flags: string[] }[];
  rowErrors: { row: number; message: string }[];
}

const sizeText = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/**
 * F4 partner intake (spec partner-intake "Intake screen"). Branch and loan officers pick a sample file in the simulated
 * picker; the API reads it with the simulated OCR service and opens drafts. Any other role sees the API's refusal: the
 * sidebar hides the link, but the API is what decides.
 */
export default function IntakePage() {
  return (
    <Shell crumbs={[{ label: 'Applications', href: '/applications' }, { label: 'Intake' }]}>
      <PageHeader icon={<Icon.upload />} title="Intake"
        desc="Turn a partner employer's spreadsheet or an emailed application into drafts. The document reader (simulated) extracts the fields; check each draft, record the borrower's consent on it, then submit." />
      <Intake />
    </Shell>
  );
}

function Intake() {
  const [samples, setSamples] = useState<SampleFile[] | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [sheet, setSheet] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState<'SPREADSHEET' | 'EMAIL' | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [results, setResults] = useState<IntakeResult[]>([]);

  const load = () => { setLoadError(null); api<SampleFile[]>('/intake/samples').then(setSamples).catch(setLoadError); };
  // eslint-disable-next-line react-hooks/set-state-in-effect -- first load on mount
  useEffect(load, []);

  const upload = async (kind: 'SPREADSHEET' | 'EMAIL', fileName: string) => {
    const file = samples?.find((s) => s.fileName === fileName);
    if (!file) return;
    setBusy(kind);
    setError(null);
    try {
      const r = await api<IntakeResult>(kind === 'SPREADSHEET' ? '/intake/spreadsheet' : '/intake/email', { method: 'POST', body: { fileName: file.fileName, sizeBytes: file.sizeBytes } });
      setResults((cur) => [r, ...cur]);
      const n = r.created.length;
      toast.success(`${n} draft${n === 1 ? '' : 's'} created`, r.rowErrors.length ? `${r.rowErrors.length} row${r.rowErrors.length === 1 ? '' : 's'} could not be used.` : r.fileName);
    } catch (e) {
      setError(e);
      toast.error(e);
    } finally {
      setBusy(null);
    }
  };

  if (loadError) return <div className="card"><ErrorState error={loadError} onRetry={load} /></div>;
  if (!samples) return <div className="card"><Skeleton rows={4} label="Loading the sample files" /></div>;
  const options = samples.map((s): [string, string] => [s.fileName, `${s.fileName} (${sizeText(s.sizeBytes)})`]);
  const describe = (name: string) => samples.find((s) => s.fileName === name)?.description;

  return (
    <div className="stack">
      <div className="pv-grid">
        <Card title="Partner spreadsheet" tag={<><SimTag /> document reader</>}>
          <p className="muted mt-0">One draft per row. A row that matches no customer, or a customer who already has an open application, is listed as a row error; the other rows still become drafts. XLSX or CSV, up to 10 MB.</p>
          <Field label="File (simulated picker)" hint={describe(sheet)}>
            <Select value={sheet} onValueChange={setSheet} options={options} placeholder="Choose a sample file..." aria-label="Spreadsheet file" />
          </Field>
          <Button disabled={!sheet || busy !== null} aria-busy={busy === 'SPREADSHEET' || undefined} onClick={() => upload('SPREADSHEET', sheet)}>
            {busy === 'SPREADSHEET' ? 'Reading...' : 'Upload partner spreadsheet'}
          </Button>
        </Card>
        <Card title="Emailed application" tag={<><SimTag /> document reader</>}>
          <p className="muted mt-0">One draft from the email and its attachments. Consents are never taken from the file: record them on the draft. PDF, JPG, PNG or EML, up to 10 MB.</p>
          <Field label="File (simulated picker)" hint={describe(email)}>
            <Select value={email} onValueChange={setEmail} options={options} placeholder="Choose a sample file..." aria-label="Email file" />
          </Field>
          <Button disabled={!email || busy !== null} aria-busy={busy === 'EMAIL' || undefined} onClick={() => upload('EMAIL', email)}>
            {busy === 'EMAIL' ? 'Reading...' : 'Upload email'}
          </Button>
        </Card>
      </div>
      <ErrorBanner error={error} />
      {results.length === 0
        ? <div className="card"><EmptyState title="No files read yet">Upload a spreadsheet or an email to see the drafts it creates.</EmptyState></div>
        : results.map((r) => <Result key={r.batchId} r={r} />)}
    </div>
  );
}

function Result({ r }: { r: IntakeResult }) {
  return (
    <section className="card" aria-label={`Result for ${r.fileName}`}>
      <div className="hd">
        <h3>{r.fileName}</h3>
        <span className="tag">{r.kind === 'SPREADSHEET' ? `${r.rows} row${r.rows === 1 ? '' : 's'} read` : 'Email'} · {r.created.length} draft{r.created.length === 1 ? '' : 's'}{r.rowErrors.length ? ` · ${r.rowErrors.length} row error${r.rowErrors.length === 1 ? '' : 's'}` : ''}</span>
      </div>
      {r.created.length > 0 && (
        <div className="cl-table">
          <table className="t" aria-label="Drafts created">
            <thead><tr>{r.kind === 'SPREADSHEET' && <th scope="col">Row</th>}<th scope="col">Applicant</th><th scope="col">Draft</th><th scope="col">Check before submitting</th></tr></thead>
            <tbody>
              {r.created.map((c) => (
                <tr key={c.id}>
                  {r.kind === 'SPREADSHEET' && <td className="mono">{c.row}</td>}
                  <td>{c.applicantName}</td>
                  <td><Link href={`/cases/${c.id}`} className="mono">{c.ref}</Link></td>
                  <td>{c.flags.length ? <span className="inline-flex flex-wrap gap-1.5">{c.flags.map((f) => <Badge key={f} tone="amber">{f}</Badge>)}</span> : <span className="muted">Nothing flagged</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {r.rowErrors.length > 0 && (
        <div className="trig mt-3" role="status">
          <div>
            <b>Rows not used.</b>
            <ul className="mt-1 mb-0 pl-[18px]">{r.rowErrors.map((e) => <li key={e.row}>Row {e.row}: {e.message}</li>)}</ul>
          </div>
        </div>
      )}
    </section>
  );
}
