export interface FeedHealth {
  source: string;
  status: "healthy" | "degraded" | "down";
  lastTickTs: number | null;
  ticksPerMin: number;
  duplicateCount: number;
  errorCount: number;
  rateLimitedUntil: number | null;
  message?: string;
}

export interface HealthResponse {
  ok: boolean;
  mode: string;
  uptimeSec: number;
  universeCount: number;
  openShadowTrades: number;
  primaryFeed: FeedHealth;
  feeds: FeedHealth[];
  timestamp: number;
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

export interface ShadowFill {
  id: string;
  tradeId: string;
  kind: string;
  ratioSold: number;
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
  status: "OPEN" | "CLOSED";
  sizeSol: number;
  tokenAmountInitial?: number;
  tokenAmountRemaining?: number;
  entryPriceUsd: number;
  entryPriceInQuote: number;
  entrySlippagePct: number;
  entryLatencyPenaltyBps: number;
  entryIsFallbackQuote: boolean;
  costRecovered: boolean;
  realizedSol: number;
  pnlSol: number;
  pnlPct: number;
  closeReason: string | null;
  triggerChange1mPct: number;
  uniqueBuyers5m: number | null;
  isSimulated: boolean;
  openedAt: number;
  closedAt: number | null;
  imageUrl?: string | null;
  pairUrl?: string | null;
  fills?: ShadowFill[];
  horizonMarks?: HorizonMark[];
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

export interface ConfigStatus {
  mode: string;
  port: number;
  pollIntervalMs: number;
  universeRefreshMs: number;
  latencyPenaltyBps: number;
  recordTicks: boolean;
  integrations: {
    dexscreenerPoll: { configured: boolean; cost: string; status: string };
    geckoterminal: { configured: boolean; cost: string; note: string };
    jupiterQuote: { configured: boolean; hasApiKey: boolean; cost: string; endpoint: string };
    solanaRpcWs: { configured: boolean; cost: string; status: string };
    telegramBot: { configured: boolean; hasToken: boolean; hasChatId: boolean; cost: string };
  };
}
