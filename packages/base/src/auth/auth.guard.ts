import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DomainError, roleName, PUBLIC_KEY, ROLES_KEY } from '@whitebank/core';
import type { Role } from '@whitebank/shared';
import { User } from './user.entity';

/**
 * Global guard. Verifies the JWT, then reloads the user from the DB so the role used for the check is the
 * current one, not whatever the token claims. Then applies @Roles(). Every route is protected unless @Public().
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, targets)) return true;

    const req = ctx.switchToHttp().getRequest();
    const header: string | undefined = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    if (!token) throw new DomainError(HttpStatus.UNAUTHORIZED, 'UNAUTHENTICATED', 'Sign in required');
    let sub: string;
    try {
      sub = (await this.jwt.verifyAsync<{ sub: string }>(token)).sub;
    } catch {
      throw new DomainError(HttpStatus.UNAUTHORIZED, 'UNAUTHENTICATED', 'Session expired or invalid');
    }
    const user = await this.users.findOneBy({ id: sub });
    if (!user) throw new DomainError(HttpStatus.UNAUTHORIZED, 'UNAUTHENTICATED', 'Unknown user');
    req.user = user;

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, targets);
    if (roles && !roles.includes(user.role)) {
      throw new DomainError(HttpStatus.FORBIDDEN, 'FORBIDDEN_ROLE', `Only ${roles.map(roleName).join(' or ')} can do this. You are signed in as ${roleName(user.role)}.`);
    }
    return true;
  }
}
