'use client';
import { AppTable } from '@/components/AppTable';
import { Icon } from '@whitebank/ui/icons';
import { Shell } from '@/components/Shell';
import { ErrorBanner, Kpi, PageHeader } from '@whitebank/ui/ui';
import { pesos0, php } from '@whitebank/ui/format';
import { useSession } from '@whitebank/ui/session';
import { useApps } from '@/lib/use-apps';

export default function ApprovalsPage() {
  const { user } = useSession();
  const { apps, error } = useApps();
  const list = apps ?? [];
  const waiting = list.filter((a) => a.status === 'RECOMMENDED');
  const limit = user?.authorityLimitCentavos ?? 0;
  const amountOf = (a: (typeof list)[number]) => a.recommendation?.amountCentavos ?? 0;
  const within = waiting.filter((a) => amountOf(a) <= limit);
  return (
    <Shell crumbs={[{ label: 'My work' }, { label: 'Approvals' }]}>
      <PageHeader icon={<Icon.check />} title="Approvals"
        desc={`${user?.name ?? ''} · authority ${php(limit).replace('.00', '')}. Recommendations above your authority need an approver with a higher limit; the API blocks them for you.`} />
      <div className="kpis">
        <Kpi label="Waiting on you" value={apps ? waiting.length : '-'} />
        <Kpi label="Within your authority" value={apps ? within.length : '-'} sub={`up to ${pesos0(limit)}`} />
        <Kpi label="Approved" value={apps ? list.filter((a) => a.approvedAmountCentavos && a.latestDecision?.outcome === 'REFER').length : '-'} sub="after referral" />
        <Kpi label="Your limit" value={pesos0(limit)} sub="approval authority" />
      </div>
      <ErrorBanner error={error} />
      <div className="card"><div className="bd np">
        <AppTable rows={waiting} loading={!apps && !error} empty="No recommendations waiting" extra={[
          {
            h: 'Recommendation',
            cell: (a) => a.recommendation && (
              <small>
                <b>{a.recommendation.action === 'COUNTER_OFFER' ? 'Counter-offer' : a.recommendation.action === 'APPROVE' ? 'Approve' : 'Decline'}</b>{' '}
                {a.recommendation.action !== 'DECLINE' && pesos0(a.recommendation.amountCentavos)}
                {a.recommendation.isOverride && <><br /><span className="pill warn">Override</span></>}
              </small>
            ),
          },
          { h: 'Authority', cell: (a) => amountOf(a) <= limit ? <small className="muted">Within your limit</small> : <span className="pill bad">Above your limit</span> },
        ]} />
      </div></div>
    </Shell>
  );
}
