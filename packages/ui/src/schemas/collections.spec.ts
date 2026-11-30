import { describe, expect, it } from 'vitest';
import { addIsoDays, callSchema, promiseSchema, proposeSchema, recoverySchema, rejectSchema, restructureRequestSchema, writeOffSchema } from './collections';

// Each case pins a client rule to the API rule it repeats (DTO or service), so the two cannot drift silently.
type Parsed = { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } };
const msg = (r: Parsed, path: string) => r.error?.issues.find((i) => i.path.join('.') === path)?.message;

describe('collections forms', () => {
  const today = '2026-11-28';
  it('promise: amount above zero and not above the outstanding balance (PromiseDto, collections.service)', () => {
    const s = promiseSchema(5_000_000, today);
    expect(msg(s.safeParse({ amount: '0', date: today }), 'amount')).toBe('Enter an amount above zero');
    expect(msg(s.safeParse({ amount: '50,000.01', date: today }), 'amount')).toBe('The promised amount cannot be more than the outstanding balance of ₱50,000.00');
    expect(s.parse({ amount: '50,000', date: today })).toEqual({ amount: 5_000_000, date: today });
  });
  it('promise date: a real date from today to 30 days ahead', () => {
    const s = promiseSchema(5_000_000, today);
    expect(msg(s.safeParse({ amount: '100', date: '2026-02-30' }), 'date')).toBe('Enter the promised payment date as YYYY-MM-DD');
    expect(msg(s.safeParse({ amount: '100', date: '2026-11-27' }), 'date')).toBe('The promised date must be between today (2026-11-28) and 2026-12-28');
    expect(s.safeParse({ amount: '100', date: addIsoDays(today, 30) }).success).toBe(true);
    expect(s.safeParse({ amount: '100', date: addIsoDays(today, 31) }).success).toBe(false);
  });
  it('proposed terms: tenor 3 to 36 and holiday 0 to 3 whole months (workout.service)', () => {
    expect(msg(proposeSchema.safeParse({ tenor: '2', holiday: '0', note: '' }), 'tenor')).toBe('The new remaining tenor must be 3 to 36 months');
    expect(msg(proposeSchema.safeParse({ tenor: '18', holiday: '4', note: '' }), 'holiday')).toBe('A payment holiday can be 0 to 3 months');
    expect(proposeSchema.safeParse({ tenor: '18.5', holiday: '1', note: '' }).success).toBe(false);
    expect(proposeSchema.parse({ tenor: '18', holiday: '0', note: '' })).toMatchObject({ tenor: 18, holiday: 0 });
  });
  it('reasons and justifications use the DTO lengths', () => {
    expect(restructureRequestSchema.safeParse({ reason: 'abcd' }).success).toBe(false);
    expect(rejectSchema.safeParse({ note: 'abcd' }).success).toBe(false);
    expect(rejectSchema.safeParse({ note: 'abcde' }).success).toBe(true);
    expect(msg(writeOffSchema.safeParse({ justification: 'x'.repeat(9) }), 'justification')).toBe('Write at least 10 characters');
    expect(callSchema.safeParse({ outcome: 'NO_ANSWER', note: '' }).success).toBe(true);
  });
  it('recovery: not above the unrecovered balance (workout.service)', () => {
    expect(msg(recoverySchema(500_000).safeParse({ amount: '5,000.01', note: '' }), 'amount')).toBe('The recovery cannot be more than the unrecovered balance of ₱5,000.00');
    expect(recoverySchema(500_000).parse({ amount: '5,000', note: '' }).amount).toBe(500_000);
  });
});
