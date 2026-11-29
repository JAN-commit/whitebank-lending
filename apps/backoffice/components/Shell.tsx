'use client';
import { AppShell, type NavGroup } from '@whitebank/ui/app-shell';
import { Icon } from '@whitebank/ui/icons';
import type { User } from '@whitebank/ui/types';
import { ADMIN_URL } from '@/lib/admin-link';
import { navFor, type CountKey, type NavGroupDef } from '@/lib/nav';
import { navCounts } from '@/lib/queues';
import { useApps } from '@/lib/use-apps';

type NavItem = { href: string; label: string; icon: React.ReactNode; count?: CountKey };
type Group = { group: string; items: NavItem[] };

/** Turn the role's sidebar data (lib/nav.ts) into links with icons. */
const withIcons = (groups: NavGroupDef[]): Group[] => groups.map((g) => ({ group: g.group, items: g.items.map((i) => {
  const I = Icon[i.icon];
  return { href: i.href, label: i.label, count: i.count, icon: <I /> };
}) }));

/** The nav item to highlight: longest matching href; a case page belongs to All applications (or Work queues). */
function activeHref(path: string, groups: Group[]): string | null {
  const hrefs = groups.flatMap((g) => g.items.map((i) => i.href)).filter((h) => h.startsWith('/'));
  if (path.startsWith('/cases/')) return hrefs.includes('/applications') ? '/applications' : '/queues';
  return hrefs.filter((h) => path === h || path.startsWith(h + '/')).sort((a, b) => b.length - a.length)[0] ?? null;
}

/** Back office shell: the shared AppShell with this app's role navigation and live queue counts. */
export function Shell({ children, crumbs }: { children: React.ReactNode; crumbs?: { label: string; href?: string }[] }) {
  const { apps } = useApps();
  const nav = (user: User): NavGroup[] => {
    const counts = apps ? navCounts(user, apps) : null;
    return withIcons(navFor(user.role)).map((g) => ({ group: g.group, items: g.items.map(({ count, ...n }) => ({ ...n, count: count && counts ? counts[count] : 0 })) }));
  };
  return (
    <AppShell brand="Lending Ops" nav={nav} simulatorsHref={`${ADMIN_URL}/simulators`} activeHref={(path, groups) => activeHref(path, groups as Group[])} crumbs={crumbs}>
      {children}
    </AppShell>
  );
}
