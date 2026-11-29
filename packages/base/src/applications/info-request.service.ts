import { Inject, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { User } from '../auth/user.entity';
import { Applicant } from '../catalog/applicant.entity';
import { Errors } from '@whitebank/core';
import { STATEMENT_ANALYSIS, StatementAnalysisPort } from '@whitebank/contracts';
import { Application } from './application.entity';
import { CaseService } from './case.service';
import { storeDocument } from '../documents/documents';
import { formatPhp } from '@whitebank/shared';

export const REQUESTABLE_DOCUMENTS = { BANK_STATEMENTS_3M: 'Bank statements, last 3 months', PAYSLIPS_2M: 'Payslips, last 2 months', CERTIFICATE_OF_EMPLOYMENT: 'Certificate of employment' } as const;
export type RequestableDocument = keyof typeof REQUESTABLE_DOCUMENTS;

/**
 * PRD F2 steps 3-5: the officer asks the borrower for documents (the case waits as INFO_REQUESTED, SLA paused);
 * the borrower uploads in the app (simulated here), statement analysis confirms income, and the case returns to review.
 */
@Injectable()
export class InfoRequestService {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly cases: CaseService,
    @Inject(STATEMENT_ANALYSIS) private readonly analysis: StatementAnalysisPort,
  ) {}

  async request(id: string, documents: RequestableDocument[], message: string, officer: User) {
    return this.ds.transaction(async (m) => {
      const app = await this.cases.lock(m, id);
      this.cases.requireStatus(app, ['REFERRED'], 'request information');
      const infoRequest = { documents, message, requestedAt: new Date().toISOString(), requestedById: officer.id, receivedAt: null };
      await this.cases.transition(m, app, 'INFO_REQUESTED', officer, 'INFO_REQUESTED', { documents: documents.map((d) => REQUESTABLE_DOCUMENTS[d]), message }, { infoRequest });
      await this.cases.log(m, app.id, 'SYSTEM', 'BORROWER_NOTIFIED', { kind: 'INFO_REQUEST', channel: 'WhiteBank app (simulated)', message: `Please upload: ${documents.map((d) => REQUESTABLE_DOCUMENTS[d]).join(', ')}. ${message}` });
    });
  }

  /** Simulated borrower upload: the documents arrive, statements are analysed, and the case goes back to review. */
  async receive(id: string, actor: User) {
    const pre = await this.ds.manager.findOne(Application, { where: { id }, relations: { applicant: true } });
    if (!pre) throw Errors.notFound('Application');
    this.cases.requireStatus(pre, ['INFO_REQUESTED'], 'receive documents');
    const wantsStatements = pre.infoRequest?.documents.includes('BANK_STATEMENTS_3M') ?? false;
    // Call the external service before taking the row lock; a failure leaves the case waiting, safe to retry.
    const result = wantsStatements ? await this.analysis.analyse({ applicantRef: (pre.applicant as Applicant).ref, months: 3 }) : null;
    return this.ds.transaction(async (m) => {
      const app = await this.cases.lock(m, id);
      this.cases.requireStatus(app, ['INFO_REQUESTED'], 'receive documents');
      const receivedAt = new Date().toISOString();
      const patch = {
        infoRequest: { ...app.infoRequest!, receivedAt },
        ...(result ? { statementAnalysis: { ...result, analysedAt: receivedAt } } : {}),
      };
      await this.cases.log(m, app.id, actor, 'DOCUMENTS_RECEIVED', { documents: app.infoRequest!.documents.map((d) => REQUESTABLE_DOCUMENTS[d as RequestableDocument] ?? d), via: 'Borrower upload in the app (simulated)' });
      for (const d of app.infoRequest!.documents) {
        const title = REQUESTABLE_DOCUMENTS[d as RequestableDocument] ?? d;
        const content = d === 'BANK_STATEMENTS_3M' && result
          ? `${title} (simulated upload)\nAverage salary: ${formatPhp(result.averageMonthlySalaryCentavos)} from ${result.salarySource}\nRecurring obligations: ${formatPhp(result.recurringObligationsCentavos)}`
          : `${title} (simulated upload)`;
        await storeDocument(m, { applicationId: app.id, kind: `${d}_${receivedAt}`, title, source: 'BORROWER_UPLOAD', content });
      }
      if (result) await this.cases.log(m, app.id, 'SYSTEM', 'STATEMENTS_ANALYSED', { provider: result.provider, averageMonthlySalaryCentavos: result.averageMonthlySalaryCentavos, recurringObligationsCentavos: result.recurringObligationsCentavos, flags: result.flags });
      return this.cases.transition(m, app, 'REFERRED', 'SYSTEM', 'RETURNED_TO_REVIEW', { reason: 'Requested documents received' }, patch);
    });
  }
}
