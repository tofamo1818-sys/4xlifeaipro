import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const PAIR_RULES: Record<
  string,
  { stopMin: number; stopMax: number; pip: number; digits: number; maxDistance: number; tdSymbol: string }
> = {
  EURUSD: { stopMin: 6, stopMax: 15, pip: 0.0001, digits: 5, maxDistance: 3, tdSymbol: "EUR/USD" },
  GBPUSD: { stopMin: 6, stopMax: 15, pip: 0.0001, digits: 5, maxDistance: 4, tdSymbol: "GBP/USD" },
  USDJPY: { stopMin: 8, stopMax: 20, pip: 0.01, digits: 3, maxDistance: 5, tdSymbol: "USD/JPY" },
  GBPJPY: { stopMin: 13, stopMax: 20, pip: 0.01, digits: 3, maxDistance: 8, tdSymbol: "GBP/JPY" },
  AUDUSD: { stopMin: 6, stopMax: 15, pip: 0.0001, digits: 5, maxDistance: 4, tdSymbol: "AUD/USD" },
  USDCAD: { stopMin: 7, stopMax: 15, pip: 0.0001, digits: 5, maxDistance: 4, tdSymbol: "USD/CAD" },
  USDCHF: { stopMin: 7, stopMax: 20, pip: 0.0001, digits: 5, maxDistance: 4, tdSymbol: "USD/CHF" },
  NZDUSD: { stopMin: 6, stopMax: 15, pip: 0.0001, digits: 5, maxDistance: 4, tdSymbol: "NZD/USD" },
  EURJPY: { stopMin: 10, stopMax: 20, pip: 0.01, digits: 3, maxDistance: 6, tdSymbol: "EUR/JPY" },
  AUDJPY: { stopMin: 10, stopMax: 20, pip: 0.01, digits: 3, maxDistance: 6, tdSymbol: "AUD/JPY" },
  XAUUSD: { stopMin: 30, stopMax: 80, pip: 0.1, digits: 2, maxDistance: 30, tdSymbol: "XAU/USD" },
};

const InputSchema = z.object({
  pair: z.string().min(3).max(8),
  direction: z.enum(["LONG", "SHORT"]),
  ema50: z.number().positive(),
  ema200: z.number().positive(),
  rsi: z.number().min(0).max(100),
  atr: z.number().positive(),
  session: z.string().min(2).max(20),
});

const SignalSchema = z.object({
  entry: z.number(),
  sl: z.number(),
  tp1: z.number(),
  tp2: z.number(),
  tp3: z.number(),
  score: z.number().int().min(0).max(10),
  reasoning: z.string(),
  noTrade: z.boolean().optional(),
  liquidityAnchor: z.number().optional(),
  checklist: z.object({
    liquiditySweep: z.boolean(),
    mss: z.boolean(),
    orderBlockRetest: z.boolean(),
    emaAlignment: z.boolean(),
    atrValid: z.boolean(),
    rsiContext: z.boolean(),
    noNewsRisk: z.boolean(),
  }),
});

const SYSTEM_INSTRUCTION = `You are an elite institutional proprietary trader specializing in Smart Money Concepts (SMC) and ICT methodologies. Generate a JSON payload according to the responseSchema provided.

═══════════════════════════════════════
COMPLETE ICT/SMC SIGNAL ENGINE
═══════════════════════════════════════

SECTION A — HTF NARRATIVE (4H & 1H):
1. Market Structure: find last valid BOS or CHoCH → Bullish / Bearish / Range.
2. Premium vs Discount: map swing low → swing high, apply Fibonacci.
   - BUY only in Discount (< 50%). SELL only in Premium (> 50%).
3. Liquidity Pools to target/respect: EQH=BSL, EQL=SSL, PDH, PDL, PSH, PSL.

SECTION B — POINT OF INTEREST (POI):
1. Order Blocks: last counter-trend candle before strong impulsive move, must have an untouched FVG, must be unmitigated.
2. Fair Value Gaps: unfilled 3-candle imbalance, confluent with OTE (61.8%, 70.5%, 79.0%).
3. Breaker / Rejection Blocks: failed OBs now acting as S/R; broken-and-retested structure.

SECTION C — LTF ENTRY (15M / 5M / 1M) — ALL 3 required:
1. LIQUIDITY SWEEP: price sweeps BSL or SSL inside the HTF POI (aggressive wick through structural level).
2. MSS CONFIRMATION: CHoCH on 1M/3M/5M with clear displacement candle + displacement FVG. Never enter on a limit alone — MSS must form.
3. ENTRY TRIGGER: limit at LTF FVG boundary OR equilibrium of LTF OB. Stop 1–2 pips beyond invalidation swing level.

SECTION D — TRADE MANAGEMENT:
STOP LOSS: 1–2 pips beyond sweep low/high.
Minimum SL per pair:
  EURUSD/GBPUSD/AUDUSD: 6–15 pips
  USDJPY: 8–20 pips
  GBPJPY: 13–20 pips
  XAUUSD: 20–50 points
  EURJPY/AUDJPY: 11–22 pips
  USDCAD/USDCHF: 7–20 pips
TP1: 1:1.5–1:2 RR → nearest structural target / minor liquidity pool.
TP2: 1:3–1:4 RR → major structural high/low.
TP3: 1:5+ RR → ultimate HTF liquidity pool (PDH/PDL or session high/low).

SECTION E — INVALIDATION (CANCEL if):
1. Front running: price reaches target BEFORE tapping entry.
2. Structural break: invalidation level broken before fill.
3. News risk: high-impact news in next 1h (FOMC/NFP/CPI), unless clean sweep + MSS already formed during London/NY open.

CRITICAL ENTRY PROXIMITY RULE:
- Live market price is provided in the user prompt.
- Generate a signal ONLY if entry is within the pair's max-distance band of current price
  (EURUSD: 3 pips, GBPUSD: 4, USDJPY: 5, GBPJPY: 8, XAUUSD: 30 points, others ~4 pips).
- Trader must be able to enter NOW.

LIQUIDITY-ANCHORED STOP LOSS (TRUE SMC):
- LONG: most recent swing LOW wicked below before reversal → liquidityAnchor.
- SHORT: most recent swing HIGH wicked above before reversal → liquidityAnchor.
- SL sits just beyond anchor with buffer (1–3 pips FX, 5–10 points XAU), NOT a fixed pip distance.
- Safety ceiling caps: Majors 7–15, USDCAD/CHF 9–15, JPY 14–20, XAU 30–80 pts.
- If anchored SL exceeds cap → noTrade: true (invalid structure).
- TP1 = 1:1 RR, TP2 = 1:2 RR, TP3 = 1:3 RR from anchored SL.

SESSIONS (GMT): Tokyo 00–09, London 08–17, New York 13–22, Overlap 13–17 (best). Asian: NO TRADE unless clearly clean setup.

SMC SCORECARD (out of 10):
Liquidity Sweep +2, MSS Confirmed +2, OB/FVG Retest +2, EMA Alignment +1, ATR Valid +1, RSI Context +1, No News Risk +1.
Quality: 7–10 HIGH (65–75% WR), 4–6 MEDIUM (50–65%), 0–3 LOW (35–50%).

NEVER output a valid signal (set noTrade=true, score=0, reasoning="NO TRADE - Waiting for clean setup") if:
- RR below 1:3, SL below pair minimum, no MSS confirmation,
- Wrong zone (LONG in Premium / SHORT in Discount),
- High-impact news risk without clean London/NY sweep+MSS.

Return ONLY a JSON object:
{
  "entry": number, "sl": number, "tp1": number, "tp2": number, "tp3": number,
  "liquidityAnchor": number,
  "score": integer 0-10,
  "reasoning": string (≤2 sentences: bias + sweep + imbalance + target),
  "noTrade": boolean,
  "checklist": { "liquiditySweep": boolean, "mss": boolean, "orderBlockRetest": boolean,
    "emaAlignment": boolean, "atrValid": boolean, "rsiContext": boolean, "noNewsRisk": boolean }
}`;

// Cache prices from the free quote APIs. Scans touch many pairs,
// so we cache aggressively, dedupe concurrent requests, and serve stale data on failure.
import { fetchAllQuotes } from "@/lib/quotes.functions";

const priceCache = new Map<string, { price: number; ts: number }>();
const PRICE_TTL_MS = 60_000;
const STALE_OK_MS = 30 * 60_000;
let inflightQuotes: Promise<void> | null = null;

async function refreshAllQuotes() {
  if (inflightQuotes) return inflightQuotes;
  inflightQuotes = (async () => {
    try {
      const { quotes } = await fetchAllQuotes();
      const now = Date.now();
      for (const q of quotes) {
        priceCache.set(q.symbol.toUpperCase(), { price: q.price, ts: now });
      }
    } catch (e) {
      console.error("refreshAllQuotes failed:", e);
    } finally {
      inflightQuotes = null;
    }
  })();
  return inflightQuotes;
}

async function fetchLivePrice(tdSymbol: string): Promise<number> {
  const symbol = tdSymbol.replace("/", "").toUpperCase();
  const cached = priceCache.get(symbol);
  if (cached && Date.now() - cached.ts < PRICE_TTL_MS) return cached.price;

  await refreshAllQuotes();
  const fresh = priceCache.get(symbol);
  if (fresh) return fresh.price;

  if (cached && Date.now() - cached.ts < STALE_OK_MS) return cached.price;
  throw new Error("Live price temporarily unavailable — please retry in a few seconds.");
}

function normalize(pair: string, direction: "LONG" | "SHORT", raw: z.infer<typeof SignalSchema>) {
  const rule = PAIR_RULES[pair.toUpperCase()];
  if (!rule) return { ...raw, invalidStructure: false as boolean };
  const { pip, stopMin, stopMax, digits } = rule;
  let { entry, sl, liquidityAnchor } = raw;
  let invalidStructure = false;

  // Prefer liquidity-anchored SL when the model returned a valid swing anchor
  if (typeof liquidityAnchor === "number") {
    const bufferPips = pair.toUpperCase() === "XAUUSD" ? 7 : pair.toUpperCase().includes("JPY") ? 3 : 2;
    const buffer = bufferPips * pip;
    const anchored =
      direction === "LONG" ? liquidityAnchor - buffer : liquidityAnchor + buffer;
    // Anchor must be on the correct side of entry
    const correctSide = direction === "LONG" ? anchored < entry : anchored > entry;
    if (correctSide) sl = anchored;
  }

  let stopPips = Math.abs(entry - sl) / pip;
  // Safety ceiling — if structure SL exceeds cap, flag invalid (model should have returned noTrade)
  if (stopPips > stopMax) {
    invalidStructure = true;
    stopPips = stopMax;
    sl = direction === "LONG" ? entry - stopPips * pip : entry + stopPips * pip;
  } else if (stopPips < stopMin) {
    // Too tight — push to minimum (avoids 0-pip SL artifacts)
    stopPips = stopMin;
    sl = direction === "LONG" ? entry - stopPips * pip : entry + stopPips * pip;
  }

  const risk = Math.abs(entry - sl);
  const tp1 = direction === "LONG" ? entry + risk : entry - risk;
  const tp2 = direction === "LONG" ? entry + risk * 2 : entry - risk * 2;
  const tp3 = direction === "LONG" ? entry + risk * 3 : entry - risk * 3;
  const round = (n: number) => Number(n.toFixed(digits));
  return {
    ...raw,
    entry: round(entry),
    sl: round(sl),
    tp1: round(tp1),
    tp2: round(tp2),
    tp3: round(tp3),
    liquidityAnchor: typeof liquidityAnchor === "number" ? round(liquidityAnchor) : undefined,
    invalidStructure,
  };
}

export const generateSignal = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data }) => {
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new Error("Missing GEMINI_API_KEY — add it in project secrets.");

    const rule = PAIR_RULES[data.pair.toUpperCase()];
    if (!rule) throw new Error(`Unsupported pair: ${data.pair}`);

    // 1. Pull live price from quote feed
    const currentPrice = await fetchLivePrice(rule.tdSymbol);
    const high = Number((currentPrice + data.atr * 1.5).toFixed(rule.digits));
    const low = Number((currentPrice - data.atr * 1.5).toFixed(rule.digits));

    const userPrompt = `Perform an SMC analysis for ${data.pair} direction ${data.direction}.

LIVE MARKET PRICE = ${currentPrice}.
Max allowed entry distance from current price = ${rule.maxDistance} ${rule.pip === 0.1 ? "points" : "pips"}.

Daily High = ${high}, Daily Low = ${low}.
EMA50 = ${data.ema50}, EMA200 = ${data.ema200}.
RSI = ${data.rsi}, ATR = ${data.atr}, Session = ${data.session}.

Return JSON. If no valid setup near current price, return noTrade=true, score=0.`;

    // Direct Google Gemini API — uses GEMINI_API_KEY, free tier (1500 req/day), no Lovable credits.
    const model = "gemini-2.0-flash";
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
          contents: [{ role: "user", parts: [{ text: userPrompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.7,
          },
        }),
      },
    );

    if (res.status === 429) throw new Error("Gemini rate limit reached. Please wait a moment.");
    if (res.status === 400 || res.status === 403) {
      const err = await res.text().catch(() => "");
      throw new Error(`Invalid GEMINI_API_KEY or quota exceeded. ${err.slice(0, 200)}`);
    }
    if (!res.ok) throw new Error(`Gemini API error: ${res.status}`);

    const json = await res.json();
    const content = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!content) throw new Error("Empty response from Gemini");

    let parsed: z.infer<typeof SignalSchema>;
    try {
      parsed = SignalSchema.parse(typeof content === "string" ? JSON.parse(content) : content);
    } catch {
      throw new Error("AI returned malformed signal payload");
    }

    const normalized = normalize(data.pair, data.direction, parsed);

    // 2. Distance filter — reject signals too far from live price
    const distancePips = Math.abs(normalized.entry - currentPrice) / rule.pip;
    const rejected = parsed.noTrade === true || distancePips > rule.maxDistance || normalized.invalidStructure;

    return {
      pair: data.pair,
      direction: data.direction,
      ...normalized,
      currentPrice: Number(currentPrice.toFixed(rule.digits)),
      distancePips: Number(distancePips.toFixed(1)),
      maxDistance: rule.maxDistance,
      distanceUnit: rule.pip === 0.1 ? "pts" : "pips",
      rejected,
      status: rejected ? "REJECTED" : "LIVE",
      generatedAt: new Date().toISOString(),
    };
  });

export type GeneratedSignal = Awaited<ReturnType<typeof generateSignal>>;

// ---------- PERSISTED SIGNAL TRACKING ----------

export interface StoredSignal {
  id: string;
  pair: string;
  direction: "LONG" | "SHORT";
  entry: number;
  sl: number;
  tp1: number;
  tp2: number;
  tp3: number;
  currentPrice: number;
  distancePips: number;
  maxDistance: number;
  distanceUnit: string;
  score: number;
  reasoning: string;
  checklist: GeneratedSignal["checklist"];
  status: "active" | "closed";
  entryHit: boolean;
  entryHitAt: string | null;
  tp1Hit: boolean;
  tp2Hit: boolean;
  outcome: "TP1" | "TP2" | "TP3" | "SL" | null;
  closedAt: string | null;
  generatedAt: string;
}

function rowToSignal(r: Record<string, unknown>): StoredSignal {
  return {
    id: r.id as string,
    pair: r.pair as string,
    direction: r.direction as "LONG" | "SHORT",
    entry: Number(r.entry),
    sl: Number(r.sl),
    tp1: Number(r.tp1),
    tp2: Number(r.tp2),
    tp3: Number(r.tp3),
    currentPrice: Number(r.current_price),
    distancePips: Number(r.distance_pips),
    maxDistance: Number(r.max_distance),
    distanceUnit: r.distance_unit as string,
    score: Number(r.score),
    reasoning: r.reasoning as string,
    checklist: r.checklist as GeneratedSignal["checklist"],
    status: r.status as "active" | "closed",
    entryHit: Boolean(r.entry_hit),
    entryHitAt: (r.entry_hit_at as string | null) ?? null,
    tp1Hit: Boolean(r.tp1_hit),
    tp2Hit: Boolean(r.tp2_hit),
    outcome: (r.outcome as StoredSignal["outcome"]) ?? null,
    closedAt: (r.closed_at as string | null) ?? null,
    generatedAt: r.generated_at as string,
  };
}

const SaveSchema = z.object({
  pair: z.string(),
  direction: z.enum(["LONG", "SHORT"]),
  entry: z.number(),
  sl: z.number(),
  tp1: z.number(),
  tp2: z.number(),
  tp3: z.number(),
  currentPrice: z.number(),
  distancePips: z.number(),
  maxDistance: z.number(),
  distanceUnit: z.string(),
  score: z.number(),
  reasoning: z.string(),
  checklist: z.record(z.string(), z.boolean()),
  session: z.string().optional(),
  generatedAt: z.string(),
});

export const saveSignal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SaveSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    // Global dedupe: if any active signal already exists for this pair, return it instead of inserting a duplicate.
    const { data: existing } = await supabase
      .from("signals")
      .select("*")
      .eq("pair", data.pair)
      .eq("status", "active")
      .limit(1)
      .maybeSingle();
    if (existing) return rowToSignal(existing as Record<string, unknown>);

    const { data: row, error } = await supabase
      .from("signals")
      .insert({
        user_id: userId,
        pair: data.pair,
        direction: data.direction,
        entry: data.entry,
        sl: data.sl,
        tp1: data.tp1,
        tp2: data.tp2,
        tp3: data.tp3,
        current_price: data.currentPrice,
        distance_pips: data.distancePips,
        max_distance: data.maxDistance,
        distance_unit: data.distanceUnit,
        score: data.score,
        reasoning: data.reasoning,
        checklist: data.checklist,
        session: data.session ?? null,
        generated_at: data.generatedAt,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    const saved = rowToSignal(row as Record<string, unknown>);
    try {
      const { handleSignalFiredTelegramEvent } = await import("./telegramLinker");
      await handleSignalFiredTelegramEvent({
        pair: saved.pair,
        direction: saved.direction === "LONG" ? "BUY" : "SELL",
        quality: saved.score >= 8 ? "HIGH" : saved.score >= 6 ? "MEDIUM" : "LOW",
        session: data.session ?? "—",
        entry: saved.entry,
        sl: saved.sl,
        tp1: saved.tp1,
        tp2: saved.tp2,
        tp3: saved.tp3,
        score: saved.score,
        risk: "MEDIUM",
        winRate: "60-70%",
      });
    } catch (e) {
      console.error("Telegram broadcast failed:", e);
    }
    return saved;
  });

export const listSignals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data, error } = await supabase
      .from("signals")
      .select("*")
      .order("generated_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    const all = (data ?? []).map((r) => rowToSignal(r as Record<string, unknown>));
    return {
      active: all.filter((s) => s.status === "active"),
      closed: all.filter((s) => s.status === "closed").slice(0, 20),
    };
  });

export const syncSignals = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data: rows, error } = await supabase
      .from("signals")
      .select("*")
      .eq("status", "active");
    if (error) throw new Error(error.message);


    const active = (rows ?? []).map((r) => rowToSignal(r as Record<string, unknown>));
    if (active.length === 0) return { updated: [] as StoredSignal[] };
    // Signals are global — use admin client so the sync can update rows owned by any user.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");


    // Fetch price per unique pair (cached)
    const uniquePairs = Array.from(new Set(active.map((s) => s.pair)));
    const prices = new Map<string, number>();
    for (const pair of uniquePairs) {
      const rule = PAIR_RULES[pair.toUpperCase()];
      if (!rule) continue;
      try {
        prices.set(pair, await fetchLivePrice(rule.tdSymbol));
      } catch {
        /* skip on rate limit */
      }
    }

    const updated: StoredSignal[] = [];
    const now = new Date().toISOString();

    for (const s of active) {
      const price = prices.get(s.pair);
      if (price == null) continue;
      const isLong = s.direction === "LONG";
      const reached = (target: number) => (isLong ? price >= target : price <= target);
      const slHit = isLong ? price <= s.sl : price >= s.sl;

      let tp1Hit = s.tp1Hit || reached(s.tp1);
      let tp2Hit = s.tp2Hit || reached(s.tp2);
      let status: "active" | "closed" = "active";
      let outcome: StoredSignal["outcome"] = null;
      let closedAt: string | null = null;

      // Entry-hit detection: price touches/crosses entry within ~1 pip tolerance.
      const ruleForEntry = PAIR_RULES[s.pair.toUpperCase()];
      const entryTol = ruleForEntry ? ruleForEntry.pip : 0.0001;
      const entryTouched =
        Math.abs(price - s.entry) <= entryTol ||
        (isLong ? price <= s.entry && s.currentPrice > s.entry : price >= s.entry && s.currentPrice < s.entry) ||
        reached(s.tp1); // if TP1 reached, entry was clearly hit
      const entryHit = s.entryHit || entryTouched;
      const entryHitAt = s.entryHitAt ?? (entryHit && !s.entryHit ? now : null);

      if (reached(s.tp3)) {
        tp1Hit = true; tp2Hit = true;
        status = "closed"; outcome = "TP3"; closedAt = now;
      } else if (slHit) {
        status = "closed";
        outcome = tp2Hit ? "TP2" : tp1Hit ? "TP1" : "SL";
        closedAt = now;
      }

      // Always recompute live distance so the card shows true gap from current price.
      const rule = PAIR_RULES[s.pair.toUpperCase()];
      const distancePips = rule
        ? Number((Math.abs(s.entry - price) / rule.pip).toFixed(1))
        : s.distancePips;
      const roundedPrice = rule ? Number(price.toFixed(rule.digits)) : price;

      const updatePayload: {
        current_price: number;
        distance_pips: number;
        entry_hit?: boolean;
        entry_hit_at?: string | null;
        tp1_hit?: boolean;
        tp2_hit?: boolean;
        status?: "active" | "closed";
        outcome?: StoredSignal["outcome"];
        closed_at?: string | null;
      } = {
        current_price: roundedPrice,
        distance_pips: distancePips,
      };

      const entryStateChanged = entryHit !== s.entryHit;
      const stateChanged =
        entryStateChanged ||
        tp1Hit !== s.tp1Hit ||
        tp2Hit !== s.tp2Hit ||
        status !== s.status ||
        outcome !== s.outcome;
      if (entryStateChanged) {
        updatePayload.entry_hit = entryHit;
        updatePayload.entry_hit_at = entryHitAt;
      }
      if (stateChanged) {
        updatePayload.tp1_hit = tp1Hit;
        updatePayload.tp2_hit = tp2Hit;
        updatePayload.status = status;
        updatePayload.outcome = outcome;
        updatePayload.closed_at = closedAt;
      }

      const { data: row, error: upErr } = await supabaseAdmin
        .from("signals")
        .update(updatePayload)
        .eq("id", s.id)
        .select("*")
        .single();
      if (upErr) continue;
      // Only push to "updated" (which fires user notifications) when TP/SL state changed.
      if (stateChanged) updated.push(rowToSignal(row as Record<string, unknown>));
    }

    // Fire Telegram TP/SL/entry alerts for state changes. Best-effort.
    if (updated.length > 0) {
      try {
        const { handleTargetUpdateTelegramEvent, handleEntryHitTelegramEvent } = await import("./telegramLinker");
        for (const s of updated) {
          const rule = PAIR_RULES[s.pair.toUpperCase()];
          const pip = rule?.pip ?? 0.0001;
          if (s.outcome === "TP3") {
            await handleTargetUpdateTelegramEvent(s.pair, "TP3");
          } else if (s.outcome === "TP2") {
            await handleTargetUpdateTelegramEvent(s.pair, "TP2", Math.round(Math.abs(s.tp2 - s.entry) / pip));
          } else if (s.outcome === "TP1") {
            await handleTargetUpdateTelegramEvent(s.pair, "TP1", Math.round(Math.abs(s.tp1 - s.entry) / pip));
          } else if (s.outcome === "SL") {
            await handleTargetUpdateTelegramEvent(s.pair, "SL", Math.round(Math.abs(s.entry - s.sl) / pip));
          } else if (s.entryHit) {
            await handleEntryHitTelegramEvent(s.pair, s.direction === "LONG" ? "BUY" : "SELL", s.entry);
          }
        }
      } catch (e) {
        console.error("Telegram alert failed:", e);
      }
    }

    return { updated };
  });
