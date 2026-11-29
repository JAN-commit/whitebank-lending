import { Injectable } from '@nestjs/common';
import { BUREAU_PROFILES } from '@whitebank/fixtures';
import { BureauReport } from '@whitebank/decision';
import { BureauSubject, CreditBureauPort, ExternalServiceError } from '@whitebank/contracts';
import { SimulatorSettingsService } from './simulator-settings.service';

/** SIMULATED credit bureau. Returns canned synthetic reports by profile key. Outage and timeout both fail the call. */
@Injectable()
export class FakeCreditBureau implements CreditBureauPort {
  constructor(private readonly settings: SimulatorSettingsService) {}

  async fetchReport(subject: BureauSubject): Promise<BureauReport> {
    const mode = await this.settings.failIfOutage('credit_bureau');
    if (mode === 'timeout') throw new ExternalServiceError('credit_bureau', 'timeout', 'The credit bureau took too long to respond (simulated timeout).');
    const profile = BUREAU_PROFILES[subject.bureauProfileKey] ?? BUREAU_PROFILES.NO_HIT;
    return { provider: 'SIMULATED-BUREAU', bureauRef: `SIMB-${subject.applicantRef}`, ...profile };
  }
}
