import { describe, expect, it } from 'vitest';
import { applicationSchema, canOpenStep, CONSENTS_MESSAGE, consentsComplete, PURPOSE_REQUIRED, stepErrors, stepFields } from './application';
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

describe('spec staff-screen-feedback (revamp-ui)', () => {
  it('Scenario "Decline needs a note": a note under 5 characters fails on note, so the decline is not sent', () => {
    expect(firstError(approvalSchema.safeParse({ decision: 'DECLINE', note: 'bad' }), 'note')).toBe('Write at least 5 characters');
    expect(approvalSchema.safeParse({ decision: 'DECLINE', note: 'Income not verified' }).success).toBe(true);
  });
});

describe('application stepper (spec assisted-application-stepper, staff-form-validation, revamp-ui)', () => {
  const values = (over: object = {}) => ({ applicantId: 'a1', amount: '150,000', tenor: '24', purpose: 'Home repair', consentCreditCheck: false, consentDataProcessing: false, consentTerms: false, ...over });

  it('steps own their fields; Preview owns none', () => {
    expect(stepFields('customer')).toEqual(['applicantId']);
    expect(stepFields('request')).toEqual(['amount', 'tenor', 'purpose']);
    expect(stepFields('preview')).toEqual([]);
  });

  it('Scenario "Next with no customer" and "Required field left empty": step 1 fails on the customer field only', () => {
    expect(stepErrors(values({ applicantId: '', amount: '' }), PL, 'customer')).toEqual({ applicantId: 'Choose a customer' });
  });

  it('Scenario "Amount outside product limits": 10000 on step 2 fails on amount with the allowed range', () => {
    const e = stepErrors(values({ amount: '10000' }), PL, 'request');
    expect(Object.keys(e)).toEqual(['amount']);
    expect(e.amount).toMatch(/^Amount must be between/);
  });

  it('step 2 needs amount and tenor before Preview, and ignores the consents', () => {
    expect(Object.keys(stepErrors(values({ amount: '', tenor: '' }), PL, 'request')).sort()).toEqual(['amount', 'tenor']);
    expect(stepErrors(values(), PL, 'request')).toEqual({});
  });

  it('Scenario "Next with an empty loan request": amount, tenor and purpose all empty each get their own message', () => {
    const e = stepErrors(values({ amount: '', tenor: '', purpose: '' }), PL, 'request');
    expect(Object.keys(e).sort()).toEqual(['amount', 'purpose', 'tenor']);
    expect(e.purpose).toBe(PURPOSE_REQUIRED);
  });

  it('step 2 needs a purpose to go on, as the API needs one to submit; a draft may leave it empty', () => {
    expect(stepErrors(values({ purpose: '  ' }), PL, 'request')).toEqual({ purpose: PURPOSE_REQUIRED });
    expect(applicationSchema(PL, 'draft').safeParse(values({ purpose: '' })).success).toBe(true);
  });

  it('Scenario "A consent missing": two of three is not complete, so the confirmation sends nothing', () => {
    expect(consentsComplete(values({ consentCreditCheck: true, consentDataProcessing: true }))).toBe(false);
    expect(consentsComplete(values({ consentCreditCheck: true, consentDataProcessing: true, consentTerms: true }))).toBe(true);
    expect(CONSENTS_MESSAGE).toBe('All three consents are needed to submit');
  });
});

/** Spec assisted-application-stepper (polish-ui-production) "Reopen a finished step from the indicator". */
describe('step indicator', () => {
  it('Scenario "Back to Customer from Preview": a done step or the current one opens', () => {
    expect(canOpenStep('customer', 'preview')).toBe(true);
    expect(canOpenStep('request', 'preview')).toBe(true);
    expect(canOpenStep('preview', 'preview')).toBe(true);
  });
  it('Scenario "Later step is not a shortcut": Preview does not open from step 1', () => {
    expect(canOpenStep('preview', 'customer')).toBe(false);
    expect(canOpenStep('request', 'customer')).toBe(false);
  });
});
