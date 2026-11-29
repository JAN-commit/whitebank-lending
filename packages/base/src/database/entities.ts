import { Approval } from '../applications/approval.entity';
import { Application } from '../applications/application.entity';
import { CaseActivity } from '../applications/case-activity.entity';
import { Recommendation } from '../applications/recommendation.entity';
import { User } from '../auth/user.entity';
import { Booking } from '../booking/booking.entity';
import { Disbursement } from '../booking/disbursement.entity';
import { IdempotencyKey } from '../booking/idempotency-key.entity';
import { LoanAccount } from '../booking/loan-account.entity';
import { ScheduleRowEntity } from '../booking/schedule-row.entity';
import { Applicant } from '../catalog/applicant.entity';
import { Product } from '../catalog/product.entity';
import { CaseDocument } from '../documents/case-document.entity';
import { DecisionRecord } from '../decision/decision-record.entity';
import { RuleSet } from '../decision/rule-set.entity';

/** Entities owned by the feature modules. The simulator fakes' own tables are added in apps/api. */
export const BASE_ENTITIES = [
  User, Applicant, Product, RuleSet, Application, DecisionRecord, CaseActivity, Recommendation, Approval,
  Booking, LoanAccount, ScheduleRowEntity, Disbursement, IdempotencyKey,
  CaseDocument,
];
