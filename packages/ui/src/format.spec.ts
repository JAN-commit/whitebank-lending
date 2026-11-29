import { describe, expect, it } from 'vitest';
import { BOOKING_STATUS_LABEL, caretAfterGrouping, caretSkippingComma, centavosToPesosInput, DECISION_REASON_LABEL, groupPesosInput, labelOf, pesosToCentavos } from './format';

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
