import { createServerFn } from "@tanstack/react-start";
import { isCoinId, type CoinPrices } from "./chains";
import type { Candle } from "@/swap/strategy";
import { isBarSource } from "./bar-source";
import type { BarSource, DexRow } from "./types";

/** As many as DEX Screener takes in one question. */
export const MAX_COINS = 30;

export interface DexFeed {
  rows: DexRow[];
  coinUsd: CoinPrices;
}

export const loadDexFeed = createServerFn({ method: "GET" }).handler(async (): Promise<DexFeed> => {
  const { fetchCoinPrices, fetchTrending } = await import("./dexscreener.server");
  const [rows, coinUsd] = await Promise.all([fetchTrending(), fetchCoinPrices()]);
  return { rows, coinUsd };
});

export const loadNewPairs = createServerFn({ method: "GET" }).handler(
  async (): Promise<DexRow[]> => {
    const { fetchNewPairs } = await import("./dexscreener.server");
    return fetchNewPairs();
  },
);

export const findPairs = createServerFn({ method: "GET" })
  .validator((query: string) => {
    const text = String(query).trim();
    if (text.length < 2 || text.length > 64) throw new Error("Not a search");
    return text;
  })
  .handler(async ({ data }): Promise<DexRow[]> => {
    const { searchPairs } = await import("./dexscreener.server");
    return searchPairs(data);
  });

export const loadCoins = createServerFn({ method: "GET" })
  .validator((ids: string[]) => {
    if (!Array.isArray(ids) || ids.length > MAX_COINS || !ids.every(isCoinId))
      throw new Error("Not a list of coins");
    return ids;
  })
  .handler(async ({ data }): Promise<DexRow[]> => {
    const { fetchCoins } = await import("./dexscreener.server");
    return fetchCoins(data);
  });

export const loadBars = createServerFn({ method: "GET" })
  .validator((source: BarSource) => {
    if (!isBarSource(source)) throw new Error("Not a pool");
    return source;
  })
  .handler(async ({ data }): Promise<Candle[]> => {
    const { fetchBars } = await import("./bars.server");
    return fetchBars(data);
  });
