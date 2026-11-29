import { DomainError } from '@whitebank/core';
import { DataSource } from 'typeorm';
import { User } from '../auth/user.entity';
import { CaseService } from './case.service';
import { ReviewService } from './review.service';

/**
 * Override maker-checker (Program Mechanics: "the user who prepares a consequential action (an override or a booking)
 * cannot also approve it"). Through the API the role split already stops this (only loan officers recommend, only
 * approvers approve), so the service-level check is tested here directly: it is the second line if a role
 * configuration ever lets one user do both.
 */
describe('ReviewService.decideApproval maker-checker', () => {
  const recommender = { id: 'user-1', authorityLimitCentavos: 100_000_000 } as User;
  const otherApprover = { id: 'user-2', authorityLimitCentavos: 100_000_000 } as User;

  function setup() {
    const rec = { id: 'rec-1', officerId: recommender.id, action: 'COUNTER_OFFER', amountCentavos: 12_000_000, tenorMonths: 36, decisionRecordId: 'dr-1', isOverride: true };
    const m = {
      findOneOrFail: jest.fn().mockResolvedValue(rec),
      findOneByOrFail: jest.fn().mockResolvedValue({ id: 'dr-1', result: { rateBpMonthly: 160 } }),
      create: jest.fn((_entity: unknown, data: object) => data),
      save: jest.fn(async (_entity: unknown, data: object) => data),
    };
    const ds = { transaction: jest.fn((cb: (mgr: typeof m) => unknown) => cb(m)) } as unknown as DataSource;
    const cases = {
      lock: jest.fn().mockResolvedValue({ id: 'app-1', status: 'RECOMMENDED' }),
      requireStatus: jest.fn(),
      transition: jest.fn().mockResolvedValue({ id: 'app-1', status: 'APPROVED' }),
      log: jest.fn(),
    } as unknown as CaseService;
    const service = new ReviewService(ds, cases, {} as never, {} as never);
    return { service, m, cases };
  }

  it('refuses an approval by the user who made the recommendation (override), with 403 MAKER_CHECKER and nothing saved', async () => {
    const { service, m, cases } = setup();
    const err = await service.decideApproval('app-1', { action: 'APPROVE' } as never, recommender).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DomainError);
    expect((err as DomainError).code).toBe('MAKER_CHECKER');
    expect((err as DomainError).status).toBe(403);
    expect(m.save).not.toHaveBeenCalled();
    expect(cases.transition).not.toHaveBeenCalled();
  });

  it('also refuses a decline or return by the recommender', async () => {
    const { service } = setup();
    for (const action of ['DECLINE', 'RETURN']) {
      const err = await service.decideApproval('app-1', { action, note: 'Not my call to make' } as never, recommender).catch((e: unknown) => e);
      expect((err as DomainError).code).toBe('MAKER_CHECKER');
    }
  });

  it('lets a different approver within authority approve the same recommendation', async () => {
    const { service, cases } = setup();
    await service.decideApproval('app-1', { action: 'APPROVE' } as never, otherApprover);
    expect(cases.transition).toHaveBeenCalledWith(expect.anything(), expect.anything(), 'APPROVED', otherApprover, 'APPROVED', expect.anything(), expect.objectContaining({ approvedAmountCentavos: 12_000_000 }));
  });
});
