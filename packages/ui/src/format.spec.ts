import { describe, expect, it } from 'vitest';
import { byLastName, demoRequest, listName, matchesCustomer, pickerLabel, BOOKING_STATUS_LABEL, caretAfterGrouping, caretSkippingComma, centavosToPesosInput, DECISION_REASON_LABEL, fileDepthText, groupPesosInput, labelOf, longDate, pesosToCentavos, roleLabel } from './format';

describe('longDate', () => {
  it('spells out a calendar date with the month name', () => {
    expect(longDate('1997-11-11')).toBe('November 11, 1997');
    expect(longDate('1990-01-05')).toBe('January 5, 1990');
  });
  it('keeps the day even when the value carries a time (no timezone shift)', () => {
    expect(longDate('1997-11-11T00:00:00.000Z')).toBe('November 11, 1997');
  });
  it('returns anything it cannot read unchanged', () => {
    expect(longDate('')).toBe('');
    expect(longDate(null)).toBe('');
    expect(longDate('not a date')).toBe('not a date');
  });
});

/** Reason labels: fixed wording per code, never one case's message (no raw codes in user-facing text). */
describe('reason labels', () => {
  it('labels every decision reason code the engine emits with fixed wording', () => {
    const engineCodes = ['KO_AGE', 'KO_SANCTIONS', 'KO_DEFAULT', 'KO_DTI', 'DC_LOW_SCORE', 'RF_BUREAU_UNAVAILABLE', 'RF_KYC_UNAVAILABLE', 'RF_KYC_IDENTITY', 'RF_GREY_SCORE', 'RF_THIN_FILE', 'RF_ABOVE_AUTO_LIMIT', 'RF_DTI', 'RF_INCOME_MISMATCH'];
    for (const code of engineCodes) {
      const label = labelOf(DECISION_REASON_LABEL, code);
      expect(label).not.toBe(code);
      expect(label).not.toMatch(/\d/); // no case-specific figures such as a score or a percentage
    }
  });
});

describe('booking status labels', () => {
  it('shows every booking status in plain words, never the raw code', () => {
    for (const code of ['PENDING_CHECK', 'FAILED', 'BOOKED', 'DISBURSED']) {
      const label = labelOf(BOOKING_STATUS_LABEL, code);
      expect(label).not.toBe(code);
      expect(label).not.toMatch(/_/);
    }
  });
});

/** Peso fields add thousands commas as the user types; the schemas still parse the text to integer centavos. */
describe('peso input grouping', () => {
  it('adds commas as digits are typed', () => {
    expect(groupPesosInput('600000')).toBe('600,000');
    expect(groupPesosInput('1234567')).toBe('1,234,567');
    expect(groupPesosInput('999')).toBe('999');
    expect(groupPesosInput('')).toBe('');
  });

  it('regroups when commas are typed in the wrong place', () => {
    expect(groupPesosInput('1234567.8')).toBe('1,234,567.8');
    expect(groupPesosInput('1234.')).toBe('1,234.');
    expect(groupPesosInput('12,34,5')).toBe('12,345');
  });

  it('leaves invalid text as typed so the schema still shows the field error (spec "Three decimals")', () => {
    for (const bad of ['1000.005', '5a00', '-500', '1.2.3', 'PHP 5000']) expect(groupPesosInput(bad)).toBe(bad);
    expect(pesosToCentavos(groupPesosInput('1000.005'))).toBeNull();
  });

  it('round-trips with the parser: what the field shows parses to the same centavos', () => {
    expect(pesosToCentavos(groupPesosInput('600000'))).toBe(60_000_000);
    expect(pesosToCentavos(groupPesosInput('150000.5'))).toBe(15_000_050);
  });

  it('fills fields from centavos with commas, using integer math', () => {
    expect(centavosToPesosInput(30_000_000)).toBe('300,000');
    expect(centavosToPesosInput(15_000_050)).toBe('150,000.50');
    expect(centavosToPesosInput(99)).toBe('0.99');
    expect(centavosToPesosInput(null)).toBe('');
  });

  it('keeps the caret after the same digit when commas move', () => {
    // Typing "5" after "1234" (caret at 5) becomes "12,345": the caret stays at the end.
    expect(caretAfterGrouping('12345', 5, '12,345')).toBe(6);
    // Typing "1" in the middle of "999,999" (before the comma) gives "9991,999" -> "9,991,999": caret after the 1.
    expect(caretAfterGrouping('9991,999', 4, '9,991,999')).toBe(5);
    // Deleting the "2" from "1,234" leaves "1,34" -> "134": caret after the 1.
    expect(caretAfterGrouping('1,34', 2, '134')).toBe(1);
  });

  it('steps over a comma so Backspace and Delete remove a digit', () => {
    expect(caretSkippingComma('1,234', 2, 2, 'Backspace')).toBe(1);
    expect(caretSkippingComma('1,234', 1, 1, 'Delete')).toBe(2);
    expect(caretSkippingComma('1,234', 3, 3, 'Backspace')).toBeNull();
    expect(caretSkippingComma('1,234', 0, 5, 'Backspace')).toBeNull();
    expect(caretSkippingComma('1,234', 2, 2, 'a')).toBeNull();
  });
});

describe('customer display helpers (revamp-ui)', () => {
  it('splits a full name into last and first name, keeping surname particles', async () => {
    const { splitName } = await import('./format');
    expect(splitName('Maria Santos')).toEqual({ last: 'Santos', first: 'Maria', middle: null });
    expect(splitName('Mark Dela Cruz')).toEqual({ last: 'Dela Cruz', first: 'Mark', middle: null });
    expect(splitName('Juan Miguel de los Reyes')).toEqual({ last: 'de los Reyes', first: 'Juan Miguel', middle: null });
    expect(splitName('Cher')).toEqual({ last: 'Cher', first: '', middle: null });
  });

});

describe('customer names in the list (revamp-ui)', () => {
  const maria = { fullName: 'Maria Santos', firstName: 'Maria', middleName: 'Villanueva', lastName: 'Santos' };
  const mark = { fullName: 'Mark Dela Cruz', firstName: 'Mark', middleName: 'Santiago', lastName: 'Dela Cruz' };
  const old = { fullName: 'Joel Reyes' };

  it('uses the recorded name parts, and splits fullName only for rows without them', async () => {
    const { nameParts } = await import('./format');
    expect(nameParts(maria)).toEqual({ last: 'Santos', first: 'Maria', middle: 'Villanueva' });
    expect(nameParts(old)).toEqual({ last: 'Reyes', first: 'Joel', middle: null });
  });

  it('shows last name first with the middle name, sorted alphabetically by last name', async () => {
    const { byLastName, listName } = await import('./format');
    expect(listName(maria)).toBe('Santos, Maria Villanueva');
    expect(byLastName([maria, old, mark]).map(listName)).toEqual(['Dela Cruz, Mark Santiago', 'Reyes, Joel', 'Santos, Maria Villanueva']);
  });
});

describe('customer list search (searchable-customer-picker)', () => {
  // Same names, Customer IDs and CIFs as the seeded synthetic customers (packages/ui may not import fixtures, ADR-002 R2).
  const c = (ref: string, firstName: string, middleName: string, lastName: string, cif: string | null) =>
    ({ ref, fullName: `${firstName} ${lastName}`, firstName, middleName, lastName, cif });
  const seeded = [
    c('CUST-001', 'Maria', 'Villanueva', 'Santos', 'CIF-0031552'), c('CUST-002', 'Joel', 'Mercado', 'Reyes', null),
    c('CUST-003', 'Rafael', 'Castillo', 'Gomez', 'CIF-0021180'), c('CUST-004', 'Ramon', 'Pascual', 'Cruz', null),
    c('CUST-005', 'Ben', 'Salazar', 'Ocampo', 'CIF-0018840'), c('CUST-006', 'Jessa', 'Rivera', 'Manalo', 'CIF-0046612'),
    c('CUST-007', 'Lito', 'Mendoza', 'Garcia', null), c('CUST-008', 'Liza', 'Fernandez', 'Navarro', 'CIF-0048213'),
    c('CUST-009', 'Nico', 'Herrera', 'Villareal', 'CIF-0040392'), c('CUST-010', 'Bea', 'Soriano', 'Ramirez', 'CIF-0049920'),
    c('CUST-011', 'Paulo', 'Aguilar', 'Esguerra', 'CIF-0051907'), c('CUST-012', 'Hannah', 'Valdez', 'Lopez', 'CIF-0039114'),
    c('CUST-013', 'Mark', 'Santiago', 'Dela Cruz', 'CIF-0050318'), c('CUST-014', 'Kristine', 'Go', 'Uy', null),
    c('CUST-015', 'Ana', 'Lim', 'Dizon', 'CIF-0052201'), c('CUST-016', 'Ivy', 'Ramos', 'Domingo', 'CIF-0052877'),
  ];
  const search = (q: string, list = seeded) => byLastName(list.filter((a) => matchesCustomer(a, q))).map(listName);

  it('Search by name: "garc" finds only Lito Garcia, in last name order', () => {
    expect(search('garc')).toEqual(['Garcia, Lito Mendoza']);
    expect(search('cruz')).toEqual(['Cruz, Ramon Pascual', 'Dela Cruz, Mark Santiago']);
  });

  it('Search by Customer ID or CIF', () => {
    expect(search('cust-005')).toEqual(['Ocampo, Ben Salazar']);
    expect(search('0046612')).toEqual(['Manalo, Jessa Rivera']);
  });

  it('Search ignores case, spaces and accents', () => {
    expect(search('  SANTOS ')).toEqual(['Santos, Maria Villanueva']);
    expect(search('maria   villanueva')).toEqual(['Santos, Maria Villanueva']);
    expect(search('sántos')).toEqual(['Santos, Maria Villanueva']);
    const pena = c('CUST-900', 'Rosa', 'Lim', 'Peña', null);
    expect(search('pena', [pena])).toEqual(['Peña, Rosa Lim']);
  });

  it('every word must match, in any field', () => {
    expect(search('maria cust-001')).toEqual(['Santos, Maria Villanueva']);
    expect(search('maria reyes')).toEqual([]);
  });

  it('No customer matches: "zzz" finds none, an empty or blank query finds everyone', () => {
    expect(search('zzz')).toEqual([]);
    expect(search('')).toHaveLength(16);
    expect(search('   ')).toHaveLength(16);
  });
});

describe('fileDepthText (bureau file depth never shown as a code)', () => {
  it('translates the code inside the engine rule value and scorecard factor', () => {
    expect(fileDepthText('NO_HIT, 0 trade line(s)')).toBe('No hit, 0 trade line(s)');
    expect(fileDepthText('THIN, 2 trade line(s)')).toBe('Thin file, 2 trade line(s)');
    expect(fileDepthText('FULL')).toBe('Full file');
  });
});

describe('demo shortcuts in the customer picker (restore-demo-shortcuts)', () => {
  const maria = { fullName: 'Maria Santos', firstName: 'Maria', middleName: 'Villanueva', lastName: 'Santos',
    demoHint: { purpose: 'Home improvement', amountCentavos: 15_000_000, tenorMonths: 24, outcome: 'Auto-approve' as const, reason: 'score 742 (A)', expected: 'Auto-approve, score 742 (A)' } };
  const plain = { fullName: 'Lito Garcia', firstName: 'Lito', middleName: 'Mendoza', lastName: 'Garcia', demoHint: null };

  it('spec "Choose a customer": name, planned outcome and the short reason', () => {
    expect(pickerLabel(maria)).toBe('Santos, Maria Villanueva | Auto-approve: score 742 (A)');
    const lito = { fullName: 'Lito Garcia', firstName: 'Lito', middleName: 'Mendoza', lastName: 'Garcia',
      demoHint: { purpose: 'Vehicle', amountCentavos: 8_000_000, tenorMonths: 12, outcome: 'Decline' as const, reason: 'credit score below 600', expected: 'Decline: score below 600, 578' } };
    expect(pickerLabel(lito)).toBe('Garcia, Lito Mendoza | Decline: credit score below 600');
  });
  it('an outcome with no reason shows the outcome alone', () => {
    expect(pickerLabel({ ...maria, demoHint: { ...maria.demoHint, reason: undefined } })).toBe('Santos, Maria Villanueva | Auto-approve');
  });
  it('spec "Customer with no demo hint": name only', () => {
    expect(pickerLabel(plain)).toBe('Garcia, Lito Mendoza');
    expect(pickerLabel({ ...maria, demoHint: { ...maria.demoHint, outcome: undefined } })).toBe('Santos, Maria Villanueva');
  });
  it('spec "Picking a customer fills the request": seeded terms as form values', () => {
    expect(demoRequest(maria)).toEqual({ amount: '150,000', tenor: '24', purpose: 'Home improvement' });
  });
  it('a customer with no demo hint fills nothing', () => {
    expect(demoRequest(plain)).toBeNull();
    expect(demoRequest({})).toBeNull();
  });
});

describe('spec loan-booking "History written under the old supervisor role": roleLabel', () => {
  it('reads the removed supervisor role as Loan operations, an unknown role as Staff, never a raw code', () => {
    expect(roleLabel('LOAN_OPS_SUPERVISOR')).toBe('Loan operations');
    expect(roleLabel('LOAN_OPS')).toBe('Loan operations');
    expect(roleLabel('APPROVER')).toBe('Approver');
    expect(roleLabel('SOMETHING_ELSE')).toBe('Staff');
  });
});
