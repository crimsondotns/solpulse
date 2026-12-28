import { createServerFn } from "@tanstack/react-start";
import type { CoinPrices } from "./chains";
import type { Candle } from "@/swap/strategy";
import { isBarSource } from "./bar-source";
import type { BarSource, DexRow } from "./types";

export interface DexFeed {
  rows: DexRow[];
  coinUsd: CoinPrices;
}

export const loadDexFeed = createServerFn({ method: "GET" }).handler(async (): Promise<DexFeed> => {
  const { fetchCoinPrices, fetchTrending } = await import("./dexscreener.server");
  const [rows, coinUsd] = await Promise.all([fetchTrending(), fetchCoinPrices()]);
  return { rows, coinUsd };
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
