'use client';
import { useRouter } from 'next/navigation';
import { Icon } from '@whitebank/ui/icons';
import { Shell } from '@/components/Shell';
import { Card, ErrorBanner, Kpi, PageHeader, SlaCell } from '@whitebank/ui/ui';
import { pesos0 } from '@whitebank/ui/format';
import { useSession } from '@whitebank/ui/session';
import type { QueueItem } from '@/lib/types-list';
import { useApps } from '@/lib/use-apps';

function Rows({ rows, cols, empty }: { rows: QueueItem[]; cols: [string, (a: QueueItem) => React.ReactNode][]; empty: string }) {
  const router = useRouter();
  if (!rows.length) return <div className="empty"><b>{empty}</b></div>;
  return (
    <div className="tw"><table className="t">
      <thead><tr>{cols.map(([h]) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((a) => <tr key={a.id} className="cl" onClick={() => router.push(`/cases/${a.id}`)}>{cols.map(([h, c]) => <td key={h}>{c(a)}</td>)}</tr>)}</tbody>
    </table></div>
  );
}

const who = (a: QueueItem) => <><b className="strong">{a.applicant?.fullName}</b><br /><small className="mono muted">{a.ref}</small></>;

export default function BookingPage() {
  const { user } = useSession();
  const { apps, error } = useApps();
  const list = apps ?? [];
  const ready = list.filter((a) => a.status === 'READY_FOR_BOOKING');
  const pending = list.filter((a) => a.status === 'BOOKING_PENDING_CHECK');
  const mineToCheck = pending.filter((a) => a.booking?.preparedByName !== user?.name);
  return (
    <Shell crumbs={[{ label: 'Closing and booking' }, { label: 'Booking' }]}>
      <PageHeader icon={<Icon.book />} title="Booking"
        desc="Approved and signed loans ready to be created in core banking. A second loan operations user checks every booking before core creates the loan and releases the money." />
      <div className="kpis">
        <Kpi label="Ready to book" value={apps ? ready.length : '-'} />
        <Kpi label="Waiting for checker" value={apps ? pending.length : '-'} sub={apps ? `${mineToCheck.length} you can check` : undefined} />
        <Kpi label="Disbursed" value={apps ? list.filter((a) => a.status === 'DISBURSED').length : '-'} sub="all time" />
        <Kpi label="Exceptions" value={apps ? list.filter((a) => a.status === 'BOOKING_FAILED' || a.status === 'BOOKED').length : '-'} sub="safe to retry" />
      </div>
      <ErrorBanner error={error} />
      <div className="split">
        <Card title="Ready to book" flush>
          <Rows rows={ready} empty="Nothing ready to book" cols={[['Applicant', who], ['Product', (a) => a.product?.name], ['Approved', (a) => pesos0(a.approvedAmountCentavos)], ['SLA', (a) => <SlaCell sla={a.sla} />]]} />
        </Card>
        <Card title="Waiting for checker" flush>
          <Rows rows={pending} empty="None" cols={[['Applicant', who], ['Amount', (a) => pesos0(a.approvedAmountCentavos)], ['Maker', (a) => a.booking?.preparedByName ?? '-'], ['Key', (a) => <span className="mono" style={{ fontSize: 11 }}>{a.booking?.bookingKey.slice(0, 13)}</span>]]} />
        </Card>
      </div>
      <p className="muted" style={{ fontSize: 12.5, marginTop: 12 }}>Open a case to run its pre-booking checklist, prepare the booking (maker) or confirm it (checker). The maker cannot check their own booking.</p>
    </Shell>
  );
}
