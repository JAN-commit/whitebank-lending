import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FakeCoreBanking } from './fake-core-banking';
import { FakeCreditBureau } from './fake-credit-bureau';
import { FakeDisbursement } from './fake-disbursement';
import { FakeESignature } from './fake-e-signature';
import { FakeKycAml } from './fake-kyc-aml';
import { FakeStatementAnalysis } from './fake-statement-analysis';
import { CORE_BANKING, CREDIT_BUREAU, DISBURSEMENT, E_SIGNATURE, KYC_AML, STATEMENT_ANALYSIS } from '@whitebank/contracts';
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
  ],
  exports: [CREDIT_BUREAU, KYC_AML, CORE_BANKING, DISBURSEMENT, E_SIGNATURE, STATEMENT_ANALYSIS, SimulatorSettingsService],
})
export class SimulatorsModule {}
