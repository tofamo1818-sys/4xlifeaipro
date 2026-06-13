import { Percent, TrendingUp, Target, TrendingDown, LineChart } from "lucide-react";

const stats = [
  { icon: Percent, label: "WIN CONSISTENCY", value: "67%", sub: "Target Winrate", color: "text-bull" },
  { icon: TrendingUp, label: "R MULTIPLE GAIN", value: "+27.0R", sub: "Profits", color: "text-bull" },
  { icon: Target, label: "CORE PROFIT FACTOR", value: "2.3", sub: "Optimal Growth", color: "text-accent-cyan" },
  { icon: TrendingDown, label: "MAX DRAWDOWN", value: "3.4%", sub: "Below 5% threshold", color: "text-bear" },
  { icon: LineChart, label: "ACCOUNT GROWTH", value: "+19.5%", sub: "This Month", color: "text-bull" },
];

export function StatsBar() {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
      {stats.map((s) => {
        const Icon = s.icon;
        return (
          <div key={s.label} className="rounded-xl border border-border bg-card/40 backdrop-blur-sm px-4 py-3">
            <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-widest text-muted-foreground">
              <Icon className={`size-3.5 ${s.color}`} />
              {s.label}
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className={`font-mono text-xl font-bold ${s.color}`}>{s.value}</span>
              <span className="text-[11px] text-muted-foreground">{s.sub}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
