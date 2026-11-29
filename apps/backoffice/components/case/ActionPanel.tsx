'use client';
import { useEffect, useState } from 'react';
import { api } from '@whitebank/ui/api';
import { centavosToPesosInput, labelOf, newIdempotencyKey, OVERRIDE_REASON_LABEL, pesosToCentavos, php, rateOf } from '@whitebank/ui/format';
import { useSession } from '@whitebank/ui/session';
import type { CaseDetail, Quote, User } from '@whitebank/ui/types';
import { ApplicationForm } from '../ApplicationForm';
import { isLoanOps, BOOKING_CHECKER_ROLE } from '@whitebank/ui/roles';
import { confirmBlock } from '../../lib/booking';
import { Controller, useServerErrors, useWatch, useZodForm } from '@whitebank/ui/form';
import { infoRequestSchema, type InfoRequestValues } from '@whitebank/ui/schemas/case';
import { approvalSchema, type ApprovalValues, isOverride, recommendationSchema, type RecommendationValues } from '@whitebank/ui/schemas/decision';
import { Badge, Banner, Button, Card, Checkbox, ConfirmDialog, ErrorBanner, Field, Input, MoneyInput, ProblemBanner, Select, Textarea } from '@whitebank/ui/ui';

type Props = { detail: CaseDetail; reload: (d?: CaseDetail) => void };

/** Shows only the actions that make sense for this role and status. The API enforces the same rules regardless. */
export function ActionPanel({ detail, reload }: Props) {
  const { user } = useSession();
  if (!user) return null;
  const s = detail.application.status;
  if (user.role === 'BRANCH_OFFICER' && s === 'DRAFT') return <ApplicationForm existing={detail.application} onSaved={() => reload()} onSubmitted={() => reload()} />;
  if (user.role === 'LOAN_OFFICER') {
    if (s === 'DRAFT') return <ApplicationForm existing={detail.application} onSaved={() => reload()} onSubmitted={() => reload()} />;
    if (s === 'SUBMITTED' || s === 'PENDING_MANUAL_REVIEW') return <SimpleAction detail={detail} reload={reload} title="Retry credit decision" path="retry-decision" button="Retry decision"
      text="Runs the decision again (calls the simulated KYC and AML screening and the bureau). If either is still down the case stays in manual review; nothing is declined." />;
    if (s === 'REFERRED') return <><InfoRequestForm detail={detail} reload={reload} /><RecommendForm detail={detail} reload={reload} /></>;
    if (s === 'INFO_REQUESTED') return <SimpleAction detail={detail} reload={reload} title="Waiting for the borrower" path="simulate-borrower-upload" button="Simulate borrower upload"
      text="There is no borrower app in this release. This stands in for the borrower uploading the requested documents; bank statements are then analysed by the simulated provider and the case returns to review." />;
    if (s === 'APPROVED') return <AcceptanceAction detail={detail} reload={reload} />;
  }
  if (user.role === 'APPROVER' && s === 'RECOMMENDED') return <ApprovalForm detail={detail} reload={reload} user={user} />;
  if (isLoanOps(user.role)) {
    if (s === 'READY_FOR_BOOKING') return <SimpleAction detail={detail} reload={reload} title="Prepare booking (maker)" path="booking/prepare" button="Prepare booking"
      text={`Pre-booking check: approved terms ${php(detail.application.approvedAmountCentavos)}, ${detail.application.approvedTenorMonths} months, ${rateOf(detail.application)}; borrower has signed. A loan operations supervisor who did not prepare it must confirm before the loan is booked and money is released.${user.role === BOOKING_CHECKER_ROLE ? ' If you prepare it, another supervisor has to confirm it; leave it to loan operations to prepare if you are the only supervisor on shift.' : ''}`} />;
    if (s === 'BOOKING_PENDING_CHECK' || s === 'BOOKING_FAILED' || s === 'BOOKED') return <ConfirmBooking detail={detail} reload={reload} user={user} />;
  }
  return null;
}

function SimpleAction({ detail, reload, title, path, button, text }: Props & { title: string; path: string; button: string; text: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      reload(await api<CaseDetail>(`/applications/${detail.application.id}/${path}`, { method: 'POST' }));
    } catch (e) { setError(e); }
    setBusy(false);
    setOpen(false);
  };
  return (
    <Card title="Next action" tag={title}>
      <p style={{ marginTop: 0 }}>{text}</p>
      <ErrorBanner error={error} />
      <div className="acts" style={{ marginTop: 10 }}><Button onClick={() => setOpen(true)}>{button}</Button></div>
      <ConfirmDialog open={open} title={`${button}?`} confirmLabel={button} busy={busy} onConfirm={run} onCancel={() => setOpen(false)}>{text}</ConfirmDialog>
    </Card>
  );
}

const DOCS: { code: InfoRequestValues['documents'][number]; label: string }[] = [
  { code: 'BANK_STATEMENTS_3M', label: 'Bank statements, last 3 months' },
  { code: 'PAYSLIPS_2M', label: 'Payslips, last 2 months' },
  { code: 'CERTIFICATE_OF_EMPLOYMENT', label: 'Certificate of employment' },
];

/** F2 step 3: ask the borrower for documents. The request appears in the borrower's app (simulated). */
function InfoRequestForm({ detail, reload }: Props) {
  const form = useZodForm(infoRequestSchema, { defaultValues: { documents: ['BANK_STATEMENTS_3M'], message: 'Please upload your last 3 months of bank statements so we can confirm your income.' } });
  const { errors } = form.formState;
  const { problem, clear, fail } = useServerErrors(form);
  const [pending, setPending] = useState<InfoRequestValues | null>(null);
  const [busy, setBusy] = useState(false);
  const send = async () => {
    if (!pending) return;
    setBusy(true);
    clear();
    try {
      reload(await api<CaseDetail>(`/applications/${detail.application.id}/info-request`, { method: 'POST', body: pending }));
    } catch (e) { fail(e); } finally { setBusy(false); setPending(null); }
  };
  return (
    <Card title="Request information">
      <p className="muted" style={{ margin: '0 0 8px', fontSize: 12.5 }}>Ask the borrower for documents before recommending. The case waits and its SLA timer pauses.</p>
      <Controller control={form.control} name="documents" render={({ field }) => (
        <>
          {DOCS.map((d) => (
            <Checkbox key={d.code} checked={field.value.includes(d.code)} label={d.label}
              onCheckedChange={(on) => field.onChange(on ? [...field.value, d.code] : field.value.filter((x) => x !== d.code))} />
          ))}
        </>
      )} />
      {errors.documents?.message && <p className="text-xs font-semibold text-destructive" role="alert" style={{ margin: '0 0 8px' }}>{errors.documents.message}</p>}
      <Field label="Message to the borrower" required error={errors.message?.message}>
        <Textarea maxLength={500} aria-invalid={!!errors.message || undefined} {...form.register('message')} />
      </Field>
      <ProblemBanner problem={problem} />
      <Button variant="secondary" onClick={form.handleSubmit((v) => { clear(); setPending(v); })}>Request documents</Button>
      <ConfirmDialog open={!!pending} title="Send the request to the borrower?" confirmLabel="Send request" busy={busy} onConfirm={send} onCancel={() => setPending(null)}>
        <p>{pending?.documents.map((c) => DOCS.find((d) => d.code === c)?.label).join(', ')}</p>
        <p className="muted">The request appears in the borrower&apos;s app (simulated). You can recommend once the documents arrive.</p>
      </ConfirmDialog>
    </Card>
  );
}

const NO_REASON = '__none';
const ACTION_WORDS = { APPROVE: 'approve', COUNTER_OFFER: 'counter-offer', DECLINE: 'decline' } as const;

/** The officer's recommendation. Same override rule as the API (review.service): differs from the engine, so reason and note. */
function RecommendForm({ detail, reload }: Props) {
  const app = detail.application;
  const sugg = detail.latestDecision?.result.suggestion ?? null;
  const engineOutcome = detail.latestDecision?.outcome;
  const requested = { amountCentavos: app.requestedAmountCentavos, tenorMonths: app.requestedTenorMonths };
  const form = useZodForm(recommendationSchema(app.product, sugg, requested, engineOutcome), {
    defaultValues: {
      action: sugg?.action ?? 'APPROVE',
      amount: centavosToPesosInput(sugg?.amountCentavos ?? app.requestedAmountCentavos),
      tenor: String(sugg?.tenorMonths ?? app.requestedTenorMonths ?? ''),
      overrideReasonCode: '', note: '',
    },
  });
  const { errors } = form.formState;
  const { problem, clear, fail } = useServerErrors(form, { amountCentavos: 'amount', tenorMonths: 'tenor' });
  const [action, amount, tenor] = useWatch({ control: form.control, name: ['action', 'amount', 'tenor'] });
  const [reasons, setReasons] = useState<string[]>([]);
  const [pending, setPending] = useState<RecommendationValues | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api<string[]>('/catalog/override-reasons').then(setReasons).catch(() => undefined); }, []);

  const termsOf = (v: { action: string; amount: string; tenor: string }) => v.action === 'COUNTER_OFFER'
    ? { amt: pesosToCentavos(v.amount), ten: /^\d+$/.test(v.tenor.trim()) ? Number(v.tenor) : null }
    : v.action === 'APPROVE' ? { amt: app.requestedAmountCentavos, ten: app.requestedTenorMonths } : { amt: null, ten: null };
  const live = termsOf({ action, amount, tenor });
  const override = isOverride(sugg, action, live.amt, live.ten, engineOutcome);
  const sent = pending ? termsOf(pending) : null;
  // The reason code counts only when the pending terms really differ from the engine (same rule as review.service).
  const pendingOverride = !!pending && !!sent && isOverride(sugg, pending.action, sent.amt, sent.ten, engineOutcome);

  const send = async () => {
    if (!pending || !sent) return;
    setBusy(true);
    clear();
    try {
      reload(await api<CaseDetail>(`/applications/${app.id}/recommendation`, {
        method: 'POST',
        body: {
          action: pending.action, ...(pending.action === 'COUNTER_OFFER' ? { amountCentavos: sent.amt, tenorMonths: sent.ten } : {}),
          ...(pendingOverride && pending.overrideReasonCode ? { overrideReasonCode: pending.overrideReasonCode } : {}), ...(pending.note.trim() ? { note: pending.note.trim() } : {}),
        },
      }));
    } catch (e) { fail(e); } finally { setBusy(false); setPending(null); }
  };

  return (
    <Card title="Next action" tag="Recommend a decision">
      <p style={{ marginTop: 0 }}>Review the evidence, then send a recommendation to an approver.</p>
      <div className="frow">
        <Field label="Recommend" required error={errors.action?.message}>
          <Controller control={form.control} name="action" render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange} aria-label="Recommend" options={[
              ['APPROVE', `Approve as requested (${php(app.requestedAmountCentavos)} / ${app.requestedTenorMonths} mo)`], ['COUNTER_OFFER', 'Counter-offer'], ['DECLINE', 'Decline'],
            ]} />
          )} />
        </Field>
        {action === 'COUNTER_OFFER' && (
          <>
            <Field label="Amount (PHP)" required error={errors.amount?.message}><MoneyInput aria-invalid={!!errors.amount || undefined} {...form.register('amount')} /></Field>
            <Field label="Tenor (months)" required error={errors.tenor?.message}><Input inputMode="numeric" aria-invalid={!!errors.tenor || undefined} {...form.register('tenor')} /></Field>
          </>
        )}
      </div>
      <div style={{ marginBottom: 12 }}>
        {override
          ? <Banner tone="warn" title="Override.">This differs from the system recommendation, so a reason code and note are required.</Banner>
          : <Banner tone="ok" title="Matches">the system recommendation. No override reason needed.</Banner>}
      </div>
      <div className="frow">
        <Field label="Override reason" required={override} error={errors.overrideReasonCode?.message}>
          <Controller control={form.control} name="overrideReasonCode" render={({ field }) => (
            <Select value={field.value || NO_REASON} onValueChange={(v) => field.onChange(v === NO_REASON ? '' : v)} invalid={!!errors.overrideReasonCode} aria-label="Override reason"
              options={[[NO_REASON, 'None'], ...reasons.map((r): [string, string] => [r, labelOf(OVERRIDE_REASON_LABEL, r)])]} />
          )} />
        </Field>
        <Field label={`Note${override ? ' (10+ characters)' : ''}`} required={override} error={errors.note?.message}>
          <Input placeholder="e.g. Bank statements confirm salary" maxLength={1000} aria-invalid={!!errors.note || undefined} {...form.register('note')} />
        </Field>
      </div>
      <ProblemBanner problem={problem} />
      <div className="acts" style={{ marginTop: 10 }}><Button onClick={form.handleSubmit((v) => { clear(); setPending(v); })}>Recommend decision</Button></div>
      <ConfirmDialog open={!!pending} title="Send recommendation to approver?" confirmLabel="Send" busy={busy} onConfirm={send} onCancel={() => setPending(null)}>
        <p><b>{pending ? ACTION_WORDS[pending.action] : ''}</b>{sent?.amt ? ` ${php(sent.amt)} over ${sent.ten} months` : ''}.</p>
        {pendingOverride && pending?.overrideReasonCode && <p>This is an override ({labelOf(OVERRIDE_REASON_LABEL, pending.overrideReasonCode)}).</p>}
      </ConfirmDialog>
    </Card>
  );
}

function ApprovalForm({ detail, reload, user }: Props & { user: User }) {
  const rec = detail.recommendations.find((r) => r.active);
  const form = useZodForm(approvalSchema, { defaultValues: { decision: 'APPROVE', note: '' } });
  const { errors } = form.formState;
  const { problem, clear, fail } = useServerErrors(form);
  const [pending, setPending] = useState<ApprovalValues | null>(null);
  const [busy, setBusy] = useState(false);
  if (!rec) return null;
  const limit = user.authorityLimitCentavos ?? 0;
  const above = (rec.amountCentavos ?? 0) > limit;

  /** Picks the decision, then validates: decline and return need a 5+ character note (same rule as review.service). */
  const choose = (decision: ApprovalValues['decision']) => {
    form.setValue('decision', decision);
    if (decision === 'APPROVE') form.clearErrors('note');
    void form.handleSubmit((v) => { clear(); setPending(v); })();
  };

  const send = async () => {
    if (!pending) return;
    setBusy(true);
    clear();
    try {
      reload(await api<CaseDetail>(`/applications/${detail.application.id}/approval`, { method: 'POST', body: { action: pending.decision, ...(pending.note.trim() ? { note: pending.note.trim() } : {}) } }));
    } catch (e) { fail(e); } finally { setBusy(false); setPending(null); }
  };

  return (
    <Card title="Next action" tag="Approval decision">
      <div className="stack" style={{ gap: 8 }}>
        <p><b>{rec.officerName}</b> recommends <b>{rec.action.replace('_', '-').toLowerCase()}</b>{rec.amountCentavos ? ` ${php(rec.amountCentavos)} over ${rec.tenorMonths} months` : ''}.</p>
        {rec.isOverride && <Banner tone="warn" title={`Override (${labelOf(OVERRIDE_REASON_LABEL, rec.overrideReasonCode)}):`}>{rec.note}</Banner>}
        {!rec.isOverride && rec.note && <p className="muted">Note: {rec.note}</p>}
        <Banner tone="mc" title="Your approval authority:">{php(limit)}</Banner>
        {above && <Banner tone="bad" title="Above your authority.">The server will block your approval; an approver with a higher limit must approve. You can still decline or return it.</Banner>}
      </div>
      <div style={{ marginTop: 12 }}>
        <Field label="Note (required to decline or return)" error={errors.note?.message}>
          <Input maxLength={1000} aria-invalid={!!errors.note || undefined} {...form.register('note')} />
        </Field>
      </div>
      <ProblemBanner problem={problem} />
      <div className="acts" style={{ marginTop: 10 }}>
        <Button variant="secondary" onClick={() => choose('RETURN')}>Return to officer</Button>
        <Button variant="danger" onClick={() => choose('DECLINE')}>Decline</Button>
        {rec.action !== 'DECLINE' && <Button onClick={() => choose('APPROVE')}>{above ? 'Approve (will be blocked)' : 'Approve'}</Button>}
      </div>
      <ConfirmDialog open={!!pending} danger={pending?.decision === 'DECLINE'} title={pending?.decision === 'APPROVE' ? 'Approve this loan?' : pending?.decision === 'DECLINE' ? 'Decline this application?' : 'Return to the loan officer?'}
        confirmLabel={pending?.decision === 'APPROVE' ? 'Approve' : pending?.decision === 'DECLINE' ? 'Decline' : 'Return'} busy={busy} onConfirm={send} onCancel={() => setPending(null)}>
        {pending?.decision === 'APPROVE' ? <p>{php(rec.amountCentavos)} over {rec.tenorMonths} months will be approved and frozen on the application.</p> : <p>Note: {pending?.note.trim()}</p>}
      </ConfirmDialog>
    </Card>
  );
}

/**
 * Checker step. One Idempotency-Key per attempt series, kept until success, so a double-click or a retry after a
 * timeout is recognised by the server. "Send again" re-sends the same key to show the replay.
 */
function ConfirmBooking({ detail, reload, user }: Props & { user: User }) {
  // One key per opened panel; it never changes while the panel lives, so state with a lazy initializer is enough.
  const [idempotencyKey] = useState(newIdempotencyKey);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [result, setResult] = useState<{ replayed: boolean; loanAccount: { coreReference: string } } | null>(null);
  const block = confirmBlock(user, detail.booking);
  const isMaker = block?.kind === 'maker';
  const failed = detail.application.status === 'BOOKING_FAILED' || detail.application.status === 'BOOKED';

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ replayed: boolean; loanAccount: { coreReference: string } }>(`/applications/${detail.application.id}/booking/confirm`, { method: 'POST', headers: { 'Idempotency-Key': idempotencyKey } });
      setResult(r);
      reload();
    } catch (e) {
      setError(e);
      reload();
    }
    setBusy(false);
    setOpen(false);
  };

  return (
    <Card title="Next action" tag={failed ? 'Retry booking (checker)' : 'Confirm booking (checker)'}>
      <div className="stack" style={{ gap: 8 }}>
        <p style={{ margin: 0 }}>Prepared by <b>{detail.booking?.preparedByName}</b>. Confirming books the loan in the simulated core banking system and releases {php(detail.application.approvedAmountCentavos)} through the simulated disbursement service.</p>
        {failed && <Banner tone="warn" title="Last attempt failed.">{detail.booking?.lastError}. Retrying is safe: the same booking key goes to core banking, which returns the loan it already created instead of making a second one.</Banner>}
        {isMaker && <Banner tone="mc" title="Maker-checker:">{block.message}</Banner>}
        {block?.kind === 'not-supervisor' && <Banner tone="mc" title="Supervisor check:">{block.message}. You can prepare bookings and follow up exceptions; the supervisor confirms.</Banner>}
        <p className="muted" style={{ fontSize: 11.5, margin: 0 }}>Idempotency-Key: <span className="mono">{idempotencyKey}</span></p>
        <ErrorBanner error={error} />
        {result && <Banner tone="ok" title={result.replayed ? 'Replayed.' : 'Booked.'}>{result.replayed ? 'The server returned the stored result for this key. Nothing new was created.' : `${result.loanAccount.coreReference} booked and disbursed.`}</Banner>}
      </div>
      <div className="acts" style={{ marginTop: 10 }}>
        <Button variant={block ? 'secondary' : 'primary'} disabled={block?.kind === 'not-supervisor'} title={block?.kind === 'not-supervisor' ? block.message : undefined}
          onClick={() => setOpen(true)}>{isMaker ? 'Try to confirm anyway' : failed ? 'Retry booking' : 'Confirm booking'}</Button>
      </div>
      <ConfirmDialog open={open} title="Book and disburse this loan?" confirmLabel={failed ? 'Retry' : 'Book and disburse'} busy={busy} onConfirm={send} onCancel={() => setOpen(false)}>
        <p>{php(detail.application.approvedAmountCentavos)} over {detail.application.approvedTenorMonths} months at {rateOf(detail.application)}.</p>
        <p className="muted">This creates the loan account, repayment schedule and disbursement. It cannot be undone.</p>
      </ConfirmDialog>
    </Card>
  );
}

/** After disbursement: re-send the last confirm with the same key to show duplicate protection on camera. */
export function DuplicateCheck({ detail }: { detail: CaseDetail }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const { user } = useSession();
  if (user?.role !== BOOKING_CHECKER_ROLE || detail.application.status !== 'DISBURSED') return null;
  const tryAgain = async () => {
    setError(null);
    setMsg(null);
    try {
      await api(`/applications/${detail.application.id}/booking/confirm`, { method: 'POST', headers: { 'Idempotency-Key': newIdempotencyKey() } });
    } catch (e) { setError(e); }
  };
  return (
    <Card title="Duplicate protection check" tag="Loan operations">
      <p style={{ marginTop: 0 }}>Send another booking request for this already-disbursed loan. The server must refuse it; no second account or payout is created.</p>
      <ErrorBanner error={error} />
      {msg && <p>{msg}</p>}
      <div className="acts" style={{ marginTop: 10 }}><Button variant="secondary" onClick={tryAgain}>Send a second booking request</Button></div>
    </Card>
  );
}

/** LND-CMP-002: show the disclosure (from core) before the borrower's acceptance and signature are recorded. */
function AcceptanceAction({ detail, reload }: Props) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => { api<Quote>(`/applications/${detail.application.id}/offer-quote`).then(setQuote).catch(setError); }, [detail.application.id]);
  const run = async () => {
    setBusy(true);
    setError(null);
    try { reload(await api<CaseDetail>(`/applications/${detail.application.id}/acceptance`, { method: 'POST' })); } catch (e) { setError(e); }
    setBusy(false);
    setOpen(false);
  };
  const rows: [string, string][] = quote ? [
    ['Amount financed', php(quote.principalCentavos)],
    ['Add-on rate', `${rateOf(quote)} for ${quote.tenorMonths} months`],
    ['Total interest (finance charge)', php(quote.totalInterestCentavos)],
    ['Total amount payable', php(quote.totalRepayableCentavos)],
    ['Monthly installment', quote.lastInstallmentCentavos === quote.regularInstallmentCentavos ? php(quote.regularInstallmentCentavos) : `${php(quote.regularInstallmentCentavos)} (last ${php(quote.lastInstallmentCentavos)})`],
    ['Effective interest rate (indicative)', `${quote.effectiveRatePctMonthly.toFixed(2)}% per month`],
  ] : [];
  const table = (
    <dl className="kv">{rows.map(([k, v]) => <div key={k} style={{ display: 'contents' }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
  );
  return (
    <Card title="Next action" tag="Borrower acceptance">
      <p style={{ marginTop: 0 }}>Show the borrower this disclosure statement, then record that they accepted and signed. Figures come from core banking (simulated); e-signature is simulated.</p>
      {quote ? <div className="sim" style={{ marginBottom: 10 }}><h4>Disclosure statement</h4>{table}</div> : !error && <p className="muted">Loading disclosure...</p>}
      <ErrorBanner error={error} />
      <div className="acts" style={{ marginTop: 10 }}><Button disabled={!quote} onClick={() => setOpen(true)}>Record acceptance and e-signature</Button></div>
      <ConfirmDialog open={open} title="Record acceptance and e-signature?" confirmLabel="Record acceptance" busy={busy} onConfirm={run} onCancel={() => setOpen(false)}>
        <p style={{ marginTop: 0 }}>Confirm the borrower reviewed the disclosure below, accepted the offer and signed.</p>
        {table}
      </ConfirmDialog>
    </Card>
  );
}

/** LND-BKG-001: conditions precedent, evaluated by the server. */
export function ChecklistPanel({ detail }: { detail: CaseDetail }) {
  const items = detail.preBookingChecklist;
  if (!items) return null;
  const allOk = items.every((c) => c.passed);
  const booked = !!detail.loanAccount;
  return (
    <Card title="Pre-booking checklist" actions={<Badge tone={allOk ? 'green' : 'amber'}>{allOk ? (booked ? 'Checked before booking' : 'All conditions met') : `${items.filter((c) => !c.passed).length} open`}</Badge>}>
      {items.map((c) => (
        <div key={c.id} className="rr">
          <span className={`ic ${c.passed ? 'p' : 'w'}`}>{c.passed ? '✓' : '!'}</span>
          <span>{c.label}</span>
          <span className="v">{c.detail}</span>
        </div>
      ))}
    </Card>
  );
}
