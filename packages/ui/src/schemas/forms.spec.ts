import { describe, expect, it } from 'vitest';
import { committeeVoteSchema, conditionsMetSchema, infoRequestSchema, lienSchema } from './case';
import { isOverride, recommendationSchema } from './decision';

// Each case pins a client rule to the API rule it repeats (DTO or service), so the two cannot drift silently.
type Parsed = { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } };
const msg = (r: Parsed, path: string) => r.error?.issues.find((i) => i.path.join('.') === path)?.message;

describe('case forms', () => {
  it('info request: at least one document and a 5 to 500 character message (InfoRequestDto)', () => {
    expect(msg(infoRequestSchema.safeParse({ documents: [], message: 'Please upload' }), 'documents')).toBe('Pick at least one document');
    expect(msg(infoRequestSchema.safeParse({ documents: ['PAYSLIPS_2M'], message: 'abcd' }), 'message')).toBe('Write at least 5 characters');
    expect(msg(infoRequestSchema.safeParse({ documents: ['PAYSLIPS_2M'], message: 'x'.repeat(501) }), 'message')).toBe('Keep it under 500 characters');
    expect(infoRequestSchema.safeParse({ documents: ['PAYSLIPS_2M'], message: 'abcde' }).success).toBe(true);
    // Same as the API, which trims first: only spaces is not a message.
    expect(msg(infoRequestSchema.safeParse({ documents: ['PAYSLIPS_2M'], message: '        ' }), 'message')).toBe('Write at least 5 characters');
  });
  it('no suggestion: declining an engine decline is not an override, as in review.service', () => {
    expect(isOverride(null, 'DECLINE', null, null, 'DECLINE')).toBe(false);
    expect(isOverride(null, 'APPROVE', 100, 12, 'DECLINE')).toBe(true);
    const PL = { minAmountCentavos: 2_000_000, maxAmountCentavos: 50_000_000, minTenorMonths: 6, maxTenorMonths: 36 };
    const rec = { action: 'DECLINE', amount: '', tenor: '', overrideReasonCode: '', note: '' };
    expect(recommendationSchema(PL, null, { amountCentavos: 3_000_000, tenorMonths: 12 }, 'DECLINE').safeParse(rec).success).toBe(true);
  });
  it('F5 committee vote: conditions of 5+ characters only when approving with conditions (CommitteeVoteDto, CollateralService.vote)', () => {
    expect(msg(committeeVoteSchema.safeParse({ vote: 'APPROVE_WITH_CONDITIONS', conditions: 'ok', note: '' }), 'conditions')).toBe('State the conditions (at least 5 characters)');
    expect(msg(committeeVoteSchema.safeParse({ vote: 'APPROVE_WITH_CONDITIONS', conditions: '      ', note: '' }), 'conditions')).toBe('State the conditions (at least 5 characters)');
    expect(committeeVoteSchema.safeParse({ vote: 'APPROVE_WITH_CONDITIONS', conditions: 'Submit updated title', note: '' }).success).toBe(true);
    expect(committeeVoteSchema.safeParse({ vote: 'APPROVE', conditions: '', note: '' }).success).toBe(true);
  });
  it('F5 lien and conditions met: trimmed, at least 3 characters, so only spaces fails (LienDto, ConditionsMetDto)', () => {
    expect(msg(lienSchema.safeParse({ lienRef: 'ab' }), 'lienRef')).toBe('Write at least 3 characters');
    expect(lienSchema.safeParse({ lienRef: 'RD-QC-2026-55120' }).success).toBe(true);
    expect(msg(conditionsMetSchema.safeParse({ note: '     ' }), 'note')).toBe('Write at least 3 characters');
    expect(conditionsMetSchema.safeParse({ note: 'Updated title received' }).success).toBe(true);
  });
});
