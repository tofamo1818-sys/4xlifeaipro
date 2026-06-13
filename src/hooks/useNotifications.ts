import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { NotifyType, NotifyPayload } from "@/lib/notify";

export interface NotificationItem {
  id: string;
  type: NotifyType;
  message: string;
  pair: string | null;
  read: boolean;
  created_at: string;
}

const LOCAL_KEY = "4xlife:notifications";
const MAX = 50;

function loadLocal(): NotificationItem[] {
  try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]"); } catch { return []; }
}
function saveLocal(items: NotificationItem[]) {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(items.slice(0, MAX))); } catch {}
}

export function useNotifications() {
  const { user } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);

  // Load from DB (logged in) or localStorage (guest)
  useEffect(() => {
    let cancelled = false;
    if (!user) {
      setItems(loadLocal());
      return;
    }
    (async () => {
      const { data } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(MAX);
      if (!cancelled && data) setItems(data as NotificationItem[]);
    })();
    return () => { cancelled = true; };
  }, [user]);

  // Realtime
  useEffect(() => {
    if (!user) return;
    // Unique channel name per mount — reusing the same topic across multiple
    // components throws "cannot add postgres_changes callbacks after subscribe()"
    const ch = supabase
      .channel(`notifications:${user.id}:${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        (payload) => {
          setItems((prev) => {
            if (payload.eventType === "INSERT") {
              const row = payload.new as NotificationItem;
              if (prev.some((p) => p.id === row.id)) return prev;
              return [row, ...prev].slice(0, MAX);
            }
            if (payload.eventType === "UPDATE") {
              const row = payload.new as NotificationItem;
              return prev.map((p) => (p.id === row.id ? row : p));
            }
            if (payload.eventType === "DELETE") {
              const row = payload.old as NotificationItem;
              return prev.filter((p) => p.id !== row.id);
            }
            return prev;
          });
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user]);

  const persistLocal = (next: NotificationItem[]) => { saveLocal(next); return next; };

  const add = useCallback(async (p: NotifyPayload) => {
    // Notifications for signed-in users are created server-side (e.g. signal generation).
    // Locally store a copy for anonymous/guest users only.
    if (!user) {
      const item: NotificationItem = {
        id: crypto.randomUUID(),
        type: p.type, message: p.message, pair: p.pair ?? null,
        read: false, created_at: new Date().toISOString(),
      };
      setItems((prev) => persistLocal([item, ...prev].slice(0, MAX)));
    }
  }, [user]);

  const markRead = useCallback(async (id: string) => {
    setItems((prev) => {
      const next = prev.map((p) => (p.id === id ? { ...p, read: true } : p));
      if (!user) persistLocal(next);
      return next;
    });
    if (user) await supabase.from("notifications").update({ read: true }).eq("id", id);
  }, [user]);

  const markAllRead = useCallback(async () => {
    setItems((prev) => {
      const next = prev.map((p) => ({ ...p, read: true }));
      if (!user) persistLocal(next);
      return next;
    });
    if (user) await supabase.from("notifications").update({ read: true }).eq("user_id", user.id).eq("read", false);
  }, [user]);

  const clearAll = useCallback(async () => {
    setItems([]);
    if (user) await supabase.from("notifications").delete().eq("user_id", user.id);
    else saveLocal([]);
  }, [user]);

  // Listen for global notify events
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<NotifyPayload>).detail;
      if (detail?.type && detail?.message) add(detail);
    };
    window.addEventListener("4xlife:notify", handler);
    return () => window.removeEventListener("4xlife:notify", handler);
  }, [add]);

  const unread = items.filter((i) => !i.read).length;

  return { items, unread, add, markRead, markAllRead, clearAll };
}
