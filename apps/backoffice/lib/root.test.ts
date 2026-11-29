import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Landing } from '@whitebank/ui/landing';
import { rootTarget } from './root';

/** Spec public-landing (revamp-ui): the back office root. */
describe('back office root', () => {
  it('Scenario "Signed-out visitor at the back office root": the landing page, not the sign-in form', () => {
    expect(rootTarget(null)).toEqual({ kind: 'landing', signInHref: '/login' });
  });

  it('Scenario "Signed-in staff at the back office root": Home', () => {
    expect(rootTarget({ id: 'u-paolo' })).toEqual({ kind: 'redirect', to: '/home' });
  });

  it('Scenario "Staff sign in from the back office root": the only link opens this back office /login', () => {
    const html = renderToStaticMarkup(createElement(Landing, { signInHref: rootTarget(null).kind === 'landing' ? '/login' : '' }));
    const links = [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)];
    expect(links.map((l) => [l[1], l[2].replace(/<[^>]+>/g, '').replace('→', '').trim()])).toEqual([['/login', 'Staff sign in']]);
    expect(html).not.toMatch(/<(form|input|textarea|select|button)\b/i);
  });
});
