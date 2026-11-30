import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DELINQUENCY_FEED_LOANS } from '@whitebank/fixtures';
import { DelinquencyFeed, DelinquencyFeedPort, DelinquentLoan, ExternalServiceError } from '@whitebank/contracts';
import { SimCoreServicing } from './sim-records.entity';
import { SimulatorSettingsService } from './simulator-settings.service';

/** YYYY-MM-DD plus n calendar days (n may be negative). */
function addDays(isoDate: string, n: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * SIMULATED core banking delinquency feed (PRD F7). Returns the synthetic book in packages/fixtures with dates relative
 * to the as-of day. Loans the simulated core has already restructured or written off are no longer reported as
 * delinquent. Outage and timeout both fail before anything is returned.
 */
@Injectable()
export class FakeDelinquencyFeed implements DelinquencyFeedPort {
  constructor(
    private readonly settings: SimulatorSettingsService,
    @InjectRepository(SimCoreServicing) private readonly servicing: Repository<SimCoreServicing>,
  ) {}

  async fetchDaily(asOfDate: string): Promise<DelinquencyFeed> {
    const mode = await this.settings.failIfOutage('delinquency_feed');
    if (mode === 'timeout') throw new ExternalServiceError('delinquency_feed', 'timeout', 'The core banking delinquency feed took too long to respond (simulated timeout). Please try again.');
    const serviced = new Set((await this.servicing.find()).map((s) => s.loanNo));
    const loans: DelinquentLoan[] = DELINQUENCY_FEED_LOANS.filter((l) => !serviced.has(l.loanNo)).map((l) => ({
      ...l,
      history: l.history.map(({ daysAgo, time, promise, ...h }) => ({
        ...h,
        at: `${addDays(asOfDate, -daysAgo)}T${time}:00+08:00`,
        ...(promise ? { promise: { amountCentavos: promise.amountCentavos, promisedDate: addDays(asOfDate, -promise.dueDaysAgo) } } : {}),
      })),
    }));
    return { feedRef: `DLQ-${asOfDate.replace(/-/g, '')}`, asOfDate, generatedAt: `${asOfDate}T02:00:00+08:00`, loans: structuredClone(loans) };
  }
}
