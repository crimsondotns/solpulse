import { describe, expect, it } from "vitest";
import { isBarSource } from "../src/lib/solpulse/bar-source.js";
import { entryOf } from "../src/lib/solpulse/entry.js";

const T0 = 300_000;
const bar = (i: number, c: number, more = {}) => ({
  t: T0 + i * 300,
  o: c,
  h: c * 1.001,
  l: c * 0.999,
  c,
  v: 1000,
  ...more,
});
const coin = { mint: "m", symbol: "M", ageDays: 9, liquidity: 500_000 };

describe("the buy point on a coin's page", () => {
  const flat = Array.from({ length: 900 }, (_, i) => bar(i, 100 + (i % 2)));
  const crash = bar(900, 86, { o: 100, h: 100, l: 80 });
  const now = T0 + 901 * 300 + 20; // 20 seconds into bar 901

  it("is 1.15 under the high of the last 6 finished bars, whatever the open one does", () => {
    const e = entryOf(coin, [...flat, bar(900, 100), bar(901, 100, { h: 500 })], now)!;
    expect(e.buyAt).toBeCloseTo((101 * 1.001) / 1.15);
    expect(e.passed).toBeLessThan(e.total);
  });

  it("says the same as the rule once a bar has crashed and closed", () => {
    const e = entryOf(coin, [...flat, crash], now)!;
    expect([e.passed, e.total]).toEqual([10, 10]);
    expect(entryOf({ ...coin, mint: "base:0xaa" }, [...flat, crash], now)!.passed).toBe(9);
    // Not while that bar is still open.
    expect(entryOf(coin, [...flat, crash], now - 60)!.passed).toBeLessThan(10);
  });

  it("has none before there are enough bars", () => {
    expect(entryOf(coin, [], now)).toBe(null);
  });
});

it("asks only for plain pool names and addresses", () => {
  const ok = {
    feed: "uniswap-v3",
    chain: "base",
    pool: `0x${"a".repeat(40)}`,
    quote: `0x${"b".repeat(40)}`,
  };
  expect(isBarSource(ok)).toBe(true);
  expect(isBarSource({ ...ok, feed: "../x" })).toBe(false);
  expect(isBarSource({ ...ok, pool: `${ok.pool}?a=1` })).toBe(false);
  expect(isBarSource({ ...ok, chain: "constructor" })).toBe(false);
  expect(isBarSource(null)).toBe(false);
});
