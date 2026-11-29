import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BENEFITS, CONTROLS, CTA_LABEL, FAQ, FOOTER, HERO, STEPS } from '@whitebank/ui/landing';
import { SIGN_IN_HREF } from './links';
import Home from './page';

/** Spec public-landing (revamp-ui). The page is static, so rendering it to HTML is the whole check. Copy is shared from @whitebank/ui/landing. */
const html = renderToStaticMarkup(createElement(Home));
const text = [HERO.eyebrow, HERO.title, HERO.lead, ...STEPS.flatMap((s) => [s.title, s.body]), ...BENEFITS.flatMap((b) => [b.title, b.body]), ...CONTROLS.flatMap((c) => [c.title, c.body]), ...FAQ.flatMap((f) => [f.q, f.a]), FOOTER].join(' ');

describe('landing page', () => {
  it('Scenario "Visitor opens the site": hero, the four steps in order, benefits, FAQ and footer', () => {
    expect(STEPS.map((s) => s.title)).toEqual(['Apply', 'Decision', 'Review', 'Booking']);
    for (const part of [HERO.title, 'How it works', 'Why WhiteBank', 'Questions', FOOTER]) expect(html).toContain(part);
    expect(BENEFITS.length).toBeGreaterThanOrEqual(3);
    expect(FAQ.length).toBeGreaterThanOrEqual(3);
  });

  it('Scenario "No real offer shown": no rate or peso amount, and the footer says it is a synthetic demo', () => {
    expect(text).not.toMatch(/\d\s*%|percent|₱|PHP\s*\d|\d{1,3}(,\d{3})+/i);
    expect(FOOTER).toMatch(/demo/i);
    expect(FOOTER).toMatch(/synthetic/i);
  });

  it('Scenario "Staff sign in": exactly one call to action, and it opens the back office sign-in', () => {
    expect(SIGN_IN_HREF).toBe('http://localhost:3000/login');
    const links = [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)];
    expect(links).toHaveLength(1);
    expect(links[0][1]).toBe(SIGN_IN_HREF);
    expect(links[0][2].replace(/<[^>]+>/g, '').replace('→', '').trim()).toBe(CTA_LABEL);
  });

  it('Scenario "Nothing to submit": no form, input, textarea, select or button on the page', () => {
    expect(html).not.toMatch(/<(form|input|textarea|select|button)\b/i);
  });
});
