import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicationsController } from './applications/applications.controller';
import { ApplicationsService } from './applications/applications.service';
import { CaseService } from './applications/case.service';
import { InfoRequestService } from './applications/info-request.service';
import { ReviewService } from './applications/review.service';
import { AuthController } from './auth/auth.controller';
import { BookingService } from './booking/booking.service';
import { CatalogController } from './catalog/catalog.controller';
import { BASE_ENTITIES } from './database/entities';
import { DecisionService } from './decision/decision.service';
import { DecisionsController } from './decision/decisions.controller';
import { HealthController } from './health/health.controller';
import { ReportsController } from './reports/reports.controller';
import { ReportsService } from './reports/reports.service';

/**
 * All lending feature modules. External systems are injected by the tokens in @whitebank/contracts; the app that
 * imports this module must provide them (apps/api binds them to the simulator fakes in a global SimulatorsModule).
 */
@Module({
  imports: [TypeOrmModule.forFeature(BASE_ENTITIES)],
  controllers: [HealthController, AuthController, CatalogController, ApplicationsController, DecisionsController, ReportsController],
  providers: [CaseService, ApplicationsService, DecisionService, ReviewService, BookingService, InfoRequestService, ReportsService],
  exports: [TypeOrmModule],
})
export class BaseModule {}
