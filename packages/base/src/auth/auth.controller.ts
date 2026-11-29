import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { IsEmail, IsString } from 'class-validator';
import { Repository } from 'typeorm';
import { DomainError, CurrentUser, Public, throttleConfig } from '@whitebank/core';
import { User } from './user.entity';

class LoginDto {
  @IsEmail() email: string;
  @IsString() password: string;
}

const publicUser = (u: User) => ({ id: u.id, email: u.email, name: u.name, role: u.role, authorityLimitCentavos: u.authorityLimitCentavos });

@Controller('auth')
export class AuthController {
  constructor(
    private readonly jwt: JwtService,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  @Public()
  // Stricter limit for sign-in, counted for right and wrong passwords. Resolved per request so tests can set it (design D4).
  @Throttle({ default: { limit: () => throttleConfig().loginLimit, ttl: () => throttleConfig().ttlMs } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto) {
    const user = await this.users.createQueryBuilder('u').addSelect('u.passwordHash').where('lower(u.email) = lower(:e)', { e: dto.email }).getOne();
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new DomainError(HttpStatus.UNAUTHORIZED, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
    }
    return { accessToken: await this.jwt.signAsync({ sub: user.id }), user: publicUser(user) };
  }

  /** Demo sign-in picker: lists seeded staff (no passwords). */
  @Public()
  @Get('demo-users')
  async demoUsers() {
    return (await this.users.find({ order: { role: 'ASC', name: 'ASC' } })).map(publicUser);
  }

  @Get('me')
  me(@CurrentUser() user: User) {
    return publicUser(user);
  }
}
