import type {
  ClientProfile,
  ClientProfileInput,
  HorizonMark,
  LiveTokenSnapshot,
  ShadowFill,
  ShadowTrade,
  TriggerEvent,
  DexRow,
} from "./types";
import { HORIZONS, LATENCY_PENALTY_BPS } from "./types";

export interface TokenSpec {
  symbol: string;
  name: string;
  mint: string;
  pool: string;
  liquidityUsd: number;
  marketCapUsd: number;
  poolAgeDays: number;
  price: number;
  drift: number;
  warm: boolean;
  buyers: number;
  mintRevoked: boolean;
  freezeRevoked: boolean;
  unreliable?: boolean;
}

export const TOKEN_SPECS: TokenSpec[] = [
  {
    symbol: "JUP",
    name: "Jupiter",
    mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    pool: "Raydium",
    liquidityUsd: 42_400_000,
    marketCapUsd: 1_180_000_000,
    poolAgeDays: 640,
    price: 0.842,
    drift: 0.042,
    warm: true,
    buyers: 186,
    mintRevoked: true,
    freezeRevoked: true,
  },
  {
    symbol: "BONK",
    name: "Bonk",
    mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    pool: "Orca",
    liquidityUsd: 18_200_000,
    marketCapUsd: 1_420_000_000,
    poolAgeDays: 980,
    price: 0.0000214,
    drift: 0.006,
    warm: true,
    buyers: 410,
    mintRevoked: true,
    freezeRevoked: true,
  },
  {
    symbol: "WIF",
    name: "dogwifhat",
    mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
    pool: "Raydium",
    liquidityUsd: 12_600_000,
    marketCapUsd: 1_390_000_000,
    poolAgeDays: 540,
    price: 1.42,
    drift: -0.018,
    warm: true,
    buyers: 96,
    mintRevoked: true,
    freezeRevoked: true,
  },
  {
    symbol: "JTO",
    name: "Jito",
    mint: "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL",
    pool: "Orca",
    liquidityUsd: 8_200_000,
    marketCapUsd: 620_000_000,
    poolAgeDays: 700,
    price: 2.15,
    drift: 0.011,
    warm: true,
    buyers: 74,
    mintRevoked: true,
    freezeRevoked: true,
  },
  {
    symbol: "PYTH",
    name: "Pyth Network",
    mint: "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3",
    pool: "Raydium",
    liquidityUsd: 6_400_000,
    marketCapUsd: 680_000_000,
    poolAgeDays: 760,
    price: 0.184,
    drift: -0.004,
    warm: true,
    buyers: 52,
    mintRevoked: true,
    freezeRevoked: true,
  },
  {
    symbol: "RAY",
    name: "Raydium",
    mint: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
    pool: "Raydium",
    liquidityUsd: 9_100_000,
    marketCapUsd: 490_000_000,
    poolAgeDays: 1460,
    price: 1.86,
    drift: 0.003,
    warm: true,
    buyers: 41,
    mintRevoked: true,
    freezeRevoked: true,
  },
  {
    symbol: "ORCA",
    name: "Orca",
    mint: "orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE",
    pool: "Orca",
    liquidityUsd: 4_800_000,
    marketCapUsd: 210_000_000,
    poolAgeDays: 1500,
    price: 2.41,
    drift: 0.028,
    warm: true,
    buyers: 3,
    mintRevoked: true,
    freezeRevoked: true,
  },
  {
    symbol: "DRIFT",
    name: "Drift",
    mint: "DriFtupJYLTosbwoN8koMbEYSx54aFAVLddWsbksjwg7",
    pool: "Meteora",
    liquidityUsd: 3_200_000,
    marketCapUsd: 160_000_000,
    poolAgeDays: 480,
    price: 0.42,
    drift: 0.055,
    warm: true,
    buyers: 22,
    mintRevoked: false,
    freezeRevoked: true,
  },
  {
    symbol: "RENDER",
    name: "Render",
    mint: "rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof",
    pool: "Raydium",
    liquidityUsd: 7_700_000,
    marketCapUsd: 2_400_000_000,
    poolAgeDays: 400,
    price: 6.84,
    drift: 0,
    warm: false,
    buyers: 33,
    mintRevoked: true,
    freezeRevoked: true,
  },
  {
    symbol: "HNT",
    name: "Helium",
    mint: "hntyVP6YFm1Hg25TN9WGLqM12b8TQmcknKrdu1oxWux",
    pool: "Orca",
    liquidityUsd: 5_100_000,
    marketCapUsd: 540_000_000,
    poolAgeDays: 1100,
    price: 3.12,
    drift: -0.009,
    warm: true,
    buyers: 18,
    mintRevoked: true,
    freezeRevoked: true,
  },
];

const SPEC_BY_MINT = new Map(TOKEN_SPECS.map((spec) => [spec.mint, spec]));

export interface BenchData {
  tokens: LiveTokenSnapshot[];
  histories: Record<string, number[]>;
  profiles: ClientProfile[];
  trades: ShadowTrade[];
  events: TriggerEvent[];
  paused: boolean;
  feedLive: boolean;
  feedError: string | null;
  elapsedSec: number;
  lastTickTs: number;
}

export const EMPTY_PROFILE: ClientProfileInput = {
  name: "",
  enabled: true,
  minLiquidityUsd: 100_000,
  minPoolAgeDays: 90,
  minChange1mPct: 5,
  minUniqueBuyers5m: 5,
  maxSlippagePct: 10,
  tradeSizeSol: 0.5,
  takeProfitPct: 25,
  stopLossPct: 15,
  trailingStopPct: 8,
  recoverCostMoonbag: true,
  moonbagPct: 10,
  cooldownSec: 300,
  maxOpenPositions: 5,
  dailyLossLimitSol: 2,
  requireRevokedAuthorities: true,
};

function id(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${rand}`;
}

function buildHistory(price: number, drift: number, length: number): number[] {
  const start = price / (1 + drift);
  const history: number[] = [];
  for (let i = 1; i <= length; i += 1) {
    const progress = i / length;
    const wobble = Math.sin(i / 3) * 0.0015;
    history.push(start * (1 + drift * progress) * (1 + wobble));
  }
  if (history.length > 0) history[history.length - 1] = price;
  return history;
}

function changeFromHistory(history: number[]): number | null {
  const window = 300;
  if (history.length < window) return null;
  const then = history[history.length - window];
  const now = history[history.length - 1];
  if (!then || then <= 0) return null;
  return ((now - then) / then) * 100;
}

export function toSnapshot(spec: TokenSpec, history: number[], now: number): LiveTokenSnapshot {
  const price = history[history.length - 1] ?? spec.price;
  const warmedUp = history.length >= 300 && spec.warm;
  return {
    mint: spec.mint,
    symbol: spec.symbol,
    name: spec.name,
    primaryPool: spec.pool,
    quoteSymbol: "SOL",
    liquidityUsd: spec.liquidityUsd,
    marketCapUsd: spec.marketCapUsd,
    poolAgeDays: spec.poolAgeDays,
    priceUsd: price,
    priceInQuote: price,
    change1mPct: warmedUp ? changeFromHistory(history) : null,
    change1hPct: null,
    change6hPct: null,
    change24hPct: null,
    volume24hUsd: 0,
    traders24h: 0,
    warmedUp,
    unreliable: Boolean(spec.unreliable),
    mintAuthorityRevoked: spec.mintRevoked,
    freezeAuthorityRevoked: spec.freezeRevoked,
    uniqueBuyers5m: spec.buyers,
    lastTickTs: now,
    pairUrl: `https://dexscreener.com/solana/${spec.mint}`,
    socials: [],
  };
}

function profile(partial: ClientProfileInput, stamp: number, stableId: string): ClientProfile {
  return { ...partial, id: stableId, createdAt: stamp, updatedAt: stamp };
}

export function createBench(now = Date.now()): BenchData {
  const histories: Record<string, number[]> = {};
  const tokens = TOKEN_SPECS.map((spec) => {
    const history = buildHistory(spec.price, spec.drift, spec.warm ? 300 : 6);
    histories[spec.mint] = history;
    return toSnapshot(spec, history, now);
  });

  return {
    tokens,
    histories,
    profiles: [
      profile(
        {
          ...EMPTY_PROFILE,
          name: "Established 5m breakout",
        },
        now,
        "strat_breakout",
      ),
      profile(
        {
          ...EMPTY_PROFILE,
          name: "Deep liquidity only",
          enabled: false,
          minLiquidityUsd: 10_000_000,
          minChange1mPct: 3,
          minPoolAgeDays: 180,
          tradeSizeSol: 1,
          recoverCostMoonbag: false,
          takeProfitPct: 18,
          stopLossPct: 8,
        },
        now,
        "strat_deep",
      ),
    ],
    trades: [],
    events: [],
    paused: false,
    feedLive: false,
    feedError: null,
    elapsedSec: 0,
    lastTickTs: now,
  };
}

function burstFor(symbol: string, elapsed: number): number {
  const phase = elapsed % 80;
  if (symbol === "JUP" && phase > 4 && phase < 36) return 0.0022;
  if (symbol === "JUP") return -0.00045;
  if (symbol === "ORCA" && phase > 20 && phase < 50) return 0.0016;
  if (symbol === "DRIFT" && phase > 10 && phase < 40) return 0.0018;
  if (symbol === "BONK") return Math.sin(elapsed / 6) * 0.0004;
  if (symbol === "WIF") return -0.00015;
  return Math.sin(elapsed / 9 + symbol.length) * 0.00025;
}

function modeledSlippage(liquidityUsd: number): number {
  const base = liquidityUsd >= 10_000_000 ? 0.35 : liquidityUsd >= 3_000_000 ? 0.7 : 1.4;
  return base + LATENCY_PENALTY_BPS / 100;
}

function startOfLocalDay(ts: number): number {
  const date = new Date(ts);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

export function realizedPnl(trade: ShadowTrade): number {
  const soldRatio = 1 - trade.remainingRatio;
  return trade.realizedSol - trade.sizeSol * soldRatio;
}

export function unrealizedPnl(trade: ShadowTrade, mark: number | null): number {
  if (trade.remainingRatio <= 0 || !mark || trade.entryPriceUsd <= 0) return 0;
  return trade.remainingRatio * trade.sizeSol * (mark / trade.entryPriceUsd - 1);
}

export function combinedPnl(trade: ShadowTrade, mark: number | null): number {
  return realizedPnl(trade) + unrealizedPnl(trade, mark);
}

function pushEvent(events: TriggerEvent[], event: TriggerEvent): TriggerEvent[] {
  return [event, ...events].slice(0, 60);
}

function rejectionReason(profile: ClientProfile, token: LiveTokenSnapshot, trades: ShadowTrade[], now: number): string | null {
  if (!token.warmedUp || token.change1mPct === null) return "5m window still warming";
  if (token.unreliable) return "Tick marked unreliable";
  if (token.change1mPct < profile.minChange1mPct) {
    return `5m ${token.change1mPct.toFixed(2)}% is under +${profile.minChange1mPct}%`;
  }
  if (token.liquidityUsd < profile.minLiquidityUsd) {
    return `Liquidity under the ${profile.minLiquidityUsd.toLocaleString("en-US")} USD floor`;
  }
  if (token.poolAgeDays < profile.minPoolAgeDays) {
    return `Pool is younger than ${profile.minPoolAgeDays} days`;
  }
  if (token.uniqueBuyers5m < profile.minUniqueBuyers5m) {
    return `Only ${token.uniqueBuyers5m} unique buyers in 5m`;
  }
  if (
    profile.requireRevokedAuthorities &&
    (token.mintAuthorityRevoked === false || token.freezeAuthorityRevoked === false)
  ) {
    return "Mint or freeze authority is still set";
  }
  const slip = modeledSlippage(token.liquidityUsd);
  if (slip > profile.maxSlippagePct) return `Modeled slippage ${slip.toFixed(2)}% exceeds the cap`;

  const open = trades.filter((trade) => trade.profileId === profile.id && trade.status === "OPEN");
  if (open.length >= profile.maxOpenPositions) return "Max open shadow positions reached";
  if (open.some((trade) => trade.mint === token.mint)) return "Already in a shadow position on this mint";

  const cooled = trades.some(
    (trade) =>
      trade.profileId === profile.id &&
      trade.mint === token.mint &&
      now - trade.openedAt < profile.cooldownSec * 1000,
  );
  if (cooled) return `Cooldown ${profile.cooldownSec}s still running`;

  const day = startOfLocalDay(now);
  const dayPnl = trades
    .filter((trade) => trade.profileId === profile.id && trade.closedAt !== null && trade.closedAt >= day)
    .reduce((sum, trade) => sum + realizedPnl(trade), 0);
  if (dayPnl <= -profile.dailyLossLimitSol) return "Daily loss limit reached";
  return null;
}

function openTrade(
  profile: ClientProfile,
  token: LiveTokenSnapshot,
  now: number,
  simulated: boolean,
): ShadowTrade {
  const slip = modeledSlippage(token.liquidityUsd);
  const entry = token.priceUsd * (1 + slip / 100);
  const fill: ShadowFill = {
    id: id("fill"),
    tradeId: "",
    kind: "entry",
    ratioSold: 0,
    solAmount: profile.tradeSizeSol,
    priceUsd: entry,
    ts: now,
    note: `Paper entry · slip ${slip.toFixed(2)}% includes ${LATENCY_PENALTY_BPS} bps latency`,
  };
  const trade: ShadowTrade = {
    id: id("tr"),
    profileId: profile.id,
    profileName: profile.name,
    mint: token.mint,
    symbol: token.symbol,
    status: "OPEN",
    sizeSol: profile.tradeSizeSol,
    remainingRatio: 1,
    entryPriceUsd: entry,
    entrySlippagePct: slip,
    entryLatencyPenaltyBps: LATENCY_PENALTY_BPS,
    costRecovered: false,
    realizedSol: 0,
    peakPriceUsd: entry,
    closeReason: null,
    triggerChange1mPct: token.change1mPct ?? 0,
    uniqueBuyers5m: token.uniqueBuyers5m,
    isSimulated: simulated,
    openedAt: now,
    closedAt: null,
    pairUrl: token.pairUrl,
    fills: [],
    horizonMarks: [],
  };
  fill.tradeId = trade.id;
  trade.fills = [fill];
  return trade;
}

function closeRemainder(trade: ShadowTrade, price: number, now: number, reason: string, kind: ShadowFill["kind"]): ShadowTrade {
  const slip = 0.25;
  const fillPrice = price * (1 - slip / 100);
  const proceeds =
    trade.entryPriceUsd > 0 ? trade.remainingRatio * trade.sizeSol * (fillPrice / trade.entryPriceUsd) : 0;
  const fill: ShadowFill = {
    id: id("fill"),
    tradeId: trade.id,
    kind,
    ratioSold: trade.remainingRatio,
    solAmount: proceeds,
    priceUsd: fillPrice,
    ts: now,
    note: reason,
  };
  return {
    ...trade,
    status: "CLOSED",
    remainingRatio: 0,
    realizedSol: trade.realizedSol + proceeds,
    closeReason: reason,
    closedAt: now,
    fills: [...trade.fills, fill],
  };
}

function recoverCost(trade: ShadowTrade, price: number, now: number, moonbagPct: number): ShadowTrade {
  const keep = Math.min(0.5, Math.max(0.05, moonbagPct / 100));
  const sold = 1 - keep;
  const slip = 0.3;
  const fillPrice = price * (1 - slip / 100);
  const proceeds = trade.entryPriceUsd > 0 ? sold * trade.sizeSol * (fillPrice / trade.entryPriceUsd) : 0;
  const fill: ShadowFill = {
    id: id("fill"),
    tradeId: trade.id,
    kind: "recover",
    ratioSold: sold,
    solAmount: proceeds,
    priceUsd: fillPrice,
    ts: now,
    note: `Recovered cost · kept ${Math.round(keep * 100)}% moonbag`,
  };
  return {
    ...trade,
    costRecovered: true,
    remainingRatio: keep,
    realizedSol: trade.realizedSol + proceeds,
    peakPriceUsd: Math.max(trade.peakPriceUsd, price),
    fills: [...trade.fills, fill],
  };
}

function markHorizons(trade: ShadowTrade, price: number, now: number): ShadowTrade {
  const elapsed = (now - trade.openedAt) / 1000;
  const existing = new Set(trade.horizonMarks.map((mark) => mark.horizonSec));
  const next: HorizonMark[] = [...trade.horizonMarks];
  for (const horizon of HORIZONS) {
    if (elapsed >= horizon && !existing.has(horizon)) {
      next.push({
        id: id("hz"),
        tradeId: trade.id,
        horizonSec: horizon,
        priceUsd: price,
        changePct: trade.entryPriceUsd > 0 ? ((price - trade.entryPriceUsd) / trade.entryPriceUsd) * 100 : 0,
        markedAt: now,
      });
    }
  }
  if (next.length === trade.horizonMarks.length) return trade;
  return { ...trade, horizonMarks: next };
}

function advanceTrade(trade: ShadowTrade, profile: ClientProfile | undefined, price: number, now: number): ShadowTrade {
  if (trade.status === "CLOSED") return markHorizons(trade, price, now);
  const rules = profile;
  let next = { ...trade, peakPriceUsd: Math.max(trade.peakPriceUsd, price) };
  if (!rules) return markHorizons(next, price, now);

  const slPrice = next.entryPriceUsd * (1 - rules.stopLossPct / 100);
  const twoX = next.entryPriceUsd * 2;
  const tpPrice = next.entryPriceUsd * (1 + rules.takeProfitPct / 100);
  const trailGap = rules.trailingStopPct / 100;
  const armed = next.peakPriceUsd >= next.entryPriceUsd * (1 + trailGap);
  const trailed = armed && (next.peakPriceUsd - price) / next.peakPriceUsd >= trailGap;

  if (!next.costRecovered) {
    if (price <= slPrice) {
      next = closeRemainder(next, Math.min(price, slPrice), now, "Stop loss", "close");
    } else if (rules.recoverCostMoonbag && price >= twoX) {
      next = recoverCost(next, price, now, rules.moonbagPct);
    } else if (!rules.recoverCostMoonbag && price >= tpPrice) {
      next = closeRemainder(next, price, now, "Take profit", "close");
    } else if (trailed) {
      next = closeRemainder(next, price, now, "Trailing stop", "close");
    }
  } else if (trailed) {
    next = closeRemainder(next, price, now, "Moonbag trailing stop", "close");
  }

  return markHorizons(next, price, now);
}

function rowToSnapshot(row: DexRow, now: number): LiveTokenSnapshot {
  return {
    mint: row.mint,
    symbol: row.symbol,
    name: row.name,
    primaryPool: row.dexId,
    quoteSymbol: row.quoteSymbol,
    liquidityUsd: row.liquidityUsd,
    marketCapUsd: row.marketCapUsd,
    poolAgeDays: row.poolAgeDays,
    priceUsd: row.priceUsd,
    priceInQuote: row.priceUsd,
    change1mPct: row.change5mPct,
    change1hPct: row.change1hPct,
    change6hPct: row.change6hPct,
    change24hPct: row.change24hPct,
    volume24hUsd: row.volume24hUsd,
    traders24h: row.traders24h,
    warmedUp: row.change5mPct !== null,
    unreliable: false,
    mintAuthorityRevoked: null,
    freezeAuthorityRevoked: null,
    uniqueBuyers5m: row.buyers5m,
    lastTickTs: now,
    pairUrl: `https://dexscreener.com/solana/${row.pairAddress || row.mint}`,
    socials: row.socials,
  };
}

function settleTrades(state: BenchData, tokens: LiveTokenSnapshot[], now: number): ShadowTrade[] {
  const profileById = new Map(state.profiles.map((item) => [item.id, item]));
  return state.trades.map((trade) => {
    const token = tokens.find((item) => item.mint === trade.mint);
    const rules = profileById.get(trade.profileId) ?? {
      ...EMPTY_PROFILE,
      name: trade.profileName,
      id: trade.profileId,
      createdAt: trade.openedAt,
      updatedAt: trade.openedAt,
    };
    return advanceTrade(trade, rules, token?.priceUsd ?? trade.entryPriceUsd, now);
  });
}

function signalsFor(
  state: BenchData,
  tokens: LiveTokenSnapshot[],
  trades: ShadowTrade[],
  previous: Map<string, number | null>,
  now: number,
): { trades: ShadowTrade[]; events: TriggerEvent[] } {
  let nextTrades = trades;
  let events = state.events;
  for (const profile of state.profiles) {
    if (!profile.enabled) continue;
    for (const token of tokens) {
      const prev = previous.get(token.mint);
      const next = token.change1mPct;
      const crossed =
        prev !== null &&
        prev !== undefined &&
        next !== null &&
        prev < profile.minChange1mPct &&
        next >= profile.minChange1mPct;
      if (!crossed) continue;
      const reason = rejectionReason(profile, token, nextTrades, now);
      if (reason) {
        events = pushEvent(events, {
          id: id("ev"),
          profileId: profile.id,
          profileName: profile.name,
          mint: token.mint,
          symbol: token.symbol,
          change1mPct: next,
          priceUsd: token.priceUsd,
          liquidityUsd: token.liquidityUsd,
          poolAgeDays: token.poolAgeDays,
          decision: "REJECTED",
          reason,
          ts: now,
        });
        continue;
      }
      const trade = openTrade(profile, token, now, false);
      nextTrades = [trade, ...nextTrades];
      events = pushEvent(events, {
        id: id("ev"),
        profileId: profile.id,
        profileName: profile.name,
        mint: token.mint,
        symbol: token.symbol,
        change1mPct: next,
        priceUsd: token.priceUsd,
        liquidityUsd: token.liquidityUsd,
        poolAgeDays: token.poolAgeDays,
        decision: "TRIGGERED",
        reason: `Paper entry ${profile.tradeSizeSol} SOL · not a live swap`,
        ts: now,
      });
    }
  }
  return { trades: nextTrades, events };
}

export function applyDexFeed(state: BenchData, rows: DexRow[], now = Date.now()): BenchData {
  const previous = new Map(state.tokens.map((token) => [token.mint, token.change1mPct]));
  const live = rows.map((row) => rowToSnapshot(row, now));
  const seen = new Set(live.map((token) => token.mint));
  const held = state.tokens.filter(
    (token) => !seen.has(token.mint) && state.trades.some((trade) => trade.mint === token.mint && trade.status === "OPEN"),
  );
  const tokens = [...live, ...held];
  const trades = settleTrades(state, tokens, now);
  const signaled = state.feedLive ? signalsFor(state, tokens, trades, previous, now) : { trades, events: state.events };
  return {
    ...state,
    tokens,
    histories: {},
    trades: signaled.trades,
    events: signaled.events,
    feedLive: true,
    feedError: null,
    lastTickTs: now,
  };
}

export function advanceBench(state: BenchData, now = Date.now()): BenchData {
  if (state.feedLive) {
    return {
      ...state,
      trades: settleTrades(state, state.tokens, now),
      elapsedSec: state.elapsedSec + 1,
      lastTickTs: now,
    };
  }
  const elapsed = state.elapsedSec + 1;
  const histories: Record<string, number[]> = { ...state.histories };
  const previous = new Map(state.tokens.map((token) => [token.mint, token.change1mPct]));

  const tokens = state.tokens.map((token) => {
    const spec = SPEC_BY_MINT.get(token.mint);
    let hist = histories[token.mint] ?? [token.priceUsd];
    if (spec && hist.length < 300) {
      const older = buildHistory(hist[0] ?? spec.price, spec.drift, 300 - hist.length);
      hist = [...older.slice(0, -1), ...hist];
    }
    const noise = (Math.random() - 0.5) * 0.0024;
    const burst = spec ? burstFor(spec.symbol, elapsed) : 0;
    const nextPrice = Math.max(1e-12, token.priceUsd * (1 + noise + burst));
    const history = [...hist, nextPrice].slice(-320);
    histories[token.mint] = history;
    if (!spec) return { ...token, priceUsd: nextPrice, lastTickTs: now };
    const snap = toSnapshot({ ...spec, warm: spec.warm || history.length >= 300 }, history, now);
    return snap;
  });

  const profileById = new Map(state.profiles.map((item) => [item.id, item]));
  let trades = state.trades.map((trade) => {
    const token = tokens.find((item) => item.mint === trade.mint);
    const rules = profileById.get(trade.profileId) ?? {
      ...EMPTY_PROFILE,
      name: trade.profileName,
      id: trade.profileId,
      createdAt: trade.openedAt,
      updatedAt: trade.openedAt,
    };
    return advanceTrade(trade, rules, token?.priceUsd ?? trade.entryPriceUsd, now);
  });

  let events = state.events;
  for (const profile of state.profiles) {
    if (!profile.enabled) continue;
    for (const token of tokens) {
      const prev = previous.get(token.mint);
      const next = token.change1mPct;
      const crossed =
        prev !== null &&
        prev !== undefined &&
        next !== null &&
        prev < profile.minChange1mPct &&
        next >= profile.minChange1mPct;
      if (!crossed) continue;
      const reason = rejectionReason(profile, token, trades, now);
      if (reason) {
        events = pushEvent(events, {
          id: id("ev"),
          profileId: profile.id,
          profileName: profile.name,
          mint: token.mint,
          symbol: token.symbol,
          change1mPct: next,
          priceUsd: token.priceUsd,
          liquidityUsd: token.liquidityUsd,
          poolAgeDays: token.poolAgeDays,
          decision: "REJECTED",
          reason,
          ts: now,
        });
        continue;
      }
      const trade = openTrade(profile, token, now, false);
      trades = [trade, ...trades];
      events = pushEvent(events, {
        id: id("ev"),
        profileId: profile.id,
        profileName: profile.name,
        mint: token.mint,
        symbol: token.symbol,
        change1mPct: next,
        priceUsd: token.priceUsd,
        liquidityUsd: token.liquidityUsd,
        poolAgeDays: token.poolAgeDays,
        decision: "TRIGGERED",
        reason: `Paper entry ${profile.tradeSizeSol} SOL · not a live swap`,
        ts: now,
      });
    }
  }

  return {
    ...state,
    tokens,
    histories,
    trades,
    events,
    elapsedSec: elapsed,
    lastTickTs: now,
  };
}

export function testSignal(state: BenchData, now = Date.now()): { state: BenchData; notice: string } {
  const enabled = state.profiles.filter((profile) => profile.enabled);
  if (enabled.length === 0) {
    return { state, notice: "Signal rejected: no strategy is enabled." };
  }
  const ranked = [...state.tokens]
    .filter((token) => token.warmedUp && token.change1mPct !== null)
    .sort((a, b) => (b.change1mPct ?? -999) - (a.change1mPct ?? -999));

  let lastReason = "No warmed pair to test.";
  for (const profile of enabled) {
    for (const token of ranked) {
      const reason = rejectionReason(
        { ...profile, minChange1mPct: -999 },
        { ...token, change1mPct: Math.max(token.change1mPct ?? 0, profile.minChange1mPct) },
        state.trades,
        now,
      );
      if (reason && !reason.startsWith("5m ")) {
        lastReason = `${token.symbol} · ${reason}`;
        continue;
      }
      const forced = {
        ...token,
        change1mPct: Math.max(token.change1mPct ?? 0, profile.minChange1mPct),
      };
      const trade = openTrade(profile, forced, now, true);
      trade.source = "test";
      const event: TriggerEvent = {
        id: id("ev"),
        profileId: profile.id,
        profileName: profile.name,
        mint: token.mint,
        symbol: token.symbol,
        change1mPct: forced.change1mPct ?? 0,
        priceUsd: token.priceUsd,
        liquidityUsd: token.liquidityUsd,
        poolAgeDays: token.poolAgeDays,
        decision: "TRIGGERED",
        reason: "Test signal · paper entry only",
        ts: now,
      };
      return {
        state: { ...state, trades: [trade, ...state.trades], events: pushEvent(state.events, event), lastTickTs: now },
        notice: `Simulated shadow entry on ${token.symbol}. Logged in Shadow Log.`,
      };
    }
  }
  return { state, notice: `Signal rejected: ${lastReason}` };
}

export function paperSnipe(state: BenchData, mint: string, wallet: string, now = Date.now()): { state: BenchData; notice: string } {
  const token = state.tokens.find((item) => item.mint === mint);
  if (!token) return { state, notice: "That pair is not in the list." };
  const profile = state.profiles.find((item) => item.enabled);
  if (!profile) return { state, notice: "A snipe needs one enabled rule for size and exits." };
  const blocked = rejectionReason(profile, token, state.trades, now);
  const belowMomentum = blocked?.startsWith("5m ") && blocked.includes("under");
  if (blocked && !belowMomentum) return { state, notice: `${token.symbol} not sniped. ${blocked}` };
  const trade = openTrade(profile, token, now, true);
  trade.source = "snipe";
  const tag = `${wallet.slice(0, 4)}…${wallet.slice(-4)}`;
  const event: TriggerEvent = {
    id: id("ev"),
    profileId: profile.id,
    profileName: profile.name,
    mint: token.mint,
    symbol: token.symbol,
    change1mPct: token.change1mPct ?? 0,
    priceUsd: token.priceUsd,
    liquidityUsd: token.liquidityUsd,
    poolAgeDays: token.poolAgeDays,
    decision: "TRIGGERED",
    reason: `Paper snipe from ${tag}. Nothing was signed.`,
    ts: now,
  };
  return {
    state: { ...state, trades: [trade, ...state.trades], events: pushEvent(state.events, event), lastTickTs: now },
    notice: `Paper snipe on ${token.symbol}. Tagged ${tag}. Not a live swap.`,
  };
}

export function closeTradeById(state: BenchData, tradeId: string, now = Date.now()): BenchData {
  const trades = state.trades.map((trade) => {
    if (trade.id !== tradeId || trade.status !== "OPEN") return trade;
    const token = state.tokens.find((item) => item.mint === trade.mint);
    return closeRemainder(trade, token?.priceUsd ?? trade.entryPriceUsd, now, "Manual close", "close");
  });
  return { ...state, trades };
}
