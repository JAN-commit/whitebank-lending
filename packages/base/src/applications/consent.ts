import { Application } from './application.entity';

/** Consent version recorded with each consent. v2 = three separate consents (v1 was one combined consent). */
export const CONSENT_TERMS_VERSION = 'PL-CONSENT-v2';
export const ASSISTED_CHANNEL = 'BRANCH_ASSISTED';

/**
 * The three consents LND-INT-006 requires before the bureau pull: credit check, data processing, terms.
 * `field` is the request field, `column` the timestamp on the application, `code` what the case history shows.
 */
export const CONSENT_ITEMS = [
  { field: 'consentCreditCheck', column: 'consentCreditCheckAt', code: 'CREDIT_CHECK', label: 'Credit bureau check' },
  { field: 'consentDataProcessing', column: 'consentDataProcessingAt', code: 'DATA_PROCESSING', label: 'Data processing (Data Privacy Act)' },
  { field: 'consentTerms', column: 'consentTermsAt', code: 'TERMS', label: 'Terms and conditions' },
] as const;

export type ConsentFlags = Partial<Record<(typeof CONSENT_ITEMS)[number]['field'], boolean>>;
type ConsentColumns = Pick<Application, (typeof CONSENT_ITEMS)[number]['column']>;

/** Consents not yet given, as submit field errors. */
export function missingConsents(app: Partial<ConsentColumns>) {
  return CONSENT_ITEMS.filter((c) => !app[c.column]).map((c) => ({ field: c.field, message: `Borrower consent required: ${c.label}` }));
}

/**
 * Applies ticked (true) and unticked (false) consents to a draft; undefined leaves a consent as it is.
 * `consentGivenAt` is set only while all three are on record, so the pre-booking check keeps one meaning.
 * Returns the codes newly given and withdrawn, for the case history.
 */
export function applyConsents(app: Application, flags: ConsentFlags, now: Date) {
  const given: string[] = [];
  const withdrawn: string[] = [];
  for (const c of CONSENT_ITEMS) {
    const v = flags[c.field];
    if (v === true && !app[c.column]) { app[c.column] = now; given.push(c.code); }
    if (v === false && app[c.column]) { app[c.column] = null; withdrawn.push(c.code); }
  }
  const all = CONSENT_ITEMS.every((c) => !!app[c.column]);
  const any = CONSENT_ITEMS.some((c) => !!app[c.column]);
  app.consentGivenAt = all ? (app.consentGivenAt ?? now) : null;
  if (any && given.length) { app.consentTermsVersion = CONSENT_TERMS_VERSION; app.consentChannel = ASSISTED_CHANNEL; }
  if (!any) { app.consentTermsVersion = null; app.consentChannel = null; }
  return { given, withdrawn };
}
