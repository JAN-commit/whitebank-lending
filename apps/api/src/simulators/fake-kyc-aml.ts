import { Injectable } from '@nestjs/common';
import { KYC_PROFILES } from '@whitebank/fixtures';
import { BureauSubject, ExternalServiceError, KycAmlPort, KycAmlResult } from '@whitebank/contracts';
import { SimulatorSettingsService } from './simulator-settings.service';

/**
 * SIMULATED KYC and AML screening. Returns canned results by applicant ref; a subject it has no record of comes back
 * as identity not verified with no sanctions match. Outage and timeout both fail the call.
 */
@Injectable()
export class FakeKycAml implements KycAmlPort {
  constructor(private readonly settings: SimulatorSettingsService) {}

  async screen(subject: BureauSubject): Promise<KycAmlResult> {
    const mode = await this.settings.failIfOutage('kyc_aml');
    if (mode === 'timeout') throw new ExternalServiceError('kyc_aml', 'timeout', 'The KYC and AML screening took too long to respond (simulated timeout).');
    const profile = KYC_PROFILES[subject.applicantRef] ?? { identityVerified: false, sanctionsMatch: false };
    return { provider: 'SIMULATED-KYC-AML', reference: `SIMK-${subject.applicantRef}`, ...profile };
  }
}
