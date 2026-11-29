import { FakeKycAml } from './fake-kyc-aml';
import { SimulatorSettingsService } from './simulator-settings.service';

const settings = (mode: 'normal' | 'outage' | 'timeout') => ({ failIfOutage: async () => { if (mode === 'outage') throw new Error('outage'); return mode; } }) as unknown as SimulatorSettingsService;
const subject = (applicantRef: string) => ({ applicantRef, fullName: 'Synthetic Person', birthDate: '1990-01-01', bureauProfileKey: 'FULL_CLEAN' });

describe('simulated KYC and AML screening', () => {
  it('returns the canned result for a known applicant (Ramon Cruz: sanctions match)', async () => {
    expect(await new FakeKycAml(settings('normal')).screen(subject('CUST-004'))).toEqual({ provider: 'SIMULATED-KYC-AML', reference: 'SIMK-CUST-004', identityVerified: true, sanctionsMatch: true });
  });

  it('spec credit-decision "Applicant unknown to the screening service": identity not verified, no match', async () => {
    expect(await new FakeKycAml(settings('normal')).screen(subject('CUST-999'))).toMatchObject({ identityVerified: false, sanctionsMatch: false });
  });

  it('fails the call in timeout mode', async () => {
    await expect(new FakeKycAml(settings('timeout')).screen(subject('CUST-001'))).rejects.toMatchObject({ service: 'kyc_aml', kind: 'timeout' });
  });
});
