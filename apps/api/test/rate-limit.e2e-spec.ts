import { DEMO_PASSWORD } from '@whitebank/fixtures';
import { pesos } from '@whitebank/shared';
import { ALL_CONSENTS, Harness, U } from './helpers';

/**
 * Spec api-rate-limiting. Counters are in memory per app, so every Scenario builds a fresh app with its own limits
 * (design D4). Tokens come from `tokenFor()`, never from sign-in, so a sign-in counter under test starts at zero.
 */
const LIMIT_ENV = { THROTTLE_TTL_MS: '60000', THROTTLE_LIMIT: '100000', THROTTLE_LOGIN_LIMIT: '100000', TRUST_PROXY: '' };

async function withApp(env: Partial<typeof LIMIT_ENV>, fn: (h: Harness) => Promise<void>) {
  const h = new Harness();
  await h.start({ env: { ...LIMIT_ENV, ...env } });
  try {
    await h.seedOnly();
    await fn(h);
  } finally {
    await h.stop();
  }
}

const signIn = (h: Harness, password: string, headers: Record<string, string> = {}) => {
  const req = h.http().post('/api/auth/login');
  for (const [k, v] of Object.entries(headers)) req.set(k, v);
  return req.send({ email: U.grace, password });
};

describe('Per-IP request limit on every API route', () => {
  it('Scenario "Under the limit": 5 requests with THROTTLE_LIMIT=5 all return 200', () =>
    withApp({ THROTTLE_LIMIT: '5' }, async (h) => {
      await h.tokenFor('paolo');
      for (let i = 0; i < 5; i++) expect((await h.as('paolo', 'get', '/applications')).status).toBe(200);
    }));

  it('Scenario "Over the limit": the 6th GET /api/applications returns 429 RATE_LIMITED', () =>
    withApp({ THROTTLE_LIMIT: '5' }, async (h) => {
      await h.tokenFor('paolo');
      for (let i = 0; i < 5; i++) await h.as('paolo', 'get', '/applications').expect(200);
      const r = await h.as('paolo', 'get', '/applications');
      expect(r.status).toBe(429);
      expect(r.body.code).toBe('RATE_LIMITED');
    }));

  it('Scenario "Unauthenticated flood is limited": no token, first 5 are 401, the 6th is 429 (limit runs before auth)', () =>
    withApp({ THROTTLE_LIMIT: '5' }, async (h) => {
      for (let i = 0; i < 5; i++) {
        const r = await h.http().get('/api/applications');
        expect(r.status).toBe(401);
        expect(r.body.code).toBe('UNAUTHENTICATED');
      }
      const r = await h.http().get('/api/applications');
      expect(r.status).toBe(429);
      expect(r.body.code).toBe('RATE_LIMITED');
    }));

  it('Scenario "Rejected write does not change data": a valid post over the limit stores no application and no activity', () =>
    withApp({ THROTTLE_LIMIT: '5' }, async (h) => {
      await h.tokenFor('paolo');
      const before = { apps: await h.count('applications'), acts: await h.count('case_activities') };
      for (let i = 0; i < 5; i++) await h.as('paolo', 'post', '/applications', {}).expect(400);
      const r = await h.as('paolo', 'post', '/applications', {
        applicantId: h.applicantId('CUST-001'), productId: h.productId, requestedAmountCentavos: pesos(150_000), requestedTenorMonths: 24, purpose: 'Home improvement', ...ALL_CONSENTS,
      });
      expect(r.status).toBe(429);
      expect({ apps: await h.count('applications'), acts: await h.count('case_activities') }).toEqual(before);
    }));

  it('Scenario "Window resets": after the window passes the same request is handled again', () =>
    withApp({ THROTTLE_LIMIT: '2', THROTTLE_TTL_MS: '1000' }, async (h) => {
      await h.tokenFor('paolo');
      await h.as('paolo', 'get', '/applications').expect(200);
      await h.as('paolo', 'get', '/applications').expect(200);
      await h.as('paolo', 'get', '/applications').expect(429);
      await new Promise((r) => setTimeout(r, 1_300));
      await h.as('paolo', 'get', '/applications').expect(200);
    }));
});

describe('Stricter limit on sign-in', () => {
  it('Scenario "Repeated wrong passwords": 3 wrong are 401, the 4th (correct) is 429 with no token', () =>
    withApp({ THROTTLE_LOGIN_LIMIT: '3' }, async (h) => {
      for (let i = 0; i < 3; i++) {
        const r = await signIn(h, 'wrong-password');
        expect(r.status).toBe(401);
        expect(r.body.code).toBe('INVALID_CREDENTIALS');
      }
      const r = await signIn(h, DEMO_PASSWORD);
      expect(r.status).toBe(429);
      expect(r.body.code).toBe('RATE_LIMITED');
      expect(r.body.accessToken).toBeUndefined();
    }));

  it('Scenario "Sign-in limit is stricter than the general limit": 4th sign-in is 429 with THROTTLE_LIMIT=100', () =>
    withApp({ THROTTLE_LIMIT: '100', THROTTLE_LOGIN_LIMIT: '3' }, async (h) => {
      for (let i = 0; i < 3; i++) await signIn(h, DEMO_PASSWORD).expect(200);
      expect((await signIn(h, DEMO_PASSWORD)).status).toBe(429);
    }));
});

describe('429 response contract', () => {
  it('Scenario "Body and header": problem+json, status 429, RATE_LIMITED, retryAfterSeconds equals Retry-After', () =>
    withApp({ THROTTLE_LIMIT: '1' }, async (h) => {
      await h.tokenFor('paolo');
      await h.as('paolo', 'get', '/applications').expect(200);
      const r = await h.as('paolo', 'get', '/applications');
      expect(r.status).toBe(429);
      expect(r.headers['content-type']).toMatch(/^application\/problem\+json/);
      expect(r.body).toMatchObject({ status: 429, code: 'RATE_LIMITED' });
      expect(Number.isInteger(r.body.retryAfterSeconds) && r.body.retryAfterSeconds > 0).toBe(true);
      expect(r.headers['retry-after']).toBe(String(r.body.retryAfterSeconds));
      expect(r.body.detail).toMatch(/^Too many requests\. Try again in \d+ seconds?\.$/);
    }));
});

describe('Client address cannot be faked by default', () => {
  it('Scenario "Forged forwarded header with TRUST_PROXY unset": a new X-Forwarded-For per try does not reset the count', () =>
    withApp({ THROTTLE_LOGIN_LIMIT: '3', TRUST_PROXY: '' }, async (h) => {
      for (let i = 1; i <= 3; i++) await signIn(h, DEMO_PASSWORD, { 'X-Forwarded-For': `203.0.113.${i}` }).expect(200);
      expect((await signIn(h, DEMO_PASSWORD, { 'X-Forwarded-For': '203.0.113.4' })).status).toBe(429);
    }));
});
