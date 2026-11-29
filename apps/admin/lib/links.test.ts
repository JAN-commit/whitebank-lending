import { describe, expect, it } from 'vitest';
import { landing } from './links';

/** Spec staff-sign-in (revamp-ui). */
describe('admin console sign-in', () => {
  it('Scenario "Supervisor signs in to the admin console": Ella Reyes lands on the simulators screen', () => {
    expect(landing('LOAN_OPS_SUPERVISOR')).toBe('/simulators');
  });
});
