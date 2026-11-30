/**
 * Synthetic seed data. All people are fictional. Users and applicants follow the WhiteBank prototype and the test case
 * workbook (WhiteBank-Test-Cases-v2, sheet 'Seed data'). Amounts are integer centavos. Ages are as of 30 Nov 2026.
 */
import { pesos } from '@whitebank/shared';
import { BureauReport } from '@whitebank/contracts';
import type { Role } from '@whitebank/shared';

export const DEMO_PASSWORD = 'demo1234'; // test-only credential for seeded demo users

/**
 * Workbook users (username = the part before @). Rowena Dizon (loan officer AND approver) is not seeded: a user has one
 * role. Grace Lim and Andrea Lim are kept from the prototype so the branch officer role and officer-to-officer case
 * visibility stay covered by tests. Marco, Ella and Lorna are all loan operations (PRD 4.1): any of them may confirm a
 * booking another one prepared (maker-checker: never the one who prepared it).
 */
export const SEED_USERS: { email: string; name: string; role: Role; authorityLimitCentavos: number | null }[] = [
  { email: 'paolo.tan@whitebank.test', name: 'Paolo Tan', role: 'LOAN_OFFICER', authorityLimitCentavos: null },
  { email: 'rina.aquino@whitebank.test', name: 'Rina Aquino', role: 'APPROVER', authorityLimitCentavos: pesos(1_000_000) }, // PRD F2: PHP 1,000,000 authority
  { email: 'miguel.torres@whitebank.test', name: 'Miguel Torres', role: 'APPROVER', authorityLimitCentavos: pesos(150_000) }, // below the PHP 500,000 product max, shows the limit block
  { email: 'marco.bautista@whitebank.test', name: 'Marco Bautista', role: 'LOAN_OPS', authorityLimitCentavos: null },
  { email: 'ella.reyes@whitebank.test', name: 'Ella Reyes', role: 'LOAN_OPS', authorityLimitCentavos: null },
  { email: 'lorna.pineda@whitebank.test', name: 'Lorna Pineda', role: 'LOAN_OPS', authorityLimitCentavos: null },
  { email: 'grace.branch@whitebank.test', name: 'Grace Lim', role: 'BRANCH_OFFICER', authorityLimitCentavos: null }, // prototype: Quezon Avenue branch
  { email: 'andrea.officer@whitebank.test', name: 'Andrea Lim', role: 'LOAN_OFFICER', authorityLimitCentavos: null }, // second officer
  // Restored flows (restore-full-scope, design D8).
  { email: 'ben.castro@whitebank.test', name: 'Ben Castro', role: 'APPROVER', authorityLimitCentavos: pesos(1_000_000) }, // F5: third credit committee member
  { email: 'diane.yu@whitebank.test', name: 'Diane Yu', role: 'COMPLIANCE', authorityLimitCentavos: null }, // F6: reviews and exports AML escalations
  { email: 'celia.ortiz@whitebank.test', name: 'Celia Ortiz', role: 'CREDIT_RISK', authorityLimitCentavos: null }, // F8: drafts rule set changes
  { email: 'leo.santiago@whitebank.test', name: 'Leo Santiago', role: 'TENANT_ADMIN', authorityLimitCentavos: null }, // F8: second reviewer, simulators
  { email: 'jun.ramos@whitebank.test', name: 'Jun Ramos', role: 'COLLECTIONS', authorityLimitCentavos: null }, // F7: collector
];

export const SEED_PRODUCT = {
  code: 'PL',
  name: 'Personal loan',
  minAmountCentavos: pesos(20_000),
  maxAmountCentavos: pesos(500_000),
  minTenorMonths: 6,
  maxTenorMonths: 36,
  autoApproveLimitCentavos: pesos(300_000),
  version: 'v6', // prototype product config version
};

/**
 * F5 home loan (design D13): secured, never auto-approved, 8.00% a year fixed, amortizing (ADR-001 R3a), LTV limit 80%,
 * PHP 1,000,000 to 15,000,000 over 60 to 240 months. Its rule set is HL-RS-1.
 */
export const SEED_HOME_LOAN = {
  code: 'HL',
  name: 'Home loan',
  minAmountCentavos: pesos(1_000_000),
  maxAmountCentavos: pesos(15_000_000),
  minTenorMonths: 60,
  maxTenorMonths: 240,
  autoApproveLimitCentavos: 0,
  version: 'v2', // prototype product config version
  secured: true,
  pricingMethod: 'AMORTIZING' as const,
  annualRateBp: 800,
  ltvLimitPct: 80,
};

/** Planned demo result shown in the back office customer picker. */
export type DemoOutcome = 'Auto-approve' | 'Refer' | 'Decline';

export interface SeedApplicant {
  ref: string;
  fullName: string;
  /** Name parts as core keeps them; `fullName` is "first last". Synthetic middle names. */
  firstName: string;
  middleName: string;
  lastName: string;
  /** Core banking customer number; null = new to bank. */
  cif: string | null;
  birthDate: string;
  employer: string;
  employmentYears: number;
  declaredMonthlyIncomeCentavos: number;
  verifiedMonthlyIncomeCentavos: number | null;
  monthlyObligationsCentavos: number;
  existingDefault: boolean;
  salaryCreditingCustomer: boolean;
  bureauProfileKey: string;
  /**
   * Suggested demo request (change `restore-demo-shortcuts`). The customer catalog returns it to branch and loan
   * officers only, so the back office picker can show `outcome` and fill the loan request; the case list and case detail
   * never carry it. `purpose` is one of the form's purpose options; it does not feed the credit decision. `outcome` is
   * the result under normal simulators and `reason` the short why shown next to it in the picker; outage variants are in
   * `expected`.
   */
  demo: { purpose: string; amountCentavos: number; tenorMonths: number; outcome: DemoOutcome; reason: string; expected: string };
}

const P = pesos;
/**
 * The workbook's 16 applicants. A person who was already seeded keeps their ref (Maria CUST-001, Joel 002, Rafael 003,
 * Ramon 004, Liza Navarro 008, Nico 009, Bea 010, Paulo 011); the others take the freed refs.
 * `employmentYears`, `salaryCreditingCustomer` and the bureau profile feed the PL-RS-2 scorecard; they are set so each
 * score lands on the workbook's decision score, or as close as the scorecard's point steps allow in the same band and
 * grade (see the score in each `expected`).
 */
export const SEED_APPLICANTS: SeedApplicant[] = [
  { ref: 'CUST-001', fullName: 'Maria Santos', firstName: 'Maria', middleName: 'Villanueva', lastName: 'Santos', cif: 'CIF-0031552', birthDate: '1995-03-14', employer: 'Lumen Health Systems', employmentYears: 6,
    declaredMonthlyIncomeCentavos: P(78_000), verifiedMonthlyIncomeCentavos: P(78_000), monthlyObligationsCentavos: P(12_000),
    existingDefault: false, salaryCreditingCustomer: true, bureauProfileKey: 'MARIA',
    demo: { purpose: 'Home improvement', amountCentavos: P(150_000), tenorMonths: 24, outcome: 'Auto-approve', reason: 'score 742 (A)', expected: 'Auto-approve, score 742 (A)' } },
  { ref: 'CUST-002', fullName: 'Joel Reyes', firstName: 'Joel', middleName: 'Mercado', lastName: 'Reyes', cif: null, birthDate: '1999-08-02', employer: 'Brightline BPO Services', employmentYears: 3,
    declaredMonthlyIncomeCentavos: P(56_000), verifiedMonthlyIncomeCentavos: null, monthlyObligationsCentavos: P(6_000),
    existingDefault: false, salaryCreditingCustomer: false, bureauProfileKey: 'JOEL',
    demo: { purpose: 'Education', amountCentavos: P(200_000), tenorMonths: 36, outcome: 'Refer', reason: 'thin credit file, score 612', expected: 'Refer: thin file and score 612 (C)' } },
  { ref: 'CUST-003', fullName: 'Rafael Gomez', firstName: 'Rafael', middleName: 'Castillo', lastName: 'Gomez', cif: 'CIF-0021180', birthDate: '1979-07-07', employer: 'Gomez Hardware (owner)', employmentYears: 6,
    declaredMonthlyIncomeCentavos: P(180_000), verifiedMonthlyIncomeCentavos: P(165_000), monthlyObligationsCentavos: P(35_000),
    existingDefault: false, salaryCreditingCustomer: false, bureauProfileKey: 'RAFAEL',
    demo: { purpose: 'Small business', amountCentavos: P(500_000), tenorMonths: 36, outcome: 'Refer', reason: 'above the PHP 300,000 auto-approval limit', expected: 'Refer: above the PHP 300,000 auto-approval limit, 705 (B); needs an approver limit of PHP 500,000' } },
  { ref: 'CUST-004', fullName: 'Ramon Cruz', firstName: 'Ramon', middleName: 'Pascual', lastName: 'Cruz', cif: null, birthDate: '1974-05-20', employer: 'Undisclosed trading company', employmentYears: 4,
    declaredMonthlyIncomeCentavos: P(60_000), verifiedMonthlyIncomeCentavos: null, monthlyObligationsCentavos: 0,
    existingDefault: false, salaryCreditingCustomer: false, bureauProfileKey: 'RAMON',
    demo: { purpose: 'Travel', amountCentavos: P(50_000), tenorMonths: 12, outcome: 'Decline', reason: 'sanctions match', expected: 'Decline: sanctions knockout, not scored' } },
  { ref: 'CUST-005', fullName: 'Ben Ocampo', firstName: 'Ben', middleName: 'Salazar', lastName: 'Ocampo', cif: 'CIF-0018840', birthDate: '1956-06-01', employer: 'Retired', employmentYears: 6,
    declaredMonthlyIncomeCentavos: P(40_000), verifiedMonthlyIncomeCentavos: P(40_000), monthlyObligationsCentavos: 0,
    existingDefault: false, salaryCreditingCustomer: false, bureauProfileKey: 'BEN',
    demo: { purpose: 'Medical', amountCentavos: P(50_000), tenorMonths: 12, outcome: 'Decline', reason: 'age outside 21 to 65', expected: 'Decline: age outside 21-65' } },
  { ref: 'CUST-006', fullName: 'Jessa Manalo', firstName: 'Jessa', middleName: 'Rivera', lastName: 'Manalo', cif: 'CIF-0046612', birthDate: '1985-12-12', employer: 'Isla Foods Corporation', employmentYears: 3,
    declaredMonthlyIncomeCentavos: P(55_000), verifiedMonthlyIncomeCentavos: P(55_000), monthlyObligationsCentavos: P(4_000),
    existingDefault: true, salaryCreditingCustomer: true, bureauProfileKey: 'JESSA',
    demo: { purpose: 'Debt consolidation', amountCentavos: P(60_000), tenorMonths: 12, outcome: 'Decline', reason: 'existing default', expected: 'Decline: existing default' } },
  { ref: 'CUST-007', fullName: 'Lito Garcia', firstName: 'Lito', middleName: 'Mendoza', lastName: 'Garcia', cif: null, birthDate: '1988-01-10', employer: 'Pacific Sun Electronics', employmentYears: 6,
    declaredMonthlyIncomeCentavos: P(35_000), verifiedMonthlyIncomeCentavos: P(35_000), monthlyObligationsCentavos: P(2_000),
    existingDefault: false, salaryCreditingCustomer: false, bureauProfileKey: 'LITO',
    demo: { purpose: 'Vehicle', amountCentavos: P(80_000), tenorMonths: 12, outcome: 'Decline', reason: 'credit score below 600', expected: 'Decline: score below 600, 578' } },
  { ref: 'CUST-008', fullName: 'Liza Navarro', firstName: 'Liza', middleName: 'Fernandez', lastName: 'Navarro', cif: 'CIF-0048213', birthDate: '1992-06-15', employer: 'Meridian Logistics Inc.', employmentYears: 3,
    declaredMonthlyIncomeCentavos: P(85_000), verifiedMonthlyIncomeCentavos: P(64_000), monthlyObligationsCentavos: P(9_000),
    existingDefault: false, salaryCreditingCustomer: true, bureauProfileKey: 'LIZA',
    demo: { purpose: 'Home repair', amountCentavos: P(200_000), tenorMonths: 24, outcome: 'Refer', reason: 'declared and verified income differ', expected: 'Refer: declared PHP 85,000 vs verified PHP 64,000, score 695 (C)' } },
  { ref: 'CUST-009', fullName: 'Nico Villareal', firstName: 'Nico', middleName: 'Herrera', lastName: 'Villareal', cif: 'CIF-0040392', birthDate: '1990-09-09', employer: 'Sierra Telecom', employmentYears: 6,
    declaredMonthlyIncomeCentavos: P(70_000), verifiedMonthlyIncomeCentavos: P(70_000), monthlyObligationsCentavos: P(18_500),
    existingDefault: false, salaryCreditingCustomer: true, bureauProfileKey: 'NICO',
    demo: { purpose: 'Debt consolidation', amountCentavos: P(250_000), tenorMonths: 24, outcome: 'Refer', reason: 'debt-to-income above 40%', expected: 'Refer: debt-to-income above 40%, 668 (C)' } },
  { ref: 'CUST-010', fullName: 'Bea Ramirez', firstName: 'Bea', middleName: 'Soriano', lastName: 'Ramirez', cif: 'CIF-0049920', birthDate: '1993-02-02', employer: 'Harbor Pharmacy', employmentYears: 3,
    declaredMonthlyIncomeCentavos: P(38_000), verifiedMonthlyIncomeCentavos: P(38_000), monthlyObligationsCentavos: P(3_000),
    existingDefault: false, salaryCreditingCustomer: true, bureauProfileKey: 'BEA',
    demo: { purpose: 'Wedding or family event', amountCentavos: P(90_000), tenorMonths: 18, outcome: 'Auto-approve', reason: 'score 721 (B)', expected: 'Auto-approve, 721 (B); manual review during a bureau outage' } },
  { ref: 'CUST-011', fullName: 'Paulo Esguerra', firstName: 'Paulo', middleName: 'Aguilar', lastName: 'Esguerra', cif: 'CIF-0051907', birthDate: '1997-11-11', employer: 'Northwind Retail Corp.', employmentYears: 6,
    declaredMonthlyIncomeCentavos: P(42_000), verifiedMonthlyIncomeCentavos: P(42_000), monthlyObligationsCentavos: P(3_500),
    existingDefault: false, salaryCreditingCustomer: true, bureauProfileKey: 'PAULO',
    demo: { purpose: 'Travel', amountCentavos: P(60_000), tenorMonths: 18, outcome: 'Auto-approve', reason: 'score 703 (B)', expected: 'Auto-approve, 703 (B)' } },
  { ref: 'CUST-012', fullName: 'Hannah Lopez', firstName: 'Hannah', middleName: 'Valdez', lastName: 'Lopez', cif: 'CIF-0039114', birthDate: '1996-04-04', employer: 'Cordillera Foods', employmentYears: 6,
    declaredMonthlyIncomeCentavos: P(52_000), verifiedMonthlyIncomeCentavos: P(52_000), monthlyObligationsCentavos: P(5_000),
    existingDefault: false, salaryCreditingCustomer: true, bureauProfileKey: 'HANNAH',
    demo: { purpose: 'Education', amountCentavos: P(120_000), tenorMonths: 24, outcome: 'Refer', reason: 'score in the referral band', expected: 'Refer: score 683 in the referral band' } },
  { ref: 'CUST-013', fullName: 'Mark Dela Cruz', firstName: 'Mark', middleName: 'Santiago', lastName: 'Dela Cruz', cif: 'CIF-0050318', birthDate: '1991-10-10', employer: 'Cordillera Foods', employmentYears: 6,
    declaredMonthlyIncomeCentavos: P(40_000), verifiedMonthlyIncomeCentavos: P(40_000), monthlyObligationsCentavos: P(2_000),
    existingDefault: false, salaryCreditingCustomer: false, bureauProfileKey: 'MARK',
    demo: { purpose: 'Home repair', amountCentavos: P(60_000), tenorMonths: 12, outcome: 'Auto-approve', reason: 'score 732 (B)', expected: 'Auto-approve, 732 (B)' } },
  { ref: 'CUST-014', fullName: 'Kristine Uy', firstName: 'Kristine', middleName: 'Go', lastName: 'Uy', cif: null, birthDate: '1998-01-20', employer: 'Tala Software Studio', employmentYears: 1,
    declaredMonthlyIncomeCentavos: P(35_000), verifiedMonthlyIncomeCentavos: P(35_000), monthlyObligationsCentavos: 0,
    existingDefault: false, salaryCreditingCustomer: true, bureauProfileKey: 'KRISTINE',
    demo: { purpose: 'Medical', amountCentavos: P(40_000), tenorMonths: 12, outcome: 'Auto-approve', reason: 'score 713 (B)', expected: 'Auto-approve, 713 (B); manual review during a KYC and AML outage' } },
  { ref: 'CUST-015', fullName: 'Ana Dizon', firstName: 'Ana', middleName: 'Lim', lastName: 'Dizon', cif: 'CIF-0052201', birthDate: '1988-01-25', employer: 'Cordillera Foods', employmentYears: 6,
    declaredMonthlyIncomeCentavos: P(46_000), verifiedMonthlyIncomeCentavos: P(46_000), monthlyObligationsCentavos: P(4_000),
    existingDefault: false, salaryCreditingCustomer: true, bureauProfileKey: 'ANA',
    demo: { purpose: 'Wedding or family event', amountCentavos: P(80_000), tenorMonths: 12, outcome: 'Auto-approve', reason: 'score 728 (B)', expected: 'Auto-approve, 728 (B)' } },
  { ref: 'CUST-016', fullName: 'Ivy Domingo', firstName: 'Ivy', middleName: 'Ramos', lastName: 'Domingo', cif: 'CIF-0052877', birthDate: '1993-05-05', employer: 'Summit BPO Philippines', employmentYears: 6,
    // PHP 5,083.34 keeps the centavos: debt-to-income is exactly 40.00% for PHP 250,000 / 24 months under the workbook formula.
    declaredMonthlyIncomeCentavos: P(50_000), verifiedMonthlyIncomeCentavos: P(50_000), monthlyObligationsCentavos: 508_334,
    existingDefault: false, salaryCreditingCustomer: true, bureauProfileKey: 'IVY',
    demo: { purpose: 'Vehicle', amountCentavos: P(250_000), tenorMonths: 24, outcome: 'Auto-approve', reason: 'debt-to-income exactly at 40%', expected: 'Auto-approve at the 40% debt-to-income line, 721 (B)' } },
  // PRD F5 home loan (design D8): PHP 4,500,000 over 180 months, condo appraised at PHP 5,600,000 (LTV 80.4%).
  { ref: 'CUST-017', fullName: 'Carlo Mendoza', firstName: 'Carlo', middleName: 'Salvador', lastName: 'Mendoza', cif: 'CIF-0027781', birthDate: '1985-04-08', employer: 'Self-employed (architecture studio)', employmentYears: 9,
    declaredMonthlyIncomeCentavos: P(310_000), verifiedMonthlyIncomeCentavos: P(296_000), monthlyObligationsCentavos: P(42_000),
    existingDefault: false, salaryCreditingCustomer: false, bureauProfileKey: 'CARLO',
    demo: { purpose: 'Home purchase', amountCentavos: P(4_500_000), tenorMonths: 180, outcome: 'Refer', reason: 'home loan goes to the credit committee', expected: 'Refer: secured home loan to the credit committee, 701 (B)' } },
];

/** Applicant refs that apply for the home loan (the picker and the demo runner use the home loan product for them). */
export const HOME_LOAN_APPLICANTS: readonly string[] = ['CUST-017'];

/**
 * Simulated KYC and AML screening results by applicant ref (used only by the fake KYC/AML adapter). An applicant not
 * listed here is unknown to the provider: identity not verified, no sanctions match. Only Ramon Cruz is a sanctions match.
 */
export const KYC_PROFILES: Record<string, { identityVerified: boolean; sanctionsMatch: boolean }> = Object.fromEntries([
  ...SEED_APPLICANTS.map((a) => [a.ref, { identityVerified: true, sanctionsMatch: a.ref === 'CUST-004' }]),
]);

/**
 * Simulated bureau responses by profile key (used only by the fake bureau adapter). Trade lines and file depth follow
 * the workbook. The workbook's bureau score is in the comment: `BureauReport` has no score field, so the engine
 * derives the score from these factors.
 */
export const BUREAU_PROFILES: Record<string, Omit<BureauReport, 'bureauRef' | 'provider'>> = {
  NO_HIT: { fileDepth: 'NO_HIT', tradeLines: 0, delinquencies24m: 0, utilizationPct: null },
  MARIA: { fileDepth: 'FULL', tradeLines: 6, delinquencies24m: 0, utilizationPct: 18 }, // bureau score 748
  JOEL: { fileDepth: 'THIN', tradeLines: 1, delinquencies24m: 0, utilizationPct: null }, // no bureau score
  RAMON: { fileDepth: 'NO_HIT', tradeLines: 0, delinquencies24m: 0, utilizationPct: null }, // never reached: sanctions first
  NICO: { fileDepth: 'FULL', tradeLines: 5, delinquencies24m: 0, utilizationPct: 64 }, // bureau score 671
  RAFAEL: { fileDepth: 'FULL', tradeLines: 9, delinquencies24m: 0, utilizationPct: 27 }, // bureau score 711
  HANNAH: { fileDepth: 'FULL', tradeLines: 2, delinquencies24m: 1, utilizationPct: 45 }, // bureau score 690
  BEA: { fileDepth: 'FULL', tradeLines: 3, delinquencies24m: 0, utilizationPct: 20 }, // bureau score 719
  MARK: { fileDepth: 'FULL', tradeLines: 3, delinquencies24m: 0, utilizationPct: 22 }, // bureau score 733
  ANA: { fileDepth: 'FULL', tradeLines: 3, delinquencies24m: 0, utilizationPct: 41 }, // bureau score 731
  KRISTINE: { fileDepth: 'FULL', tradeLines: 3, delinquencies24m: 0, utilizationPct: 38 }, // bureau score 715
  LIZA: { fileDepth: 'FULL', tradeLines: 4, delinquencies24m: 0, utilizationPct: null }, // bureau score 694; installment lines only
  PAULO: { fileDepth: 'FULL', tradeLines: 3, delinquencies24m: 1, utilizationPct: 35 }, // bureau score 702
  LITO: { fileDepth: 'FULL', tradeLines: 4, delinquencies24m: 3, utilizationPct: 85 }, // bureau score 580
  BEN: { fileDepth: 'FULL', tradeLines: 5, delinquencies24m: 0, utilizationPct: 40 }, // bureau score 720
  JESSA: { fileDepth: 'FULL', tradeLines: 4, delinquencies24m: 2, utilizationPct: 25 }, // bureau score 640
  IVY: { fileDepth: 'FULL', tradeLines: 5, delinquencies24m: 0, utilizationPct: 40 }, // bureau score 720
  CARLO: { fileDepth: 'FULL', tradeLines: 8, delinquencies24m: 0, utilizationPct: 31 }, // a late payment in 2023 is outside the 24-month window
};
