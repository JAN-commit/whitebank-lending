import { describe, expect, it } from 'vitest';
import { canOpen } from '@whitebank/ui/can';
import { navFor } from './nav';

const hrefs = (role: Parameters<typeof navFor>[0]) => navFor(role).flatMap((g) => g.items.map((i) => i.href));

/** Spec partner-intake "Intake screen": the sidebar part (the API refuses other roles with 403, see f4-intake e2e). */
describe('Intake link', () => {
  it('branch and loan officers get the Intake link', () => {
    for (const role of ['BRANCH_OFFICER', 'LOAN_OFFICER'] as const) {
      expect(hrefs(role)).toContain('/intake');
      expect(canOpen(role, '/intake')).toBe(true);
    }
  });
  it('Approver has no Intake link', () => {
    for (const role of ['APPROVER', 'LOAN_OPS', 'LOAN_OPS_SUPERVISOR'] as const) {
      expect(hrefs(role)).not.toContain('/intake');
      expect(canOpen(role, '/intake')).toBe(false);
    }
  });
});
