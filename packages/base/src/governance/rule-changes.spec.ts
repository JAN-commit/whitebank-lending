import { PL_RS_2 } from '@whitebank/decision';
import { pesos } from '@whitebank/shared';
import { applyChanges, ruleSetErrors } from './rule-changes';
import { initialsOf } from './governance.service';

const PRODUCT = { minAmountCentavos: pesos(20_000), maxAmountCentavos: pesos(500_000) };
const fields = (changes: Parameters<typeof applyChanges>[2]) => ruleSetErrors(applyChanges(PL_RS_2, 'PL-RS-3', changes), PRODUCT).map((e) => e.field);

describe('rule set parameters are coherent', () => {
  it('PL-RS-2 itself is coherent', () => {
    expect(fields({})).toEqual([]);
  });

  it('applies only the changed parameters and the new version label', () => {
    const c = applyChanges(PL_RS_2, 'PL-RS-3', { dtiReferPct: 35 });
    expect(c.version).toBe('PL-RS-3');
    expect(c.referral).toEqual({ ...PL_RS_2.referral, dtiReferPct: 35 });
    expect(c.scorecard).toEqual(PL_RS_2.scorecard);
  });

  it('Age range out of bounds: a maximum age of 90 is an error on maxAge', () => {
    expect(fields({ maxAge: 90 })).toEqual(['maxAge']);
    expect(fields({ minAge: 17 })).toEqual(['minAge']);
  });

  it('Incoherent parameters: a referral of 55% with a cap of 50% is an error on the referral', () => {
    expect(fields({ dtiReferPct: 55 })).toEqual(['dtiReferPct']);
    expect(fields({ dtiReferPct: 19 })).toEqual(['dtiReferPct']);
  });

  it('checks the score bands, the cap, the mismatch tolerance and the thin-file cap bounds', () => {
    expect(fields({ approveMin: 650 })).toEqual(['approveMin']);
    expect(fields({ declineBelow: 299 })).toEqual(['declineBelow']);
    expect(fields({ approveMin: 720, declineBelow: 720 })).toEqual(['approveMin']);
    expect(fields({ maxDtiPct: 81 })).toEqual(['maxDtiPct']);
    expect(fields({ incomeMismatchPct: 51 })).toEqual(['incomeMismatchPct']);
    expect(fields({ thinFileCapCentavos: pesos(10_000) })).toEqual(['thinFileCapCentavos']);
  });

  it('boundaries are inclusive where the spec says so', () => {
    expect(fields({ approveMin: 700, declineBelow: 600, minAge: 18, maxAge: 75, maxDtiPct: 80, dtiReferPct: 20, incomeMismatchPct: 50 })).toEqual([]);
  });
});

describe('harness names', () => {
  it('shows initials for roles that cannot open cases', () => {
    expect(initialsOf('Bea Ramirez')).toBe('B. R.');
    expect(initialsOf('Mark Dela Cruz')).toBe('M. D. C.');
  });
});
