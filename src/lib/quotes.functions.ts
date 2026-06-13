import { createServerFn } from "@tanstack/react-start";

export interface LiveQuote {
  symbol: string;
  price: number;
  changePct?: number;
}

// In-memory cache so a failing API silently falls back to last known good values.
let lastGood: { quotes: LiveQuote[]; fetchedAt: string } | null = null;

const QUOTES_TTL_MS = 60_000;
let cachedResult: { quotes: LiveQuote[]; fetchedAt: string; source: "live" | "fallback" } | null = null;
let cachedAt = 0;
let inflight: Promise<{ quotes: LiveQuote[]; fetchedAt: string; source: "live" | "fallback" }> | null = null;

async function safeJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { headers: { accept: "application/json" } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

// Crypto via CoinGecko (no key).
async function fetchCryptoPrices(): Promise<LiveQuote[]> {
  const data = await safeJson<Record<string, { usd: number; usd_24h_change: number }>>(
    "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd&include_24hr_change=true",
  );
  const out: LiveQuote[] = [];
  if (data?.bitcoin?.usd && Number.isFinite(data.bitcoin.usd)) {
    out.push({ symbol: "BTCUSD", price: data.bitcoin.usd, changePct: data.bitcoin.usd_24h_change });
  }
  if (data?.ethereum?.usd && Number.isFinite(data.ethereum.usd)) {
    out.push({ symbol: "ETHUSD", price: data.ethereum.usd, changePct: data.ethereum.usd_24h_change });
  }
  return out;
}

// Gold via gold-api.com (real-time, no key). Fallback to CoinGecko tether-gold.
async function fetchGoldPrice(): Promise<number | undefined> {
  const live = await safeJson<{ price: number }>("https://api.gold-api.com/price/XAU");
  if (live?.price && Number.isFinite(live.price)) return live.price;
  const goldTether = await safeJson<Record<string, { usd: number }>>(
    "https://api.coingecko.com/api/v3/simple/price?ids=tether-gold&vs_currencies=usd",
  );
  if (goldTether?.["tether-gold"]?.usd && Number.isFinite(goldTether["tether-gold"].usd)) {
    return goldTether["tether-gold"].usd;
  }
  return undefined;
}

// FX — primary: fawazahmed0 currency-api (updated multiple times daily, no key).
// Fallback: Frankfurter (ECB daily reference) so we never go dark.
async function fetchFxRates(): Promise<Record<string, number> | null> {
  const primary = await safeJson<{ usd: Record<string, number> }>(
    "https://latest.currency-api.pages.dev/v1/currencies/usd.json",
  );
  if (primary?.usd) {
    const r = primary.usd;
    return {
      EUR: r.eur, GBP: r.gbp, AUD: r.aud, NZD: r.nzd,
      JPY: r.jpy, CAD: r.cad, CHF: r.chf,
    };
  }
  const mirror = await safeJson<{ usd: Record<string, number> }>(
    "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json",
  );
  if (mirror?.usd) {
    const r = mirror.usd;
    return {
      EUR: r.eur, GBP: r.gbp, AUD: r.aud, NZD: r.nzd,
      JPY: r.jpy, CAD: r.cad, CHF: r.chf,
    };
  }
  const fx = await safeJson<{ rates: Record<string, number> }>(
    "https://api.frankfurter.app/latest?from=USD",
  );
  return fx?.rates ?? null;
}

async function fetchFrankfurterFx(): Promise<LiveQuote[]> {
  const r = await fetchFxRates();
  if (!r) return [];
  const out: LiveQuote[] = [];
  const push = (symbol: string, price: number | undefined) => {
    if (price && Number.isFinite(price)) out.push({ symbol, price });
  };
  push("EURUSD", r.EUR ? 1 / r.EUR : undefined);
  push("GBPUSD", r.GBP ? 1 / r.GBP : undefined);
  push("AUDUSD", r.AUD ? 1 / r.AUD : undefined);
  push("NZDUSD", r.NZD ? 1 / r.NZD : undefined);
  push("USDJPY", r.JPY);
  push("USDCAD", r.CAD);
  push("USDCHF", r.CHF);
  if (r.JPY && r.GBP) push("GBPJPY", r.JPY / r.GBP);
  if (r.JPY && r.EUR) push("EURJPY", r.JPY / r.EUR);
  if (r.JPY && r.AUD) push("AUDJPY", r.JPY / r.AUD);
  return out;
}

export async function fetchAllQuotes(): Promise<{
  quotes: LiveQuote[];
  fetchedAt: string;
  source: "live" | "fallback";
}> {
  const now = Date.now();
  if (cachedResult && now - cachedAt < QUOTES_TTL_MS) return cachedResult;
  if (inflight) return inflight;

  inflight = (async () => {
    try {
      const [fx, crypto, gold] = await Promise.all([
        fetchFrankfurterFx(),
        fetchCryptoPrices(),
        fetchGoldPrice(),
      ]);

      const quotes: LiveQuote[] = [...fx, ...crypto];
      if (gold && Number.isFinite(gold)) quotes.push({ symbol: "XAUUSD", price: gold });

      let result: { quotes: LiveQuote[]; fetchedAt: string; source: "live" | "fallback" };
      if (quotes.length > 0) {
        lastGood = { quotes, fetchedAt: new Date().toISOString() };
        result = { quotes, fetchedAt: lastGood.fetchedAt, source: "live" };
      } else if (lastGood) {
        result = { quotes: lastGood.quotes, fetchedAt: lastGood.fetchedAt, source: "fallback" };
      } else {
        result = { quotes: [], fetchedAt: new Date().toISOString(), source: "fallback" };
      }

      cachedResult = result;
      cachedAt = Date.now();
      return result;
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}

export const getLiveQuotes = createServerFn({ method: "GET" }).handler(() => fetchAllQuotes());
