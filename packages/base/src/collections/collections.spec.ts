import { bucketOf, restructureInstallments } from './collections-math';
import { callBlockReason, manilaParts } from './contact-rules';

/** Manila is UTC+8 with no daylight saving, so a Manila wall-clock time maps to a fixed UTC instant. */
const manila = (isoLocal: string) => new Date(`${isoLocal}+08:00`);

describe('contact rules (FCR-1)', () => {
  // 2026-11-27 is a Friday, 2026-11-28 a Saturday, 2026-11-29 a Sunday.
  it('allows calls from 08:00 up to but not including 20:00 Manila time, Monday to Saturday', () => {
    expect(callBlockReason(manila('2026-11-27T08:00:00'), 0)).toBeNull();
    expect(callBlockReason(manila('2026-11-27T10:30:00'), 0)).toBeNull();
    expect(callBlockReason(manila('2026-11-27T19:59:00'), 0)).toBeNull();
    expect(callBlockReason(manila('2026-11-28T12:00:00'), 0)).toBeNull();
  });

  it('blocks calls before 08:00 and from 20:00', () => {
    expect(callBlockReason(manila('2026-11-27T07:59:00'), 0)).toMatch(/Outside permitted contact hours/);
    expect(callBlockReason(manila('2026-11-27T20:00:00'), 0)).toMatch(/Outside permitted contact hours/);
    expect(callBlockReason(manila('2026-11-27T21:15:00'), 0)).toMatch(/8:00 AM to 8:00 PM/);
    expect(callBlockReason(manila('2026-11-27T00:30:00'), 0)).not.toBeNull();
  });

  it('blocks calls on Sunday at any hour', () => {
    expect(callBlockReason(manila('2026-11-29T10:00:00'), 0)).toMatch(/Sundays/);
  });

  it('uses Manila time, not the server time zone', () => {
    // 13:00 UTC is 21:00 in Manila: blocked. 01:00 UTC is 09:00 in Manila: allowed.
    expect(callBlockReason(new Date('2026-11-27T13:00:00Z'), 0)).not.toBeNull();
    expect(callBlockReason(new Date('2026-11-27T01:00:00Z'), 0)).toBeNull();
    expect(manilaParts(new Date('2026-11-27T16:30:00Z'))).toEqual({ date: '2026-11-28', weekday: 6, hour: 0, minute: 30 });
  });

  it('blocks a fourth call on the same day', () => {
    expect(callBlockReason(manila('2026-11-27T10:00:00'), 2)).toBeNull();
    expect(callBlockReason(manila('2026-11-27T10:00:00'), 3)).toMatch(/Daily contact limit reached \(3 of 3/);
  });
});

describe('collections figures', () => {
  it('places days past due in the configured buckets', () => {
    expect(bucketOf(0)).toBe('Current');
    expect([1, 12, 30].map(bucketOf)).toEqual(['1-30', '1-30', '1-30']);
    expect([31, 34, 60].map(bucketOf)).toEqual(['31-60', '31-60', '31-60']);
    expect([61, 63, 90].map(bucketOf)).toEqual(['61-90', '61-90', '61-90']);
    expect([91, 128, 2000].map(bucketOf)).toEqual(['90+', '90+', '90+']);
    expect(() => bucketOf(-1)).toThrow();
    expect(() => bucketOf(1.5)).toThrow();
  });

  it('re-spreads the outstanding balance so installments sum exactly to it', () => {
    // Teresa Villanueva: PHP 74,210.00 over 18 months.
    const r = restructureInstallments(7_421_000, 18);
    expect(r).toEqual({ regularCentavos: 412_277, lastCentavos: 412_291 });
    expect(r.regularCentavos * 17 + r.lastCentavos).toBe(7_421_000);
    for (const [out, n] of [[1, 1], [99_999, 7], [31_240_000, 36], [10_001, 3]]) {
      const x = restructureInstallments(out, n);
      expect(x.regularCentavos * (n - 1) + x.lastCentavos).toBe(out);
      expect(x.lastCentavos - x.regularCentavos).toBeLessThan(n);
      expect(Number.isInteger(x.regularCentavos)).toBe(true);
    }
  });

  it('refuses non-integer or non-positive inputs', () => {
    expect(() => restructureInstallments(100.5, 3)).toThrow();
    expect(() => restructureInstallments(0, 3)).toThrow();
    expect(() => restructureInstallments(100, 0)).toThrow();
  });
});
