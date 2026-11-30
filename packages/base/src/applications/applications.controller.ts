import { Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles, Errors } from '@whitebank/core';
import { LOAN_OPS_ROLES } from '@whitebank/shared';
import { User } from '../auth/user.entity';
import { BookingService } from '../booking/booking.service';
import { DecisionService } from '../decision/decision.service';
import { APPLICATION_STATUSES, ApplicationStatus } from './application.entity';
import { ApplicationsService } from './applications.service';
import { ApprovalDto, CreateApplicationDto, InfoRequestDto, RecommendDto, ScanDto, UpdateApplicationDto } from './dto';
import { InfoRequestService } from './info-request.service';
import { ReviewService } from './review.service';

/** Longest search text `GET /applications?q=` accepts (spec case-list-search). */
export const SEARCH_MAX = 100;

@Controller('applications')
export class ApplicationsController {
  constructor(
    private readonly apps: ApplicationsService,
    private readonly decisions: DecisionService,
    private readonly review: ReviewService,
    private readonly booking: BookingService,
    private readonly info: InfoRequestService,
  ) {}

  @Get()
  list(@CurrentUser() user: User, @Query('status') status?: string, @Query('q') q?: string) {
    if (status && !APPLICATION_STATUSES.includes(status as ApplicationStatus)) throw Errors.validation([{ field: 'status', message: 'Unknown status' }]);
    // Spec case-list-search: blank means no search. The type check is defensive: if a query parser ever hands over an
    // array (a repeated `?q=`), it is refused instead of crashing on trim().
    if (q !== undefined && typeof q !== 'string') throw Errors.validation([{ field: 'q', message: 'Search text must be a single value' }]);
    const term = q?.trim() || undefined;
    if (term && term.length > SEARCH_MAX) throw Errors.validation([{ field: 'q', message: `Search text must be ${SEARCH_MAX} characters or fewer` }]);
    return this.apps.list(user, status as ApplicationStatus | undefined, term);
  }

  @Get(':id/documents/:docId')
  document(@Param('id', ParseUUIDPipe) id: string, @Param('docId', ParseUUIDPipe) docId: string, @CurrentUser() user: User) {
    return this.apps.document(id, docId, user);
  }

  @Get(':id')
  detail(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.apps.detail(id, user);
  }

  @Post()
  @Roles('BRANCH_OFFICER', 'LOAN_OFFICER')
  create(@Body() dto: CreateApplicationDto, @CurrentUser() user: User) {
    return this.apps.create(dto, user);
  }

  @Patch(':id')
  @Roles('BRANCH_OFFICER', 'LOAN_OFFICER')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateApplicationDto, @CurrentUser() user: User) {
    return this.apps.update(id, dto, user);
  }

  /** F3: scan the customer's government ID or payslip with OCR (simulated) on a draft. Returns the case detail. */
  @Post(':id/scan')
  @HttpCode(200)
  @Roles('BRANCH_OFFICER', 'LOAN_OFFICER')
  async scan(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ScanDto, @CurrentUser() user: User) {
    await this.apps.scan(id, dto.document, user);
    return this.apps.detail(id, user);
  }

  /** Submit, then run the automated decision immediately. */
  @Post(':id/submit')
  @HttpCode(200)
  @Roles('BRANCH_OFFICER', 'LOAN_OFFICER')
  async submit(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    await this.apps.submit(id, user);
    await this.decisions.run(id, user);
    return this.apps.detail(id, user);
  }

  /** Re-run the decision, e.g. after a bureau outage has cleared. Creates a new decision record. */
  @Post(':id/retry-decision')
  @HttpCode(200)
  @Roles('LOAN_OFFICER')
  async retryDecision(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    await this.decisions.run(id, user);
    return this.apps.detail(id, user);
  }

  /** F2: ask the borrower for documents; the case waits as INFO_REQUESTED. */
  @Post(':id/info-request')
  @HttpCode(200)
  @Roles('LOAN_OFFICER')
  async infoRequest(@Param('id', ParseUUIDPipe) id: string, @Body() dto: InfoRequestDto, @CurrentUser() user: User) {
    await this.info.request(id, dto.documents, dto.message, user);
    return this.apps.detail(id, user);
  }

  /** F2: simulates the borrower uploading the requested documents in the app (there is no borrower app in this release). */
  @Post(':id/simulate-borrower-upload')
  @HttpCode(200)
  @Roles('LOAN_OFFICER')
  async simulateUpload(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    await this.info.receive(id, user);
    return this.apps.detail(id, user);
  }

  @Post(':id/recommendation')
  @HttpCode(200)
  @Roles('LOAN_OFFICER')
  async recommend(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RecommendDto, @CurrentUser() user: User) {
    await this.review.recommend(id, dto, user);
    return this.apps.detail(id, user);
  }

  @Post(':id/approval')
  @HttpCode(200)
  @Roles('APPROVER')
  async approval(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ApprovalDto, @CurrentUser() user: User) {
    await this.review.decideApproval(id, dto, user);
    return this.apps.detail(id, user);
  }

  /** Disclosure figures for the approved offer (from core banking, simulated). */
  @Get(':id/offer-quote')
  offerQuote(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.review.offerQuote(id, user);
  }

  @Post(':id/acceptance')
  @HttpCode(200)
  @Roles('LOAN_OFFICER')
  async acceptance(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    await this.review.recordAcceptance(id, user);
    return this.apps.detail(id, user);
  }

  @Post(':id/booking/prepare')
  @HttpCode(200)
  @Roles(...LOAN_OPS_ROLES)
  async prepareBooking(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    await this.booking.prepare(id, user);
    return this.apps.detail(id, user);
  }

  /**
   * Requires header Idempotency-Key. Also used to retry a failed booking. Any loan ops user who did not prepare the
   * booking may confirm; BookingService refuses the maker with MAKER_CHECKER (PRD 4.1, one loan operations role).
   */
  @Post(':id/booking/confirm')
  @HttpCode(200)
  @Roles(...LOAN_OPS_ROLES)
  confirmBooking(@Param('id', ParseUUIDPipe) id: string, @Headers('idempotency-key') key: string | undefined, @CurrentUser() user: User) {
    return this.booking.confirm(id, user, key);
  }
}
