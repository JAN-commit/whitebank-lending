import { describe, expect, it } from 'vitest';
import type { Activity } from '@whitebank/ui/types';
import { activityLabel, activitySummary } from './activity-text';

describe('activityLabel', () => {
  it('names no single service when a decision is routed to manual review (bureau or KYC and AML outage)', () => {
    const label = activityLabel('DECISION_PENDING_MANUAL_REVIEW', null);
    expect(label).toBe('Routed to manual review: a service was unavailable');
    expect(label).not.toMatch(/bureau/i);
  });

  it('F6: a decline notice and the AML rows read as plain words, never a raw code', () => {
    expect(activityLabel('BORROWER_NOTIFIED', { kind: 'DECLINE_NOTICE' })).toBe('Sent the decline notice to the borrower (simulated)');
    expect(activityLabel('AML_ESCALATED', {})).toBe('Opened an AML escalation');
    expect(activityLabel('AML_REVIEWED_EXPORTED', {})).toBe('Reviewed and exported the AML escalation');
  });

  it('F8: a decision sent to a person by the kill switch shows the routing reason', () => {
    const a = { action: 'DECISION_REFER', details: { reasons: [], score: 742, grade: 'A', routing: 'Kill switch on: every case goes to a person (engine recommends approval)' } } as unknown as Activity;
    expect(activitySummary(a)).toBe('Kill switch on: every case goes to a person (engine recommends approval)');
  });
});
