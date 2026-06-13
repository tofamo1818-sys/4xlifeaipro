import { useEffect, useState } from "react";
import { Activity, Menu, X, Send, ExternalLink, LogIn, LogOut, Shield, Target } from "lucide-react";
import { Link, useRouterState } from "@tanstack/react-router";
import { AuthModal } from "./AuthModal";
import { NotificationBell } from "./NotificationBell";
import { AICoachPanel } from "./AICoachPanel";
import { useAuth, signOut } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";


const NAV_LINKS = [
  { label: "Dashboard", to: "/" as const },
  { label: "Signals", to: "/signals" as const },
  { label: "Markets", to: "/markets" as const },
  { label: "Plans", to: "/plans" as const },
  { label: "Support", to: "/support" as const },
  { label: "Refer & Earn", to: "/referral" as const },
];

const TELEGRAM_URL = "https://t.me/TOFIFX1";
const EXNESS_URL = "https://one.exnessonelink.com/a/gijbn8bqpa";

export function TopNav() {
  const [open, setOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [coachOpen, setCoachOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCount, setAdminCount] = useState(0);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user, plan } = useAuth();
  const planLabel = plan.toUpperCase();
  const planTone =
    plan === "vip" ? "border-amber-400/50 bg-amber-400/10 text-amber-300"
    : plan === "premium" ? "border-accent-cyan/50 bg-accent-cyan/10 text-accent-cyan"
    : "border-border bg-muted/40 text-muted-foreground";

  useEffect(() => {
    if (!user) { setIsAdmin(false); return; }
    (async () => {
      try {
        const { data } = await supabase.rpc("has_role", { _user_id: user.id, _role: "admin" });
        setIsAdmin(!!data);
      } catch { setIsAdmin(false); }
    })();
  }, [user]);

  // Pending admin items badge (pending subscriptions)
  useEffect(() => {
    if (!isAdmin) { setAdminCount(0); return; }
    let stop = false;
    const load = async () => {
      try {
        const { count } = await supabase
          .from("subscriptions")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending");
        if (!stop) setAdminCount(count ?? 0);
      } catch { if (!stop) setAdminCount(0); }
    };
    load();
    const t = setInterval(load, 30000);
    return () => { stop = true; clearInterval(t); };
  }, [isAdmin]);



  // Listen for global auth-open event
  useEffect(() => {
    const onOpenAuth = () => setAuthOpen(true);
    window.addEventListener("4xlife:open-auth", onOpenAuth);
    return () => window.removeEventListener("4xlife:open-auth", onOpenAuth);
  }, []);

  // Close drawer on resize to desktop
  useEffect(() => {
    const onResize = () => { if (window.innerWidth >= 1024) setOpen(false); };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Lock body scroll while drawer open
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  const closeDrawer = () => setOpen(false);

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/70 backdrop-blur-xl supports-[backdrop-filter]:bg-background/50">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-3 px-4 md:px-8">
          {/* Logo */}
          <Link to="/" className="flex min-w-0 items-center gap-2">
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-gradient-to-br from-accent-cyan to-primary text-background">
              <Activity className="size-4" strokeWidth={2.75} />
            </span>
            <span className="font-mono text-sm font-bold tracking-widest text-foreground">4xLifeAI</span>
            <span className="hidden sm:inline-flex rounded-md border border-accent-cyan/40 bg-accent-cyan/10 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-widest text-accent-cyan">
              SMC ENGINE
            </span>
          </Link>

          {/* Center nav (desktop) */}
          <nav className="ml-6 hidden flex-1 items-center gap-1 lg:flex">
            {NAV_LINKS.map((l) => {
              const isActive = l.to === "/" ? pathname === "/" : pathname.startsWith(l.to);
              return (
                <Link
                  key={l.to}
                  to={l.to}
                  className={`rounded-md px-3 py-1.5 font-mono text-[11px] font-bold tracking-widest transition-colors ${
                    isActive
                      ? "bg-accent-cyan/10 text-accent-cyan"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {l.label.toUpperCase()}
                </Link>
              );
            })}
            {isAdmin && (
              <Link
                to="/admin"
                className={`relative ml-1 inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-400/10 px-3 py-1.5 font-mono text-[11px] font-bold tracking-widest transition-colors ${
                  pathname.startsWith("/admin") ? "text-amber-300" : "text-amber-300/80 hover:text-amber-300"
                }`}
              >
                <Shield className="size-3.5" /> ADMIN
                {adminCount > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 grid min-w-[18px] h-[18px] place-items-center rounded-full bg-red-500 px-1 font-mono text-[9px] font-bold text-white shadow-[0_0_8px_rgba(239,68,68,0.7)]">
                    {adminCount > 99 ? "99+" : adminCount}
                  </span>
                )}
              </Link>
            )}
          </nav>


          {/* Right (desktop) */}
          <div className="ml-auto hidden items-center gap-2 lg:flex">
            <button
              onClick={() => setCoachOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-accent-cyan/40 bg-accent-cyan/10 px-3 py-1.5 font-mono text-[11px] font-bold tracking-widest text-accent-cyan hover:bg-accent-cyan/20 transition-colors"
            >
              <Target className="size-3.5" /> AI COACH
            </button>
            <a
              href={TELEGRAM_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#229ED9] px-3 py-1.5 font-mono text-[11px] font-bold tracking-widest text-white hover:bg-[#1d8bc0] transition-colors"
            >
              <Send className="size-3.5" /> JOIN TELEGRAM
            </a>
            <a
              href={EXNESS_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-amber-400 to-yellow-500 px-3 py-1.5 font-mono text-[11px] font-bold tracking-widest text-black shadow-[0_0_14px_rgba(251,191,36,0.45)] hover:shadow-[0_0_22px_rgba(251,191,36,0.65)] hover:brightness-110 transition"
            >
              <ExternalLink className="size-3.5" /> OPEN EXNESS
            </a>
            {user ? (
              <div className="flex items-center gap-1.5">
                <span className={`hidden xl:inline max-w-[160px] truncate font-mono text-[11px] text-muted-foreground`}>{user.email}</span>
                <span className={`inline-flex items-center rounded-md border px-2 py-1 font-mono text-[10px] font-bold tracking-widest ${planTone}`}>{planLabel}</span>
                <button
                  onClick={() => signOut()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card/60 px-3 py-1.5 font-mono text-[11px] font-bold tracking-widest text-foreground hover:bg-card transition-colors"
                >
                  <LogOut className="size-3.5" /> LOGOUT
                </button>
              </div>
            ) : (
              <button
                onClick={() => setAuthOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card/60 px-3 py-1.5 font-mono text-[11px] font-bold tracking-widest text-foreground hover:bg-card transition-colors"
              >
                <LogIn className="size-3.5" /> LOGIN
              </button>
            )}
            <NotificationBell />
          </div>

          {/* Right (mobile) */}
          <div className="ml-auto flex items-center gap-1.5 lg:hidden">
            <NotificationBell mobile />
            <button
              aria-label="Open menu"
              onClick={() => setOpen(true)}
              className="grid size-9 place-items-center rounded-md border border-border bg-card/60 text-foreground"
            >
              <Menu className="size-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="absolute right-0 top-0 flex h-full w-[86%] max-w-sm flex-col border-l border-border/60 bg-background/95 backdrop-blur-xl">
            <div className="flex h-14 items-center justify-between border-b border-border/60 px-4">
              <span className="font-mono text-xs font-bold tracking-widest text-foreground">MENU</span>
              <button aria-label="Close menu" onClick={() => setOpen(false)} className="grid size-9 place-items-center rounded-md border border-border bg-card/60">
                <X className="size-4" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-4">
              <ul className="space-y-1">
                {NAV_LINKS.map((l) => {
                  const isActive = l.to === "/" ? pathname === "/" : pathname.startsWith(l.to);
                  return (
                    <li key={l.to}>
                      <Link
                        to={l.to}
                        onClick={closeDrawer}
                        className={`block w-full rounded-md px-3 py-3 text-left font-mono text-xs font-bold tracking-widest transition-colors ${
                          isActive
                            ? "bg-accent-cyan/10 text-accent-cyan"
                            : "text-muted-foreground hover:bg-card hover:text-foreground"
                        }`}
                      >
                        {l.label.toUpperCase()}
                      </Link>
                    </li>
                  );
                })}
                {isAdmin && (
                  <li>
                    <Link
                      to="/admin"
                      onClick={closeDrawer}
                      className="relative flex items-center gap-2 rounded-md border border-amber-400/50 bg-amber-400/10 px-3 py-3 font-mono text-xs font-bold tracking-widest text-amber-300"
                    >
                      <Shield className="size-4" /> ADMIN
                      {adminCount > 0 && (
                        <span className="ml-auto grid min-w-[20px] h-[20px] place-items-center rounded-full bg-red-500 px-1.5 font-mono text-[10px] font-bold text-white shadow-[0_0_8px_rgba(239,68,68,0.7)]">
                          {adminCount > 99 ? "99+" : adminCount}
                        </span>
                      )}
                    </Link>
                  </li>
                )}
              </ul>


              <div className="mt-6 space-y-2">
                <button
                  onClick={() => { setOpen(false); setCoachOpen(true); }}
                  className="flex w-full items-center justify-center gap-2 rounded-md border border-accent-cyan/40 bg-accent-cyan/10 px-3 py-3 font-mono text-xs font-bold tracking-widest text-accent-cyan"
                >
                  <Target className="size-4" /> AI COACH
                </button>
                <a
                  href={TELEGRAM_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[#229ED9] px-3 py-3 font-mono text-xs font-bold tracking-widest text-white"
                >
                  <Send className="size-4" /> JOIN TELEGRAM
                </a>
                <a
                  href={EXNESS_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-gradient-to-r from-amber-400 to-yellow-500 px-3 py-3 font-mono text-xs font-bold tracking-widest text-black shadow-[0_0_14px_rgba(251,191,36,0.45)]"
                >
                  <ExternalLink className="size-4" /> OPEN EXNESS
                </a>
              </div>
            </nav>

            <div className="border-t border-border/60 p-4">
              {user ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between rounded-md border border-border bg-background/40 px-3 py-2">
                    <span className="truncate font-mono text-[11px] text-muted-foreground">{user.email}</span>
                    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold tracking-widest ${planTone}`}>{planLabel}</span>
                  </div>
                  <button
                    onClick={() => { signOut(); setOpen(false); }}
                    className="flex w-full items-center justify-center gap-2 rounded-md border border-border bg-card/60 px-3 py-3 font-mono text-xs font-bold tracking-widest text-foreground"
                  >
                    <LogOut className="size-4" /> LOGOUT
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => { setOpen(false); setAuthOpen(true); }}
                  className="flex w-full items-center justify-center gap-2 rounded-md border border-border bg-card/60 px-3 py-3 font-mono text-xs font-bold tracking-widest text-foreground"
                >
                  <LogIn className="size-4" /> LOGIN
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
      <AICoachPanel open={coachOpen} onClose={() => setCoachOpen(false)} />
    </>
  );
}
