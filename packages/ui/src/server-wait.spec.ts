import { describe, expect, it } from 'vitest';
import { GIVE_UP_AFTER_MS, healthRequest, isUp, needsGate, nextStep } from './server-wait';

/** Spec staff-screen-feedback "Wait for the server when the back office opens" (change backoffice-api-wake-gate). */
describe('server wait gate', () => {
  it('API already up: the first answer opens the app', () => {
    expect(nextStep(true, 0)).toBe('ready');
  });

  it('API waking up: keeps waiting at 60 s, opens when it answers', () => {
    expect(nextStep(false, 60000)).toBe('retry');
    expect(nextStep(true, 63000)).toBe('ready');
  });

  it('API never answers: gives up at 90 s, not before', () => {
    expect(GIVE_UP_AFTER_MS).toBe(90000);
    expect(nextStep(false, 89999)).toBe('retry');
    expect(nextStep(false, 90000)).toBe('give-up');
  });

  it('an answer just after the limit still opens the app', () => {
    expect(nextStep(true, 95000)).toBe('ready');
  });

  it('API answers with an error: only a 2xx counts as up, so a 500 keeps waiting', () => {
    expect(isUp(500)).toBe(false);
    expect(isUp(503)).toBe(false);
    expect(isUp(401)).toBe(false);
    expect(isUp(302)).toBe(false);
    expect(isUp(200)).toBe(true);
    expect(isUp(204)).toBe(true);
    expect(nextStep(isUp(500), 10000)).toBe('retry');
  });

  // Retry after giving up: the restart itself (a fresh start time) lives in the gate component and is covered by walk 4.4.
  it('elapsed 0 is never give-up, so a restarted wait waits again', () => {
    expect(nextStep(false, 0)).toBe('retry');
  });

  it('Landing page while the API sleeps: only the root skips the gate', () => {
    expect(needsGate('/')).toBe(false);
    expect(needsGate('/login')).toBe(true);
    expect(needsGate('/home')).toBe(true);
    expect(needsGate('/queues')).toBe(true);
  });

  it('the health check sends no headers, so never a session token', () => {
    const { url, init } = healthRequest();
    expect(url).toMatch(/\/health$/);
    expect(init.method).toBe('GET');
    expect(init.headers).toBeUndefined();
  });
});
