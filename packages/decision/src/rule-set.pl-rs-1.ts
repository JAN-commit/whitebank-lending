import { RuleSetConfig } from './types';

/**
 * Personal loan rule set v1. Seeded into rule_sets; decisions store this version string.
 * Points are calibrated so the PRD example applicants land on the PRD scores: Maria Santos 742 (A), Joel Reyes 612 (C).
 */
export const PL_RS_1: RuleSetConfig = {
  version: 'PL-RS-1',
  scorecardVersion: 'PL-SC-1',
  knockouts: { minAge: 21, maxAge: 65, maxDtiPct: 50 },
  referral: { dtiReferPct: 40, incomeMismatchPct: 15 },
  bands: { approveMin: 700, declineBelow: 600 },
  grades: { A: 740, B: 700 },
  rateBpByGrade: { A: 120, B: 140, C: 160 },
  affordabilityRateBp: 160,
  thinFileCapCentavos: 100_000_00,
  suggestionRoundingCentavos: 1_000_00,
  scorecard: {
    base: 442,
    fileDepth: { FULL: 80, THIN: 45, NO_HIT: 0 },
    delinquencies: { zero: 60, one: 15, twoPlus: -40 },
    utilization: { under30: 40, under60: 15, atLeast60: -20, unknown: 10 },
    dti: { under20: 50, under30: 30, under40: 10, atLeast40: -30 },
    employment: { atLeast5: 40, atLeast2: 25, under2: 5 },
    salaryCreditingCustomer: 30,
  },
};
