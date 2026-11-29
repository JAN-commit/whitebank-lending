import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DisbursementPort, DisburseRequest, ExternalServiceError } from '@whitebank/contracts';
import { SimDisbursement } from './sim-records.entity';
import { SimulatorSettingsService } from './simulator-settings.service';

/** SIMULATED payout rail. Idempotent by key, same outage/timeout semantics as core banking. No real money moves. */
@Injectable()
export class FakeDisbursement implements DisbursementPort {
  constructor(
    private readonly settings: SimulatorSettingsService,
    @InjectRepository(SimDisbursement) private readonly repo: Repository<SimDisbursement>,
  ) {}

  async disburse(req: DisburseRequest) {
    const mode = await this.settings.failIfOutage('disbursement');
    const existing = await this.repo.findOneBy({ idempotencyKey: req.idempotencyKey });
    if (existing) return { externalReference: existing.externalReference, alreadyExisted: true };
    const externalReference = `DSB-SIM-${req.coreReference.replace(/^LN-SIM-/, '')}`;
    await this.repo.createQueryBuilder().insert().values({ idempotencyKey: req.idempotencyKey, externalReference, payload: req }).orIgnore().execute();
    if (mode === 'timeout') throw new ExternalServiceError('disbursement', 'timeout', 'The disbursement service took too long to respond after sending the funds (simulated timeout).');
    return { externalReference, alreadyExisted: false };
  }
}
