import { useState } from "react";
import { X, Mail, Lock, User as UserIcon, ArrowLeft, Loader2, KeyRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type View = "login" | "signup" | "forgot" | "verify";

interface Props {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({ open, onClose }: Props) {
  const [view, setView] = useState<View>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [fullName, setFullName] = useState("");
  const [otp, setOtp] = useState("");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (!open) return null;

  const reset = () => { setError(null); setSuccess(null); };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault(); reset(); setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      if (error.message.toLowerCase().includes("not confirmed") || (error as any).code === "email_not_confirmed") {
        setView("verify");
        setSuccess("Your email isn't verified yet. Enter the verification code we sent you, or resend a new one.");
        return;
      }
      setError(error.message);
      return;
    }
    try {
      if (remember) localStorage.setItem("auth_remember", "1");
      else localStorage.removeItem("auth_remember");
    } catch {}
    onClose();
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault(); reset();
    if (password !== confirm) { setError("Passwords do not match"); return; }
    if (password.length < 6) { setError("Password must be at least 6 characters"); return; }
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/`,
        data: { full_name: fullName },
      },
    });
    if (error) { setBusy(false); setError(error.message); return; }
    // Auto-confirm enabled — sign in immediately if no session was returned
    if (!data.session) {
      await supabase.auth.signInWithPassword({ email, password });
    }
    setBusy(false);
    onClose();
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault(); reset();
    const code = otp.replace(/\D/g, "");
    if (code.length < 6) { setError("Enter the full verification code from your email"); return; }
    setBusy(true);
    // Try signup confirmation first, then generic email OTP (covers login OTP / resend)
    let { error } = await supabase.auth.verifyOtp({ email, token: code, type: "signup" });
    if (error) {
      const second = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
      error = second.error;
    }
    setBusy(false);
    if (error) {
      setError(
        /expired|invalid/i.test(error.message)
          ? "That code is invalid or expired. Tap Resend code to get a new one."
          : error.message,
      );
      return;
    }
    setOtp("");
    onClose();
  };

  const handleResend = async () => {
    reset(); setBusy(true);
    const { error } = await supabase.auth.resend({ type: "signup", email });
    setBusy(false);
    if (error) { setError(error.message); return; }
    setSuccess("New code sent. Check your inbox.");
  };


  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault(); reset(); setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (error) { setError(error.message); return; }
    setSuccess("Reset link sent. Check your email.");
  };

  const inputCls =
    "w-full rounded-md border border-border bg-background/60 px-9 py-2.5 font-mono text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-accent-cyan focus:outline-none focus:ring-1 focus:ring-accent-cyan/40";

  const primaryBtn =
    "w-full inline-flex items-center justify-center gap-2 rounded-md bg-accent-cyan py-2.5 font-mono text-xs font-bold tracking-widest text-background hover:brightness-110 disabled:opacity-50 transition";

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-border bg-card/95 backdrop-blur-xl p-6"
      >
        <button onClick={onClose} aria-label="Close" className="absolute right-4 top-4 grid size-8 place-items-center rounded-md border border-border text-muted-foreground hover:text-foreground">
          <X className="size-4" />
        </button>

        {/* Tabs */}
        {(view === "login" || view === "signup") && (
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-md border border-border bg-background/40 p-1">
            <button
              onClick={() => { setView("login"); reset(); }}
              className={`rounded px-3 py-1.5 font-mono text-[11px] font-bold tracking-widest transition-colors ${view === "login" ? "bg-accent-cyan/15 text-accent-cyan" : "text-muted-foreground hover:text-foreground"}`}
            >LOGIN</button>
            <button
              onClick={() => { setView("signup"); reset(); }}
              className={`rounded px-3 py-1.5 font-mono text-[11px] font-bold tracking-widest transition-colors ${view === "signup" ? "bg-accent-cyan/15 text-accent-cyan" : "text-muted-foreground hover:text-foreground"}`}
            >SIGN UP</button>
          </div>
        )}

        {(view === "forgot" || view === "verify") && (
          <button onClick={() => { setView("login"); reset(); setOtp(""); }} className="mb-4 inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-3" /> BACK TO LOGIN
          </button>
        )}

        <h2 className="mb-4 font-mono text-lg font-bold tracking-wider text-foreground">
          {view === "login" && "Welcome back"}
          {view === "signup" && "Create your account"}
          {view === "forgot" && "Reset password"}
          {view === "verify" && "Verify your email"}
        </h2>

        {error && (
          <div className="mb-3 rounded-md border border-bear/40 bg-bear/10 px-3 py-2 font-mono text-[11px] text-bear">{error}</div>
        )}
        {success && (
          <div className="mb-3 rounded-md border border-bull/40 bg-bull/10 px-3 py-2 font-mono text-[11px] text-bull">{success}</div>
        )}

        {view === "login" && (
          <form onSubmit={handleLogin} className="space-y-3">
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@address.com" className={inputCls} />
            </div>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="password" className={inputCls} />
            </div>
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 font-mono text-[11px] text-muted-foreground cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="size-3.5 rounded border-border bg-background/60 text-accent-cyan focus:ring-accent-cyan/40 accent-accent-cyan"
                />
                Remember me
              </label>
              <button type="button" onClick={() => { setView("forgot"); reset(); }} className="font-mono text-[11px] text-accent-cyan hover:underline">Forgot password?</button>
            </div>
            <button type="submit" disabled={busy} className={primaryBtn}>
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : null} LOGIN
            </button>
            <p className="text-center font-mono text-[11px] text-muted-foreground">
              No account? <button type="button" onClick={() => { setView("signup"); reset(); }} className="text-accent-cyan hover:underline">Sign up</button>
            </p>
          </form>
        )}

        {view === "signup" && (
          <form onSubmit={handleSignup} className="space-y-3">
            <div className="relative">
              <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="full name" maxLength={100} className={inputCls} />
            </div>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@address.com" maxLength={255} className={inputCls} />
            </div>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="password (min 6)" minLength={6} className={inputCls} />
            </div>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <input type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="confirm password" minLength={6} className={inputCls} />
            </div>
            <button type="submit" disabled={busy} className={primaryBtn}>
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : null} SIGN UP
            </button>
            <p className="text-center font-mono text-[11px] text-muted-foreground">
              Have an account? <button type="button" onClick={() => { setView("login"); reset(); }} className="text-accent-cyan hover:underline">Login</button>
            </p>
          </form>
        )}

        {view === "forgot" && (
          <form onSubmit={handleForgot} className="space-y-3">
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@address.com" className={inputCls} />
            </div>
            <button type="submit" disabled={busy} className={primaryBtn}>
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : null} SEND RESET LINK
            </button>
          </form>
        )}

        {view === "verify" && (
          <form onSubmit={handleVerify} className="space-y-3">
            <p className="font-mono text-[11px] text-muted-foreground">
              We sent a verification code to <span className="text-foreground">{email || "your email"}</span>. Enter it below to activate your account.
            </p>
            {!email && (
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@address.com" className={inputCls} />
              </div>
            )}
            <div className="relative">
              <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <input
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="one-time-code"
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 8))}
                placeholder="12345678"
                maxLength={8}
                className={`${inputCls} tracking-[0.4em] text-center text-lg`}
              />
            </div>
            <button type="submit" disabled={busy || otp.length < 6} className={primaryBtn}>
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : null} VERIFY EMAIL
            </button>
            <div className="flex items-center justify-between font-mono text-[11px]">
              <button type="button" onClick={handleResend} disabled={busy || !email} className="text-accent-cyan hover:underline disabled:opacity-50">
                Resend code
              </button>
              <button type="button" onClick={() => { setView("login"); reset(); setOtp(""); }} className="text-muted-foreground hover:text-foreground">
                Back to login
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
