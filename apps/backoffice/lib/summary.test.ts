import { describe, expect, it } from 'vitest';
import { serviceSummary, type ServiceRow } from './summary';

/** Spec staff-screen-layout (polish-ui-production) "Simulators screen says which services are not normal". */
const names: Record<string, string> = { credit_bureau: 'Credit bureau', core_banking: 'Core banking', kyc_aml: 'KYC and AML screening' };
const nameOf = (s: string) => names[s] ?? s;
const all = (over: Partial<Record<string, ServiceRow['mode']>> = {}): ServiceRow[] =>
  ['credit_bureau', 'kyc_aml', 'core_banking'].map((service) => ({ service, mode: over[service] ?? 'normal' }));

describe('simulators summary', () => {
  it('Scenario "All normal": says so and offers nothing to reset', () => {
    const s = serviceSummary(all(), nameOf);
    expect(s.allNormal).toBe(true);
    expect(s.notNormal).toEqual([]);
    expect(s.text).toBe('All services are normal.');
  });
  it('Scenario "One service in outage": counts and names it', () => {
    const s = serviceSummary(all({ credit_bureau: 'outage' }), nameOf);
    expect(s.allNormal).toBe(false);
    expect(s.text).toBe('1 service is not normal: Credit bureau.');
  });
  it('Scenario "Set all to normal": exactly the services not in Normal are changed', () => {
    const s = serviceSummary(all({ credit_bureau: 'outage', core_banking: 'timeout' }), nameOf);
    expect(s.notNormal.map((r) => r.service)).toEqual(['credit_bureau', 'core_banking']);
    expect(s.text).toBe('2 services are not normal: Credit bureau, Core banking.');
  });
});
