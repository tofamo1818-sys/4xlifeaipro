import { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { useNotifications, type NotificationItem } from "@/hooks/useNotifications";

const ICONS: Record<NotificationItem["type"], string> = {
  new_signal: "🚨",
  tp1_hit: "✅",
  tp2_hit: "✅",
  tp3_hit: "🎯",
  sl_hit: "❌",
  scan_complete: "📊",
  plan_activated: "💎",
  price_alert: "🔔",
  support_reply: "🎫",
};

const LABELS: Record<NotificationItem["type"], string> = {
  new_signal: "New Signal",
  tp1_hit: "TP1 Hit",
  tp2_hit: "TP2 Hit",
  tp3_hit: "TP3 Hit",
  sl_hit: "SL Hit",
  scan_complete: "Scan Complete",
  plan_activated: "Plan Activated",
  price_alert: "Price Alert",
  support_reply: "Support Reply",
};

function timeAgo(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return `${Math.floor(diff)}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} hr ago`;
  return `${Math.floor(diff / 86400)} d ago`;
}

interface Props { mobile?: boolean }

export function NotificationBell({ mobile = false }: Props) {
  const { items, unread, markRead, markAllRead, clearAll } = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  const badge = unread > 99 ? "99+" : String(unread);
  const size = mobile ? "size-9" : "size-8";

  return (
    <div ref={ref} className="relative">
      <button
        aria-label="Notifications"
        onClick={() => setOpen((v) => !v)}
        className={`relative grid ${size} place-items-center rounded-md border border-border bg-card/60 text-muted-foreground hover:text-foreground transition-colors`}
      >
        <Bell className="size-4" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 grid min-w-[18px] h-[18px] place-items-center rounded-full bg-red-500 px-1 font-mono text-[9px] font-bold text-white shadow-[0_0_8px_rgba(239,68,68,0.7)]">
            {badge}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-[340px] max-w-[92vw] overflow-hidden rounded-lg border border-border/70 bg-background/95 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-border/60 px-3 py-2">
            <span className="font-mono text-[11px] font-bold tracking-widest text-foreground">NOTIFICATIONS</span>
            <button
              onClick={markAllRead}
              disabled={unread === 0}
              className="inline-flex items-center gap-1 rounded px-2 py-1 font-mono text-[10px] font-bold tracking-widest text-accent-cyan hover:bg-accent-cyan/10 disabled:text-muted-foreground disabled:hover:bg-transparent"
            >
              <CheckCheck className="size-3" /> MARK ALL READ
            </button>
          </div>

          <div className="max-h-[60vh] overflow-y-auto">
            {items.length === 0 ? (
              <div className="px-3 py-10 text-center font-mono text-[11px] text-muted-foreground">
                No notifications yet
              </div>
            ) : (
              <ul className="divide-y divide-border/40">
                {items.map((n) => (
                  <li key={n.id}>
                    <button
                      onClick={() => !n.read && markRead(n.id)}
                      className={`flex w-full items-start gap-3 px-3 py-2.5 text-left transition-colors hover:bg-card/60 ${
                        n.read ? "opacity-60" : ""
                      }`}
                    >
                      <span className="mt-0.5 text-base leading-none">{ICONS[n.type]}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`font-mono text-[10px] font-bold tracking-widest ${n.read ? "text-muted-foreground" : "text-accent-cyan"}`}>
                            {LABELS[n.type].toUpperCase()}
                          </span>
                          {n.pair && (
                            <span className="rounded border border-border bg-muted/40 px-1.5 py-0.5 font-mono text-[9px] font-bold text-foreground">
                              {n.pair}
                            </span>
                          )}
                          {!n.read && <span className="ml-auto size-1.5 rounded-full bg-accent-cyan" />}
                        </div>
                        <p className={`mt-0.5 text-xs ${n.read ? "text-muted-foreground" : "text-foreground"}`}>
                          {n.message}
                        </p>
                        <p className="mt-1 font-mono text-[10px] text-muted-foreground">{timeAgo(n.created_at)}</p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {items.length > 0 && (
            <div className="flex items-center justify-end border-t border-border/60 px-3 py-2">
              <button
                onClick={clearAll}
                className="inline-flex items-center gap-1 rounded px-2 py-1 font-mono text-[10px] font-bold tracking-widest text-red-400 hover:bg-red-500/10"
              >
                <Trash2 className="size-3" /> CLEAR ALL
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
