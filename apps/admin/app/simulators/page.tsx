'use client';
import { useEffect, useState } from 'react';
import { Icon } from '@whitebank/ui/icons';
import { Shell } from '@/components/Shell';
import { Badge, Button, Card, ErrorBanner, PageHeader } from '@whitebank/ui/ui';
import { api } from '@whitebank/ui/api';

type Mode = 'normal' | 'outage' | 'timeout';
const INFO: Record<string, { name: string; port: string; effect: Record<Mode, string> }> = {
  credit_bureau: { name: 'Credit bureau', port: 'CreditBureauPort', effect: { normal: 'Returns synthetic bureau reports.', outage: 'New decisions go to Pending manual review. Nothing is declined because of the outage.', timeout: 'No response in time: same as outage, manual review.' } },
  kyc_aml: { name: 'KYC and AML screening', port: 'KycAmlPort', effect: { normal: 'Checks identity and screens the name against sanctions and watchlists.', outage: 'New decisions go to Pending manual review. Nothing is declined because of the outage; a knockout such as age still declines.', timeout: 'No response in time: same as outage, manual review.' } },
  core_banking: { name: 'Core banking', port: 'CoreBankingPort', effect: { normal: 'Creates loan accounts and repayment schedules.', outage: 'Booking fails before anything is created. Retry is safe.', timeout: 'Creates the loan, then the response is lost. Retry recovers that same loan; no duplicate.' } },
  disbursement: { name: 'Disbursement', port: 'DisbursementPort', effect: { normal: 'Releases funds to the borrower (simulated).', outage: 'Payout fails; the loan stays booked. Retry pays out once.', timeout: 'Pays, then the response is lost. Retry finds the same payout.' } },
  statement_analysis: { name: 'Bank statement analysis', port: 'StatementAnalysisPort', effect: { normal: 'Confirms salary and recurring obligations from uploaded statements.', outage: 'The upload cannot be analysed; the case keeps waiting. Retry is safe.', timeout: 'No response in time: same as outage.' } },
  e_signature: { name: 'E-signature', port: 'ESignaturePort', effect: { normal: 'Records the borrower signature.', outage: 'Borrower acceptance cannot be recorded until restored.', timeout: 'Acceptance fails with a timeout.' } },
};

export default function SimulatorsPage() {
  return (
    <Shell crumbs={[{ label: 'Integrations' }, { label: 'Simulated services' }]}>
      <PageHeader icon={<Icon.plug />} title="Simulated services" desc="Stand-ins for the external providers. Each sits behind its own interface in the API, so a real provider can replace it without changing the workflow. Use the modes to demonstrate safe failure handling; settings apply to every user." />
      <Panel />
    </Shell>
  );
}

function Panel() {
  const [rows, setRows] = useState<{ service: string; mode: Mode }[]>([]);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => { api<{ service: string; mode: Mode }[]>('/simulators').then(setRows).catch(setError); }, []);
  const set = async (service: string, mode: Mode) => {
    setError(null);
    try {
      await api(`/simulators/${service}`, { method: 'PUT', body: { mode } });
      setRows((r) => r.map((x) => (x.service === service ? { ...x, mode } : x)));
    } catch (e) { setError(e); }
  };
  return (
    <div className="stack">
      <ErrorBanner error={error} />
      <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))' }}>
        {rows.map((r) => (
          <Card key={r.service} title={INFO[r.service]?.name ?? r.service} actions={<Badge tone={r.mode === 'normal' ? 'green' : 'red'}>{r.mode}</Badge>}>
            <div className="sim">
              <h4>Simulation mode</h4>
              <p>{INFO[r.service]?.effect[r.mode]}</p>
              <div className="seg" style={{ marginBottom: 0, background: 'var(--paper)' }}>
                {(['normal', 'outage', 'timeout'] as Mode[]).map((m) => (
                  <Button key={m} size="sm" variant={r.mode === m ? 'primary' : 'ghost'} aria-pressed={r.mode === m} onClick={() => set(r.service, m)}>{m}</Button>
                ))}
              </div>
            </div>
            <p className="muted mono" style={{ fontSize: 11.5, margin: '10px 0 0' }}>Interface: {INFO[r.service]?.port}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
