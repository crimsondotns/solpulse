import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, SwapBot } from "../src/swap/bot.js";
import { USDC, type Market } from "../src/swap/market.js";
import { evaluate } from "../src/swap/report.js";
import { SwapStore } from "../src/swap/store.js";
import { H4, isBreakout, solUptrend, trailingExit, type Candle } from "../src/swap/strategy.js";

const T0 = 1_000 * 86_400;
const bar = (i: number, c: number): Candle => ({ t: T0 + i * H4, o: c, h: c * 1.01, l: c * 0.99, c, v: 1000 });
const flat = Array.from({ length: 130 }, (_, i) => bar(i, 1));
const breakout = [...flat, bar(130, 1.2)];
const closeOf = (c: Candle[]) => c[c.length - 1].t + H4;
const UP = Array.from({ length: 60 }, (_, i) => 100 + i);
const DOWN = [...UP].reverse();

class FakeMarket implements Market {
  series = breakout;
  sol = UP;
  price = 1.2;
  sellHaircut = 0.995;
  quoting = true;
  safe = true;
  depth = 1_000_000;
  noRoute = false;
  async pools(mints: string[]) {
    return new Map(mints.map((m) => [m, { pool: "p", liquidityUsd: this.depth }]));
  }
  async liquidity() {
    return this.depth;
  }
  async candles() {
    return this.series;
  }
  async solDailyCloses() {
    return this.sol;
  }
  async quote(input: string, _output: string, raw: bigint) {
    if (!this.quoting) return null;
    if (this.noRoute && input !== USDC) return 0n;
    const n = Number(raw) / 1e6;
    return BigInt(Math.floor((input === USDC ? n / this.price : n * this.price * this.sellHaircut) * 1e6));
  }
  async decimals() {
    return 6;
  }
  async authoritiesRevoked() {
    return this.safe;
  }
}

function setup(overrides: Partial<typeof DEFAULT_SETTINGS> = {}) {
  const market = new FakeMarket();
  const store = new SwapStore(":memory:");
  const bot = new SwapBot(market, store, { AAA: "mintA" }, { ...DEFAULT_SETTINGS, ...overrides }, () => {});
  return { market, store, bot, now: closeOf(breakout) + 60 };
}

describe("swap strategy", () => {
  it("fires only on a close above the 20-day high", () => {
    expect(isBreakout(breakout)).toBe(true);
    expect(isBreakout(flat)).toBe(false);
    expect(isBreakout(breakout.slice(-100))).toBe(false);
  });

  it("reads the SOL trend", () => {
    expect(solUptrend(UP)).toBe(true);
    expect(solUptrend(DOWN)).toBe(false);
    expect(solUptrend(UP.slice(-10))).toBe(false);
  });

  it("trails the peak and ignores candles before entry", () => {
    const entry = closeOf(breakout);
    const run = [...breakout, bar(131, 2), bar(132, 1.95)];
    expect(trailingExit(run, 1.2, entry)).toBeNull();
    expect(trailingExit([...run, bar(133, 0.9)], 1.2, entry)?.at).toBe(T0 + 134 * H4);
    expect(trailingExit(breakout, 5, closeOf(breakout))).toBeNull();
  });
});

describe("swap bot", () => {
  it("buys once, then sells on the trailing stop", async () => {
    const { market, store, bot, now } = setup();
    await bot.cycle(now);
    await bot.cycle(now + 300);
    expect(store.positions()).toHaveLength(1);
    expect(store.positions()[0].costUsd).toBeCloseTo(100.05);
    expect(store.positions()[0].chart).toMatch(/^volume 1\.0x · RSI 100 · \+20% vs 50d avg/);

    market.series = [...breakout, bar(131, 0.8)];
    market.price = 0.8;
    await bot.cycle(closeOf(market.series) + 60);
    const [p] = store.positions();
    expect(p.closedAt).not.toBeNull();
    expect(p.proceedsUsd!).toBeLessThan(p.costUsd);
    expect(bot.equity()).toBeCloseTo(1000 - p.costUsd + p.proceedsUsd!);
  });

  it("stays in USDC when SOL is down, the quote is missing, costs are high or the token is unsafe", async () => {
    for (const change of [{ sol: DOWN }, { quoting: false }, { sellHaircut: 0.9 }, { safe: false }]) {
      const { market, store, bot, now } = setup();
      Object.assign(market, change);
      await bot.cycle(now);
      expect(store.positions()).toHaveLength(0);
    }
  });

  it("does not chase a stale breakout", async () => {
    const { store, bot } = setup();
    await bot.cycle(closeOf(breakout) + 2 * 3600);
    expect(store.positions()).toHaveLength(0);
  });

  it("keeps the position when the exit has no quote, and retries", async () => {
    const { market, store, bot, now } = setup();
    await bot.cycle(now);
    market.series = [...breakout, bar(131, 0.8)];
    market.quoting = false;
    await bot.cycle(closeOf(market.series) + 60);
    expect(store.positions()[0].closedAt).toBeNull();
    market.quoting = true;
    await bot.cycle(closeOf(market.series) + 360);
    expect(store.positions()[0].closedAt).not.toBeNull();
  });

  it("halts entries after a 15% total loss until resumed", async () => {
    const { store, bot, now } = setup({ enforceHalts: true });
    store.open({ mint: "x", symbol: "X", pool: "p", openedAt: now - 10, costUsd: 200, tokensRaw: "0", decimals: 6, entryPrice: 1, legCostPct: 1, markPrice: 0, entryLiquidityUsd: 0, chart: "" });
    await bot.cycle(now);
    expect(store.positions()).toHaveLength(1);
    bot.resume();
    await bot.cycle(now + 300);
    expect(store.positions()).toHaveLength(2);
  });

  it("sells at once, between candles, when liquidity is pulled or the price collapses", async () => {
    for (const [change, reason] of [[{ depth: 500_000 }, "RUG_LIQUIDITY"], [{ price: 0.5 }, "RUG_CRASH"]] as const) {
      const { market, store, bot, now } = setup();
      await bot.cycle(now);
      Object.assign(market, change);
      await bot.cycle(now + 300);
      expect(store.positions()).toHaveLength(1);
      expect(store.positions()[0].exitReason).toBe(reason);
    }
  });

  it("books a total loss when no sell route remains, but not on a failed request", async () => {
    const { market, store, bot, now } = setup();
    await bot.cycle(now);
    market.quoting = false;
    for (let i = 1; i <= 10; i++) await bot.cycle(now + i * 300);
    expect(store.positions()[0].closedAt).toBeNull();
    market.quoting = true;
    market.noRoute = true;
    await bot.cycle(now + 3300);
    expect(bot.equity()).toBeCloseTo(1000 - store.positions()[0].costUsd);
    for (let i = 12; i <= 16; i++) await bot.cycle(now + i * 300);
    expect(store.positions()[0]).toMatchObject({ exitReason: "RUG_NO_ROUTE", proceedsUsd: 0 });
  });

  it("counts time after the last cycle as downtime", async () => {
    const { store, bot, now } = setup();
    await bot.cycle(now);
    await bot.cycle(now + 300);
    const uptime = evaluate(store.positions(), store.snapshots(), 1000, now + 90 * 86_400).at(-1)!;
    expect(uptime.pass).toBe(false);
  });

  it("reports nothing as proven on day one", async () => {
    const { store, bot, now } = setup();
    await bot.cycle(now);
    const checks = evaluate(store.positions(), store.snapshots(), 1000, now);
    expect(checks.every((c) => c.pass)).toBe(false);
  });
});
