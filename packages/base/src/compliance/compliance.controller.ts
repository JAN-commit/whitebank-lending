import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { IsString, Length } from 'class-validator';
import { CurrentUser, Roles } from '@whitebank/core';
import { User } from '../auth/user.entity';
import { ComplianceService } from './compliance.service';

export class AmlExportDto {
  @IsString() @Length(3, 1000) note: string;
}

/** PRD F6: only Compliance lists and exports AML escalations and reads the audit log. */
@Controller('compliance')
@Roles('COMPLIANCE')
export class ComplianceController {
  constructor(private readonly compliance: ComplianceService) {}

  @Get('aml-escalations')
  escalations() {
    return this.compliance.listEscalations();
  }

  @Post('aml-escalations/:id/export')
  @HttpCode(200)
  exportEscalation(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AmlExportDto, @CurrentUser() user: User) {
    return this.compliance.export(id, dto.note, user);
  }

  @Get('audit')
  audit() {
    return this.compliance.audit();
  }
}
