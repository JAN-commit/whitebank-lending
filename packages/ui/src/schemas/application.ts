import { z } from 'zod';
import { months, pesosBetween } from './money';

/** The product limits the form needs. A local type, not the `contracts` one (ADR-002 R2, design D6). */
export interface ProductLimits { minAmountCentavos: number; maxAmountCentavos: number; minTenorMonths: number; maxTenorMonths: number }

export const CONSENT_FIELDS = ['consentCreditCheck', 'consentDataProcessing', 'consentTerms'] as const;
export const CONSENTS_MESSAGE = 'All three consents are needed to submit';

/** Loan purposes offered in the form (synthetic list). "Other" lets the officer type one; the API stores the text. */
export const PURPOSE_OPTIONS = ['Home improvement', 'Home repair', 'Education', 'Medical', 'Debt consolidation', 'Small business', 'Vehicle', 'Wedding or family event', 'Travel', 'Home purchase'] as const;
export const PURPOSE_OTHER = 'Other';
export const PURPOSE_REQUIRED = 'Choose the loan purpose';

/** A draft may leave a field blank (an email-intake draft has no terms yet); what is typed must still be valid. */
const blankOr = <T extends z.ZodType<number, string>>(schema: T) =>
  z.string().transform((v, ctx): number | null => {
    if (v.trim() === '') return null;
    const r = schema.safeParse(v);
    if (r.success) return r.data;
    // Carry the inner message ("Tenor must be 6 to 36 months"), not a generic union error.
    for (const i of r.error.issues) ctx.addIssue({ code: 'custom', message: i.message });
    return z.NEVER;
  });

/**
 * New or edited application (spec staff-form-validation). Saving a draft needs a customer, and any terms typed must be
 * valid; `mode: 'submit'` needs amount, tenor and all three consents. The API re-checks everything against the product.
 */
export function applicationSchema(product: ProductLimits, mode: 'draft' | 'submit' = 'draft') {
  return z.object({
    applicantId: z.string().min(1, 'Choose a customer'),
    amount: mode === 'submit' ? pesosBetween(product.minAmountCentavos, product.maxAmountCentavos) : blankOr(pesosBetween(product.minAmountCentavos, product.maxAmountCentavos)),
    tenor: mode === 'submit' ? months(product.minTenorMonths, product.maxTenorMonths) : blankOr(months(product.minTenorMonths, product.maxTenorMonths)),
    // Required to submit, as the API does (`Loan purpose is required`); a draft may leave it empty.
    purpose: mode === 'submit' ? z.string().trim().min(1, PURPOSE_REQUIRED).max(200, 'Keep the purpose under 200 characters') : z.string().trim().max(200, 'Keep the purpose under 200 characters'),
    consentCreditCheck: z.boolean(),
    consentDataProcessing: z.boolean(),
    consentTerms: z.boolean(),
  }).superRefine((v, ctx) => {
    if (mode === 'submit' && !CONSENT_FIELDS.every((f) => v[f])) ctx.addIssue({ code: 'custom', path: ['consents'], message: CONSENTS_MESSAGE });
  });
}
export type ApplicationValues = z.input<ReturnType<typeof applicationSchema>>;
export type ApplicationOutput = z.output<ReturnType<typeof applicationSchema>>;

/*
 * Stepper (spec assisted-application-stepper, revamp-ui D12). One form for all steps; each step checks only its own
 * fields, with the submit rules (so Next on the loan request needs amount and tenor). Consents are not a step: they are
 * ticked in the Submit confirmation.
 */
export type Step = 'customer' | 'request' | 'preview';
export const STEPS: [Step, string][] = [['customer', 'Customer'], ['request', 'Loan request'], ['preview', 'Preview']];

/**
 * Whether the step indicator may open `target` while `current` is open (spec assisted-application-stepper "Reopen a
 * finished step from the indicator", polish-ui-production D6): only a step that is done or current. Next stays the only
 * way forward, because it checks the current step's fields first.
 */
export function canOpenStep(target: Step, current: Step): boolean {
  const order = STEPS.map(([s]) => s);
  return order.indexOf(target) <= order.indexOf(current);
}

/** The form fields each step owns. Preview owns none: it only shows them. */
export function stepFields(step: Step): (keyof ApplicationValues)[] {
  return step === 'customer' ? ['applicantId'] : step === 'request' ? ['amount', 'tenor', 'purpose'] : [];
}

/** The first message per field for this step's fields, or an empty object when the step is valid. */
export function stepErrors(values: ApplicationValues, product: ProductLimits, step: Step): Partial<Record<keyof ApplicationValues, string>> {
  const fields = stepFields(step) as string[];
  const r = applicationSchema(product, 'submit').safeParse(values);
  const out: Partial<Record<keyof ApplicationValues, string>> = {};
  if (r.success) return out;
  for (const i of r.error.issues) {
    const f = String(i.path[0]) as keyof ApplicationValues;
    if (fields.includes(f) && !out[f]) out[f] = i.message;
  }
  return out;
}

/** True when all three borrower consents are ticked (same rule as the submit schema and the API). */
export function consentsComplete(v: Pick<ApplicationValues, (typeof CONSENT_FIELDS)[number]>): boolean {
  return CONSENT_FIELDS.every((f) => v[f] === true);
}
