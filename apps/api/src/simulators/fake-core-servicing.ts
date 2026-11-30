import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { addMonthsClamped } from '@whitebank/shared';
import { BookRestructureRequest, BookRestructureResponse, BookWriteOffRequest, CoreServicingPort, ExternalServiceError } from '@whitebank/contracts';
import { SimCoreServicing } from './sim-records.entity';
import { SimulatorSettingsService } from './simulator-settings.service';

/**
 * The simulated core's restructured installments: the outstanding balance re-spread over the new tenor with no new
 * interest; every installment is floor(outstanding / tenor) and the last takes the remainder, so they sum exactly.
 */
export function restructuredInstallments(outstandingCentavos: number, tenorMonths: number) {
  if (!Number.isSafeInteger(outstandingCentavos) || outstandingCentavos <= 0) throw new Error('outstanding must be a positive integer (centavos)');
  if (!Number.isInteger(tenorMonths) || tenorMonths <= 0) throw new Error('tenor must be a positive integer');
  const regular = Math.floor(outstandingCentavos / tenorMonths);
  return { regularCentavos: regular, lastCentavos: outstandingCentavos - regular * (tenorMonths - 1) };
}

/**
 * SIMULATED core banking servicing (restructure and write-off booking, PRD F7), with its own `core_servicing` toggle.
 * Idempotent by key: a repeat with the same key returns what was already booked. Outage fails before booking; timeout
 * books first and then loses the response, so a retry must recover the existing booking instead of making a second one.
 */
@Injectable()
export class FakeCoreServicing implements CoreServicingPort {
  constructor(
    private readonly settings: SimulatorSettingsService,
    @InjectRepository(SimCoreServicing) private readonly repo: Repository<SimCoreServicing>,
  ) {}

  async bookRestructure(req: BookRestructureRequest): Promise<BookRestructureResponse> {
    const { mode, existing } = await this.start(req.idempotencyKey);
    if (existing) return { ...(existing.payload as Omit<BookRestructureResponse, 'alreadyExisted'>), alreadyExisted: true };
    const inst = restructuredInstallments(req.outstandingCentavos, req.newTenorMonths);
    const payload = {
      coreReference: `SIM-${req.idempotencyKey}`,
      regularInstallmentCentavos: inst.regularCentavos,
      lastInstallmentCentavos: inst.lastCentavos,
      firstDueDate: addMonthsClamped(req.startDate, req.holidayMonths + 1),
    };
    const stored = await this.store(req.idempotencyKey, 'RESTRUCTURE', req.loanNo, payload);
    if (mode === 'timeout') throw new ExternalServiceError('core_servicing', 'timeout', 'Core banking servicing took too long to respond after booking the restructure (simulated timeout).');
    return { ...(stored.payload as Omit<BookRestructureResponse, 'alreadyExisted'>), alreadyExisted: false };
  }

  async bookWriteOff(req: BookWriteOffRequest) {
    const { mode, existing } = await this.start(req.idempotencyKey);
    if (existing) return { coreReference: existing.coreReference, alreadyExisted: true };
    const stored = await this.store(req.idempotencyKey, 'WRITE_OFF', req.loanNo, { coreReference: `SIM-${req.idempotencyKey}`, amountCentavos: req.amountCentavos });
    if (mode === 'timeout') throw new ExternalServiceError('core_servicing', 'timeout', 'Core banking servicing took too long to respond after booking the write-off (simulated timeout).');
    return { coreReference: stored.coreReference, alreadyExisted: false };
  }

  private async start(key: string) {
    const mode = await this.settings.failIfOutage('core_servicing');
    return { mode, existing: await this.repo.findOneBy({ idempotencyKey: key }) };
  }

  private async store(key: string, kind: string, loanNo: string, payload: { coreReference: string } & Record<string, unknown>) {
    await this.repo.createQueryBuilder().insert().values({ idempotencyKey: key, kind, loanNo, coreReference: payload.coreReference, payload }).orIgnore().execute();
    return this.repo.findOneByOrFail({ idempotencyKey: key });
  }
}
