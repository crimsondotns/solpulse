import { describe, expect, it } from "vitest";
import type { Market } from "../src/swap/market.js";
import { detect, SignalStore, SignalTracker, stats, verdict, CONTROLS_PER_A, HOLD_SEC, type Signal } from "../src/swap/signals.js";
import { H4, type Candle } from "../src/swap/strategy.js";

const START = 1_000 * H4;
const bar = (i: number, c: number, v = 5_000): Candle => ({ t: START + i * H4, o: c, h: c * 1.01, l: c * 0.99, c, v });
const flat = (n: number) => Array.from({ length: n }, (_, i) => bar(i, 1));
const quietThenJump = () => [...flat(60), bar(60, 1.2)];
const NOW = START + 61 * H4 + 300;

describe("frozen rules", () => {
  it("fires A on a quiet base followed by a jump, and not on the base alone", () => {
    expect(detect(quietThenJump())).toMatchObject({ eligible: true, a: true, b: false });
    expect(detect(flat(61))).toMatchObject({ eligible: true, a: false });
  });

  it("fires B on a 24h bounce far below the old high", () => {
    const k = [...Array.from({ length: 30 }, (_, i) => bar(i, 5)), ...Array.from({ length: 30 }, (_, i) => bar(30 + i, 1)), bar(60, 1.3)];
    expect(detect(k).b).toBe(true);
  });

  it("ignores thin, short or gappy history", () => {
    expect(detect(quietThenJump().map((k) => ({ ...k, v: 10 }))).eligible).toBe(false);
    expect(detect(quietThenJump().slice(1)).eligible).toBe(false);
    const gappy = quietThenJump().map((k, i) => ({ ...k, t: START + i * H4 * 2 }));
    expect(detect(gappy).eligible).toBe(false);
  });
});

/** Buys 1 token per USDC raw unit; sells at `price` times that. */
function market(price: { value: number | "noroute" | "down" }, candles: Record<string, Candle[]>): Market {
  return {
    candles: async (mint) => candles[mint] ?? null,
    quote: async (input, _output, amount) => {
      if (price.value === "down") return null;
      if (input.startsWith("EPj")) return amount; // USDC in
      return price.value === "noroute" ? 0n : BigInt(Math.round(Number(amount) * price.value));
    },
    pools: async () => new Map(),
    liquidity: async () => null,
    solDailyCloses: async () => null,
    decimals: async () => 6,
    authoritiesRevoked: async () => true,
  };
}

function setup(price: { value: number | "noroute" | "down" }) {
  const store = new SignalStore(":memory:");
  const candles: Record<string, Candle[]> = { hot: quietThenJump() };
  store.see({ mint: "hot", symbol: "HOT", pool: "p", liquidityUsd: 100_000 }, START);
  for (let i = 0; i < 8; i++) {
    candles[`calm${i}`] = flat(61);
    store.see({ mint: `calm${i}`, symbol: `CALM${i}`, pool: "p", liquidityUsd: 90_000 }, START);
    store.scanned(`calm${i}`, START + 60 * H4, true);
  }
  return { store, tracker: new SignalTracker(market(price, candles), store, () => {}, () => 0) };
}

const scanAll = async (tracker: SignalTracker, now: number) => {
  const skip = new Set<string>();
  while (await tracker.scanNext(now, skip)) {
    /* one coin per call */
  }
};

describe("tracker", () => {
  it("logs A once with same-moment controls", async () => {
    const { store, tracker } = setup({ value: 0.99 });
    await scanAll(tracker, NOW);
    await scanAll(tracker, NOW);
    expect(store.signals().filter((s) => s.grp === "A").map((s) => s.symbol)).toEqual(["HOT"]);
    expect(store.signals().filter((s) => s.grp === "C")).toHaveLength(CONTROLS_PER_A);
  });

  it("does not log a bar that closed before the coin was first seen", async () => {
    const { store, tracker } = setup({ value: 0.99 });
    const late = new SignalStore(":memory:");
    late.see({ mint: "hot", symbol: "HOT", pool: "p", liquidityUsd: 1 }, NOW);
    await scanAll(new SignalTracker(market({ value: 1 }, { hot: quietThenJump() }), late, () => {}), NOW);
    expect(late.signals()).toHaveLength(0);
    expect(store.signals()).toHaveLength(0);
    expect(tracker).toBeDefined();
  });

  it("retries, not records, when Jupiter cannot be asked", async () => {
    const price: { value: number | "down" } = { value: "down" };
    const { store, tracker } = setup(price);
    await scanAll(tracker, NOW);
    expect(store.signals()).toHaveLength(0);
    price.value = 0.99;
    await scanAll(tracker, NOW);
    expect(store.signals().some((s) => s.grp === "A")).toBe(true);
  });

  it.each([
    [1.4, "win"],
    [0.8, "loss"],
  ] as const)("closes at a sell quote of %s as %s", async (value, status) => {
    const price = { value: 0.99 as number };
    const { store, tracker } = setup(price);
    await scanAll(tracker, NOW);
    price.value = value;
    await tracker.poll(NOW + 600);
    expect(store.signals().every((s) => s.status === status)).toBe(true);
  });

  it("counts a lost sell route as -100% only after repeated answers, and times out at 7 days", async () => {
    const price: { value: number | "noroute" | "down" } = { value: 0.99 };
    const { store, tracker } = setup(price);
    await scanAll(tracker, NOW);
    price.value = "down";
    await tracker.poll(NOW + HOLD_SEC + 1);
    expect(store.signals().every((s) => s.status === "open")).toBe(true);
    price.value = "noroute";
    for (let i = 0; i < 5; i++) await tracker.poll(NOW + 600 + i);
    expect(store.signals().every((s) => s.status === "open")).toBe(true);
    await tracker.poll(NOW + 900);
    expect(store.signals().every((s) => s.status === "rug" && s.pnlPct === -100)).toBe(true);
    expect(stats(store.signals(), "A").losses).toBe(1);
  });
});

describe("verdict", () => {
  const signals = (n: number, pnlPct: (i: number) => number) =>
    Array.from({ length: n }, (_, i) => ({ grp: "A", mint: `m${i % 40}`, barT: i * 86_400, status: pnlPct(i) > 0 ? "win" : "loss", pnlPct: pnlPct(i) }) as Signal);
  let seed = 1;
  const random = () => (seed = (seed * 48_271) % 2_147_483_647) / 2_147_483_647;

  it("needs 100 before it decides", () => {
    expect(verdict(signals(29, () => 10), random).state).toBe("collecting");
    expect(verdict(signals(99, () => 10), random).state).toBe("early");
    expect(verdict(signals(100, () => 10), random).state).toBe("passed");
  });

  it("fails a rule that is only slightly positive on noisy trades", () => {
    expect(verdict(signals(100, (i) => (i % 5 < 2 ? 28 : -17)), random).state).toBe("failed");
  });
});
