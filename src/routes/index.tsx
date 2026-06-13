import { createFileRoute } from "@tanstack/react-router";
import { Activity } from "lucide-react";
import { PairCard } from "@/components/PairCard";
import { StatsBar } from "@/components/StatsBar";
import { useLivePairs } from "@/hooks/useLivePairs";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "4xLifeAI — Smart Money AI Forex Signals & Live Market Dashboard" },
      { name: "description", content: "AI-powered SMC forex signals with TP1/TP2/TP3 and SL tracking. Live prices for EUR/USD, GBP/USD, XAU/USD, USD/JPY and more." },
      { property: "og:title", content: "4xLifeAI — Smart Money AI Forex Signals" },
      { property: "og:description", content: "Live SMC signals with full TP/SL tracking, scored 0-10 by the 4xLifeAI engine." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { pairs, source, updatedAt } = useLivePairs();
  const isLive = source === "live";

  return (
    <div className="min-h-screen px-4 py-6 md:px-8 md:py-10">
      <div className="mx-auto max-w-[1400px] space-y-6">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="size-5 text-accent-cyan" />
            <h1 className="font-mono text-sm font-bold tracking-widest text-foreground">LIVE MARKET DATA</h1>
          </div>
          <div
            className={`flex items-center gap-2 rounded-full border px-3 py-1.5 ${
              isLive ? "border-bull/40 bg-bull/10" : "border-border bg-card/60"
            }`}
            title={updatedAt ? `Updated ${new Date(updatedAt).toLocaleTimeString()}` : undefined}
          >
            <span className="ticker-dot" />
            <span className={`font-mono text-[11px] font-bold tracking-widest ${isLive ? "text-bull" : "text-muted-foreground"}`}>
              {isLive ? "● LIVE MARKET DATA" : "Refreshing..."}
            </span>
          </div>
        </header>

        <section
          aria-label="Live currency pairs"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          {pairs.map((p) => <PairCard key={p.symbol} pair={p} />)}
        </section>

        <StatsBar />
      </div>
    </div>
  );
}
