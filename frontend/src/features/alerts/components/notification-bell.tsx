'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMarkAlertRead, useUnreadCount } from '../hooks/use-alerts';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const { unreadCount, recent, liveAnnouncement } = useUnreadCount();
  const markRead = useMarkAlertRead();
  const badgeText = unreadCount > 99 ? '99+' : String(unreadCount);

  return (
    <div className="relative">
      <div className="sr-only" aria-live="polite">
        {liveAnnouncement}
      </div>
      <button
        type="button"
        aria-label={`Notifications (${unreadCount} unread)`}
        onClick={() => setOpen((prev) => !prev)}
        className="relative inline-flex items-center justify-center rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
      >
        Bell
        {unreadCount > 0 && (
          <span className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
            {badgeText}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 rounded-lg border border-border bg-card p-2 shadow-lg transition-opacity duration-150">
          <div className="flex items-center justify-between px-2 py-1.5">
            <span className="text-xs font-semibold text-foreground">Notifications</span>
            <Link
              href="/alerts"
              onClick={() => setOpen(false)}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              View all
            </Link>
          </div>
          <div className="divide-y divide-border">
            {recent.length === 0 ? (
              <p className="p-3 text-center text-xs text-muted-foreground">No recent alerts</p>
            ) : (
              recent.slice(0, 5).map((item) => (
                <Link
                  key={item.id}
                  href={item.caseId ? `/cases/${item.caseId}/sightings` : '/alerts'}
                  onClick={() => {
                    if (!item.readAt) markRead.mutate(item.id);
                    setOpen(false);
                  }}
                  className="block px-2 py-2 hover:bg-muted/50"
                >
                  <p className={`text-xs ${!item.readAt ? 'font-semibold' : ''}`}>{item.title}</p>
                </Link>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
