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
import { CollateralController, PropertyCatalogController } from './collateral/collateral.controller';
import { CollateralService } from './collateral/collateral.service';
import { ComplianceController } from './compliance/compliance.controller';
import { ComplianceService } from './compliance/compliance.service';
import { CollectionsModule } from './collections/collections.module';
import { BASE_ENTITIES } from './database/entities';
import { DecisionService } from './decision/decision.service';
import { DecisionsController } from './decision/decisions.controller';
import { GovernanceController } from './governance/governance.controller';
import { GovernanceService } from './governance/governance.service';
import { HealthController } from './health/health.controller';
import { IntakeController } from './intake/intake.controller';
import { IntakeService } from './intake/intake.service';
import { ReportsController } from './reports/reports.controller';
import { ReportsService } from './reports/reports.service';

/**
 * All lending feature modules. External systems are injected by the tokens in @whitebank/contracts; the app that
 * imports this module must provide them (apps/api binds them to the simulator fakes in a global SimulatorsModule).
 */
@Module({
  imports: [TypeOrmModule.forFeature(BASE_ENTITIES), CollectionsModule],
  controllers: [HealthController, AuthController, CatalogController, ApplicationsController, DecisionsController,
    ComplianceController, GovernanceController, IntakeController, ReportsController, CollateralController, PropertyCatalogController],
  providers: [CaseService, ApplicationsService, DecisionService, ReviewService, BookingService, InfoRequestService,
    ComplianceService, GovernanceService, IntakeService, ReportsService, CollateralService],
  exports: [TypeOrmModule],
})
export class BaseModule {}
