import { createFileRoute } from "@tanstack/react-router";
import { Activity } from "lucide-react";
import { PairCard } from "@/components/PairCard";
import { useLivePairs } from "@/hooks/useLivePairs";

export const Route = createFileRoute("/markets")({
  head: () => ({
    meta: [
      { title: "Markets — 4xLifeAI" },
      { name: "description", content: "Live prices and SMC bias for all major forex pairs, gold and indices." },
      { property: "og:title", content: "Markets — 4xLifeAI" },
      { property: "og:description", content: "Live prices and SMC bias for all major forex pairs, gold and indices." },
    ],
  }),
  component: MarketsPage,
});

function MarketsPage() {
  const { pairs, source, updatedAt } = useLivePairs();
  const isLive = source === "live";

  return (
    <div className="min-h-screen px-4 py-6 md:px-8 md:py-10">
      <div className="mx-auto max-w-[1400px] space-y-6">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="size-5 text-accent-cyan" />
            <h1 className="font-mono text-sm font-bold tracking-widest text-foreground">ALL MARKETS</h1>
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

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {pairs.map((p) => <PairCard key={p.symbol} pair={p} />)}
        </section>
      </div>
    </div>
  );
}
