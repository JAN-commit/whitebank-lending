import { PL_RS_1 } from './rule-set.pl-rs-1';
import { RuleSetConfig } from './types';

/**
 * Personal loan rule set v2 (active). Same policy as PL-RS-1 (knockouts, triggers, bands, pricing); only the
 * scorecard points change (PL-SC-2) so the prototype personas land on the prototype's scores:
 * Maria Santos 742 (A), Joel Reyes 612 (C), Nico Villareal 668 (C), Rafael Gomez 705 (B), Bea Ramirez 721 (B).
 * PL-RS-1 stays in the database unchanged so its decisions still replay.
 */
export const PL_RS_2: RuleSetConfig = {
  ...PL_RS_1,
  version: 'PL-RS-2',
  scorecardVersion: 'PL-SC-2',
  scorecard: {
    base: 488,
    fileDepth: { FULL: 80, THIN: 20, NO_HIT: 0 },
    delinquencies: { zero: 60, one: 15, twoPlus: -40 },
    utilization: { under30: 24, under60: 10, atLeast60: -10, unknown: 5 },
    dti: { under20: 40, under30: 20, under40: 13, atLeast40: -20 },
    employment: { atLeast5: 40, atLeast2: 19, under2: 5 },
    salaryCreditingCustomer: 30,
  },
};

/** Every published rule set, oldest first. The last one is the product's active version. */
export const RULE_SETS: RuleSetConfig[] = [PL_RS_1, PL_RS_2];
export const ACTIVE_RULE_SET = PL_RS_2;
