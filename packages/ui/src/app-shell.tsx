'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { APP_VERSION } from '@whitebank/shared';
import { Suspense, useEffect, useRef, useState } from 'react';
import { session } from './api';
import { ROLE_LABEL, php } from './format';
import { Icon, Mark } from './icons';
import { useRequireUser } from './session';
import type { User } from './types';
import { cx, initials, Skeleton, ThemeToggle } from './ui';

/** A sidebar link. An absolute `href` (http...) points at another app (for example a link to the customer site). */
export type NavItem = { href: string; label: string; icon: React.ReactNode; count?: number };
export type NavGroup = { group: string; items: NavItem[] };

const isExternal = (href: string) => /^https?:\/\//.test(href);

/** The nav item to highlight: longest matching local href, or the app's own rule for nested pages. */
function defaultActive(path: string, groups: NavGroup[]): string | null {
  const hrefs = groups.flatMap((g) => g.items.map((i) => i.href)).filter((h) => !isExternal(h));
  return hrefs.filter((h) => path === h || path.startsWith(h + '/')).sort((a, b) => b.length - a.length)[0] ?? null;
}

/**
 * Staff shell shared by the Next.js apps: light sidebar with grouped navigation and counts (the current screen marked
 * with aria-current), top bar with breadcrumb, theme toggle and signed-in role. Under 1024 px the sidebar opens from the
 * menu button and closes on Escape (focus back on the button) or on a choice (spec staff-screen-layout). Each app passes its own brand and navigation. Hiding links is cosmetic: the API checks roles.
 */
export function AppShell({
  brand,
  nav,
  activeHref,
  crumbs,
  children,
}: {
  brand: string;
  nav: (user: User) => NavGroup[];
  activeHref?: (path: string, groups: NavGroup[]) => string | null;
  crumbs?: { label: string; href?: string }[];
  children: React.ReactNode;
}) {
  const user = useRequireUser();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const side = useRef<HTMLElement>(null);
  // While the menu is open: focus moves to the first link, and Escape closes it and returns focus to the menu button.
  useEffect(() => {
    if (!open) return;
    side.current?.querySelector<HTMLElement>('.wb-nav a')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      menuBtn.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  if (!user) return <Skeleton rows={3} label="Checking your session" />;
  const groups = nav(user);
  const on = (activeHref ?? defaultActive)(path, groups);
  // Signing out goes straight to the sign-in screen (Andrei's review); its top bar links back to the landing page.
  // Clear the stored session and load /login fresh, so no signed-in screen flashes in between.
  const signOut = () => { session.clear(); window.location.assign('/login'); };

  return (
    <div className={cx('wb-app', open && 'open')} onClick={(e) => { if (open && e.target === e.currentTarget) setOpen(false); }}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[400] focus:rounded-sm focus:bg-background focus:px-3 focus:py-2">Skip to content</a>
      <aside ref={side} className="wb-side" aria-label="Main navigation">
        <div className="wb-brand">
          <Mark />
          <div><b>{brand}</b><small>WhiteBank Lending</small></div>
        </div>
        <nav className="wb-nav">
          {groups.map((g) => (
            <div key={g.group} className="wb-ng">
              <p>{g.group}</p>
              {g.items.map((n) => (
                <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className={cx(on === n.href && 'on')} aria-current={on === n.href ? 'page' : undefined}>
                  {n.icon}<span className="nl">{n.label}{isExternal(n.href) && <span aria-label=" (opens the other console)"> ↗</span>}</span>{!!n.count && n.count > 0 && <span className="cnt">{n.count}</span>}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="wb-sideuser">
          <div className="wb-avd">{initials(user.name)}</div>
          <div className="grow"><b>{user.name}</b><small>{ROLE_LABEL[user.role]}</small></div>
          <button type="button" className="wb-lo" title="Sign out" aria-label="Sign out" onClick={signOut}><Icon.logout /></button>
        </div>
        <div className="wb-sidefoot">
          <span>Demo: synthetic data,<br />simulated services</span>
          <span className="wb-ver" title={`Version ${APP_VERSION}`} aria-label={`Version ${APP_VERSION}`}>v{APP_VERSION}</span>
        </div>
      </aside>
      <div className="wb-col">
        <header className="wb-top">
          <button ref={menuBtn} type="button" className="wb-menu" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}><Icon.menu /></button>
          <nav className="wb-bc" aria-label="Breadcrumb">
            {(crumbs ?? [{ label: 'My work' }]).map((c, i, arr) => (
              <span key={i} className="contents">
                {i > 0 && <span className="sep">/</span>}
                {i === arr.length - 1 ? <b>{c.label}</b> : c.href ? <Link href={c.href}>{c.label}</Link> : <span>{c.label}</span>}
              </span>
            ))}
          </nav>
          <div className="wb-topr">
            <ThemeToggle />
            <div className="wb-role">
              <div className="wb-av">{initials(user.name)}</div>
              <div className="rt"><b>{ROLE_LABEL[user.role]}</b><small>{user.name}{user.authorityLimitCentavos ? ` - limit ${php(user.authorityLimitCentavos)}` : ''}</small></div>
            </div>
          </div>
        </header>
        {/* While the narrow-screen menu is open, the page behind it is out of the Tab order (the top bar stays reachable). */}
        <main id="main" tabIndex={-1} className="wb-content" inert={open || undefined}>
          {/* Pages that keep their view in the address (useSearchParams) need a Suspense boundary in the app router. */}
          <Suspense fallback={<Skeleton rows={6} label="Loading the page" />}>{children}</Suspense>
        </main>
      </div>
    </div>
  );
}
