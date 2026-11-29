/** Credit bureau report: the output of CreditBureauPort and an input to the decision engine. */

export type FileDepth = 'FULL' | 'THIN' | 'NO_HIT';

export interface BureauReport {
  provider: string;
  bureauRef: string;
  fileDepth: FileDepth;
  tradeLines: number;
  delinquencies24m: number;
  utilizationPct: number | null;
}

/** KYC and AML screening result: the output of KycAmlPort and an input to the decision engine. */
export interface KycAmlResult {
  provider: string;
  reference: string;
  /** KYC: the identity matched the provider's records. */
  identityVerified: boolean;
  /** AML: the name matched a sanctions or watchlist entry. */
  sanctionsMatch: boolean;
}
