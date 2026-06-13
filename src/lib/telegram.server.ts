// Telegram notification helpers (server-only).
// Uses the Lovable connector gateway — never expose to the client.
// Channel/admin IDs are not secrets; safe to keep as constants.

const GATEWAY_URL = "https://connector-gateway.lovable.dev/telegram";

export const TELEGRAM_FREE_CHANNEL = "@forxLifeAI_Free";
export const TELEGRAM_VIP_CHANNEL = "-1003988173946";
export const TELEGRAM_ADMIN_ID = "6159925480";

export type SignalDirection = "BUY" | "SELL";
export type SignalQuality = "HIGH" | "MEDIUM" | "LOW";
export type SignalRisk = "LOW" | "MEDIUM" | "HIGH";

export interface SignalPayload {
  pair: string;
  direction: SignalDirection;
  quality: SignalQuality;
  session: string;
  entry: number | string;
  sl: number | string;
  tp1: number | string;
  tp2: number | string;
  tp3: number | string;
  score: number | string;
  risk: SignalRisk;
  winRate: string; // e.g. "65-70%"
}

// ---------- Core sender ----------

export async function sendTelegramMessage(
  chatId: string | number,
  text: string,
  opts: { parseMode?: "HTML" | "Markdown" | "MarkdownV2"; disablePreview?: boolean } = {},
): Promise<{ ok: boolean; error?: string; messageId?: number }> {
  const LOVABLE_API_KEY = process.env.LOVABLE_API_KEY;
  const TELEGRAM_API_KEY = process.env.TELEGRAM_API_KEY;

  if (!LOVABLE_API_KEY || !TELEGRAM_API_KEY) {
    return { ok: false, error: "Telegram credentials not configured" };
  }

  try {
    const res = await fetch(`${GATEWAY_URL}/sendMessage`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "X-Connection-Api-Key": TELEGRAM_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: opts.parseMode,
        disable_web_page_preview: opts.disablePreview ?? true,
      }),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok) {
      return { ok: false, error: `Telegram ${res.status}: ${JSON.stringify(data)}` };
    }
    return { ok: true, messageId: data.result?.message_id };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

// ---------- Formatters ----------

const SEP = "━━━━━━━━━━━━━━━━━━━━";

// Pip size: JPY pairs & XAU use 0.01, everything else 0.0001
export function pipSize(pair: string): number {
  const p = pair.toUpperCase();
  if (p.includes("JPY")) return 0.01;
  if (p.includes("XAU") || p.includes("GOLD")) return 0.1;
  return 0.0001;
}

export function calcPips(pair: string, from: number | string, to: number | string): number {
  const a = typeof from === "string" ? parseFloat(from) : from;
  const b = typeof to === "string" ? parseFloat(to) : to;
  if (!isFinite(a) || !isFinite(b)) return 0;
  return Math.round(Math.abs(b - a) / pipSize(pair));
}

export function formatSignalMessage(s: SignalPayload): string {
  const arrow = s.direction === "BUY" ? "🟢 BUY" : "🔴 SELL";
  const slPips = calcPips(s.pair, s.entry, s.sl);
  const tp1Pips = calcPips(s.pair, s.entry, s.tp1);
  const tp2Pips = calcPips(s.pair, s.entry, s.tp2);
  const tp3Pips = calcPips(s.pair, s.entry, s.tp3);
  return [
    "🚨 4xLifeAI VIP SIGNAL",
    SEP,
    `Pair:    ${s.pair}`,
    `Signal:  ${arrow}`,
    SEP,
    `Entry:   ${s.entry}`,
    `SL:      ${s.sl}   (-${slPips} pips)`,
    `TP1:     ${s.tp1}   (+${tp1Pips} pips)`,
    `TP2:     ${s.tp2}   (+${tp2Pips} pips)`,
    `TP3:     ${s.tp3}   (+${tp3Pips} pips)`,
    SEP,
    `Score:   ${s.score}/10`,
    `Quality: ${s.quality}`,
    `Risk:    ${s.risk}`,
    `Win Rate:${s.winRate}`,
    `Session: ${s.session}`,
    SEP,
    "4xLifeAI Terminal 🤖",
  ].join("\n");
}

export function formatFreeSignalTeaser(s: Pick<SignalPayload, "pair" | "direction" | "quality" | "session">): string {
  return [
    `🔔 SIGNAL DETECTED — ${s.pair}`,
    SEP,
    `Direction: ${s.direction}`,
    `Quality: ${s.quality}`,
    `Session: ${s.session}`,
    SEP,
    "🔒 Full details = Premium only",
    "Upgrade: https://tradelytics-ai.lovable.app/plans",
    SEP,
    "4xLifeAI Terminal 🤖",
  ].join("\n");
}

// ---------- Channel senders ----------

export async function sendFreeChannelSignal(s: SignalPayload) {
  return sendTelegramMessage(TELEGRAM_FREE_CHANNEL, formatFreeSignalTeaser(s));
}

export async function sendVipChannelSignal(s: SignalPayload) {
  return sendTelegramMessage(TELEGRAM_VIP_CHANNEL, formatSignalMessage(s));
}

// ---------- TP / SL updates (VIP only) ----------

export type TpSlEvent = "TP1" | "TP2" | "TP3" | "SL";

export async function sendTpSlUpdate(pair: string, event: TpSlEvent, pips: number) {
  let text = "";
  switch (event) {
    case "TP1":
      text = `✅ TP1 HIT — ${pair} +${pips} pips +1R`;
      break;
    case "TP2":
      text = `✅ TP2 HIT — ${pair} +${pips} pips +2R`;
      break;
    case "TP3":
      text = `🎯 TP3 HIT — ${pair} FULL PROFIT 🔥`;
      break;
    case "SL":
      text = `❌ SL HIT  — ${pair} -${pips} pips -1R`;
      break;
  }
  return sendTelegramMessage(TELEGRAM_VIP_CHANNEL, text);
}

// ---------- Rich TP/SL outcome (channel + user DM) ----------

export interface OutcomeContext {
  pair: string;
  direction: SignalDirection;
  entry: number | string;
  sl: number | string;
  tp1: number | string;
  tp2: number | string;
  tp3: number | string;
  pips: number;
  rMultiple: number;
  duration?: string;
}

function formatOutcomeMessage(event: TpSlEvent, c: OutcomeContext): string {
  const dir = c.direction === "BUY" ? "🟢 BUY" : "🔴 SELL";
  switch (event) {
    case "TP1":
      return [
        `✅ TP1 HIT — ${c.pair}`,
        SEP,
        `Entry: ${c.entry} → TP1: ${c.tp1}`,
        `Pips: +${c.pips} | R: +1R`,
        "Signal still active!",
        `TP2 target: ${c.tp2}`,
        "Move SL to breakeven ✅",
        SEP,
        "4xLifeAI Terminal 🤖",
      ].join("\n");
    case "TP2":
      return [
        `✅✅ TP2 HIT — ${c.pair}`,
        SEP,
        `Pips: +${c.pips} | R: +2R`,
        "Signal still active!",
        `TP3 target: ${c.tp3}`,
        "Trail SL to TP1 level ✅",
        SEP,
        "4xLifeAI Terminal 🤖",
      ].join("\n");
    case "TP3":
      return [
        "🎯 FULL TARGET HIT!",
        SEP,
        `Pair: ${c.pair} ${dir}`,
        `Entry: ${c.entry}`,
        `TP3: ${c.tp3}`,
        SEP,
        `Pips: +${c.pips} 🔥`,
        `R Multiple: +${c.rMultiple}R 🔥`,
        "Result: WIN ✅",
        SEP,
        "4xLifeAI Terminal 🤖",
      ].join("\n");
    case "SL":
      return [
        "❌ STOP LOSS HIT",
        SEP,
        `Pair: ${c.pair} ${dir}`,
        `Entry: ${c.entry}`,
        `SL: ${c.sl}`,
        SEP,
        `Pips: -${c.pips}`,
        "R Multiple: -1R",
        "Risk was managed properly.",
        "Next setup loading... 🔄",
        SEP,
        "4xLifeAI Terminal 🤖",
      ].join("\n");
  }
}

export async function sendRichOutcome(
  event: TpSlEvent,
  ctx: OutcomeContext,
  userTelegramId?: string | number | null,
) {
  const text = formatOutcomeMessage(event, ctx);
  // VIP channel always
  await sendTelegramMessage(TELEGRAM_VIP_CHANNEL, text);
  // TP3 full target also goes to FREE channel
  if (event === "TP3") {
    await sendTelegramMessage(TELEGRAM_FREE_CHANNEL, text);
  }
  // User DM if linked
  if (userTelegramId) {
    await sendTelegramMessage(userTelegramId, text);
  }
}

// ---------- Admin notifications ----------

export async function notifyAdmin(text: string) {
  return sendTelegramMessage(TELEGRAM_ADMIN_ID, text);
}

export const adminEvents = {
  newSignup: (email: string, time = new Date().toISOString()) =>
    notifyAdmin(`👤 New signup: ${email} ${time}`),
  paymentSubmitted: (email: string, plan: string) =>
    notifyAdmin(`💰 Payment submitted: ${email} ${plan}`),
  planActivated: (email: string, plan: string) =>
    notifyAdmin(`✅ Plan activated: ${email} ${plan}`),
  signalFired: (pair: string, direction: SignalDirection) =>
    notifyAdmin(`🚨 Signal fired: ${pair} ${direction}`),
  scanComplete: (count: number) =>
    notifyAdmin(`📊 Scan complete: ${count} signals`),
  supportTicket: (email: string, subject: string) =>
    notifyAdmin(`🎫 Support ticket: ${email} ${subject}`),
  priceAlert: (email: string, pair: string) =>
    notifyAdmin(`🔔 Price alert: ${email} ${pair}`),
};

// ---------- User personal DMs ----------

export async function sendUserDM(telegramId: string | number | null | undefined, text: string) {
  if (!telegramId) return { ok: true, skipped: true } as const;
  return sendTelegramMessage(telegramId, text);
}

export const userMessages = {
  welcome: (telegramId: string | number | null | undefined, name?: string) =>
    sendUserDM(
      telegramId,
      `👋 Welcome${name ? ` ${name}` : ""} to 4xLifeAI!\nYou'll receive your signals here.`,
    ),
  planActivated: (telegramId: string | number | null | undefined, plan: string) =>
    sendUserDM(telegramId, `✅ Your ${plan} plan is now active. Enjoy your signals!`),
  signal: (telegramId: string | number | null | undefined, s: SignalPayload, isPremium: boolean) =>
    sendUserDM(telegramId, isPremium ? formatSignalMessage(s) : formatFreeSignalTeaser(s)),
  priceAlert: (telegramId: string | number | null | undefined, pair: string, price: string | number) =>
    sendUserDM(telegramId, `🔔 Price alert — ${pair} reached ${price}`),
};
