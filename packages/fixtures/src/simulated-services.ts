/**
 * Canned data of the simulated external services of the restored flows (change restore-full-scope, design D8): OCR
 * sample files and what OCR reads from them (F3, F4), properties the appraiser knows (F5) and the core banking
 * delinquency feed (F7). Used only by the fakes in apps/api/src/simulators. All people and properties are fictional;
 * feed borrowers do not reuse a seeded staff or applicant name.
 */
import { pesos } from '@whitebank/shared';
import type { DelinquencyHistoryItem, DelinquentLoan, OcrExtraction, OcrSampleFile, SampleProperty } from '@whitebank/contracts';

/** Intake files cap (design D13). */
export const INTAKE_MAX_BYTES = 10 * 1024 * 1024;

/** Files the simulated upload picker offers (real upload stays deferred: a name and a declared size). */
export const OCR_SAMPLE_FILES: readonly OcrSampleFile[] = [
  { fileName: 'cordillera-foods-hr-loan-requests-nov2026.xlsx', sizeBytes: 46_210, description: 'Partner spreadsheet from Cordillera Foods HR: 3 personal loan requests (rows 2 to 4)' },
  { fileName: 'paulo.esguerra-application.eml', sizeBytes: 2_831_155, description: 'Email from Paulo Esguerra with 2 attachments (form, payslip)' },
  { fileName: 'unmatched-sender-loan-request.eml', sizeBytes: 1_258_291, description: 'Email from a sender with no customer record' },
  { fileName: 'payslip.heic', sizeBytes: 2_202_009, description: 'Phone photo in HEIC format' },
  { fileName: 'statement_scan.pdf', sizeBytes: 39_845_888, description: 'Scanned bank statements, 38 MB' },
];

/** What OCR reads from each email bundle. `applicantRef` is the customer the sender matched (CUST-999 matches nobody). */
export const OCR_EMAIL_BUNDLES: Record<string, Omit<OcrExtraction, 'provider'>> = {
  'paulo.esguerra-application.eml': {
    applicantRef: 'CUST-011', requestedAmountCentavos: pesos(100_000), requestedTenorMonths: 12, purpose: 'Education',
    fields: [
      { name: 'Full name', value: 'Paulo Esguerra', confidencePct: 98 },
      { name: 'Loan amount', value: 'PHP 100,000', confidencePct: 94 },
      { name: 'Tenor', value: '12 months', confidencePct: 71 },
      { name: 'Purpose', value: 'Education', confidencePct: 88 },
    ],
    flags: ['Tenor read at 71% confidence', 'Consent form missing'],
  },
  'unmatched-sender-loan-request.eml': {
    applicantRef: 'CUST-999', requestedAmountCentavos: pesos(80_000), requestedTenorMonths: 12, purpose: 'Medical',
    fields: [
      { name: 'Loan amount', value: 'PHP 80,000', confidencePct: 95 },
      { name: 'Tenor', value: '12 months', confidencePct: 93 },
    ],
    flags: [],
  },
};

/** What OCR reads from each partner spreadsheet, one entry per row (row = spreadsheet row number). */
export const OCR_SPREADSHEET_ROWS: Record<string, (Omit<OcrExtraction, 'provider'> & { row: number })[]> = {
  'cordillera-foods-hr-loan-requests-nov2026.xlsx': [
    { row: 2, applicantRef: 'CUST-012', requestedAmountCentavos: pesos(120_000), requestedTenorMonths: 24, purpose: 'Education', flags: [],
      fields: [{ name: 'Employee', value: 'Hannah Lopez', confidencePct: 100 }, { name: 'Amount', value: 'PHP 120,000', confidencePct: 100 }, { name: 'Tenor', value: '24 months', confidencePct: 100 }] },
    { row: 3, applicantRef: 'CUST-013', requestedAmountCentavos: pesos(60_000), requestedTenorMonths: 12, purpose: 'Home repair', flags: [],
      fields: [{ name: 'Employee', value: 'Mark Dela Cruz', confidencePct: 100 }, { name: 'Amount', value: 'PHP 60,000', confidencePct: 100 }, { name: 'Tenor', value: '12 months', confidencePct: 100 }] },
    { row: 4, applicantRef: 'CUST-015', requestedAmountCentavos: pesos(80_000), requestedTenorMonths: 12, purpose: 'Wedding or family event', flags: ['Government ID number missing'],
      fields: [{ name: 'Employee', value: 'Ana Dizon', confidencePct: 100 }, { name: 'Amount', value: 'PHP 80,000', confidencePct: 100 }, { name: 'Tenor', value: '12 months', confidencePct: 100 }] },
  ],
};

/** Properties the simulated appraiser ("Prime Valuers Inc.") knows, by title number, with the value it returns. */
export const APPRAISAL_PROPERTIES: (SampleProperty & { valueCentavos: number })[] = [
  { titleNo: 'TCT No. 004-2019-018842', type: 'Real estate - condominium unit', description: 'Unit 18B, Aster Residences, Quezon City', developerAccount: 'Aster Residences Development Corp. (escrow, simulated)', valueCentavos: pesos(5_600_000) },
  { titleNo: 'TCT No. 007-2021-004417', type: 'Real estate - house and lot', description: 'Lot 12 Block 4, Verdana Estates, Laguna', developerAccount: 'Verdana Estates (escrow, simulated)', valueCentavos: pesos(7_200_000) },
];

/** A feed loan with its history dates relative to the feed day (the fake turns them into timestamps). */
export type FeedLoanSeed = Omit<DelinquentLoan, 'history'> & {
  history: (Omit<DelinquencyHistoryItem, 'at' | 'promise'> & { daysAgo: number; time: string; promise?: { amountCentavos: number; dueDaysAgo: number } })[];
};

/**
 * The simulated core banking delinquency book (PRD F7, design D8). LN-2025-0387 is the PRD's 34 days past due loan;
 * LN-2024-0791 is above Miguel Torres' PHP 150,000 authority (restructure block); LN-2024-0874 is the write-off case;
 * LN-2024-0918 (102 days, PHP 186,500) shows the write-off authority block.
 */
export const DELINQUENCY_FEED_LOANS: FeedLoanSeed[] = [
  { loanNo: 'LN-2025-0387', borrowerName: 'Teresa Villanueva', productCode: 'PL', principalCentavos: pesos(120_000), outstandingCentavos: pesos(74_210), overdueCentavos: pesos(8_500),
    daysPastDue: 34, phoneMasked: '0917 **** 214', strategy: 'Call and SMS, daily', nextAction: 'Call today',
    history: [
      { daysAgo: 3, time: '10:10', channel: 'SMS', text: 'SMS reminder sent', by: 'Reminder engine', automated: true },
      { daysAgo: 1, time: '14:30', channel: 'CALL', text: 'Call: no answer', by: 'Jun Ramos', automated: false },
    ] },
  { loanNo: 'LN-2025-0512', borrowerName: 'Edwin Salazar', productCode: 'SL', principalCentavos: pesos(60_000), outstandingCentavos: pesos(31_200), overdueCentavos: pesos(5_600),
    daysPastDue: 12, phoneMasked: '0918 **** 551', strategy: 'SMS reminders', nextAction: 'SMS today',
    history: [{ daysAgo: 1, time: '09:00', channel: 'SMS', text: 'SMS reminder sent', by: 'Reminder engine', automated: true }] },
  { loanNo: 'LN-2025-0655', borrowerName: 'Lorna Medina', productCode: 'PL', principalCentavos: pesos(150_000), outstandingCentavos: pesos(98_500), overdueCentavos: pesos(7_800),
    daysPastDue: 63, phoneMasked: '0919 **** 780', strategy: 'Call daily, letter at 75 days', nextAction: 'Call today',
    history: [
      { daysAgo: 6, time: '09:30', channel: 'EMAIL', text: 'Email reminder sent', by: 'Reminder engine', automated: true },
      { daysAgo: 4, time: '15:00', channel: 'CALL', text: 'Call: spoke to borrower, promised to pay', by: 'Jun Ramos', automated: false, promise: { amountCentavos: pesos(7_800), dueDaysAgo: 3 } },
    ] },
  { loanNo: 'LN-2024-0874', borrowerName: 'Arnel Pascual', productCode: 'PL', principalCentavos: pesos(80_000), outstandingCentavos: pesos(46_300), overdueCentavos: pesos(28_400),
    daysPastDue: 128, phoneMasked: '0927 **** 093', strategy: 'Field visit, then write-off review', nextAction: 'Write-off review',
    history: [
      { daysAgo: 45, time: '11:00', channel: 'CALL', text: 'Call: wrong number', by: 'Jun Ramos', automated: false },
      { daysAgo: 17, time: '11:00', channel: 'FIELD_VISIT', text: 'Field visit: not at address', by: 'Jun Ramos', automated: false },
    ] },
  { loanNo: 'LN-2024-0918', borrowerName: 'Rodel Panganiban', productCode: 'PL', principalCentavos: pesos(300_000), outstandingCentavos: pesos(186_500), overdueCentavos: pesos(41_200),
    daysPastDue: 102, phoneMasked: '0916 **** 625', strategy: 'Field visit, then write-off review', nextAction: 'Write-off review',
    history: [{ daysAgo: 20, time: '10:00', channel: 'FIELD_VISIT', text: 'Field visit: borrower relocated', by: 'Jun Ramos', automated: false }] },
  { loanNo: 'LN-2024-0791', borrowerName: 'Celso Barrientos', productCode: 'PL', principalCentavos: pesos(450_000), outstandingCentavos: pesos(312_400), overdueCentavos: pesos(21_600),
    daysPastDue: 47, phoneMasked: '0920 **** 418', strategy: 'Call and SMS, daily', nextAction: 'Call today',
    history: [{ daysAgo: 2, time: '10:00', channel: 'SMS', text: 'SMS reminder sent', by: 'Reminder engine', automated: true }] },
  { loanNo: 'LN-2026-1042', borrowerName: 'Marites Gonzaga', productCode: 'SL', principalCentavos: pesos(40_000), outstandingCentavos: pesos(18_750), overdueCentavos: pesos(3_100),
    daysPastDue: 5, phoneMasked: '0915 **** 367', strategy: 'SMS reminders', nextAction: 'SMS reminder',
    history: [{ daysAgo: 2, time: '09:00', channel: 'SMS', text: 'Pre-due SMS reminder sent', by: 'Reminder engine', automated: true }] },
];
