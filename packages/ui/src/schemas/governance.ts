import { z } from 'zod';
import { pesos, wholeBetween } from './money';
import { textBetween } from './notes';

/*
 * Decisioning forms (PRD F8, spec rule-governance). Each field repeats the shape check of RuleChangesDto in
 * governance.controller (a whole number in its range). The policy checks that compare fields (bands in order, referral
 * below the cap, thin file cap within the product) stay in the API (rule-changes.ts); their field errors come back and
 * land on the same fields through `applyServerErrors`.
 */

/** Same ranges as RuleChangesDto. */
export const RULE_FIELD_RANGES = {
  approveMin: [0, 1000], declineBelow: [0, 1000], minAge: [0, 120], maxAge: [0, 120],
  maxDtiPct: [0, 100], dtiReferPct: [0, 100], incomeMismatchPct: [0, 100],
} as const;
export const THIN_FILE_CAP_MAX_CENTAVOS = 100_000_000_000;

const whole = (k: keyof typeof RULE_FIELD_RANGES) =>
  wholeBetween(RULE_FIELD_RANGES[k][0], RULE_FIELD_RANGES[k][1], `Enter a whole number from ${RULE_FIELD_RANGES[k][0]} to ${RULE_FIELD_RANGES[k][1]}`);

/**
 * New or edited rule set draft. API: DraftRuleSetDto (`changeNote` @Length(5, 1000), required) and EditRuleSetDto
 * (optional, but 5 to 1000 when given). The money field is pesos in the form and centavos in the output.
 */
export function ruleChangeSchema(mode: 'create' | 'edit') {
  return z.object({
    approveMin: whole('approveMin'),
    declineBelow: whole('declineBelow'),
    minAge: whole('minAge'),
    maxAge: whole('maxAge'),
    maxDtiPct: whole('maxDtiPct'),
    dtiReferPct: whole('dtiReferPct'),
    incomeMismatchPct: whole('incomeMismatchPct'),
    thinFileCapCentavos: pesos().refine((c) => c <= THIN_FILE_CAP_MAX_CENTAVOS, 'Amount is too large'),
    changeNote: mode === 'create'
      ? textBetween(5, 1000)
      : z.string().max(1000, 'Keep it under 1000 characters').refine((v) => v === '' || v.length >= 5, 'Write at least 5 characters'),
  });
}
export type RuleChangeValues = z.input<ReturnType<typeof ruleChangeSchema>>;
export type RuleChangeOutput = z.output<ReturnType<typeof ruleChangeSchema>>;

/** Four-eyes review. API: ReviewRuleSetDto (note @Length(3, 1000)). */
export const ruleReviewSchema = z.object({ note: textBetween(3, 1000) });

/** Automation mode or kill switch. API: AutomationDto (reason @Length(5, 500)). */
export const automationSchema = z.object({ reason: textBetween(5, 500) });
