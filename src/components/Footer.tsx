import { Activity, Send, ExternalLink } from "lucide-react";
import { Link } from "@tanstack/react-router";

const NAV_LINKS = [
  { label: "Dashboard", to: "/" },
  { label: "Signals", to: "/signals" },
  { label: "Markets", to: "/markets" },
  { label: "Plans", to: "/plans" },
  { label: "Support", to: "/support" },
  { label: "Refer & Earn", to: "/referral" },
];

const TELEGRAM_URL = "https://t.me/TOFIFX1";
const EXNESS_URL = "https://one.exnessonelink.com/a/gijbn8bqpa";

export function Footer() {
  return (
    <footer className="border-t border-border/60 bg-card/40 backdrop-blur-sm">
      <div className="mx-auto max-w-[1400px] px-4 py-8 md:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          {/* Left - Logo & Description */}
          <div className="space-y-3">
            <Link to="/" className="flex items-center gap-2">
              <span className="grid size-7 shrink-0 place-items-center rounded-md bg-gradient-to-br from-accent-cyan to-primary text-background">
                <Activity className="size-4" strokeWidth={2.75} />
              </span>
              <span className="font-mono text-sm font-bold tracking-widest text-foreground">4xLifeAI</span>
            </Link>
            <p className="text-xs text-muted-foreground">
              Precision Smart Money Concepts & Signal Analytics
            </p>
          </div>

          {/* Center - Navigation Links */}
          <div className="space-y-3">
            <h3 className="font-mono text-[10px] font-bold tracking-widest text-muted-foreground">QUICK LINKS</h3>
            <nav className="flex flex-wrap gap-x-4 gap-y-2">
              {NAV_LINKS.map((l) => (
                <Link
                  key={l.to}
                  to={l.to}
                  className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  {l.label}
                </Link>
              ))}
            </nav>
          </div>

          {/* Right - External Links */}
          <div className="space-y-3">
            <h3 className="font-mono text-[10px] font-bold tracking-widest text-muted-foreground">CONNECT</h3>
            <div className="flex flex-col gap-2 sm:flex-row sm:gap-3">
              <a
                href={TELEGRAM_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#229ED9] px-3 py-1.5 font-mono text-[10px] font-bold tracking-widest text-white hover:bg-[#1d8bc0] transition-colors"
              >
                <Send className="size-3" /> JOIN TELEGRAM
              </a>
              <a
                href={EXNESS_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-md bg-gradient-to-r from-amber-400 to-yellow-500 px-3 py-1.5 font-mono text-[10px] font-bold tracking-widest text-black shadow-[0_0_10px_rgba(251,191,36,0.35)] hover:brightness-110 transition"
              >
                <ExternalLink className="size-3" /> OPEN EXNESS
              </a>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-8 border-t border-border/40 pt-6 text-center space-y-2">
          <p className="text-[10px] text-muted-foreground">
            Trading Forex involves substantial risk. 4xLifeAI provides educational AI-generated signals only and does not guarantee profits. Always use proper risk management.
          </p>
          <p className="text-[10px] text-muted-foreground">
            Developed by Tofik Mohammed
          </p>
          <p className="font-mono text-[10px] font-bold tracking-widest text-muted-foreground">
            © 2026 4xLifeAI. All Rights Reserved. Powered by 4xLifeAI Intelligence
          </p>
        </div>
      </div>
    </footer>
  );
}
