'use client';
import { api } from '@whitebank/ui/api';
import { pesos0, php } from '@whitebank/ui/format';
import { Controller, FormDialog } from '@whitebank/ui/form';
import {
  callSchema, decisionNoteSchema, promiseSchema, proposeSchema, recoverySchema, rejectSchema, restructureRequestSchema, writeOffSchema,
} from '@whitebank/ui/schemas/collections';
import { Field, Input, MoneyInput, Select, Textarea } from '@whitebank/ui/ui';
import { CALL_OUTCOMES, type LoanDetail, manilaDate, restructureBookingAmount, restructureTerms, writeOffBookingAmount } from '@/lib/collections';

export type DialogKind = 'call' | 'promise' | 'request' | 'propose' | 'approveRs' | 'rejectRs' | 'recommendWo' | 'approveWo' | 'rejectWo' | 'recovery';

const TITLE: Record<DialogKind, string> = { call: 'Log a call', promise: 'Record promise to pay', request: 'Simulate borrower request', propose: 'Propose restructured terms', approveRs: 'Approve restructuring', rejectRs: 'Reject proposed terms', recommendWo: 'Recommend write-off', approveWo: 'Approve write-off', rejectWo: 'Reject write-off', recovery: 'Log recovery payment' };
const CONFIRM: Record<DialogKind, string> = { call: 'Save', promise: 'Save promise', request: 'Record request', propose: 'Send for approval', approveRs: 'Approve and book in core', rejectRs: 'Reject', recommendWo: 'Send for approval', approveWo: 'Approve and book in core', rejectWo: 'Reject', recovery: 'Record recovery' };
/** API field names that differ from the form's (the form holds pesos and months as text). */
const FIELD_MAP = { amountCentavos: 'amount', promisedDate: 'date', newTenorMonths: 'tenor', holidayMonths: 'holiday' };

const aria = (error: unknown) => (error ? true : undefined);

/**
 * One collections action on the loan page, as a form in a confirm dialog (react-hook-form with the shared Zod schemas,
 * ADR-003 R6). An invalid form never calls the API; API field errors land on the same fields. `requestKey` is new per
 * opening, so a retry after a timeout replays instead of recording twice.
 */
export function LoanActionDialog({ kind, init, requestKey, loan: d, authorityLimit, onCancel, onDone }: {
  kind: DialogKind; init: Record<string, string>; requestKey: string; loan: LoanDetail; authorityLimit: number;
  onCancel: () => void; onDone: (res: LoanDetail, message: string) => void;
}) {
  const a = d.account;
  const rs = d.restructures[0] ?? null;
  const wo = d.writeOffs.find((w) => w.status !== 'REJECTED') ?? null;
  const post = async (path: string, body: object, done: string) => {
    onDone(await api<LoanDetail>(`/collections/accounts/${a.loanNo}${path}`, { method: 'POST', body }), done);
  };
  const common = { title: TITLE[kind], confirmLabel: CONFIRM[kind], danger: kind === 'recommendWo' || kind === 'approveWo', fieldMap: FIELD_MAP, onCancel };
  const optional = (note: string) => note.trim() || undefined;

  switch (kind) {
    case 'call': return (
      <FormDialog {...common} schema={callSchema} defaultValues={{ outcome: 'SPOKE_TO_BORROWER', note: '' }}
        send={(v) => post('/calls', { outcome: v.outcome, note: optional(v.note) }, 'Call logged')}>
        {(form) => <>
          <Field label="Outcome" required error={form.formState.errors.outcome?.message}>
            <Controller control={form.control} name="outcome" render={({ field }) => <Select value={field.value} onValueChange={field.onChange} aria-label="Outcome" options={CALL_OUTCOMES} />} />
          </Field>
          <Field label="Notes" error={form.formState.errors.note?.message}><Textarea maxLength={1000} aria-invalid={aria(form.formState.errors.note)} {...form.register('note')} /></Field>
        </>}
      </FormDialog>
    );
    case 'promise': return (
      <FormDialog {...common} schema={promiseSchema(a.outstandingCentavos, manilaDate(new Date(d.contactRules.now)))} defaultValues={{ amount: init.amount ?? '', date: init.date ?? '' }}
        send={(v) => post('/promises', { amountCentavos: v.amount, promisedDate: v.date }, 'Promise to pay recorded')}>
        {(form) => <div className="frow">
          <Field label="Amount (PHP)" required error={form.formState.errors.amount?.message}><MoneyInput aria-invalid={aria(form.formState.errors.amount)} {...form.register('amount')} /></Field>
          <Field label="Pay by" required error={form.formState.errors.date?.message}><Input type="date" aria-invalid={aria(form.formState.errors.date)} {...form.register('date')} /></Field>
        </div>}
      </FormDialog>
    );
    case 'request': return (
      <FormDialog {...common} schema={restructureRequestSchema} defaultValues={{ reason: init.reason ?? '' }}
        send={(v) => post('/restructure/request', { reason: v.reason }, 'Borrower request recorded (simulated)')}>
        {(form) => <>
          <div className="sim"><h4>Simulated</h4><p>Stands in for the borrower asking in the WhiteBank app. Recorded under your name as entered on the borrower&apos;s behalf.</p></div>
          <Field label="Borrower's reason" required error={form.formState.errors.reason?.message}><Textarea maxLength={1000} aria-invalid={aria(form.formState.errors.reason)} {...form.register('reason')} /></Field>
        </>}
      </FormDialog>
    );
    case 'propose': return (
      <FormDialog {...common} schema={proposeSchema} defaultValues={{ tenor: init.tenor ?? '', holiday: init.holiday ?? '', note: '' }}
        send={(v) => post('/restructure/propose', { newTenorMonths: v.tenor, holidayMonths: v.holiday, note: optional(v.note) }, 'Sent to an approver')}>
        {(form) => {
          const tenor = form.watch('tenor');
          const est = /^\d+$/.test(tenor.trim()) && Number(tenor) > 0 ? Math.floor(a.outstandingCentavos / Number(tenor)) : null;
          return <>
            <p className="muted" style={{ marginTop: 0 }}>Goes to an approver. Once approved, the new schedule is booked in core.</p>
            <div className="frow">
              <Field label="New remaining tenor (months)" required hint="3 to 36" error={form.formState.errors.tenor?.message}><Input inputMode="numeric" aria-invalid={aria(form.formState.errors.tenor)} {...form.register('tenor')} /></Field>
              <Field label="Payment holiday (months)" required hint="0 to 3" error={form.formState.errors.holiday?.message}><Input inputMode="numeric" aria-invalid={aria(form.formState.errors.holiday)} {...form.register('holiday')} /></Field>
            </div>
            {est !== null && <div className="mc">New monthly amount about <b>{php(est)}</b> on {php(a.outstandingCentavos)} outstanding (core calculates on booking)</div>}
            <Field label="Note for the approver (optional)" error={form.formState.errors.note?.message}><Textarea maxLength={1000} {...form.register('note')} /></Field>
          </>;
        }}
      </FormDialog>
    );
    case 'approveRs': case 'approveWo': return (
      <FormDialog {...common} schema={decisionNoteSchema} defaultValues={{ note: '' }}
        send={(v) => kind === 'approveRs'
          ? post('/restructure/approve', { note: optional(v.note) }, 'Restructuring approved and booked in core')
          : post('/write-off/approve', { note: optional(v.note) }, 'Write-off approved and booked in core')}>
        {(form) => <>
          <p style={{ marginTop: 0 }}>
            {kind === 'approveRs'
              ? <>Approve {rs && restructureTerms(rs)} on an outstanding balance of {rs && php(restructureBookingAmount(rs, a))} for {a.borrowerName}. Core books the new schedule; this is recorded against your authority of {pesos0(authorityLimit)}.</>
              : <>Write off {wo && php(writeOffBookingAmount(wo, a))} for {a.borrowerName}. Core books the write-off; recoveries are tracked afterwards. Recorded against your authority of {pesos0(authorityLimit)}.</>}
          </p>
          <Field label="Note (optional)" error={form.formState.errors.note?.message}><Textarea maxLength={1000} {...form.register('note')} /></Field>
        </>}
      </FormDialog>
    );
    case 'rejectRs': case 'rejectWo': return (
      <FormDialog {...common} schema={rejectSchema} defaultValues={{ note: '' }}
        send={(v) => kind === 'rejectRs' ? post('/restructure/reject', { note: v.note }, 'Proposal rejected') : post('/write-off/reject', { note: v.note }, 'Write-off rejected')}>
        {(form) => <Field label="Reason" required hint="At least 5 characters." error={form.formState.errors.note?.message}><Textarea maxLength={1000} aria-invalid={aria(form.formState.errors.note)} {...form.register('note')} /></Field>}
      </FormDialog>
    );
    case 'recommendWo': return (
      <FormDialog {...common} schema={writeOffSchema} defaultValues={{ justification: init.justification ?? '' }}
        send={(v) => post('/write-off/recommend', { justification: v.justification }, 'Write-off sent to an approver')}>
        {(form) => <Field label="Justification" required hint="At least 10 characters." error={form.formState.errors.justification?.message}><Textarea maxLength={2000} aria-invalid={aria(form.formState.errors.justification)} {...form.register('justification')} /></Field>}
      </FormDialog>
    );
    case 'recovery': {
      const unrecovered = (wo?.amountCentavos ?? 0) - d.recoveries.reduce((t, r) => t + r.amountCentavos, 0);
      return (
        <FormDialog {...common} schema={recoverySchema(unrecovered)} defaultValues={{ amount: init.amount ?? '', note: '' }}
          send={(v) => post('/recoveries', { amountCentavos: v.amount, note: optional(v.note), idempotencyKey: requestKey }, 'Recovery recorded')}>
          {(form) => <>
            <Field label="Amount received (PHP)" required error={form.formState.errors.amount?.message}><MoneyInput aria-invalid={aria(form.formState.errors.amount)} {...form.register('amount')} /></Field>
            <Field label="Note (optional)" error={form.formState.errors.note?.message}><Textarea maxLength={1000} {...form.register('note')} /></Field>
          </>}
        </FormDialog>
      );
    }
  }
}
