// Server function for crypto payment proof submission.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

interface SubmitInput {
  plan: string;
  amount: number;
  network: "BEP20" | "TRC20";
  tx_hash: string;
  screenshot_url?: string | null;
  telegram_username?: string | null;
  email?: string | null;
}

export const submitPaymentProof = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: SubmitInput) => {
    if (!input?.plan) throw new Error("Missing plan");
    if (!input?.network) throw new Error("Missing network");
    if (!input?.tx_hash || input.tx_hash.trim().length < 6)
      throw new Error("Invalid transaction hash");
    if (!Number.isFinite(input?.amount) || input.amount <= 0)
      throw new Error("Invalid amount");
    return {
      plan: String(input.plan).slice(0, 32),
      amount: Number(input.amount),
      network: input.network,
      tx_hash: String(input.tx_hash).trim().slice(0, 200),
      screenshot_url: input.screenshot_url ? String(input.screenshot_url).slice(0, 1000) : null,
      telegram_username: input.telegram_username ? String(input.telegram_username).slice(0, 64) : null,
      email: input.email ? String(input.email).slice(0, 200) : null,
    };
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: row, error } = await supabase
      .from("subscriptions")
      .insert({
        user_id: userId,
        plan: data.plan,
        amount: data.amount,
        network: data.network,
        tx_hash: data.tx_hash,
        screenshot_url: data.screenshot_url,
        telegram_username: data.telegram_username,
        email: data.email,
        status: "pending",
      })
      .select("id")
      .single();

    if (error) throw new Error(error.message);

    // Fire-and-forget Telegram admin notification
    try {
      const { notifyAdmin } = await import("./telegram.server");
      const lines = [
        "💰 NEW PAYMENT SUBMITTED",
        "━━━━━━━━━━━━━━━━━━━━",
        `Plan: ${data.plan} — $${data.amount}`,
        `Email: ${data.email ?? "n/a"}`,
        `Telegram: ${data.telegram_username ?? "n/a"}`,
        `Network: ${data.network}`,
        `TX Hash: ${data.tx_hash}`,
        `Screenshot: ${data.screenshot_url ?? "n/a"}`,
        "━━━━━━━━━━━━━━━━━━━━",
        "⚡ Verify & activate now!",
        "━━━━━━━━━━━━━━━━━━━━",
      ].join("\n");
      await notifyAdmin(lines);
    } catch (e) {
      console.error("[payments] telegram notify failed", e);
    }

    return { id: row?.id };
  });
