import { describe, expect, it } from 'vitest';
import { tabFor } from './case-tabs';

/** Spec case-detail-layout (revamp-ui). */
const keys = (status: Parameters<typeof tabFor>[1]) => tabFor(null, status).tabs.map(([k]) => k);

describe('tabFor', () => {
  it('Scenario "Booking tab before approval": no Booking tab on a recommended case', () => {
    expect(keys('RECOMMENDED')).toEqual(['overview', 'decision', 'documents', 'history']);
    expect(keys('BOOKING_PENDING_CHECK')).toContain('booking');
  });

  it('Scenario "Link to a tab": ?tab=history opens History', () => {
    expect(tabFor('history', 'REFERRED').open).toBe('history');
  });

  it('Scenario "Unknown tab": ?tab=nonsense opens Overview', () => {
    expect(tabFor('nonsense', 'REFERRED').open).toBe('overview');
    expect(tabFor(null, 'REFERRED').open).toBe('overview');
  });

  it('Scenario "Tab hidden for the status": ?tab=booking on a recommended case opens Overview', () => {
    expect(tabFor('booking', 'RECOMMENDED').open).toBe('overview');
    expect(tabFor('booking', 'DISBURSED').open).toBe('booking');
  });
});
