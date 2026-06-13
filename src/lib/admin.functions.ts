// Admin server functions. All routes require admin role.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Forbidden");
}

// ---------- ME / role check ----------

export const checkIsAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    return { isAdmin: !!data };
  });

// ---------- USERS ----------

export const listUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { search?: string }) => ({ search: input?.search?.slice(0, 100) ?? "" }))
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let q = supabaseAdmin
      .from("profiles")
      .select("id, email, full_name, telegram_id, telegram_username, referred_by, created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (data.search) q = q.ilike("email", `%${data.search}%`);
    const { data: profiles, error } = await q;
    if (error) throw new Error(error.message);

    const ids = (profiles ?? []).map((p) => p.id);
    const [{ data: plans }, { data: refs }] = await Promise.all([
      supabaseAdmin.from("user_plans").select("user_id, plan, started_at, expires_at").in("user_id", ids),
      supabaseAdmin.from("profiles").select("referred_by").in("referred_by", ids),
    ]);

    const planMap = new Map((plans ?? []).map((p: any) => [p.user_id, p]));
    const refCount = new Map<string, number>();
    for (const r of refs ?? []) {
      if (r.referred_by) refCount.set(r.referred_by, (refCount.get(r.referred_by) ?? 0) + 1);
    }

    return {
      users: (profiles ?? []).map((p) => ({
        ...p,
        plan: planMap.get(p.id)?.plan ?? "free",
        started_at: planMap.get(p.id)?.started_at ?? null,
        expires_at: planMap.get(p.id)?.expires_at ?? null,
        referral_count: refCount.get(p.id) ?? 0,
      })),
    };
  });

export const setUserPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { user_id: string; plan: "free" | "premium" | "vip" }) => input)
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("user_plans")
      .upsert(
        { user_id: data.user_id, plan: data.plan, updated_at: new Date().toISOString() },
        { onConflict: "user_id" },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getUserSignals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { user_id: string }) => input)
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signals, error } = await supabaseAdmin
      .from("signals")
      .select("*")
      .eq("user_id", data.user_id)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return { signals: signals ?? [] };
  });

// ---------- PAYMENTS ----------

export const listSubscriptions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { status?: string }) => ({ status: input?.status ?? "pending" }))
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin.from("subscriptions").select("*").order("created_at", { ascending: false }).limit(200);
    if (data.status !== "all") q = q.eq("status", data.status);
    const { data: subs, error } = await q;
    if (error) throw new Error(error.message);
    return { subscriptions: subs ?? [] };
  });

export const activateSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { subscription_id: string }) => input)
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: sub, error: e1 } = await supabaseAdmin
      .from("subscriptions").select("*").eq("id", data.subscription_id).single();
    if (e1 || !sub) throw new Error(e1?.message ?? "Subscription not found");

    const planLower = String(sub.plan).toLowerCase();
    const plan = planLower.includes("vip") ? "vip" : planLower.includes("premium") ? "premium" : "free";
    const now = new Date();
    const expires = new Date(now.getTime() + 30 * 24 * 3600 * 1000);

    const [{ error: e2 }, { error: e3 }] = await Promise.all([
      supabaseAdmin.from("subscriptions").update({
        status: "active",
        updated_at: now.toISOString(),
      }).eq("id", data.subscription_id),
      supabaseAdmin.from("user_plans").upsert({
        user_id: sub.user_id,
        plan,
        started_at: now.toISOString(),
        expires_at: expires.toISOString(),
        updated_at: now.toISOString(),
      }, { onConflict: "user_id" }),
    ]);
    if (e2) throw new Error(e2.message);
    if (e3) throw new Error(e3.message);

    // Notify user on Telegram if we have an ID
    try {
      const { data: profile } = await supabaseAdmin
        .from("profiles").select("telegram_id").eq("id", sub.user_id).maybeSingle();
      if (profile?.telegram_id) {
        const { sendTelegramMessage } = await import("./telegram.server");
        await sendTelegramMessage(profile.telegram_id, [
          `🎉 YOUR ${sub.plan.toUpperCase()} IS NOW ACTIVE!`,
          "━━━━━━━━━━━━━━━━━━━━",
          "✅ Live SMC signals ON",
          "✅ Full Entry/SL/TP unlocked",
          "✅ Telegram alerts enabled",
          "Visit: https://tradelytics-ai.lovable.app",
          "━━━━━━━━━━━━━━━━━━━━",
        ].join("\n"));
      }
    } catch (e) { console.error("[admin] telegram notify failed", e); }

    return { ok: true };
  });

export const rejectSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { subscription_id: string; reason: string }) => ({
    subscription_id: input.subscription_id,
    reason: String(input.reason ?? "").slice(0, 500),
  }))
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: sub, error } = await supabaseAdmin
      .from("subscriptions").update({ status: "rejected" }).eq("id", data.subscription_id)
      .select("user_id, plan").single();
    if (error) throw new Error(error.message);

    try {
      const { data: profile } = await supabaseAdmin
        .from("profiles").select("telegram_id").eq("id", sub.user_id).maybeSingle();
      if (profile?.telegram_id) {
        const { sendTelegramMessage } = await import("./telegram.server");
        await sendTelegramMessage(profile.telegram_id,
          `❌ Your ${sub.plan} payment was rejected.\nReason: ${data.reason || "Not specified"}\nContact @TOFIFX1 on Telegram.`);
      }
    } catch (e) { console.error("[admin] reject notify failed", e); }
    return { ok: true };
  });

export const getProofSignedUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { path: string }) => input)
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const path = data.path.replace(/^.*payment-proofs\//, "");
    const { data: signed } = await supabaseAdmin.storage.from("payment-proofs").createSignedUrl(path, 3600);
    return { url: signed?.signedUrl ?? null };
  });

// ---------- SIGNALS ----------

export const listAllSignals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("signals").select("*").order("created_at", { ascending: false }).limit(300);
    if (error) throw new Error(error.message);
    return { signals: data ?? [] };
  });

export const markSignalOutcome = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { signal_id: string; outcome: "TP1" | "TP2" | "TP3" | "SL" }) => input)
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: signal, error: e1 } = await supabaseAdmin
      .from("signals")
      .select("user_id, pair, direction, entry, sl, tp1, tp2, tp3, created_at, generated_at")
      .eq("id", data.signal_id)
      .single();
    if (e1 || !signal) throw new Error(e1?.message ?? "Signal not found");

    const { calcPips } = await import("./telegram.server");

    const isFinal = data.outcome === "TP3" || data.outcome === "SL";
    const target =
      data.outcome === "SL" ? Number(signal.sl) :
      data.outcome === "TP1" ? Number(signal.tp1) :
      data.outcome === "TP2" ? Number(signal.tp2) :
      Number(signal.tp3);
    const pips = calcPips(signal.pair, signal.entry, target);
    const rMultiple =
      data.outcome === "SL" ? -1 :
      data.outcome === "TP1" ? 1 :
      data.outcome === "TP2" ? 2 : 3;

    const now = new Date();
    const openedAt = new Date(signal.generated_at ?? signal.created_at);
    const durationMs = now.getTime() - openedAt.getTime();
    const mins = Math.max(1, Math.round(durationMs / 60000));
    const duration =
      mins < 60 ? `${mins}m`
      : mins < 1440 ? `${Math.floor(mins / 60)}h ${mins % 60}m`
      : `${Math.floor(mins / 1440)}d ${Math.floor((mins % 1440) / 60)}h`;

    const patch: Record<string, unknown> & { [k: string]: unknown } = { outcome: data.outcome };
    if (data.outcome === "TP1") {
      patch.tp1_hit = true;
    } else if (data.outcome === "TP2") {
      patch.tp1_hit = true;
      patch.tp2_hit = true;
    } else if (data.outcome === "TP3") {
      patch.tp1_hit = true;
      patch.tp2_hit = true;
      patch.tp3_hit = true;
      patch.status = "closed";
      patch.result = "win";
      patch.pips = pips;
      patch.r_multiple = rMultiple;
      patch.duration = duration;
      patch.closed_at = now.toISOString();
    } else if (data.outcome === "SL") {
      patch.sl_hit = true;
      patch.status = "closed";
      patch.result = "loss";
      patch.pips = -pips;
      patch.r_multiple = -1;
      patch.duration = duration;
      patch.closed_at = now.toISOString();
    }
    void isFinal;

    const { error: e2 } = await supabaseAdmin.from("signals").update(patch as never).eq("id", data.signal_id);
    if (e2) throw new Error(e2.message);

    try {
      const { sendRichOutcome } = await import("./telegram.server");
      const { data: profile } = await supabaseAdmin
        .from("profiles").select("telegram_id").eq("id", signal.user_id).maybeSingle();
      await sendRichOutcome(
        data.outcome,
        {
          pair: signal.pair,
          direction: signal.direction === "LONG" ? "BUY" : "SELL",
          entry: signal.entry,
          sl: signal.sl,
          tp1: signal.tp1,
          tp2: signal.tp2,
          tp3: signal.tp3,
          pips,
          rMultiple,
          duration,
        },
        profile?.telegram_id ?? null,
      );
    } catch (e) { console.error("[admin] tg outcome notify failed", e); }

    return { ok: true };
  });

export const getSignalStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("signals").select("pair, outcome, status");
    if (error) throw new Error(error.message);
    const total = data?.length ?? 0;
    const closed = data?.filter((s) => s.status === "closed") ?? [];
    const wins = closed.filter((s) => s.outcome && s.outcome !== "SL").length;
    const winRate = closed.length ? Math.round((wins / closed.length) * 100) : 0;
    const byPair: Record<string, { wins: number; losses: number }> = {};
    for (const s of closed) {
      byPair[s.pair] ||= { wins: 0, losses: 0 };
      if (s.outcome === "SL") byPair[s.pair].losses++; else byPair[s.pair].wins++;
    }
    const best = Object.entries(byPair)
      .map(([pair, v]) => ({ pair, ...v, total: v.wins + v.losses, winRate: Math.round(v.wins/(v.wins+v.losses)*100) }))
      .sort((a, b) => b.winRate - a.winRate).slice(0, 5);
    return { total, closed: closed.length, wins, winRate, bestPairs: best };
  });

// ---------- SUPPORT TICKETS ----------

export const listTickets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("support_tickets").select("*").order("created_at", { ascending: false }).limit(200);
    if (error) throw new Error(error.message);
    return { tickets: data ?? [] };
  });

export const replyTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { ticket_id: string; reply: string; close?: boolean }) => ({
    ticket_id: input.ticket_id,
    reply: String(input.reply ?? "").slice(0, 4000),
    close: !!input.close,
  }))
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: t, error } = await supabaseAdmin.from("support_tickets")
      .update({
        reply: data.reply,
        replied_at: new Date().toISOString(),
        status: data.close ? "closed" : "replied",
      })
      .eq("id", data.ticket_id)
      .select("user_id, email, subject").single();
    if (error) throw new Error(error.message);

    try {
      if (t?.user_id) {
        const { data: profile } = await supabaseAdmin
          .from("profiles").select("telegram_id").eq("id", t.user_id).maybeSingle();
        if (profile?.telegram_id) {
          const { sendTelegramMessage } = await import("./telegram.server");
          await sendTelegramMessage(profile.telegram_id,
            `💬 Support reply for "${t.subject}":\n\n${data.reply}`);
        }
      }
    } catch (e) { console.error("[admin] ticket notify failed", e); }
    return { ok: true };
  });

export const closeTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { ticket_id: string }) => input)
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("support_tickets")
      .update({ status: "closed" }).eq("id", data.ticket_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------- BROADCAST ----------

export const broadcastMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { message: string; audience: "all" | "premium" | "vip" }) => ({
    message: String(input.message ?? "").slice(0, 4000),
    audience: input.audience,
  }))
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    if (!data.message.trim()) throw new Error("Message required");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let q = supabaseAdmin.from("user_plans").select("user_id, plan");
    if (data.audience === "premium") q = q.eq("plan", "premium");
    else if (data.audience === "vip") q = q.eq("plan", "vip");
    const { data: plans, error } = await q;
    if (error) throw new Error(error.message);

    const ids = (plans ?? []).map((p: any) => p.user_id);
    if (ids.length === 0) return { sent: 0 };

    const { data: profiles } = await supabaseAdmin
      .from("profiles").select("telegram_id").in("id", ids).not("telegram_id", "is", null);

    const { sendTelegramMessage } = await import("./telegram.server");
    let sent = 0;
    for (const p of profiles ?? []) {
      if (!p.telegram_id) continue;
      const res = await sendTelegramMessage(p.telegram_id, data.message);
      if (res.ok) sent++;
    }
    return { sent, targeted: profiles?.length ?? 0 };
  });

// ---------- ANALYTICS ----------

export const getAnalytics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0,0,0,0);

    const [usersRes, plansRes, subsRes, signalsRes] = await Promise.all([
      supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("user_plans").select("plan"),
      supabaseAdmin.from("subscriptions").select("amount, status, created_at").eq("status", "active"),
      supabaseAdmin.from("signals").select("status, outcome, created_at"),
    ]);

    const totalUsers = usersRes.count ?? 0;
    const activeSubs = (plansRes.data ?? []).filter((p: any) => p.plan !== "free").length;
    const revenueMonth = (subsRes.data ?? [])
      .filter((s: any) => new Date(s.created_at) >= monthStart)
      .reduce((sum: number, s: any) => sum + Number(s.amount || 0), 0);

    const closed = (signalsRes.data ?? []).filter((s: any) => s.status === "closed");
    const wins = closed.filter((s: any) => s.outcome && s.outcome !== "SL").length;
    const winRate = closed.length ? Math.round((wins / closed.length) * 100) : 0;

    // 6-month performance series
    const months: { label: string; signals: number; wins: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
      const label = d.toLocaleString("en", { month: "short" });
      const next = new Date(d); next.setMonth(next.getMonth() + 1);
      const slice = (signalsRes.data ?? []).filter((s: any) => {
        const t = new Date(s.created_at);
        return t >= d && t < next;
      });
      months.push({
        label,
        signals: slice.length,
        wins: slice.filter((s: any) => s.outcome && s.outcome !== "SL").length,
      });
    }

    return { totalUsers, activeSubs, revenueMonth, winRate, months };
  });
