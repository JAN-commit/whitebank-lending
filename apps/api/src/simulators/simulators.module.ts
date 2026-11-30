import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FakeCoreBanking } from './fake-core-banking';
import { FakeCreditBureau } from './fake-credit-bureau';
import { FakeDisbursement } from './fake-disbursement';
import { FakeESignature } from './fake-e-signature';
import { FakeKycAml } from './fake-kyc-aml';
import { FakeStatementAnalysis } from './fake-statement-analysis';
import { FakeAppraisal } from './fake-appraisal';
import { FakeCoreServicing } from './fake-core-servicing';
import { FakeDelinquencyFeed } from './fake-delinquency-feed';
import { FakeOcr } from './fake-ocr';
import { APPRAISAL, CORE_BANKING, CORE_SERVICING, CREDIT_BUREAU, DELINQUENCY_FEED, DISBURSEMENT, E_SIGNATURE, KYC_AML, OCR, STATEMENT_ANALYSIS } from '@whitebank/contracts';
import { SIM_ENTITIES } from './sim-entities';
import { SimulatorSettingsService } from './simulator-settings.service';
import { SimulatorsController } from './simulators.controller';

/**
 * Binds each port to its simulated adapter. A real provider would replace only the useClass here.
 * Global so the feature modules in @whitebank/base get the ports without importing an app module.
 */
@Global()
@Module({
  imports: [TypeOrmModule.forFeature(SIM_ENTITIES)],
  controllers: [SimulatorsController],
  providers: [
    SimulatorSettingsService,
    { provide: CREDIT_BUREAU, useClass: FakeCreditBureau },
    { provide: KYC_AML, useClass: FakeKycAml },
    { provide: CORE_BANKING, useClass: FakeCoreBanking },
    { provide: DISBURSEMENT, useClass: FakeDisbursement },
    { provide: E_SIGNATURE, useClass: FakeESignature },
    { provide: STATEMENT_ANALYSIS, useClass: FakeStatementAnalysis },
    { provide: OCR, useClass: FakeOcr },
    { provide: APPRAISAL, useClass: FakeAppraisal },
    { provide: DELINQUENCY_FEED, useClass: FakeDelinquencyFeed },
    { provide: CORE_SERVICING, useClass: FakeCoreServicing },
  ],
  exports: [CREDIT_BUREAU, KYC_AML, CORE_BANKING, DISBURSEMENT, E_SIGNATURE, STATEMENT_ANALYSIS, OCR, APPRAISAL, DELINQUENCY_FEED, CORE_SERVICING, SimulatorSettingsService],
})
export class SimulatorsModule {}
