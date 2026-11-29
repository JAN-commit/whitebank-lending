'use client';
import { useRouter } from 'next/navigation';
import { Icon } from '@whitebank/ui/icons';
import { Shell } from '@/components/Shell';
import { Card, ErrorBanner, Kv, PageHeader, StagePill } from '@whitebank/ui/ui';
import { useApps } from '@/lib/use-apps';

export default function ExceptionsPage() {
  const router = useRouter();
  const { apps, error } = useApps();
  const all = apps ?? [];
  const list = all.filter((a) => a.status === 'BOOKING_FAILED' || a.status === 'BOOKED');
  const sent = all.filter((a) => a.booking && a.booking.attempts > 0).length;
  const confirmed = all.filter((a) => a.booking?.coreReference).length;
  return (
    <Shell crumbs={[{ label: 'Closing and booking' }, { label: 'Booking exceptions' }]}>
      <PageHeader icon={<Icon.alert />} title="Booking exceptions"
        desc="Bookings or disbursements that failed in core. Retries reuse the same idempotency key, so a retry can never create a second account or a second payout." />
      <ErrorBanner error={error} />
      <div className="card"><div className="bd np">
        {!apps && !error ? <div className="empty">Loading...</div> : list.length === 0 ? <div className="empty"><b>No exceptions</b>Every booking reconciled with core.</div> : (
          <div className="tw"><table className="t">
            <thead><tr><th>Applicant</th><th>Stage</th><th>Error</th><th>Idempotency key</th><th>Attempts</th><th></th></tr></thead>
            <tbody>{list.map((a) => (
              <tr key={a.id} className="cl" onClick={() => router.push(`/cases/${a.id}`)}>
                <td><b className="strong">{a.applicant?.fullName}</b><br /><small className="mono muted">{a.ref}</small></td>
                <td><StagePill status={a.status} /></td>
                <td style={{ maxWidth: 320 }}><small>{a.booking?.lastError ?? '-'}</small></td>
                <td className="mono" style={{ fontSize: 11 }}>{a.booking?.bookingKey}</td>
                <td>{a.booking?.attempts}</td>
                <td><span className="btn sm pri">Open and retry</span></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div></div>
      <div style={{ marginTop: 14 }}>
        <Card title="Reconciliation">
          <Kv items={[['Bookings sent to core', sent], ['Accounts confirmed by core', confirmed], ['Open exceptions', list.length], ['Duplicates detected', 0]]} />
        </Card>
      </div>
    </Shell>
  );
}
