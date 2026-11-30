'use client';
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ActionPanel, CaseActionNote, CaseActions, ChecklistPanel, DOCS } from '@/components/case/ActionPanel';
import { BookingPanel } from '@/components/case/BookingPanel';
import { DecisionPanel } from '@/components/case/DecisionPanel';
import { HistoryPanel } from '@/components/case/HistoryPanel';
import { CollateralCard, CommitteeCard } from '@/components/case/SecuredPanels';
import { Icon } from '@whitebank/ui/icons';
import { Shell } from '@/components/Shell';
import { Badge, Banner, Button, Card, EmptyState, ViewDialog, cx, ErrorBanner, ErrorState, Kv, SimTag, Skeleton, SlaCell, StagePill, Tabs } from '@whitebank/ui/ui';
import { tabFor, type CaseTab } from '@/lib/case-tabs';
import { can } from '@whitebank/ui/can';
import { api } from '@whitebank/ui/api';
import { asSentence, statusBesideStage, CHANNEL_LABEL, dateTime, intakeFlagNotice, labelOf, longDate, OVERRIDE_REASON_LABEL, pesos0, php, rateOf, RECOMMEND_ACTION_LABEL } from '@whitebank/ui/format';
import { useSession } from '@whitebank/ui/session';
import { isLoanOps } from '@whitebank/ui/roles';
import { refreshApps } from '@/lib/use-apps';
import type { CaseDetail, Status } from '@whitebank/ui/types';

/** Prototype stage tracker. Acceptance and e-signature count as Documentation. */
const STAGES = ['Submitted', 'Checks', 'Review', 'Approval', 'Offer', 'Documentation', 'Booking', 'Disbursed'] as const;
const STAGE_INDEX: Record<Exclude<Status, 'DECLINED'>, number> = {
  // A draft has not reached any stage yet, so nothing is current (it read as "Submitted" before).
  DRAFT: -1, SUBMITTED: 1, PENDING_MANUAL_REVIEW: 2, REFERRED: 2, INFO_REQUESTED: 2, RECOMMENDED: 3, APPROVED: 4,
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
  // useSearchParams needs a Suspense boundary in the app router.
  return <Suspense fallback={<Skeleton rows={8} label="Loading the case" />}><CaseView /></Suspense>;
}

function CaseView() {
  const { id } = useParams<{ id: string }>();
  const { user } = useSession();
  const loanOps = !!user && isLoanOps(user.role);
  const [detail, setDetail] = useState<CaseDetail | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [decisionId, setDecisionId] = useState<string | null>(null);
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const fetchDetail = useCallback(() => { api<CaseDetail>(`/applications/${id}`).then(setDetail).catch(setError); }, [id]);
  /** After an action: show the new state and refresh the sidebar counts. */
  const load = useCallback((d?: CaseDetail) => {
    if (d) setDetail(d); else fetchDetail();
    refreshApps();
  }, [fetchDetail]);
  useEffect(() => fetchDetail(), [fetchDetail]);
  // Compact header (spec case-detail-layout "Compact case header stays in view"): a 1 px marker above the header leaves
  // the view under the top bar once the header is stuck. The CSS applies the compact form only from 1024 px.
  const [marker, setMarker] = useState<HTMLDivElement | null>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (!marker || typeof IntersectionObserver === 'undefined') return;
    const topBar = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--top-h'), 10) || 56;
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < topBar + 1), { rootMargin: `-${topBar}px 0px 0px 0px`, threshold: 0 });
    io.observe(marker);
    return () => io.disconnect();
  }, [marker]);
  // The compact header is shorter. A spacer of the difference keeps the page the same height, so on a short page the
  // browser does not pull the scroll back, unstick the header and loop (Andrei's bug report, 29 Nov).
  const head = useRef<HTMLDivElement>(null);
  const spacer = useRef<HTMLDivElement>(null);
  const fullHeight = useRef(0);
  useLayoutEffect(() => {
    const el = head.current;
    if (!el || !spacer.current) return;
    if (!stuck) fullHeight.current = el.offsetHeight;
    spacer.current.style.height = stuck ? `${Math.max(0, fullHeight.current - el.offsetHeight)}px` : '0px';
  }, [stuck, detail]);

  const parent = loanOps ? { label: 'Work queues', href: '/queues' } : { label: 'All applications', href: '/applications' };
  const crumbs = [parent, { label: detail?.application.ref ?? '...' }];
  if (error && !detail) return <Shell crumbs={crumbs}><div className="card"><ErrorState error={error} onRetry={() => { setError(null); fetchDetail(); }} /></div></Shell>;
  if (!detail) return <Shell crumbs={crumbs}><div className="card"><Skeleton rows={8} label="Loading the case" /></div></Shell>;

  const app = detail.application;
  const intakeFlags = intakeFlagNotice(app); // shown only while the draft is completed (the flags are frozen at intake)
  const a = app.applicant;
  const verifiedIncome = a.verifiedMonthlyIncomeCentavos ? `${php(a.verifiedMonthlyIncomeCentavos)} / mo` : 'Not verified';
  const isDraftEdit = !!user && can(user, 'editDraft', detail).show;

  const plan = tabFor(search.get('tab'), app.status);
  /** Change tab in the address (replace, so Back leaves the case instead of stepping through tabs). */
  const openTab = (t: CaseTab) => {
    const q = new URLSearchParams(search.toString());
    if (t === 'overview') q.delete('tab'); else q.set('tab', t);
    router.replace(q.toString() ? `${pathname}?${q}` : pathname, { scroll: false });
  };

  const reviewCard = (detail.recommendations.length > 0 || detail.approvals.length > 0) && (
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
  );
  const applicationCard = (
    <Card title="Application">
      <Kv items={[
        ['Product', app.product.name],
        ['Requested', `${php(app.requestedAmountCentavos)} / ${app.requestedTenorMonths ?? '-'} months`],
        ['Purpose', app.purpose ?? '-'],
        ['Approved terms', app.approvedAmountCentavos ? `${php(app.approvedAmountCentavos)} / ${app.approvedTenorMonths} months, ${rateOf(app)}` : '-'],
        ['Submitted', app.submittedAt ? dateTime(app.submittedAt) : '-'],
      ]} />
    </Card>
  );
  const applicantCard = (
    <Card title="Applicant">
      <Kv items={[
        ['Birth date', longDate(a.birthDate)], ['Employer', a.employer], ['Employment', `${a.employmentYears} years`],
        ['Declared income', `${php(a.declaredMonthlyIncomeCentavos)} / mo`],
        ['Verified income', verifiedIncome],
        ['Existing obligations', `${php(a.monthlyObligationsCentavos)} / mo`],
        ['Salary-crediting customer', a.salaryCreditingCustomer ? 'Yes' : 'No'],
        [<span key="k">KYC / AML screening <SimTag /></span>, <KycCell key="v" detail={detail} />],
        ['Existing default', a.existingDefault ? 'Default on record' : 'None'],
      ]} />
    </Card>
  );
  const noDecision = <Card><EmptyState title="No decision yet">The credit decision runs when the application is submitted.</EmptyState></Card>;

  const panel: Record<CaseTab, React.ReactNode> = {
    overview: (
      <>
        {detail.latestDecision ? <DecisionPanel detail={detail} part="summary" selected={decisionId} onSelect={setDecisionId} /> : !isDraftEdit && noDecision}
        {(app.infoRequest || app.statementAnalysis) && <InfoCard app={app} />}
        <BorrowerNotice detail={detail} />
        {app.product.secured && <div className="case-two"><CollateralCard detail={detail} /><CommitteeCard detail={detail} /></div>}
        <div className="case-two">{applicationCard}{applicantCard}</div>
      </>
    ),
    decision: detail.latestDecision ? <DecisionPanel detail={detail} part="detail" selected={decisionId} onSelect={setDecisionId} /> : noDecision,
    documents: detail.documents.length > 0 ? <DocumentsCard detail={detail} /> : <Card><EmptyState title="No documents yet">Signed offers and borrower uploads appear here.</EmptyState></Card>,
    booking: <><ChecklistPanel detail={detail} /><BookingPanel detail={detail} /></>,
    // Review and approval beside the history on a wide screen, so the history card does not run alone across the page.
    history: reviewCard ? <div className="case-two">{reviewCard}<HistoryPanel activities={detail.activities} /></div> : <HistoryPanel activities={detail.activities} />,
  };

  return (
    <Shell crumbs={crumbs}>
      <div ref={setMarker} className="case-sentinel" aria-hidden="true" />
      <div ref={head} className={cx('ph case-ph', stuck && 'stuck')}>
        <div className="ttl">
          <div className="pic" aria-hidden="true"><Icon.doc /></div>
          <div className="min-w-0">
            <h1 tabIndex={-1}>{a.fullName}</h1>
            <div className="case-status">
              <StagePill status={app.status} /><SlaCell sla={app.sla} />
              {statusBesideStage(app.status) && <span className="muted">{statusBesideStage(app.status)}</span>}
            </div>
            <div className="facts">
              <span className="mono strong">{app.ref}</span>
              <span><b>{app.product.name}</b> · {pesos0(app.requestedAmountCentavos)} over {app.requestedTenorMonths ?? '-'} months</span>
              <span>{CHANNEL_LABEL[app.channel]}</span>
              <span>Created {dateTime(app.createdAt)}</span>
              {a.cif ? <span className="mono">{a.cif}</span> : <span>New to bank</span>}
              {app.ruleSetVersion && <span>Rules {app.ruleSetVersion} (pinned)</span>}
            </div>
          </div>
        </div>
        {/* The next action sits here, level with the customer's name; forms open in a dialog (no side column). */}
        {!isDraftEdit && <div className="ph-actions"><CaseActions detail={detail} reload={load} /></div>}
      </div>
      <div ref={spacer} aria-hidden="true" />

      <StageTracker status={app.status} />

      <div className="case-banner"><StatusBanner detail={detail} /></div>
      {/* PRD F4: staff complete an intake draft, so show what the document reader flagged on it (e.g. a missing ID number). */}
      {intakeFlags && <div className="case-banner"><Banner tone="warn" title={intakeFlags.title}>{intakeFlags.text}</Banner></div>}
      {!isDraftEdit && <CaseActionNote detail={detail} />}

      {isDraftEdit ? (
        <ActionPanel detail={detail} reload={load} />
      ) : (
        <div className="case-main">
          <Tabs items={plan.tabs} value={plan.open} onChange={openTab} />
          <div role="tabpanel" aria-label={plan.tabs.find(([k]) => k === plan.open)?.[1]} className="stack">{panel[plan.open]}</div>
        </div>
      )}
    </Shell>
  );
}

function InfoCard({ app }: { app: CaseDetail['application'] }) {
  const r = app.infoRequest;
  const s = app.statementAnalysis;
  return (
    <Card title="Information request" tag={<SimTag />}>
      <div className="info-grid">
        {r && (
          <section className="info-sec">
            <h4>Request to the borrower</h4>
            <Kv tight items={[
              ['Requested', dateTime(r.requestedAt)],
              ['Received', r.receivedAt ? dateTime(r.receivedAt) : 'Waiting for the borrower'],
            ]} />
            <div className="info-lbl">Documents ({r.documents.length})</div>
            <ul className="info-docs">
              {r.documents.map((d) => <li key={d}>{DOCS.find((x) => x.code === d)?.label ?? d}</li>)}
            </ul>
            <div className="info-lbl">Message</div>
            <p className="info-msg">{r.message}</p>
          </section>
        )}
        {s && (
          <section className="info-sec">
            <h4>Statement analysis <span>· {s.months} months</span></h4>
            <Kv tight items={[
              ['Average salary', `${php(s.averageMonthlySalaryCentavos)} / mo`],
              ['Declared income', `${php(app.applicant.declaredMonthlyIncomeCentavos)} / mo`],
              ['Recurring obligations', `${php(s.recurringObligationsCentavos)} / mo`],
              ['Bounced payments', String(s.bouncedPayments)],
            ]} />
            <div className="info-lbl">Source</div>
            <p className="info-src">{s.salarySource}</p>
            {s.flags.length > 0 && <div className="mt-2"><Banner tone="info">{s.flags.join(' · ')}</Banner></div>}
          </section>
        )}
      </div>
    </Card>
  );
}

const SOURCE_LABEL = { GENERATED: 'Generated and signed', BORROWER_UPLOAD: 'Borrower upload', OCR_SCAN: 'Scanned at the branch (simulated OCR)', EMAIL_INTAKE: 'Partner intake file' } as const;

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
      <ViewDialog open={!!open} title={open?.title ?? ''} onClose={() => setOpen(null)}>
        <pre className="doc-pre">{open?.content}</pre>
        <p className="mb-0">{open?.intact ? <Badge tone="green">Matches the stored hash</Badge> : <Badge tone="red">Does not match the stored hash</Badge>} <small className="mono muted">{open?.sha256.slice(0, 16)}...</small></p>
      </ViewDialog>
    </Card>
  );
}

/** PRD F2: the latest message the borrower received in the app (simulated), such as an information request. */
function BorrowerNotice({ detail }: { detail: CaseDetail }) {
  const n = detail.activities.filter((a) => a.action === 'BORROWER_NOTIFIED').at(-1);
  if (!n) return null;
  return (
    <Card title="What the borrower sees" tag={<SimTag />}>
      <p className="m-0 text-[13px]">{String(n.details.message)}</p>
      <p className="muted mt-2 mb-0 text-xs">Sent through {String(n.details.channel)} on {dateTime(n.createdAt)}.</p>
    </Card>
  );
}

/** The KYC and AML screening the latest decision used (from the decision record, not the applicant row). */
function KycCell({ detail }: { detail: CaseDetail }) {
  const d = detail.latestDecision;
  if (!d) return <span className="muted">Runs when the application is submitted</span>;
  const k = d.inputs.kyc;
  if (!k) return <span className="text-[var(--tone-amber-fg)]">Not completed: service {d.inputs.kycError ?? 'unavailable'}. Retry the decision once it is back.</span>;
  const red = { color: 'var(--tone-red-fg)' };
  return (
    <span>
      {k.sanctionsMatch ? <b style={red}>Sanctions or watchlist match</b> : 'No sanctions match'}
      {' · '}{k.identityVerified ? 'Identity verified' : <b style={red}>Identity not verified</b>}
      <small className="muted mono block">{k.provider} {k.reference}</small>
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
    case 'RECOMMENDED': return detail.application.product.secured
      ? <Banner tone="mc" title="Awaiting the credit committee.">The loan officer sent a recommendation. Three approvers vote; the majority decides.</Banner>
      : <Banner tone="mc" title="Awaiting approver.">The loan officer sent a recommendation. An approver with enough authority must decide.</Banner>;
    case 'DECLINED': return <Banner tone="bad" title="Declined.">{detail.approvals.find((a) => a.action === 'DECLINE')?.note ?? reasons}</Banner>;
    case 'APPROVED': return <Banner tone="ok" title={d?.outcome === 'APPROVE' && detail.recommendations.length === 0 ? 'Auto-approved.' : 'Approved.'}>{d?.outcome === 'APPROVE' && detail.recommendations.length === 0 ? `Score ${d.score} (${d.grade}) in the auto-approve band, all policy rules passed. ` : ''}Waiting for the borrower to accept and sign {php(detail.application.approvedAmountCentavos)} over {detail.application.approvedTenorMonths} months.</Banner>;
    case 'READY_FOR_BOOKING': return <Banner tone="info" title="Ready for booking.">Borrower signed. Loan operations can prepare the booking.</Banner>;
    case 'BOOKING_PENDING_CHECK': return <Banner tone="mc" title="Booking awaiting checker.">Prepared by {detail.booking?.preparedByName}. Another loan operations user who did not prepare it must confirm.</Banner>;
    case 'BOOKING_FAILED': return <Banner tone="bad" title="Booking failed.">{asSentence(detail.booking?.lastError)} Safe to retry; no duplicate will be created.</Banner>;
    case 'BOOKED': return <Banner tone="warn" title="Booked, payout pending.">{detail.booking?.lastError ?? 'Disbursement not yet completed.'} Retry releases the funds once.</Banner>;
    case 'DISBURSED': return <Banner tone="ok" title="Booked and disbursed.">{detail.loanAccount?.coreReference}: {php(detail.disbursement?.amountCentavos)} released. Decision record, loan account, schedule and disbursement all agree.</Banner>;
    default: return null;
  }
}
