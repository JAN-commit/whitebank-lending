'use client';
import { AppShell, type NavGroup } from '@whitebank/ui/app-shell';
import { Icon } from '@whitebank/ui/icons';
import type { User } from '@whitebank/ui/types';
import { BACKOFFICE_URL } from '@/lib/links';

const nav = (_user: User): NavGroup[] => [
  { group: 'Integrations', items: [{ href: '/simulators', label: 'Simulated services', icon: <Icon.plug /> }] },
  { group: 'Operations', items: [{ href: BACKOFFICE_URL, label: 'Back office', icon: <Icon.inbox /> }] },
];

/** Admin console shell: simulator toggles. */
export function Shell({ children, crumbs }: { children: React.ReactNode; crumbs?: { label: string; href?: string }[] }) {
  return <AppShell brand="Lending Admin" nav={nav} simulatorsHref="/simulators" crumbs={crumbs}>{children}</AppShell>;
}
