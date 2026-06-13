import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Lock, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Reset password — 4xLifeAI" }] }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (pw !== confirm) { setErr("Passwords do not match"); return; }
    if (pw.length < 6) { setErr("Password must be at least 6 characters"); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    setOk(true);
    setTimeout(() => navigate({ to: "/" }), 1500);
  };

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-2xl border border-border bg-card/80 backdrop-blur p-6">
        <h1 className="mb-4 font-mono text-lg font-bold tracking-wider text-foreground">Set new password</h1>
        {ok ? (
          <p className="rounded-md border border-bull/40 bg-bull/10 px-3 py-2 font-mono text-[11px] text-bull">
            Password updated. Redirecting…
          </p>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            {err && <div className="rounded-md border border-bear/40 bg-bear/10 px-3 py-2 font-mono text-[11px] text-bear">{err}</div>}
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <input type="password" required value={pw} onChange={(e) => setPw(e.target.value)} placeholder="new password" minLength={6}
                className="w-full rounded-md border border-border bg-background/60 px-9 py-2.5 font-mono text-sm text-foreground focus:border-accent-cyan focus:outline-none" />
            </div>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <input type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="confirm password" minLength={6}
                className="w-full rounded-md border border-border bg-background/60 px-9 py-2.5 font-mono text-sm text-foreground focus:border-accent-cyan focus:outline-none" />
            </div>
            <button type="submit" disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-accent-cyan py-2.5 font-mono text-xs font-bold tracking-widest text-background hover:brightness-110 disabled:opacity-50">
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : null} UPDATE PASSWORD
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
