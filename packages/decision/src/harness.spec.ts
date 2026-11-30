import { pesos } from '@whitebank/shared';
import { decide } from './engine';
import { runHarness } from './harness';
import { routeDecision } from './routing';
import { PL_RS_2 } from './rule-set.pl-rs-2';
import { inputsFor } from './test-inputs';

const LIVE = { mode: 'LIVE' as const, killSwitch: false };

describe('decision routing (automation mode and kill switch)', () => {
  const approve = decide(inputsFor('CUST-001'), PL_RS_2);
  const sanctions = decide(inputsFor('CUST-004'), PL_RS_2);
  const lowScore = decide(inputsFor('CUST-007'), PL_RS_2);
  const outage = decide(inputsFor('CUST-001', { bureauDown: true }), PL_RS_2);

  it('LIVE follows the engine', () => {
    expect(routeDecision(approve, LIVE)).toEqual({ mode: 'LIVE', killSwitch: false, status: 'APPROVED', reason: null });
    expect(routeDecision(lowScore, LIVE).status).toBe('DECLINED');
  });

  it('Clean case with the kill switch on: referred, and the reason says the engine recommends approval', () => {
    expect(routeDecision(approve, { mode: 'LIVE', killSwitch: true })).toEqual({
      mode: 'LIVE', killSwitch: true, status: 'REFERRED', reason: 'Kill switch on: every case goes to a person (engine recommends approval)',
    });
  });

  it('shadow mode and automation off send non-knockout cases to a person and keep the engine view', () => {
    expect(routeDecision(approve, { mode: 'SHADOW', killSwitch: false })).toMatchObject({ status: 'REFERRED', reason: 'Automation in shadow mode: engine recommends approval' });
    expect(routeDecision(lowScore, { mode: 'OFF', killSwitch: false })).toMatchObject({ status: 'REFERRED', reason: 'Automation off: engine recommends decline' });
  });

  it('Knockouts still decline in shadow mode (and with the kill switch on); an outage still waits for manual review', () => {
    expect(routeDecision(sanctions, { mode: 'SHADOW', killSwitch: false })).toMatchObject({ status: 'DECLINED', reason: null });
    expect(routeDecision(sanctions, { mode: 'OFF', killSwitch: true }).status).toBe('DECLINED');
    expect(routeDecision(outage, { mode: 'LIVE', killSwitch: true })).toMatchObject({ status: 'PENDING_MANUAL_REVIEW', reason: null });
  });
});

describe('rule set test harness', () => {
  const cases = ['CUST-001', 'CUST-002', 'CUST-010'].map((ref) => {
    const inputs = inputsFor(ref);
    const before = decide(inputs, PL_RS_2);
    return { applicationId: ref, ref, applicantName: ref, inputs, before };
  });

  it('the same rule set changes nothing', () => {
    const r = runHarness(cases, PL_RS_2);
    expect(r).toMatchObject({ candidateVersion: 'PL-RS-2', total: 3, changed: 0 });
    expect(r.before).toEqual(r.after);
  });

  it('Harness shows the effect: a stricter approve band moves Bea (721) to referral and lists her first', () => {
    const strict = { ...PL_RS_2, version: 'PL-RS-X', bands: { ...PL_RS_2.bands, approveMin: 730 } };
    const r = runHarness(cases, strict);
    expect(r).toMatchObject({ candidateVersion: 'PL-RS-X', total: 3, changed: 1 });
    expect(r.rows).toHaveLength(3);
    expect(r.rows[0]).toMatchObject({ ref: 'CUST-010', beforeVersion: 'PL-RS-2', beforeOutcome: 'APPROVE', afterOutcome: 'REFER', beforeScore: 721, afterScore: 721 });
    expect(r.before.APPROVE).toBe(2);
    expect(r.after.APPROVE).toBe(1);
  });

  it('uses the stored inputs only (a thin file cap change affects the suggestion, not the outcome)', () => {
    const r = runHarness(cases, { ...PL_RS_2, thinFileCapCentavos: pesos(150_000) });
    expect(r.changed).toBe(0);
  });

  it('is pure: the inputs are not changed', () => {
    const snapshot = structuredClone(cases);
    runHarness(cases, { ...PL_RS_2, knockouts: { ...PL_RS_2.knockouts, maxAge: 70 } });
    expect(cases).toEqual(snapshot);
  });
});

describe('published rule set parameters', () => {
  it('Published rule set changes a knockout: maximum age 70 lets a 67-year-old through, PL-RS-2 still declines', () => {
    const at67 = inputsFor('CUST-001', { applicant: { birthDate: '1959-11-28' } });
    const rs70 = { ...PL_RS_2, version: 'PL-RS-3', knockouts: { ...PL_RS_2.knockouts, maxAge: 70 } };
    expect(decide(at67, rs70).reasons.map((x) => x.code)).not.toContain('KO_AGE');
    expect(decide(at67, PL_RS_2).reasons.map((x) => x.code)).toEqual(['KO_AGE']);
  });
});
