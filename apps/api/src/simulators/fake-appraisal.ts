import { HttpStatus, Injectable } from '@nestjs/common';
import { DomainError } from '@whitebank/core';
import { APPRAISAL_PROPERTIES } from '@whitebank/fixtures';
import { AppraisalPort, ExternalServiceError } from '@whitebank/contracts';
import { SimulatorSettingsService } from './simulator-settings.service';

/** SIMULATED appraiser ("Prime Valuers Inc.", PRD F5). Values come from packages/fixtures. Outage and timeout both fail the call. */
@Injectable()
export class FakeAppraisal implements AppraisalPort {
  constructor(private readonly settings: SimulatorSettingsService) {}

  sampleProperties() {
    return APPRAISAL_PROPERTIES.map(({ valueCentavos: _value, ...p }) => p);
  }

  async appraise(req: { collateralRef: string; titleNo: string }) {
    const mode = await this.settings.failIfOutage('appraisal');
    if (mode === 'timeout') throw new ExternalServiceError('appraisal', 'timeout', 'The appraisal service took too long to respond (simulated timeout). Please try again.');
    const p = APPRAISAL_PROPERTIES.find((x) => x.titleNo === req.titleNo);
    if (!p) throw new DomainError(HttpStatus.UNPROCESSABLE_ENTITY, 'APPRAISAL_UNAVAILABLE', 'The appraiser has no record of this title. Check the title number.');
    return { valueCentavos: p.valueCentavos, appraiser: 'Prime Valuers Inc. (simulated)', reference: `APR-SIM-${req.collateralRef}` };
  }
}
