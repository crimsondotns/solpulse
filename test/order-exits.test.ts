import { describe, expect, it } from "vitest";
import { advanceBench, createBench, paperSnipe } from "../src/lib/solpulse/engine";
import { applyBars, sellOnBars } from "../src/lib/solpulse/order-exits";
import { orderLines } from "../src/lib/solpulse/order-lines";
import type { LiveTokenSnapshot } from "../src/lib/solpulse/types";
import type { Candle } from "../src/swap/strategy";

const T0 = 1_800_000_000; // a bar begins here
const BUY = (T0 + 100) * 1000; // the order is placed inside that bar
const source = { feed: "x", chain: "bsc" as const, pool: "0x1", quote: "0x2" };
const token = {
  mint: "bsc:0xabc",
  symbol: "CAT",
  priceUsd: 1,
  marketCapUsd: 1000,
  change1mPct: 6,
  liquidityUsd: 5_000_000,
  poolAgeDays: 100,
  uniqueBuyers5m: 50,
  warmedUp: true,
  pairUrl: "",
  bars: source,
  lastTickTs: BUY,
} as LiveTokenSnapshot;
const start = { ...createBench(), feedLive: true, coinUsd: { BNB: 400 }, tokens: [token] };
const bought = paperSnipe(start, token.mint, "0x1111111111", BUY).state;
const [order] = bought.trades;

const bar = (n: number, c: number): Candle => ({ t: T0 + n * 300, o: c, h: c, l: c, c, v: 1 });
/** A quiet day before the buy, the bar of the buy, and then these closes. */
const bars = (...after: number[]) => [
  ...Array.from({ length: 300 }, (_, i) => bar(i - 300, 1 + (i % 2) * 0.001)),
  bar(0, 1),
  ...after.map((c, i) => bar(i + 1, c)),
];
const end = (n: number) => (T0 + (n + 1) * 300) * 1000;

describe("the user's own orders are sold like the bot's", () => {
  it("at a stop 30% under the entry, once the bar has finished", () => {
    const fall = bars(0.71, 0.69);
    expect(sellOnBars(order, fall, end(2) - 1)).toBe(order);
    expect(sellOnBars(order, fall, end(2))).toMatchObject({
      status: "CLOSED",
      closeReason: "Stop loss",
      closedAt: end(2),
    });
  });

  it("when the RSI is up and the price at least 6% over the entry, all of it", () => {
    expect(sellOnBars(order, bars(1.02, 1.05), end(2))).toBe(order);
    const sold = sellOnBars(order, bars(1.02, 1.05, 1.08, 1.2), end(4));
    expect(sold).toMatchObject({ closeReason: "RSI 70, took profit", remainingRatio: 0 });
    expect([sold.closedAt, sold.realizedSol]).toEqual([end(3), order.sizeSol * 1.08]);
  });

  it("after 3 days, also when nobody trades it any more", () => {
    const later = BUY + 3 * 86_400_000;
    expect(sellOnBars(order, bars(1), later - 1)).toBe(order);
    expect(sellOnBars(order, bars(1), later).closeReason).toBe("Held for 3 days");
  });

  it("not by the bar it was bought in, and not twice", () => {
    const fallen = bars();
    fallen[fallen.length - 1].c = 0.5;
    expect(sellOnBars(order, fallen, end(0))).toBe(order);
    const sold = sellOnBars(order, bars(0.5), end(1));
    expect(sellOnBars(sold, bars(0.5, 0.4), end(2))).toBe(sold);
  });

  it("says so when the bars since the buy are gone", () => {
    const late = bars(1, 1, 1).slice(-2);
    expect(sellOnBars(order, late, end(3)).closeReason).toBe("Not watched for too long");
  });

  it("starts now for an order from before, which gets its pool from the list", () => {
    const old = { ...order, sellFrom: undefined, bars: undefined };
    const now = end(5);
    const [trade] = advanceBench({ ...bought, trades: [old] }, now).trades;
    expect(trade).toMatchObject({ sellFrom: now, bars: source });
    expect(sellOnBars(trade, bars(0.5, 1, 1, 1, 1), now)).toBe(trade);
  });

  it("gives a coin that left the list its price from the bars", () => {
    const next = applyBars(bought, order.id, bars(0.9), end(1));
    expect(next.tokens[0]).toMatchObject({ priceUsd: 0.9, marketCapUsd: 900 });
    expect(applyBars(bought, order.id, bars(0.9), BUY + 1000).tokens[0].priceUsd).toBe(1);
  });

  it("shows those prices on the chart", () => {
    expect(orderLines([1], 1)).toEqual([
      { kind: "entry", label: "Entry", price: 1, far: false },
      { kind: "stop", label: "SL -30%", price: 0.7, far: false },
      { kind: "target", label: "TP +6%", price: 1.06, far: false },
    ]);
  });
});
