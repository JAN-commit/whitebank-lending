/**
 * What the back office root shows (spec public-landing, revamp-ui D9): the public landing page to a signed-out
 * visitor, the Home screen to signed-in staff. Pure, so it is unit tested in root.test.ts.
 */
export type RootTarget = { kind: 'landing'; signInHref: '/login' } | { kind: 'redirect'; to: '/home' };

export function rootTarget(user: { id: string } | null): RootTarget {
  return user ? { kind: 'redirect', to: '/home' } : { kind: 'landing', signInHref: '/login' };
}
