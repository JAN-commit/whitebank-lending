import { Body, Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { APPRAISAL, AppraisalPort } from '@whitebank/contracts';
import { CurrentUser, Roles } from '@whitebank/core';
import { LOAN_OPS_ROLES } from '@whitebank/shared';
import { ApplicationsService } from '../applications/applications.service';
import { User } from '../auth/user.entity';
import { CollateralService } from './collateral.service';
import { COMMITTEE_VOTES, type CommitteeVoteValue } from './committee-vote.entity';

/** Trims a string body field first, so a value of only spaces fails the length check. */
const trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export class RegisterCollateralDto {
  @trim() @IsString() @Length(3, 100) type: string;
  @trim() @IsString() @Length(3, 200) description: string;
  @trim() @IsString() @Length(3, 100) titleNo: string;
  @trim() @IsString() @Length(3, 100) ownerName: string;
  @IsOptional() @trim() @IsString() @MaxLength(200) developerAccount?: string;
}
export class CommitteeVoteDto {
  @IsIn(COMMITTEE_VOTES as unknown as string[]) vote: CommitteeVoteValue;
  @IsOptional() @IsString() @MaxLength(1000) conditions?: string;
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}
export class LienDto { @trim() @IsString() @Length(3, 100) lienRef: string }
export class InsuranceDto { @IsIn(['FIRE', 'MRI']) kind: 'FIRE' | 'MRI' }
export class ConditionsMetDto { @trim() @IsString() @Length(3, 1000) note: string }

/** PRD F5 endpoints. Each returns the refreshed case, like the other case actions. Roles are checked here (AuthGuard). */
@Controller('applications/:id')
export class CollateralController {
  constructor(private readonly col: CollateralService, private readonly apps: ApplicationsService) {}

  @Post('collateral')
  @Roles('LOAN_OFFICER')
  async register(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RegisterCollateralDto, @CurrentUser() user: User) {
    await this.col.register(id, dto, user);
    return this.apps.detail(id, user);
  }

  @Post('collateral/appraisal')
  @HttpCode(200)
  @Roles('LOAN_OFFICER')
  async appraise(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    await this.col.appraise(id, user);
    return this.apps.detail(id, user);
  }

  /** Any approver votes, whatever their single-approval limit (design D11). */
  @Post('committee/votes')
  @Roles('APPROVER')
  async vote(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CommitteeVoteDto, @CurrentUser() user: User) {
    await this.col.vote(id, dto.vote, dto.conditions, dto.note, user);
    return this.apps.detail(id, user);
  }

  @Post('collateral/lien')
  @HttpCode(200)
  @Roles(...LOAN_OPS_ROLES)
  async lien(@Param('id', ParseUUIDPipe) id: string, @Body() dto: LienDto, @CurrentUser() user: User) {
    await this.col.registerLien(id, dto.lienRef, user);
    return this.apps.detail(id, user);
  }

  @Post('collateral/insurance')
  @HttpCode(200)
  @Roles(...LOAN_OPS_ROLES)
  async insurance(@Param('id', ParseUUIDPipe) id: string, @Body() dto: InsuranceDto, @CurrentUser() user: User) {
    await this.col.assignInsurance(id, dto.kind, user);
    return this.apps.detail(id, user);
  }

  @Post('committee/conditions-met')
  @HttpCode(200)
  @Roles(...LOAN_OPS_ROLES)
  async conditions(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ConditionsMetDto, @CurrentUser() user: User) {
    await this.col.confirmConditions(id, dto.note, user);
    return this.apps.detail(id, user);
  }
}

@Controller('catalog')
export class PropertyCatalogController {
  constructor(@Inject(APPRAISAL) private readonly appraisal: AppraisalPort) {}

  /** Synthetic sample properties the simulated appraiser knows (collateral form helper). */
  @Get('sample-properties')
  @Roles('LOAN_OFFICER')
  properties() {
    return this.appraisal.sampleProperties();
  }
}
