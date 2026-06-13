import { createFileRoute, useNavigate, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  checkIsAdmin, listUsers, setUserPlan, getUserSignals,
  listSubscriptions, activateSubscription, rejectSubscription, getProofSignedUrl,
  listAllSignals, markSignalOutcome, getSignalStats,
  listTickets, replyTicket, closeTicket,
  broadcastMessage, getAnalytics,
} from "@/lib/admin.functions";

export const Route = createFileRoute("/admin")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/" });
  },
  component: AdminPage,
});

function AdminPage() {
  const navigate = useNavigate();
  const isAdminFn = useServerFn(checkIsAdmin);
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    isAdminFn().then((r) => {
      if (!r.isAdmin) { navigate({ to: "/" }); return; }
      setAllowed(true);
    }).catch(() => navigate({ to: "/" })).finally(() => setLoading(false));
  }, [isAdminFn, navigate]);

  if (loading) return <div className="p-10 text-center text-muted-foreground">Checking access…</div>;
  if (!allowed) return null;

  return (
    <div className="min-h-screen px-4 py-6 md:px-8 md:py-10">
      <div className="mx-auto max-w-[1400px] space-y-6">
        <header>
          <h1 className="font-mono text-2xl font-bold tracking-widest text-foreground">ADMIN DASHBOARD</h1>
          <p className="mt-1 text-xs text-muted-foreground">Restricted access · admin role only</p>
        </header>

        <AdminTabs />
      </div>
    </div>
  );
}

function RedDot({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="ml-1.5 inline-block size-2 rounded-full bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.8)]" aria-label="new" />
  );
}

function AdminTabs() {
  const [counts, setCounts] = useState({ payments: 0, tickets: 0 });

  useEffect(() => {
    let stop = false;
    const load = async () => {
      try {
        const [p, t] = await Promise.all([
          supabase.from("subscriptions").select("id", { count: "exact", head: true }).eq("status", "pending"),
          supabase.from("support_tickets").select("id", { count: "exact", head: true }).neq("status", "closed"),
        ]);
        if (!stop) setCounts({ payments: p.count ?? 0, tickets: t.count ?? 0 });
      } catch { /* noop */ }
    };
    load();
    const iv = setInterval(load, 30000);
    return () => { stop = true; clearInterval(iv); };
  }, []);

  return (
    <Tabs defaultValue="users">
      <TabsList className="flex flex-wrap">
        <TabsTrigger value="users">Users</TabsTrigger>
        <TabsTrigger value="payments">Payments<RedDot show={counts.payments > 0} /></TabsTrigger>
        <TabsTrigger value="signals">Signals</TabsTrigger>
        <TabsTrigger value="tickets">Tickets<RedDot show={counts.tickets > 0} /></TabsTrigger>
        <TabsTrigger value="broadcast">Broadcast</TabsTrigger>
        <TabsTrigger value="analytics">Analytics</TabsTrigger>
      </TabsList>
      <TabsContent value="users"><UsersTab /></TabsContent>
      <TabsContent value="payments"><PaymentsTab /></TabsContent>
      <TabsContent value="signals"><SignalsTab /></TabsContent>
      <TabsContent value="tickets"><TicketsTab /></TabsContent>
      <TabsContent value="broadcast"><BroadcastTab /></TabsContent>
      <TabsContent value="analytics"><AnalyticsTab /></TabsContent>
    </Tabs>
  );
}

// ---------- USERS ----------
function UsersTab() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const fn = useServerFn(listUsers);
  const setPlanFn = useServerFn(setUserPlan);
  const userSignalsFn = useServerFn(getUserSignals);
  const [signalsFor, setSignalsFor] = useState<{ email: string; signals: any[] } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-users", search],
    queryFn: () => fn({ data: { search } }),
  });

  const m = useMutation({
    mutationFn: (v: { user_id: string; plan: "free" | "premium" | "vip" }) => setPlanFn({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-users"] }),
  });

  return (
    <div className="space-y-4">
      <Input placeholder="Search by email" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-md" />
      {isLoading ? <p className="text-xs text-muted-foreground">Loading…</p> : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted/40 text-left font-mono uppercase tracking-widest">
              <tr>
                <th className="p-2">Email</th><th className="p-2">Plan</th><th className="p-2">Joined</th>
                <th className="p-2">Telegram</th><th className="p-2">Refs</th><th className="p-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data?.users.map((u: any) => (
                <tr key={u.id} className="border-t border-border">
                  <td className="p-2">{u.email}</td>
                  <td className="p-2"><Badge variant="secondary">{u.plan}</Badge></td>
                  <td className="p-2">{new Date(u.created_at).toLocaleDateString()}</td>
                  <td className="p-2">{u.telegram_id ?? u.telegram_username ?? "—"}</td>
                  <td className="p-2">{u.referral_count}</td>
                  <td className="p-2">
                    <div className="flex gap-2">
                      <Select value={u.plan} onValueChange={(plan: any) => m.mutate({ user_id: u.id, plan })}>
                        <SelectTrigger className="h-7 w-28 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="free">free</SelectItem>
                          <SelectItem value="premium">premium</SelectItem>
                          <SelectItem value="vip">vip</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button size="sm" variant="outline" onClick={async () => {
                        const r = await userSignalsFn({ data: { user_id: u.id } });
                        setSignalsFor({ email: u.email, signals: r.signals });
                      }}>Signals</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {signalsFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="max-h-[80vh] w-full max-w-3xl overflow-auto rounded-lg border border-border bg-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-mono text-sm">Signals — {signalsFor.email}</h3>
              <Button size="sm" variant="ghost" onClick={() => setSignalsFor(null)}>Close</Button>
            </div>
            <table className="w-full text-xs">
              <thead><tr className="text-left text-muted-foreground"><th>Pair</th><th>Dir</th><th>Entry</th><th>Status</th><th>Outcome</th></tr></thead>
              <tbody>
                {signalsFor.signals.map((s) => (
                  <tr key={s.id} className="border-t border-border">
                    <td>{s.pair}</td><td>{s.direction}</td><td>{s.entry}</td><td>{s.status}</td><td>{s.outcome ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- PAYMENTS ----------
function PaymentsTab() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"pending" | "active" | "rejected" | "all">("pending");
  const listFn = useServerFn(listSubscriptions);
  const activateFn = useServerFn(activateSubscription);
  const rejectFn = useServerFn(rejectSubscription);
  const proofFn = useServerFn(getProofSignedUrl);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-subs", filter],
    queryFn: () => listFn({ data: { status: filter } }),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin-subs"] });
  const act = useMutation({ mutationFn: (id: string) => activateFn({ data: { subscription_id: id } }), onSuccess: invalidate });
  const rej = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      rejectFn({ data: { subscription_id: id, reason } }),
    onSuccess: invalidate,
  });

  const explorer = (network: string, hash: string) =>
    network === "BEP20"
      ? `https://bscscan.com/tx/${hash}`
      : `https://tronscan.org/#/transaction/${hash}`;

  return (
    <div className="space-y-4">
      <Select value={filter} onValueChange={(v: any) => setFilter(v)}>
        <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="pending">Pending</SelectItem>
          <SelectItem value="active">Active</SelectItem>
          <SelectItem value="rejected">Rejected</SelectItem>
          <SelectItem value="all">All</SelectItem>
        </SelectContent>
      </Select>
      {isLoading ? <p className="text-xs text-muted-foreground">Loading…</p> : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-xs">
            <thead className="bg-muted/40 text-left font-mono uppercase tracking-widest">
              <tr>
                <th className="p-2">Email</th><th className="p-2">Plan</th><th className="p-2">Amount</th>
                <th className="p-2">Net</th><th className="p-2">TX</th><th className="p-2">Proof</th>
                <th className="p-2">TG</th><th className="p-2">Submitted</th><th className="p-2">Status</th>
                <th className="p-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data?.subscriptions.map((s: any) => (
                <tr key={s.id} className="border-t border-border align-top">
                  <td className="p-2">{s.email ?? "—"}</td>
                  <td className="p-2">{s.plan}</td>
                  <td className="p-2">${s.amount}</td>
                  <td className="p-2">{s.network}</td>
                  <td className="p-2">
                    <a href={explorer(s.network, s.tx_hash)} target="_blank" rel="noreferrer"
                       className="break-all text-accent-cyan hover:underline">{s.tx_hash.slice(0, 14)}…</a>
                  </td>
                  <td className="p-2">
                    {s.screenshot_url ? (
                      <Button size="sm" variant="outline" onClick={async () => {
                        const { url } = await proofFn({ data: { path: s.screenshot_url } });
                        if (url) window.open(url, "_blank");
                      }}>View</Button>
                    ) : "—"}
                  </td>
                  <td className="p-2">{s.telegram_username ?? "—"}</td>
                  <td className="p-2 whitespace-nowrap">{new Date(s.created_at).toLocaleString()}</td>
                  <td className="p-2"><Badge>{s.status}</Badge></td>
                  <td className="p-2">
                    {s.status === "pending" && (
                      <div className="flex gap-1">
                        <Button size="sm" onClick={() => act.mutate(s.id)} disabled={act.isPending}>Activate</Button>
                        <Button size="sm" variant="destructive" onClick={() => {
                          const reason = window.prompt("Rejection reason?");
                          if (reason !== null) rej.mutate({ id: s.id, reason });
                        }}>Reject</Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------- SIGNALS ----------
function SignalsTab() {
  const qc = useQueryClient();
  const listFn = useServerFn(listAllSignals);
  const markFn = useServerFn(markSignalOutcome);
  const statsFn = useServerFn(getSignalStats);

  const { data } = useQuery({ queryKey: ["admin-signals"], queryFn: () => listFn() });
  const { data: stats } = useQuery({ queryKey: ["admin-signal-stats"], queryFn: () => statsFn() });

  const m = useMutation({
    mutationFn: (v: { signal_id: string; outcome: "TP1"|"TP2"|"TP3"|"SL" }) => markFn({ data: v }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-signals"] });
      qc.invalidateQueries({ queryKey: ["admin-signal-stats"] });
    },
  });

  return (
    <div className="space-y-4">
      {stats && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard label="Total" value={stats.total} />
          <StatCard label="Closed" value={stats.closed} />
          <StatCard label="Wins" value={stats.wins} />
          <StatCard label="Win Rate" value={`${stats.winRate}%`} accent />
        </div>
      )}
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-xs">
          <thead className="bg-muted/40 text-left font-mono uppercase tracking-widest">
            <tr>
              <th className="p-2">Pair</th><th className="p-2">Dir</th><th className="p-2">Entry</th>
              <th className="p-2">SL</th><th className="p-2">TP1/2/3</th>
              <th className="p-2">Score</th><th className="p-2">Status</th><th className="p-2">Outcome</th>
              <th className="p-2">Mark</th>
            </tr>
          </thead>
          <tbody>
            {data?.signals.map((s: any) => (
              <tr key={s.id} className="border-t border-border">
                <td className="p-2">{s.pair}</td>
                <td className="p-2">{s.direction}</td>
                <td className="p-2">{s.entry}</td>
                <td className="p-2 text-red-400">{s.sl}</td>
                <td className="p-2 text-emerald-400">{s.tp1} / {s.tp2} / {s.tp3}</td>
                <td className="p-2">{s.score}</td>
                <td className="p-2"><Badge variant="secondary">{s.status}</Badge></td>
                <td className="p-2">{s.outcome ?? "—"}</td>
                <td className="p-2">
                  <div className="flex flex-wrap gap-1">
                    {(["TP1","TP2","TP3","SL"] as const).map((o) => (
                      <Button key={o} size="sm" variant={o === "SL" ? "destructive" : "outline"}
                              onClick={() => m.mutate({ signal_id: s.id, outcome: o })}>{o}</Button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------- TICKETS ----------
function TicketsTab() {
  const qc = useQueryClient();
  const listFn = useServerFn(listTickets);
  const replyFn = useServerFn(replyTicket);
  const closeFn = useServerFn(closeTicket);
  const [replies, setReplies] = useState<Record<string, string>>({});

  const { data } = useQuery({ queryKey: ["admin-tickets"], queryFn: () => listFn() });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin-tickets"] });
  const r = useMutation({
    mutationFn: (v: { ticket_id: string; reply: string; close?: boolean }) => replyFn({ data: v }),
    onSuccess: invalidate,
  });
  const c = useMutation({ mutationFn: (id: string) => closeFn({ data: { ticket_id: id } }), onSuccess: invalidate });

  return (
    <div className="space-y-3">
      {data?.tickets.map((t: any) => (
        <div key={t.id} className="rounded-lg border border-border bg-card/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-xs"><strong>{t.email}</strong> — {t.subject}</p>
              <p className="text-[10px] text-muted-foreground">{new Date(t.created_at).toLocaleString()}</p>
            </div>
            <Badge variant={t.status === "closed" ? "secondary" : "default"}>{t.status}</Badge>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-xs text-foreground/90">{t.message}</p>
          {t.reply && <p className="mt-2 rounded bg-muted/30 p-2 text-xs text-muted-foreground">↳ {t.reply}</p>}
          {t.status !== "closed" && (
            <div className="mt-3 space-y-2">
              <Textarea
                placeholder="Type reply…"
                value={replies[t.id] ?? ""}
                onChange={(e) => setReplies({ ...replies, [t.id]: e.target.value })}
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={() => r.mutate({ ticket_id: t.id, reply: replies[t.id] ?? "" })}>Send Reply</Button>
                <Button size="sm" variant="outline" onClick={() => c.mutate(t.id)}>Close Ticket</Button>
              </div>
            </div>
          )}
        </div>
      ))}
      {!data?.tickets.length && <p className="text-xs text-muted-foreground">No tickets.</p>}
    </div>
  );
}

// ---------- BROADCAST ----------
function BroadcastTab() {
  const fn = useServerFn(broadcastMessage);
  const [message, setMessage] = useState("");
  const [audience, setAudience] = useState<"all" | "premium" | "vip">("all");
  const m = useMutation({ mutationFn: () => fn({ data: { message, audience } }) });

  return (
    <div className="max-w-2xl space-y-4">
      <Textarea
        placeholder="Broadcast message…"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        rows={6}
      />
      <Select value={audience} onValueChange={(v: any) => setAudience(v)}>
        <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Users</SelectItem>
          <SelectItem value="premium">Premium</SelectItem>
          <SelectItem value="vip">VIP only</SelectItem>
        </SelectContent>
      </Select>
      <Button onClick={() => m.mutate()} disabled={!message.trim() || m.isPending}>
        {m.isPending ? "Sending…" : "Send Broadcast"}
      </Button>
      {m.data && (
        <p className="text-xs text-emerald-400">
          ✅ Sent to {m.data.sent} / {m.data.targeted ?? 0} users
        </p>
      )}
      {m.error && <p className="text-xs text-red-400">{(m.error as Error).message}</p>}
    </div>
  );
}

// ---------- ANALYTICS ----------
function AnalyticsTab() {
  const fn = useServerFn(getAnalytics);
  const { data } = useQuery({ queryKey: ["admin-analytics"], queryFn: () => fn() });
  if (!data) return <p className="text-xs text-muted-foreground">Loading…</p>;
  const maxSignals = Math.max(1, ...data.months.map((m) => m.signals));
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Total Users" value={data.totalUsers} />
        <StatCard label="Active Subs" value={data.activeSubs} />
        <StatCard label="Revenue (mo)" value={`$${data.revenueMonth.toFixed(0)}`} accent />
        <StatCard label="Win Rate" value={`${data.winRate}%`} accent />
      </div>
      <div className="rounded-lg border border-border bg-card/40 p-4">
        <p className="mb-3 font-mono text-xs uppercase tracking-widest text-muted-foreground">Monthly Performance</p>
        <div className="flex items-end gap-3" style={{ height: 160 }}>
          {data.months.map((m) => (
            <div key={m.label} className="flex flex-1 flex-col items-center gap-1">
              <div className="flex w-full flex-1 items-end gap-0.5">
                <div className="flex-1 rounded-t bg-accent-cyan/70"
                     style={{ height: `${(m.signals / maxSignals) * 100}%` }} title={`${m.signals} signals`} />
                <div className="flex-1 rounded-t bg-emerald-500/70"
                     style={{ height: `${(m.wins / maxSignals) * 100}%` }} title={`${m.wins} wins`} />
              </div>
              <span className="text-[10px] text-muted-foreground">{m.label}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex gap-4 text-[10px] text-muted-foreground">
          <span><span className="inline-block size-2 bg-accent-cyan/70" /> Signals</span>
          <span><span className="inline-block size-2 bg-emerald-500/70" /> Wins</span>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, accent }: { label: string; value: any; accent?: boolean }) {
  return (
    <div className="rounded-lg border border-border bg-card/40 p-4">
      <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className={`mt-1 font-mono text-2xl font-bold ${accent ? "text-accent-cyan" : "text-foreground"}`}>{value}</p>
    </div>
  );
}
