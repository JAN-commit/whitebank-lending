import type { Role } from '@whitebank/ui/types';
import { ADMIN_URL } from './admin-link';

/**
 * Sidebar per role, as plain data so it can be unit tested (lib/nav.test.ts). Shell.tsx turns it into links with icons.
 * Taken from the prototype's navigation (only the screens in this release). Hiding a link is cosmetic: the API checks
 * every role again.
 */
export type IconKey = 'inbox' | 'clock' | 'list' | 'plus' | 'check' | 'upload' | 'book' | 'send' | 'alert' | 'users' | 'sliders' | 'shield' | 'bank' | 'plug' | 'doc' | 'phone' | 'refresh' | 'archive' | 'down';
export type CountKey = 'queues' | 'approvals' | 'booking' | 'exceptions';
export type NavItemDef = { href: string; label: string; icon: IconKey; count?: CountKey };
export type NavGroupDef = { group: string; items: NavItemDef[] };

const QUEUES: NavItemDef = { href: '/queues', label: 'Work queues', icon: 'inbox', count: 'queues' };
const SLA: NavItemDef = { href: '/sla', label: 'SLA watch', icon: 'clock' };
const ALL_APPS: NavItemDef = { href: '/applications', label: 'All applications', icon: 'doc' };
const CAPTURE: NavGroupDef = { group: 'Applications', items: [ALL_APPS, { href: '/applications/new', label: 'New assisted application', icon: 'plus' }] };

const LOAN_OPS_NAV: NavGroupDef[] = [
  { group: 'My work', items: [QUEUES, SLA] },
  { group: 'Closing and booking', items: [
    { href: '/booking', label: 'Booking', icon: 'book', count: 'booking' },
    { href: '/disbursements', label: 'Disbursements', icon: 'send' },
    { href: '/exceptions', label: 'Booking exceptions', icon: 'alert', count: 'exceptions' },
  ] },
];

const BASE: Record<Role, NavGroupDef[]> = {
  BRANCH_OFFICER: [{ group: 'My work', items: [QUEUES, SLA] }, CAPTURE],
  LOAN_OFFICER: [{ group: 'My work', items: [QUEUES, SLA] }, CAPTURE],
  APPROVER: [{ group: 'My work', items: [QUEUES, SLA, { href: '/approvals', label: 'Approvals', icon: 'check', count: 'approvals' }] }, { group: 'Applications', items: [ALL_APPS] }],
  LOAN_OPS: LOAN_OPS_NAV,
  LOAN_OPS_SUPERVISOR: [
    ...LOAN_OPS_NAV, // same screens as loan ops; only the supervisor can confirm (checked in the API)
    { group: 'Integrations', items: [{ href: `${ADMIN_URL}/simulators`, label: 'Simulated services', icon: 'plug' }] },
  ],
};

/** The full sidebar for a role. The admin console link (simulator toggles) is shown to the loan ops supervisor only. */
export function navFor(role: Role): NavGroupDef[] {
  return BASE[role];
}
