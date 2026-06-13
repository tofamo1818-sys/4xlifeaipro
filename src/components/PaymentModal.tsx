import { useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Copy, Check, X, Upload, AlertTriangle, MessageCircle } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { submitPaymentProof } from "@/lib/payments.functions";

type Network = "BEP20" | "TRC20";

interface Wallet {
  id: Network;
  label: string;
  network: string;
  address: string;
}

const WALLETS: Wallet[] = [
  {
    id: "BEP20",
    label: "USDT BEP20 (BSC)",
    network: "BNB Smart Chain",
    address: "0xa061175dd8cd00a87ae55d29a3fc7c31f8cb476a",
  },
  {
    id: "TRC20",
    label: "USDT TRC20 (Tron)",
    network: "Tron Network",
    address: "TN3zCR5gACd16f7iDJH97GMB7mKRg3opXe",
  },
];

interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
  plan: { id: string; name: string; price: string; amount: number } | null;
}

export function PaymentModal({ open, onClose, plan }: PaymentModalProps) {
  const { user } = useAuth();
  const submitFn = useServerFn(submitPaymentProof);

  const [network, setNetwork] = useState<Network>("BEP20");
  const [showQrFor, setShowQrFor] = useState<Network | null>(null);
  const [copied, setCopied] = useState<Network | null>(null);
  const [txHash, setTxHash] = useState("");
  const [tgUser, setTgUser] = useState("");
  const [email, setEmail] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (open) {
      setEmail(user?.email ?? "");
      setSuccess(false);
      setError(null);
      setTxHash("");
      setTgUser("");
      setFile(null);
    }
  }, [open, user]);

  const wallet = useMemo(() => WALLETS.find((w) => w.id === network)!, [network]);

  if (!open || !plan) return null;

  const copy = async (addr: string, id: Network) => {
    try {
      await navigator.clipboard.writeText(addr);
      setCopied(id);
      setTimeout(() => setCopied(null), 1500);
    } catch {}
  };

  const uploadProof = async (): Promise<string | null> => {
    if (!file || !user) return null;
    const ext = file.name.split(".").pop() ?? "bin";
    const path = `${user.id}/${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("payment-proofs")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (upErr) throw new Error(`Upload failed: ${upErr.message}`);
    const { data } = await supabase.storage.from("payment-proofs").createSignedUrl(path, 60 * 60 * 24 * 30);
    return data?.signedUrl ?? path;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!user) {
      setError("Please sign in first.");
      return;
    }
    if (!txHash.trim()) {
      setError("Transaction hash is required.");
      return;
    }
    if (file && file.size > 10 * 1024 * 1024) {
      setError("Screenshot must be under 10MB.");
      return;
    }
    setSubmitting(true);
    try {
      const screenshot_url = await uploadProof();
      await submitFn({
        data: {
          plan: plan.name,
          amount: plan.amount,
          network,
          tx_hash: txHash.trim(),
          screenshot_url,
          telegram_username: tgUser.trim() || null,
          email: email.trim() || null,
        },
      });
      setSuccess(true);
    } catch (err) {
      setError((err as Error).message ?? "Submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-sm">
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Close"
        >
          <X className="size-4" />
        </button>

        {success ? (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
              <Check className="size-6" />
            </div>
            <h3 className="font-mono text-sm font-bold tracking-widest text-foreground">PAYMENT SUBMITTED</h3>
            <p className="text-xs text-muted-foreground">
              ✅ Payment proof submitted! We will verify and activate your plan within a few hours.
              Contact{" "}
              <a className="text-accent-cyan" href="https://t.me/TOFIFX1" target="_blank" rel="noreferrer">
                @TOFIFX1
              </a>{" "}
              on Telegram for faster activation.
            </p>
            <button
              onClick={onClose}
              className="mt-4 w-full rounded-md bg-gradient-to-r from-accent-cyan to-primary px-4 py-2.5 font-mono text-[11px] font-bold tracking-widest text-background"
            >
              CLOSE
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-5">
            {/* STEP 1 */}
            <div>
              <p className="font-mono text-[10px] tracking-widest text-muted-foreground">STEP 1 — PLAN</p>
              <div className="mt-1 flex items-baseline justify-between rounded-lg border border-border bg-muted/30 px-3 py-2">
                <span className="font-mono text-sm font-bold text-foreground">{plan.name}</span>
                <span className="font-mono text-lg text-accent-cyan">{plan.price}</span>
              </div>
            </div>

            {/* STEP 2 */}
            <div>
              <p className="font-mono text-[10px] tracking-widest text-muted-foreground">STEP 2 — SELECT NETWORK</p>
              <div className="mt-2 space-y-2">
                {WALLETS.map((w) => {
                  const active = network === w.id;
                  return (
                    <div
                      key={w.id}
                      className={`rounded-lg border p-3 transition ${
                        active ? "border-accent-cyan bg-accent-cyan/5" : "border-border bg-background/40"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setNetwork(w.id)}
                        className="flex w-full items-center justify-between text-left"
                      >
                        <div>
                          <div className="font-mono text-xs font-bold text-foreground">{w.label}</div>
                          <div className="text-[10px] text-muted-foreground">Network: {w.network}</div>
                        </div>
                        <div
                          className={`size-4 rounded-full border-2 ${
                            active ? "border-accent-cyan bg-accent-cyan" : "border-muted-foreground"
                          }`}
                        />
                      </button>
                      <div className="mt-2 break-all rounded bg-background/60 p-2 font-mono text-[10px] text-foreground/90">
                        {w.address}
                      </div>
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          onClick={() => copy(w.address, w.id)}
                          className="flex flex-1 items-center justify-center gap-1 rounded-md border border-border bg-background/60 px-2 py-1.5 text-[10px] font-mono tracking-widest text-foreground hover:border-accent-cyan"
                        >
                          {copied === w.id ? <Check className="size-3" /> : <Copy className="size-3" />}
                          {copied === w.id ? "COPIED" : "COPY"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowQrFor(showQrFor === w.id ? null : w.id)}
                          className="flex-1 rounded-md border border-border bg-background/60 px-2 py-1.5 text-[10px] font-mono tracking-widest text-foreground hover:border-accent-cyan"
                        >
                          {showQrFor === w.id ? "HIDE QR" : "SHOW QR"}
                        </button>
                      </div>
                      {showQrFor === w.id && (
                        <div className="mt-3 flex justify-center rounded-lg bg-white p-3">
                          <QRCodeSVG value={w.address} size={160} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* STEP 3 */}
            <div className="space-y-3">
              <p className="font-mono text-[10px] tracking-widest text-muted-foreground">STEP 3 — SUBMIT PROOF</p>
              <input
                value={txHash}
                onChange={(e) => setTxHash(e.target.value)}
                placeholder="Paste transaction hash here"
                className="w-full rounded-md border border-border bg-background/60 px-3 py-2 font-mono text-xs text-foreground outline-none focus:border-accent-cyan"
                required
              />
              <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-border bg-background/40 px-3 py-2 text-xs text-muted-foreground hover:border-accent-cyan">
                <Upload className="size-3.5" />
                <span className="truncate">{file ? file.name : "Upload screenshot (JPG/PNG/PDF · max 10MB)"}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </label>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                type="email"
                className="w-full rounded-md border border-border bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-accent-cyan"
              />
              <input
                value={tgUser}
                onChange={(e) => setTgUser(e.target.value)}
                placeholder="@yourusername"
                className="w-full rounded-md border border-border bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-accent-cyan"
              />
            </div>

            {/* Warnings */}
            <div className="space-y-1 rounded-md border border-amber-400/30 bg-amber-400/5 p-3 text-[10px] text-amber-200">
              <div className="flex items-center gap-1 font-mono font-bold tracking-widest">
                <AlertTriangle className="size-3" /> WARNINGS
              </div>
              <p>⚠️ Send ONLY USDT on the correct network</p>
              <p>⚠️ Wrong network = lost funds</p>
              <p>⚠️ Always submit TX hash proof</p>
              <p>⚠️ Minimum amount = plan price exactly</p>
              <p>⚠️ Contact @TOFIFX1 if any issues</p>
            </div>

            {error && (
              <div className="rounded-md border border-red-500/30 bg-red-500/10 p-2 text-xs text-red-300">{error}</div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-gradient-to-r from-accent-cyan to-primary px-4 py-2.5 font-mono text-[11px] font-bold tracking-widest text-background shadow-[0_0_14px_rgba(34,211,238,0.4)] disabled:opacity-60"
            >
              {submitting ? "SUBMITTING…" : "SUBMIT PAYMENT PROOF"}
            </button>

            <a
              href="https://t.me/TOFIFX1"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 text-[11px] text-accent-cyan hover:underline"
            >
              <MessageCircle className="size-3.5" />
              Need help with payment? Contact @TOFIFX1
            </a>
          </form>
        )}
      </div>
    </div>
  );
}
