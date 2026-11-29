'use client';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ActionPanel, ChecklistPanel, DuplicateCheck } from '@/components/case/ActionPanel';
import { BookingPanel } from '@/components/case/BookingPanel';
import { DecisionPanel } from '@/components/case/DecisionPanel';
import { HistoryPanel } from '@/components/case/HistoryPanel';
import { Icon } from '@whitebank/ui/icons';
import { Shell } from '@/components/Shell';
import { Badge, Banner, Button, Card, ConfirmDialog, cx, ErrorBanner, Kv, SimTag, SlaCell, StagePill } from '@whitebank/ui/ui';
import { api } from '@whitebank/ui/api';
import { CHANNEL_LABEL, dateTime, labelOf, OVERRIDE_REASON_LABEL, php, rateOf, RECOMMEND_ACTION_LABEL, STATUS_META } from '@whitebank/ui/format';
import { useSession } from '@whitebank/ui/session';
import { isLoanOps } from '@whitebank/ui/roles';
import { refreshApps } from '@/lib/use-apps';
import type { CaseDetail, Status } from '@whitebank/ui/types';

/** Prototype stage tracker. Acceptance and e-signature count as Documentation. */
const STAGES = ['Submitted', 'Checks', 'Review', 'Approval', 'Offer', 'Documentation', 'Booking', 'Disbursed'] as const;
const STAGE_INDEX: Record<Exclude<Status, 'DECLINED'>, number> = {
  DRAFT: 0, SUBMITTED: 1, PENDING_MANUAL_REVIEW: 2, REFERRED: 2, INFO_REQUESTED: 2, RECOMMENDED: 3, APPROVED: 4,
  READY_FOR_BOOKING: 6, BOOKING_PENDING_CHECK: 6, BOOKING_FAILED: 6, BOOKED: 6, DISBURSED: 7,
};

function StageTracker({ status }: { status: Status }) {
  if (status === 'DECLINED') {
    return <div className="stages">{['Submitted', 'Checks', 'Decision'].map((s) => <span key={s} className="done">{s}</span>)}<span className="stop">Declined</span></div>;
  }
  const cur = STAGE_INDEX[status];
  return <div className="stages">{STAGES.map((s, i) => <span key={s} className={cx(i < cur && 'done', i === cur && 'cur')}>{s}</span>)}</div>;
}

export default function CasePage() {
  return <CaseView />;
}

function CaseView() {
  const { id } = useParams<{ id: string }>();
  const { user } = useSession();
  const loanOps = !!user && isLoanOps(user.role);
  const [detail, setDetail] = useState<CaseDetail | null>(null);
  const [error, setError] = useState<unknown>(null);
  const fetchDetail = useCallback(() => { api<CaseDetail>(`/applications/${id}`).then(setDetail).catch(setError); }, [id]);
  /** After an action: show the new state and refresh the sidebar counts. */
  const load = useCallback((d?: CaseDetail) => {
    if (d) setDetail(d); else fetchDetail();
    refreshApps();
  }, [fetchDetail]);
  useEffect(() => fetchDetail(), [fetchDetail]);

  const parent = loanOps ? { label: 'Work queues', href: '/queues' } : { label: 'All applications', href: '/applications' };
  const crumbs = [{ label: 'Applications' }, parent, { label: detail?.application.ref ?? '...' }];
  if (error && !detail) return <Shell crumbs={crumbs}><ErrorBanner error={error} /></Shell>;
  if (!detail) return <Shell crumbs={crumbs}><div className="empty">Loading...</div></Shell>;

  const app = detail.application;
  const a = app.applicant;
  const verifiedIncome = a.verifiedMonthlyIncomeCentavos ? `${php(a.verifiedMonthlyIncomeCentavos)} / mo` : 'Not verified';
  const isDraftEdit = app.status === 'DRAFT' && (user?.role === 'LOAN_OFFICER' || user?.role === 'BRANCH_OFFICER');

  return (
    <Shell crumbs={crumbs}>
      <div className="crumb"><a href={parent.href}>{parent.label}</a> / <span className="mono">{app.ref}</span></div>
      <div className="ph" style={{ marginBottom: 6 }}>
        <div className="ttl">
          <div className="pic"><Icon.doc /></div>
          <div>
            <h1 style={{ fontSize: 24 }}>{a.fullName}</h1>
            <div className="facts">
              <span><b>{app.product.name}</b> · {php(app.requestedAmountCentavos).replace('.00', '')} over {app.requestedTenorMonths ?? '-'} months</span>
              <span>{CHANNEL_LABEL[app.channel]}</span>
              <span>Created {dateTime(app.createdAt)}</span>
              {a.cif ? <span className="mono">{a.cif}</span> : <span>New to bank</span>}
              <span>Config {app.product.version}</span>
              {app.ruleSetVersion && <span>Rules {app.ruleSetVersion} (pinned)</span>}
              {app.consentGivenAt && <span>Consent {app.consentTermsVersion} (credit check, data processing, terms)</span>}
            </div>
            <div className="acts" style={{ marginTop: 10, alignItems: 'center' }}>
              <StagePill status={app.status} /><SlaCell sla={app.sla} />
              <span className="muted" style={{ fontSize: 12 }}>{STATUS_META[app.status].label}</span>
              <span className="mono muted" style={{ fontSize: 12 }}>{app.ref}</span>
            </div>
          </div>
        </div>
      </div>

      <StageTracker status={app.status} />

      <div style={{ marginBottom: 14 }}><StatusBanner detail={detail} /></div>

      <div className="split">
        <div className="stack">
          {isDraftEdit && <ActionPanel detail={detail} reload={load} />}
          <DecisionPanel detail={detail} />
          {!loanOps && <ChecklistPanel detail={detail} />}
          <BookingPanel detail={detail} />
          <Card title="Application">
            <Kv items={[
              ['Product', app.product.name],
              ['Requested', `${php(app.requestedAmountCentavos)} / ${app.requestedTenorMonths ?? '-'} months`],
              ['Purpose', app.purpose ?? '-'],
              ['Approved terms', app.approvedAmountCentavos ? `${php(app.approvedAmountCentavos)} / ${app.approvedTenorMonths} months, ${rateOf(app)}` : '-'],
              ['Submitted', app.submittedAt ? dateTime(app.submittedAt) : '-'],
            ]} />
          </Card>
        </div>
        <div className="stack">
          {!isDraftEdit && <ActionPanel detail={detail} reload={load} />}
          <DuplicateCheck detail={detail} />
          {(app.infoRequest || app.statementAnalysis) && <InfoCard app={app} />}
          <BorrowerNotice detail={detail} />
          {detail.documents.length > 0 && <DocumentsCard detail={detail} />}
          {loanOps && <ChecklistPanel detail={detail} />}
          {(detail.recommendations.length > 0 || detail.approvals.length > 0) && (
            <Card title="Review and approval">
              <ul className="hist">
                {detail.recommendations.map((r) => (
                  <li key={r.id}>
                    <b>{r.officerName}</b> recommended {labelOf(RECOMMEND_ACTION_LABEL, r.action).toLowerCase()}{r.amountCentavos ? ` ${php(r.amountCentavos)} / ${r.tenorMonths} months` : ''}{' '}
                    {r.isOverride && <Badge tone="amber">override</Badge>} {!r.active && <Badge>superseded</Badge>}
                    {r.isOverride && <small>{labelOf(OVERRIDE_REASON_LABEL, r.overrideReasonCode)}: {r.note}</small>}
                    <small>{dateTime(r.createdAt)}</small>
                  </li>
                ))}
                {detail.approvals.map((x) => (
                  <li key={x.id}>
                    <b>{x.approverName}</b> {x.action === 'APPROVE' ? 'approved' : x.action === 'DECLINE' ? 'declined' : 'returned to officer'}
                    <small>Authority {php(x.limitAtTimeCentavos)}{x.note ? ` - ${x.note}` : ''} - {dateTime(x.createdAt)}</small>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card title="Applicant">
            <Kv items={[
              ['Birth date', a.birthDate], ['Employer', a.employer], ['Employment', `${a.employmentYears} years`],
              ['Declared income', `${php(a.declaredMonthlyIncomeCentavos)} / mo`],
              ['Verified income', verifiedIncome],
              ['Existing obligations', `${php(a.monthlyObligationsCentavos)} / mo`],
              ['Salary-crediting customer', a.salaryCreditingCustomer ? 'Yes' : 'No'],
              [<span key="k">KYC / AML screening <SimTag /></span>, <KycCell key="v" detail={detail} />],
              ['Existing default', a.existingDefault ? 'Default on record' : 'None'],
            ]} />
          </Card>
          <HistoryPanel activities={detail.activities} />
        </div>
      </div>
    </Shell>
  );
}

/** F2: documents requested from the borrower and what statement analysis found. */
function InfoCard({ app }: { app: CaseDetail['application'] }) {
  const r = app.infoRequest;
  const s = app.statementAnalysis;
  return (
    <Card title="Information request" tag={<SimTag />}>
      {r && <Kv items={[
        ['Requested', `${r.documents.length} document(s), ${dateTime(r.requestedAt)}`],
        ['Message', r.message],
        ['Received', r.receivedAt ? dateTime(r.receivedAt) : 'Waiting for the borrower'],
      ]} />}
      {s && (
        <>
          <div className="sec-t">Statement analysis · {s.months} months</div>
          <Kv items={[
            ['Average salary', `${php(s.averageMonthlySalaryCentavos)} / mo`],
            ['Source', s.salarySource],
            ['Recurring obligations', `${php(s.recurringObligationsCentavos)} / mo`],
            ['Declared income', `${php(app.applicant.declaredMonthlyIncomeCentavos)} / mo`],
            ['Bounced payments', String(s.bouncedPayments)],
          ]} />
          {s.flags.length > 0 && <div style={{ marginTop: 8 }}><Banner tone="info">{s.flags.join(' · ')}</Banner></div>}
        </>
      )}
    </Card>
  );
}

const SOURCE_LABEL = { GENERATED: 'Generated and signed', BORROWER_UPLOAD: 'Borrower upload' } as const;

/** PRD F1: the case document repository. Each document is stored once with its SHA-256; viewing re-checks it. */
function DocumentsCard({ detail }: { detail: CaseDetail }) {
  const [open, setOpen] = useState<{ title: string; content: string; intact: boolean; sha256: string } | null>(null);
  const [error, setError] = useState<unknown>(null);
  const view = async (id: string) => {
    setError(null);
    try { setOpen(await api(`/applications/${detail.application.id}/documents/${id}`)); } catch (e) { setError(e); }
  };
  return (
    <Card title="Documents" tag={`${detail.documents.length} stored`}>
      <ErrorBanner error={error} />
      {detail.documents.map((d) => (
        <div key={d.id} className="doc">
          <span className="fi">{d.source === 'GENERATED' ? 'PDF' : 'FILE'}</span>
          <span><b className="strong">{d.title}</b><br /><small className="muted">{SOURCE_LABEL[d.source]}{d.signatureRef ? ` · ${d.signatureRef}` : ''} · {dateTime(d.createdAt)}</small></span>
          <span className="st"><Button variant="secondary" size="sm" onClick={() => view(d.id)}>View</Button></span>
        </div>
      ))}
      <ConfirmDialog open={!!open} title={open?.title ?? ''} confirmLabel="Close" onConfirm={() => setOpen(null)} onCancel={() => setOpen(null)}>
        <pre style={{ whiteSpace: 'pre-wrap', font: '12.5px/1.5 var(--mono)', margin: 0 }}>{open?.content}</pre>
        <p style={{ marginBottom: 0 }}>{open?.intact ? <Badge tone="green">Matches the stored hash</Badge> : <Badge tone="red">Does not match the stored hash</Badge>} <small className="mono muted">{open?.sha256.slice(0, 16)}...</small></p>
      </ConfirmDialog>
    </Card>
  );
}

/** PRD F2: the latest message the borrower received in the app (simulated), such as an information request. */
function BorrowerNotice({ detail }: { detail: CaseDetail }) {
  const n = detail.activities.filter((a) => a.action === 'BORROWER_NOTIFIED').at(-1);
  if (!n) return null;
  return (
    <Card title="What the borrower sees" tag={<SimTag />}>
      <p style={{ margin: 0, fontSize: 13 }}>{String(n.details.message)}</p>
      <p className="muted" style={{ margin: '8px 0 0', fontSize: 12 }}>Sent through {String(n.details.channel)} on {dateTime(n.createdAt)}.</p>
    </Card>
  );
}

/** The KYC and AML screening the latest decision used (from the decision record, not the applicant row). */
function KycCell({ detail }: { detail: CaseDetail }) {
  const d = detail.latestDecision;
  if (!d) return <span className="muted">Runs when the application is submitted</span>;
  const k = d.inputs.kyc;
  if (!k) return <span style={{ color: 'var(--amber-700, #b45309)' }}>Not completed: service {d.inputs.kycError ?? 'unavailable'}. Retry the decision once it is back.</span>;
  const red = { color: 'var(--red-700)' };
  return (
    <span>
      {k.sanctionsMatch ? <b style={red}>Sanctions or watchlist match</b> : 'No sanctions match'}
      {' · '}{k.identityVerified ? 'Identity verified' : <b style={red}>Identity not verified</b>}
      <small className="muted mono" style={{ display: 'block' }}>{k.provider} {k.reference}</small>
    </span>
  );
}

/** One-line summary at the top of the case, like the prototype's trigger banner. */
function StatusBanner({ detail }: { detail: CaseDetail }) {
  const s = detail.application.status;
  const d = detail.latestDecision;
  const reasons = d?.result.reasons.map((r) => r.message).join(' · ');
  switch (s) {
    case 'DRAFT': return <Banner tone="info" title="Draft.">Not yet submitted. Complete the application and submit it for an automated decision.</Banner>;
    case 'PENDING_MANUAL_REVIEW': return <Banner tone="warn" title="Pending manual review.">{reasons}. The case was not declined; retry the decision once the service is back.</Banner>;
    case 'INFO_REQUESTED': return <Banner tone="warn" title="Information requested.">Waiting for the borrower to upload {detail.application.infoRequest?.documents.length ?? 0} document(s) in the app. The SLA timer is paused.</Banner>;
    case 'REFERRED': return <Banner tone="warn" title="Referred to human review.">{reasons}</Banner>;
    case 'RECOMMENDED': return <Banner tone="mc" title="Awaiting approver.">The loan officer sent a recommendation. An approver with enough authority must decide.</Banner>;
    case 'DECLINED': return <Banner tone="bad" title="Declined.">{detail.approvals.find((a) => a.action === 'DECLINE')?.note ?? reasons}</Banner>;
    case 'APPROVED': return <Banner tone="ok" title={d?.outcome === 'APPROVE' && detail.recommendations.length === 0 ? 'Auto-approved.' : 'Approved.'}>{d?.outcome === 'APPROVE' && detail.recommendations.length === 0 ? `Score ${d.score} (${d.grade}) in the auto-approve band, all policy rules passed. ` : ''}Waiting for the borrower to accept and sign {php(detail.application.approvedAmountCentavos)} over {detail.application.approvedTenorMonths} months.</Banner>;
    case 'READY_FOR_BOOKING': return <Banner tone="info" title="Ready for booking.">Borrower signed. Loan operations can prepare the booking.</Banner>;
    case 'BOOKING_PENDING_CHECK': return <Banner tone="mc" title="Booking awaiting checker.">Prepared by {detail.booking?.preparedByName}. A loan operations supervisor who did not prepare it must confirm.</Banner>;
    case 'BOOKING_FAILED': return <Banner tone="bad" title="Booking failed.">{detail.booking?.lastError}. Safe to retry; no duplicate will be created.</Banner>;
    case 'BOOKED': return <Banner tone="warn" title="Booked, payout pending.">{detail.booking?.lastError ?? 'Disbursement not yet completed.'} Retry releases the funds once.</Banner>;
    case 'DISBURSED': return <Banner tone="ok" title="Booked and disbursed.">{detail.loanAccount?.coreReference}: {php(detail.disbursement?.amountCentavos)} released. Decision record, loan account, schedule and disbursement all agree.</Banner>;
    default: return null;
  }
}
