import { describe, expect, it } from "vitest";
import { closes, PaperStore, PaperTrader, read, stats, type Reading, type Sample } from "../src/swap/paper5m.js";
import { USDC } from "../src/swap/market.js";

const sample = (t: number, usdPrice: number): Sample => ({ t, usdPrice, liquidity: 50_000, buyVolume: 1, sellVolume: 1 });
/** One sample per 5-minute bar. */
const series = (prices: number[]) => prices.map((p, i) => sample(i * 300 + 240, p));

describe("5m paper trader", () => {
  it("builds bar closes, fills short gaps and restarts after long ones", () => {
    const s = [sample(60, 1), sample(240, 2), sample(900, 3)];
    expect(closes(s, 1200)).toEqual([2, 2, 2, 3]);
    expect(closes(s, 1500)).toEqual([]); // the bar being judged has no price of its own
    expect(closes([sample(0, 1), sample(1500, 4)], 1800)).toEqual([4]);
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

  it("buys with random controls, never doubles an open coin, and sells at the target", async () => {
    let value = 99_000_000n;
    const market = { quote: async (input: string) => (input === USDC ? 1_000n : value) };
    const store = new PaperStore(":memory:");
    const trader = new PaperTrader(market, store, () => {}, () => 0);
    const reading = (mint: string, signal: boolean): Reading => ({ mint, symbol: mint, source: "trending", bars: 120, rsi: 31, change1hPct: 2, up: true, signal });
    const readings = [reading("a", true), reading("b", false), reading("c", false), reading("d", false)];

    await trader.enter(readings, 300, 310);
    await trader.enter(readings, 600, 610);
    expect(store.trades().map((t) => `${t.grp} ${t.mint}`).sort()).toEqual(["RANDOM b", "RANDOM c", "RULE a"]);

    await trader.poll(650);
    expect(stats(store.trades(), "RULE")).toMatchObject({ closed: 0, open: 1 }); // the spread alone is not a stop

    value = 140_000_000n;
    await trader.poll(700);
    expect(stats(store.trades(), "RULE")).toMatchObject({ closed: 1, wins: 1, open: 0 });
    expect(stats(store.trades(), "RULE").mean).toBeCloseTo(39.9);
    expect(stats(store.trades(), "RULE").late).toBe(0);
    store.shutdown();
  });

  it("records a signal it could not buy, and never counts an unanswered quote against a coin", async () => {
    let answer: bigint | null = null;
    const market = { quote: async (input: string) => (input === USDC && answer !== null ? 1_000n : answer) };
    const store = new PaperStore(":memory:");
    const trader = new PaperTrader(market, store, () => {});
    const reading: Reading = { mint: "a", symbol: "a", source: "picked", bars: 120, rsi: 31, change1hPct: 2, up: true, signal: true };
    await trader.enter([reading], 300, 310);
    expect(store.trades()[0].status).toBe("missed");

    answer = 99_000_000n;
    await trader.enter([reading], 600, 610);
    answer = null;
    for (let i = 0; i < 40; i++) await trader.poll(700 + i * 60);
    expect(store.trades()[0]).toMatchObject({ status: "open", strikes: 0 });

    answer = 50_000_000n; // first real quote after a long silence
    await trader.poll(4000);
    expect(store.trades()[0]).toMatchObject({ status: "loss", late: 1 });
    store.shutdown();
  });
});
