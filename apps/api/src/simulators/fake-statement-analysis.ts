import { Injectable } from '@nestjs/common';
import { SEED_APPLICANTS } from '@whitebank/fixtures';
import { ExternalServiceError, StatementAnalysisPort } from '@whitebank/contracts';
import { SimulatorSettingsService } from './simulator-settings.service';

/**
 * SIMULATED bank statement analysis. Salary = the customer's verified income if known, else declared (the
 * statements confirm what the payslip says); obligations = the seeded monthly obligations.
 */
@Injectable()
export class FakeStatementAnalysis implements StatementAnalysisPort {
  constructor(private readonly settings: SimulatorSettingsService) {}

  async analyse(req: { applicantRef: string; months: number }) {
    const mode = await this.settings.failIfOutage('statement_analysis');
    if (mode === 'timeout') throw new ExternalServiceError('statement_analysis', 'timeout', 'The bank statement analysis service took too long to respond (simulated timeout). Please try again.');
    const a = SEED_APPLICANTS.find((x) => x.ref === req.applicantRef);
    const salary = a ? a.verifiedMonthlyIncomeCentavos ?? a.declaredMonthlyIncomeCentavos : 0;
    return {
      provider: 'SIMULATED-STATEMENTS',
      months: req.months,
      averageMonthlySalaryCentavos: salary,
      salarySource: a ? `Payroll credit from ${a.employer}` : 'Unknown',
      recurringObligationsCentavos: a?.monthlyObligationsCentavos ?? 0,
      bouncedPayments: 0,
      flags: a && a.verifiedMonthlyIncomeCentavos !== null && a.verifiedMonthlyIncomeCentavos !== a.declaredMonthlyIncomeCentavos ? ['Salary matches the payslip, not the declared figure'] : [],
    };
  }
}
