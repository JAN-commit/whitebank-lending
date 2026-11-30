import { BadRequestException, Body, Controller, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Length, Max, Min, ValidateNested } from 'class-validator';
import { CurrentUser, Roles } from '@whitebank/core';
import { AUTOMATION_MODES, AutomationMode } from '@whitebank/decision';
import { User } from '../auth/user.entity';
import { GovernanceService } from './governance.service';

/** Shape checks only; the policy checks that compare fields live in rule-changes.ts (field errors on the same names). */
export class RuleChangesDto {
  @IsOptional() @IsInt() @Min(0) @Max(1000) approveMin?: number;
  @IsOptional() @IsInt() @Min(0) @Max(1000) declineBelow?: number;
  @IsOptional() @IsInt() @Min(0) @Max(120) minAge?: number;
  @IsOptional() @IsInt() @Min(0) @Max(120) maxAge?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) maxDtiPct?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) dtiReferPct?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100) incomeMismatchPct?: number;
  @IsOptional() @IsInt() @Min(0) @Max(100_000_000_000) thinFileCapCentavos?: number;
}
export class DraftRuleSetDto {
  @ValidateNested() @Type(() => RuleChangesDto) changes: RuleChangesDto;
  @IsString() @Length(5, 1000) changeNote: string;
}
export class EditRuleSetDto {
  @ValidateNested() @Type(() => RuleChangesDto) changes: RuleChangesDto;
  @IsOptional() @IsString() @Length(5, 1000) changeNote?: string;
}
export class ReviewRuleSetDto {
  @IsIn(['APPROVE', 'REJECT']) decision: 'APPROVE' | 'REJECT';
  @IsString() @Length(3, 1000) note: string;
}
export class AutomationDto {
  @IsOptional() @IsIn(AUTOMATION_MODES) mode?: AutomationMode;
  @IsOptional() @IsBoolean() killSwitch?: boolean;
  @IsString() @Length(5, 500) reason: string;
}

/** Personal loan rule set versions only (`PL-RS-<n>`); anything else, such as HL-RS-1, is a 400. */
const VERSION = /^PL-RS-\d+$/;

/** PRD F8: rule set drafts, harness, four-eyes publishing, automation mode and kill switch. */
@Controller('governance')
export class GovernanceController {
  constructor(private readonly gov: GovernanceService) {}

  @Get()
  @Roles('CREDIT_RISK', 'TENANT_ADMIN', 'COMPLIANCE')
  overview() {
    return this.gov.overview();
  }

  @Post('rule-sets')
  @Roles('CREDIT_RISK')
  draft(@Body() dto: DraftRuleSetDto, @CurrentUser() user: User) {
    return this.gov.createDraft(dto.changes, dto.changeNote, user);
  }

  @Put('rule-sets/:version')
  @Roles('CREDIT_RISK')
  edit(@Param('version') version: string, @Body() dto: EditRuleSetDto, @CurrentUser() user: User) {
    return this.gov.updateDraft(this.v(version), dto.changes, dto.changeNote, user);
  }

  @Post('rule-sets/:version/harness')
  @HttpCode(200)
  @Roles('CREDIT_RISK', 'TENANT_ADMIN', 'COMPLIANCE')
  harness(@Param('version') version: string, @CurrentUser() user: User) {
    return this.gov.harness(this.v(version), user);
  }

  @Post('rule-sets/:version/submit')
  @HttpCode(200)
  @Roles('CREDIT_RISK')
  submit(@Param('version') version: string, @CurrentUser() user: User) {
    return this.gov.submit(this.v(version), user);
  }

  @Post('rule-sets/:version/review')
  @HttpCode(200)
  @Roles('CREDIT_RISK', 'TENANT_ADMIN')
  review(@Param('version') version: string, @Body() dto: ReviewRuleSetDto, @CurrentUser() user: User) {
    return this.gov.review(this.v(version), dto.decision === 'APPROVE', dto.note, user);
  }

  @Put('automation')
  @Roles('CREDIT_RISK', 'TENANT_ADMIN')
  automation(@Body() dto: AutomationDto, @CurrentUser() user: User) {
    return this.gov.setAutomation({ mode: dto.mode, killSwitch: dto.killSwitch }, dto.reason, user);
  }

  private v(version: string) {
    if (!VERSION.test(version)) throw new BadRequestException(['version must be a personal loan rule set version such as PL-RS-3']);
    return version;
  }
}
