/**
 * The simulators screen summary (spec staff-screen-layout "Simulators screen says which services are not normal",
 * polish-ui-production D6). Pure, unit tested in summary.test.ts.
 */
export type Mode = 'normal' | 'outage' | 'timeout';
export interface ServiceRow { service: string; mode: Mode }
export interface ServiceSummary { allNormal: boolean; notNormal: ServiceRow[]; text: string }

/** Says whether every service is normal, or how many are not and which (by display name). */
export function serviceSummary(rows: ServiceRow[], nameOf: (service: string) => string = (s) => s): ServiceSummary {
  const notNormal = rows.filter((r) => r.mode !== 'normal');
  if (notNormal.length === 0) return { allNormal: true, notNormal, text: 'All services are normal.' };
  const names = notNormal.map((r) => nameOf(r.service)).join(', ');
  const n = notNormal.length;
  return { allNormal: false, notNormal, text: `${n} service${n === 1 ? ' is' : 's are'} not normal: ${names}.` };
}
