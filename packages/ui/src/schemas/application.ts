import { z } from 'zod';
import { months, pesosBetween } from './money';

/** The product limits the form needs. A local type, not the `contracts` one (ADR-002 R2, design D6). */
export interface ProductLimits { minAmountCentavos: number; maxAmountCentavos: number; minTenorMonths: number; maxTenorMonths: number }

export const CONSENT_FIELDS = ['consentCreditCheck', 'consentDataProcessing', 'consentTerms'] as const;
export const CONSENTS_MESSAGE = 'All three consents are needed to submit';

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
    purpose: z.string().trim().max(200, 'Keep the purpose under 200 characters'),
    consentCreditCheck: z.boolean(),
    consentDataProcessing: z.boolean(),
    consentTerms: z.boolean(),
  }).superRefine((v, ctx) => {
    if (mode === 'submit' && !CONSENT_FIELDS.every((f) => v[f])) ctx.addIssue({ code: 'custom', path: ['consents'], message: CONSENTS_MESSAGE });
  });
}
export type ApplicationValues = z.input<ReturnType<typeof applicationSchema>>;
export type ApplicationOutput = z.output<ReturnType<typeof applicationSchema>>;
