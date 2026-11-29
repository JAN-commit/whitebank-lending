'use client';
import { dateTime, ROLE_LABEL, STATUS_META } from '@whitebank/ui/format';
import { activityLabel, activitySummary } from './activity-text';
import type { Activity, Role, Status } from '@whitebank/ui/types';
import { Card } from '@whitebank/ui/ui';

export function HistoryPanel({ activities }: { activities: Activity[] }) {
  return (
    <Card title="Case history" tag={`${activities.length} events`}>
      {/* Newest first; a long history scrolls inside the card instead of stretching the page. Focusable so it scrolls by keyboard. */}
      <ul className="hist hist-scroll" tabIndex={0} aria-label="Case history, newest first">
        {[...activities].reverse().map((a) => {
          const s = activitySummary(a);
          return (
            <li key={a.id}>
              <b>{a.actorName}</b> {activityLabel(a.action, a.details as Record<string, unknown>).replace(/^./, (c) => c.toLowerCase())}
              {s && <span className="muted"> - {s}</span>}
              <small>
                {a.actorRole === 'SYSTEM' ? 'System' : ROLE_LABEL[a.actorRole as Role]} - {dateTime(a.createdAt)}
                {a.toStatus && a.fromStatus !== a.toStatus && <> - {STATUS_META[a.toStatus as Status]?.label ?? a.toStatus}</>}
              </small>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
