import { Injectable } from '@nestjs/common';
import { ESignaturePort, ExternalServiceError } from '@whitebank/contracts';
import { SimulatorSettingsService } from './simulator-settings.service';

/** SIMULATED e-signature. The loan officer records that the borrower accepted and signed. */
@Injectable()
export class FakeESignature implements ESignaturePort {
  constructor(private readonly settings: SimulatorSettingsService) {}

  async recordSignature(req: { applicationRef: string }) {
    const mode = await this.settings.failIfOutage('e_signature');
    if (mode === 'timeout') throw new ExternalServiceError('e_signature', 'timeout', 'The e-signature service took too long to respond (simulated timeout). Please try again.');
    return { envelopeRef: `ESIG-SIM-${req.applicationRef.replace(/^APP-/, '')}` };
  }
}
