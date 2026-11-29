'use client';
import { useEffect, useState } from 'react';
import { api } from '@whitebank/ui/api';
import { centavosToPesosInput, dateTime, labelOf, newIdempotencyKey, OVERRIDE_REASON_LABEL, pesosToCentavos, php, rateOf, RECOMMEND_ACTION_LABEL } from '@whitebank/ui/format';
import { useSession } from '@whitebank/ui/session';
import type { CaseDetail, Quote, User } from '@whitebank/ui/types';
import { ApplicationForm } from '../ApplicationForm';
import { can, noteFor, type CaseAction } from '@whitebank/ui/can';
import { confirmSummary, outcomeToast } from '@whitebank/ui/action-text';
import { Controller, useServerErrors, useWatch, useZodForm } from '@whitebank/ui/form';
import { infoRequestSchema, type InfoRequestValues } from '@whitebank/ui/schemas/case';
import { approvalSchema, type ApprovalValues, isOverride, recommendationSchema, type RecommendationValues } from '@whitebank/ui/schemas/decision';
import { Badge, Banner, Button, Card, Checkbox, ConfirmDialog, ErrorBanner, Field, Input, Kv, MoneyInput, Note, PanelDialog, ProblemBanner, Select, Textarea, toast } from '@whitebank/ui/ui';

type Props = { detail: CaseDetail; reload: (d?: CaseDetail) => void };

/**
 * Shows only the actions this user can use on this case, all decided by `can()` (spec permission-aware-actions): no
 * disabled buttons, and a short note where maker-checker, the authority limit or the supervisor rule stops them.
 * Cosmetic only: the API checks the same rules on every call.
 */
export function ActionPanel({ detail, reload }: Props) {
  const { user } = useSession();
  if (!user) return null;
  const show = (a: CaseAction) => can(user, a, detail).show;
  const app = detail.application;
  if (show('editDraft')) return <ApplicationForm existing={app} onSaved={() => reload()} onSubmitted={() => reload()} />;
  if (show('retryDecision')) return <SimpleAction detail={detail} reload={reload} action="retryDecision" title="Retry credit decision" path="retry-decision" button="Retry decision"
    text="Runs the decision again (calls the simulated KYC and AML screening and the bureau). If either is still down the case stays in manual review; nothing is declined." />;
  if (show('recommend')) return <><InfoRequestForm detail={detail} reload={reload} /><RecommendForm detail={detail} reload={reload} /></>;
  if (show('simulateUpload')) return <SimpleAction detail={detail} reload={reload} action="simulateUpload" title="Waiting for the borrower" path="simulate-borrower-upload" button="Simulate borrower upload"
    text="There is no borrower app in this release. This stands in for the borrower uploading the requested documents; bank statements are then analysed by the simulated provider and the case returns to review." />;
  if (show('recordAcceptance')) return <AcceptanceAction detail={detail} reload={reload} />;

  const approval: CaseAction[] = ['approve', 'decline', 'return'];
  if (approval.some(show)) return <ApprovalForm detail={detail} reload={reload} user={user} allowed={approval.filter(show)} />;
  const approvalNote = noteFor(user, approval, detail);
  if (approvalNote) return <BlockedCard tag="Approval decision" note={approvalNote} detail={detail} />;

  if (show('prepareBooking')) return <SimpleAction detail={detail} reload={reload} action="prepareBooking" title="Prepare booking (maker)" path="booking/prepare" button="Prepare booking"
    text={`Pre-booking check: approved terms ${php(app.approvedAmountCentavos)}, ${app.approvedTenorMonths} months, ${rateOf(app)}; borrower has signed. A loan operations supervisor who did not prepare it must confirm before the loan is booked and money is released.`} />;
  const checker: CaseAction[] = ['confirmBooking', 'retryBooking'];
  const checkerAction = checker.find(show);
  if (checkerAction) return <ConfirmBooking detail={detail} reload={reload} action={checkerAction} />;
  const checkerNote = noteFor(user, checker, detail);
  if (checkerNote) return <BlockedCard tag="Booking check" note={checkerNote} detail={detail} />;
  return null;
}

/** A header button that opens a form in a panel dialog. The dialog closes by itself when the case moves on. */
function Launch({ label, title, variant = 'primary', children }: { label: string; title: string; variant?: 'primary' | 'secondary'; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>{label}</Button>
      <PanelDialog open={open} title={title} onClose={() => setOpen(false)}>{children}</PanelDialog>
    </>
  );
}

/**
 * The case's actions as buttons for the page header, level with the customer's name (Andrei's review: no side column).
 * One-step actions open their confirm dialog directly; actions with a form open it in a panel dialog. Same `can()`
 * rules as before: only what this user can use is shown. The draft form stays on the page (`ActionPanel`).
 */
export function CaseActions({ detail, reload }: Props) {
  const { user } = useSession();
  if (!user) return null;
  const show = (a: CaseAction) => can(user, a, detail).show;
  const app = detail.application;
  const approval: CaseAction[] = ['approve', 'decline', 'return'];
  const checkerAction = (['confirmBooking', 'retryBooking'] as CaseAction[]).find(show);
  return (
    <>
      {show('retryDecision') && <SimpleAction compact detail={detail} reload={reload} action="retryDecision" title="" path="retry-decision" button="Retry decision"
        text="Runs the decision again (calls the simulated KYC and AML screening and the bureau). If either is still down the case stays in manual review; nothing is declined." />}
      {show('requestInfo') && <Launch variant="secondary" label="Request documents" title="Request documents from the borrower"><InfoRequestForm detail={detail} reload={reload} /></Launch>}
      {show('recommend') && <Launch label="Recommend decision" title="Recommend a decision"><RecommendForm detail={detail} reload={reload} /></Launch>}
      {show('simulateUpload') && <SimpleAction compact detail={detail} reload={reload} action="simulateUpload" title="" path="simulate-borrower-upload" button="Simulate borrower upload"
        text="There is no borrower app in this release. This stands in for the borrower uploading the requested documents; bank statements are then analysed and the case returns to review." />}
      {show('recordAcceptance') && <Launch label="Record acceptance" title="Borrower acceptance and e-signature"><AcceptanceAction detail={detail} reload={reload} /></Launch>}
      {approval.some(show) && <Launch label="Review and decide" title="Your decision"><ApprovalForm detail={detail} reload={reload} user={user} allowed={approval.filter(show)} /></Launch>}
      {show('prepareBooking') && <SimpleAction compact detail={detail} reload={reload} action="prepareBooking" title="" path="booking/prepare" button="Prepare booking"
        text={`Pre-booking check: approved terms ${php(app.approvedAmountCentavos)}, ${app.approvedTenorMonths} months, ${rateOf(app)}; borrower has signed. A loan operations supervisor who did not prepare it must confirm before the loan is booked.`} />}
      {checkerAction && <ConfirmBooking compact detail={detail} reload={reload} action={checkerAction} />}
      {show('duplicateCheck') && <Launch variant="secondary" label="Duplicate check" title="Duplicate protection check"><DuplicateCheck detail={detail} /></Launch>}
    </>
  );
}

/** Why this user has no action here (maker-checker, authority limit, supervisor rule), or null. Shown under the status. */
export function CaseActionNote({ detail }: { detail: CaseDetail }) {
  const { user } = useSession();
  if (!user) return null;
  const note = noteFor(user, ['approve', 'decline', 'return', 'confirmBooking', 'retryBooking'], detail);
  return note ? <div className="case-note"><Note>{note}</Note></div> : null;
}

/** Read-only card in place of actions this user cannot take on this case, with the reason (no buttons). */
function BlockedCard({ tag, note, detail }: { tag: string; note: string; detail: CaseDetail }) {
  const rec = detail.recommendations.find((r) => r.active);
  return (
    <Card className="next-card" title="Next action" tag={tag}>
      <div className="stack gap-2">
        {detail.booking
          ? <p className="m-0">Prepared by <b>{detail.booking.preparedByName}</b>. Waiting for a loan operations supervisor to confirm {php(detail.application.approvedAmountCentavos)}.</p>
          : rec && <p className="m-0"><b>{rec.officerName}</b> recommends <b>{RECOMMEND_ACTION_LABEL[rec.action]?.toLowerCase() ?? 'a decision'}</b>{rec.amountCentavos ? ` ${php(rec.amountCentavos)} over ${rec.tenorMonths} months` : ''}.</p>}
        <Note>{note}</Note>
      </div>
    </Card>
  );
}

function SimpleAction({ detail, reload, action, title, path, button, text, compact }: Props & { action: CaseAction; title: string; path: string; button: string; text: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const next = await api<CaseDetail>(`/applications/${detail.application.id}/${path}`, { method: 'POST' });
      const t = outcomeToast(action, detail, { status: next.application.status });
      toast.success(t.title, t.description);
      reload(next);
      setOpen(false);
    } catch (e) { setError(e); toast.error(e); }
    setBusy(false);
  };
  const c = confirmSummary(action, detail);
  if (compact) {
    return (
      <>
        <Button onClick={() => { setError(null); setOpen(true); }}>{button}</Button>
        <ConfirmDialog open={open} title={c.title} confirmLabel={c.confirmLabel} summary={c.rows} busy={busy} onConfirm={run} onCancel={() => setOpen(false)}>
          <p className="mt-0">{text}</p>
          <p className="muted m-0">{c.consequence}</p>
          {error ? <div className="mt-2.5"><ErrorBanner error={error} /></div> : null}
        </ConfirmDialog>
      </>
    );
  }
  return (
    <Card className="next-card" title="Next action" tag={title}>
      <p className="mt-0">{text}</p>
      <ErrorBanner error={error} />
      <div className="acts mt-2.5"><Button onClick={() => { setError(null); setOpen(true); }}>{button}</Button></div>
      <ConfirmDialog open={open} title={c.title} confirmLabel={c.confirmLabel} summary={c.rows} busy={busy} onConfirm={run} onCancel={() => setOpen(false)}><p className="muted m-0">{c.consequence}</p></ConfirmDialog>
    </Card>
  );
}

export const DOCS: { code: InfoRequestValues['documents'][number]; label: string }[] = [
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
      const next = await api<CaseDetail>(`/applications/${detail.application.id}/info-request`, { method: 'POST', body: pending });
      const t = outcomeToast('requestInfo', detail);
      toast.success(t.title, t.description);
      reload(next);
    } catch (e) { fail(e); toast.error(e); } finally { setBusy(false); setPending(null); }
  };
  return (
    <Card title="Request information">
      <p className="muted mt-0 mb-2 text-[13px]">Ask the borrower for documents before recommending. The case waits and its SLA timer pauses.</p>
      <Controller control={form.control} name="documents" render={({ field }) => (
        <>
          {DOCS.map((d) => (
            <Checkbox key={d.code} checked={field.value.includes(d.code)} label={d.label}
              onCheckedChange={(on) => field.onChange(on ? [...field.value, d.code] : field.value.filter((x) => x !== d.code))} />
          ))}
        </>
      )} />
      {errors.documents?.message && <p className="text-xs font-semibold text-destructive mt-0 mb-2" role="alert">{errors.documents.message}</p>}
      <Field label="Message to the borrower" required error={errors.message?.message}>
        <Textarea maxLength={500} aria-invalid={!!errors.message || undefined} {...form.register('message')} />
      </Field>
      <ProblemBanner problem={problem} />
      <Button variant="secondary" onClick={form.handleSubmit((v) => { clear(); setPending(v); })}>Request documents</Button>
      {(() => {
        const c = confirmSummary('requestInfo', detail, { documents: pending?.documents.map((x) => DOCS.find((d) => d.code === x)?.label ?? x) });
        return (
          <ConfirmDialog open={!!pending} title={c.title} confirmLabel={c.confirmLabel} summary={c.rows} busy={busy} onConfirm={send} onCancel={() => setPending(null)}>
            <p className="muted m-0">{c.consequence} The request appears in the borrower&apos;s app (simulated).</p>
          </ConfirmDialog>
        );
      })()}
    </Card>
  );
}

const NO_REASON = '__none';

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
      const next = await api<CaseDetail>(`/applications/${app.id}/recommendation`, {
        method: 'POST',
        body: {
          action: pending.action, ...(pending.action === 'COUNTER_OFFER' ? { amountCentavos: sent.amt, tenorMonths: sent.ten } : {}),
          ...(pendingOverride && pending.overrideReasonCode ? { overrideReasonCode: pending.overrideReasonCode } : {}), ...(pending.note.trim() ? { note: pending.note.trim() } : {}),
        },
      });
      const t = outcomeToast('recommend', detail);
      toast.success(t.title, t.description);
      reload(next);
    } catch (e) { fail(e); toast.error(e); } finally { setBusy(false); setPending(null); }
  };

  return (
    <Card className="next-card" title="Next action" tag="Recommend a decision">
      <p className="mt-0">Review the evidence, then send a recommendation to an approver.</p>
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
      <div className="mb-3">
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
      <div className="acts mt-2.5"><Button onClick={form.handleSubmit((v) => { clear(); setPending(v); })}>Recommend decision</Button></div>
      {(() => {
        const c = confirmSummary('recommend', detail, { recommend: pending ? { action: pending.action, amountCentavos: sent?.amt ?? null, tenorMonths: sent?.ten ?? null } : undefined });
        return (
          <ConfirmDialog open={!!pending} title={c.title} confirmLabel={c.confirmLabel} summary={c.rows} busy={busy} onConfirm={send} onCancel={() => setPending(null)}>
            {pendingOverride && pending?.overrideReasonCode && <p className="mt-0">This is an override ({labelOf(OVERRIDE_REASON_LABEL, pending.overrideReasonCode)}).</p>}
            <p className="muted m-0">{c.consequence}</p>
          </ConfirmDialog>
        );
      })()}
    </Card>
  );
}

const DECISION_ACTION = { APPROVE: 'approve', DECLINE: 'decline', RETURN: 'return' } as const satisfies Record<ApprovalValues['decision'], CaseAction>;

function ApprovalForm({ detail, reload, user, allowed }: Props & { user: User; allowed: CaseAction[] }) {
  const rec = detail.recommendations.find((r) => r.active);
  const form = useZodForm(approvalSchema, { defaultValues: { decision: 'APPROVE', note: '' } });
  const { errors } = form.formState;
  const { problem, clear, fail } = useServerErrors(form);
  const [pending, setPending] = useState<ApprovalValues | null>(null);
  const [busy, setBusy] = useState(false);
  if (!rec) return null;
  const limit = user.authorityLimitCentavos ?? 0;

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
      const next = await api<CaseDetail>(`/applications/${detail.application.id}/approval`, { method: 'POST', body: { action: pending.decision, ...(pending.note.trim() ? { note: pending.note.trim() } : {}) } });
      const t = outcomeToast(DECISION_ACTION[pending.decision], detail);
      toast.success(t.title, t.description);
      reload(next);
    } catch (e) { fail(e); toast.error(e); } finally { setBusy(false); setPending(null); }
  };

  const amount = rec.amountCentavos ?? 0;
  const usedPct = limit > 0 ? Math.min(100, Math.round((amount * 100) / limit)) : 100;
  const REC = { APPROVE: ['Approve', 'ok'], COUNTER_OFFER: ['Counter-offer', 'info'], DECLINE: ['Decline', 'bad'] } as const;
  const [recLabel, recTone] = REC[rec.action as keyof typeof REC] ?? [rec.action, 'info'];
  const canSendBack = allowed.includes('return') || allowed.includes('decline');

  return (
    <Card title="Your decision" tag="Approval" className="next-card">
      <div className="decide">
      <section className="rec" aria-label="Officer recommendation">
        <div className="rec-head">
          <span className="lbl">Recommendation</span>
          <span className={`pill ${recTone}`}>{recLabel}</span>
        </div>
        {rec.amountCentavos
          ? <p className="rec-amt">{php(rec.amountCentavos)}<small> over {rec.tenorMonths} months</small></p>
          : <p className="rec-amt sm">Decline, no amount</p>}
        <p className="muted m-0 text-[13px]">By <b className="strong">{rec.officerName}</b> · {dateTime(rec.createdAt)}</p>
        {rec.isOverride && <div className="mt-2.5"><Banner tone="warn" title={`Override (${labelOf(OVERRIDE_REASON_LABEL, rec.overrideReasonCode)}):`}>{rec.note}</Banner></div>}
        {!rec.isOverride && rec.note && <blockquote className="rec-note">{rec.note}</blockquote>}
      </section>

      {rec.amountCentavos ? (
        <section className="limit" aria-label="Your approval authority">
          <div className="limit-row"><span>Your approval limit</span><b className="money">{php(limit)}</b></div>
          <div className="limit-meter" role="img" aria-label={`${usedPct}% of your limit`}><i style={{ width: `${usedPct}%` }} /></div>
          <small className="muted">Within your limit · {php(limit - amount)} to spare</small>
        </section>
      ) : null}

      {allowed.includes('approve') && (
        <Button className="w-full py-2.5" onClick={() => choose('APPROVE')}>Approve {rec.amountCentavos ? php(rec.amountCentavos) : ''}</Button>
      )}

      {canSendBack && (
        <div className="sendback">
          <p className="sendback-t"><span>{allowed.includes('approve') ? 'Or send it back' : 'Send it back'}</span></p>
          <Field label="Note" hint="Required to decline or return, at least 5 characters. The officer sees it." error={errors.note?.message}>
            <Textarea rows={3} maxLength={1000} placeholder="e.g. Payslip income does not support the amount" aria-invalid={!!errors.note || undefined} {...form.register('note')} />
          </Field>
          <div className="sendback-btns">
            {allowed.includes('return') && <Button variant="secondary" onClick={() => choose('RETURN')}>Return to officer</Button>}
            {allowed.includes('decline') && <Button variant="danger" onClick={() => choose('DECLINE')}>Decline</Button>}
          </div>
        </div>
      )}
      <ProblemBanner problem={problem} />
      </div>
      {(() => {
        const c = confirmSummary(DECISION_ACTION[pending?.decision ?? 'APPROVE'], detail, { note: pending?.note });
        return (
          <ConfirmDialog open={!!pending} danger={c.danger} title={c.title} confirmLabel={c.confirmLabel} summary={c.rows} busy={busy} onConfirm={send} onCancel={() => setPending(null)}>
            <p className="muted m-0">{c.consequence}</p>
          </ConfirmDialog>
        );
      })()}
    </Card>
  );
}

/**
 * Checker step, shown only to a supervisor who did not prepare the booking (`can()`). One Idempotency-Key per attempt
 * series, kept until success, so a double-click or a retry after a timeout is recognised by the server.
 */
function ConfirmBooking({ detail, reload, action, compact }: Props & { action: CaseAction; compact?: boolean }) {
  // One key per opened panel; it never changes while the panel lives, so state with a lazy initializer is enough.
  const [idempotencyKey] = useState(newIdempotencyKey);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [result, setResult] = useState<{ replayed: boolean; loanAccount: { coreReference: string } } | null>(null);
  const failed = action === 'retryBooking';

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ replayed: boolean; loanAccount: { coreReference: string } }>(`/applications/${detail.application.id}/booking/confirm`, { method: 'POST', headers: { 'Idempotency-Key': idempotencyKey } });
      setResult(r);
      const t = outcomeToast(action, detail, { replayed: r.replayed, coreReference: r.loanAccount.coreReference });
      toast.success(t.title, t.description);
      reload();
      setOpen(false);
    } catch (e) {
      setError(e);
      toast.error(e);
      reload();
    }
    setBusy(false);
  };
  const c = confirmSummary(action, detail);

  if (compact) {
    return (
      <>
        <Button onClick={() => { setError(null); setOpen(true); }}>{failed ? 'Retry booking' : 'Confirm booking'}</Button>
        <ConfirmDialog open={open} title={c.title} confirmLabel={c.confirmLabel} summary={c.rows} busy={busy} onConfirm={send} onCancel={() => setOpen(false)}>
          {failed && detail.booking?.lastError && <div className="mb-2.5"><Banner tone="warn" title="Last attempt failed.">{detail.booking.lastError}. Retrying is safe: core returns the loan it already created instead of making a second one.</Banner></div>}
          <p className="mt-0">Books the loan in the simulated core banking system and releases {php(detail.application.approvedAmountCentavos)} through the simulated disbursement service.</p>
          <p className="muted m-0">{c.consequence}</p>
          <p className="muted mt-2 mb-0 text-xs">Idempotency-Key: <span className="mono">{idempotencyKey}</span></p>
          {error ? <div className="mt-2.5"><ErrorBanner error={error} /></div> : null}
        </ConfirmDialog>
      </>
    );
  }

  return (
    <Card className="next-card" title="Next action" tag={failed ? 'Retry booking (checker)' : 'Confirm booking (checker)'}>
      <div className="stack gap-2">
        <p className="m-0">Prepared by <b>{detail.booking?.preparedByName}</b>. Confirming books the loan in the simulated core banking system and releases {php(detail.application.approvedAmountCentavos)} through the simulated disbursement service.</p>
        {failed && detail.booking?.lastError && <Banner tone="warn" title="Last attempt failed.">{detail.booking.lastError}. Retrying is safe: the same booking key goes to core banking, which returns the loan it already created instead of making a second one.</Banner>}
        <p className="muted m-0 text-xs">Idempotency-Key: <span className="mono">{idempotencyKey}</span></p>
        <ErrorBanner error={error} />
        {result && <Banner tone="ok" title={result.replayed ? 'Replayed.' : 'Booked.'}>{result.replayed ? 'The server returned the stored result for this key. Nothing new was created.' : `${result.loanAccount.coreReference} booked and disbursed.`}</Banner>}
      </div>
      <div className="acts mt-2.5">
        <Button onClick={() => { setError(null); setOpen(true); }}>{failed ? 'Retry booking' : 'Confirm booking'}</Button>
      </div>
      <ConfirmDialog open={open} title={c.title} confirmLabel={c.confirmLabel} summary={c.rows} busy={busy} onConfirm={send} onCancel={() => setOpen(false)}>
        <p className="muted m-0">{c.consequence}</p>
      </ConfirmDialog>
    </Card>
  );
}

/** After disbursement: re-send the last confirm with the same key to show duplicate protection on camera. */
export function DuplicateCheck({ detail }: { detail: CaseDetail }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const { user } = useSession();
  if (!user || !can(user, 'duplicateCheck', detail).show) return null;
  const tryAgain = async () => {
    setError(null);
    setMsg(null);
    try {
      await api(`/applications/${detail.application.id}/booking/confirm`, { method: 'POST', headers: { 'Idempotency-Key': newIdempotencyKey() } });
    } catch (e) { setError(e); }
  };
  return (
    <Card title="Duplicate protection check" tag="Loan operations">
      <p className="mt-0">Send another booking request for this already-disbursed loan. The server must refuse it; no second account or payout is created.</p>
      <ErrorBanner error={error} />
      {msg && <p>{msg}</p>}
      <div className="acts mt-2.5"><Button variant="secondary" onClick={tryAgain}>Send a second booking request</Button></div>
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
    try {
      const next = await api<CaseDetail>(`/applications/${detail.application.id}/acceptance`, { method: 'POST' });
      const t = outcomeToast('recordAcceptance', detail);
      toast.success(t.title, t.description);
      reload(next);
      setOpen(false);
    } catch (e) { setError(e); toast.error(e); }
    setBusy(false);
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
    <Kv tight items={rows} />
  );
  return (
    <Card className="next-card" title="Next action" tag="Borrower acceptance">
      <p className="mt-0">Show the borrower this disclosure statement, then record that they accepted and signed. Figures come from core banking (simulated); e-signature is simulated.</p>
      {quote ? <div className="sim mb-2.5"><h4>Disclosure statement</h4>{table}</div> : !error && <p className="muted">Loading disclosure...</p>}
      <ErrorBanner error={error} />
      <div className="acts mt-2.5"><Button disabled={!quote} onClick={() => { setError(null); setOpen(true); }}>Record acceptance and e-signature</Button></div>
      <ConfirmDialog open={open} title="Record acceptance and e-signature?" confirmLabel="Record acceptance" summary={confirmSummary('recordAcceptance', detail).rows} busy={busy} onConfirm={run} onCancel={() => setOpen(false)}>
        <p className="mt-0">Confirm the borrower reviewed the disclosure below, accepted the offer and signed.</p>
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
