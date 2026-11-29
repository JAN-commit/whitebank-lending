import { ChecklistItem, checklistForCaseScreen } from './pre-booking-checklist';

const before: ChecklistItem[] = [
  { id: 'CONSENT', label: 'Borrower consent on record', passed: true, detail: 'PL-CONSENT-v2, branch-assisted' },
  { id: 'NO_LOAN', label: 'No loan account exists yet', passed: true, detail: 'none' },
];

describe('checklistForCaseScreen', () => {
  it('leaves the checklist as is while no loan is booked', () => {
    expect(checklistForCaseScreen(before, null)).toEqual(before);
  });

  it('shows the no-loan gate as booked once, not open, after booking', () => {
    const raw = before.map((c) => (c.id === 'NO_LOAN' ? { ...c, passed: false, detail: 'LN-SIM-1086' } : c));
    const shown = checklistForCaseScreen(raw, 'LN-SIM-1086');
    expect(shown.every((c) => c.passed)).toBe(true);
    expect(shown.find((c) => c.id === 'NO_LOAN')).toEqual({ id: 'NO_LOAN', label: 'Booked once in core banking', passed: true, detail: 'LN-SIM-1086' });
    expect(shown.find((c) => c.id === 'CONSENT')).toEqual(before[0]);
  });
});
