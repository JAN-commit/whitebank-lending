import { slaFor, SLA_HOURS } from './sla';

const at = (iso: string) => new Date(iso);

describe('SLA timer', () => {
  it('has no timer for draft, submitted and closed cases', () => {
    for (const s of ['DRAFT', 'SUBMITTED', 'DECLINED', 'DISBURSED'] as const) expect(slaFor(s, at('2026-11-27T00:00:00Z'), at('2026-11-27T01:00:00Z'))).toBeNull();
  });

  it('counts down from the time the status started', () => {
    const r = slaFor('REFERRED', at('2026-11-27T00:00:00Z'), at('2026-11-27T03:30:00Z'))!;
    expect(r.targetHours).toBe(SLA_HOURS.REFERRED);
    expect(r.dueAt).toBe('2026-11-27T08:00:00.000Z');
    expect(r.hoursLeft).toBe(4);
    expect(r.state).toBe('OK');
  });

  it('turns amber at 2 hours or less', () => {
    expect(slaFor('REFERRED', at('2026-11-27T00:00:00Z'), at('2026-11-27T05:00:00Z'))!.state).toBe('OK'); // 3h left
    expect(slaFor('REFERRED', at('2026-11-27T00:00:00Z'), at('2026-11-27T06:00:00Z'))!.state).toBe('WARN'); // 2h left
    expect(slaFor('REFERRED', at('2026-11-27T00:00:00Z'), at('2026-11-27T07:59:00Z'))!).toMatchObject({ hoursLeft: 0, state: 'WARN' });
  });

  it('is breached once past due, counting whole hours over (at least 1)', () => {
    expect(slaFor('REFERRED', at('2026-11-27T00:00:00Z'), at('2026-11-27T08:00:00Z'))!).toMatchObject({ hoursLeft: 0, state: 'WARN' });
    expect(slaFor('REFERRED', at('2026-11-27T00:00:00Z'), at('2026-11-27T08:01:00Z'))!).toMatchObject({ hoursLeft: -1, state: 'BREACHED' });
    expect(slaFor('REFERRED', at('2026-11-27T00:00:00Z'), at('2026-11-27T09:59:00Z'))!).toMatchObject({ hoursLeft: -1, state: 'BREACHED' });
    expect(slaFor('BOOKING_PENDING_CHECK', at('2026-11-27T00:00:00Z'), at('2026-11-27T05:00:00Z'))!).toMatchObject({ hoursLeft: -3, state: 'BREACHED' });
  });
});
