import type { Role } from '@whitebank/ui/types';

/** The staff back office runs as its own app. */
export const BACKOFFICE_URL = (process.env.NEXT_PUBLIC_BACKOFFICE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

/** Where each role lands after signing in to the admin console. */
export const landing = (_role: Role) => '/simulators';
