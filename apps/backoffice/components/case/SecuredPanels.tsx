'use client';
import { useEffect, useState } from 'react';
import { api } from '@whitebank/ui/api';
import { confirmSummary, outcomeSummary } from '@whitebank/ui/action-text';
import { can, type CaseAction } from '@whitebank/ui/can';
import { Controller, FormDialog, useWatch, type UseFormReturn } from '@whitebank/ui/form';
import { COMMITTEE_VOTE_LABEL, dateTime, php } from '@whitebank/ui/format';
import { collateralPickSchema, committeeVoteSchema, conditionsMetSchema, lienSchema, type CommitteeVoteValues } from '@whitebank/ui/schemas/case';
import { useSession } from '@whitebank/ui/session';
import type { CaseDetail } from '@whitebank/ui/types';
import { Badge, Banner, Button, Card, ConfirmDialog, ErrorBanner, Field, Input, Kv, Select, showResult, SimTag, Textarea, toast } from '@whitebank/ui/ui';

/**
 * PRD F5 secured home loan on the case screen (change restore-full-scope, spec home-loan-committee): read-only cards
 * for the collateral and the credit committee, and header buttons that open a dialog for each action. Which buttons
 * show is decided by `can()`; the API checks role, status and the collateral rules again on every call.
 */
type Props = { detail: CaseDetail; reload: (d?: CaseDetail) => void };
type Sample = { titleNo: string; type: string; description: string; developerAccount: string };

const ltvText = (permille: number | null | undefined) => (permille == null ? '-' : `${(permille / 10).toFixed(1)}%`);

/** POSTs a case action, shows the new case and the result modal. Throws on error so the dialog can show it. */
async function post(detail: CaseDetail, reload: Props['reload'], action: CaseAction, path: string, body?: unknown) {
  const next = await api<CaseDetail>(`/applications/${detail.application.id}/${path}`, { method: 'POST', body: body ?? {} });
  reload(next);
  showResult(outcomeSummary(action, detail, { next }));
}

/** The F5 header buttons this user can use on this case. Rendered inside `CaseActions`. */
export function SecuredActions({ detail, reload }: Props) {
  const { user } = useSession();
  if (!user || !detail.application.product.secured) return null;
  const show = (a: CaseAction) => can(user, a, detail).show;
  return (
    <>
      {show('registerCollateral') && <RegisterCollateral detail={detail} reload={reload} />}
      {show('orderAppraisal') && <OrderAppraisal detail={detail} reload={reload} />}
      {show('committeeVote') && <CommitteeVoteAction detail={detail} reload={reload} />}
      {show('recordLien') && <LienAction detail={detail} reload={reload} />}
      {show('recordInsurance') && <InsuranceAction detail={detail} reload={reload} />}
      {show('conditionsMet') && <ConditionsMetAction detail={detail} reload={reload} />}
    </>
  );
}

/** Loan officer picks one of the appraiser's synthetic sample properties and registers it as the collateral. */
function RegisterCollateral({ detail, reload }: Props) {
  const [open, setOpen] = useState(false);
  const [samples, setSamples] = useState<Sample[]>([]);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => { api<Sample[]>('/catalog/sample-properties').then(setSamples).catch(setError); }, []);
  const label = (s: Sample | undefined) => (s ? `${s.description} (${s.titleNo})` : '-');
  return (
    <>
      <Button onClick={() => setOpen(true)}>Register collateral</Button>
      {open && (
        <FormDialog schema={collateralPickSchema} defaultValues={{ titleNo: samples[0]?.titleNo ?? '' }} title="Register the collateral" confirmLabel="Register collateral"
          onCancel={() => setOpen(false)}
          send={async ({ titleNo }) => {
            const s = samples.find((x) => x.titleNo === titleNo)!;
            await post(detail, reload, 'registerCollateral', 'collateral', { type: s.type, description: s.description, titleNo: s.titleNo, ownerName: detail.application.applicant.fullName, developerAccount: s.developerAccount });
            setOpen(false);
          }}>
          {(form) => <RegisterFields form={form} samples={samples} error={error} owner={detail.application.applicant.fullName} label={label} />}
        </FormDialog>
      )}
    </>
  );
}

function RegisterFields({ form, samples, error, owner, label }: {
  form: UseFormReturn<{ titleNo: string }, unknown, { titleNo: string }>;
  samples: Sample[]; error: unknown; owner: string; label: (s: Sample | undefined) => string;
}) {
  const titleNo = useWatch({ control: form.control, name: 'titleNo' });
  const s = samples.find((x) => x.titleNo === titleNo);
  const err = form.formState.errors.titleNo?.message;
  return (
    <>
      <ErrorBanner error={error} />
      <Field label="Property (synthetic sample)" required error={err}>
        <Controller control={form.control} name="titleNo" render={({ field }) => (
          <Select value={field.value} onValueChange={field.onChange} invalid={!!err} placeholder="Choose a property" aria-label="Property"
            options={samples.map((x): [string, string] => [x.titleNo, label(x)])} />
        )} />
      </Field>
      {s && <Kv tight items={[['Type', s.type], ['Owner', owner], ['Loan released to', s.developerAccount]]} />}
    </>
  );
}

/** Loan officer orders the appraisal from the simulated appraiser (one step, confirm first). */
function OrderAppraisal({ detail, reload }: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const c = confirmSummary('orderAppraisal', detail);
  const run = async () => {
    setBusy(true);
    setError(null);
    try { await post(detail, reload, 'orderAppraisal', 'collateral/appraisal'); setOpen(false); } catch (e) { setError(e); toast.error(e); }
    setBusy(false);
  };
  return (
    <>
      <Button onClick={() => { setError(null); setOpen(true); }}>Order appraisal</Button>
      <ConfirmDialog open={open} title={c.title} confirmLabel={c.confirmLabel} summary={c.rows} busy={busy} onConfirm={run} onCancel={() => setOpen(false)}>
        <p className="muted m-0">{c.consequence}</p>
        {error ? <div className="mt-2.5"><ErrorBanner error={error} /></div> : null}
      </ConfirmDialog>
    </>
  );
}

/** An approver casts their one committee vote. Approve with conditions needs the conditions (5+ characters). */
function CommitteeVoteAction({ detail, reload }: Props) {
  const [open, setOpen] = useState(false);
  const rec = detail.recommendations.find((r) => r.active);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Vote in committee</Button>
      {open && (
        <FormDialog schema={committeeVoteSchema} defaultValues={{ vote: 'APPROVE', conditions: '', note: '' }} title="Your credit committee vote" confirmLabel="Cast vote"
          onCancel={() => setOpen(false)}
          send={async (v) => {
            await post(detail, reload, 'committeeVote', 'committee/votes', {
              vote: v.vote, ...(v.vote === 'APPROVE_WITH_CONDITIONS' ? { conditions: v.conditions.trim() } : {}), ...(v.note ? { note: v.note } : {}),
            });
            setOpen(false);
          }}>
          {(form) => <VoteFields form={form} summary={rec ? `${php(rec.amountCentavos)} over ${rec.tenorMonths} months` : '-'} />}
        </FormDialog>
      )}
    </>
  );
}

function VoteFields({ form, summary }: { form: UseFormReturn<CommitteeVoteValues, unknown, CommitteeVoteValues>; summary: string }) {
  const vote = useWatch({ control: form.control, name: 'vote' });
  const { errors } = form.formState;
  return (
    <>
      <Kv tight items={[['Recommended', summary]]} />
      <Field label="Vote" required>
        <Controller control={form.control} name="vote" render={({ field }) => (
          <Select value={field.value} onValueChange={field.onChange} aria-label="Vote"
            options={(['APPROVE', 'APPROVE_WITH_CONDITIONS', 'DECLINE'] as const).map((k): [string, string] => [k, COMMITTEE_VOTE_LABEL[k]])} />
        )} />
      </Field>
      {vote === 'APPROVE_WITH_CONDITIONS' && (
        <Field label="Conditions" required hint="At least 5 characters." error={errors.conditions?.message}>
          <Textarea maxLength={1000} aria-invalid={!!errors.conditions || undefined} {...form.register('conditions')} />
        </Field>
      )}
      <Field label="Note (optional)" error={errors.note?.message}>
        <Textarea maxLength={1000} aria-invalid={!!errors.note || undefined} {...form.register('note')} />
      </Field>
      <p className="muted m-0 text-xs">One vote per member and it cannot be changed. At three votes the majority decides.</p>
    </>
  );
}

/** Loan operations record the lien registration with its reference. */
function LienAction({ detail, reload }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>Record lien</Button>
      {open && (
        <FormDialog schema={lienSchema} defaultValues={{ lienRef: '' }} title="Record the lien registration" confirmLabel="Record lien"
          onCancel={() => setOpen(false)} send={async (v) => { await post(detail, reload, 'recordLien', 'collateral/lien', v); setOpen(false); }}>
          {(form) => (
            <Field label="Lien reference" required hint="From the Registry of Deeds, 3 to 100 characters." error={form.formState.errors.lienRef?.message}>
              <Input maxLength={100} placeholder="RD-QC-2026-55120" aria-invalid={!!form.formState.errors.lienRef || undefined} {...form.register('lienRef')} />
            </Field>
          )}
        </FormDialog>
      )}
    </>
  );
}

const INSURANCE_LABEL = { FIRE: 'Fire insurance', MRI: 'Mortgage redemption insurance' } as const;

/** Loan operations record that a fire or mortgage redemption insurance policy is assigned to the bank. */
function InsuranceAction({ detail, reload }: Props) {
  const [open, setOpen] = useState(false);
  const c = detail.collateral;
  const pending = (['FIRE', 'MRI'] as const).filter((k) => (k === 'FIRE' ? c?.fireInsurance : c?.mriInsurance) !== 'ASSIGNED');
  const [kind, setKind] = useState<'FIRE' | 'MRI'>(pending[0] ?? 'FIRE');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const s = confirmSummary('recordInsurance', detail, { insurance: kind });
  const run = async () => {
    setBusy(true);
    setError(null);
    try { await post(detail, reload, 'recordInsurance', 'collateral/insurance', { kind }); setOpen(false); } catch (e) { setError(e); }
    setBusy(false);
  };
  return (
    <>
      <Button variant="secondary" onClick={() => { setKind(pending[0] ?? 'FIRE'); setError(null); setOpen(true); }}>Record insurance</Button>
      <ConfirmDialog open={open} title={s.title} confirmLabel={s.confirmLabel} summary={s.rows.slice(0, 2)} busy={busy} onConfirm={run} onCancel={() => setOpen(false)}>
        <Field label="Insurance" required>
          <Select value={kind} onValueChange={(v) => setKind(v as 'FIRE' | 'MRI')} aria-label="Insurance" options={pending.map((k): [string, string] => [k, INSURANCE_LABEL[k]])} />
        </Field>
        <p className="muted m-0">{s.consequence}</p>
        {error ? <div className="mt-2.5"><ErrorBanner error={error} /></div> : null}
      </ConfirmDialog>
    </>
  );
}

/** Loan operations record how the committee's conditions were met (3 to 1000 characters; spaces only is refused). */
function ConditionsMetAction({ detail, reload }: Props) {
  const [open, setOpen] = useState(false);
  const conditions = detail.application.committeeResolution?.conditions ?? [];
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>Mark conditions met</Button>
      {open && (
        <FormDialog schema={conditionsMetSchema} defaultValues={{ note: '' }} title="Mark the committee conditions met" confirmLabel="Mark conditions met"
          onCancel={() => setOpen(false)} send={async (v) => { await post(detail, reload, 'conditionsMet', 'committee/conditions-met', v); setOpen(false); }}>
          {(form) => (
            <>
              <Kv tight items={[['Conditions', conditions.length ? conditions.join('; ') : 'None set by the committee']]} />
              <Field label="How they were met" required hint="3 to 1000 characters." error={form.formState.errors.note?.message}>
                <Textarea maxLength={1000} aria-invalid={!!form.formState.errors.note || undefined} {...form.register('note')} />
              </Field>
            </>
          )}
        </FormDialog>
      )}
    </>
  );
}

/** Read-only: the property, its appraisal and LTV, and the lien and insurance before booking. */
export function CollateralCard({ detail }: { detail: CaseDetail }) {
  const c = detail.collateral;
  if (!detail.application.product.secured) return null;
  if (!c) return <Card title="Collateral"><p className="muted m-0">No collateral registered yet. The loan officer registers the property, then orders its appraisal.</p></Card>;
  const above = c.ltvPermille != null && c.ltvLimitPct != null && c.ltvPermille > c.ltvLimitPct * 10;
  return (
    <Card title={`Collateral ${c.ref}`} tag={<SimTag />}>
      <Kv items={[
        ['Property', c.description], ['Title', c.titleNo], ['Owner', c.ownerName],
        ['Appraisal', c.appraisedValueCentavos ? `${php(c.appraisedValueCentavos)} by ${c.appraiser}` : 'Not yet appraised'],
        ['Loan-to-value at appraisal', c.ltvPermille != null ? <span key="l">{ltvText(c.ltvPermille)} of the requested amount, limit {c.ltvLimitPct}% {above ? <Badge tone="amber">above the limit</Badge> : <Badge tone="green">within the limit</Badge>}</span> : '-'],
        ['Lien', c.lienStatus === 'REGISTERED' ? `Registered, ${c.lienRef}` : 'Not registered yet'],
        ['Fire insurance', c.fireInsurance === 'ASSIGNED' ? 'Assigned to the bank' : 'Not assigned yet'],
        ['Mortgage redemption insurance', c.mriInsurance === 'ASSIGNED' ? 'Assigned to the bank' : 'Not assigned yet'],
        ['Loan released to', c.developerAccount ?? 'Borrower settlement account'],
      ]} />
      {above && detail.application.status === 'REFERRED' && <div className="mt-2.5"><Banner tone="warn" title="Loan-to-value above the limit.">Recommend a lower amount within the limit. LTV exceptions are not offered in this release.</Banner></div>}
    </Card>
  );
}

/** Read-only: the committee votes ("n of 3"), the resolution and its conditions. */
export function CommitteeCard({ detail }: { detail: CaseDetail }) {
  const cm = detail.committee;
  if (!cm) return null;
  const res = detail.application.committeeResolution;
  const s = detail.application.status;
  return (
    <Card title="Credit committee" tag={`${cm.votes.length} of ${cm.quorum} votes`}>
      {res ? (
        <Banner tone={res.outcome === 'APPROVED' ? 'ok' : 'bad'} title={res.outcome === 'APPROVED' ? 'Approved by the credit committee.' : 'Declined by the credit committee.'}>
          {res.approve} for, {res.decline} against on {dateTime(res.resolvedAt)}.{res.conditions.length ? ` Conditions: ${res.conditions.join('; ')}${res.conditionsMetAt ? ' (met)' : ''}.` : ''} The minutes are in Documents.
        </Banner>
      ) : s === 'RECOMMENDED' ? (
        <p className="muted mt-0 mb-2 text-[13px]">Waiting for {cm.quorum - cm.votes.length} more vote(s). Any approver may vote; at {cm.quorum} votes the majority decides.</p>
      ) : <p className="muted m-0">The committee votes once the loan officer recommends.</p>}
      {cm.votes.length > 0 && (
        <ul className="hist mt-2.5">{cm.votes.map((v) => (
          <li key={v.id}><b>{v.approverName}</b> {COMMITTEE_VOTE_LABEL[v.vote].toLowerCase()} {v.vote === 'DECLINE' ? <Badge tone="red">against</Badge> : <Badge tone="green">for</Badge>}
            {v.conditions && <small>Conditions: {v.conditions}</small>}{v.note && <small>{v.note}</small>}<small>{dateTime(v.createdAt)}</small></li>
        ))}</ul>
      )}
    </Card>
  );
}
