import { afterEach, describe, expect, it, vi } from "vitest";
import { httpClient } from "../src/sources/http.js";
import { BarFeed, decodeBars, tidy } from "../src/swap/bars.js";
import { book, PaperStore, PaperTrader, progress, stats, type Trade } from "../src/swap/paper5m.js";
import type { Quoter } from "../src/swap/quoter.js";
import { chart, exit, read, rsi, type Coin, type Reading } from "../src/swap/rule.js";
import type { Candle } from "../src/swap/strategy.js";

const DAY = 86_400;
const bar = (n: number, c: number, more: Partial<Candle> = {}): Candle => ({
  t: n * 300,
  o: c,
  h: c,
  l: c,
  c,
  v: 1_000,
  ...more,
});
const coin = (mint: string, more: Partial<Coin> = {}): Coin => ({
  mint,
  symbol: mint,
  source: "trending",
  unsure: false,
  ageDays: 30,
  liquidity: 200_000,
  ...more,
});

describe("the 5-minute rule", () => {
  // Three and a half quiet days, a slide, then a bar that falls 17% and closes off its low.
  const quiet = Array.from({ length: 1000 }, (_, i) => bar(i, i % 2 ? 100 : 101));
  const slide = [98, 96, 94, 92].map((c, i) => bar(1000 + i, c));
  const flush = bar(1004, 88, { o: 92, h: 92, l: 84 });
  const fall = [...quiet, ...slide, flush];
  const at = (bars: Candle[], more: Partial<Coin> = {}) =>
    read(coin("a", more), bars, bars[bars.length - 1].t + 300);

  it("buys a fall of 13% that closed off its low, on a coin that is still alive", () => {
    const r = at(fall);
    expect(r).toMatchObject({ traded: true, pool: true, signal: true });
    expect(r.fallPct).toBeCloseTo((84 / 101 - 1) * 100);
    expect(r.reboundPct).toBeCloseTo(50);
    expect(r.rsi7).toBeLessThan(25);
    expect(r.change3dPct).toBeCloseTo((88 / 101 - 1) * 100);
    expect(r.volume24h).toBe(288_000);
  });

  it("needs every part of the fall", () => {
    const last = (more: Partial<Candle>) => at([...fall.slice(0, -1), { ...flush, ...more }]);
    expect(last({ l: 101 / 1.15 + 0.1, c: 90 }).signal).toBe(false); // not far enough
    expect(last({ c: 86 }).signal).toBe(false); // closed in the bottom 30% of the bar
    expect(last({ h: 130, c: 110 })).toMatchObject({ pool: true, signal: false }); // RSI too high
    expect(last({ l: 88, h: 88, o: 88 }).reboundPct).toBe(0); // a bar with one price
  });

  it("leaves out coins that are too young, thin, quiet or half dead", () => {
    const no = { pool: false, signal: false };
    expect(at(fall, { ageDays: 2.9 })).toMatchObject(no);
    expect(at(fall, { ageDays: null })).toMatchObject(no);
    expect(at(fall, { liquidity: 99_999 })).toMatchObject(no);
    expect(at(fall, { liquidity: null })).toMatchObject(no);
    expect(at(fall.map((b) => ({ ...b, v: 170 })))).toMatchObject(no); // $49k in 24 h
    expect(at(fall.map((b, i) => (i < 200 ? bar(i, 180) : b)))).toMatchObject(no); // lost half
    expect(at(fall.filter((_, i) => i % 3 || i > 900))).toMatchObject(no); // a third empty
    expect(at(fall.slice(-700))).toMatchObject({ ...no, change3dPct: null }); // no price 3 days ago
  });

  it("does not act on a bar in which nobody traded", () => {
    const r = read(coin("a"), fall, flush.t + 600);
    expect(r).toMatchObject({ traded: false, pool: false, signal: false });
  });

  it("sells on the stop, on RSI with a profit, or after 3 days", () => {
    expect(exit(-29.9, 80, 0)).toBe(null);
    expect(exit(-30, null, 0)).toBe("stop");
    expect(exit(6, 70, 0)).toBe("rsi");
    expect(exit(5.9, 90, 0)).toBe(null);
    expect(exit(50, 69.9, 0)).toBe(null);
    expect(exit(50, null, 3 * DAY - 1)).toBe(null); // nobody traded in the bar
    expect(exit(50, null, 3 * DAY)).toBe("time");
  });

  it("draws the RSI the rule is waiting for", () => {
    const closes = fall.map((b) => b.c);
    const waiting = chart(at(fall), fall, null);
    expect(waiting.candles).toHaveLength(60);
    expect(waiting.buyAt).toBeCloseTo(101 / 1.15);
    expect(waiting.rsiLine.at(-1)).toBe(rsi(closes, 7).at(-1));
    expect(chart(at(fall), fall, 88).rsiLine.at(-1)).toBe(rsi(closes, 14).at(-1));
  });
});

describe("bars from the chart feed", () => {
  // Three real bars of $WIF, 25 December 2026.
  const answer = Buffer.from(
    "CjEuMC4wAgYAAPi4zSp6QhAwLjAwMTkyNwIMMC4xMjA1EDAuMDAxOTM3AgwwLjEyMDgQMC4wMDE5MzcCDDAuMTIwOBAwLjAwMTkzNwIMMC4xMjA4AggwLjYyAAAAfU/0vEEAAAB9T/S8QQAANgLOKnpCEDAuMDAxOTM3AgwwLjEyMDgQMC4wMDE5MzUCDDAuMTIwNRAwLjAwMTkyNQIMMC4xMTk3EDAuMDAxOTI1AgwwLjExOTcCDDI3NTguMgAAALdT9LxBAAAAt1P0vEEAAPDdzip6QhAwLjAwMTkyNQIMMC4xMTk3EDAuMDAxOTI4AggwLjEyEDAuMDAxOTI4AggwLjEyEDAuMDAxOTI4AggwLjEyAgwxMTEuNDIAAAARY/S8QQAAABFj9LxB",
    "base64",
  );

  it("reads dollar prices and volume", () => {
    expect(decodeBars(answer)).toEqual([
      { t: 1798196400, o: 0.1205, h: 0.1208, l: 0.1205, c: 0.1208, v: 0.62 },
      { t: 1798196700, o: 0.1208, h: 0.1208, l: 0.1197, c: 0.1197, v: 2758.2 },
      { t: 1798197600, o: 0.1197, h: 0.12, l: 0.1197, c: 0.12, v: 111.42 },
    ]);
    expect(() => decodeBars(Buffer.from("\n2.0.0\0"))).toThrow("version 2.0.0");
  });

  it("removes a broken price and a wick far outside the bar", () => {
    const list = [bar(0, 10), bar(1, 100), bar(2, 10), bar(3, 10, { h: 90, l: 1 }), bar(4, 17)];
    const clean = tidy(list);
    expect(clean[1]).toMatchObject({ c: 10 });
    expect(clean[3]).toMatchObject({ h: 16, l: 6 });
    expect(clean[4].c).toBe(17); // a real rise stays
  });

  describe("kept up to date", () => {
    afterEach(() => vi.restoreAllMocks());

    /** Bars in the feed's own format, with the block numbers left at zero. */
    const encode = (bars: Candle[]) => {
      const text = (s: string) => Buffer.concat([Buffer.from([s.length * 2]), Buffer.from(s)]);
      const some = (n: number) => Buffer.concat([Buffer.from([2]), text(String(n))]);
      const time = (t: number) => {
        const b = Buffer.alloc(8);
        b.writeDoubleLE(t * 1000);
        return b;
      };
      const size = bars.length * 2;
      const count = size < 128 ? [size] : [(size & 127) | 128, size >> 7];
      const rows = bars.flatMap((b) => [
        time(b.t),
        ...[b.o, b.h, b.l, b.c].flatMap((p) => [text("1"), some(p)]),
        some(b.v),
        Buffer.alloc(16),
      ]);
      return Buffer.concat([text("1.0.0"), Buffer.from([2, ...count]), ...rows]);
    };
    const pool = (dexId: string, pairAddress: string, usd: number) => ({
      dexId,
      pairAddress,
      baseToken: { address: "mint" },
      quoteToken: { address: "sol" },
      liquidity: { usd },
    });
    const list = (pools: ReturnType<typeof pool>[]) =>
      vi.spyOn(httpClient, "fetchJson").mockResolvedValue({ ok: true, status: 200, data: pools });
    const long = Array.from({ length: 300 }, (_, i) => bar(i, 100 + (i % 5)));

    it("reads the deepest pool in full once, then only the newest bars", async () => {
      list([pool("pumpswap", "thin", 1), pool("raydium", "deep", 9), pool("other", "x", 99)]);
      let known = long.slice(0, 251); // the last one is not finished yet
      const asked: string[] = [];
      vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
        const [, name, count] = String(url).match(/v3\/(\w+\/bars\/solana\/\w+).*cb=(\d+)/)!;
        asked.push(`${name} ${count}`);
        return new Response(
          encode(name === "raydium/bars/solana/deep" ? known.slice(-Number(count)) : []),
        );
      });
      const feed = new BarFeed();
      expect(await feed.read("mint", 250 * 300)).toEqual(long.slice(0, 250));

      known = long.slice(0, 254);
      expect(await feed.read("mint", 253 * 300)).toEqual(long.slice(0, 253));
      expect(asked).toEqual([
        "solamm/bars/solana/deep 1000",
        "raydium/bars/solana/deep 1000",
        "raydium/bars/solana/deep 6",
      ]);
    });

    it("tells a coin without a chart from a feed that does not answer", async () => {
      list([pool("orca", "p", 1)]);
      const get = vi.spyOn(globalThis, "fetch");
      get.mockImplementation(async () => new Response("", { status: 503 }));
      const feed = new BarFeed();
      expect(await feed.read("mint", 300)).toBe(null);
      expect(feed.problem).toContain("503");

      get.mockImplementation(async () => new Response(encode([])));
      expect(await feed.read("mint", 600)).toEqual([]);
      const calls = get.mock.calls.length;
      expect(await feed.read("mint", 900)).toEqual([]); // not looked for again on every bar
      expect(get.mock.calls.length).toBe(calls);
    });
  });
});

const reading = (mint: string, more: Partial<Reading> = {}): Reading => ({
  ...coin(mint),
  traded: true,
  price: 1,
  fallPct: 0,
  reboundPct: 50,
  rsi7: 50,
  rsi14: 50,
  change3dPct: 0,
  emptyPct: 0,
  volume24h: 200_000,
  pool: true,
  signal: false,
  ...more,
});
const signal = (mint: string) => reading(mint, { signal: true });

/** Buys always give 1000 tokens. `value` is what they sell for, in micro-dollars. */
const quoter = (value: (mint: string) => bigint | null, feeUsd = 0.05): Quoter => ({
  buy: async (mint) => (value(mint) === null ? null : { out: 1_000n, feeUsd }),
  sell: async (mint) => {
    const out = value(mint);
    return out === null ? null : { out, feeUsd };
  },
});
/** `clock` is moved by hand: `at(620)` is 20 seconds after the bar that ended at 600. */
const setup = (value: (mint: string) => bigint | null, random?: () => number) => {
  const store = new PaperStore(":memory:");
  let now = 310;
  const trader = new PaperTrader(
    quoter(value),
    store,
    () => {},
    () => now,
    random,
  );
  return { store, trader, at: (t: number) => void (now = t) };
};
const list = (store: PaperStore) =>
  store
    .trades()
    .map((t) => `${t.grp} ${t.mint} ${t.status}`)
    .sort();
/** RSI 14 of coin "a" on a bar that has just ended. */
const ended = (rsi14: number | null) => new Map([["a", rsi14]]);

describe("5m paper trader", () => {
  it("buys the signals, then two random coins for each that did not signal", async () => {
    const { store, trader } = setup(
      (mint) => (mint === "b" ? 90_000_000n : 99_000_000n), // b costs 10% to buy and sell
      () => 0,
    );
    const thin = reading("t", { pool: false });
    const readings = [signal("a"), reading("b"), thin, reading("c"), reading("d"), reading("e")];
    await trader.enter(readings, 300);
    expect(list(store)).toEqual(["RULE a open"]);
    await trader.compare(readings, 300);
    await trader.compare(readings, 300); // asking twice changes nothing
    expect(list(store)).toEqual(["RANDOM c open", "RANDOM d open", "RULE a open"]);
    expect(store.trades().at(-1)).toMatchObject({ price: 1, ageDays: 30, barT: 300 });

    await trader.enter(readings, 600); // still held
    await trader.compare(readings, 600);
    expect(store.trades()).toHaveLength(3);
  });

  it("never takes a coin that signalled as a random one", async () => {
    const { store, trader } = setup(() => 99_000_000n);
    const readings = [signal("a"), signal("s"), reading("b")];
    await trader.enter(readings, 300);
    await trader.compare(readings, 300);
    expect(list(store)).toEqual(["RANDOM b open", "RULE a open", "RULE s open"]);
  });

  it("sells once a bar, on RSI 70 with a profit, and records what really came back", async () => {
    let value = 99_000_000n;
    const { store, trader, at } = setup(() => value);
    await trader.enter([signal("a")], 300);
    await trader.judge(300, ended(90)); // the bar it was bought on is not judged
    expect(store.trades()[0]).toMatchObject({ judgedBar: 300, status: "open" });

    value = 104_000_000n; // the price is up 5.05%
    await trader.judge(600, ended(75));
    value = 120_000_000n;
    await trader.judge(600, ended(75)); // judged already
    await trader.judge(900, ended(65));
    await trader.judge(1200, ended(null)); // nobody traded
    expect(store.trades()[0]).toMatchObject({ status: "open", judgedBar: 1200, missedBars: 0 });
    at(1520);
    await trader.judge(1500, ended(70));
    expect(store.trades()[0]).toMatchObject({ status: "rsi", closedAt: 1520, missedBars: 0 });
    expect(store.trades()[0].markPct).toBeCloseTo(19.9);
  });

  it("tells about each trade once when it opens and once when it closes", async () => {
    let value = 99_000_000n;
    const told: string[] = [];
    const trader = new PaperTrader(
      quoter((mint) => (mint === "b" ? 90_000_000n : value)), // b costs too much to trade
      new PaperStore(":memory:"),
      () => {},
      () => 310,
      undefined,
      (t) => told.push(`${t.mint} ${t.status} ${t.markPct.toFixed(1)}`),
    );
    await trader.enter([signal("a"), signal("b")], 300);
    value = 60_000_000n;
    await trader.judge(600, ended(50));
    await trader.judge(900, ended(50));
    expect(told).toEqual(["a open -1.1", "a stop -40.1"]);
  });

  it("stops at 30% down and sells after 3 days", async () => {
    let value = 99_000_000n;
    const { store, trader, at } = setup(() => value);
    await trader.enter([signal("a"), signal("b")], 300);
    at(3 * DAY);
    await trader.judge(600, new Map([["a", 50], ["b", 50]])); // prettier-ignore
    expect(stats(store.trades(), "RULE")).toMatchObject({ open: 2, closed: 0 });
    value = 69_000_000n;
    await trader.judge(900, ended(50));
    expect(store.trades().map((t) => t.status)).toEqual(["stop", "stop"]);

    const later = setup(() => 99_000_000n);
    await later.trader.enter([signal("a")], 300);
    later.at(3 * DAY + 310);
    await later.trader.judge(3 * DAY + 300, ended(50));
    expect(later.store.trades()[0].status).toBe("time");
  });

  it("notes what a limit of one day would have given, without selling", async () => {
    let value = 99_000_000n;
    const { store, trader, at } = setup(() => value);
    const pools = (usd: number) => new Map([["a", usd]]);
    await trader.enter([signal("a")], 300);
    expect(store.trades()[0]).toMatchObject({ day1Pct: null, day1At: null, poolUsd: 200_000 });

    value = 0n; // no route at the end of the day: it cannot be sold then either
    at(DAY + 310);
    await trader.judge(DAY + 300, ended(50), pools(200_000));
    expect(store.trades()[0]).toMatchObject({ status: "open", day1At: null });
    value = 89_100_000n; // 10% down
    at(DAY + 610);
    await trader.judge(DAY + 600, ended(50), pools(100_000));
    expect(store.trades()[0]).toMatchObject({ status: "open", day1At: DAY + 610 });
    expect(store.trades()[0].day1Pct).toBeCloseTo(-11);
    // Half the dollars are gone, but a 10% lower price alone takes 5% of them.
    expect(store.trades()[0].poolLeftPct).toBeCloseTo(52.7, 1);

    value = 120_000_000n;
    at(DAY + 910);
    await trader.judge(DAY + 900, ended(75), pools(200_000));
    expect(store.trades()[0]).toMatchObject({ status: "rsi", day1At: DAY + 610 });
    expect(store.trades()[0].poolLeftPct).toBeCloseTo(52.7, 1); // the least there was
    const all = stats(store.trades(), "RULE");
    expect(all.mean).toBeCloseTo(19.9);
    expect(all.meanDay1).toBeCloseTo(-11);
  });

  it("gives a trade sold within a day the same result under both limits", async () => {
    let value = 99_000_000n;
    const { store, trader } = setup(() => value);
    await trader.enter([signal("a"), signal("b")], 300);
    value = 5_000_000n;
    await trader.judge(600, ended(50));
    const [t] = store.trades();
    expect(t).toMatchObject({ status: "stop", day1Pct: t.markPct, day1At: t.closedAt });
    expect(stats(store.trades(), "RULE").dead).toBe(2);
  });

  it("does not buy a coin back on the bar it was sold on or the next one", async () => {
    let value = 99_000_000n;
    const { store, trader, at } = setup(() => value);
    await trader.enter([signal("a")], 300);
    value = 60_000_000n;
    at(620);
    await trader.judge(600, ended(20));
    value = 99_000_000n;
    at(640);
    await trader.enter([signal("a")], 600);
    at(910);
    await trader.enter([signal("a")], 900);
    expect(list(store)).toEqual(["RULE a stop"]);
    at(1210);
    await trader.enter([signal("a")], 1200);
    expect(list(store)).toEqual(["RULE a open", "RULE a stop"]);
  });

  it("asks again for a quote that was not answered, and counts the bars it could not judge", async () => {
    let value: bigint | null = 99_000_000n;
    const { store, trader } = setup(() => value);
    await trader.enter([signal("a")], 300);
    value = null;
    await trader.judge(600, ended(80));
    expect(store.trades()[0]).toMatchObject({ status: "open", judgedBar: 300 });
    value = 101_000_000n;
    await trader.judge(600, ended(80)); // a minute later, still the same bar
    expect(store.trades()[0]).toMatchObject({ judgedBar: 600, missedBars: 0 });

    await trader.judge(900, new Map()); // its chart could not be read
    expect(store.trades()[0]).toMatchObject({ judgedBar: 900, missedBars: 1 });
    await trader.judge(3900, ended(50)); // the computer slept through nine bars
    expect(store.trades()[0]).toMatchObject({ judgedBar: 3900, missedBars: 10 });
    expect(stats(store.trades(), "RULE").unwatched).toBe(1);
  });

  it("notes a signal it could not buy, and why", async () => {
    let value: bigint | null = null;
    const { store, trader, at } = setup(() => value);
    await trader.enter([signal("a")], 300);
    value = 97_000_000n; // 3% and the fees
    at(610);
    await trader.enter([signal("a")], 600);
    value = 0n;
    at(910);
    await trader.enter([signal("a")], 900);
    value = 99_000_000n;
    at(1501);
    await trader.enter([signal("a")], 1200); // more than a bar too late
    await trader.compare([signal("a"), reading("b")], 1200);
    expect(list(store)).toEqual([
      "RULE a costly",
      "RULE a late",
      "RULE a missed",
      "RULE a untradable",
    ]);
    expect(stats(store.trades(), "RULE")).toMatchObject({ open: 0, closed: 0, notBought: 4 });
  });

  it("calls it a rug only after half an hour of answers that say it cannot be sold", async () => {
    let value: bigint | null = 110_000_000n;
    const { store, trader } = setup(() => value);
    await trader.enter([signal("a")], 300);
    await trader.judge(600, ended(50));
    value = 0n;
    for (let n = 1; n <= 5; n++) await trader.judge(600 + n * 300, ended(50));
    expect(store.trades()[0]).toMatchObject({ status: "open", strikes: 5, missedBars: 0 });
    expect(store.trades()[0].markPct).toBeCloseTo(9.9); // the last result stands
    await trader.judge(2400, ended(50));
    expect(store.trades()[0]).toMatchObject({ status: "rug", markPct: -100, missedBars: 0 });
  });

  it("counts open trades in the average, because losers are held longer than winners", () => {
    const trade = (status: string, markPct: number) =>
      ({ grp: "RULE", status, markPct, missedBars: 0 }) as Trade;
    const trades = [trade("rsi", 20), trade("open", -25), trade("open", -10), trade("late", 0)];
    expect(stats(trades, "RULE")).toMatchObject({
      mean: -5,
      meanClosed: 20,
      wins: 1,
      notBought: 1,
    });
    expect(stats([], "RULE")).toMatchObject({ mean: null, meanClosed: null, open: 0 });
  });

  it("puts at most 3 coins of one bar and 10 in all into the example portfolio", async () => {
    const { store, trader, at } = setup(() => 99_000_000n);
    for (let n = 1; n <= 5; n++) {
      at(n * 300 + 10);
      await trader.judge(n * 300, new Map());
      await trader.enter(
        ["a", "b", "c", "d"].map((x) => signal(x + n)),
        n * 300,
      );
    }
    const trades = store.trades();
    expect(stats(trades, "RULE").open).toBe(20);
    expect(trades.filter((t) => t.book && t.barT === 300)).toHaveLength(3);
    expect(trades.filter((t) => t.book)).toHaveLength(10);
  });

  it("puts 2% of the money in each trade of the example portfolio", () => {
    const trade = (id: number, loggedAt: number, closedAt: number | null, markPct: number) =>
      ({ id, loggedAt, closedAt, markPct, book: 1 }) as Trade;
    const closed = [trade(1, 0, 10, 20), trade(2, 0, 20, -20)];
    const result = book(closed);
    expect(result.trades).toBe(2);
    expect(result.resultPct).toBeCloseTo(0);
    expect(result.worstFallPct).toBeCloseTo(-0.4);
    expect(result.fallPct).toBeCloseTo(-0.4);
    // An open trade counts at what it would sell for now.
    expect(book([...closed, trade(3, 30, null, 10)]).resultPct).toBeCloseTo(0.2, 1);
    // Open ones count together, so a winner among them is no peak to fall from.
    expect(book([trade(1, 0, null, 50), trade(2, 0, null, -50)]).fallPct).toBeCloseTo(0);
    expect(book([])).toEqual({ trades: 0, resultPct: 0, fallPct: 0, worstFallPct: 0 });
  });

  /** Ten open trades of the portfolio, bought at 300 to 1200. */
  const full = async (value: () => bigint | null) => {
    const all = setup(value);
    const coins: string[] = [];
    for (let n = 1; n <= 4; n++) {
      const now = ["a", "b", "c"].map((x) => x + n);
      all.at(n * 300 + 10);
      await all.trader.judge(n * 300, new Map(coins.map((m) => [m, 50])));
      await all.trader.enter(now.map(signal), n * 300);
      coins.push(...now);
    }
    const judge = async (barEnd: number) => {
      all.at(barEnd + 10);
      await all.trader.judge(barEnd, new Map(coins.map((m) => [m, 50])));
      return all.trader.guard(barEnd);
    };
    return { ...all, judge };
  };

  it("stops the portfolio 10% under its best, for good, and goes on recording the rule", async () => {
    let value = 99_000_000n;
    const { store, trader, judge } = await full(() => value);
    expect(store.trades().filter((t) => t.book)).toHaveLength(10);
    expect(await judge(1500)).toBeNull();

    value = 40_000_000n; // all are sold at the stop, 60% down
    expect(await judge(1800)).toBeLessThan(-10);
    expect(store.brakedAt()).toBe(1810);
    expect(await judge(2100)).toBeNull(); // said once

    value = 99_000_000n;
    await trader.enter([signal("z")], 2100);
    expect(store.trades()[0]).toMatchObject({ mint: "z", status: "open", book: 0 });
  });

  it("does not stop for one bad answer, but does when nothing can be sold on two bars", async () => {
    let value = 99_000_000n;
    const { store, judge } = await full(() => value);
    value = 0n;
    expect(await judge(1500)).toBeNull();
    value = 99_000_000n;
    expect(await judge(1800)).toBeNull();
    value = 0n;
    expect(await judge(2100)).toBeNull();
    expect(await judge(2100)).toBeNull(); // the same bar again
    expect(await judge(2400)).toBeLessThan(-10);
    expect(store.trades().every((t) => t.status === "open")).toBe(true);
  });

  it("takes nothing into the portfolio after an outage until its trades are judged again", async () => {
    const { store, trader, at } = setup(() => 99_000_000n);
    await trader.enter([signal("a")], 300);
    at(3010);
    await trader.enter([signal("b")], 3000);
    await trader.judge(3000, ended(50));
    at(3310);
    await trader.enter([signal("c")], 3300);
    expect(store.trades().map((t) => t.mint + t.book)).toEqual(["c1", "b0", "a1"]);
  });

  it("counts trades, coins and days it really ran towards the verdict", () => {
    const trade = (mint: string, closedAt: number | null, grp = "RULE") =>
      ({ grp, mint, closedAt }) as Trade;
    const trades = [trade("a", 1), trade("a", 2), trade("b", 3), trade("c", null)];
    expect(progress([...trades, trade("e", 4, "RANDOM")], 3 * 288 - 1)).toEqual({
      trades: 3,
      coins: 2,
      days: 2,
    });
  });
});
