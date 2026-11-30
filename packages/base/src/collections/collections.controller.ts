import { Body, Controller, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { IsIn, IsInt, IsISO8601, IsOptional, IsString, Length, Matches, Max, Min, ValidateIf } from 'class-validator';
import { CurrentUser, Roles, Errors } from '@whitebank/core';
import { User } from '../auth/user.entity';
import { DPD_BUCKETS } from './collections-math';
import { CALL_OUTCOMES, CallOutcome } from './collections.entity';
import { CollectionsClock, demoControlsEnabled } from './collections-clock';
import { CollectionsService } from './collections.service';
import { WorkoutService } from './workout.service';

const LOAN_NO = /^LN-\d{4}-\d{4}$/;

class CallDto {
  @IsIn(CALL_OUTCOMES) outcome: CallOutcome;
  @IsOptional() @IsString() @Length(0, 1000) note?: string;
}
class PromiseDto {
  @IsInt() @Min(1) amountCentavos: number;
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'promisedDate must be a date (YYYY-MM-DD)' }) promisedDate: string;
}
class RestructureRequestDto {
  @IsString() @Length(5, 1000) reason: string;
  @IsOptional() @IsString() @Length(1, 100) channel?: string;
}
class ProposeDto {
  @IsInt() @Min(1) @Max(120) newTenorMonths: number;
  @IsInt() @Min(0) @Max(12) holidayMonths: number;
  @IsOptional() @IsString() @Length(0, 1000) note?: string;
}
class DecisionNoteDto {
  @IsOptional() @IsString() @Length(0, 1000) note?: string;
}
class RejectDto {
  @IsString() @Length(5, 1000) note: string;
}
class WriteOffDto {
  @IsString() @Length(10, 2000) justification: string;
}
class RecoveryDto {
  @IsInt() @Min(1) amountCentavos: number;
  @IsString() @Length(8, 128) idempotencyKey: string;
  @IsOptional() @IsString() @Length(0, 1000) note?: string;
}
class ClockDto {
  @ValidateIf((o) => o.at !== null) @IsISO8601() at: string | null;
}

function loanNo(no: string) {
  if (!LOAN_NO.test(no)) throw Errors.notFound('Loan');
  return no;
}

/**
 * Collections and recovery (PRD F7). Collections works cases and proposes; approvers approve restructures and
 * write-offs within authority. Roles are enforced here (AuthGuard), never only in the UI.
 */
@Controller('collections')
export class CollectionsController {
  constructor(
    private readonly cases: CollectionsService,
    private readonly workout: WorkoutService,
    private readonly clockSvc: CollectionsClock,
  ) {}

  @Get('overview')
  @Roles('COLLECTIONS', 'APPROVER')
  overview() {
    return this.cases.overview();
  }

  /** Imports today's core delinquency feed (simulated). Outage or timeout: retryable 503, nothing created. */
  @Post('feed/run')
  @HttpCode(200)
  @Roles('COLLECTIONS')
  runFeed(@CurrentUser() user: User) {
    return this.cases.runFeed(user);
  }

  @Get('queue')
  @Roles('COLLECTIONS')
  queue(@Query('bucket') bucket?: string) {
    if (bucket && !DPD_BUCKETS.some((b) => b.label === bucket)) throw Errors.validation([{ field: 'bucket', message: `Bucket must be one of ${DPD_BUCKETS.map((b) => b.label).join(', ')}` }]);
    return this.cases.queue(bucket);
  }

  @Get('restructures')
  @Roles('COLLECTIONS', 'APPROVER')
  restructures() {
    return this.workout.listRestructures();
  }

  @Get('write-offs')
  @Roles('COLLECTIONS', 'APPROVER')
  writeOffs() {
    return this.workout.listWriteOffs();
  }

  /** Demo control: the simulated time the collections rules use (null = real time). */
  @Get('clock')
  @Roles('COLLECTIONS', 'APPROVER')
  async clock() {
    const { now, simulatedAt } = await this.clockSvc.read();
    return { now: now.toISOString(), simulatedAt: simulatedAt?.toISOString() ?? null, demoControls: demoControlsEnabled() };
  }

  /** Only Collections, only with demo controls on (403 DEMO_CONTROL_DISABLED otherwise); each set and clear is logged. */
  @Put('clock')
  @Roles('COLLECTIONS')
  async setClock(@Body() dto: ClockDto, @CurrentUser() user: User) {
    await this.clockSvc.set(dto.at ? new Date(dto.at) : null, user);
    return this.clock();
  }

  @Get('accounts/:loanNo')
  @Roles('COLLECTIONS', 'APPROVER')
  detail(@Param('loanNo') no: string) {
    return this.cases.detail(loanNo(no));
  }

  @Post('accounts/:loanNo/calls')
  @HttpCode(200)
  @Roles('COLLECTIONS')
  logCall(@Param('loanNo') no: string, @Body() dto: CallDto, @CurrentUser() user: User) {
    return this.cases.logCall(loanNo(no), dto, user);
  }

  @Post('accounts/:loanNo/promises')
  @HttpCode(200)
  @Roles('COLLECTIONS')
  promise(@Param('loanNo') no: string, @Body() dto: PromiseDto, @CurrentUser() user: User) {
    return this.cases.recordPromise(loanNo(no), dto, user);
  }

  /** Stands in for the borrower app: records the borrower's restructuring request, marked as simulated. */
  @Post('accounts/:loanNo/restructure/request')
  @HttpCode(200)
  @Roles('COLLECTIONS')
  requestRestructure(@Param('loanNo') no: string, @Body() dto: RestructureRequestDto, @CurrentUser() user: User) {
    return this.workout.requestRestructure(loanNo(no), dto, user);
  }

  @Post('accounts/:loanNo/restructure/propose')
  @HttpCode(200)
  @Roles('COLLECTIONS')
  propose(@Param('loanNo') no: string, @Body() dto: ProposeDto, @CurrentUser() user: User) {
    return this.workout.proposeRestructure(loanNo(no), dto, user);
  }

  @Post('accounts/:loanNo/restructure/approve')
  @HttpCode(200)
  @Roles('APPROVER')
  approveRestructure(@Param('loanNo') no: string, @Body() dto: DecisionNoteDto, @CurrentUser() user: User) {
    return this.workout.approveRestructure(loanNo(no), dto, user);
  }

  @Post('accounts/:loanNo/restructure/reject')
  @HttpCode(200)
  @Roles('APPROVER')
  rejectRestructure(@Param('loanNo') no: string, @Body() dto: RejectDto, @CurrentUser() user: User) {
    return this.workout.rejectRestructure(loanNo(no), dto, user);
  }

  @Post('accounts/:loanNo/write-off/recommend')
  @HttpCode(200)
  @Roles('COLLECTIONS')
  recommendWriteOff(@Param('loanNo') no: string, @Body() dto: WriteOffDto, @CurrentUser() user: User) {
    return this.workout.recommendWriteOff(loanNo(no), dto, user);
  }

  @Post('accounts/:loanNo/write-off/approve')
  @HttpCode(200)
  @Roles('APPROVER')
  approveWriteOff(@Param('loanNo') no: string, @Body() dto: DecisionNoteDto, @CurrentUser() user: User) {
    return this.workout.approveWriteOff(loanNo(no), dto, user);
  }

  @Post('accounts/:loanNo/write-off/reject')
  @HttpCode(200)
  @Roles('APPROVER')
  rejectWriteOff(@Param('loanNo') no: string, @Body() dto: RejectDto, @CurrentUser() user: User) {
    return this.workout.rejectWriteOff(loanNo(no), dto, user);
  }

  @Post('accounts/:loanNo/recoveries')
  @HttpCode(200)
  @Roles('COLLECTIONS')
  recovery(@Param('loanNo') no: string, @Body() dto: RecoveryDto, @CurrentUser() user: User) {
    return this.workout.recordRecovery(loanNo(no), dto, user);
  }
}
