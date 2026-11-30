import { PL_RS_2 } from './rule-set.pl-rs-2';
import { RuleSetConfig } from './types';

/**
 * Home loan rule set v1 (F5, prototype "HL-Score"). Same policy as the personal loan; affordability uses the amortizing
 * installment at the product's annual rate (from the inputs, engine-1.2.0). Scorecard HL-SC-1 adds 3 base points so
 * Carlo Mendoza scores 701 (B) as in the prototype. Every home loan that is not declined is referred to the credit
 * committee (secured product, auto-approve limit 0). Not a personal loan version, so the F8 harness refuses it.
 */
export const HL_RS_1: RuleSetConfig = {
  ...PL_RS_2,
  version: 'HL-RS-1',
  scorecardVersion: 'HL-SC-1',
  scorecard: { ...PL_RS_2.scorecard, base: PL_RS_2.scorecard.base + 3 },
};
