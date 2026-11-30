import { Body, Controller, Get, Param, ParseEnumPipe, Put } from '@nestjs/common';
import { IsIn } from 'class-validator';
import { SIMULATED_SERVICES, SimulatedService, SimulatorMode } from './simulator-setting.entity';
import { SimulatorSettingsService } from './simulator-settings.service';

class SetModeDto {
  @IsIn(['normal', 'outage', 'timeout']) mode: SimulatorMode;
}

/** Demo control panel for the simulated services. Any signed-in staff user can toggle (demo only). */
@Controller('simulators')
export class SimulatorsController {
  constructor(private readonly settings: SimulatorSettingsService) {}

  @Get()
  list() {
    return this.settings.list();
  }

  @Put(':service')
  set(@Param('service', new ParseEnumPipe(Object.fromEntries(SIMULATED_SERVICES.map((s) => [s, s])))) service: SimulatedService, @Body() dto: SetModeDto) {
    return this.settings.set(service, dto.mode);
  }
}
