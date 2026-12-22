import { z } from "zod";

export const SOL_MINT = "So11111111111111111111111111111111111111112";
export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const USDT_MINT = "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB";
export const ALLOWED_QUOTE_SYMBOLS = new Set(["SOL", "WSOL", "USDC", "USDT", "USD1"]);

export interface PriceTick {
  mint: string;
  pool: string;
  priceUsd: number;
  priceInQuote: number;
  quoteMint: string;
  slot?: number;
  sourceTs?: number;
  recvTs: number;
  source: string;
}

export type FeedStatus = "healthy" | "degraded" | "down";

export interface FeedHealth {
  source: string;
  status: FeedStatus;
  lastTickTs: number | null;
  ticksPerMin: number;
  duplicateCount: number;
  errorCount: number;
  rateLimitedUntil: number | null;
  message?: string;
}

export interface TokenMeta {
  mint: string;
  symbol: string;
  name: string;
  primaryPool: string;
  quoteMint: string;
  quoteSymbol: string;
  liquidityUsd: number;
  marketCapUsd: number;
  fdvUsd: number;
  volume24hUsd: number;
  poolCreatedAt: number; // ms epoch of oldest pool
  poolAgeDays: number;
  decimals: number;
  mintAuthorityRevoked: boolean | null;
  freezeAuthorityRevoked: boolean | null;
  authorityCheckedAt: number | null;
  lastUpdatedAt: number;
  unreliableUntil: number | null;
  priceUsd?: number;
  priceInQuote?: number;
  imageUrl?: string | null;
  pairUrl?: string | null;
}

export const ClientProfileInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  enabled: z.boolean().default(true),
  minLiquidityUsd: z.number().min(0).max(1_000_000_000).default(100_000),
  minPoolAgeDays: z.number().min(0).max(3650).default(90),
  minChange1mPct: z.number().min(0.1).max(500).default(5),
  minUniqueBuyers5m: z.number().int().min(0).max(10_000).default(5),
  maxSlippagePct: z.number().min(0.1).max(50).default(10),
  tradeSizeSol: z.number().min(0.01).max(1000).default(0.5),
  takeProfitPct: z.number().min(1).max(5000).default(25),
  stopLossPct: z.number().min(1).max(95).default(15),
  trailingStopPct: z.number().min(0).max(95).default(8),
  recoverCostMoonbag: z.boolean().default(true),
  moonbagPct: z.number().min(1).max(50).default(10),
  cooldownSec: z.number().int().min(30).max(86400).default(300),
  maxOpenPositions: z.number().int().min(1).max(100).default(5),
  dailyLossLimitSol: z.number().min(0.05).max(10_000).default(2),
  requireRevokedAuthorities: z.boolean().default(true),
});

export type ClientProfileInput = z.infer<typeof ClientProfileInputSchema>;

export interface ClientProfile extends ClientProfileInput {
  id: string;
  createdAt: number;
  updatedAt: number;
}

export type ShadowTradeStatus = "OPEN" | "CLOSED";
export type FillKind =
  | "ENTRY"
  | "RECOVER_COST"
  | "TP"
  | "SL"
  | "TRAILING_STOP"
  | "MOONBAG_EXIT"
  | "MANUAL_CLOSE";

export interface ShadowFill {
  id: string;
  tradeId: string;
  kind: FillKind;
  ratioSold: number; // 0..1 (for ENTRY = 1)
  solAmount: number;
  tokenAmount: number;
  priceInQuote: number;
  priceUsd: number;
  priceImpactPct: number;
  isFallbackQuote: boolean;
  ts: number;
  note?: string;
}

export interface HorizonMark {
  id: string;
  tradeId: string;
  horizonSec: 60 | 300 | 900;
  priceUsd: number;
  priceInQuote: number;
  changePct: number;
  markedAt: number;
}

export interface ShadowTrade {
  id: string;
  profileId: string;
  profileName: string;
  mint: string;
  symbol: string;
  pool: string;
  quoteMint: string;
  cooldownBucket: number;
  status: ShadowTradeStatus;
  sizeSol: number;
  tokenAmountInitial: number;
  tokenAmountRemaining: number;
  entryPriceInQuote: number;
  entryPriceUsd: number;
  entrySlippagePct: number;
  entryLatencyPenaltyBps: number;
  entryIsFallbackQuote: boolean;
  peakPriceInQuote: number;
  costRecovered: boolean;
  stopFloorPriceInQuote: number | null;
  realizedSol: number;
  pnlSol: number;
  pnlPct: number;
  closeReason: string | null;
  triggerChange1mPct: number;
  uniqueBuyers5m: number | null;
  isSimulated: boolean;
  openedAt: number;
  closedAt: number | null;
  fills?: ShadowFill[];
  horizonMarks?: HorizonMark[];
}

export interface TriggerEvent {
  id: string;
  profileId: string;
  profileName: string;
  mint: string;
  symbol: string;
  change1mPct: number;
  priceUsd: number;
  priceInQuote: number;
  liquidityUsd: number;
  poolAgeDays: number;
  decision: "TRIGGERED" | "REJECTED";
  reason: string;
  ts: number;
}

export interface ProfileAnalytics {
  profileId: string;
  profileName: string;
  totalTrades: number;
  openTrades: number;
  closedTrades: number;
  wins: number;
  losses: number;
  winRatePct: number;
  realizedPnlSol: number;
  unrealizedPnlSol: number;
  totalPnlSol: number;
  avgSlippagePct: number;
  avgMark1mPct: number | null;
  avgMark5mPct: number | null;
  avgMark15mPct: number | null;
}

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
  change1mUsdPct: number | null;
  warmedUp: boolean;
  unreliable: boolean;
  mintAuthorityRevoked: boolean | null;
  freezeAuthorityRevoked: boolean | null;
  lastTickTs: number | null;
  imageUrl?: string | null;
  pairUrl?: string | null;
}

export interface JupiterQuoteResult {
  inAmount: string;
  outAmount: string;
  priceImpactPct: number;
  routeLabels: string[];
  isFallbackEstimate: boolean;
  effectivePriceInQuote: number;
}
