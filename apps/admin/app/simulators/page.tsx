'use client';
import { useEffect, useState } from 'react';
import { Icon } from '@whitebank/ui/icons';
import { Shell } from '@/components/Shell';
import { Badge, Button, Card, ErrorBanner, ListState, PageHeader, ViewDialog, toast } from '@whitebank/ui/ui';
import { api } from '@whitebank/ui/api';

type Mode = 'normal' | 'outage' | 'timeout';
const MODE_LABEL: Record<Mode, string> = { normal: 'Normal', outage: 'Outage', timeout: 'Timeout' };
/** Where in the loan flow the API calls each service (shown in the info dialog). */
const USED: Record<string, { when: string; who: string }> = {
  credit_bureau: { when: 'Automated decision, right after an application is submitted.', who: 'Pulls the credit score and existing debts that the rule set uses to grade the applicant.' },
  kyc_aml: { when: 'Automated decision, together with the credit bureau check.', who: 'Confirms the applicant is who they say they are and is not on a sanctions or watch list.' },
  core_banking: { when: 'Loan quote on the application, the disclosure at borrower acceptance, and booking.', who: 'Computes the amortization quote, then creates the loan account and its repayment schedule.' },
  disbursement: { when: 'After booking, when the funds are released.', who: 'Sends the loan proceeds to the borrower account. Runs once per loan, even on retry.' },
  statement_analysis: { when: 'When an officer asks for more information and bank statements are uploaded.', who: 'Reads the statements to confirm salary and recurring obligations for the review.' },
  e_signature: { when: 'Borrower acceptance, after the loan is approved and before booking.', who: 'Records that the borrower signed the loan disclosure.' },
};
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
  const [rows, setRows] = useState<{ service: string; mode: Mode }[] | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [error, setError] = useState<unknown>(null);
  const [about, setAbout] = useState<string | null>(null);
  const load = () => { setLoadError(null); api<{ service: string; mode: Mode }[]>('/simulators').then(setRows).catch(setLoadError); };
  // eslint-disable-next-line react-hooks/set-state-in-effect -- first load on mount
  useEffect(load, []);
  const set = async (service: string, mode: Mode) => {
    setError(null);
    try {
      await api(`/simulators/${service}`, { method: 'PUT', body: { mode } });
      setRows((r) => (r ?? []).map((x) => (x.service === service ? { ...x, mode } : x)));
      toast.success(`${INFO[service]?.name ?? 'Service'}: ${MODE_LABEL[mode]}`, mode === 'normal' ? 'Back to normal for every user.' : 'Applies to every user until switched back.');
    } catch (e) { setError(e); toast.error(e); }
  };
  return (
    <div className="stack">
      <ErrorBanner error={error} />
      {!rows && <div className="card"><ListState loading={!loadError} error={loadError} onRetry={load} empty={false}>{null}</ListState></div>}
      <div className="sim-grid">
        {(rows ?? []).map((r) => (
          <Card key={r.service} title={INFO[r.service]?.name ?? r.service} actions={<span className="inline-flex items-center gap-1.5">
            <Badge tone={r.mode === 'normal' ? 'green' : 'red'}>{MODE_LABEL[r.mode]}</Badge>
            <button type="button" className="sim-info" aria-label={`What is ${INFO[r.service]?.name ?? r.service} for?`} title="What is this for?" onClick={() => setAbout(r.service)}><Icon.info /></button>
          </span>}>
            <div className="sim">
              <h4>Simulation mode</h4>
              <p>{INFO[r.service]?.effect[r.mode]}</p>
              <div className="seg" role="group" aria-label="Simulation mode">
                {(['normal', 'outage', 'timeout'] as Mode[]).map((m) => (
                  <Button key={m} size="sm" variant={r.mode === m ? 'primary' : 'ghost'} aria-pressed={r.mode === m} onClick={() => set(r.service, m)}>{MODE_LABEL[m]}</Button>
                ))}
              </div>
            </div>
            <p className="muted mono mt-2.5 mb-0 text-xs">Interface: {INFO[r.service]?.port}</p>
          </Card>
        ))}
      </div>
      <ViewDialog open={about !== null} title={about ? INFO[about]?.name ?? about : ''} onClose={() => setAbout(null)}>
        {about && (
          <div className="stack gap-3">
            <div><h4 className="mt-0 mb-1">What it does</h4><p className="m-0">{USED[about]?.who}</p></div>
            <div><h4 className="mt-0 mb-1">When the loan flow uses it</h4><p className="m-0">{USED[about]?.when}</p></div>
            <div>
              <h4 className="mt-0 mb-1">What each mode does</h4>
              <ul className="m-0 pl-[18px]">
                {(['normal', 'outage', 'timeout'] as Mode[]).map((m) => <li key={m}><b>{MODE_LABEL[m]}:</b> {INFO[about]?.effect[m]}</li>)}
              </ul>
            </div>
          </div>
        )}
      </ViewDialog>
    </div>
  );
}
