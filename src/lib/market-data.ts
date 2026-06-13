export type Bias = "BULLISH_CHOCH" | "BULLISH_BOS" | "BEARISH_BOS" | "BEARISH_CHOCH" | "RANGE_BOUND";
export type Session = "Tokyo" | "London" | "New York";

export interface PairData {
  symbol: string;
  displaySymbol: string;
  price: number;
  changePct: number;
  direction: "up" | "down";
  session: Session;
  bias: Bias;
  rsi: number;
  ema50: number;
  ema200: number;
  atr: number;
  alerts: number;
  digits: number;
}

const seed = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967295;
  };
};

const BASE: Omit<PairData, "price" | "changePct" | "direction" | "rsi" | "ema50" | "ema200" | "atr" | "alerts">[] = [
  { symbol: "EURUSD", displaySymbol: "EUR/USD", session: "Tokyo", bias: "BULLISH_CHOCH", digits: 5 },
  { symbol: "GBPUSD", displaySymbol: "GBP/USD", session: "Tokyo", bias: "BULLISH_BOS", digits: 4 },
  { symbol: "USDJPY", displaySymbol: "USD/JPY", session: "Tokyo", bias: "BEARISH_BOS", digits: 3 },
  { symbol: "GBPJPY", displaySymbol: "GBP/JPY", session: "Tokyo", bias: "RANGE_BOUND", digits: 3 },
  { symbol: "XAUUSD", displaySymbol: "XAU/USD", session: "London", bias: "BULLISH_BOS", digits: 2 },
  { symbol: "EURJPY", displaySymbol: "EUR/JPY", session: "Tokyo", bias: "BULLISH_CHOCH", digits: 3 },
  { symbol: "AUDUSD", displaySymbol: "AUD/USD", session: "Tokyo", bias: "BULLISH_CHOCH", digits: 5 },
  { symbol: "USDCAD", displaySymbol: "USD/CAD", session: "Tokyo", bias: "BULLISH_CHOCH", digits: 4 },
  { symbol: "USDCHF", displaySymbol: "USD/CHF", session: "Tokyo", bias: "RANGE_BOUND", digits: 5 },
  { symbol: "AUDJPY", displaySymbol: "AUD/JPY", session: "Tokyo", bias: "BEARISH_CHOCH", digits: 3 },
  { symbol: "NZDUSD", displaySymbol: "NZD/USD", session: "Tokyo", bias: "BULLISH_CHOCH", digits: 5 },
  { symbol: "BTCUSD", displaySymbol: "BTC/USD", session: "New York", bias: "BULLISH_BOS", digits: 2 },
  { symbol: "ETHUSD", displaySymbol: "ETH/USD", session: "New York", bias: "BULLISH_CHOCH", digits: 2 },
];

const ANCHORS: Record<string, { price: number; atr: number }> = {
  EURUSD: { price: 1.15491, atr: 0.0012 },
  GBPUSD: { price: 1.3381, atr: 0.0012 },
  USDJPY: { price: 160.525, atr: 0.18 },
  GBPJPY: { price: 214.777, atr: 0.18 },
  XAUUSD: { price: 4080.0, atr: 4.5 },
  EURJPY: { price: 173.42, atr: 0.18 },
  AUDUSD: { price: 0.70041, atr: 0.0012 },
  USDCAD: { price: 1.3959, atr: 0.0012 },
  USDCHF: { price: 0.79888, atr: 0.0012 },
  AUDJPY: { price: 104.21, atr: 0.18 },
  NZDUSD: { price: 0.6021, atr: 0.0012 },
  BTCUSD: { price: 63000, atr: 800 },
  ETHUSD: { price: 1650, atr: 40 },
};

export function generateInitialPairs(): PairData[] {
  return BASE.map((b) => {
    const rnd = seed(b.symbol);
    const anchor = ANCHORS[b.symbol];
    const changePct = (rnd() * 16 - 6);
    const ema50Off = (rnd() - 0.5) * anchor.atr * 2;
    const ema200Off = (rnd() - 0.5) * anchor.atr * 4;
    return {
      ...b,
      price: anchor.price,
      changePct: Number(changePct.toFixed(2)),
      direction: changePct >= 0 ? "up" : "down",
      rsi: 15,
      ema50: Number((anchor.price + ema50Off).toFixed(b.digits)),
      ema200: Number((anchor.price + ema200Off).toFixed(b.digits)),
      atr: anchor.atr,
      alerts: 0,
    };
  });
}

export function tickPair(p: PairData): PairData {
  const drift = (Math.random() - 0.5) * p.atr * 0.15;
  const next = Number((p.price + drift).toFixed(p.digits));
  return { ...p, price: next, direction: drift >= 0 ? "up" : "down" };
}

export const SESSIONS_INFO = [
  { name: "Tokyo" as const, utcStart: 0, utcEnd: 9 },
  { name: "London" as const, utcStart: 8, utcEnd: 17 },
  { name: "New York" as const, utcStart: 13, utcEnd: 22 },
];

export function currentSession(date = new Date()): Session {
  const h = date.getUTCHours();
  if (h >= 13 && h < 22) return "New York";
  if (h >= 8 && h < 13) return "London";
  return "Tokyo";
}
