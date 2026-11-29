'use client';
import { BOOKING_STATUS_LABEL, dateTime, labelOf, php, rateOf } from '@whitebank/ui/format';
import type { CaseDetail } from '@whitebank/ui/types';
import { Badge, Card, SimTag, Stat } from '@whitebank/ui/ui';

export function BookingPanel({ detail }: { detail: CaseDetail }) {
  const { booking, loanAccount: loan, schedule, scheduleTotals: tot, disbursement } = detail;
  if (!booking) return null;
  const reconciles = !!(loan && tot && tot.principalCentavos === loan.principalCentavos && tot.interestCentavos === loan.totalInterestCentavos && tot.totalCentavos === loan.principalCentavos + loan.totalInterestCentavos);
  return (
    <>
      <Card title="Booking" tag={<span className="mono">{booking.bookingKey}</span>}>
        <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))' }}>
          <Stat items={[['Maker (prepared)', booking.preparedByName], ['Checker (confirmed)', booking.checkedByName ?? 'Waiting for a second loan ops user']]} />
          <Stat items={[['Status', labelOf(BOOKING_STATUS_LABEL, booking.status)], ['Attempts', `${booking.attempts}${booking.lastError ? ` - last error: ${booking.lastError}` : ''}`]]} />
        </div>
      </Card>
      {loan && (
        <Card title={<span>Loan account <SimTag /></span>} tag={<span className="mono">{loan.coreReference}</span>}>
          <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))' }}>
            <Stat items={[['Principal', php(loan.principalCentavos)], ['Total interest (add-on)', php(loan.totalInterestCentavos)], ['Total repayable', php(loan.principalCentavos + loan.totalInterestCentavos)]]} />
            <Stat items={[['Rate and tenor', `${rateOf(loan)}, ${loan.tenorMonths} months`], ['Booked', dateTime(loan.bookedAt)],
              ['Disbursement', disbursement ? `${php(disbursement.amountCentavos)} - ${disbursement.externalReference}` : 'Not yet disbursed']]} />
          </div>
        </Card>
      )}
      {schedule.length > 0 && tot && (
        <Card title="Repayment schedule" actions={reconciles ? <Badge tone="green">Reconciles to the centavo</Badge> : <Badge tone="red">Does not reconcile</Badge>} flush>
          <p className="muted" style={{ fontSize: 12, margin: 0, padding: '10px 16px' }}>Interest = principal x monthly rate x months, rounded once (half up) to the centavo. Each month gets an equal share rounded down; the last month takes the remainder.</p>
          <div className="tw" style={{ maxHeight: 420, overflowY: 'auto' }}>
            <table className="t num">
              <thead><tr><th>#</th><th>Due date</th><th className="r">Principal</th><th className="r">Interest</th><th className="r">Installment</th></tr></thead>
              <tbody>
                {schedule.map((s) => <tr key={s.installmentNo}><td>{s.installmentNo}</td><td>{s.dueDate}</td><td className="r">{php(s.principalCentavos)}</td><td className="r">{php(s.interestCentavos)}</td><td className="r strong">{php(s.totalCentavos)}</td></tr>)}
              </tbody>
              <tfoot><tr><td colSpan={2}>Total</td><td className="r">{php(tot.principalCentavos)}</td><td className="r">{php(tot.interestCentavos)}</td><td className="r">{php(tot.totalCentavos)}</td></tr></tfoot>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
