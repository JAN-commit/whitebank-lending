import type { Channel, DemoHint, Role, Sla, Status } from './types';

/** Centavos (integer) to "PHP 1,234.56". Display only; no float math on money. */
export function php(centavos: number | null | undefined): string {
  if (centavos === null || centavos === undefined) return '-';
  const sign = centavos < 0 ? '-' : '';
  const abs = Math.abs(centavos);
  return `${sign}₱${Math.floor(abs / 100).toLocaleString('en-PH')}.${String(abs % 100).padStart(2, '0')}`;
}

/** "150,000.50" -> 15000050. Parses the string, so no floating point is involved. Returns null if invalid. */
export function pesosToCentavos(input: string): number | null {
  const s = input.replace(/[,\s]/g, '').replace(/^PHP/i, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ''] = s.split('.');
  return Number(whole) * 100 + Number(frac.padEnd(2, '0'));
}

/** "1234567" -> "1,234,567". Digits only in, thousands commas out. */
const groupThousands = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** 15000050 -> "150,000.50", 30000000 -> "300,000". Integer math only; fills a peso text field. */
export const centavosToPesosInput = (c: number | null | undefined) =>
  c == null ? '' : `${groupThousands(String(Math.floor(c / 100)))}${c % 100 ? `.${String(c % 100).padStart(2, '0')}` : ''}`;

/**
 * What a peso field shows while the user types: the same text with thousands commas. "600000" -> "600,000",
 * "1234567.8" -> "1,234,567.8". Only text that is still a valid amount is regrouped; anything else (letters, a minus,
 * a third decimal) is left exactly as typed so the schema shows its field error (spec staff-form-validation).
 * Display only: the value still goes through `pesosToCentavos`, which accepts the commas.
 */
export function groupPesosInput(raw: string): string {
  const m = /^(\d*)(\.\d{0,2})?$/.exec(raw.replace(/,/g, ''));
  return m ? groupThousands(m[1]) + (m[2] ?? '') : raw;
}

/**
 * Backspace just after a comma (or Delete just before one) would only remove the comma, which regrouping puts back.
 * Returns where to move the caret first so the key deletes the digit next to it, or null to leave it alone.
 */
export function caretSkippingComma(value: string, start: number, end: number, key: string): number | null {
  if (start !== end) return null;
  if (key === 'Backspace' && value[start - 1] === ',') return start - 1;
  if (key === 'Delete' && value[start] === ',') return start + 1;
  return null;
}

/**
 * Where the caret goes after `groupPesosInput` rewrote the text: after the same number of digits and dots as before,
 * so typing in the middle of "1,234" does not jump the caret to the end.
 */
export function caretAfterGrouping(before: string, caret: number, after: string): number {
  const kept = before.slice(0, caret).replace(/[^\d.]/g, '').length;
  let pos = 0;
  for (let seen = 0; pos < after.length && seen < kept; pos++) if (/[\d.]/.test(after[pos])) seen++;
  return pos;
}

export const rate = (bp: number | null | undefined) => (bp == null ? '-' : `${(bp / 100).toFixed(2)}% / month`);
/** Fixed annual rate of an amortizing (home) loan, ADR-001 R3a: 800 -> "8.00% a year". */
export const annualRate = (bp: number | null | undefined) => (bp == null ? '-' : `${(bp / 100).toFixed(2)}% a year`);
/** Rate of a loan account, application or quote: the annual rate of an amortizing loan (F5), else the monthly add-on rate. */
export const rateOf = (x: { rateBpMonthly?: number | null; approvedRateBpMonthly?: number | null; approvedAnnualRateBp?: number | null; rateBpAnnual?: number | null; annualRateBp?: number | null }) => {
  const annual = x.approvedAnnualRateBp ?? x.rateBpAnnual ?? x.annualRateBp;
  return annual != null ? annualRate(annual) : rate(x.approvedRateBpMonthly ?? x.rateBpMonthly);
};
/** How the repayment estimate is priced: a home loan has one fixed annual rate; only the personal loan is graded (F5). */
export const pricingPhrase = (product: { secured?: boolean; annualRateBp?: number | null } | null | undefined) =>
  (product?.secured ? `at ${rateOf(product)} fixed` : 'at grade C pricing');
/**
 * PRD F4: staff complete an intake draft, so a draft shows what the document reader flagged. Null when nothing was
 * flagged or the case is no longer a draft: the flags are stored at intake and never cleared, so after submit they
 * would be stale warnings.
 */
export const intakeFlagNotice = (app: { status?: string; intakeSource?: { fileName: string; flags: string[] } | null }) =>
  (app.status === 'DRAFT' && app.intakeSource?.flags.length ? { title: `Flagged by the document reader: ${app.intakeSource.fileName}`, text: app.intakeSource.flags.join(' · ') } : null);
/** Booking tab wording by pricing method (ADR-001 R3 add-on, R3a/R4 amortizing): the interest label and how the schedule is built. */
export const scheduleWordsOf = (x: Parameters<typeof rateOf>[0]) => ((x.approvedAnnualRateBp ?? x.rateBpAnnual ?? x.annualRateBp) != null
  ? { interest: 'Total interest (amortizing)', method: 'Each month\'s interest is the remaining balance x annual rate / 12, rounded half up to the centavo. The installment is fixed; the last month takes what is left, so the schedule reconciles to principal plus interest.' }
  : { interest: 'Total interest (add-on)', method: 'Interest = principal x monthly rate x months, rounded once (half up) to the centavo. Each month gets an equal share rounded down; the last month takes the remainder.' });
/** A message as one sentence ending in exactly one period, so "... (simulated timeout)." + " Safe to retry" never reads "..". */
export const asSentence = (s: string | null | undefined) => { const t = (s ?? '').trim(); return t === '' ? '' : /[.!?]$/.test(t) ? t : `${t}.`; };
/**
 * F5: the engine's suggestion is made before the appraisal, so on the recommend form say when the appraisal put the LTV
 * above the limit (the API refuses an amount above it with the largest amount within). Null when within the limit.
 */
export const ltvWarning = (c: { ltvPermille: number | null; ltvLimitPct: number | null } | null | undefined) =>
  (c?.ltvPermille != null && c.ltvLimitPct != null && c.ltvPermille > c.ltvLimitPct * 10
    ? `The appraisal puts the loan-to-value at ${(c.ltvPermille / 10).toFixed(1)}%, above the ${c.ltvLimitPct}% limit, so approving the requested amount will be refused. A counter-offer must keep the loan-to-value within the limit.`
    : null);
/** Case page stage tracker (prototype). Acceptance and e-signature count as Documentation. */
export const STAGES = ['Submitted', 'Checks', 'Review', 'Approval', 'Offer', 'Documentation', 'Booking', 'Disbursed'] as const;
/** Index of the current stage; a draft has not reached any stage, so nothing is current (it read as "Submitted"). */
export const STAGE_INDEX: Record<Exclude<Status, 'DECLINED'>, number> = {
  DRAFT: -1, SUBMITTED: 1, PENDING_MANUAL_REVIEW: 2, REFERRED: 2, INFO_REQUESTED: 2, RECOMMENDED: 3, APPROVED: 4,
  READY_FOR_BOOKING: 6, BOOKING_PENDING_CHECK: 6, BOOKING_FAILED: 6, BOOKED: 6, DISBURSED: 7,
};
/** The status next to the stage pill, or null when it would repeat the stage (a draft read "Draft - Draft"). */
export const statusBesideStage = (status: Status) => (STATUS_META[status].label === STAGE[status].label ? null : STATUS_META[status].label);
/** Disclosure label for `rateOf`: an amortizing (home) loan is not add-on priced (LND-CMP-002 disclosure, ADR-001 R3a). */
export const rateLabelOf = (x: Parameters<typeof rateOf>[0]) =>
  ((x.approvedAnnualRateBp ?? x.rateBpAnnual ?? x.annualRateBp) != null ? 'Interest rate (amortizing)' : 'Add-on rate');

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** A calendar date such as a birth date: "1997-11-11" -> "November 11, 1997". Read from the string, not new Date(), so no timezone can shift the day. */
export function longDate(ymd: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd ?? '');
  if (!m || !MONTHS[Number(m[2]) - 1]) return ymd ?? '';
  return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`;
}

export function dateTime(iso: string) {
  return new Date(iso).toLocaleString('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' });
}

export const ROLE_LABEL: Record<Role, string> = {
  BRANCH_OFFICER: 'Branch officer', LOAN_OFFICER: 'Loan officer', APPROVER: 'Approver', LOAN_OPS: 'Loan operations',
  COMPLIANCE: 'Compliance', CREDIT_RISK: 'Credit risk', TENANT_ADMIN: 'Tenant administrator', COLLECTIONS: 'Collections',
};

/**
 * Label for any stored role, including history rows written before the loan operations supervisor role was removed
 * (spec loan-booking "History written under the old supervisor role"). Never returns a raw code.
 */
export function roleLabel(role: string): string {
  if (role in ROLE_LABEL) return ROLE_LABEL[role as Role];
  if (role === 'LOAN_OPS_SUPERVISOR') return 'Loan operations';
  return 'Staff';
}

/** Stage names and colours from the prototype (Draft, Checks, Review, Approval, Offer, Booking, ...). */
export const STAGE: Record<Status, { label: string; tone: 'gray' | 'blue' | 'amber' | 'green' | 'red' }> = {
  DRAFT: { label: 'Draft', tone: 'gray' },
  SUBMITTED: { label: 'Checks', tone: 'blue' },
  PENDING_MANUAL_REVIEW: { label: 'Review', tone: 'amber' },
  REFERRED: { label: 'Review', tone: 'amber' },
  INFO_REQUESTED: { label: 'Info requested', tone: 'amber' },
  RECOMMENDED: { label: 'Approval', tone: 'amber' },
  APPROVED: { label: 'Offer', tone: 'blue' },
  DECLINED: { label: 'Declined', tone: 'red' },
  READY_FOR_BOOKING: { label: 'Booking', tone: 'blue' },
  BOOKING_PENDING_CHECK: { label: 'Pending checker', tone: 'amber' },
  BOOKING_FAILED: { label: 'Booking failed', tone: 'red' },
  BOOKED: { label: 'Payout pending', tone: 'amber' },
  DISBURSED: { label: 'Disbursed', tone: 'green' },
};
export const CLOSED: Status[] = ['DISBURSED', 'DECLINED'];

export const CHANNEL_LABEL: Record<Channel, string> = { BRANCH: 'Branch', EMAIL_INTAKE: 'Email intake' };

// Labels for codes the API returns, so screens never show a raw code (review rule: no raw codes in user-facing text).
/** Bureau file depth in staff words. Engine strings keep the code (so decision replay matches); screens translate. */
export const FILE_DEPTH_LABEL: Record<string, string> = { FULL: 'Full file', THIN: 'Thin file', NO_HIT: 'No hit' };
export const fileDepthText = (v: string) => v.replace(/\b(FULL|THIN|NO_HIT)\b/, (code) => FILE_DEPTH_LABEL[code]);
export const DECISION_OUTCOME_LABEL: Record<string, string> = { APPROVE: 'Auto-approved', REFER: 'Referred', DECLINE: 'Declined', PENDING_MANUAL_REVIEW: 'Pending manual review' };
export const OVERRIDE_REASON_LABEL: Record<string, string> = {
  OVR_INCOME_VERIFIED: 'Income verified from documents',
  OVR_STRONG_RELATIONSHIP: 'Strong customer relationship',
  OVR_AFFORDABILITY_REVIEWED: 'Affordability reviewed manually',
  OVR_POLICY_EXCEPTION: 'Documented policy exception',
  OVR_RISK_CONCERN: 'Risk the system did not see',
};
/** Fixed wording per decision reason code (packages/decision/src/engine.ts), for lists that show many cases. */
export const DECISION_REASON_LABEL: Record<string, string> = {
  KO_AGE: 'Age outside the allowed range',
  KO_SANCTIONS: 'Sanctions or watchlist match',
  KO_DEFAULT: 'Existing loan in default',
  KO_DTI: 'Debt-to-income above the knockout limit',
  DC_LOW_SCORE: 'Score below the minimum',
  RF_BUREAU_UNAVAILABLE: 'Credit bureau unavailable',
  RF_KYC_UNAVAILABLE: 'KYC and AML screening unavailable',
  RF_KYC_IDENTITY: 'Identity not verified by KYC',
  RF_GREY_SCORE: 'Score in the referral band',
  RF_THIN_FILE: 'Thin or no credit bureau file',
  RF_ABOVE_AUTO_LIMIT: 'Above the automatic approval limit',
  RF_DTI: 'Debt-to-income above the referral level',
  RF_INCOME_MISMATCH: 'Declared and verified income differ',
  RF_DECLARED_INCOME_KEPT: 'Officer kept the higher declared income',
  RF_SECURED_COMMITTEE: 'Secured loan needs the credit committee',
};
/** Reports group overrides without a reason code as `NONE` (spec reporting "Override without a reason code"). */
export const overrideReasonLabel = (code: string) => (code === 'NONE' ? 'No reason code' : labelOf(OVERRIDE_REASON_LABEL, code));
export const RECOMMEND_ACTION_LABEL: Record<string, string> = { APPROVE: 'Approve', COUNTER_OFFER: 'Counter-offer', DECLINE: 'Decline' };
export const CONSENT_LABEL: Record<string, string> = { CREDIT_CHECK: 'credit check', DATA_PROCESSING: 'data processing', TERMS: 'terms' };
/** Booking row status in plain words (packages/base/src/booking/booking.entity.ts). */
export const BOOKING_STATUS_LABEL: Record<'PENDING_CHECK' | 'FAILED' | 'BOOKED' | 'DISBURSED', string> = {
  PENDING_CHECK: 'Awaiting checker', FAILED: 'Failed, can be retried', BOOKED: 'Booked', DISBURSED: 'Disbursed',
};
export const CONSENT_CHANNEL_LABEL: Record<string, string> = { BRANCH_ASSISTED: 'branch-assisted', EMAIL_INTAKE: 'email intake' };

// Restored flows F3 to F8 and Reports (change restore-full-scope). Plain words for every code the screens show.
export const SCAN_DOCUMENT_LABEL: Record<string, string> = { GOVERNMENT_ID: 'Government ID', PAYSLIP: 'Payslip' };
export const INCOME_CHOICE_LABEL: Record<string, string> = { VERIFIED: 'Use payslip income', DECLARED: 'Keep declared income' };
export const INCOME_SOURCE_LABEL: Record<string, string> = { PAYSLIP_SCAN: 'Payslip scan', APPLICANT_RECORD: 'Customer record' };
export const AML_STATUS_LABEL: Record<string, string> = { OPEN: 'Open', EXPORTED: 'Reviewed and exported' };
export const RULE_SET_STATUS_LABEL: Record<string, string> = { DRAFT: 'Draft', IN_REVIEW: 'In review', PUBLISHED: 'Published', REJECTED: 'Rejected', SUPERSEDED: 'Superseded' };
export const AUTOMATION_MODE_LABEL: Record<string, string> = { LIVE: 'Live', SHADOW: 'Shadow mode', OFF: 'Off' };
export const COMMITTEE_VOTE_LABEL: Record<string, string> = { APPROVE: 'Approve', APPROVE_WITH_CONDITIONS: 'Approve with conditions', DECLINE: 'Decline' };
export const PRICING_METHOD_LABEL: Record<string, string> = { ADD_ON: 'Add-on (monthly rate)', AMORTIZING: 'Amortizing (annual rate)' };
export const COLLECTION_STATUS_LABEL: Record<string, string> = { DELINQUENT: 'Delinquent', RESTRUCTURED: 'Restructured', WRITTEN_OFF: 'Written off' };
export const RESTRUCTURE_STATUS_LABEL: Record<string, string> = { REQUESTED: 'Requested by the borrower', PROPOSED: 'Proposed', BOOKED: 'Approved and booked', REJECTED: 'Rejected' };
export const WRITE_OFF_STATUS_LABEL: Record<string, string> = { RECOMMENDED: 'Recommended', WRITTEN_OFF: 'Written off', REJECTED: 'Rejected' };
export const CONTACT_CHANNEL_LABEL: Record<string, string> = { SMS: 'SMS', EMAIL: 'Email', CALL: 'Call', FIELD_VISIT: 'Field visit' };
export const DPD_BUCKET_LABEL: Record<string, string> = { Current: 'Current', '1-30': '1 to 30 days', '31-60': '31 to 60 days', '61-90': '61 to 90 days', '90+': 'Over 90 days' };
/** Case and collections activity codes of the restored flows, for history lists. */
export const RESTORED_ACTIVITY_LABEL: Record<string, string> = {
  DOCUMENT_SCANNED: 'Scanned a document (simulated OCR)', INCOME_CONFIRMED: 'Confirmed which income to use',
  INTAKE_EXTRACTED: 'Created a draft from partner intake (simulated OCR)',
  AML_ESCALATED: 'Opened an AML escalation', AML_REVIEWED_EXPORTED: 'Reviewed and exported the AML escalation', BORROWER_NOTIFIED: 'Sent the decline notice to the borrower (simulated)',
  COLLATERAL_REGISTERED: 'Registered collateral', APPRAISAL_RECEIVED: 'Received the property appraisal', COMMITTEE_VOTE: 'Voted in the credit committee',
  COMMITTEE_APPROVED: 'Approved by the credit committee', COMMITTEE_DECLINED: 'Declined by the credit committee',
  LIEN_REGISTERED: 'Recorded the lien registration', INSURANCE_ASSIGNED: 'Recorded the fire and MRI insurance', COMMITTEE_CONDITIONS_MET: 'Marked the committee conditions met',
  FEED_PLACED: 'Placed from the delinquency feed', FEED_UPDATED: 'Updated from the delinquency feed', CALL_LOGGED: 'Logged a call', CALL_BLOCKED: 'Call blocked by the fair collection rules',
  PROMISE_RECORDED: 'Recorded a promise to pay', RESTRUCTURE_REQUESTED: 'Borrower asked to restructure', RESTRUCTURE_PROPOSED: 'Proposed a restructure',
  RESTRUCTURE_APPROVED: 'Approved the restructure', RESTRUCTURE_BOOKED: 'Booked the restructure in core banking', RESTRUCTURE_REJECTED: 'Rejected the restructure',
  RESTRUCTURE_APPROVAL_BLOCKED_AUTHORITY: 'Restructure approval blocked: above authority limit', RESTRUCTURE_BOOKING_FAILED: 'Restructure booking failed',
  WRITE_OFF_RECOMMENDED: 'Recommended a write-off', WRITE_OFF_APPROVED: 'Approved the write-off', WRITE_OFF_BOOKED: 'Booked the write-off in core banking',
  WRITE_OFF_REJECTED: 'Rejected the write-off', WRITE_OFF_APPROVAL_BLOCKED_AUTHORITY: 'Write-off approval blocked: above authority limit',
  WRITE_OFF_BOOKING_FAILED: 'Write-off booking failed', RECOVERY_RECORDED: 'Recorded a recovery', DEMO_CLOCK_SET: 'Set the demo clock', DEMO_CLOCK_CLEARED: 'Cleared the demo clock',
  RULE_SET_DRAFTED: 'Drafted a rule set', RULE_SET_EDITED: 'Edited a rule set draft', RULE_SET_SUBMITTED: 'Submitted a rule set for review', RULE_SET_PUBLISHED: 'Published a rule set',
  RULE_SET_REJECTED: 'Rejected a rule set', AUTOMATION_MODE_CHANGED: 'Changed the automation mode', KILL_SWITCH_ON: 'Turned the kill switch on', KILL_SWITCH_OFF: 'Turned the kill switch off',
};
/** Falls back to the code only if a new one is added without a label, so nothing disappears. */
export const labelOf = (map: Record<string, string>, code: string | null | undefined) => (code == null ? '' : map[code] ?? code);

/** "6h left" / "3h over", as the prototype's SLA column. */
export function slaText(s: Sla | null | undefined): string | null {
  if (!s) return null;
  return s.hoursLeft < 0 ? `${-s.hoursLeft}h over` : `${s.hoursLeft}h left`;
}

/** Whole pesos for tables: "₱150,000". */
export const pesos0 = (c: number | null | undefined) => php(c).replace(/\.00$/, '');

export const STATUS_META: Record<Status, { label: string; tone: 'gray' | 'blue' | 'amber' | 'green' | 'red' | 'violet' }> = {
  DRAFT: { label: 'Draft', tone: 'gray' },
  SUBMITTED: { label: 'Submitted', tone: 'blue' },
  PENDING_MANUAL_REVIEW: { label: 'Pending manual review', tone: 'amber' },
  REFERRED: { label: 'Referred', tone: 'amber' },
  INFO_REQUESTED: { label: 'Waiting for borrower documents', tone: 'amber' },
  RECOMMENDED: { label: 'Awaiting approval', tone: 'violet' },
  APPROVED: { label: 'Approved', tone: 'green' },
  DECLINED: { label: 'Declined', tone: 'red' },
  READY_FOR_BOOKING: { label: 'Ready for booking', tone: 'blue' },
  BOOKING_PENDING_CHECK: { label: 'Booking: awaiting checker', tone: 'violet' },
  BOOKING_FAILED: { label: 'Booking failed (retry)', tone: 'red' },
  BOOKED: { label: 'Booked (payout pending)', tone: 'amber' },
  DISBURSED: { label: 'Booked and disbursed', tone: 'green' },
};

export function newIdempotencyKey() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Filipino surname particles kept with the last name ("Dela Cruz", "De los Santos"). */
const SURNAME_PARTICLES = new Set(['de', 'del', 'dela', 'delos', 'los', 'la', 'san', 'santa', 'sta', 'sta.', 'sto', 'sto.', 'van', 'von']);

/**
 * Fallback for rows without the name parts (older rows): splits `fullName` into last and first name for display. The
 * last word plus any particles before it is the last name; the middle name is unknown, so it is null. Display only.
 */
export function splitName(fullName: string): { last: string; first: string; middle: string | null } {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return { last: words[0] ?? '', first: '', middle: null };
  let i = words.length - 1;
  while (i > 1 && SURNAME_PARTICLES.has(words[i - 1].toLowerCase())) i--;
  return { last: words.slice(i).join(' '), first: words.slice(0, i).join(' '), middle: null };
}


/** The applicant's name parts: as recorded in core when present, otherwise split from `fullName` (older rows). */
export function nameParts(a: { fullName: string; firstName?: string | null; middleName?: string | null; lastName?: string | null }) {
  if (a.lastName && a.firstName) return { last: a.lastName, first: a.firstName, middle: a.middleName ?? null };
  return splitName(a.fullName);
}

/** "Santos, Maria Villanueva": last name first, the order the customer list is sorted in. */
export function listName(a: Parameters<typeof nameParts>[0]): string {
  const n = nameParts(a);
  return n.first ? `${n.last}, ${[n.first, n.middle].filter(Boolean).join(' ')}` : n.last;
}

/** Alphabetical by last name, then first name (Filipino locale rules for accents). */
export function byLastName<T extends Parameters<typeof nameParts>[0]>(list: T[]): T[] {
  return [...list].sort((x, y) => listName(x).localeCompare(listName(y), 'en-PH', { sensitivity: 'base' }));
}

/** Lower case, accents stripped ("Peña" -> "pena"), spaces collapsed: the form both sides take before matching. */
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Customer list search (spec assisted-application-stepper "Search the customer list"): true when every word typed
 * appears in the last, first or middle name, Customer ID or CIF. "maria villanueva" finds Santos, Maria Villanueva;
 * "cust-005" and "0046612" find by ID and CIF. An empty query matches everyone. Order is left to the caller.
 */
export function matchesCustomer(
  a: Parameters<typeof nameParts>[0] & { ref: string; cif: string | null },
  query: string,
): boolean {
  const words = fold(query).split(' ').filter(Boolean);
  if (words.length === 0) return true;
  const n = nameParts(a);
  const haystack = fold([n.last, n.first, n.middle, a.ref, a.cif].filter(Boolean).join(' '));
  return words.every((w) => haystack.includes(w));
}

/**
 * Customer picker label (spec assisted-application-stepper "Customer step shows the core banking record"):
 * "Garcia, Lito Mendoza | Decline: credit score below 600". No reason shows the outcome alone; a customer with no demo
 * hint, or a hint with no outcome, shows the name only.
 */
export function pickerLabel(a: Parameters<typeof nameParts>[0] & { demoHint?: DemoHint | null }): string {
  const h = a.demoHint;
  if (!h?.outcome) return listName(a);
  return `${listName(a)} | ${h.outcome}${h.reason ? `: ${h.reason}` : ''}`;
}

/**
 * The seeded loan request as form values (spec "Picking a customer fills the seeded request"): amount as grouped pesos
 * ("150,000"), tenor in months as text, and the purpose. Null when the customer has no demo hint.
 */
export function demoRequest(a: { demoHint?: DemoHint | null }): { amount: string; tenor: string; purpose: string } | null {
  const h = a.demoHint;
  if (!h) return null;
  return { amount: centavosToPesosInput(h.amountCentavos), tenor: String(h.tenorMonths), purpose: h.purpose ?? '' };
}
