import { addMonthsClamped, addOnInterest, buildSchedule, dtiPermille, formatPhp, incomeGapPermille, maxInstallment, pesos, regularInstallment, roundDownToStep } from './money';

describe('money', () => {
  it('computes the pinned F1 example exactly: PHP 150,000 x 24 months at 1.20%/month', () => {
    const { totalInterestCentavos, rows } = buildSchedule(pesos(150_000), 120, 24, '2026-11-28');
    expect(totalInterestCentavos).toBe(pesos(43_200));
    expect(rows).toHaveLength(24);
    expect(rows.every((r) => r.totalCentavos === pesos(8_050))).toBe(true);
  });

  it('rounds total interest half up to the centavo', () => {
    // 1,001 centavos x 50 bp x 1 month = 5.005 centavos -> 5
    expect(addOnInterest(1_001, 50, 1)).toBe(5);
    // 1,010 x 50 x 1 / 10,000 = 5.05 -> 5 ; 1,100 x 50 / 10,000 = 5.5 -> 6
    expect(addOnInterest(1_100, 50, 1)).toBe(6);
  });

  it('puts remainders on the last installment so the schedule reconciles', () => {
    const P = pesos(120_000) + 1; // odd centavo on purpose
    const { totalInterestCentavos: I, rows } = buildSchedule(P, 160, 36, '2026-01-31');
    expect(rows.reduce((s, r) => s + r.principalCentavos, 0)).toBe(P);
    expect(rows.reduce((s, r) => s + r.interestCentavos, 0)).toBe(I);
    expect(rows.reduce((s, r) => s + r.totalCentavos, 0)).toBe(P + I);
    expect(rows[35].totalCentavos).toBeGreaterThanOrEqual(rows[0].totalCentavos);
    expect(maxInstallment(P, 160, 36)).toBe(rows[35].totalCentavos);
  });

  it('reconciles for many principal, rate and tenor combinations', () => {
    let seed = 42;
    const rnd = (n: number) => ((seed = (seed * 1_103_515_245 + 12_345) % 2 ** 31), seed % n);
    for (let k = 0; k < 2_000; k++) {
      const P = pesos(20_000) + rnd(pesos(480_000));
      const rate = [120, 140, 160][rnd(3)];
      const n = 6 + rnd(31);
      const { totalInterestCentavos: I, rows } = buildSchedule(P, rate, n, '2026-03-15');
      const sumP = rows.reduce((s, r) => s + r.principalCentavos, 0);
      const sumI = rows.reduce((s, r) => s + r.interestCentavos, 0);
      expect([sumP, sumI]).toEqual([P, I]);
      expect(rows.every((r) => Number.isInteger(r.totalCentavos) && r.principalCentavos > 0)).toBe(true);
    }
  });

  it('clamps due dates to month end', () => {
    expect(addMonthsClamped('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsClamped('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonthsClamped('2026-11-30', 3)).toBe('2027-02-28');
    expect(addMonthsClamped('2026-12-15', 1)).toBe('2027-01-15');
  });

  it('rejects non-integer money', () => {
    expect(() => addOnInterest(100.5, 120, 12)).toThrow();
    expect(() => addOnInterest(-1, 120, 12)).toThrow();
  });

  it('formats centavos as pesos', () => {
    expect(formatPhp(pesos(150_000))).toBe('₱150,000.00');
    expect(formatPhp(805_001)).toBe('₱8,050.01');
  });
});

describe('dtiPermille', () => {
  it('is (obligations + installment) / income in tenths of a percent, rounded down', () => {
    // Maria, PHP 300,000 over 24 months at the 1.60% affordability rate: 12,000 + 17,300 over 78,000 = 37.56% -> 37.5%
    expect(dtiPermille(pesos(12_000), maxInstallment(pesos(300_000), 160, 24), pesos(78_000))).toBe(375);
    expect(dtiPermille(pesos(10_000), pesos(10_000), pesos(50_000))).toBe(400);
  });
  it('treats zero income as unaffordable', () => {
    expect(dtiPermille(0, pesos(1_000), 0)).toBe(Number.MAX_SAFE_INTEGER);
  });
});

describe('incomeGapPermille', () => {
  it('is |declared - verified| / declared, rounded down', () => {
    expect(incomeGapPermille(pesos(85_000), pesos(64_000))).toBe(247); // Liza: 24.7%
    expect(incomeGapPermille(pesos(78_000), pesos(78_000))).toBe(0);
  });
  it('is 0 when income is not verified', () => {
    expect(incomeGapPermille(pesos(56_000), null)).toBe(0);
  });
});

describe('roundDownToStep', () => {
  it('rounds the suggested amount down to whole PHP 1,000 steps', () => {
    expect(roundDownToStep(pesos(123_456), pesos(1_000))).toBe(pesos(123_000));
    expect(roundDownToStep(pesos(100_000), pesos(1_000))).toBe(pesos(100_000));
    expect(roundDownToStep(pesos(100_000) - 1, pesos(1_000))).toBe(pesos(99_000));
  });
  it('refuses a step that is not a positive integer', () => {
    expect(() => roundDownToStep(pesos(1_000), 0)).toThrow();
  });
});

describe('regularInstallment', () => {
  it('equals the first row of the booked schedule, with and without remainders (ADR-001 R4)', () => {
    for (const [principal, rate, tenor] of [[pesos(150_000), 120, 24], [10_000_033, 160, 7], [pesos(400_000), 160, 36]] as const) {
      expect(regularInstallment(principal, rate, tenor)).toBe(buildSchedule(principal, rate, tenor, '2026-11-29').rows[0].totalCentavos);
    }
  });
});
