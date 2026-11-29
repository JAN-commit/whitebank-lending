import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthGuard, BaseModule } from '@whitebank/base';
import { ProblemDetailsFilter, throttleConfig } from '@whitebank/core';
import { dataSourceOptions } from './database/data-source';
import { SimulatorsModule } from './simulators/simulators.module';

/** Wiring only: env, database, JWT, rate limits, the simulator fakes behind their ports, and the lending feature modules. */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({ useFactory: () => ({ ...dataSourceOptions(process.env.DATABASE_URL), migrationsRun: true }) }),
    JwtModule.registerAsync({
      global: true,
      useFactory: () => ({ secret: process.env.JWT_SECRET ?? 'dev-only-secret-change-me', signOptions: { expiresIn: '8h' } }),
    }),
    // Per address and per route; values read when the module is built (design D2, D4). Sign-in has its own limit.
    ThrottlerModule.forRootAsync({
      useFactory: () => {
        const c = throttleConfig();
        return { throttlers: [{ name: 'default', ttl: c.ttlMs, limit: c.limit }] };
      },
    }),
    SimulatorsModule,
    BaseModule,
  ],
  providers: [
    // Order matters: the rate limit runs before authentication, so floods with no token are counted too.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
  ],
})
export class AppModule {}
