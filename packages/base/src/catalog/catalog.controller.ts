import { Controller, Get, Inject, Query } from '@nestjs/common';
import { Roles } from '@whitebank/core';
import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';
import { ACTIVE_RULE_SET } from '@whitebank/decision';
import { CORE_BANKING, CoreBankingPort } from '@whitebank/contracts';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Applicant } from './applicant.entity';
import { Product } from './product.entity';
import { OVERRIDE_REASON_CODES } from '../applications/dto';

class QuoteQuery {
  @Type(() => Number) @IsInt() @Min(1) @Max(1_000_000_000_00) amountCentavos: number;
  @Type(() => Number) @IsInt() @Min(1) @Max(600) tenorMonths: number;
}

@Controller('catalog')
export class CatalogController {
  constructor(
    @Inject(CORE_BANKING) private readonly core: CoreBankingPort,
    @InjectRepository(Applicant) private readonly applicants: Repository<Applicant>,
    @InjectRepository(Product) private readonly products: Repository<Product>,
  ) {}

  /** Customer records carry income, obligations and birth date: only the roles that capture applications read them. */
  @Get('applicants')
  @Roles('BRANCH_OFFICER', 'LOAN_OFFICER')
  async listApplicants() {
    // The seeded demo hint names the expected credit outcome; it is test data and never leaves the API.
    const rows = await this.applicants.find({ order: { ref: 'ASC' } });
    return rows.map(({ demoHint: _hint, ...customer }) => customer);
  }

  @Get('products')
  listProducts() {
    return this.products.find({ order: { code: 'DESC' } });
  }

  /** Loan calculator on the capture form: core's figures at grade C pricing (the most conservative rate). */
  @Get('quote')
  @Roles('BRANCH_OFFICER', 'LOAN_OFFICER')
  quote(@Query() q: QuoteQuery) {
    return this.core.quote({ principalCentavos: q.amountCentavos, rateBpMonthly: ACTIVE_RULE_SET.rateBpByGrade.C, tenorMonths: q.tenorMonths });
  }

  @Get('override-reasons')
  overrideReasons() {
    return OVERRIDE_REASON_CODES;
  }
}
