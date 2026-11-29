import { BOOKING_CHECKER_ROLE } from '@whitebank/ui/roles';
import type { Role } from '@whitebank/ui/types';

export type ConfirmBlock = { kind: 'maker' | 'not-supervisor'; message: string } | null;

export const NOT_SUPERVISOR_MESSAGE = 'Only a loan operations supervisor can confirm a booking';

/**
 * Why this user cannot confirm the booking, in the same order the API checks (design D4): maker-checker first, then the
 * supervisor rule. Cosmetic only: the API refuses with MAKER_CHECKER or CHECKER_NOT_SUPERVISOR either way.
 */
export function confirmBlock(user: { id: string; role: Role }, booking: { preparedById: string } | null | undefined): ConfirmBlock {
  if (booking && booking.preparedById === user.id) {
    return { kind: 'maker', message: 'you prepared this booking, so a loan operations supervisor who did not prepare it must confirm it. The server rejects your confirmation.' };
  }
  if (user.role !== BOOKING_CHECKER_ROLE) return { kind: 'not-supervisor', message: NOT_SUPERVISOR_MESSAGE };
  return null;
}
