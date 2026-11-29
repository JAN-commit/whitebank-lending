import { describe, expect, it } from 'vitest';
import { activityLabel } from './activity-text';

describe('activityLabel', () => {
  it('names no single service when a decision is routed to manual review (bureau or KYC and AML outage)', () => {
    const label = activityLabel('DECISION_PENDING_MANUAL_REVIEW', null);
    expect(label).toBe('Routed to manual review: a service was unavailable');
    expect(label).not.toMatch(/bureau/i);
  });
});
