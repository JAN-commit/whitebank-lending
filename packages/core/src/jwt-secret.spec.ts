import { DEV_JWT_SECRET, jwtSecret } from './jwt-secret';

describe('jwtSecret', () => {
  it('uses JWT_SECRET when it is set', () => {
    expect(jwtSecret({ JWT_SECRET: 's3cret-from-env', NODE_ENV: 'production' })).toBe('s3cret-from-env');
  });
  it('refuses to start in production without JWT_SECRET', () => {
    expect(() => jwtSecret({ NODE_ENV: 'production' })).toThrow('JWT_SECRET must be set');
    expect(() => jwtSecret({ NODE_ENV: 'production', JWT_SECRET: '  ' })).toThrow('JWT_SECRET must be set');
  });
  it('falls back to the dev secret outside production', () => {
    expect(jwtSecret({})).toBe(DEV_JWT_SECRET);
    expect(jwtSecret({ NODE_ENV: 'test' })).toBe(DEV_JWT_SECRET);
  });
});
