'use client';
import Link from 'next/link';
import { Shell } from '@/components/Shell';
import { ADMIN_URL } from '@/lib/admin-link';
import { homeModel, primaryActionFor, screenLabel } from '@/lib/home';
import { useApps } from '@/lib/use-apps';
import { ROLE_LABEL, php, pesos0 } from '@whitebank/ui/format';
import { useSession } from '@whitebank/ui/session';
import { cx, ListState, Money, PageHeader, Skeleton, SlaCell, StagePill } from '@whitebank/ui/ui';

/** Home: where every back office user lands after sign-in (spec staff-home, revamp-ui D10). */
export default function HomePage() {
  return <Shell crumbs={[{ label: 'Home' }]}><Home /></Shell>;
}

function Home() {
  const { user } = useSession();
  const { apps, error, reload } = useApps();
  if (!user) return null;
  const m = homeModel(user, apps ?? []);
  const first = user.name.split(' ')[0];
  // The one primary action for the role (spec staff-home): New application, Approvals or Booking.
  const primary = primaryActionFor(user.role);
  return (
    <>
      <PageHeader title={`Good day, ${first}`} desc={<>{ROLE_LABEL[user.role]}{m.limitCentavos !== null && <> · approval limit <Money c={m.limitCentavos} /></>}. Here is your work right now.</>}
        actions={<Link href={primary.screen} className="btn acc">{primary.label}</Link>} />
      <div className={cx('kpis', m.tiles.length === 3 && 'k3', m.tiles.length === 2 && 'k2')}>
        {m.tiles.map((t) => (
          <Link key={t.key} href={t.href} className={cx('card kpi home-tile', t.tone)}>
            <p>{t.label}</p><b>{apps ? t.value : '-'}</b><small className="tile-go">{screenLabel(t.href)} <span aria-hidden="true">→</span></small>
          </Link>
        ))}
      </div>
      {/* Next to act on and the stage bars share one row at equal height; Go to spans the full width below,
          so neither column leaves an empty gap under the shorter card. */}
      <div className="split home-split">
        <section className="card" aria-labelledby="next-h">
          <div className="hd"><h3 id="next-h">Next to act on</h3>{m.more > 0 && <Link href="/queues" className="tag">+{m.more} more in your queue</Link>}</div>
          <div className="bd np">
            <ListState loading={!apps && !error} error={error} onRetry={reload} empty={!m.next.length && 'Nothing waiting for you'} emptyHint="New cases show up here as soon as they reach you.">
              <ul className="home-list">
                {m.next.map((a) => (
                  <li key={a.id}>
                    <Link className="home-row" href={`/cases/${a.id}`}>
                      <span className="grow"><b>{a.applicant?.fullName}</b><small className="mono muted">{a.ref} · {pesos0(a.recommendation?.amountCentavos ?? a.approvedAmountCentavos ?? a.requestedAmountCentavos)}</small></span>
                      <StagePill status={a.status} />
                      <SlaCell sla={a.sla} />
                    </Link>
                  </li>
                ))}
              </ul>
            </ListState>
          </div>
        </section>
        <section className="card" aria-labelledby="stage-h">
          <div className="hd"><h3 id="stage-h">Your queue by stage</h3><span className="tag">{apps ? `${m.stages.reduce((n, x) => n + x.count, 0)} cases` : ''}</span></div>
          <div className="bd">
            {!apps ? <Skeleton rows={3} label="Loading your queue" /> : m.stages.length === 0 ? <p className="muted m-0">Your queue is empty.</p> : (
              <ul className="stage-bars">
                {m.stages.map((x) => {
                  const total = m.stages.reduce((n, y) => n + y.count, 0);
                  return (
                    <li key={x.key}>
                      <Link href={`/queues?stage=${x.key}`}>
                        <span className="stage-bars-l">{x.label}</span><b>{x.count}</b>
                        <span className="stage-bars-m" aria-hidden="true"><i style={{ width: `${Math.round((x.count / total) * 100)}%` }} /></span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
      <section className="card home-go" aria-labelledby="go-h">
        <div className="hd"><h3 id="go-h">Go to</h3></div>
        <div className="bd">
          <ul className="home-links">
            {m.shortcuts.map((s) => {
              const href = s.screen === 'simulators' ? `${ADMIN_URL}/simulators` : s.screen;
              return <li key={s.screen}><Link href={href}>{s.label}<span aria-hidden="true">→</span></Link></li>;
            })}
          </ul>
          {m.limitCentavos !== null && <p className="muted mt-3 mb-0 text-[13px]">Cases above {php(m.limitCentavos)} are read-only for you and go to an approver with a higher limit.</p>}
        </div>
      </section>
    </>
  );
}
