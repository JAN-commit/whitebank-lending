import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ExternalServiceError, SERVICE_LABEL } from '@whitebank/contracts';
import { SIMULATED_SERVICES, SimulatedService, SimulatorMode, SimulatorSetting } from './simulator-setting.entity';

/** Failure toggles for the simulated services, persisted so they survive restarts and apply to every user. */
@Injectable()
export class SimulatorSettingsService {
  constructor(@InjectRepository(SimulatorSetting) private readonly repo: Repository<SimulatorSetting>) {}

  async modeOf(service: SimulatedService): Promise<SimulatorMode> {
    return (await this.repo.findOneBy({ service }))?.mode ?? 'normal';
  }

  async list() {
    const rows = await this.repo.find();
    return SIMULATED_SERVICES.map((service) => ({ service, mode: rows.find((r) => r.service === service)?.mode ?? 'normal' }));
  }

  async set(service: SimulatedService, mode: SimulatorMode) {
    await this.repo.upsert({ service, mode }, ['service']);
    return { service, mode };
  }

  /** Throws the configured failure, if any, before the service does any work. */
  async failIfOutage(service: SimulatedService) {
    const mode = await this.modeOf(service);
    if (mode === 'outage') throw new ExternalServiceError(service, 'outage', `${SERVICE_LABEL[service]} is not responding right now (simulated outage). Please try again later.`);
    return mode;
  }
}
