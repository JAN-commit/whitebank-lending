import { Body, Controller, Get, Post } from '@nestjs/common';
import { IsInt, IsString, Length, Min } from 'class-validator';
import { CurrentUser, Roles } from '@whitebank/core';
import { User } from '../auth/user.entity';
import { IntakeService } from './intake.service';

/** A simulated upload: a sample file name and its declared size (real upload stays deferred). */
class IntakeFileDto {
  @IsString() @Length(1, 200) fileName: string;
  @IsInt() @Min(1) sizeBytes: number;
}

/** F4 partner intake (spec partner-intake). Branch and loan officers only; the guard refuses every other role with 403. */
@Controller('intake')
export class IntakeController {
  constructor(private readonly intake: IntakeService) {}

  /** Sample files for the simulated upload picker. */
  @Get('samples')
  @Roles('BRANCH_OFFICER', 'LOAN_OFFICER')
  samples() {
    return this.intake.samples();
  }

  /** A partner spreadsheet: one draft per row, row errors listed. */
  @Post('spreadsheet')
  @Roles('BRANCH_OFFICER', 'LOAN_OFFICER')
  spreadsheet(@Body() dto: IntakeFileDto, @CurrentUser() user: User) {
    return this.intake.spreadsheet(dto.fileName, dto.sizeBytes, user);
  }

  /** An emailed application bundle: one draft. */
  @Post('email')
  @Roles('BRANCH_OFFICER', 'LOAN_OFFICER')
  email(@Body() dto: IntakeFileDto, @CurrentUser() user: User) {
    return this.intake.email(dto.fileName, dto.sizeBytes, user);
  }
}
