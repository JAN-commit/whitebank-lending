import { SetMetadata } from '@nestjs/common';
import type { Role } from '@whitebank/shared';

export const ROLES_KEY = 'roles';
export const PUBLIC_KEY = 'public';
/** Restricts a route to the given roles. Enforced by AuthGuard on the server. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
export const Public = () => SetMetadata(PUBLIC_KEY, true);
