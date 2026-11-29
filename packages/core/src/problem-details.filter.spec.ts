import { ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { ProblemDetailsFilter } from './problem-details.filter';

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
