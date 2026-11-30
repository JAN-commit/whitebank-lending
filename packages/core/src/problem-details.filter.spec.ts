import { ArgumentsHost, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { ProblemDetailsFilter, safeErrorSummary } from './problem-details.filter';

/** A minimal Express response double that records status, type, headers and body. */
function fakeRes(headers: Record<string, string> = {}) {
  const r = {
    statusCode: 0, contentType: '', body: undefined as unknown, headers: { ...headers },
    status(n: number) { r.statusCode = n; return r; },
    type(t: string) { r.contentType = t; return r; },
    json(b: unknown) { r.body = b; return r; },
    getHeader(name: string) { return r.headers[name]; },
    setHeader(name: string, v: string) { r.headers[name] = v; },
  };
  return r;
}
const hostFor = (res: ReturnType<typeof fakeRes>) => ({ switchToHttp: () => ({ getResponse: () => res }) }) as unknown as ArgumentsHost;

describe('ProblemDetailsFilter 429 (spec api-rate-limiting: 429 response contract)', () => {
  it('Scenario "Body and header" (body part): RATE_LIMITED, plain detail, retryAfterSeconds equal to Retry-After', () => {
    const res = fakeRes({ 'Retry-After': '42' });
    new ProblemDetailsFilter().catch(new HttpException('ThrottlerException: Too Many Requests', HttpStatus.TOO_MANY_REQUESTS), hostFor(res));
    expect(res.statusCode).toBe(429);
    expect(res.contentType).toBe('application/problem+json');
    expect(res.body).toMatchObject({ status: 429, code: 'RATE_LIMITED', retryAfterSeconds: 42, detail: 'Too many requests. Try again in 42 seconds.' });
    expect(res.headers['Retry-After']).toBe('42');
  });

  it('never shows the throttler text or a raw code in detail', () => {
    const res = fakeRes({ 'Retry-After': '1' });
    new ProblemDetailsFilter().catch(new HttpException('ThrottlerException: Too Many Requests', 429), hostFor(res));
    const detail = (res.body as { detail: string }).detail;
    expect(detail).toBe('Too many requests. Try again in 1 second.');
    expect(detail).not.toMatch(/Throttler|RATE_LIMITED|429/);
  });

  it('falls back to 1 second when Retry-After is missing', () => {
    const res = fakeRes();
    new ProblemDetailsFilter().catch(new HttpException('x', 429), hostFor(res));
    expect(res.body).toMatchObject({ retryAfterSeconds: 1 });
    expect(res.headers['Retry-After']).toBe('1');
  });
});

describe('ProblemDetailsFilter unexpected errors (AGENTS.md: never log personal data)', () => {
  /** A database error as TypeORM raises it: the query, its parameters and the failing row all hold personal data. */
  function dbError() {
    const driverError = Object.assign(new Error('new row for relation "case_activities" violates check constraint "ck_activity"'), {
      code: '23514', constraint: 'ck_activity', table: 'case_activities',
      detail: 'Failing row contains (Paolo Tan, {"note":"Income verified with employer"}).',
    });
    return new QueryFailedError('INSERT INTO "case_activities" ("actor_name", "payload") VALUES ($1, $2)',
      ['Paolo Tan', '{"note":"Income verified with employer"}'], driverError);
  }

  afterEach(() => jest.restoreAllMocks());

  it('logs the error class, database code, constraint and table, and none of the query, parameters or row', () => {
    const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const res = fakeRes();
    new ProblemDetailsFilter().catch(dbError(), hostFor(res));

    expect(logged).toHaveBeenCalledTimes(1);
    const line = String(logged.mock.calls[0][0]);
    expect(line).toMatch(/^QueryFailedError code=23514 constraint=ck_activity table=case_activities/);
    expect(line).not.toMatch(/Paolo Tan|Income verified|Failing row|INSERT INTO|violates/);
    expect(res.statusCode).toBe(500);
    expect(res.body).toMatchObject({ code: 'INTERNAL_ERROR', detail: 'Unexpected error' });
  });

  it('keeps the stack frames but drops the message of any other error', () => {
    const summary = safeErrorSummary(new TypeError('Cannot read properties of undefined (applicant Maria Santos)'));
    expect(summary.split('\n')[0]).toBe('TypeError');
    expect(summary).toMatch(/\n\s+at /);
    expect(summary).not.toMatch(/Maria Santos|Cannot read/);
  });

  it('names only the type of a thrown value that is not an Error', () => {
    expect(safeErrorSummary('Joel Reyes')).toBe('Non-error thrown (string)');
  });
});
