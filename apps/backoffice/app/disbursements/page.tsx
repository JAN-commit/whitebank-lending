'use client';
import { useRouter } from 'next/navigation';
import { Icon } from '@whitebank/ui/icons';
import { Shell } from '@/components/Shell';
import { ErrorBanner, Kpi, PageHeader, SimTag } from '@whitebank/ui/ui';
import { dateTime, pesos0 } from '@whitebank/ui/format';
import { useApps } from '@/lib/use-apps';

export default function DisbursementsPage() {
  const router = useRouter();
  const { apps, error } = useApps();
  const list = (apps ?? []).filter((a) => a.status === 'DISBURSED' && a.booking?.coreReference);
  const total = list.reduce((s, a) => s + (a.booking?.disbursedCentavos ?? 0), 0);
  const retried = list.filter((a) => (a.booking?.attempts ?? 0) > 1).length;
  return (
    <Shell crumbs={[{ label: 'Closing and booking' }, { label: 'Disbursements' }]}>
      <PageHeader icon={<Icon.send />} title="Disbursements" desc="Loans booked in core and the money released. Each loan is released in one payment to the borrower's account." />
      <div className="kpis k3">
        <Kpi label="Shown below" value={apps ? list.length : '-'} sub={`${pesos0(total)} released`} />
        <Kpi label="Failed and retried" value={apps ? retried : '-'} sub="same idempotency key, no duplicates" />
        <Kpi label="Staged disbursement" value="Phase 2" sub="tranche releases (LND-BKG-006)" />
      </div>
      <ErrorBanner error={error} />
      <section className="card">
        <div className="hd"><h3>Released loans</h3><span className="tag"><SimTag /> core banking</span></div>
        <div className="bd np">
          {!apps && !error ? <div className="empty">Loading...</div> : list.length === 0 ? <div className="empty"><b>No disbursements yet</b></div> : (
            <div className="tw"><table className="t">
              <thead><tr><th>Borrower</th><th>Core loan account</th><th>Amount</th><th>Paid to</th><th>Released</th></tr></thead>
              <tbody>{list.map((a) => (
                <tr key={a.id} className="cl" onClick={() => router.push(`/cases/${a.id}`)}>
                  <td><b className="strong">{a.applicant?.fullName}</b><br /><small className="mono muted">{a.ref}</small></td>
                  <td className="mono">{a.booking!.coreReference}</td>
                  <td className="num strong">{pesos0(a.booking!.disbursedCentavos)}</td>
                  <td>{a.booking!.destination}</td>
                  <td className="muted">{a.booking!.disbursedAt ? dateTime(a.booking!.disbursedAt) : '-'}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      </section>
    </Shell>
  );
}
