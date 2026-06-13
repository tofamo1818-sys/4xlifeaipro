import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { LifeBuoy, Send } from "lucide-react";

export const Route = createFileRoute("/support")({
  head: () => ({
    meta: [
      { title: "Support — 4xLifeAI" },
      { name: "description", content: "Trader's desk. Contact 4xLifeAI support and read frequently asked questions." },
      { property: "og:title", content: "Support — 4xLifeAI" },
      { property: "og:description", content: "Trader's desk. Contact 4xLifeAI support and read frequently asked questions." },
    ],
  }),
  component: SupportPage,
});

const FAQ = [
  { q: "How does 4xLifeAI generate signals?", a: "Our engine scans live market structure, liquidity zones and SMC setups across 10 pairs every minute." },
  { q: "What's included in Free vs Premium?", a: "Free shows live prices and basic alerts. Premium unlocks full entry / SL / TP levels, unlimited scans and verified history." },
  { q: "How fast do I get my signals?", a: "Telegram alerts fire within 1–2 seconds of a setup confirming." },
  { q: "Can I cancel anytime?", a: "Yes — plans are month-to-month with no contracts." },
];

function SupportPage() {
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
    window.dispatchEvent(
      new CustomEvent("4xlife:notify", {
        detail: { type: "support_reply", message: `Ticket received: ${form.subject || "General inquiry"}` },
      })
    );
    setForm({ name: "", email: "", subject: "", message: "" });
    setTimeout(() => setSent(false), 4000);
  };

  return (
    <div className="min-h-screen px-4 py-6 md:px-8 md:py-10">
      <div className="mx-auto max-w-[1000px] space-y-6">
        <header className="flex items-center gap-2">
          <LifeBuoy className="size-5 text-accent-cyan" />
          <h1 className="font-mono text-sm font-bold tracking-widest text-foreground">TRADER'S DESK</h1>
        </header>

        <form onSubmit={submit} className="space-y-3 rounded-xl border border-border bg-card/40 p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              placeholder="Full name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-md border border-border bg-background/60 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-accent-cyan focus:outline-none"
            />
            <input
              required
              type="email"
              placeholder="Email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-md border border-border bg-background/60 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-accent-cyan focus:outline-none"
            />
          </div>
          <input
            required
            placeholder="Subject"
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            className="w-full rounded-md border border-border bg-background/60 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-accent-cyan focus:outline-none"
          />
          <textarea
            required
            rows={5}
            placeholder="How can we help?"
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            className="w-full resize-none rounded-md border border-border bg-background/60 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-accent-cyan focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-md bg-gradient-to-r from-accent-cyan to-primary px-4 py-2 font-mono text-[11px] font-bold tracking-widest text-background shadow-[0_0_18px_rgba(34,211,238,0.4)] hover:brightness-110"
          >
            <Send className="size-3.5" /> SEND MESSAGE
          </button>
          {sent && (
            <p className="font-mono text-[11px] font-bold tracking-widest text-bull">
              MESSAGE SENT — WE'LL REPLY WITHIN 24H
            </p>
          )}
        </form>

        <section className="space-y-3">
          <h2 className="font-mono text-xs font-bold tracking-widest text-muted-foreground">FREQUENTLY ASKED</h2>
          <div className="space-y-2">
            {FAQ.map((f) => (
              <details key={f.q} className="group rounded-lg border border-border bg-card/40 px-4 py-3">
                <summary className="flex cursor-pointer items-center justify-between text-sm font-semibold text-foreground">
                  {f.q}
                  <span className="font-mono text-xs text-accent-cyan transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 text-xs text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
