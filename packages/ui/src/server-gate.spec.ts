import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Spec staff-screen-feedback "Wait for the server when the back office opens": what the gate renders before any
 * health check has answered (the first paint). The timed loop itself is covered by server-wait.spec.ts and the walks.
 */
let path = '/';
vi.mock('next/navigation', () => ({ usePathname: () => path }));
const { ServerGate } = await import('./server-gate');

const render = (p: string) => {
  path = p;
  return renderToStaticMarkup(createElement(ServerGate, null, createElement('p', null, 'SCREEN')));
};

describe('ServerGate first paint', () => {
  afterEach(() => { path = '/'; });

  it('Landing page while the API sleeps: the root renders its page at once, with no wait message', () => {
    const html = render('/');
    expect(html).toContain('SCREEN');
    expect(html).not.toContain('Please wait');
  });

  it('API waking up / Signed-out user on a protected screen: sign-in and other screens are held back', () => {
    for (const p of ['/login', '/queues', '/home']) {
      const html = render(p);
      expect(html).not.toContain('SCREEN');
      expect(html).toContain('role="status"');
      expect(html).not.toContain('Please wait'); // the quiet moment: nothing flashes before 600 ms (D4)
    }
  });
});
