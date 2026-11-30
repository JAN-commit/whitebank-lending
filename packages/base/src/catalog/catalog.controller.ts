import { Controller, Get, Inject, Query } from '@nestjs/common';
import { Roles } from '@whitebank/core';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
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
  /** F5: the product to quote (default the personal loan); an amortizing product is quoted at its annual rate. */
  @IsOptional() @IsString() @MaxLength(20) productCode?: string;
}

@Controller('catalog')
export class CatalogController {
  constructor(
    @Inject(CORE_BANKING) private readonly core: CoreBankingPort,
    @InjectRepository(Applicant) private readonly applicants: Repository<Applicant>,
    @InjectRepository(Product) private readonly products: Repository<Product>,
  ) {}

  /**
   * Customer records carry income, obligations and birth date: only the roles that capture applications read them.
   * The seeded demo hint (planned outcome and request) is selected here only (change restore-demo-shortcuts); the
   * entity keeps it `select: false`, so the case list and case detail never carry it.
   */
  @Get('applicants')
  @Roles('BRANCH_OFFICER', 'LOAN_OFFICER')
  listApplicants() {
    return this.applicants.createQueryBuilder('a').addSelect('a.demoHint').orderBy('a.ref', 'ASC').getMany();
  }

  /** Each product carries the grade C rate the capture quote uses, so the form's fallback estimate has no rate of its own. */
  @Get('products')
  async listProducts() {
    const products = await this.products.find({ order: { code: 'DESC' } });
    // An amortizing (home loan) product has its own annual rate and no add-on estimate.
    return products.map((p) => ({ ...p, indicativeRateBpMonthly: p.pricingMethod === 'AMORTIZING' ? undefined : ACTIVE_RULE_SET.rateBpByGrade.C }));
  }

  /** Loan calculator on the capture form: core's figures at grade C pricing (the most conservative rate). */
  @Get('quote')
  @Roles('BRANCH_OFFICER', 'LOAN_OFFICER')
  async quote(@Query() q: QuoteQuery) {
    const product = q.productCode ? await this.products.findOneBy({ code: q.productCode }) : null;
    if (product?.pricingMethod === 'AMORTIZING' && product.annualRateBp != null) {
      return this.core.quote({ principalCentavos: q.amountCentavos, rateBpMonthly: 0, tenorMonths: q.tenorMonths, pricingMethod: 'AMORTIZING', annualRateBp: product.annualRateBp });
    }
    return this.core.quote({ principalCentavos: q.amountCentavos, rateBpMonthly: ACTIVE_RULE_SET.rateBpByGrade.C, tenorMonths: q.tenorMonths });
  }

  @Get('override-reasons')
  overrideReasons() {
    return OVERRIDE_REASON_CODES;
  }
}
