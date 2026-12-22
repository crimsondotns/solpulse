import { describe, expect, it } from "vitest";
import { SniperDatabase } from "../src/db/database.js";
import { DexScreenerPollFeed } from "../src/feeds/dexscreener.poll.js";
import { RiskManager } from "../src/risk/risk-manager.js";
import { ShadowEngine } from "../src/shadow/shadow-engine.js";
import { JupiterQuoteClient } from "../src/sources/jupiter.js";
import { SOL_MINT, type JupiterQuoteResult, type PriceTick, type TokenMeta } from "../src/types.js";
import { RollingWindowEngine } from "../src/window/rolling-window.js";

function makeTick(overrides: Partial<PriceTick> = {}): PriceTick {
  return {
    mint: "MintA11111111111111111111111111111111111111",
    pool: "PoolA11111111111111111111111111111111111111",
    priceUsd: 1.0,
    priceInQuote: 0.01,
    quoteMint: SOL_MINT,
    recvTs: 1_700_000_000_000,
    source: "dexscreener-poll",
    ...overrides,
  };
}

function makeToken(overrides: Partial<TokenMeta> = {}): TokenMeta {
  return {
    mint: "MintA11111111111111111111111111111111111111",
    symbol: "ALPHA",
    name: "Alpha Token",
    primaryPool: "PoolA11111111111111111111111111111111111111",
    quoteMint: SOL_MINT,
    quoteSymbol: "SOL",
    liquidityUsd: 250_000,
    marketCapUsd: 5_000_000,
    fdvUsd: 5_000_000,
    volume24hUsd: 800_000,
    poolCreatedAt: Date.now() - 120 * 86_400_000,
    poolAgeDays: 120,
    decimals: 6,
    mintAuthorityRevoked: true,
    freezeAuthorityRevoked: true,
    authorityCheckedAt: Date.now(),
    lastUpdatedAt: Date.now(),
    unreliableUntil: null,
    priceUsd: 1.0,
    priceInQuote: 0.01,
    ...overrides,
  };
}

class MockJupiterQuoteClient extends JupiterQuoteClient {
  constructor() {
    super("http://localhost:0/mock", "");
  }

  override async quoteBuySolToToken(params: {
    outputMint: string;
    solAmount: number;
    tokenDecimals: number;
    fallbackPriceInQuote: number;
    liquidityUsd: number;
  }): Promise<JupiterQuoteResult> {
    const outTokens = params.solAmount / params.fallbackPriceInQuote;
    return {
      inAmount: String(Math.round(params.solAmount * 1e9)),
      outAmount: String(Math.round(outTokens * 10 ** params.tokenDecimals)),
      priceImpactPct: 0.5,
      routeLabels: ["MockRaydium"],
      isFallbackEstimate: false,
      effectivePriceInQuote: params.fallbackPriceInQuote,
    };
  }

  override async quoteSellTokenToSol(params: {
    inputMint: string;
    tokenAmount: number;
    tokenDecimals: number;
    fallbackPriceInQuote: number;
    liquidityUsd: number;
  }): Promise<JupiterQuoteResult> {
    const outSol = params.tokenAmount * params.fallbackPriceInQuote;
    return {
      inAmount: String(Math.round(params.tokenAmount * 10 ** params.tokenDecimals)),
      outAmount: String(Math.round(outSol * 1e9)),
      priceImpactPct: 0.5,
      routeLabels: ["MockRaydium"],
      isFallbackEstimate: false,
      effectivePriceInQuote: params.fallbackPriceInQuote,
    };
  }
}

describe("1. Rolling 1m window, 55-65s bounds, 60s warmup, gap rejection & CDN hash dedupe", () => {
  it("enforces 60s warmup, strict 55-65s lookback, and rejects gaps", () => {
    const rw = new RollingWindowEngine();
    const t0 = 1_700_000_000_000;

    for (let s = 0; s <= 55; s += 5) {
      const m = rw.ingest(makeTick({ recvTs: t0 + s * 1000, priceInQuote: 0.01, priceUsd: 1.5 }));
      expect(m?.warmedUp).toBe(false);
      expect(m?.change1mPct).toBeNull();
    }

    const m60 = rw.ingest(makeTick({ recvTs: t0 + 60_000, priceInQuote: 0.011, priceUsd: 1.65 }));
    expect(m60?.warmedUp).toBe(true);
    expect(m60?.lookbackAgeMs).toBe(60_000);
    expect(m60?.change1mPct).toBeCloseTo(10, 4);

    const mGap = rw.ingest(makeTick({ recvTs: t0 + 105_000, priceInQuote: 0.015, priceUsd: 2.25 }));
    expect(mGap?.warmedUp).toBe(false);
    expect(mGap?.change1mPct).toBeNull();
  });

  it("rejects lookback outside 55-65s window", () => {
    const rw = new RollingWindowEngine();
    const t0 = 1_700_000_000_000;

    rw.ingest(makeTick({ recvTs: t0, priceInQuote: 0.01 }));
    rw.ingest(makeTick({ recvTs: t0 + 30_000, priceInQuote: 0.01 }));
    rw.ingest(makeTick({ recvTs: t0 + 60_000, priceInQuote: 0.01 }));
    const m70 = rw.ingest(makeTick({ recvTs: t0 + 70_000, priceInQuote: 0.012 }));
    expect(m70?.warmedUp).toBe(true);
    expect(m70?.change1mPct).toBeNull();
  });

  it("deduplicates identical CDN cached payloads via SHA-256 hash", () => {
    const feed = new DexScreenerPollFeed(3000);
    const mint = "MintA11111111111111111111111111111111111111";
    const fp1 = "PoolA|1.00|0.010|5000|10|5|250000";
    const fp2 = "PoolA|1.02|0.0102|5200|11|5|250000";

    expect(feed.shouldEmitPayload(mint, fp1)).toBe(true);
    expect(feed.shouldEmitPayload(mint, fp1)).toBe(false);
    expect(feed.getHealth().duplicateCount).toBe(1);
    expect(feed.shouldEmitPayload(mint, fp2)).toBe(true);
  });
});

describe("2. Anti-wick 2-tick confirmation, priceInQuote evaluation & pool pinning", () => {
  it("requires 2 consecutive ticks >= threshold and evaluates priceInQuote (not USD)", () => {
    const rw = new RollingWindowEngine();
    const t0 = 1_700_000_000_000;

    for (let s = 0; s <= 55; s += 5) {
      rw.ingest(makeTick({ recvTs: t0 + s * 1000, priceInQuote: 0.01, priceUsd: 1.0 }));
    }

    const mFlat = rw.ingest(makeTick({ recvTs: t0 + 60_000, priceInQuote: 0.01, priceUsd: 1.1 }));
    expect(mFlat?.change1mPct).toBeCloseTo(0, 4);
    expect(mFlat?.change1mUsdPct).toBeCloseTo(10, 4);
    expect(rw.isConfirmedSpike(makeTick().mint, 5)).toBe(false);

    rw.ingest(makeTick({ recvTs: t0 + 65_000, priceInQuote: 0.0108, priceUsd: 1.18 }));
    expect(rw.isConfirmedSpike(makeTick().mint, 5)).toBe(false);

    rw.ingest(makeTick({ recvTs: t0 + 70_000, priceInQuote: 0.0109, priceUsd: 1.19 }));
    expect(rw.isConfirmedSpike(makeTick().mint, 5)).toBe(true);

    // Different source for same mint is ignored
    const ignored = rw.ingest(makeTick({ recvTs: t0 + 72_000, source: "other-feed", priceInQuote: 0.05 }));
    expect(ignored).toBeNull();

    // Primary pool switch within same source resets warmup cleanly (never stalls exits, never spikes across pools)
    const switched = rw.ingest(makeTick({ recvTs: t0 + 75_000, pool: "PoolB_New", priceInQuote: 0.05 }));
    expect(switched?.pool).toBe("PoolB_New");
    expect(switched?.warmedUp).toBe(false);
    expect(switched?.change1mPct).toBeNull();
  });
});

describe("3. Pessimistic SL/TP resolution, gap fill & Recover-Cost + 10% Moonbag partial fills", () => {
  it("fills SL at observed gap price (pessimistic gap fill)", async () => {
    const db = new SniperDatabase(":memory:");
    const profile = db.listProfiles()[0]!;
    const token = makeToken();
    const latestMap = new Map<string, PriceTick>();
    const jup = new MockJupiterQuoteClient();

    const engine = new ShadowEngine(
      db,
      jup,
      0,
      (m) => latestMap.get(m) ?? null,
      () => token
    );

    const t0 = 1_700_000_000_000;
    const entryTick = makeTick({ recvTs: t0, priceInQuote: 0.01, priceUsd: 1.5 });
    latestMap.set(token.mint, entryTick);

    const buyQuote = await jup.quoteBuySolToToken({
      outputMint: token.mint,
      solAmount: profile.tradeSizeSol,
      tokenDecimals: 6,
      fallbackPriceInQuote: 0.01,
      liquidityUsd: 250_000,
    });

    const opened = await engine.openShadowTrade({
      profile,
      token,
      tick: entryTick,
      buyQuote,
      change1mPct: 6.5,
      uniqueBuyers5m: 12,
      nowMs: t0,
    });
    expect(opened.opened).toBe(true);
    if (!opened.opened) return;

    const gapTick = makeTick({ recvTs: t0 + 10_000, priceInQuote: 0.007, priceUsd: 1.05 });
    latestMap.set(token.mint, gapTick);
    await engine.onPriceTick(gapTick);

    const closed = db.getTrade(opened.trade.id)!;
    expect(closed.status).toBe("CLOSED");
    expect(closed.closeReason).toBe("SL");
    expect(closed.pnlPct).toBeCloseTo(-30, 1);
    db.close();
  });

  it("executes Recover-Cost partial fill (90% sold) and keeps 10% moonbag until floor/trailing exit", async () => {
    const db = new SniperDatabase(":memory:");
    const profile = db.listProfiles()[0]!;
    const token = makeToken();
    const latestMap = new Map<string, PriceTick>();
    const jup = new MockJupiterQuoteClient();

    const engine = new ShadowEngine(
      db,
      jup,
      0,
      (m) => latestMap.get(m) ?? null,
      () => token
    );

    const t0 = 1_700_000_000_000;
    const entryTick = makeTick({ recvTs: t0, priceInQuote: 0.01, priceUsd: 1.5 });
    latestMap.set(token.mint, entryTick);

    const buyQuote = await jup.quoteBuySolToToken({
      outputMint: token.mint,
      solAmount: profile.tradeSizeSol,
      tokenDecimals: 6,
      fallbackPriceInQuote: 0.01,
      liquidityUsd: 250_000,
    });

    const opened = await engine.openShadowTrade({
      profile,
      token,
      tick: entryTick,
      buyQuote,
      change1mPct: 7.2,
      uniqueBuyers5m: 15,
      nowMs: t0,
    });
    expect(opened.opened).toBe(true);
    if (!opened.opened) return;

    const tpTick = makeTick({ recvTs: t0 + 20_000, priceInQuote: 0.013, priceUsd: 1.95 });
    latestMap.set(token.mint, tpTick);
    await engine.onPriceTick(tpTick);

    const mid = db.getTrade(opened.trade.id)!;
    expect(mid.status).toBe("OPEN");
    expect(mid.costRecovered).toBe(true);
    expect(mid.tokenAmountRemaining).toBeCloseTo(mid.tokenAmountInitial * 0.1, 6);
    expect(mid.fills?.map((f) => f.kind)).toEqual(["ENTRY", "RECOVER_COST"]);

    await engine.onPriceTick(makeTick({ recvTs: t0 + 40_000, priceInQuote: 0.016, priceUsd: 2.4 }));
    await engine.onPriceTick(makeTick({ recvTs: t0 + 50_000, priceInQuote: 0.0144, priceUsd: 2.16 }));

    const done = db.getTrade(opened.trade.id)!;
    expect(done.status).toBe("CLOSED");
    expect(done.closeReason).toBe("MOONBAG_EXIT");
    expect(done.fills?.map((f) => f.kind)).toEqual(["ENTRY", "RECOVER_COST", "MOONBAG_EXIT"]);
    expect(done.pnlSol).toBeGreaterThan(0);
    db.close();
  });
});

describe("4. Separate +1m / +5m / +15m horizon marks vs strategy PnL (restart-safe SQLite jobs)", () => {
  it("records horizon marks independently from strategy PnL via scheduled_jobs", async () => {
    const db = new SniperDatabase(":memory:");
    const profile = db.listProfiles()[0]!;
    const token = makeToken();
    const latestMap = new Map<string, PriceTick>();
    const jup = new MockJupiterQuoteClient();

    const engine = new ShadowEngine(
      db,
      jup,
      0,
      (m) => latestMap.get(m) ?? null,
      () => token
    );

    const t0 = 1_700_000_000_000;
    latestMap.set(token.mint, makeTick({ recvTs: t0, priceInQuote: 0.01, priceUsd: 1.0 }));
    const buyQuote = await jup.quoteBuySolToToken({
      outputMint: token.mint,
      solAmount: profile.tradeSizeSol,
      tokenDecimals: 6,
      fallbackPriceInQuote: 0.01,
      liquidityUsd: 250_000,
    });

    const opened = await engine.openShadowTrade({
      profile,
      token,
      tick: latestMap.get(token.mint)!,
      buyQuote,
      change1mPct: 6,
      uniqueBuyers5m: 10,
      nowMs: t0,
    });
    expect(opened.opened).toBe(true);
    if (!opened.opened) return;

    latestMap.set(token.mint, makeTick({ recvTs: t0 + 30_000, priceInQuote: 0.008, priceUsd: 0.8 }));
    await engine.onPriceTick(latestMap.get(token.mint)!);
    expect(db.getTrade(opened.trade.id)?.status).toBe("CLOSED");

    latestMap.set(token.mint, makeTick({ recvTs: t0 + 60_000, priceInQuote: 0.011, priceUsd: 1.1 }));
    await engine.processDueJobs(t0 + 60_000);

    latestMap.set(token.mint, makeTick({ recvTs: t0 + 300_000, priceInQuote: 0.012, priceUsd: 1.2 }));
    await engine.processDueJobs(t0 + 300_000);

    latestMap.set(token.mint, makeTick({ recvTs: t0 + 900_000, priceInQuote: 0.014, priceUsd: 1.4 }));
    await engine.processDueJobs(t0 + 900_000);

    const finalTrade = db.getTrade(opened.trade.id)!;
    expect(finalTrade.pnlPct).toBeCloseTo(-20, 1);
    expect(finalTrade.horizonMarks?.map((h) => [h.horizonSec, h.changePct])).toEqual([
      [60, 10],
      [300, 20],
      [900, 40],
    ]);
    db.close();
  });
});

describe("5. Transactional cooldown idempotency, max open & daily loss risk limits", () => {
  it("blocks duplicate entry in same cooldown bucket, max open positions, and daily loss limit", async () => {
    const db = new SniperDatabase(":memory:");
    const baseProfile = db.listProfiles()[0]!;
    const profile = db.updateProfile(baseProfile.id, {
      ...baseProfile,
      maxOpenPositions: 2,
      dailyLossLimitSol: 0.8,
      tradeSizeSol: 0.5,
      cooldownSec: 300,
    })!;

    const jup = new MockJupiterQuoteClient();
    const latestMap = new Map<string, PriceTick>();
    const engine = new ShadowEngine(
      db,
      jup,
      0,
      (m) => latestMap.get(m) ?? null,
      (m) => makeToken({ mint: m })
    );

    const t0 = 1_700_000_000_000;
    const tokenA = makeToken({ mint: "MintA", symbol: "AAA" });
    const tokenB = makeToken({ mint: "MintB", symbol: "BBB" });
    const tokenC = makeToken({ mint: "MintC", symbol: "CCC" });

    const quote = await jup.quoteBuySolToToken({
      outputMint: "MintA",
      solAmount: 0.5,
      tokenDecimals: 6,
      fallbackPriceInQuote: 0.01,
      liquidityUsd: 250_000,
    });

    const r1 = await engine.openShadowTrade({
      profile,
      token: tokenA,
      tick: makeTick({ mint: "MintA", recvTs: t0 }),
      buyQuote: quote,
      change1mPct: 6,
      uniqueBuyers5m: 10,
      nowMs: t0,
    });
    expect(r1.opened).toBe(true);

    const rDup = await engine.openShadowTrade({
      profile,
      token: tokenA,
      tick: makeTick({ mint: "MintA", recvTs: t0 + 5000 }),
      buyQuote: quote,
      change1mPct: 6,
      uniqueBuyers5m: 10,
      nowMs: t0 + 5000,
    });
    expect(rDup.opened).toBe(false);
    if (!rDup.opened) expect(rDup.reason).toContain("COOLDOWN_ACTIVE");

    const r2 = await engine.openShadowTrade({
      profile,
      token: tokenB,
      tick: makeTick({ mint: "MintB", recvTs: t0 + 6000 }),
      buyQuote: quote,
      change1mPct: 6,
      uniqueBuyers5m: 10,
      nowMs: t0 + 6000,
    });
    expect(r2.opened).toBe(true);

    const r3 = await engine.openShadowTrade({
      profile,
      token: tokenC,
      tick: makeTick({ mint: "MintC", recvTs: t0 + 7000 }),
      buyQuote: quote,
      change1mPct: 6,
      uniqueBuyers5m: 10,
      nowMs: t0 + 7000,
    });
    expect(r3.opened).toBe(false);
    if (!r3.opened) expect(r3.reason).toContain("MAX_OPEN_REACHED");

    await engine.onPriceTick(makeTick({ mint: "MintA", recvTs: t0 + 15_000, priceInQuote: 0.001 }));
    await engine.onPriceTick(makeTick({ mint: "MintB", recvTs: t0 + 15_000, priceInQuote: 0.001 }));

    const rm = new RiskManager(db);
    expect(rm.computeDailyPnlSol(profile.id, () => null, t0 + 20_000)).toBeLessThanOrEqual(-0.8);

    const rLoss = await engine.openShadowTrade({
      profile,
      token: tokenC,
      tick: makeTick({ mint: "MintC", recvTs: t0 + 20_000 }),
      buyQuote: quote,
      change1mPct: 6,
      uniqueBuyers5m: 10,
      nowMs: t0 + 20_000,
    });
    expect(rLoss.opened).toBe(false);
    if (!rLoss.opened) expect(rLoss.reason).toContain("DAILY_LOSS_LIMIT_HIT");

    db.close();
  });
});

describe("6. Simulated trade exclusion & concurrent double-close protection", () => {
  it("excludes isSimulated trades from analytics/risk and prevents double-closing a trade", async () => {
    const db = new SniperDatabase(":memory:");
    const profile = db.listProfiles()[0]!;
    const token = makeToken();
    const latestMap = new Map<string, PriceTick>();
    const jup = new MockJupiterQuoteClient();

    const engine = new ShadowEngine(
      db,
      jup,
      0,
      (m) => latestMap.get(m) ?? null,
      () => token
    );

    const t0 = 1_700_000_000_000;
    const entryTick = makeTick({ recvTs: t0, priceInQuote: 0.01, priceUsd: 1.5 });
    latestMap.set(token.mint, entryTick);
    const quote = await jup.quoteBuySolToToken({
      outputMint: token.mint,
      solAmount: profile.tradeSizeSol,
      tokenDecimals: 6,
      fallbackPriceInQuote: 0.01,
      liquidityUsd: 250_000,
    });

    // Open a simulated trade -> must NOT appear in real analytics
    const sim = await engine.openShadowTrade({
      profile,
      token,
      tick: entryTick,
      buyQuote: quote,
      change1mPct: 8,
      uniqueBuyers5m: 10,
      isSimulated: true,
      nowMs: t0,
    });
    expect(sim.opened).toBe(true);
    const analytics = engine.getProfileAnalytics().find((a) => a.profileId === profile.id)!;
    expect(analytics.totalTrades).toBe(0);

    // Concurrent SL + manual close must only produce 1 exit fill (no double-close)
    if (sim.opened) {
      const slTick = makeTick({ recvTs: t0 + 5000, priceInQuote: 0.005, priceUsd: 0.75 });
      await Promise.all([engine.onPriceTick(slTick), engine.manualCloseTrade(sim.trade.id)]);
      const closed = db.getTrade(sim.trade.id)!;
      expect(closed.status).toBe("CLOSED");
      const exitFills = (closed.fills ?? []).filter((f) => f.kind !== "ENTRY");
      expect(exitFills.length).toBe(1);
    }

    db.close();
  });
});
