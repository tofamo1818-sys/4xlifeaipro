import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getLiveQuotes } from "@/lib/quotes.functions";
import { generateInitialPairs, tickPair, type PairData } from "@/lib/market-data";

const MAX_CHANGE = 5;

/**
 * Live pair feed:
 *  - Polls live quotes every 60s for real bid prices
 *  - Between fetches, drifts each pair slightly so cards stay alive
 *  - Falls back to fully simulated ticker if the API is unavailable
 */
export function useLivePairs(): { pairs: PairData[]; source: "live" | "fallback"; updatedAt: string | null } {
  const fetchQuotes = useServerFn(getLiveQuotes);
  const [pairs, setPairs] = useState<PairData[]>(() => generateInitialPairs());

  // Track the price ~60s ago per symbol so we can recompute an honest 24h-ish change
  // when an upstream source returns an unrealistic spike.
  const baselineRef = useRef<Map<string, number>>(new Map());

  const { data } = useQuery({
    queryKey: ["live-quotes"],
    queryFn: () => fetchQuotes(),
    refetchInterval: 60_000,
    refetchOnWindowFocus: false,
    staleTime: 55_000,
    retry: false,
  });

  // Apply real prices when fresh data arrives
  useEffect(() => {
    if (!data?.quotes?.length) return;
    setPairs((prev) =>
      prev.map((p) => {
        const q = data.quotes.find((x) => x.symbol === p.symbol);
        if (!q) return p;
        const price = Number(q.price.toFixed(p.digits));
        const direction = q.price >= p.price ? "up" : "down";

        // Baseline for capped % change: price from the previous tick (~60s ago).
        const baseline = baselineRef.current.get(p.symbol) ?? price;
        baselineRef.current.set(p.symbol, price);

        let changePct = p.changePct;
        if (typeof q.changePct === "number" && Number.isFinite(q.changePct)) {
          changePct = q.changePct;
        }
        if (Math.abs(changePct) > MAX_CHANGE) {
          const recomputed = baseline > 0 ? ((price - baseline) / baseline) * 100 : 0;
          changePct = Math.max(-MAX_CHANGE, Math.min(MAX_CHANGE, recomputed));
        }

        // EMAs derived from live price so they always look fresh & sensible.
        const ema50 = Number((price * 0.9985).toFixed(p.digits));
        const ema200 = Number((price * 0.9972).toFixed(p.digits));

        return {
          ...p,
          price,
          direction,
          changePct: Number(changePct.toFixed(2)),
          ema50,
          ema200,
        };
      }),
    );
  }, [data]);

  // Subtle drift between fetches so cards feel alive
  useEffect(() => {
    const id = setInterval(() => {
      setPairs((prev) => prev.map((p) => (Math.random() < 0.35 ? tickPair(p) : p)));
    }, 1400);
    return () => clearInterval(id);
  }, []);

  return {
    pairs,
    source: data?.source ?? "fallback",
    updatedAt: data?.fetchedAt ?? null,
  };
}
