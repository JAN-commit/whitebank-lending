import { Controller, Get } from '@nestjs/common';
import { Roles } from '@whitebank/core';
import { REPORT_ROLES } from '@whitebank/shared';
import { ReportsService } from './reports.service';

/** Read-only management reports (PRD LND-RPT-001 to 005). Roles per PRD 4.1, checked by the AuthGuard. */
@Controller('reports')
@Roles(...REPORT_ROLES)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('funnel') funnel() { return this.reports.funnel(); }
  @Get('turnaround') turnaround() { return this.reports.turnaround(); }
  @Get('decisions') decisions() { return this.reports.decisions(); }
  @Get('portfolio') portfolio() { return this.reports.portfolio(); }
  @Get('collections') collections() { return this.reports.collections(); }
}
