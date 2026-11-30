import type { Repository } from 'typeorm';
import { pesos } from '@whitebank/shared';
import { FakeAppraisal } from './fake-appraisal';
import { FakeCoreBanking } from './fake-core-banking';
import { FakeCoreServicing, restructuredInstallments } from './fake-core-servicing';
import { FakeDelinquencyFeed } from './fake-delinquency-feed';
import { FakeKycAml } from './fake-kyc-aml';
import { FakeOcr } from './fake-ocr';
import { SimCoreLoan, SimCoreServicing } from './sim-records.entity';
import { SIMULATED_SERVICES } from './simulator-setting.entity';
import { SimulatorSettingsService } from './simulator-settings.service';

type Mode = 'normal' | 'outage' | 'timeout';
/** The real toggle check without a database: outage throws, the mode is returned otherwise. */
const settings = (mode: Mode) => {
  const s = Object.create(SimulatorSettingsService.prototype) as SimulatorSettingsService;
  s.modeOf = async () => mode;
  return s;
};
/** In-memory stand-in for the simulated core's servicing table (insert-or-ignore by key, find by key). */
function servicingRepo() {
  const rows = new Map<string, SimCoreServicing>();
  return {
    rows,
    repo: {
      find: async () => [...rows.values()],
      findOneBy: async ({ idempotencyKey }: { idempotencyKey: string }) => rows.get(idempotencyKey) ?? null,
      findOneByOrFail: async ({ idempotencyKey }: { idempotencyKey: string }) => rows.get(idempotencyKey)!,
      createQueryBuilder: () => ({
        insert: () => ({ values: (v: SimCoreServicing) => ({ orIgnore: () => ({ execute: async () => { if (!rows.has(v.idempotencyKey)) rows.set(v.idempotencyKey, v); } }) }) }),
      }),
    } as unknown as Repository<SimCoreServicing>,
  };
}
const down = (service: string, kind: 'outage' | 'timeout') => ({ service, kind });

describe('simulated services of the restored flows (design D5)', () => {
  it('every new service has a normal|outage|timeout toggle', () => {
    for (const s of ['ocr', 'appraisal', 'delinquency_feed', 'core_servicing']) expect(SIMULATED_SERVICES).toContain(s);
  });

  describe('OCR (F3, F4)', () => {
    it('reads Liza Navarro\'s payslip as PHP 64,000 and an unreadable payslip as no income', async () => {
      const ocr = new FakeOcr(settings('normal'));
      expect((await ocr.scan({ applicantRef: 'CUST-008', document: 'PAYSLIP' })).incomeCentavos).toBe(pesos(64_000));
      expect((await ocr.scan({ applicantRef: 'CUST-002', document: 'PAYSLIP' })).incomeCentavos).toBeNull();
      const id = await ocr.scan({ applicantRef: 'CUST-008', document: 'GOVERNMENT_ID' });
      expect(id.fields.map((f) => f.name)).toEqual(['Full name', 'Birth date', 'ID number']);
      expect(id.fields[2].value).toContain('****');
    });

    it('reads the Cordillera Foods spreadsheet as three rows, Ana Dizon\'s flagged', async () => {
      const rows = await new FakeOcr(settings('normal')).extractRows({ fileName: 'cordillera-foods-hr-loan-requests-nov2026.xlsx', sizeBytes: 46_210 });
      expect(rows.map((r) => r.applicantRef)).toEqual(['CUST-012', 'CUST-013', 'CUST-015']);
      expect(rows[2].flags).toEqual(['Government ID number missing']);
    });

    it('reads Paulo Esguerra\'s email with its two flags, and an unmatched sender as an unknown customer', async () => {
      const ocr = new FakeOcr(settings('normal'));
      expect(await ocr.extract({ fileName: 'paulo.esguerra-application.eml', sizeBytes: 2_831_155 })).toMatchObject({ applicantRef: 'CUST-011', flags: ['Tenor read at 71% confidence', 'Consent form missing'] });
      expect((await ocr.extract({ fileName: 'unmatched-sender-loan-request.eml', sizeBytes: 1 })).applicantRef).toBe('CUST-999');
    });

    it('fails every read in outage and timeout mode', async () => {
      await expect(new FakeOcr(settings('outage')).scan({ applicantRef: 'CUST-008', document: 'PAYSLIP' })).rejects.toMatchObject(down('ocr', 'outage'));
      await expect(new FakeOcr(settings('timeout')).extractRows({ fileName: 'cordillera-foods-hr-loan-requests-nov2026.xlsx', sizeBytes: 1 })).rejects.toMatchObject(down('ocr', 'timeout'));
      await expect(new FakeOcr(settings('outage')).extract({ fileName: 'paulo.esguerra-application.eml', sizeBytes: 1 })).rejects.toMatchObject(down('ocr', 'outage'));
    });
  });

  describe('appraisal (F5)', () => {
    it('values Carlo Mendoza\'s condo at PHP 5,600,000 and hides the value in the picker list', async () => {
      const a = new FakeAppraisal(settings('normal'));
      expect(await a.appraise({ collateralRef: 'COL-211', titleNo: 'TCT No. 004-2019-018842' })).toMatchObject({ valueCentavos: pesos(5_600_000), reference: 'APR-SIM-COL-211' });
      expect(a.sampleProperties()[0]).not.toHaveProperty('valueCentavos');
    });

    it('fails in outage and timeout mode', async () => {
      await expect(new FakeAppraisal(settings('outage')).appraise({ collateralRef: 'COL-211', titleNo: 'TCT No. 004-2019-018842' })).rejects.toMatchObject(down('appraisal', 'outage'));
      await expect(new FakeAppraisal(settings('timeout')).appraise({ collateralRef: 'COL-211', titleNo: 'TCT No. 004-2019-018842' })).rejects.toMatchObject(down('appraisal', 'timeout'));
    });
  });

  describe('delinquency feed (F7)', () => {
    it('reports the seeded book with dates relative to the feed day, minus loans core already serviced', async () => {
      const { repo, rows } = servicingRepo();
      const feed = await new FakeDelinquencyFeed(settings('normal'), repo).fetchDaily('2026-12-01');
      expect(feed.feedRef).toBe('DLQ-20261201');
      const teresa = feed.loans.find((l) => l.loanNo === 'LN-2025-0387')!;
      expect(teresa).toMatchObject({ daysPastDue: 34, outstandingCentavos: pesos(74_210) });
      expect(teresa.history[0].at).toBe('2026-11-28T10:10:00+08:00');
      expect(feed.loans.find((l) => l.loanNo === 'LN-2024-0918')).toMatchObject({ daysPastDue: 102, outstandingCentavos: pesos(186_500) });
      rows.set('k', { idempotencyKey: 'k', kind: 'WRITE_OFF', loanNo: 'LN-2024-0874' } as SimCoreServicing);
      expect((await new FakeDelinquencyFeed(settings('normal'), repo).fetchDaily('2026-12-01')).loans.map((l) => l.loanNo)).not.toContain('LN-2024-0874');
    });

    it('fails in outage and timeout mode', async () => {
      await expect(new FakeDelinquencyFeed(settings('outage'), servicingRepo().repo).fetchDaily('2026-12-01')).rejects.toMatchObject(down('delinquency_feed', 'outage'));
      await expect(new FakeDelinquencyFeed(settings('timeout'), servicingRepo().repo).fetchDaily('2026-12-01')).rejects.toMatchObject(down('delinquency_feed', 'timeout'));
    });
  });

  describe('core servicing (F7)', () => {
    const restructure = { idempotencyKey: 'RS-1', loanNo: 'LN-2024-0791', outstandingCentavos: pesos(312_400), newTenorMonths: 24, holidayMonths: 1, startDate: '2026-12-01' };

    it('books a restructure once; the same key replays it', async () => {
      const { repo, rows } = servicingRepo();
      const core = new FakeCoreServicing(settings('normal'), repo);
      const first = await core.bookRestructure(restructure);
      expect(first).toMatchObject({ coreReference: 'SIM-RS-1', firstDueDate: '2027-02-01', alreadyExisted: false });
      expect(first.regularInstallmentCentavos * 23 + first.lastInstallmentCentavos).toBe(pesos(312_400));
      expect(await core.bookRestructure(restructure)).toMatchObject({ coreReference: 'SIM-RS-1', alreadyExisted: true });
      expect(rows.size).toBe(1);
    });

    it('timeout books and loses the response; the retry recovers the same booking', async () => {
      const { repo, rows } = servicingRepo();
      await expect(new FakeCoreServicing(settings('timeout'), repo).bookWriteOff({ idempotencyKey: 'WO-1', loanNo: 'LN-2024-0874', amountCentavos: pesos(46_300) })).rejects.toMatchObject(down('core_servicing', 'timeout'));
      expect(await new FakeCoreServicing(settings('normal'), repo).bookWriteOff({ idempotencyKey: 'WO-1', loanNo: 'LN-2024-0874', amountCentavos: pesos(46_300) })).toEqual({ coreReference: 'SIM-WO-1', alreadyExisted: true });
      expect(rows.size).toBe(1);
    });

    it('outage fails before anything is booked', async () => {
      const { repo, rows } = servicingRepo();
      await expect(new FakeCoreServicing(settings('outage'), repo).bookRestructure(restructure)).rejects.toMatchObject(down('core_servicing', 'outage'));
      expect(rows.size).toBe(0);
    });

    it('re-spreads the balance with no new interest, summing exactly', () => {
      expect(restructuredInstallments(100, 3)).toEqual({ regularCentavos: 33, lastCentavos: 34 });
    });
  });

  describe('AML export on the KYC and AML service (F6, design D4)', () => {
    const esc = { escalationId: '3f2a9c1e-0000-4000-8000-000000000001', applicationRef: 'APP-1001', matchSummary: 'KO_SANCTIONS', note: 'Reviewed, true match' };

    it('returns a reference derived from the escalation, the same on a retry', async () => {
      const kyc = new FakeKycAml(settings('normal'));
      const a = await kyc.exportEscalation(esc);
      expect(a.reference).toBe('AML-SIM-3F2A9C1E');
      expect(await kyc.exportEscalation(esc)).toEqual(a);
    });

    it('shares the kyc_aml toggle: outage and timeout fail the export', async () => {
      await expect(new FakeKycAml(settings('outage')).exportEscalation(esc)).rejects.toMatchObject(down('kyc_aml', 'outage'));
      await expect(new FakeKycAml(settings('timeout')).exportEscalation(esc)).rejects.toMatchObject(down('kyc_aml', 'timeout'));
    });
  });

  describe('core banking amortizing quote (F5, ADR-001 R3a)', () => {
    const core = new FakeCoreBanking(settings('normal'), {} as Repository<SimCoreLoan>);

    it('quotes PHP 4,500,000 over 180 months at 800 basis points a year with the amortizing installment', async () => {
      const q = await core.quote({ principalCentavos: pesos(4_500_000), rateBpMonthly: 0, tenorMonths: 180, pricingMethod: 'AMORTIZING', annualRateBp: 800 });
      expect(q).toMatchObject({ regularInstallmentCentavos: 4_300_435, annualRateBp: 800 });
    });

    it('refuses a method that does not match the rate', async () => {
      await expect(core.quote({ principalCentavos: pesos(4_500_000), rateBpMonthly: 0, tenorMonths: 180, pricingMethod: 'AMORTIZING' })).rejects.toMatchObject({ code: 'PRICING_MISMATCH' });
      await expect(core.quote({ principalCentavos: pesos(150_000), rateBpMonthly: 120, tenorMonths: 24, annualRateBp: 800 })).rejects.toMatchObject({ code: 'PRICING_MISMATCH' });
    });
  });
});
