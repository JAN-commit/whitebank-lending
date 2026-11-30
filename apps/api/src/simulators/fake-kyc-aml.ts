import { Injectable } from '@nestjs/common';
import { KYC_PROFILES } from '@whitebank/fixtures';
import { AmlEscalationExport, BureauSubject, ExternalServiceError, KycAmlPort, KycAmlResult } from '@whitebank/contracts';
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

  /**
   * F6: files a reviewed escalation with the same simulated AML provider (same `kyc_aml` toggle, design D4). The
   * reference is derived from the escalation id, so a retry after an outage or timeout files nothing new.
   */
  async exportEscalation(req: AmlEscalationExport): Promise<{ reference: string }> {
    const mode = await this.settings.failIfOutage('kyc_aml');
    if (mode === 'timeout') throw new ExternalServiceError('kyc_aml', 'timeout', 'The AML service took too long to respond (simulated timeout). Please try again.');
    return { reference: `AML-SIM-${req.escalationId.replace(/-/g, '').slice(0, 8).toUpperCase()}` };
  }
}
