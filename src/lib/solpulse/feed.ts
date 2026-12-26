import { createServerFn } from "@tanstack/react-start";
import type { CoinPrices } from "./chains";
import type { DexRow } from "./types";

export interface DexFeed {
  rows: DexRow[];
  coinUsd: CoinPrices;
}

export const loadDexFeed = createServerFn({ method: "GET" }).handler(async (): Promise<DexFeed> => {
  const { fetchCoinPrices, fetchTrending } = await import("./dexscreener.server");
  const [rows, coinUsd] = await Promise.all([fetchTrending(), fetchCoinPrices()]);
  return { rows, coinUsd };
});
