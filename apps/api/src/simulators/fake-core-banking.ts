import { HttpStatus, Injectable } from '@nestjs/common';
import { DomainError } from '@whitebank/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildAmortizingSchedule, buildSchedule } from '@whitebank/shared';
import { CoreBankingPort, CreateLoanRequest, CreateLoanResponse, ExternalServiceError, QuoteRequest, QuoteResponse } from '@whitebank/contracts';
import { SimCoreLoan } from './sim-records.entity';
import { SimulatorSettingsService } from './simulator-settings.service';

/**
 * SIMULATED core banking. Idempotent by idempotencyKey: a second call with the same key returns the loan it
 * already created. Modes: outage = fails before creating anything; timeout = creates the loan, then "loses"
 * the response, which is the hard case a safe retry must handle without creating a duplicate.
 */
@Injectable()
export class FakeCoreBanking implements CoreBankingPort {
  constructor(
    private readonly settings: SimulatorSettingsService,
    @InjectRepository(SimCoreLoan) private readonly loans: Repository<SimCoreLoan>,
  ) {}

  async quote(req: QuoteRequest): Promise<QuoteResponse> {
    const mode = await this.settings.failIfOutage('core_banking');
    if (mode === 'timeout') throw new ExternalServiceError('core_banking', 'timeout', 'Core banking took too long to calculate the offer (simulated timeout). Please try again.');
    const { totalInterestCentavos, rows } = schedule(req, '2000-01-01');
    return {
      principalCentavos: req.principalCentavos,
      totalInterestCentavos,
      totalRepayableCentavos: req.principalCentavos + totalInterestCentavos,
      regularInstallmentCentavos: rows[0].totalCentavos,
      lastInstallmentCentavos: rows[rows.length - 1].totalCentavos,
      tenorMonths: req.tenorMonths,
      rateBpMonthly: req.rateBpMonthly,
      ...(req.annualRateBp != null ? { annualRateBp: req.annualRateBp } : {}),
      effectiveRatePctMonthly: effectiveMonthlyRate(req.principalCentavos, rows.map((r) => r.totalCentavos)),
    };
  }

  async createLoan(req: CreateLoanRequest): Promise<CreateLoanResponse> {
    const mode = await this.settings.failIfOutage('core_banking');
    const existing = await this.loans.findOneBy({ idempotencyKey: req.idempotencyKey });
    if (existing) return { ...(existing.payload as Omit<CreateLoanResponse, 'alreadyExisted'>), alreadyExisted: true };

    const { totalInterestCentavos, rows } = schedule(req, req.bookingDate);
    const coreReference = `LN-SIM-${req.applicationRef.replace(/^APP-/, '')}`;
    const payload = { coreReference, totalInterestCentavos, schedule: rows };
    await this.loans.createQueryBuilder().insert().values({ idempotencyKey: req.idempotencyKey, coreReference, payload }).orIgnore().execute();
    const stored = await this.loans.findOneByOrFail({ idempotencyKey: req.idempotencyKey });

    if (mode === 'timeout') throw new ExternalServiceError('core_banking', 'timeout', 'Core banking took too long to respond after creating the loan (simulated timeout).');
    return { ...(stored.payload as Omit<CreateLoanResponse, 'alreadyExisted'>), alreadyExisted: false };
  }
}

/**
 * Add-on schedule (ADR-001 R3), or amortizing for secured loans (R3a). The method must match the rate given, and a
 * zero or negative rate is refused, so a missing rate can never book a 0% loan.
 */
function schedule(req: { principalCentavos: number; rateBpMonthly: number; tenorMonths: number; pricingMethod?: 'ADD_ON' | 'AMORTIZING'; annualRateBp?: number }, start: string) {
  if (req.pricingMethod === 'AMORTIZING') {
    if (req.annualRateBp == null || req.annualRateBp <= 0 || req.rateBpMonthly !== 0) {
      throw new DomainError(HttpStatus.BAD_REQUEST, 'PRICING_MISMATCH', 'The pricing method and the rate sent to core banking do not match.');
    }
    return buildAmortizingSchedule(req.principalCentavos, req.annualRateBp, req.tenorMonths, start);
  }
  if (req.annualRateBp != null || req.rateBpMonthly <= 0) {
    throw new DomainError(HttpStatus.BAD_REQUEST, 'PRICING_MISMATCH', 'The rate sent to core banking is missing or not positive.');
  }
  return buildSchedule(req.principalCentavos, req.rateBpMonthly, req.tenorMonths, start);
}

/**
 * Monthly IRR r such that principal = sum(installment_i / (1+r)^i), by bisection. Display only (disclosure);
 * never used for money amounts, which stay integer centavos.
 */
export function effectiveMonthlyRate(principal: number, installments: number[]): number {
  const pv = (r: number) => installments.reduce((s, c, i) => s + c / Math.pow(1 + r, i + 1), 0);
  let lo = 0;
  let hi = 1;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    if (pv(mid) > principal) lo = mid;
    else hi = mid;
  }
  return Math.round(((lo + hi) / 2) * 100 * 10_000) / 10_000;
}
