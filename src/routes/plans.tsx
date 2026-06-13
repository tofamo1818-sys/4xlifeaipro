import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Check, Crown, Sparkles, Zap } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { PaymentModal } from "@/components/PaymentModal";


export const Route = createFileRoute("/plans")({
  head: () => ({
    meta: [
      { title: "Plans — 4xLifeAI" },
      { name: "description", content: "Choose Free, Premium or VIP to unlock advanced 4xLifeAI signals, scans and direct admin support." },
      { property: "og:title", content: "Plans — 4xLifeAI" },
      { property: "og:description", content: "Choose Free, Premium or VIP to unlock advanced 4xLifeAI signals, scans and direct admin support." },
    ],
  }),
  component: PlansPage,
});

type Plan = {
  id: string;
  name: string;
  price: string;
  originalPrice?: string;
  period: string;
  subtitle: string;
  icon: typeof Sparkles;
  tone: string;
  accent: string;
  popular?: boolean;
  badge?: string;
  vip?: boolean;
  ctaLabel: string;
  ctaFooter?: string;
  features: string[];
};

const PLANS: Plan[] = [
  {
    id: "free",
    name: "FREE",
    price: "$0",
    period: "/forever",
    subtitle: "No credit card required",
    icon: Sparkles,
    tone: "border-border bg-card/40 text-foreground",
    accent: "text-muted-foreground",
    ctaLabel: "CURRENT PLAN",
    features: [
      "3 signals per day",
      "1 pair only (GBP/JPY)",
      "Basic SMC signal alerts",
      "Live price feed (10 pairs)",
      "Community Telegram",
    ],
  },
  {
    id: "premium",
    name: "PREMIUM",
    price: "$19",
    originalPrice: "$29",
    period: "/month",
    subtitle: "7-day free trial — no charge today",
    icon: Zap,
    tone: "border-accent-cyan/50 bg-accent-cyan/5 text-foreground shadow-[0_0_24px_rgba(34,211,238,0.18)]",
    accent: "text-accent-cyan",
    popular: true,
    badge: "🔥 BEST VALUE",
    ctaLabel: "START FREE TRIAL",
    ctaFooter: "7 days free · then $19/mo",
    features: [
      "Everything in Free",
      "All pairs unlimited",
      "Full entry / SL / TP1–3 levels",
      "Unlimited global liquidity scans",
      "Closed verified signal history",
      "Mobile push notifications",
      "Priority Telegram alerts",
    ],
  },
  {
    id: "vip",
    name: "VIP",
    price: "$49",
    originalPrice: "$99",
    period: "/month",
    subtitle: "For serious traders only",
    icon: Crown,
    tone: "border-amber-400/50 bg-amber-400/5 text-foreground shadow-[0_0_24px_rgba(251,191,36,0.18)]",
    accent: "text-amber-300",
    badge: "👑 VIP",
    vip: true,
    ctaLabel: "UPGRADE TO VIP",
    features: [
      "Everything in Premium",
      "Private VIP Telegram group",
      "Custom pair scans on demand",
      "Early access to new features",
      "All features unlocked",
      "Priority signal delivery",
    ],
  },
];

function PlansPage() {
  const { plan } = useAuth();
  const [modalPlan, setModalPlan] = useState<{ id: string; name: string; price: string; amount: number } | null>(null);


  return (
    <div className="min-h-screen px-4 py-6 md:px-8 md:py-10">
      <div className="mx-auto max-w-[1200px] space-y-8">
        <header className="text-center">
          <h1 className="font-mono text-2xl font-bold tracking-widest text-foreground">PLANS &amp; CONNECTS</h1>
          <p className="mt-2 text-sm text-muted-foreground">Choose your tier. Cancel anytime.</p>
        </header>

        <section className="grid gap-4 md:grid-cols-3">
          {PLANS.map((p) => {
            const Icon = p.icon;
            const isCurrent = plan === p.id;
            return (
              <div key={p.id} className={`relative rounded-2xl border p-6 ${p.tone}`}>
                {p.badge && (
                  <span
                    className={`absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 font-mono text-[10px] font-bold tracking-widest ${
                      p.vip ? "bg-amber-400 text-black" : "bg-accent-cyan text-background"
                    }`}
                  >
                    {p.badge}
                  </span>
                )}
                <div className="flex items-center gap-2">
                  <Icon className={`size-5 ${p.accent}`} />
                  <span className={`font-mono text-sm font-bold tracking-widest ${p.accent}`}>{p.name}</span>
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  {p.originalPrice && (
                    <span className="font-mono text-lg text-muted-foreground line-through">{p.originalPrice}</span>
                  )}
                  <span className="font-mono text-4xl font-bold text-foreground">{p.price}</span>
                  <span className="text-xs text-muted-foreground">{p.period}</span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">{p.subtitle}</p>
                <div className="mt-4 border-t border-border/60" />
                <ul className="mt-4 space-y-2">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-xs text-foreground">
                      <Check className={`mt-0.5 size-3.5 shrink-0 ${p.accent}`} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <button
                  disabled={isCurrent}
                  onClick={() => {
                    if (isCurrent) return;
                    const amount = parseFloat(p.price.replace(/[^0-9.]/g, "")) || 0;
                    setModalPlan({ id: p.id, name: p.name, price: `${p.price}${p.period}`, amount });
                  }}
                  className={`mt-6 w-full rounded-md px-4 py-2.5 font-mono text-[11px] font-bold tracking-widest transition ${
                    isCurrent
                      ? "border border-border bg-transparent text-muted-foreground"
                      : p.vip
                        ? "bg-gradient-to-r from-amber-400 to-yellow-500 text-black shadow-[0_0_14px_rgba(251,191,36,0.45)] hover:brightness-110"
                        : "bg-gradient-to-r from-accent-cyan to-primary text-background shadow-[0_0_14px_rgba(34,211,238,0.4)] hover:brightness-110"
                  }`}
                >
                  {isCurrent ? "CURRENT PLAN" : p.ctaLabel}
                </button>

                {!isCurrent && p.ctaFooter && (
                  <p className="mt-3 text-center text-[11px] text-accent-cyan">{p.ctaFooter}</p>
                )}
              </div>
            );
          })}
        </section>

        <section className="rounded-xl border border-border bg-card/40 p-6">
          <h2 className="font-mono text-xs font-bold tracking-widest text-foreground">PAYMENT</h2>
          <p className="mt-2 text-xs text-muted-foreground">
            Secure payments by card, USDT, or bank transfer. Contact admin on Telegram to complete activation — your plan unlocks instantly after confirmation.
          </p>
        </section>
      </div>
      <PaymentModal open={!!modalPlan} onClose={() => setModalPlan(null)} plan={modalPlan} />
    </div>
  );
}

