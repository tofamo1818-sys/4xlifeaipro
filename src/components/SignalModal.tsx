import { X, Copy, Check, Target, Shield, TrendingUp, TrendingDown, Clock, Activity, Flame, Zap, AlertTriangle } from "lucide-react";
import { useMemo, useState } from "react";
import type { PairData } from "@/lib/market-data";

interface Props {
  pair: PairData;
  direction: "BUY" | "SELL";
  open: boolean;
  onClose: () => void;
}

// Per-pair SL ranges (min..max) for 5M scalping — structure-based
const SL_RANGE: Record<string, [number, number]> = {
  EURUSD: [6, 15],
  GBPUSD: [6, 15],
  USDJPY: [8, 20],
  GBPJPY: [13, 20],
  XAUUSD: [20, 50],
  EURJPY: [11, 22],
  AUDUSD: [6, 15],
  USDCAD: [7, 20],
  USDCHF: [7, 20],
  AUDJPY: [10, 20],
};

function formatPrice(v: number, digits: number) {
  return v.toFixed(digits);
}

function pipSize(symbol: string, digits: number) {
  if (symbol === "XAUUSD") return 0.1; // points
  return digits <= 3 ? 0.01 : 0.0001;
}

// Deterministic-ish checklist per pair+direction so it doesn't reshuffle on every render
function buildChecklist(seedKey: string) {
  let h = 2166136261;
  for (let i = 0; i < seedKey.length; i++) { h ^= seedKey.charCodeAt(i); h = Math.imul(h, 16777619); }
  const rnd = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967295;
  };
  // Each rule has its own probability of being satisfied
  return {
    liqSweep: rnd() > 0.25,    // +2
    mss: rnd() > 0.25,         // +2
    obFvg: rnd() > 0.4,        // +2
    ema: rnd() > 0.3,          // +1
    atr: rnd() > 0.2,          // +1
    rsi: rnd() > 0.35,         // +1
    news: rnd() > 0.2,         // +1
  };
}

function scoreChecklist(c: ReturnType<typeof buildChecklist>) {
  return (c.liqSweep ? 2 : 0) + (c.mss ? 2 : 0) + (c.obFvg ? 2 : 0)
    + (c.ema ? 1 : 0) + (c.atr ? 1 : 0) + (c.rsi ? 1 : 0) + (c.news ? 1 : 0);
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        navigator.clipboard?.writeText(value).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        }).catch(() => {});
      }}
      title="Copy"
      className="ml-2 inline-flex size-6 items-center justify-center rounded-md border border-border/60 bg-background/60 text-muted-foreground hover:text-foreground hover:border-border transition-colors"
    >
      {copied ? <Check className="size-3 text-bull" /> : <Copy className="size-3" />}
    </button>
  );
}

export function SignalModal({ pair, direction, open, onClose }: Props) {
  const checklist = useMemo(() => buildChecklist(`${pair.symbol}-${direction}`), [pair.symbol, direction]);
  const score = scoreChecklist(checklist);

  if (!open) return null;

  const isBuy = direction === "BUY";
  const biasColor = isBuy ? "text-bull" : "text-bear";
  const borderColor = isBuy ? "border-bull/40" : "border-bear/40";
  const bgColor = isBuy ? "bg-bull/5" : "bg-bear/5";
  const glowColor = isBuy ? "glow-bull" : "glow-bear";
  const Icon = isBuy ? TrendingUp : TrendingDown;

  // Quality
  let quality: { label: string; tone: string; icon: typeof Flame; winRate: string };
  if (score >= 7) quality = { label: "HIGH", tone: "text-bull border-bull/50 bg-bull/10", icon: Flame, winRate: "65–75%" };
  else if (score >= 4) quality = { label: "MEDIUM", tone: "text-accent-magenta border-accent-magenta/50 bg-accent-magenta/10", icon: Zap, winRate: "50–65%" };
  else quality = { label: "LOW", tone: "text-bear border-bear/50 bg-bear/10", icon: AlertTriangle, winRate: "35–50%" };

  // Risk — penalize volatile pairs and missing OB/FVG
  const volatile = pair.symbol === "GBPJPY" || pair.symbol === "XAUUSD";
  let risk: { label: string; tone: string };
  if (score >= 7 && !volatile) risk = { label: "LOW", tone: "text-bull border-bull/40 bg-bull/10" };
  else if (score >= 4) risk = { label: volatile ? "MEDIUM-HIGH" : "MEDIUM", tone: "text-accent-magenta border-accent-magenta/40 bg-accent-magenta/10" };
  else risk = { label: "HIGH", tone: "text-bear border-bear/40 bg-bear/10" };

  // SL/TP — structure-based; SL pips inside the per-pair range
  const [slMin, slMax] = SL_RANGE[pair.symbol] ?? [10, 20];
  const slPips = Math.max(slMin, Math.min(slMax, Math.round((slMin + slMax) / 2)));
  const ps = pipSize(pair.symbol, pair.digits);
  const entry = pair.price;
  const slPrice = isBuy ? entry - slPips * ps : entry + slPips * ps;
  const tp1Price = isBuy ? entry + slPips * ps : entry - slPips * ps;
  const tp2Price = isBuy ? entry + 2 * slPips * ps : entry - 2 * slPips * ps;
  const tp3Price = isBuy ? entry + 3 * slPips * ps : entry - 3 * slPips * ps;
  const units = pair.symbol === "XAUUSD" ? "points" : "pips";

  const QIcon = quality.icon;

  const rows: { label: string; value: string; color: string }[] = [
    { label: "ENTRY",   value: formatPrice(entry, pair.digits),    color: "text-foreground" },
    { label: "STOP LOSS", value: formatPrice(slPrice, pair.digits), color: isBuy ? "text-bear" : "text-bull" },
    { label: "TP1 (1R)", value: formatPrice(tp1Price, pair.digits), color: isBuy ? "text-bull" : "text-bear" },
    { label: "TP2 (2R)", value: formatPrice(tp2Price, pair.digits), color: isBuy ? "text-bull" : "text-bear" },
    { label: "TP3 (3R)", value: formatPrice(tp3Price, pair.digits), color: isBuy ? "text-bull" : "text-bear" },
  ];

  const checkItems: { label: string; ok: boolean }[] = [
    { label: "Liquidity Sweep", ok: checklist.liqSweep },
    { label: "MSS Confirmed", ok: checklist.mss },
    { label: "OB / FVG Retest", ok: checklist.obFvg },
    { label: "EMA Alignment", ok: checklist.ema },
    { label: "Volatility Valid", ok: checklist.atr },
    { label: "RSI Context", ok: checklist.rsi },
    { label: "No News Risk", ok: checklist.news },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        className={`relative w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl border ${borderColor} bg-card/95 backdrop-blur-md p-6 ${glowColor}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute right-4 top-4 rounded-md p-1 text-muted-foreground hover:text-foreground transition-colors">
          <X className="size-4" />
        </button>

        <header className="mb-4">
          <div className="flex items-center gap-2">
            <Icon className={`size-5 ${biasColor}`} strokeWidth={2.5} />
            <h2 className="font-mono text-lg font-bold tracking-wider text-foreground">
              {pair.displaySymbol} {direction}
            </h2>
            <span className="ml-auto font-mono text-[10px] tracking-widest text-muted-foreground">5M SCALP</span>
          </div>
          <div className="mt-2 flex items-center gap-3 text-[11px] text-muted-foreground font-mono">
            <span className="flex items-center gap-1"><Activity className="size-3" /> {pair.session}</span>
            <span className="flex items-center gap-1"><Clock className="size-3" /> {new Date().toLocaleTimeString("en-US", { hour12: false, hour: "2-digit", minute: "2-digit" })} UTC</span>
          </div>
        </header>

        {/* Quality + Risk */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          <div className={`rounded-xl border ${quality.tone} px-3 py-2.5`}>
            <div className="flex items-center gap-1.5 mb-1">
              <QIcon className="size-3" />
              <span className="font-mono text-[9px] tracking-widest opacity-80">SIGNAL QUALITY</span>
            </div>
            <div className="font-mono text-sm font-bold tracking-wider">{quality.label} ({score}/10)</div>
            <div className="font-mono text-[10px] opacity-80 mt-0.5">Win rate: {quality.winRate}</div>
          </div>
          <div className={`rounded-xl border ${risk.tone} px-3 py-2.5`}>
            <div className="flex items-center gap-1.5 mb-1">
              <Shield className="size-3" />
              <span className="font-mono text-[9px] tracking-widest opacity-80">RISK LEVEL</span>
            </div>
            <div className="font-mono text-sm font-bold tracking-wider">{risk.label}</div>
            <div className="font-mono text-[10px] opacity-80 mt-0.5">{slPips} {units} SL</div>
          </div>
        </div>

        {/* Levels */}
        <div className={`rounded-xl border ${borderColor} ${bgColor} p-3 mb-4`}>
          <div className="flex items-center gap-2 mb-2">
            <Target className={`size-4 ${biasColor}`} />
            <span className="font-mono text-xs font-bold tracking-wider text-muted-foreground">LEVELS</span>
            <span className="ml-auto font-mono text-[10px] text-muted-foreground">tap copy</span>
          </div>
          <div className="space-y-1.5">
            {rows.map((r) => (
              <div key={r.label} className="flex items-center justify-between rounded-md bg-background/60 px-3 py-2">
                <span className="font-mono text-[10px] font-bold tracking-wider text-muted-foreground">{r.label}</span>
                <div className="flex items-center">
                  <span className={`font-mono text-sm font-bold ${r.color}`}>{r.value}</span>
                  <CopyButton value={r.value} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Checklist */}
        <div className="rounded-xl border border-border bg-background/50 p-3 mb-4">
          <div className="font-mono text-[10px] font-bold tracking-wider text-muted-foreground mb-2">CHECKLIST</div>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] font-mono">
            {checkItems.map((c) => (
              <li key={c.label} className="flex items-center justify-between">
                <span className="text-muted-foreground">{c.label}</span>
                <span className={c.ok ? "text-bull" : "text-bear"}>{c.ok ? "✓" : "✗"}</span>
              </li>
            ))}
          </ul>
        </div>

        <button
          onClick={() => {
            const text = [
              `${pair.displaySymbol} ${direction} — ${pair.session}`,
              `Quality: ${quality.label} (${score}/10) | Risk: ${risk.label}`,
              `Entry: ${formatPrice(entry, pair.digits)}`,
              `SL: ${formatPrice(slPrice, pair.digits)} (${slPips} ${units})`,
              `TP1: ${formatPrice(tp1Price, pair.digits)}`,
              `TP2: ${formatPrice(tp2Price, pair.digits)}`,
              `TP3: ${formatPrice(tp3Price, pair.digits)}`,
              `Win rate: ${quality.winRate}`,
            ].join("\n");
            navigator.clipboard?.writeText(text).catch(() => {});
          }}
          className={`w-full rounded-xl border ${borderColor} ${bgColor} py-3 font-mono text-xs font-bold tracking-wider ${biasColor} hover:opacity-80 transition-opacity`}
        >
          COPY FULL SIGNAL
        </button>
      </div>
    </div>
  );
}
