import { describe, expect, it } from 'vitest';
import { applicationSchema, CONSENTS_MESSAGE } from './application';
import { approvalSchema, recommendationSchema } from './decision';
import { pesos, PESO_FORMAT_MESSAGE } from './money';

const PL = { minAmountCentavos: 2_000_000, maxAmountCentavos: 50_000_000, minTenorMonths: 6, maxTenorMonths: 36 };
const firstError = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }, path: string) =>
  r.error?.issues.find((i) => i.path.join('.') === path)?.message;

describe('money schema (spec staff-form-validation: Money fields parse to integer centavos)', () => {
  it('Scenario "Pesos with commas and centavos": 150,000.50 gives integer 15000050', () => {
    const r = pesos().safeParse('150,000.50');
    expect(r.success && r.data).toBe(15_000_050);
    expect(Number.isInteger(r.data)).toBe(true);
  });
  it('accepts an optional PHP prefix', () => expect(pesos().parse('PHP 1,000')).toBe(100_000));
  it.each(['1000.005', 'abc', '-100', '12.3.4'])('Scenario "Three decimals" and other bad input: %s is a field error', (v) => {
    const r = pesos().safeParse(v);
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe(PESO_FORMAT_MESSAGE);
  });
});

const app = (over: object = {}) => ({ applicantId: 'a1', amount: '150000', tenor: '24', purpose: 'Home improvement', consentCreditCheck: true, consentDataProcessing: true, consentTerms: true, ...over });

describe('application schema (spec staff-form-validation)', () => {
  it('Scenario "Required field left empty": no customer fails on applicantId', () => {
    expect(firstError(applicationSchema(PL).safeParse(app({ applicantId: '' })), 'applicantId')).toBe('Choose a customer');
  });
  it('Scenario "Amount outside product limits": 10000 shows the range', () => {
    expect(firstError(applicationSchema(PL).safeParse(app({ amount: '10000' })), 'amount')).toBe('Amount must be between ₱20,000.00 and ₱500,000.00');
  });
  it('tenor outside the product range', () => {
    expect(firstError(applicationSchema(PL).safeParse(app({ tenor: '37' })), 'tenor')).toBe('Tenor must be 6 to 36 months');
  });
  it('a draft saves without consents, submit needs all three', () => {
    const noConsent = app({ consentTerms: false });
    expect(applicationSchema(PL, 'draft').safeParse(noConsent).success).toBe(true);
    expect(firstError(applicationSchema(PL, 'submit').safeParse(noConsent), 'consents')).toBe(CONSENTS_MESSAGE);
  });
  it('a draft may leave amount and tenor blank, submit may not', () => {
    expect(applicationSchema(PL, 'draft').parse(app({ amount: '', tenor: '' }))).toMatchObject({ amount: null, tenor: null });
    expect(firstError(applicationSchema(PL, 'submit').safeParse(app({ amount: '' })), 'amount')).toBe('Enter an amount');
  });
  it('a draft still rejects a typed amount outside the product', () => {
    expect(applicationSchema(PL, 'draft').safeParse(app({ amount: '10000' })).success).toBe(false);
  });
  it('valid input outputs centavos and months', () => {
    expect(applicationSchema(PL, 'submit').parse(app())).toMatchObject({ amount: 15_000_000, tenor: 24 });
  });
});

describe('recommendation and approval schemas (spec referral-approval note rules)', () => {
  const sugg = { action: 'COUNTER_OFFER' as const, amountCentavos: 28_800_000, tenorMonths: 24 };
  const requested = { amountCentavos: 30_000_000, tenorMonths: 24 };
  const rec = (over: object = {}) => ({ action: 'COUNTER_OFFER', amount: '288000', tenor: '24', overrideReasonCode: '', note: '', ...over });

  it('matching the suggestion needs no reason or note', () => {
    expect(recommendationSchema(PL, sugg, requested).safeParse(rec()).success).toBe(true);
  });
  it('Scenario "Override reason note too short": a note under 10 characters fails on note', () => {
    const r = recommendationSchema(PL, sugg, requested).safeParse(rec({ action: 'APPROVE', overrideReasonCode: 'VERIFIED_INCOME', note: 'short' }));
    expect(firstError(r, 'note')).toBe('Write at least 10 characters');
  });
  it('an override with no reason code fails on overrideReasonCode', () => {
    const r = recommendationSchema(PL, sugg, requested).safeParse(rec({ action: 'APPROVE', note: 'Bank statements confirm salary' }));
    expect(firstError(r, 'overrideReasonCode')).toBe('Pick an override reason');
  });
  it('a counter-offer amount outside the product fails on amount', () => {
    expect(firstError(recommendationSchema(PL, sugg, requested).safeParse(rec({ amount: '600000' })), 'amount')).toMatch(/^Amount must be between/);
  });
  it('decline and return need 5 characters, approve needs none', () => {
    expect(firstError(approvalSchema.safeParse({ decision: 'DECLINE', note: 'no' }), 'note')).toBe('Write at least 5 characters');
    expect(firstError(approvalSchema.safeParse({ decision: 'RETURN', note: '  ab  ' }), 'note')).toBe('Write at least 5 characters');
    expect(approvalSchema.safeParse({ decision: 'APPROVE', note: '' }).success).toBe(true);
  });
});
