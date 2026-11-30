import { Errors } from '@whitebank/core';
import { formatPhp } from '@whitebank/shared';
import { RuleSetConfig } from '@whitebank/decision';

/** The rule parameters credit risk can change without a deploy (PRD F8). Everything else is copied from the base version. */
export interface RuleChanges {
  approveMin?: number;
  declineBelow?: number;
  minAge?: number;
  maxAge?: number;
  maxDtiPct?: number;
  dtiReferPct?: number;
  incomeMismatchPct?: number;
  thinFileCapCentavos?: number;
}

/** A new config from the base version with `changes` applied and the new version label. */
export function applyChanges(base: RuleSetConfig, version: string, c: RuleChanges): RuleSetConfig {
  return {
    ...base,
    version,
    knockouts: { ...base.knockouts, minAge: c.minAge ?? base.knockouts.minAge, maxAge: c.maxAge ?? base.knockouts.maxAge, maxDtiPct: c.maxDtiPct ?? base.knockouts.maxDtiPct },
    referral: { ...base.referral, dtiReferPct: c.dtiReferPct ?? base.referral.dtiReferPct, incomeMismatchPct: c.incomeMismatchPct ?? base.referral.incomeMismatchPct },
    bands: { approveMin: c.approveMin ?? base.bands.approveMin, declineBelow: c.declineBelow ?? base.bands.declineBelow },
    thinFileCapCentavos: c.thinFileCapCentavos ?? base.thinFileCapCentavos,
  };
}

/**
 * Field errors for a candidate config (spec rule-governance "Rule set parameters are coherent"; bounds are an
 * assumption, design D12): decline-below 300 to 900; approve-minimum above decline-below, at least 700 and at most 900;
 * minimum age 18 to 30; maximum age 55 to 75 and above the minimum; debt-to-income cap 30% to 80%; referral at least 20%
 * and below the cap; income mismatch 5% to 50%; thin-file cap within the product's amount limits.
 */
export function ruleSetErrors(c: RuleSetConfig, product: { minAmountCentavos: number; maxAmountCentavos: number }) {
  const e: { field: string; message: string }[] = [];
  const { bands, knockouts: k, referral: r } = c;
  if (bands.declineBelow < 300 || bands.declineBelow > 900) e.push({ field: 'declineBelow', message: 'Decline-below score must be between 300 and 900' });
  if (bands.approveMin <= bands.declineBelow || bands.approveMin < 700 || bands.approveMin > 900) {
    e.push({ field: 'approveMin', message: 'Auto-approve score must be above the decline-below score, at least 700 and at most 900' });
  }
  if (k.minAge < 18 || k.minAge > 30) e.push({ field: 'minAge', message: 'Minimum age must be between 18 and 30' });
  if (k.maxAge < 55 || k.maxAge > 75 || k.maxAge <= k.minAge) e.push({ field: 'maxAge', message: 'Maximum age must be between 55 and 75 and above the minimum age' });
  if (k.maxDtiPct < 30 || k.maxDtiPct > 80) e.push({ field: 'maxDtiPct', message: 'Debt-to-income cap must be between 30% and 80%' });
  if (r.dtiReferPct < 20 || r.dtiReferPct >= k.maxDtiPct) e.push({ field: 'dtiReferPct', message: 'Debt-to-income referral must be at least 20% and below the cap' });
  if (r.incomeMismatchPct < 5 || r.incomeMismatchPct > 50) e.push({ field: 'incomeMismatchPct', message: 'Income mismatch tolerance must be between 5% and 50%' });
  if (c.thinFileCapCentavos < product.minAmountCentavos || c.thinFileCapCentavos > product.maxAmountCentavos) {
    e.push({ field: 'thinFileCapCentavos', message: `Thin file cap must be between ${formatPhp(product.minAmountCentavos)} and ${formatPhp(product.maxAmountCentavos)}` });
  }
  return e;
}

export function validateRuleSet(c: RuleSetConfig, product: { minAmountCentavos: number; maxAmountCentavos: number }) {
  const e = ruleSetErrors(c, product);
  if (e.length) throw Errors.validation(e);
}
