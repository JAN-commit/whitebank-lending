import { describe, expect, it } from 'vitest';
import { hrs, pct, teamLabel } from './reports';

describe('report formatting (spec reporting "Rates from integer counts")', () => {
  it('shows tenths of a percent as a percentage and a null rate as a dash', () => {
    expect(pct(667)).toBe('66.7%');
    expect(pct(1000)).toBe('100.0%');
    expect(pct(0)).toBe('0.0%');
    expect(pct(null)).toBe('-');
  });
  it('shows tenths of an hour as hours', () => {
    expect(hrs(30)).toBe('3.0 h');
    expect(hrs(null)).toBe('-');
  });
  it('labels teams in plain words, never a raw role code', () => {
    expect(teamLabel('LOAN_OFFICER')).toBe('Loan officer');
    expect(teamLabel('SYSTEM')).toBe('System');
    // Code review fix: history from the removed supervisor role never shows the raw code.
    expect(teamLabel('LOAN_OPS_SUPERVISOR')).toBe('Loan operations');
  });
});
