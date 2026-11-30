'use client';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { type DialogKind, LoanActionDialog } from '@/components/loan/LoanActionDialog';
import { Shell } from '@/components/Shell';
import {
  CALL_OUTCOME_LABEL, type ClockState, type CollectionActivity, clockPresets, dpdTone, type LoanDetail, manilaDate, PRODUCT_NAME, RESTRUCTURE_LABEL,
  restructureBookingAmount, restructureTerms, shortDate, WRITE_OFF_LABEL, writeOffBookingAmount,
} from '@/lib/collections';
import { api } from '@whitebank/ui/api';
import { centavosToPesosInput, DPD_BUCKET_LABEL, dateTime, labelOf, newIdempotencyKey, pesos0, php, RESTORED_ACTIVITY_LABEL, roleLabel } from '@whitebank/ui/format';
import { Icon } from '@whitebank/ui/icons';
import { useSession } from '@whitebank/ui/session';
import { Badge, Banner, Button, Card, ErrorState, Field, Kv, Note, PageHeader, Select, SimTag, Skeleton, toast } from '@whitebank/ui/ui';

/** One line of detail per activity, in plain words (never the raw code). */
function activitySummary(a: CollectionActivity): string | null {
  const d = a.details;
  const money = (k: string) => php(d[k] as number);
  switch (a.action) {
    case 'FEED_PLACED': return `${d.daysPastDue} days past due, ${labelOf(DPD_BUCKET_LABEL, String(d.bucket)).toLowerCase()}, strategy: ${d.strategy}`;
    case 'FEED_UPDATED': {
      type Fig = { daysPastDue: number; outstandingCentavos?: number };
      const from = d.from as Fig, to = d.to as Fig;
      const dpd = `${from.daysPastDue} to ${to.daysPastDue} days past due`;
      // Rows written before balances were logged have no outstanding figure.
      return from.outstandingCentavos != null && to.outstandingCentavos != null && from.outstandingCentavos !== to.outstandingCentavos
        ? `${dpd}, outstanding ${php(from.outstandingCentavos)} to ${php(to.outstandingCentavos)}`
        : dpd;
    }
    case 'CALL_LOGGED': return `${CALL_OUTCOME_LABEL[d.outcome as keyof typeof CALL_OUTCOME_LABEL] ?? 'Call'}${d.note ? `: ${d.note}` : ''}`;
    case 'CALL_BLOCKED': return String(d.reason);
    case 'PROMISE_RECORDED': return `${money('amountCentavos')} by ${shortDate(String(d.promisedDate))}`;
    case 'RESTRUCTURE_REQUESTED': return `${d.reason} (${d.channel})`;
    case 'RESTRUCTURE_PROPOSED': return `${restructureTerms({ newTenorMonths: d.newTenorMonths as number, holidayMonths: d.holidayMonths as number })}, about ${money('estInstallmentCentavos')} a month`;
    case 'RESTRUCTURE_APPROVED': return `${money('outstandingCentavos')} within an authority of ${money('limitCentavos')}`;
    case 'WRITE_OFF_APPROVED': return `${money('amountCentavos')} within an authority of ${money('limitCentavos')}`;
    case 'RESTRUCTURE_BOOKED': return `${d.coreReference}, ${money('regularInstallmentCentavos')} a month from ${shortDate(String(d.firstDueDate))}${d.recoveredExistingCoreBooking ? ' (existing core booking recovered on retry, no duplicate)' : ''}`;
    case 'WRITE_OFF_BOOKED': return `${d.coreReference}${d.recoveredExistingCoreBooking ? ' (existing core booking recovered on retry, no duplicate)' : ''}`;
    case 'RESTRUCTURE_APPROVAL_BLOCKED_AUTHORITY': case 'WRITE_OFF_APPROVAL_BLOCKED_AUTHORITY': return `${money('amountCentavos')} is above the limit of ${money('limitCentavos')}`;
    case 'WRITE_OFF_RECOMMENDED': return `${money('amountCentavos')}: ${d.justification}`;
    case 'RECOVERY_RECORDED': return `${money('amountCentavos')}, ${money('totalRecoveredCentavos')} recovered in total`;
    default: return (d.note as string) ?? (d.error as string) ?? null;
  }
}

/**
 * Collections loan screen (spec collections "Collections screens"): loan figures, contact history, restructure and
 * write-off, activity history, the fair collection rules and the demo clock. Each action is a header button that opens
 * a dialog (as on the case screen). Collections works the loan; approvers decide only. Hiding a button is cosmetic:
 * the API checks role, maker-checker, state and the authority limit again.
 */
export default function LoanPage() {
  const { no } = useParams<{ no: string }>();
  const { user } = useSession();
  const [d, setD] = useState<LoanDetail | null>(null);
  const [clock, setClockState] = useState<ClockState | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [dialog, setDialog] = useState<{ kind: DialogKind; init: Record<string, string>; key: string } | null>(null);

  const load = useCallback(() => {
    api<LoanDetail>(`/collections/accounts/${no}`).then((x) => { setD(x); setError(null); }).catch(setError);
    api<ClockState>('/collections/clock').then(setClockState).catch(() => setClockState(null));
  }, [no]);
  useEffect(() => load(), [load]);

  const isCollections = user?.role === 'COLLECTIONS';
  const isApprover = user?.role === 'APPROVER';
  const back = isCollections ? { label: 'Collector queue', href: '/collections/queue' } : { label: 'Restructuring', href: '/collections/restructuring' };
  const crumbs = [{ label: 'Collections' }, back, { label: no }];
  if (error && !d) return <Shell crumbs={crumbs}><div className="card"><ErrorState error={error} onRetry={load} /></div></Shell>;
  if (!d) return <Shell crumbs={crumbs}><div className="card"><Skeleton rows={8} label="Loading the loan" /></div></Shell>;

  const a = d.account;
  const rs = d.restructures[0] ?? null;
  const openRs = rs && (rs.status === 'REQUESTED' || rs.status === 'PROPOSED') ? rs : null;
  const wo = d.writeOffs.find((w) => w.status !== 'REJECTED') ?? null;
  const recovered = d.recoveries.reduce((t, r) => t + r.amountCentavos, 0);
  const limit = user?.authorityLimitCentavos ?? 0;
  const blocked = d.contactRules.callBlockedReason;
  const delinquent = a.status === 'DELINQUENT';
  const collectionsToday = manilaDate(new Date(d.contactRules.now));

  // Each dialog gets one request key, so a retry after a timeout replays instead of recording twice.
  const open = (kind: DialogKind, init: Record<string, string> = {}) => setDialog({ kind, init, key: newIdempotencyKey() });
  /** The API returns the updated loan detail after each action. */
  const done = (res: LoanDetail, message: string) => {
    setD(res);
    setDialog(null);
    toast.success(res.replayed ? 'Already done earlier' : message, res.replayed ? 'Nothing was booked twice.' : undefined);
  };
  // A refused attempt (blocked call, limit) is logged by the API, so reload the history when the dialog closes.
  const cancel = () => { setDialog(null); load(); };

  const presets = clockPresets(new Date());
  const clockValue = clock?.simulatedAt ? presets.find(([, , at]) => at && new Date(at).getTime() === new Date(clock.simulatedAt!).getTime())?.[0] ?? '' : 'real';
  const setClock = async (key: string) => {
    const at = presets.find(([k]) => k === key)?.[2] ?? null;
    try {
      await api('/collections/clock', { method: 'PUT', body: { at } });
      toast.success(at ? 'Demo clock set' : 'Back to real time');
      load();
    } catch (e) { toast.error(e); }
  };

  const actions = <>
    {isCollections && a.status !== 'RESTRUCTURED' && <Button onClick={() => open('call')}>Log call</Button>}
    {isCollections && delinquent && <Button variant="secondary" onClick={() => open('promise', { amount: centavosToPesosInput(Math.min(a.overdueCentavos, a.outstandingCentavos)), date: collectionsToday })}>Record promise</Button>}
    {isCollections && delinquent && !openRs && !wo && <Button variant="secondary" onClick={() => open('request', { reason: 'Reduced hours at work; asks for a lower monthly amount.' })}>Simulate borrower request</Button>}
    {isCollections && openRs?.status === 'REQUESTED' && <Button variant="secondary" onClick={() => open('propose', { tenor: '18', holiday: '1' })}>Propose terms</Button>}
    {isCollections && d.writeOffEligible && !wo && !openRs && <Button variant="danger" onClick={() => open('recommendWo')}>Recommend write-off</Button>}
    {isCollections && wo?.status === 'WRITTEN_OFF' && wo.amountCentavos > recovered && <Button variant="secondary" onClick={() => open('recovery')}>Record recovery</Button>}
    {isApprover && openRs?.status === 'PROPOSED' && <>
      <Button onClick={() => open('approveRs')}>Approve restructure</Button>
      {!openRs.bookingKey && <Button variant="secondary" onClick={() => open('rejectRs')}>Reject restructure</Button>}
    </>}
    {isApprover && wo?.status === 'RECOMMENDED' && <>
      <Button variant={openRs ? 'secondary' : 'primary'} onClick={() => open('approveWo')}>Approve write-off</Button>
      {!wo.bookingKey && <Button variant="secondary" onClick={() => open('rejectWo')}>Reject write-off</Button>}
    </>}
  </>;

  const statusBadge = delinquent ? <Badge tone={dpdTone(a.daysPastDue)}>{a.daysPastDue} days past due</Badge>
    : a.status === 'RESTRUCTURED' ? <Badge tone="green">Restructured, current</Badge> : <Badge tone="red">Written off</Badge>;

  return (
    <Shell crumbs={crumbs}>
      <PageHeader icon={<Icon.phone />} title={a.borrowerName}
        desc={<>{PRODUCT_NAME[a.productCode] ?? a.productCode} · <span className="mono">{a.loanNo}</span> · {statusBadge}</>}
        actions={actions} />
      {isCollections && blocked && a.status !== 'RESTRUCTURED' && <Banner tone="warn" title="Calls are blocked right now.">{blocked}</Banner>}
      {isApprover && openRs?.status === 'PROPOSED' && restructureBookingAmount(openRs, a) > limit && <Note>The outstanding balance is above your approval limit of {pesos0(limit)}. An approver with a higher limit must approve.</Note>}
      {isApprover && wo?.status === 'RECOMMENDED' && writeOffBookingAmount(wo, a) > limit && <Note>The write-off is above your approval limit of {pesos0(limit)}. An approver with a higher limit must approve.</Note>}
      {(openRs?.status === 'PROPOSED' && openRs.bookingKey) || (wo?.status === 'RECOMMENDED' && wo.bookingKey)
        ? <Note>Already sent to core banking for booking. An approver must approve again to finish it; it can no longer be rejected.</Note> : null}

      <div className="split">
        <div className="stack">
          <Card title="Loan" tag={<SimTag />}>
            <Kv items={[
              ['Principal', php(a.principalCentavos)], ['Outstanding', php(a.outstandingCentavos)], ['Overdue', php(a.overdueCentavos)],
              ['Bucket', labelOf(DPD_BUCKET_LABEL, a.bucket)], ['Phone', a.phoneMasked], ['Next action', a.nextAction],
              ['From feed', <span key="f" className="mono">{a.feedRef}</span>],
            ]} />
            {a.promise && (
              <div className="mc" style={{ marginTop: 12 }}>
                {a.promise.broken
                  ? <>Promise to pay <b>{php(a.promise.amountCentavos)}</b> by <b>{shortDate(a.promise.promisedDate)}</b> was <b>not kept</b> (broken).</>
                  : <>Promise to pay <b>{php(a.promise.amountCentavos)}</b> by <b>{shortDate(a.promise.promisedDate)}</b> ({a.promise.byName}).</>}
              </div>
            )}
          </Card>

          <Card title="Contact history" tag={`${d.contacts.length} contacts`}>
            {d.contacts.length === 0 ? <p className="muted" style={{ margin: 0 }}>No contacts yet.</p> : (
              <ul className="hist">{d.contacts.map((c) => (
                <li key={c.id}><b>{c.summary}</b>{c.note && <span className="muted"> - {c.note}</span>}<small>{dateTime(c.contactedAt)} · {c.automated ? `${c.byName} (automated, by strategy)` : c.byName}</small></li>
              ))}</ul>
            )}
          </Card>

          {rs && (
            <Card title="Restructuring" tag={<Badge tone={RESTRUCTURE_LABEL[rs.status][1]}>{RESTRUCTURE_LABEL[rs.status][0]}</Badge>}>
              <p style={{ margin: '0 0 8px' }}><b className="strong">Borrower request</b> <span className="muted">· {rs.requestChannel}, {dateTime(rs.requestedAt)}</span><br />{rs.requestReason}</p>
              {rs.newTenorMonths && (
                <div className="mc">Proposed by {rs.proposedByName}: <b>{restructureTerms(rs)}</b>, about <b>{php(rs.estInstallmentCentavos)}</b> a month on an outstanding balance of {php(rs.outstandingCentavos)}</div>
              )}
              {rs.status === 'BOOKED' && (
                <div style={{ marginTop: 10 }}><Kv items={[
                  ['Approved by', `${rs.decidedByName} (limit ${pesos0(rs.approverLimitCentavos)})`], ['Core reference', <span key="c" className="mono">{rs.coreReference}</span>],
                  ['New installment', php(rs.newInstallmentCentavos)], ['First payment due', rs.firstDueDate ? shortDate(rs.firstDueDate) : '-'],
                ]} /></div>
              )}
              {rs.status === 'REJECTED' && <p className="muted" style={{ margin: '10px 0 0' }}>Rejected by {rs.decidedByName}: {rs.decisionNote}</p>}
              {rs.status === 'REQUESTED' && !isCollections && <p className="muted" style={{ margin: '10px 0 0' }}>Waiting for Collections to propose terms.</p>}
              {rs.status === 'PROPOSED' && !isApprover && <p className="muted" style={{ margin: '10px 0 0' }}>Waiting for an approver.</p>}
            </Card>
          )}

          {(wo || d.writeOffEligible) && (
            <Card title="Write-off" tag={wo ? <Badge tone={WRITE_OFF_LABEL[wo.status][1]}>{WRITE_OFF_LABEL[wo.status][0]}</Badge> : undefined}>
              {!wo ? (
                <p className="muted" style={{ margin: 0 }}>{a.daysPastDue} days past due. Collections can recommend a write-off; an approver within authority approves it.</p>
              ) : (
                <>
                  <p style={{ margin: '0 0 8px' }}>Recommended by <b className="strong">{wo.recommendedByName}</b> for {php(wo.amountCentavos)} at {wo.daysPastDue} days past due<br /><span className="muted">{wo.justification}</span></p>
                  {wo.status === 'WRITTEN_OFF' && (
                    <Kv items={[
                      ['Approved by', `${wo.decidedByName} (limit ${pesos0(wo.approverLimitCentavos)})`], ['Core reference', <span key="c" className="mono">{wo.coreReference}</span>],
                      ['Recovered since write-off', php(recovered)], ['Still unrecovered', php(wo.amountCentavos - recovered)],
                    ]} />
                  )}
                  {d.recoveries.length > 0 && <ul className="hist" style={{ marginTop: 10 }}>{d.recoveries.map((r) => <li key={r.id}><b>{php(r.amountCentavos)}</b>{r.note && <span className="muted"> - {r.note}</span>}<small>{shortDate(r.receivedOn)} · {r.recordedByName}</small></li>)}</ul>}
                  {wo.status === 'RECOMMENDED' && !isApprover && <p className="muted" style={{ margin: '10px 0 0' }}>Waiting for an approver. A collector cannot approve a write-off.</p>}
                </>
              )}
            </Card>
          )}

          <Card title="Activity history" tag={`${d.activities.length} events`}>
            <ul className="hist">{[...d.activities].reverse().map((x) => {
              const s = activitySummary(x);
              return (
                <li key={x.id}>
                  <b>{x.actorName}</b> {labelOf(RESTORED_ACTIVITY_LABEL, x.action).toLowerCase()}{s && <span className="muted"> - {s}</span>}
                  <small>{x.actorRole === 'SYSTEM' ? 'System' : roleLabel(x.actorRole)} - {dateTime(x.createdAt)}</small>
                </li>
              );
            })}</ul>
          </Card>
        </div>

        <div className="stack">
          <Card title="Fair collection rules" tag="Assumption">
            <div className="rr">Permitted hours<span className="v">8:00 AM to 8:00 PM, Manila</span></div>
            <div className="rr">Days<span className="v">Monday to Saturday</span></div>
            <div className="rr">Calls per loan per day<span className="v">{d.contactRules.callsToday} of {d.contactRules.maxCallsPerDay}</span></div>
            <div className="rr">Promise date<span className="v">today to 30 days ahead</span></div>
            <div className="rr">Time used<span className="v">{new Date(d.contactRules.now).toLocaleString('en-PH', { timeZone: 'Asia/Manila', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}{d.contactRules.simulatedAt ? ' (demo clock)' : ''}</span></div>
          </Card>
          {clock?.demoControls && (
            <Card title="Demo clock" tag={<SimTag />}>
              <Field label="Collections time" hint="Demo control for the collections rules only (contact hours, Sundays, promise dates). Applies to every collector until set back to real time. Each change is logged.">
                <Select value={clockValue} onValueChange={(v) => void setClock(v)} disabled={!isCollections} aria-label="Collections time" placeholder="Simulated time set"
                  options={presets.map(([k, label]) => [k, label])} />
              </Field>
              {!isCollections && <p className="muted" style={{ fontSize: 12.5, margin: '10px 0 0' }}>Only Collections can change the demo clock.</p>}
            </Card>
          )}
        </div>
      </div>

      {dialog && <LoanActionDialog key={dialog.key} kind={dialog.kind} init={dialog.init} requestKey={dialog.key} loan={d} authorityLimit={limit} onCancel={cancel} onDone={done} />}
    </Shell>
  );
}
