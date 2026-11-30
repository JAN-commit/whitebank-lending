import { Inject, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { DomainError, Errors } from '@whitebank/core';
import { OCR, OcrExtraction, OcrPort } from '@whitebank/contracts';
import { ApplicationsService } from '../applications/applications.service';
import { User } from '../auth/user.entity';
import { Applicant } from '../catalog/applicant.entity';
import { Product } from '../catalog/product.entity';
import { IntakeBatch, IntakeKind, IntakeRow } from './intake.entity';

/** Email bundle file types (spec partner-intake "Email bundle creates one draft"). */
export const EMAIL_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png', 'eml'];
/** Partner spreadsheet file types. */
export const SPREADSHEET_EXTENSIONS = ['xlsx', 'csv'];
/** Intake files cap, 10 MB (design D13). */
export const INTAKE_MAX_BYTES = 10 * 1024 * 1024;

/** One draft created from an intake file. */
export interface IntakeCreated { row: number; id: string; ref: string; applicantName: string; flags: string[] }
/** One row that did not become a draft; it never blocks the other rows. */
export interface IntakeRowError { row: number; message: string }
export interface IntakeResult { batchId: string; kind: IntakeKind; fileName: string; rows: number; created: IntakeCreated[]; rowErrors: IntakeRowError[] }

const extOf = (fileName: string) => (fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase() : '');

/**
 * F4 partner intake (PRD LND-INT-008): check the file, read it with OCR (simulated: a sample file name and a declared
 * size, real upload stays deferred), and open personal loan drafts through the normal create path, channel EMAIL_INTAKE.
 * Consents are never taken from a file: staff record them on the draft before submitting. Each batch and its rows are
 * kept in intake_batches and intake_rows.
 */
@Injectable()
export class IntakeService {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly apps: ApplicationsService,
    @Inject(OCR) private readonly ocr: OcrPort,
  ) {}

  /** Type and size, both reported at once, before OCR is called. */
  validateFile(fileName: string, sizeBytes: number, allowed: string[]) {
    const errors: { field: string; message: string }[] = [];
    const ext = extOf(fileName);
    if (!allowed.includes(ext)) {
      const list = allowed.map((x) => x.toUpperCase()).join(', ').replace(/, ([^,]*)$/, ' or $1');
      errors.push({ field: 'fileName', message: `${ext ? `${ext.toUpperCase()} files are` : 'This file type is'} not accepted here. Upload a ${list} file.` });
    }
    if (sizeBytes > INTAKE_MAX_BYTES) {
      errors.push({ field: 'sizeBytes', message: `This file is ${Math.round(sizeBytes / 1024 / 1024)} MB. Files must be 10 MB or smaller.` });
    }
    if (errors.length) throw Errors.validation(errors);
  }

  /** The sample files the simulated picker offers. Not a call to the provider. */
  samples() {
    return this.ocr.sampleFiles();
  }

  private async personalLoan() {
    return this.ds.manager.findOneByOrFail(Product, { code: 'PL' });
  }

  /** Creates one draft from an extraction. A domain error (duplicate, out of limits) is returned, not thrown. */
  private async draftFrom(x: OcrExtraction, applicant: Applicant, product: Product, file: { fileName: string; sizeBytes: number }, user: User): Promise<{ app: { id: string; ref: string } } | { error: string }> {
    try {
      const app = await this.apps.create(
        { applicantId: applicant.id, productId: product.id, requestedAmountCentavos: x.requestedAmountCentavos, requestedTenorMonths: x.requestedTenorMonths, purpose: x.purpose },
        user,
        { channel: 'EMAIL_INTAKE', intakeSource: { ...file, provider: x.provider, fields: x.fields, flags: x.flags, extractedAt: new Date().toISOString() } },
      );
      return { app };
    } catch (e) {
      if (!(e instanceof DomainError)) throw e;
      return { error: e.message };
    }
  }

  private async record(kind: IntakeKind, { fileName, sizeBytes }: { fileName: string; sizeBytes: number }, provider: string, user: User, rows: { row: number; applicantRef: string | null; created?: IntakeCreated; error?: string }[]): Promise<IntakeResult> {
    const created = rows.flatMap((r) => (r.created ? [r.created] : []));
    const rowErrors = rows.flatMap((r) => (r.error !== undefined ? [{ row: r.row, message: r.error }] : []));
    const batch = await this.ds.transaction(async (m) => {
      const b = await m.save(IntakeBatch, m.create(IntakeBatch, { kind, fileName, sizeBytes, provider, uploadedById: user.id, rowsRead: rows.length, draftsCreated: created.length, rowErrors: rowErrors.length }));
      if (rows.length) {
        await m.insert(IntakeRow, rows.map((r) => ({
          batchId: b.id, rowNo: r.row, applicantRef: r.applicantRef, status: r.created ? 'CREATED' as const : 'ERROR' as const,
          applicationId: r.created?.id ?? null, flags: r.created?.flags ?? [], error: r.error ?? null,
        })));
      }
      return b;
    });
    return { batchId: batch.id, kind, fileName, rows: rows.length, created, rowErrors };
  }

  /**
   * Partner spreadsheet (PRD F4): one draft per readable row. Each row is created on its own, so a row that matches no
   * customer or breaks the one-open-application rule is a row error that does not block the others. An OCR outage or
   * timeout fails before anything is created (503).
   */
  async spreadsheet(fileName: string, sizeBytes: number, user: User): Promise<IntakeResult> {
    this.validateFile(fileName, sizeBytes, SPREADSHEET_EXTENSIONS);
    const extracted = await this.ocr.extractRows({ fileName, sizeBytes });
    const product = await this.personalLoan();
    const rows: { row: number; applicantRef: string | null; created?: IntakeCreated; error?: string }[] = [];
    for (const x of extracted) {
      const applicant = await this.ds.manager.findOneBy(Applicant, { ref: x.applicantRef });
      if (!applicant) { rows.push({ row: x.row, applicantRef: x.applicantRef, error: 'This employee could not be matched to a customer record.' }); continue; }
      const r = await this.draftFrom(x, applicant, product, { fileName: `${fileName} (row ${x.row})`, sizeBytes }, user);
      rows.push('app' in r
        ? { row: x.row, applicantRef: x.applicantRef, created: { row: x.row, id: r.app.id, ref: r.app.ref, applicantName: applicant.fullName, flags: x.flags } }
        : { row: x.row, applicantRef: x.applicantRef, error: r.error });
    }
    return this.record('SPREADSHEET', { fileName, sizeBytes }, extracted[0]?.provider ?? 'unknown', user, rows);
  }

  /**
   * Emailed bundle (PRD F4): one draft with the extracted fields and flags. A sender that matches no customer is refused
   * with 400 and nothing is created; a duplicate open application is refused as on manual capture (409).
   */
  async email(fileName: string, sizeBytes: number, user: User): Promise<IntakeResult> {
    this.validateFile(fileName, sizeBytes, EMAIL_EXTENSIONS);
    const x = await this.ocr.extract({ fileName, sizeBytes });
    const applicant = await this.ds.manager.findOneBy(Applicant, { ref: x.applicantRef });
    if (!applicant) throw Errors.validation([{ field: 'fileName', message: 'The sender of this email could not be matched to a customer record. Capture the application manually instead.' }]);
    const app = await this.apps.create(
      { applicantId: applicant.id, productId: (await this.personalLoan()).id, requestedAmountCentavos: x.requestedAmountCentavos, requestedTenorMonths: x.requestedTenorMonths, purpose: x.purpose },
      user,
      { channel: 'EMAIL_INTAKE', intakeSource: { fileName, sizeBytes, provider: x.provider, fields: x.fields, flags: x.flags, extractedAt: new Date().toISOString() } },
    );
    return this.record('EMAIL', { fileName, sizeBytes }, x.provider, user, [{ row: 1, applicantRef: x.applicantRef, created: { row: 1, id: app.id, ref: app.ref, applicantName: applicant.fullName, flags: x.flags } }]);
  }
}
