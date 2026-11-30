/**
 * Fair collection contact rules (PRD LND-CLX-007). The whole rule is this one constant: calls are allowed from
 * 08:00 to 20:00 Asia/Manila (20:00 itself is outside), Monday to Saturday, at most 3 calls per account per day.
 */
export const CONTACT_RULES = {
  version: 'FCR-1',
  timeZone: 'Asia/Manila',
  startHour: 8,
  endHour: 20,
  /** 0 = Sunday ... 6 = Saturday. */
  allowedWeekdays: [1, 2, 3, 4, 5, 6],
  maxCallsPerDay: 3,
  label: 'Calls 8:00 AM to 8:00 PM, Monday to Saturday (Manila time), at most 3 per account per day',
} as const;

const WEEKDAY: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** Wall-clock parts of an instant in Manila. */
export function manilaParts(now: Date): { date: string; weekday: number; hour: number; minute: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: CONTACT_RULES.timeZone, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(now).map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, weekday: WEEKDAY[parts.weekday], hour: Number(parts.hour), minute: Number(parts.minute) };
}

/** Why a call may not be made now, in words a collector reads; null when the call is allowed. */
export function callBlockReason(now: Date, callsToday: number): string | null {
  const t = manilaParts(now);
  if (!(CONTACT_RULES.allowedWeekdays as readonly number[]).includes(t.weekday)) {
    return 'Calls are not allowed on Sundays. Permitted contact hours are 8:00 AM to 8:00 PM, Monday to Saturday.';
  }
  if (t.hour < CONTACT_RULES.startHour || t.hour >= CONTACT_RULES.endHour) {
    return 'Outside permitted contact hours. Calls are allowed from 8:00 AM to 8:00 PM, Manila time.';
  }
  if (callsToday >= CONTACT_RULES.maxCallsPerDay) {
    return `Daily contact limit reached (${callsToday} of ${CONTACT_RULES.maxCallsPerDay} calls today). Try again tomorrow.`;
  }
  return null;
}
