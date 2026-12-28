export type Timeframe = "m5" | "h1" | "h6" | "h24";

export type TxnWindow = {
  buys: number;
  sells: number;
};

export type RadarToken = {
  chainId: string;
  address: string;
  name: string;
  symbol: string;
  iconUrl: string | null;
  pairAddress: string;
  pairUrl: string;
  dexId: string;
  quoteSymbol: string;
  priceUsd: number | null;
  priceChange: Record<Timeframe, number | null>;
  marketCap: number | null;
  fdv: number | null;
  liquidityUsd: number | null;
  liqMcapRatio: number | null;
  volume: Record<Timeframe, number | null>;
  txns: Record<Timeframe, TxnWindow>;
  pairCreatedAt: number | null;
  boosted: boolean;
  boostAmount: number | null;
  description: string | null;
  sources: Array<"topBoost" | "latestBoost" | "profile" | "search" | "watchlist">;
};

export type RadarPayload = {
  updatedAt: number;
  tokens: RadarToken[];
  chainCounts: Record<string, number>;
  stale?: boolean;
  error?: string;
};

export type SortKey =
  | "volume1h"
  | "change1h"
  | "marketCap"
  | "liquidity"
  | "buySell"
  | "newest";

export type RefreshMode = 10 | 30 | 0;

export type WatchItem = {
  chainId: string;
  address: string;
};
