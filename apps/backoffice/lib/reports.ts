/**
 * Report formatting (spec reporting "Rates from integer counts"). The API sends integers; these only turn them into
 * text, so there is no rate math in the browser. Pure, unit tested in lib/reports.test.ts.
 */
import { ROLE_LABEL, labelOf } from '@whitebank/ui/format';
import type { Rate } from '@whitebank/ui/types';

/** Tenths of a percent (607) to "60.7%". Null (empty denominator) to "-". */
export const pct = (r: Rate) => (r === null ? '-' : `${Math.floor(r / 10)}.${r % 10}%`);

/** Tenths of an hour (31) to "3.1 h". */
export const hrs = (t: number | null) => (t === null ? '-' : `${Math.floor(t / 10)}.${t % 10} h`);

/** The team (role) that moved a case on, in plain words; the decision engine and other system steps are "System". */
export const teamLabel = (code: string) => (code === 'SYSTEM' ? 'System' : labelOf(ROLE_LABEL, code));
