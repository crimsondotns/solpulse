import type { ChainId } from "./chains";

export interface LiveTokenSnapshot {
  mint: string;
  symbol: string;
  name: string;
  primaryPool: string;
  quoteSymbol: string;
  liquidityUsd: number;
  marketCapUsd: number;
  poolAgeDays: number;
  priceUsd: number;
  priceInQuote: number;
  change1mPct: number | null;
  change1hPct: number | null;
  change6hPct: number | null;
  change24hPct: number | null;
  volume24hUsd: number;
  traders24h: number;
  warmedUp: boolean;
  unreliable: boolean;
  mintAuthorityRevoked: boolean | null;
  freezeAuthorityRevoked: boolean | null;
  uniqueBuyers5m: number;
  lastTickTs: number | null;
  pairUrl: string;
  socials: TokenSocial[];
  bars?: BarSource; // missing on a coin saved before it was known
}

/** Where DEX Screener keeps a pool's bars. `feed` is its own name for the kind of pool. */
export interface BarSource {
  feed: string;
  chain: ChainId;
  pool: string;
  quote: string;
}

export interface TokenSocial {
  kind: "website" | "x" | "telegram" | "instagram";
  url: string;
}

export interface ClientProfileInput {
  name: string;
  enabled: boolean;
  minLiquidityUsd: number;
  minPoolAgeDays: number;
  minChange1mPct: number;
  minUniqueBuyers5m: number;
  maxSlippagePct: number;
  tradeSizeSol: number;
  takeProfitPct: number;
  stopLossPct: number;
  trailingStopPct: number;
  recoverCostMoonbag: boolean;
  moonbagPct: number;
  cooldownSec: number;
  maxOpenPositions: number;
  dailyLossLimitSol: number;
  requireRevokedAuthorities: boolean;
}

export interface ClientProfile extends ClientProfileInput {
  id: string;
  createdAt: number;
  updatedAt: number;
}

export interface HorizonMark {
  id: string;
  tradeId: string;
  horizonSec: 60 | 300 | 900;
  priceUsd: number;
  changePct: number;
  markedAt: number;
}

export interface ShadowFill {
  id: string;
  tradeId: string;
  kind: "entry" | "recover" | "close";
  ratioSold: number;
  solAmount: number;
  priceUsd: number;
  ts: number;
  note?: string;
}

export interface ShadowTrade {
  id: string;
  profileId: string;
  profileName: string;
  mint: string;
  symbol: string;
  status: "OPEN" | "CLOSED";
  sizeUsd?: number; // what it was worth when opened; missing on orders from before 2026-12-26
  sizeSol: number; // like every "Sol" amount of a trade: in the coin of its chain (chains.ts)
  remainingRatio: number;
  entryPriceUsd: number;
  entrySlippagePct: number;
  entryLatencyPenaltyBps: number;
  costRecovered: boolean;
  realizedSol: number;
  peakPriceUsd: number;
  closeReason: string | null;
  triggerChange1mPct: number;
  uniqueBuyers5m: number | null;
  isSimulated: boolean;
  source?: "rule" | "test" | "snipe";
  openedAt: number;
  closedAt: number | null;
  pairUrl: string;
  fills: ShadowFill[];
  horizonMarks: HorizonMark[];
}

export interface TriggerEvent {
  id: string;
  profileId: string;
  profileName: string;
  mint: string;
  symbol: string;
  change1mPct: number;
  priceUsd: number;
  liquidityUsd: number;
  poolAgeDays: number;
  decision: "TRIGGERED" | "REJECTED";
  reason: string;
  ts: number;
}

export interface DexRow {
  bars?: BarSource;
  mint: string; // see chains.ts: "bsc:0x…" outside Solana
  trend?: "6h" | "5m"; // the trending list it came from; "5m" is only in the 5-minute one
  symbol: string;
  name: string;
  pairAddress: string;
  dexId: string;
  quoteSymbol: string;
  priceUsd: number;
  liquidityUsd: number;
  marketCapUsd: number;
  poolAgeDays: number;
  change5mPct: number | null;
  change1hPct: number | null;
  change6hPct: number | null;
  change24hPct: number | null;
  volume24hUsd: number;
  traders24h: number;
  buyers5m: number;
  socials: TokenSocial[];
}

export const LATENCY_PENALTY_BPS = 15;
export const HORIZONS = [60, 300, 900] as const;
