import { throttleConfig } from './throttle-config';

describe('throttleConfig (spec api-rate-limiting: Limits come from configuration)', () => {
  it('Scenario "Defaults when env is missing": 300 requests and 10 sign-ins per 60000 ms, TRUST_PROXY 0', () => {
    expect(throttleConfig({})).toEqual({ ttlMs: 60_000, limit: 300, loginLimit: 10, trustProxy: 0 });
  });

  it('uses values that are set', () => {
    expect(throttleConfig({ THROTTLE_TTL_MS: '1000', THROTTLE_LIMIT: '5', THROTTLE_LOGIN_LIMIT: '3', TRUST_PROXY: '1' }))
      .toEqual({ ttlMs: 1000, limit: 5, loginLimit: 3, trustProxy: 1 });
  });

  it('Scenario "Value that is not a number": THROTTLE_LIMIT=abc falls back to 300', () => {
    expect(throttleConfig({ THROTTLE_LIMIT: 'abc' }).limit).toBe(300);
  });

  it('rejects zero, negative and decimal limits, and falls back to the default', () => {
    expect(throttleConfig({ THROTTLE_LIMIT: '0', THROTTLE_LOGIN_LIMIT: '-2', THROTTLE_TTL_MS: '1.5' }))
      .toEqual({ ttlMs: 60_000, limit: 300, loginLimit: 10, trustProxy: 0 });
  });

  it('treats an empty TRUST_PROXY as 0', () => {
    expect(throttleConfig({ TRUST_PROXY: '' }).trustProxy).toBe(0);
  });
});
