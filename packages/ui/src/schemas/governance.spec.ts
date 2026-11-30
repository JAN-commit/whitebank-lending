import { describe, expect, it } from 'vitest';
import { amlExportSchema } from './compliance';
import { automationSchema, ruleChangeSchema, ruleReviewSchema } from './governance';

// Each case pins a client rule to the API rule it repeats (DTO), so the two cannot drift silently.
type Parsed = { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } };
const msg = (r: Parsed, path: string) => r.error?.issues.find((i) => i.path.join('.') === path)?.message;

const PL_RS_2_FORM = {
  approveMin: '700', declineBelow: '600', minAge: '21', maxAge: '65', maxDtiPct: '50', dtiReferPct: '40', incomeMismatchPct: '15',
  thinFileCapCentavos: '100,000.00', changeNote: 'Tighten the referral',
};

describe('compliance and decisioning forms', () => {
  it('Export from the screen with an empty note: a field error and nothing to send (AmlExportDto note 3 to 1000)', () => {
    expect(msg(amlExportSchema.safeParse({ note: '' }), 'note')).toBe('Write at least 3 characters');
    expect(msg(amlExportSchema.safeParse({ note: 'ok' }), 'note')).toBe('Write at least 3 characters');
    expect(msg(amlExportSchema.safeParse({ note: 'x'.repeat(1001) }), 'note')).toBe('Keep it under 1000 characters');
    expect(amlExportSchema.safeParse({ note: 'Reviewed, true match' }).success).toBe(true);
  });

  it('rule set draft: whole numbers in the DTO ranges, pesos to centavos, change note 5 to 1000 (DraftRuleSetDto)', () => {
    const ok = ruleChangeSchema('create').safeParse(PL_RS_2_FORM);
    expect(ok.success).toBe(true);
    expect(ok.data?.thinFileCapCentavos).toBe(10_000_000);
    expect(msg(ruleChangeSchema('create').safeParse({ ...PL_RS_2_FORM, maxAge: '6.5' }), 'maxAge')).toBe('Enter a whole number from 0 to 120');
    expect(msg(ruleChangeSchema('create').safeParse({ ...PL_RS_2_FORM, changeNote: 'abcd' }), 'changeNote')).toBe('Write at least 5 characters');
    // A maximum age of 90 is in the DTO range: the API answers with the policy field error (spec "Draft form error").
    expect(ruleChangeSchema('create').safeParse({ ...PL_RS_2_FORM, maxAge: '90' }).success).toBe(true);
    // Editing may leave the note empty (EditRuleSetDto: optional).
    expect(ruleChangeSchema('edit').safeParse({ ...PL_RS_2_FORM, changeNote: '' }).success).toBe(true);
  });

  it('review note 3 to 1000 and automation reason 5 to 500 (ReviewRuleSetDto, AutomationDto)', () => {
    expect(msg(ruleReviewSchema.safeParse({ note: 'no' }), 'note')).toBe('Write at least 3 characters');
    expect(msg(automationSchema.safeParse({ reason: 'x' }), 'reason')).toBe('Write at least 5 characters');
    expect(msg(automationSchema.safeParse({ reason: 'x'.repeat(501) }), 'reason')).toBe('Keep it under 500 characters');
    expect(automationSchema.safeParse({ reason: 'Incident: bureau data quality' }).success).toBe(true);
  });
});
