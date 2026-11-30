import { HttpStatus, Injectable } from '@nestjs/common';
import { DomainError } from '@whitebank/core';
import { formatPhp } from '@whitebank/shared';
import { OCR_EMAIL_BUNDLES, OCR_SAMPLE_FILES, OCR_SPREADSHEET_ROWS, SEED_APPLICANTS } from '@whitebank/fixtures';
import { ExternalServiceError, OcrDocument, OcrExtraction, OcrPort, ScanRequest, ScanResult } from '@whitebank/contracts';
import { SimulatorSettingsService } from './simulator-settings.service';

const PROVIDER = 'SIMULATED-OCR';

/**
 * SIMULATED OCR (PRD F3 branch scan, F4 partner intake). Returns canned extractions for the sample files in
 * packages/fixtures and reads a seeded customer's ID or payslip. Outage and timeout both fail the call before anything
 * is read, so the caller records nothing.
 */
@Injectable()
export class FakeOcr implements OcrPort {
  constructor(private readonly settings: SimulatorSettingsService) {}

  sampleFiles() {
    return OCR_SAMPLE_FILES;
  }

  private async failIfDown() {
    const mode = await this.settings.failIfOutage('ocr');
    if (mode === 'timeout') throw new ExternalServiceError('ocr', 'timeout', 'The document reader took too long to respond (simulated timeout). Please try again.');
  }

  /** ID: name, birth date and a masked ID number. Payslip: employer and monthly income (the customer's verified income; null = unreadable). */
  async scan(req: ScanRequest): Promise<ScanResult> {
    await this.failIfDown();
    const a = SEED_APPLICANTS.find((x) => x.ref === req.applicantRef);
    if (!a) throw new DomainError(HttpStatus.UNPROCESSABLE_ENTITY, 'OCR_UNREADABLE', 'The document could not be read. Capture the details manually instead.');
    if (req.document === 'GOVERNMENT_ID') {
      return { provider: PROVIDER, incomeCentavos: null, fields: [{ name: 'Full name', value: a.fullName }, { name: 'Birth date', value: a.birthDate }, { name: 'ID number', value: `PSN-****-****-${a.ref.slice(-3).padStart(4, '0')}` }] };
    }
    const income = a.verifiedMonthlyIncomeCentavos;
    return { provider: PROVIDER, incomeCentavos: income, fields: [{ name: 'Employer', value: a.employer }, { name: 'Monthly income', value: income === null ? 'Not readable' : formatPhp(income) }] };
  }

  async extractRows(doc: OcrDocument): Promise<(OcrExtraction & { row: number })[]> {
    await this.failIfDown();
    const rows = OCR_SPREADSHEET_ROWS[doc.fileName];
    if (!rows) throw new DomainError(HttpStatus.UNPROCESSABLE_ENTITY, 'OCR_UNREADABLE', 'No application rows could be read from this spreadsheet. Check that it uses the partner template.');
    return rows.map((r) => ({ provider: PROVIDER, ...structuredClone(r) }));
  }

  async extract(doc: OcrDocument): Promise<OcrExtraction> {
    await this.failIfDown();
    const bundle = OCR_EMAIL_BUNDLES[doc.fileName];
    if (!bundle) throw new DomainError(HttpStatus.UNPROCESSABLE_ENTITY, 'OCR_UNREADABLE', 'No loan application details could be read from this file. Capture the application manually instead.');
    return { provider: PROVIDER, ...structuredClone(bundle) };
  }
}
