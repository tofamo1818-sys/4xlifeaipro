import { useEffect, useRef, useState } from "react";
import { Bell, Plus, TrendingUp, TrendingDown } from "lucide-react";
import { SignalModal } from "./SignalModal";
import type { Bias, PairData } from "@/lib/market-data";

const BIAS_LABEL: Record<Bias, string> = {
  BULLISH_CHOCH: "• BULLISH CHOCH",
  BULLISH_BOS: "BULLISH BOS",
  BEARISH_BOS: "BEARISH BOS",
  BEARISH_CHOCH: "• BEARISH CHOCH",
  RANGE_BOUND: "RANGE BOUND",
};

function biasClasses(b: Bias) {
  if (b.startsWith("BULLISH")) return "text-bull border-bull/50 bg-bull/10";
  if (b.startsWith("BEARISH")) return "text-bear border-bear/50 bg-bear/10";
  return "text-neutral border-neutral/50 bg-neutral/10";
}

function cardGlow(p: PairData) {
  if (p.bias === "BEARISH_BOS" || p.bias === "BEARISH_CHOCH" || p.changePct < -5) return "glow-bear";
  if (p.bias === "RANGE_BOUND") return "glow-neutral";
  return "glow-bull";
}

function formatPrice(v: number, digits: number) {
  return v.toFixed(digits);
}

interface Props { pair: PairData; }

export function PairCard({ pair }: Props) {
  const [flash, setFlash] = useState<"up" | "down" | null>(null);
  const [signalOpen, setSignalOpen] = useState(false);
  const [signalDir, setSignalDir] = useState<"BUY" | "SELL">("BUY");
  const prev = useRef(pair.price);

  useEffect(() => {
    if (pair.price !== prev.current) {
      setFlash(pair.price > prev.current ? "up" : "down");
      prev.current = pair.price;
      const t = setTimeout(() => setFlash(null), 800);
      return () => clearTimeout(t);
    }
  }, [pair.price]);

  const priceColor = pair.direction === "up" ? "text-bull" : "text-bear";
  const changeColor = pair.changePct >= 0 ? "text-bull" : "text-bear";
  const ChangeIcon = pair.changePct >= 0 ? TrendingUp : TrendingDown;
  const DirIcon = pair.direction === "up" ? TrendingUp : TrendingDown;

  const copyValue = (val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
  };

  return (
    <article
      className={`group relative rounded-2xl bg-card/60 backdrop-blur-sm p-4 transition-all hover:-translate-y-0.5 ${cardGlow(pair)} ${flash === "up" ? "card-flash-up" : flash === "down" ? "card-flash-down" : ""}`}
    >
      <header className="flex items-start justify-between mb-3">
        <div>
          <div className="flex items-center gap-1.5">
            <h3 className="font-mono font-bold text-sm tracking-wider text-foreground">{pair.displaySymbol}</h3>
            <DirIcon className={`size-3.5 ${priceColor}`} strokeWidth={2.5} />
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="inline-block size-1.5 rounded-full bg-muted-foreground/60" />
            {pair.session} Session
          </p>
        </div>
        <div className={`flex items-center gap-1 rounded-md bg-background/40 px-2 py-1 text-xs font-mono ${changeColor}`}>
          <ChangeIcon className="size-3" strokeWidth={2.5} />
          {pair.changePct >= 0 ? "+" : ""}{pair.changePct.toFixed(2)}%
        </div>
      </header>

      <button
        type="button"
        onClick={() => copyValue(formatPrice(pair.price, pair.digits))}
        title="Click to copy price"
        className={`block w-full text-left font-mono text-3xl font-bold tracking-tight rounded-md px-1 -mx-1 transition-colors ${priceColor} ${flash === "up" ? "flash-up" : flash === "down" ? "flash-down" : ""}`}
      >
        {formatPrice(pair.price, pair.digits)}
      </button>

      <div className="mt-3 flex items-center justify-between">
        <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-mono font-bold tracking-wider ${biasClasses(pair.bias)}`}>
          {BIAS_LABEL[pair.bias]}
        </span>
        <span className="font-mono text-[11px] text-muted-foreground">
          RSI: <span className="text-foreground">{pair.rsi}</span>
        </span>
      </div>

      <div className="mt-3 space-y-1 text-[11px] font-mono text-muted-foreground">
        <div className="flex gap-4">
          <span>EMA50: <button onClick={() => copyValue(formatPrice(pair.ema50, pair.digits))} className="text-accent-magenta hover:underline">{formatPrice(pair.ema50, pair.digits)}</button></span>
          <span>EMA200: <button onClick={() => copyValue(formatPrice(pair.ema200, pair.digits))} className="text-accent-violet hover:underline">{formatPrice(pair.ema200, pair.digits)}</button></span>
        </div>
        <div>
          VOLATILITY: <span className="text-foreground">{pair.atr}</span>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-border/50 pt-3">
        <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Bell className="size-3" /> Price Alerts ({pair.alerts})
        </span>
        <button className="flex items-center gap-0.5 text-[11px] text-primary hover:text-primary/80 transition-colors">
          <Plus className="size-3" /> Add
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          onClick={() => { setSignalDir("BUY"); setSignalOpen(true); }}
          className="rounded-md border border-bull/40 bg-bull/5 px-3 py-2 font-mono text-xs font-bold tracking-wider text-bull hover:bg-bull/15 hover:border-bull transition-all"
        >
          SMC BUY
        </button>
        <button
          onClick={() => { setSignalDir("SELL"); setSignalOpen(true); }}
          className="rounded-md border border-bear/40 bg-bear/5 px-3 py-2 font-mono text-xs font-bold tracking-wider text-bear hover:bg-bear/15 hover:border-bear transition-all"
        >
          SMC SELL
        </button>
      </div>

      <SignalModal pair={pair} direction={signalDir} open={signalOpen} onClose={() => setSignalOpen(false)} />
    </article>
  );
}
