import { describe, expect, it } from 'vitest';
import { ApiError } from '@whitebank/ui/api';
import { payslipGap, scanFailureText } from './scan';

/** Spec branch-assisted-capture "Assisted capture screen": what the screen shows after a scan. */
describe('payslipGap', () => {
  it("Liza's payslip (PHP 64,000 against PHP 85,000 declared) is a mismatch of 24.7%", () => {
    expect(payslipGap(6_400_000, 8_500_000)).toEqual({ payslipCentavos: 6_400_000, gapPermille: 247, mismatch: true });
  });
  it('a payslip within 15% is not a mismatch', () => {
    expect(payslipGap(7_800_000, 7_800_000)?.mismatch).toBe(false);
    expect(payslipGap(7_225_000, 8_500_000)?.mismatch).toBe(false); // exactly 15.0%
  });
  it('an unreadable payslip (null or zero) has nothing to confirm', () => {
    expect(payslipGap(null, 8_500_000)).toBeNull();
    expect(payslipGap(0, 8_500_000)).toBeNull();
    expect(payslipGap(undefined, 8_500_000)).toBeNull();
  });
});

describe('scanFailureText', () => {
  it('OCR unavailable on screen: a plain message with no code', () => {
    const e = new ApiError(503, 'EXTERNAL_SERVICE_UNAVAILABLE', 'Document reader (OCR) is not responding right now (simulated outage).', {});
    const text = scanFailureText(e)!;
    expect(text).toContain('document reader is unavailable');
    expect(text).toContain('Try again');
    expect(text).not.toMatch(/[A-Z]{2,}_[A-Z]/);
  });
  it('leaves other errors to the form', () => {
    expect(scanFailureText(new ApiError(409, 'INVALID_STATE', 'x', {}))).toBeNull();
  });
});
