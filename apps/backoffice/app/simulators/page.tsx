'use client';
import { useEffect, useState } from 'react';
import { Icon } from '@whitebank/ui/icons';
import { Shell } from '@/components/Shell';
import { Badge, Button, Card, ErrorBanner, ListState, PageHeader, ViewDialog, toast } from '@whitebank/ui/ui';
import { api } from '@whitebank/ui/api';
import { serviceSummary, type Mode } from '@/lib/summary';

const MODE_LABEL: Record<Mode, string> = { normal: 'Normal', outage: 'Outage', timeout: 'Timeout' };
/** Where in the loan flow the API calls each service (shown in the info dialog). */
const USED: Record<string, { when: string; who: string }> = {
  credit_bureau: { when: 'Automated decision, right after an application is submitted.', who: 'Pulls the credit score and existing debts that the rule set uses to grade the applicant.' },
  kyc_aml: { when: 'Automated decision, together with the credit bureau check; and when Compliance exports an AML escalation.', who: 'Confirms the applicant is who they say they are and is not on a sanctions or watch list, and receives reviewed AML escalations.' },
  core_banking: { when: 'Loan quote on the application, the disclosure at borrower acceptance, and booking.', who: 'Computes the amortization quote, then creates the loan account and its repayment schedule.' },
  disbursement: { when: 'After booking, when the funds are released.', who: 'Sends the loan proceeds to the borrower account. Runs once per loan, even on retry.' },
  statement_analysis: { when: 'When an officer asks for more information and bank statements are uploaded.', who: 'Reads the statements to confirm salary and recurring obligations for the review.' },
  e_signature: { when: 'Borrower acceptance, after the loan is approved and before booking.', who: 'Records that the borrower signed the loan disclosure.' },
  ocr: { when: 'Scanning an ID or payslip on a draft, and partner spreadsheet or email intake.', who: 'Reads the document and returns the fields it found, with a confidence for intake files.' },
  appraisal: { when: 'When a loan officer requests the appraisal of a home loan collateral.', who: 'Returns the appraised value of the property, from which the loan-to-value is computed.' },
  delinquency_feed: { when: 'When collections loads the daily delinquency feed.', who: 'Lists the serviced loans that are past due, with their balance and contact history.' },
  core_servicing: { when: 'When an approver approves a restructure or a write-off.', who: 'Books the restructure or write-off in core banking, once per request even on retry.' },
};
const INFO: Record<string, { name: string; port: string; effect: Record<Mode, string> }> = {
  credit_bureau: { name: 'Credit bureau', port: 'CreditBureauPort', effect: { normal: 'Returns synthetic bureau reports.', outage: 'New decisions go to Pending manual review. Nothing is declined because of the outage.', timeout: 'No response in time: same as outage, manual review.' } },
  kyc_aml: { name: 'KYC and AML screening', port: 'KycAmlPort', effect: { normal: 'Checks identity and screens the name against sanctions and watchlists.', outage: 'New decisions go to Pending manual review. Nothing is declined because of the outage; a knockout such as age still declines.', timeout: 'No response in time: same as outage, manual review.' } },
  core_banking: { name: 'Core banking', port: 'CoreBankingPort', effect: { normal: 'Creates loan accounts and repayment schedules.', outage: 'Booking fails before anything is created. Retry is safe.', timeout: 'Creates the loan, then the response is lost. Retry recovers that same loan; no duplicate.' } },
  disbursement: { name: 'Disbursement', port: 'DisbursementPort', effect: { normal: 'Releases funds to the borrower (simulated).', outage: 'Payout fails; the loan stays booked. Retry pays out once.', timeout: 'Pays, then the response is lost. Retry finds the same payout.' } },
  statement_analysis: { name: 'Bank statement analysis', port: 'StatementAnalysisPort', effect: { normal: 'Confirms salary and recurring obligations from uploaded statements.', outage: 'The upload cannot be analysed; the case keeps waiting. Retry is safe.', timeout: 'No response in time: same as outage.' } },
  e_signature: { name: 'E-signature', port: 'ESignaturePort', effect: { normal: 'Records the borrower signature.', outage: 'Borrower acceptance cannot be recorded until restored.', timeout: 'Acceptance fails with a timeout.' } },
  ocr: { name: 'Document reader (OCR)', port: 'OcrPort', effect: { normal: 'Reads IDs, payslips and intake files.', outage: 'Scans and intake uploads fail; nothing is recorded and no draft is created. Retry is safe.', timeout: 'No response in time: same as outage.' } },
  appraisal: { name: 'Property appraisal', port: 'AppraisalPort', effect: { normal: 'Returns the appraised value of a collateral.', outage: 'The appraisal fails and no value is stored. Retry is safe.', timeout: 'No response in time: same as outage.' } },
  delinquency_feed: { name: 'Delinquency feed', port: 'DelinquencyFeedPort', effect: { normal: 'Returns the daily list of past-due loans.', outage: 'The feed cannot be loaded and no account is created. Retry is safe.', timeout: 'No response in time: same as outage.' } },
  core_servicing: { name: 'Core banking servicing', port: 'CoreServicingPort', effect: { normal: 'Books restructures and write-offs.', outage: 'Booking fails before anything is booked; the request stays pending. Retry is safe.', timeout: 'Books, then the response is lost. Retry finds the same booking; no duplicate.' } },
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
  const summary = rows ? serviceSummary(rows, (s) => INFO[s]?.name ?? s) : null;
  const [resetting, setResetting] = useState(false);
  /**
   * "Set all to normal" (spec staff-screen-layout): the existing per-service mode change for each service not in
   * Normal, one at a time, then one outcome message. On a failure the problem text shows and the modes are read again
   * from the API, so the screen shows what the API reports, not what was hoped for.
   */
  const setAllNormal = async () => {
    if (!summary || summary.allNormal) return;
    setError(null);
    setResetting(true);
    try {
      for (const r of summary.notNormal) {
        await api(`/simulators/${r.service}`, { method: 'PUT', body: { mode: 'normal' } });
        setRows((cur) => (cur ?? []).map((x) => (x.service === r.service ? { ...x, mode: 'normal' } : x)));
      }
      toast.success('All services set to normal', 'Applies to every user.');
    } catch (e) {
      setError(e);
      api<{ service: string; mode: Mode }[]>('/simulators').then(setRows).catch(() => { /* keep the modes last received */ });
    } finally {
      setResetting(false);
    }
  };
  return (
    <div className="stack">
      {summary && (
        <div className={summary.allNormal ? 'trig ok sim-sum' : 'trig sim-sum'} role="status">
          <div><b>{summary.allNormal ? 'All normal.' : 'Not normal.'}</b> {summary.text}</div>
          {!summary.allNormal && <Button variant="secondary" disabled={resetting} aria-busy={resetting || undefined} onClick={setAllNormal}>{resetting ? 'Setting...' : 'Set all to normal'}</Button>}
        </div>
      )}
      <ErrorBanner error={error} />
      {!rows && <div className="card"><ListState loading={!loadError} error={loadError} onRetry={load} empty={false}>{null}</ListState></div>}
      <div className="sim-grid">
        {(rows ?? []).map((r) => (
          <Card key={r.service} title={INFO[r.service]?.name ?? r.service} actions={<span className="inline-flex items-center gap-1.5">
            <Badge tone={r.mode === 'normal' ? 'green' : 'red'}>{MODE_LABEL[r.mode]}</Badge>
            <Button variant="ghost" size="sm" className="sim-info size-11 min-h-11 rounded-full p-0" aria-label={`What is ${INFO[r.service]?.name ?? r.service} for?`} title="What is this for?" onClick={() => setAbout(r.service)}><Icon.info /></Button>
          </span>}>
            <div className="sim">
              <h4>Simulation mode</h4>
              <p>{INFO[r.service]?.effect[r.mode]}</p>
              <div className="seg" role="group" aria-label={`${INFO[r.service]?.name ?? r.service} simulation mode`}>
                {(['normal', 'outage', 'timeout'] as Mode[]).map((m) => (
                  <Button key={m} size="sm" variant="ghost" className="min-h-11" disabled={resetting} aria-pressed={r.mode === m} onClick={() => set(r.service, m)}>{MODE_LABEL[m]}</Button>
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
