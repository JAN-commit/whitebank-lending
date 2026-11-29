import { z } from 'zod';
import { months, pesosBetween } from './money';
import { noteAtLeast, optionalNote } from './notes';
import type { ProductLimits } from './application';

/** The engine's suggestion the recommendation is compared with (same rule as the API, review.service). */
export interface Suggestion { action: 'APPROVE' | 'DECLINE' | 'COUNTER_OFFER'; amountCentavos: number | null; tenorMonths: number | null }
type Action = Suggestion['action'];

/**
 * True when the recommendation differs from the suggestion: a reason code and a 10+ character note are then needed.
 * With no suggestion (the engine declined and routing sent the case to a person), declining agrees with the engine.
 */
export function isOverride(s: Suggestion | null, action: Action, amountCentavos: number | null, tenorMonths: number | null, engineOutcome?: string) {
  if (!s) return !(action === 'DECLINE' && engineOutcome === 'DECLINE');
  if (action === 'DECLINE') return s.action !== 'DECLINE';
  return s.action === 'DECLINE' || amountCentavos !== s.amountCentavos || tenorMonths !== s.tenorMonths;
}

/**
 * Officer recommendation (spec referral-approval, staff-form-validation "Override reason note too short").
 * `requested` is what APPROVE recommends; COUNTER_OFFER takes the typed amount and tenor.
 */
export function recommendationSchema(product: ProductLimits, suggestion: Suggestion | null, requested: { amountCentavos: number | null; tenorMonths: number | null }, engineOutcome?: string) {
  return z.object({
    action: z.enum(['APPROVE', 'COUNTER_OFFER', 'DECLINE']),
    amount: z.string(),
    tenor: z.string(),
    overrideReasonCode: z.string(),
    note: optionalNote(),
  }).superRefine((v, ctx) => {
    let amt: number | null = null;
    let ten: number | null = null;
    if (v.action === 'COUNTER_OFFER') {
      const a = pesosBetween(product.minAmountCentavos, product.maxAmountCentavos).safeParse(v.amount);
      const t = months(product.minTenorMonths, product.maxTenorMonths).safeParse(v.tenor);
      if (!a.success) ctx.addIssue({ code: 'custom', path: ['amount'], message: a.error.issues[0].message });
      else amt = a.data;
      if (!t.success) ctx.addIssue({ code: 'custom', path: ['tenor'], message: t.error.issues[0].message });
      else ten = t.data;
      if (!a.success || !t.success) return;
    } else if (v.action === 'APPROVE') {
      amt = requested.amountCentavos;
      ten = requested.tenorMonths;
    }
    if (!isOverride(suggestion, v.action, amt, ten, engineOutcome)) return;
    if (!v.overrideReasonCode) ctx.addIssue({ code: 'custom', path: ['overrideReasonCode'], message: 'Pick an override reason' });
    const n = noteAtLeast(10).safeParse(v.note);
    if (!n.success) ctx.addIssue({ code: 'custom', path: ['note'], message: n.error.issues[0].message });
  });
}
export type RecommendationValues = z.input<ReturnType<typeof recommendationSchema>>;

/** Approver decision: a note of 5+ characters to decline or return (spec referral-approval). */
export const approvalSchema = z.object({
  decision: z.enum(['APPROVE', 'DECLINE', 'RETURN']),
  note: optionalNote(),
}).superRefine((v, ctx) => {
  if (v.decision === 'APPROVE') return;
  const n = noteAtLeast(5).safeParse(v.note);
  if (!n.success) ctx.addIssue({ code: 'custom', path: ['note'], message: n.error.issues[0].message });
});
export type ApprovalValues = z.input<typeof approvalSchema>;
