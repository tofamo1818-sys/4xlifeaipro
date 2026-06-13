import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Activity, Radar, Lock, AlertCircle, Copy, Check, Clock, Zap } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import {
  generateSignal,
  saveSignal,
  listSignals,
  syncSignals,
  type GeneratedSignal,
  type StoredSignal,
} from "@/lib/signals.functions";
import { generateInitialPairs, currentSession } from "@/lib/market-data";

export const Route = createFileRoute("/signals")({
  head: () => ({
    meta: [
      { title: "Signals — 4xLifeAI" },
      { name: "description", content: "Live and verified SMC forex signals with entry, stop loss and take profit levels." },
      { property: "og:title", content: "Signals — 4xLifeAI" },
      { property: "og:description", content: "Live and verified SMC forex signals with entry, stop loss and take profit levels." },
    ],
  }),
  component: SignalsPage,
});

type Tab = "active" | "closed";
const SCAN_PAIRS = ["EURUSD", "GBPUSD", "USDJPY", "GBPJPY", "AUDUSD", "USDCAD", "USDCHF", "XAUUSD"];

function SignalsPage() {
  const [tab, setTab] = useState<Tab>("active");
  const [scanning, setScanning] = useState(false);
  const [active, setActive] = useState<StoredSignal[]>([]);
  const [closed, setClosed] = useState<StoredSignal[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { plan, user } = useAuth();
  const isFree = plan === "free";
  const gen = useServerFn(generateSignal);
  const save = useServerFn(saveSignal);
  const list = useServerFn(listSignals);
  const sync = useServerFn(syncSignals);

  const refresh = useCallback(async () => {
    if (!user) return;
    try {
      const res = await list();
      setActive(res.active);
      setClosed(res.closed);
    } catch (e) {
      console.error(e);
    }
  }, [list, user]);

  // Initial load + poll sync every 30s
  useEffect(() => {
    if (!user) {
      setActive([]); setClosed([]); return;
    }
    refresh();
    const tick = async () => {
      try {
        const res = await sync();
        // Always refresh so CURRENT price / DISTANCE pips stay live, not just on TP/SL hits.
        await refresh();
        if (res.updated.length > 0) {
          for (const s of res.updated) {
            if (s.status === "closed") {
              window.dispatchEvent(new CustomEvent("4xlife:notify", {
                detail: { type: s.outcome === "SL" ? "sl_hit" : "tp3_hit", message: `${s.pair} closed — ${s.outcome}`, pair: s.pair },
              }));
            } else if (s.tp2Hit) {
              window.dispatchEvent(new CustomEvent("4xlife:notify", {
                detail: { type: "tp2_hit", message: `${s.pair} smashed TP2`, pair: s.pair },
              }));
            } else if (s.tp1Hit) {
              window.dispatchEvent(new CustomEvent("4xlife:notify", {
                detail: { type: "tp1_hit", message: `${s.pair} smashed TP1`, pair: s.pair },
              }));
            } else if (s.entryHit) {
              window.dispatchEvent(new CustomEvent("4xlife:notify", {
                detail: { type: "entry_hit", message: `${s.pair} entry hit — position LIVE`, pair: s.pair },
              }));
            }
          }
        }
      } catch (e) { /* ignore poll errors */ }
    };

    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [user, refresh, sync]);

  const handleScan = async () => {
    if (!user) {
      window.dispatchEvent(new CustomEvent("4xlife:open-auth"));
      return;
    }
    setScanning(true);
    setError(null);
    window.dispatchEvent(
      new CustomEvent("4xlife:notify", {
        detail: { type: "scan_complete", message: "Global liquidity scan started." },
      })
    );

    const pairs = generateInitialPairs().filter((p) => SCAN_PAIRS.includes(p.symbol));
    const session = currentSession();

    try {
      const results: GeneratedSignal[] = [];
      for (const p of pairs) {
        try {
          const value = await gen({
            data: {
              pair: p.symbol,
              direction: p.bias.startsWith("BULLISH") ? "LONG" : "SHORT",
              ema50: p.ema50,
              ema200: p.ema200,
              rsi: p.rsi || 50,
              atr: p.atr,
              session,
            },
          });
          results.push(value);
        } catch (reason) {
          console.error(reason);
        }
        await new Promise((r) => setTimeout(r, 900));
      }
      const best = results
        .filter((s) => !s.rejected && s.score >= 6)
        .sort((a, b) => b.score - a.score)
        .slice(0, 1);

      for (const s of best) {
        await save({
          data: {
            pair: s.pair,
            direction: s.direction,
            entry: s.entry,
            sl: s.sl,
            tp1: s.tp1,
            tp2: s.tp2,
            tp3: s.tp3,
            currentPrice: s.currentPrice,
            distancePips: s.distancePips,
            maxDistance: s.maxDistance,
            distanceUnit: s.distanceUnit,
            score: s.score,
            reasoning: s.reasoning,
            checklist: s.checklist as unknown as Record<string, boolean>,
            session,
            generatedAt: s.generatedAt,
          },
        });
      }
      await refresh();
      window.dispatchEvent(
        new CustomEvent("4xlife:notify", {
          detail: { type: "scan_complete", message: best.length ? `Scan complete — best setup: ${best[0].pair} (${best[0].score}/10).` : "Scan complete — no high-probability setup found." },
        })
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Scan failed");
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="min-h-screen px-4 py-6 md:px-8 md:py-10">
      <div className="mx-auto max-w-[1400px] space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Activity className="size-5 text-accent-cyan" />
            <h1 className="font-mono text-sm font-bold tracking-widest text-foreground">SIGNAL ENGINE</h1>
          </div>
        </header>

        <div className="flex gap-1 rounded-lg border border-border bg-card/40 p-1">
          {([
            { id: "active", label: `ACTIVE SIGNALS (${active.length})` },
            { id: "closed", label: `CLOSED VERIFIED (${closed.length})` },
          ] as { id: Tab; label: string }[]).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 rounded-md px-3 py-2 font-mono text-[11px] font-bold tracking-widest transition-colors ${
                tab === t.id ? "bg-accent-cyan/10 text-accent-cyan" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3 rounded-lg border border-border bg-card/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="font-mono text-xs font-bold tracking-widest text-foreground">SMC Algorithmic Watch</div>
            <p className="text-xs text-muted-foreground">
              4xLifeAI Engine scans live market structure, detects liquidity zones, and tracks signals automatically until TP3 or SL.
            </p>
          </div>
          <button
            onClick={handleScan}
            disabled={scanning}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md border border-accent-cyan/40 bg-accent-cyan/10 px-4 py-2 font-mono text-[11px] font-bold tracking-widest text-accent-cyan shadow-[0_0_18px_rgba(34,211,238,0.25)] hover:bg-accent-cyan/20 disabled:opacity-60"
          >
            <Radar className={`size-3.5 ${scanning ? "animate-spin" : ""}`} />
            {scanning ? "SCANNING…" : "SCAN GLOBAL LIQUIDITY"}
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {tab === "closed" && isFree ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border bg-card/40 px-4 py-12 text-center">
            <Lock className="size-5 text-muted-foreground" />
            <p className="font-mono text-xs font-bold tracking-widest text-muted-foreground">PREMIUM ONLY</p>
            <p className="text-xs text-muted-foreground">Upgrade to view verified closed signals and full performance history.</p>
          </div>
        ) : tab === "active" && active.length > 0 ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {active.map((s) => <SignalCard key={s.id} signal={s} />)}
          </div>
        ) : tab === "closed" && closed.length > 0 ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {closed.map((s) => <SignalCard key={s.id} signal={s} />)}
          </div>
        ) : (
          <div className="rounded-lg border border-border bg-card/40 px-4 py-12 text-center">
            <p className="font-mono text-xs font-bold tracking-widest text-muted-foreground">
              {tab === "active" ? "NO ACTIVE SIGNALS — RUN A SCAN TO GENERATE SETUPS" : "NO CLOSED SIGNALS YET"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function CopyValue({ label, value, tone = "neutral", hit }: { label: string; value: number; tone?: "entry" | "sl" | "tp" | "neutral"; hit?: boolean }) {
  const [copied, setCopied] = useState(false);
  const colorMap: Record<string, string> = {
    entry: "text-accent-cyan",
    sl: "text-red-400",
    tp: "text-emerald-400",
    neutral: "text-foreground",
  };
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(String(value));
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {/* ignore */}
  };
  return (
    <button
      onClick={onCopy}
      className={`group relative w-full rounded-md border px-3 py-2 text-left transition-colors hover:border-accent-cyan/40 ${
        hit ? "border-emerald-500/60 bg-emerald-500/10" : "border-border bg-background/60"
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="font-mono text-[9px] tracking-widest text-muted-foreground">{label}</div>
        {hit && <span className="font-mono text-[9px] font-bold tracking-widest text-emerald-400">✓ SMASHED</span>}
      </div>
      <div className={`font-mono text-sm font-bold ${colorMap[tone]}`}>{value}</div>
      {copied ? (
        <Check className="absolute right-2 top-2 size-3.5 text-emerald-400" />
      ) : (
        <Copy className="absolute right-2 top-2 size-3.5 text-muted-foreground opacity-60 group-hover:opacity-100" />
      )}
    </button>
  );
}

function ChecklistRow({ label, points, ok }: { label: string; points: number; ok: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2 text-[11px]">
      <span className="text-muted-foreground">{label}</span>
      <div className="flex items-center gap-1.5">
        {ok ? (
          <>
            <span className="inline-flex size-4 items-center justify-center rounded-sm bg-emerald-500/20 text-emerald-400">
              <Check className="size-3" />
            </span>
            <span className="font-mono text-[10px] font-bold text-emerald-400">+{points}</span>
          </>
        ) : (
          <span className="text-red-400">✕</span>
        )}
      </div>
    </div>
  );
}

function PipParticles({ count, colorClass, fromLeft, toLeft }: { count: number; colorClass: string; fromLeft: number; toLeft: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => {
        const delay = i * 0.18;
        const travel = fromLeft < toLeft
          ? { left: `${fromLeft + (toLeft - fromLeft) * (i / Math.max(1, count - 1))}%` }
          : { left: `${fromLeft - (fromLeft - toLeft) * (i / Math.max(1, count - 1))}%` };
        return (
          <span
            key={i}
            className={`absolute top-1/2 size-[3px] -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[1px] ${colorClass}`}
            style={{
              ...travel,
              animation: `pip-bounce 1.2s ease-in-out ${delay}s infinite`,
            }}
          />
        );
      })}
    </>
  );
}

function PriceProgress({ signal }: { signal: StoredSignal }) {
  const isLong = signal.direction === "LONG";
  const sl = Number(signal.sl);
  const tp3 = Number(signal.tp3);
  const entry = Number(signal.entry);
  const current = Number(signal.currentPrice);
  const tp1 = Number(signal.tp1);
  const tp2 = Number(signal.tp2);

  const min = Math.min(sl, tp3);
  const max = Math.max(sl, tp3);
  const span = max - min || 1;
  const pct = (v: number) => Math.max(0, Math.min(100, ((v - min) / span) * 100));

  const slPct = pct(sl);
  const entryPct = pct(entry);
  const tp1Pct = pct(tp1);
  const tp2Pct = pct(tp2);
  const tp3Pct = pct(tp3);
  const curPct = pct(current);

  // next target
  const nextTarget = signal.tp2Hit ? { label: "TP3", pct: tp3Pct } :
    signal.tp1Hit ? { label: "TP2", pct: tp2Pct } :
    { label: "TP1", pct: tp1Pct };

  const towardTarget = isLong ? current >= entry : current <= entry;
  const fillColor = towardTarget ? "from-emerald-500/40 to-emerald-400" : "from-red-500/40 to-red-400";
  const fillFrom = Math.min(entryPct, curPct);
  const fillTo = Math.max(entryPct, curPct);

  // pip count based on distance
  const pipDistance = Math.abs(current - entry);
  const pipCount = Math.min(12, Math.max(3, Math.round(pipDistance * 100)));

  return (
    <div className="space-y-2 rounded-lg border border-border bg-background/40 p-3">
      <style>{`
        @keyframes pip-bounce {
          0%, 100% { transform: translate(-50%, -50%) rotate(45deg) scale(1); opacity: 0.6; }
          50% { transform: translate(-50%, -140%) rotate(45deg) scale(1.3); opacity: 1; }
        }
        @keyframes pip-rocket {
          0% { transform: translate(-50%, -50%) scale(0.3); opacity: 0; }
          40% { transform: translate(-50%, -50%) scale(1.4); opacity: 1; }
          100% { transform: translate(-50%, -50%) scale(1); opacity: 0.85; }
        }
        @keyframes pip-glow {
          0%, 100% { box-shadow: 0 0 2px currentColor; }
          50% { box-shadow: 0 0 8px 2px currentColor; }
        }
      `}</style>
      <div className="flex items-center justify-between font-mono text-[10px] tracking-widest text-muted-foreground">
        <span>PRICE → {nextTarget.label}</span>
        <span className={towardTarget ? "text-emerald-400" : "text-red-400"}>
          {towardTarget ? "▲ MOVING TO TARGET" : "▼ MOVING TO SL"}
        </span>
      </div>
      <div className="relative h-7">
        {/* track */}
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-muted/30" />
        {/* progress fill from entry to current */}
        <div
          className={`absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-gradient-to-r ${fillColor} transition-all duration-700 ease-out`}
          style={{ left: `${fillFrom}%`, width: `${Math.max(0.5, fillTo - fillFrom)}%` }}
        />
        {/* pip particles flowing along the fill */}
        <PipParticles
          count={pipCount}
          colorClass={towardTarget ? "bg-emerald-400 text-emerald-400" : "bg-red-400 text-red-400"}
          fromLeft={entryPct}
          toLeft={curPct}
        />
        {/* SL marker */}
        <div className="absolute top-0 flex h-full -translate-x-1/2 flex-col items-center" style={{ left: `${slPct}%` }}>
          <div className="h-3 w-0.5 bg-red-400" />
          <span className="mt-0.5 font-mono text-[8px] font-bold text-red-400">SL</span>
        </div>
        {/* Entry marker */}
        <div className="absolute top-0 flex h-full -translate-x-1/2 flex-col items-center" style={{ left: `${entryPct}%` }}>
          <div className="h-3 w-0.5 bg-accent-cyan" />
          <span className="mt-0.5 font-mono text-[8px] font-bold text-accent-cyan">E</span>
        </div>
        {/* TP markers */}
        {[{p: tp1Pct, l: "TP1", hit: signal.tp1Hit}, {p: tp2Pct, l: "TP2", hit: signal.tp2Hit}, {p: tp3Pct, l: "TP3", hit: signal.outcome === "TP3"}].map((t) => (
          <div key={t.l} className="absolute top-0 flex h-full -translate-x-1/2 flex-col items-center" style={{ left: `${t.p}%` }}>
            <div className={`h-3 w-0.5 ${t.hit ? "bg-emerald-300" : "bg-emerald-500/70"}`} />
            <span className={`mt-0.5 font-mono text-[8px] font-bold ${t.hit ? "text-emerald-300" : "text-emerald-400/80"}`}>{t.l}{t.hit ? "✓" : ""}</span>
          </div>
        ))}
        {/* current price dot */}
        <div
          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-all duration-700 ease-out"
          style={{ left: `${curPct}%` }}
        >
          <span className="relative flex size-3.5 items-center justify-center">
            <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${towardTarget ? "bg-emerald-400" : "bg-red-400"}`} />
            <span className={`relative inline-flex size-3 rounded-full border-2 border-background ${towardTarget ? "bg-emerald-400" : "bg-red-400"}`} />
          </span>
        </div>
      </div>
    </div>
  );
}


const PAIR_LABEL: Record<string, string> = {
  EURUSD: "EUR/USD", GBPUSD: "GBP/USD", USDJPY: "USD/JPY", GBPJPY: "GBP/JPY",
  AUDUSD: "AUD/USD", USDCAD: "USD/CAD", USDCHF: "USD/CHF", NZDUSD: "NZD/USD",
  XAUUSD: "XAU/USD", EURJPY: "EUR/JPY", AUDJPY: "AUD/JPY",
};

function SignalCard({ signal }: { signal: StoredSignal }) {
  const isLong = signal.direction === "LONG";
  const time = new Date(signal.generatedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: true });

  const quality =
    signal.score >= 9 ? { label: `HIGH (${signal.score}/10)`, color: "text-emerald-400 border-emerald-500/40 bg-emerald-500/10" } :
    signal.score >= 7 ? { label: `MEDIUM (${signal.score}/10)`, color: "text-amber-400 border-amber-500/40 bg-amber-500/10" } :
    { label: `LOW (${signal.score}/10)`, color: "text-muted-foreground border-border bg-muted/20" };

  const winRate = signal.score >= 9 ? "75-85%" : signal.score >= 7 ? "65-75%" : "50-65%";

  const tp3Hit = signal.status === "closed" && signal.outcome === "TP3";
  const closedBadge = signal.status === "closed"
    ? signal.outcome === "SL"
      ? { label: "CLOSED · SL", color: "text-red-400" }
      : { label: `CLOSED · ${signal.outcome}`, color: "text-emerald-400" }
    : { label: "LIVE", color: "text-emerald-400" };

  const cl = signal.checklist as Record<string, boolean>;
  const checklist = [
    { key: "liquiditySweep", label: "Liquidity Sweep", pts: 2, ok: !!cl.liquiditySweep },
    { key: "mss", label: "MSS Confirmed", pts: 2, ok: !!cl.mss },
    { key: "orderBlockRetest", label: "OB/FVG Retest", pts: 2, ok: !!cl.orderBlockRetest },
    { key: "emaAlignment", label: "EMA Alignment", pts: 1, ok: !!cl.emaAlignment },
    { key: "atrValid", label: "Volatility Expansion", pts: 1, ok: !!cl.atrValid },
    { key: "rsiContext", label: "RSI Context", pts: 1, ok: !!cl.rsiContext },
    { key: "noNewsRisk", label: "Macro News Clear", pts: 1, ok: !!cl.noNewsRisk },
  ];

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card/60 p-4">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="font-mono text-base font-bold tracking-wider">{PAIR_LABEL[signal.pair] ?? signal.pair}</span>
            <span className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold tracking-widest ${isLong ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-400"}`}>
              {isLong ? "BUY / LONG" : "SELL / SHORT"}
            </span>
            {signal.entryHit && !signal.tp1Hit && !tp3Hit && (
              <span className="rounded bg-accent-cyan/15 px-2 py-0.5 font-mono text-[10px] font-bold tracking-widest text-accent-cyan animate-pulse">ENTRY HIT</span>
            )}
            {signal.tp1Hit && !tp3Hit && (
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold tracking-widest text-emerald-400">TP1 ✓</span>
            )}
            {signal.tp2Hit && !tp3Hit && (
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold tracking-widest text-emerald-400">TP2 ✓</span>
            )}
          </div>
          <div className="flex items-center gap-1.5 font-mono text-[10px] text-muted-foreground">
            <Clock className="size-3" />
            {time}
          </div>
        </div>
        <div className="text-right">
          <div className="font-mono text-[9px] tracking-widest text-muted-foreground">STATUS</div>
          <div className={`font-mono text-[10px] font-bold tracking-widest ${closedBadge.color}`}>{closedBadge.label}</div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 rounded-md border border-accent-cyan/30 bg-accent-cyan/5 p-2 text-center">
        <div>
          <div className="font-mono text-[9px] tracking-widest text-muted-foreground">CURRENT</div>
          <div className="font-mono text-xs font-bold text-foreground">{signal.currentPrice}</div>
        </div>
        <div>
          <div className="font-mono text-[9px] tracking-widest text-muted-foreground">ENTRY</div>
          <div className="font-mono text-xs font-bold text-accent-cyan">{signal.entry}</div>
        </div>
        <div>
          <div className="font-mono text-[9px] tracking-widest text-muted-foreground">DISTANCE</div>
          <div className={`font-mono text-xs font-bold ${signal.distancePips <= signal.maxDistance ? "text-emerald-400" : "text-red-400"}`}>
            {signal.distancePips} {signal.distanceUnit}
          </div>
        </div>
      </div>

      <PriceProgress signal={signal} />


      <CopyValue label="ENTRY PRICE" value={signal.entry} tone="entry" />
      <CopyValue label="STOP LOSS" value={signal.sl} tone="sl" />
      <div className="grid grid-cols-2 gap-2">
        <CopyValue label="TP1 TARGET" value={signal.tp1} tone="tp" hit={signal.tp1Hit} />
        <CopyValue label="TP2 TARGET" value={signal.tp2} tone="tp" hit={signal.tp2Hit} />
      </div>
      <CopyValue label="TP3 TARGET" value={signal.tp3} tone="tp" hit={tp3Hit} />

      <div className="space-y-2 rounded-lg border border-border bg-background/40 p-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-mono text-[10px] tracking-widest text-muted-foreground">SMC SCORECARD</div>
            <div className="font-mono text-lg font-bold">
              {signal.score}<span className="text-xs text-muted-foreground"> /10 pts</span>
            </div>
          </div>
          <span className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-mono text-[10px] font-bold tracking-widest ${quality.color}`}>
            <Zap className="size-3" />
            {quality.label}
          </span>
        </div>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {checklist.map((c) => (
            <ChecklistRow key={c.key} label={c.label} points={c.pts} ok={c.ok} />
          ))}
        </div>
        <div className="flex items-center justify-between border-t border-border pt-2 font-mono text-[10px]">
          <span className="text-muted-foreground">Expected Win Rate:</span>
          <span className="font-bold text-accent-cyan">{winRate}</span>
        </div>
      </div>

      <div className="space-y-1">
        <div className="font-mono text-[10px] tracking-widest text-muted-foreground">COMMITTEE STRATEGY BRIEFING:</div>
        <p className="text-xs leading-relaxed text-foreground/90">{signal.reasoning}</p>
      </div>
    </div>
  );
}
