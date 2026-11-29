import type { Role } from '@whitebank/ui/types';

/** The staff back office runs as its own app. */
export const BACKOFFICE_URL = (process.env.NEXT_PUBLIC_BACKOFFICE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

/**
 * Who the admin console offers at sign-in: the loan operations supervisor runs the simulator toggles in the demo.
 * Cosmetic only: the API lets any signed-in staff user change a simulator (demo control, see README).
 */
export const ADMIN_ROLES: Role[] = ['LOAN_OPS_SUPERVISOR'];

/** Where each role lands after signing in to the admin console. */
export const landing = (_role: Role) => '/simulators';
