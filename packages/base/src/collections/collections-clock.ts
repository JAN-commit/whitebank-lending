import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { DomainError } from '@whitebank/core';
import { User } from '../auth/user.entity';
import { ConfigActivity } from '../governance/config-activity.entity';
import { CollectionsDemoClock } from './collections.entity';

/**
 * Demo controls are on outside production and off in production; DEMO_CONTROLS=on|off overrides (spec collections
 * "Collections demo clock", design D14).
 */
export function demoControlsEnabled(env = process.env) {
  if (env.DEMO_CONTROLS === 'on') return true;
  if (env.DEMO_CONTROLS === 'off') return false;
  return env.NODE_ENV !== 'production';
}

/**
 * The time the collections rules are checked against (contact hours, Sundays, promise dates, the feed day). Real time
 * unless Collections set a simulated time with the demo control. The simulated time is one database row (id 1), so every
 * API instance and a restart see the same clock. It is used by the collections module only: a personal loan submitted
 * meanwhile, and every audit timestamp, use the real time. With demo controls off the stored value is ignored.
 */
@Injectable()
export class CollectionsClock {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async simulatedAt(): Promise<Date | null> {
    if (!demoControlsEnabled()) return null;
    const row = await this.ds.manager.findOneBy(CollectionsDemoClock, { id: 1 });
    return row?.simulatedAt ? new Date(row.simulatedAt) : null;
  }

  /** The collections "now" and whether it is simulated. */
  async read(): Promise<{ now: Date; simulatedAt: Date | null }> {
    const simulatedAt = await this.simulatedAt();
    return { now: simulatedAt ?? new Date(), simulatedAt };
  }

  async now(): Promise<Date> {
    return (await this.read()).now;
  }

  /**
   * Sets (or clears, with null) the simulated time. Refused with 403 DEMO_CONTROL_DISABLED when demo controls are off.
   * The change and its config activity row (actor, before, after) are written in one transaction.
   */
  async set(at: Date | null, user: User) {
    if (!demoControlsEnabled()) {
      throw new DomainError(HttpStatus.FORBIDDEN, 'DEMO_CONTROL_DISABLED', 'The demo clock is a demo control and is turned off in this environment.');
    }
    await this.ds.transaction(async (m) => {
      const before = await m.findOne(CollectionsDemoClock, { where: { id: 1 }, lock: { mode: 'pessimistic_write' } });
      await m.upsert(CollectionsDemoClock, { id: 1, simulatedAt: at, setById: user.id, setByName: user.name }, ['id']);
      await m.insert(ConfigActivity, {
        actorId: user.id, actorName: user.name, actorRole: user.role, action: at ? 'DEMO_CLOCK_SET' : 'DEMO_CLOCK_CLEARED', target: 'collections-clock',
        details: { before: before?.simulatedAt ? new Date(before.simulatedAt).toISOString() : null, after: at?.toISOString() ?? null } as never,
      });
    });
  }
}
