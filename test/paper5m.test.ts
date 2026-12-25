import { describe, expect, it } from "vitest";
import {
  book,
  closes,
  DROP_BARS,
  NO_ROUTE_STRIKES,
  ofAge,
  PaperStore,
  PaperTrader,
  read,
  scores,
  stats,
  type Reading,
  type Sample,
  type Trade,
} from "../src/swap/paper5m.js";
import type { Quoter } from "../src/swap/quoter.js";
import { withWarmup } from "../src/swap/warmup.js";

const sample = (t: number, usdPrice: number): Sample => ({ t, usdPrice, liquidity: 50_000, buyVolume: 1, sellVolume: 1 });
/** One sample per 5-minute bar. */
const series = (prices: number[]) => prices.map((p, i) => sample(i * 300 + 240, p));

const reading = (mint: string, more: Partial<Reading> = {}): Reading => ({
  mint,
  symbol: mint,
  source: "trending",
  bars: 120,
  rsi: 31,
  change1hPct: 2,
  up: false,
  signal: false,
  change4hPct: 0,
  liquidity: 200_000,
  volume24h: 200_000,
  dropPool: false,
  dropSignal: false,
  ...more,
});
const rsiCoin = (mint: string, signal = false) => reading(mint, { up: true, signal });
const dropCoin = (mint: string, dropSignal = false) => reading(mint, { dropPool: true, dropSignal });

/** Buys always give 1000 tokens. `value` is what they sell for, in micro-dollars. */
const quoter = (value: (mint: string) => bigint | null, feeUsd = 0.05): Quoter => ({
  buy: async (mint) => (value(mint) === null ? null : { out: 1_000n, feeUsd }),
  sell: async (mint) => {
    const out = value(mint);
    return out === null ? null : { out, feeUsd };
  },
});
const bought = (store: PaperStore) => store.trades().map((t) => `${t.grp} ${t.mint} ${t.status}`).sort();

describe("5m paper trader", () => {
  it("builds bar closes, fills short gaps and restarts after long ones", () => {
    const s = [sample(60, 1), sample(240, 2), sample(900, 3)];
    expect(closes(s, 1200)).toEqual([2, 2, 2, 3]);
    expect(closes(s, 1500)).toEqual([]); // the bar being judged has no price of its own
    expect(closes([sample(0, 1), sample(1500, 4)], 1800)).toEqual([4]);
    expect(closes(series([10, 100_000, 10, 8]), 1200)).toEqual([10, 10, 10, 8]); // one broken price
    expect(closes(series([10, 17, 17]), 900)).toEqual([10, 17, 17]);
  });

  it("signals only when RSI crosses back above 30 while the hour is still up", () => {
    // A long slide, a crash, a flat hour, then one bar back up.
    const slide = Array.from({ length: 100 }, (_, i) => 300 - i);
    const before = [...slide, 150, ...Array.from({ length: 11 }, () => 150)];
    const at = (prices: number[]) => read("m", "M", "trending", series(prices), prices.length * 300);
    expect(at(before).rsi).toBeLessThan(30);
    expect(at([...before, 200])).toMatchObject({ up: true, signal: true });
    expect(at([...before, 200, 201]).signal).toBe(false); // already crossed
    expect(at([...before, 151]).up).toBe(false); // up less than 1% over the hour
    expect(at(slide.slice(0, 99))).toMatchObject({ rsi: null, up: false, signal: false });
  });

  it("only lets coins at least 3 days old be bought", () => {
    const all = reading("a", { up: true, signal: true, dropPool: true, dropSignal: true });
    const no = { up: false, signal: false, dropPool: false, dropSignal: false };
    const now = 1_000_000;
    expect(ofAge(all, now - 3 * 86_400, now)).toMatchObject({ signal: true, dropSignal: true, ageDays: 3 });
    expect(ofAge(all, now - 2.9 * 86_400, now)).toMatchObject(no);
    expect(ofAge(all, undefined, now)).toMatchObject({ ...no, ageDays: null });
  });

  it("buys with random controls, never doubles an open coin, and sells at the target", async () => {
    let value = 99_000_000n;
    const store = new PaperStore(":memory:");
    const trader = new PaperTrader(quoter(() => value), store, () => {}, () => 0);
    const readings = [rsiCoin("a", true), rsiCoin("b"), rsiCoin("c"), rsiCoin("d")];

    await trader.enter(readings, 300, 310);
    await trader.enter(readings, 600, 610);
    expect(bought(store)).toEqual(["RANDOM b open", "RANDOM c open", "RULE a open"]);

    await trader.poll(650);
    expect(stats(store.trades(), "RULE")).toMatchObject({ closed: 0, open: 1 }); // the spread alone is not a stop

    value = 140_000_000n;
    await trader.poll(700);
    expect(stats(store.trades(), "RULE")).toMatchObject({ closed: 1, wins: 1, open: 0, late: 0 });
    expect(stats(store.trades(), "RULE").mean).toBeCloseTo(39.9);
    store.shutdown();
  });

  it("records a signal it could not buy, and never counts an unanswered quote against a coin", async () => {
    let answer: bigint | null = null;
    const store = new PaperStore(":memory:");
    const trader = new PaperTrader(quoter(() => answer), store, () => {});
    await trader.enter([rsiCoin("a", true)], 300, 310);
    expect(store.trades()[0].status).toBe("missed");

    answer = 99_000_000n;
    await trader.enter([rsiCoin("a", true)], 600, 610);
    answer = null;
    for (let i = 0; i < 40; i++) await trader.poll(700 + i * 60);
    expect(store.trades()[0]).toMatchObject({ status: "open", strikes: 0 });

    answer = 50_000_000n; // first real quote after a long silence
    await trader.poll(4000);
    expect(store.trades()[0]).toMatchObject({ status: "loss", late: 1 });
    store.shutdown();
  });

  it("calls it a rug only after half an hour of answers that say it cannot be sold", async () => {
    let answer = 99_000_000n;
    const store = new PaperStore(":memory:");
    const trader = new PaperTrader(quoter(() => answer), store, () => {});
    await trader.enter([dropCoin("a", true)], 300, 310);
    answer = 0n;
    for (let i = 1; i < NO_ROUTE_STRIKES; i++) await trader.poll(310 + i * 60);
    expect(store.trades()[0].status).toBe("open");
    await trader.poll(310 + NO_ROUTE_STRIKES * 60);
    expect(store.trades()[0]).toMatchObject({ status: "rug", pnlPct: -100 });
    store.shutdown();
  });
});

describe("16% drop rule", () => {
  const flat = Array.from({ length: DROP_BARS }, () => 100);
  const at = (prices: number[], last: Partial<Sample> = {}) => {
    const samples = series(prices).map((s) => ({ ...s, liquidity: 100_000, volume24h: 50_000, ...last }));
    return read("m", "M", "trending", samples, prices.length * 300);
  };

  it("fires at 16% below 4 hours ago, on a coin that is big and active enough", () => {
    expect(at([...flat, 84])).toMatchObject({ dropPool: true, dropSignal: true });
    expect(at([...flat, 84.1])).toMatchObject({ dropPool: true, dropSignal: false });
    expect(at([...flat.slice(1), 84])).toMatchObject({ change4hPct: null, dropPool: false, dropSignal: false });
    expect(at([...flat, 84], { liquidity: 99_999 }).dropSignal).toBe(false);
    expect(at([...flat, 84], { volume24h: 49_999 }).dropSignal).toBe(false);
    expect(at([...flat, 84], { volume24h: null }).dropSignal).toBe(false);
  });

  it("counts EVM trades, which come without a volume for each side", () => {
    const noSides = { buyVolume: null, sellVolume: null };
    expect(at([...flat, 84], { ...noSides, numBuys: 1, numSells: 0 }).dropSignal).toBe(true);
    expect(at([...flat, 84], { ...noSides, numBuys: 0, numSells: 0 }).dropSignal).toBe(false);
  });

  it("sells at 20% either way", async () => {
    for (const [value, status] of [[119_000_000n, "open"], [121_000_000n, "win"], [81_000_000n, "open"], [79_000_000n, "loss"]] as const) {
      let now = 100_000_000n;
      const store = new PaperStore(":memory:");
      const trader = new PaperTrader(quoter(() => now), store, () => {});
      await trader.enter([dropCoin("a", true)], 300, 310);
      now = value;
      await trader.poll(400);
      expect(store.trades()[0].status).toBe(status);
      store.shutdown();
    }
  });

  it("skips a coin that costs over 3% to buy and sell, and notes it once a day", async () => {
    const store = new PaperStore(":memory:");
    const trader = new PaperTrader(quoter(() => 97_000_000n), store, () => {}); // 3% and the fees
    await trader.enter([dropCoin("a", true), rsiCoin("b", true)], 300, 310);
    await trader.enter([dropCoin("a", true)], 600, 610);
    expect(bought(store)).toEqual(["DROP a costly", "RULE b open"]); // the older rule has no limit
    await trader.enter([dropCoin("a", true)], 90_000, 90_010);
    expect(stats(store.trades(), "DROP")).toMatchObject({ open: 0, closed: 0, missed: 2 });
    store.shutdown();
  });

  it("compares a coin only with coins of its own chain, and tries others when one cannot be bought", async () => {
    const store = new PaperStore(":memory:");
    const value = (mint: string) => (mint === "bsc:0x1" ? 90_000_000n : 99_000_000n);
    const trader = new PaperTrader(quoter(value), store, () => {}, () => 0);
    const others = ["sol1", "base:0x1", "bsc:0x1", "bsc:0x2", "bsc:0x3"].map((mint) => dropCoin(mint));
    await trader.enter([dropCoin("bsc:0xa", true), ...others], 300, 310);
    expect(bought(store)).toEqual(["DROP bsc:0xa open", "DROP_RANDOM bsc:0x2 open", "DROP_RANDOM bsc:0x3 open"]);
    const { chains } = scores(store.trades());
    expect(chains.find((c) => c.chain === "bsc")).toMatchObject({ rule: { open: 1 }, random: { open: 2 } });
    expect(chains.find((c) => c.chain === "solana")).toMatchObject({ rule: { open: 0 }, random: { open: 0 } });
    store.shutdown();
  });

  it("puts at most 3 coins of one bar and 10 in all into the example portfolio", async () => {
    const store = new PaperStore(":memory:");
    const trader = new PaperTrader(quoter(() => 99_000_000n), store, () => {});
    for (let bar = 1; bar <= 5; bar++)
      await trader.enter(["a", "b", "c", "d"].map((x) => dropCoin(x + bar, true)), bar * 300, bar * 300 + 10);
    const trades = store.trades();
    expect(stats(trades, "DROP").open).toBe(20);
    expect(trades.filter((t) => t.book && t.barT === 300)).toHaveLength(3);
    expect(trades.filter((t) => t.book)).toHaveLength(10);
    store.shutdown();
  });

  it("puts a tenth of the money in each trade of the example portfolio", () => {
    const trade = (id: number, loggedAt: number, closedAt: number | null, pnlPct: number | null) =>
      ({ id, loggedAt, closedAt, pnlPct, book: 1 }) as Trade;
    const result = book([trade(1, 0, 10, 20), trade(2, 0, 20, -20), trade(3, 30, null, null)]);
    expect(result.closed).toBe(2);
    expect(result.resultPct).toBeCloseTo(0);
    expect(result.worstFallPct).toBeCloseTo((1 / 1.02 - 1) * 100);
    expect(book([])).toEqual({ closed: 0, resultPct: 0, worstFallPct: 0 });
  });
});

describe("warm-up from past candles", () => {
  const candle = (bar: number, c: number) => ({ t: bar * 300, o: c, h: c, l: c, c, v: 1 });
  const candles = Array.from({ length: 120 }, (_, bar) => candle(bar, 100));
  const recorded = Array.from({ length: 20 }, (_, i) => sample((100 + i) * 300 + 240, 101));
  const barEnd = 120 * 300;

  it("fills only the older bars, at the recorder's price level", () => {
    const { samples, warmBars } = withWarmup(recorded, candles, barEnd);
    expect(warmBars).toBe(100);
    const bars = closes(samples, barEnd);
    expect(bars).toHaveLength(120);
    expect(bars[0]).toBeCloseTo(101); // scaled by 1.01
  });

  it("never fills the last 13 bars", () => {
    const short = recorded.slice(-7); // the recorder was off just before these
    expect(withWarmup(short, candles, barEnd).warmBars).toBe(120 - 13);
    expect(closes(withWarmup(short, candles, barEnd).samples, barEnd)).toHaveLength(7);
  });

  it("leaves a coin alone when the two sources disagree", () => {
    const off = recorded.map((s) => ({ ...s, usdPrice: 110 }));
    expect(withWarmup(off, candles, barEnd).warmBars).toBe(0);
    const noisy = recorded.map((s, i) => ({ ...s, usdPrice: i % 2 ? 98 : 102 }));
    expect(withWarmup(noisy, candles, barEnd).warmBars).toBe(0);
    expect(withWarmup(recorded.slice(0, 5), candles, barEnd).warmBars).toBe(0);
  });
});
