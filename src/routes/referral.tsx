import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Gift, Copy, Check, Send, Users, DollarSign, Loader as Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/referral")({
  head: () => ({
    meta: [
      { title: "Refer & Earn — 4xLifeAI" },
      { name: "description", content: "Share 4xLifeAI with friends and earn rewards for each referral who upgrades to Premium or VIP." },
      { property: "og:title", content: "Refer & Earn — 4xLifeAI" },
      { property: "og:description", content: "Share 4xLifeAI with friends and earn rewards for each referral who upgrades to Premium or VIP." },
    ],
  }),
  component: ReferralPage,
});

interface ReferralStats {
  count: number;
  rewarded: number;
  pending: number;
  total_earned: number;
}

interface ReferralItem {
  id: string;
  referred_email: string | null;
  status: string;
  created_at: string;
}

function ReferralPage() {
  const { user } = useAuth();
  const [referralCode, setReferralCode] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<ReferralStats>({ count: 0, rewarded: 0, pending: 0, total_earned: 0 });
  const [referrals, setReferrals] = useState<ReferralItem[]>([]);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const loadData = async () => {
      try {
        // Get user's referral code
        const { data: profile } = await supabase
          .from("profiles")
          .select("referral_code")
          .eq("id", user.id)
          .single();

        if (profile?.referral_code) {
          setReferralCode(profile.referral_code);
        } else {
          // Generate a new code
          const newCode = user.id.substring(0, 8).toUpperCase();
          await supabase.from("profiles").update({ referral_code: newCode }).eq("id", user.id);
          setReferralCode(newCode);
        }

        // Get referral stats
        const { data: referralData } = await supabase
          .from("referrals")
          .select("id, status, referred_id, created_at, reward_earned")
          .eq("referrer_id", user.id);

        if (referralData) {
          const rewarded = referralData.filter((r) => r.status === "rewarded").length;
          const pending = referralData.filter((r) => r.status === "pending").length;
          const totalEarned = referralData.reduce((sum, r) => sum + (Number(r.reward_earned) || 0), 0);
          setStats({
            count: referralData.length,
            rewarded,
            pending,
            total_earned: totalEarned,
          });
          setReferrals(
            referralData.map((r) => ({
              id: r.id,
              referred_email: null,
              status: r.status,
              created_at: r.created_at,
            }))
          );
        }
      } catch (err) {
        console.error("Error loading referral data:", err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [user]);

  const referralLink = referralCode ? `https://4xlifeai.com?ref=${referralCode}` : "";

  const copyLink = async () => {
    if (!referralLink) return;
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const shareTelegram = () => {
    const text = `Join 4xLifeAI for smart money concept trading signals! ${referralLink}`;
    window.open(`https://t.me/share/url?url=${encodeURIComponent(referralLink)}&text=${encodeURIComponent(text)}`, "_blank");
  };

  return (
    <div className="min-h-screen px-4 py-6 md:px-8 md:py-10">
      <div className="mx-auto max-w-[800px] space-y-6">
        <header className="flex items-center gap-2">
          <Gift className="size-5 text-accent-cyan" />
          <h1 className="font-mono text-sm font-bold tracking-widest text-foreground">REFER & EARN</h1>
        </header>

        {!user ? (
          <div className="rounded-xl border border-border bg-card/40 p-6 text-center">
            <p className="text-sm text-muted-foreground">Sign in to access your referral link and track rewards.</p>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="size-6 animate-spin text-accent-cyan" />
          </div>
        ) : (
          <>
            {/* Referral Link Section */}
            <section className="rounded-xl border border-border bg-card/40 p-6 space-y-4">
              <div>
                <p className="font-mono text-[10px] tracking-widest text-muted-foreground">YOUR UNIQUE REFERRAL LINK</p>
                <div className="mt-2 flex items-center gap-2">
                  <div className="flex-1 rounded-md border border-border bg-background/60 px-3 py-2 font-mono text-xs text-foreground truncate">
                    {referralLink}
                  </div>
                  <button
                    onClick={copyLink}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card/60 px-3 py-2 font-mono text-[11px] font-bold tracking-widest text-foreground hover:border-accent-cyan transition-colors"
                  >
                    {copied ? <Check className="size-3.5 text-bull" /> : <Copy className="size-3.5" />}
                    {copied ? "COPIED" : "COPY"}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:gap-3">
                <button
                  onClick={shareTelegram}
                  className="flex items-center justify-center gap-2 rounded-md bg-[#229ED9] px-4 py-2.5 font-mono text-[11px] font-bold tracking-widest text-white hover:bg-[#1d8bc0] transition-colors"
                >
                  <Send className="size-4" /> SHARE ON TELEGRAM
                </button>
              </div>

              <p className="text-xs text-muted-foreground">
                Share your link with friends. When they sign up and upgrade to Premium or VIP, you earn rewards!
              </p>
            </section>

            {/* Stats */}
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-border bg-card/40 p-4 text-center">
                <Users className="mx-auto size-5 text-muted-foreground" />
                <p className="mt-2 font-mono text-2xl font-bold text-foreground">{stats.count}</p>
                <p className="font-mono text-[10px] tracking-widest text-muted-foreground">REFERRALS</p>
              </div>
              <div className="rounded-xl border border-border bg-card/40 p-4 text-center">
                <Check className="mx-auto size-5 text-bull" />
                <p className="mt-2 font-mono text-2xl font-bold text-foreground">{stats.rewarded}</p>
                <p className="font-mono text-[10px] tracking-widest text-muted-foreground">REWARDED</p>
              </div>
              <div className="rounded-xl border border-border bg-card/40 p-4 text-center">
                <Gift className="mx-auto size-5 text-amber-400" />
                <p className="mt-2 font-mono text-2xl font-bold text-foreground">{stats.pending}</p>
                <p className="font-mono text-[10px] tracking-widest text-muted-foreground">PENDING</p>
              </div>
              <div className="rounded-xl border border-accent-cyan/40 bg-accent-cyan/5 p-4 text-center">
                <DollarSign className="mx-auto size-5 text-accent-cyan" />
                <p className="mt-2 font-mono text-2xl font-bold text-accent-cyan">${stats.total_earned}</p>
                <p className="font-mono text-[10px] tracking-widest text-muted-foreground">EARNED</p>
              </div>
            </section>

            {/* Referral History */}
            <section className="rounded-xl border border-border bg-card/40 p-6 space-y-4">
              <h2 className="font-mono text-xs font-bold tracking-widest text-muted-foreground">REFERRAL HISTORY</h2>

              {referrals.length === 0 ? (
                <p className="text-center text-xs text-muted-foreground py-6">
                  No referrals yet. Share your link to start earning!
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-border/60 text-left">
                        <th className="pb-2 font-mono text-[10px] tracking-widest text-muted-foreground">EMAIL</th>
                        <th className="pb-2 font-mono text-[10px] tracking-widest text-muted-foreground">DATE</th>
                        <th className="pb-2 font-mono text-[10px] tracking-widest text-muted-foreground">STATUS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40">
                      {referrals.map((r) => (
                        <tr key={r.id}>
                          <td className="py-3 text-xs text-foreground">
                            {r.referred_email || "User"}
                          </td>
                          <td className="py-3 text-xs text-muted-foreground">
                            {new Date(r.created_at).toLocaleDateString()}
                          </td>
                          <td className="py-3">
                            <span className={`inline-flex rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                              r.status === "rewarded"
                                ? "bg-bull/20 text-bull"
                                : r.status === "qualified"
                                  ? "bg-accent-cyan/20 text-accent-cyan"
                                  : "bg-amber-400/20 text-amber-300"
                            }`}>
                              {r.status.toUpperCase()}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* How it works */}
            <section className="rounded-xl border border-border bg-card/40 p-6 space-y-3">
              <h2 className="font-mono text-xs font-bold tracking-widest text-muted-foreground">HOW IT WORKS</h2>
              <ol className="space-y-2 text-xs text-muted-foreground list-decimal list-inside">
                <li>Share your unique referral link with friends</li>
                <li>Friends sign up for a free 4xLifeAI account</li>
                <li>When they upgrade to Premium or VIP, you earn rewards</li>
                <li>Contact @TOFIFX1 on Telegram to claim your rewards</li>
              </ol>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
