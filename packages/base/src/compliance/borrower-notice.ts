/**
 * What the borrower is told when an application is declined (PRD F6): respectful, plain language, no scores, no
 * internal rule names, and never a hint of a sanctions or watchlist match (no tipping off).
 */
export const BORROWER_NOTICE_CHANNEL = 'WhiteBank app (simulated)';

/** The synthetic tenant bank named in loan documents and borrower notices (README "Tenant bank"). */
export const TENANT_BANK = 'Kalinaw Bank';

const generic = (productName: string) =>
  `Thank you for applying for a ${TENANT_BANK} ${productName.toLowerCase()}. After careful review, we are unable to approve your application at this time. This decision does not affect your existing accounts with us.`;

/**
 * The decline notice for the reason codes of a decision. An age decline states the age range of the rule set that was
 * used (21 to 65 in PL-RS-2); a decline only for debt-to-income suggests a smaller amount or a longer term. Every other
 * decline (sanctions, default, low score, or several reasons with sanctions) gets the generic notice only.
 */
export function borrowerDeclineNotice(reasonCodes: string[], ages: { minAge: number; maxAge: number }, productName = 'Personal loan'): string {
  const GENERIC = generic(productName);
  if (reasonCodes.includes('KO_SANCTIONS')) return GENERIC;
  if (reasonCodes.includes('KO_AGE')) return `${GENERIC} This loan is available to applicants aged ${ages.minAge} to ${ages.maxAge}.`;
  if (reasonCodes.length === 1 && reasonCodes[0] === 'KO_DTI') {
    return `${GENERIC} The monthly repayment would be too high compared with your income. You may apply again for a smaller amount or a longer term.`;
  }
  return GENERIC;
}
