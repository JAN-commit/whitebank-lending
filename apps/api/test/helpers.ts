import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { pesos } from '@whitebank/shared';
import { resetAndSeed } from '../src/seed/seed';
import { DEMO_PASSWORD } from '@whitebank/fixtures';
import { TEST_DB_URL } from './test-db';

export const TEST_DB = TEST_DB_URL;

export const U = {
  grace: 'grace.branch@whitebank.test',
  paolo: 'paolo.tan@whitebank.test',
  andrea: 'andrea.officer@whitebank.test',
  rina: 'rina.aquino@whitebank.test',
  miguel: 'miguel.torres@whitebank.test',
  marco: 'marco.bautista@whitebank.test',
  ella: 'ella.reyes@whitebank.test',
  ben: 'ben.castro@whitebank.test', // F5: third credit committee member
  diane: 'diane.yu@whitebank.test',
  celia: 'celia.ortiz@whitebank.test',
  leo: 'leo.santiago@whitebank.test',
  jun: 'jun.ramos@whitebank.test',
} as const;
export type Who = keyof typeof U;

export class Harness {
  app!: INestApplication;
  ds!: DataSource;
  private tokens: Partial<Record<Who, string>> = {};
  private catalog!: { applicants: Record<string, string>; productId: string };

  /**
   * Builds the app as `main.ts` does (prefix, validation). Rate limits are set high on every start, overriding any
   * `.env` value, because `reset()` signs in 15 users from one address (design D4). Only the rate-limit spec passes
   * `env` to run with its own low limits.
   */
  async start(opts: { env?: Record<string, string> } = {}) {
    process.env.DATABASE_URL = TEST_DB;
    Object.assign(process.env, { THROTTLE_LIMIT: '100000', THROTTLE_LOGIN_LIMIT: '100000', THROTTLE_TTL_MS: '60000' }, opts.env ?? {});
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    this.app = mod.createNestApplication();
    this.app.setGlobalPrefix('api');
    this.app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await this.app.init();
    this.ds = this.app.get(DataSource);
  }

  async reset() {
    await this.seedOnly();
    await this.loginAll();
  }

  /** Seeds and loads the catalog without signing anyone in, so a sign-in counter under test starts at zero. */
  async seedOnly() {
    await resetAndSeed(this.ds);
    this.tokens = {};
    const applicants = await this.ds.query(`SELECT id, ref FROM applicants`);
    const [p] = await this.ds.query(`SELECT id FROM products WHERE code = 'PL'`);
    this.catalog = { applicants: Object.fromEntries(applicants.map((a: { id: string; ref: string }) => [a.ref, a.id])), productId: p.id };
  }

  /** Issues and stores a token for a seeded user without calling sign-in (same JWT shape as the login route). */
  async tokenFor(who: Who) {
    const [u] = await this.ds.query(`SELECT id FROM users WHERE lower(email) = lower($1)`, [U[who]]);
    const token = await this.app.get(JwtService).signAsync({ sub: u.id });
    this.tokens[who] = token;
    return token;
  }

  async stop() {
    await this.app.close();
  }

  http() {
    return request(this.app.getHttpServer());
  }

  /** Logs every seeded user in once per reset so `as()` can stay synchronous (returns a supertest Test). */
  private async loginAll() {
    for (const who of Object.keys(U) as Who[]) {
      const res = await this.http().post('/api/auth/login').send({ email: U[who], password: DEMO_PASSWORD }).expect(200);
      this.tokens[who] = res.body.accessToken;
    }
  }

  as(who: Who, method: 'get' | 'post' | 'patch' | 'put', url: string, body?: object, headers: Record<string, string> = {}) {
    const req = this.http()[method](`/api${url}`).set('Authorization', `Bearer ${this.tokens[who]}`);
    for (const [k, v] of Object.entries(headers)) req.set(k, v);
    return body ? req.send(body) : req;
  }

  applicantId(ref: string) {
    return this.catalog.applicants[ref];
  }

  /** Creates a complete draft for a seeded applicant (officer Paolo). */
  async draft(ref: string, amountPesos: number, tenor: number) {
    const res = await this.as('paolo', 'post', '/applications', {
      applicantId: this.applicantId(ref), productId: this.catalog.productId, requestedAmountCentavos: pesos(amountPesos), requestedTenorMonths: tenor, purpose: 'Home improvement', ...ALL_CONSENTS,
    });
    if (res.status !== 201) throw new Error(`draft failed ${res.status} ${JSON.stringify(res.body)}`);
    return res.body.id as string;
  }

  async submitted(ref: string, amountPesos: number, tenor: number) {
    const id = await this.draft(ref, amountPesos, tenor);
    const res = await this.as('paolo', 'post', `/applications/${id}/submit`);
    if (res.status !== 200) throw new Error(`submit failed ${res.status} ${JSON.stringify(res.body)}`);
    return { id, detail: res.body };
  }

  async productIdFor(code: string) {
    const [p] = await this.ds.query(`SELECT id FROM products WHERE code = $1`, [code]);
    return p.id as string;
  }

  get productId() {
    return this.catalog.productId;
  }

  /** Ella (loan operations supervisor) toggles: only she and the tenant admin may (spec simulator-control). */
  async simulate(service: string, mode: 'normal' | 'outage' | 'timeout') {
    await this.as('ella', 'put', `/simulators/${service}`, { mode }).expect(200);
  }

  async count(table: string, where = 'TRUE', params: unknown[] = []) {
    const [{ n }] = await this.ds.query(`SELECT count(*)::int AS n FROM ${table} WHERE ${where}`, params);
    return n as number;
  }

  /** Approved and ready-for-booking application (F1 path). */
  async readyForBooking(ref = 'CUST-001', amountPesos = 150_000, tenor = 24) {
    const { id } = await this.submitted(ref, amountPesos, tenor);
    const r = await this.as('paolo', 'post', `/applications/${id}/acceptance`);
    if (r.status !== 200) throw new Error(`acceptance failed ${JSON.stringify(r.body)}`);
    return id;
  }

  /** Prepared booking; the maker is Marco (loan ops) unless a test needs Ella (also loan ops) as maker. */
  async preparedBooking(ref?: string, maker: Who = 'marco') {
    const id = await this.readyForBooking(ref);
    const r = await this.as(maker, 'post', `/applications/${id}/booking/prepare`);
    if (r.status !== 200) throw new Error(`prepare failed ${JSON.stringify(r.body)}`);
    return id;
  }
}

export const key = (s: string) => `test-key-${s}-${Math.random().toString(36).slice(2, 10)}`;

/** All three borrower consents (LND-INT-006), as the officer ticks them on the form. */
export const ALL_CONSENTS = { consentCreditCheck: true, consentDataProcessing: true, consentTerms: true };
