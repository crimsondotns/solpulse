import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { BarSource, DexRow } from "../src/lib/solpulse/types.js";
import { PaperStore, PaperTrader } from "../src/swap/paper5m.js";
import { WideScan } from "../src/swap/wide.js";

const END = 1_800_000_000 - (1_800_000_000 % 300);
const bars = (crash: boolean) => {
  const list = Array.from({ length: 900 }, (_, i) => {
    const c = 100 + (i % 2);
    return { t: END - (901 - i) * 300, o: c, h: c * 1.001, l: c * 0.999, c, v: 1000 };
  });
  return [...list, { t: END - 300, o: 100, h: 100, l: crash ? 80 : 99, c: crash ? 86 : 100, v: 9 }];
};
const row = (mint: string) =>
  ({
    mint,
    symbol: mint,
    poolAgeDays: 9,
    liquidityUsd: 500_000,
    priceUsd: 100,
    marketCapUsd: 1000,
    bars: { feed: "x", chain: "base", pool: mint, quote: "q" } as BarSource,
  }) as DexRow;

function setup(rows: string[], crashed: string[], answer?: (pool: string) => void) {
  let now = END + 20;
  let site = rows;
  const asked: string[] = [];
  const store = new PaperStore(":memory:");
  const quoter = {
    buy: async () => ({ out: 1000n, feeUsd: 0 }),
    sell: async () => ({ out: 99_000_000n, feeUsd: 0 }),
  };
  const heldFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "wide-")), "held.json");
  const scan = new WideScan({
    list: async () => site.map(row),
    bars: async ({ pool }) => {
      asked.push(pool);
      answer?.(pool);
      return bars(crashed.includes(pool));
    },
    kind: (mint) => (mint.includes("stock") ? "other" : mint.includes("new") ? "unknown" : "meme"),
    ours: () => new Set(["ours"]),
    trader: new PaperTrader(
      quoter,
      store,
      () => {},
      () => now,
      () => 0,
    ),
    store,
    heldFile,
    log: () => {},
    clock: () => now,
  });
  return {
    scan,
    store,
    asked,
    heldFile,
    at: (t: number) => (now = t),
    list: (r: string[]) => (site = r),
  };
}
const bought = (store: PaperStore) =>
  store
    .trades()
    .map((t) => `${t.grp} ${t.mint}`)
    .sort();

describe("the scan of every coin on the website", () => {
  it("reads all of them, and buys only memecoins the main test does not follow", async () => {
    const all = ["base:0xmeme", "bsc:0xstock", "bsc:0xnew", "ours", "base:0xcalm", "bsc:0xcalm"];
    const { scan, store, asked } = setup(all, all.slice(0, 4));
    await scan.run(END);
    expect([...asked].sort()).toEqual([...all].sort());
    const s = scan.snapshot();
    expect(s).toMatchObject({ barAt: END, listed: 6, read: 6, noChart: 0, failed: 0 });
    expect(s.checks["base:0xmeme"]).toEqual([10, 10, 1]);
    expect(s.checks["bsc:0xstock"]).toEqual([9, 10, 0]);
    // The random coin comes from the same chain.
    expect(bought(store)).toEqual(["RANDOM base:0xcalm", "RULE base:0xmeme"]);
    expect(store.trades().every((t) => t.book === 0)).toBe(true);
    expect(s.chains.find((c) => c.chain === "base")).toMatchObject({
      listed: 2,
      read: 2,
      buyable: 2,
    });
  });

  it("keeps following a coin it holds after it has left the website", async () => {
    const { scan, store, asked, heldFile, at, list } = setup(["base:0xmeme"], ["base:0xmeme"]);
    await scan.run(END);
    expect(fs.readFileSync(heldFile, "utf8")).toContain("base:0xmeme");
    list([]);
    asked.length = 0;
    at(END + 320);
    await scan.run(END + 300);
    expect(asked).toEqual(["base:0xmeme"]);
    expect(store.trades()[0]).toMatchObject({ judgedBar: END + 300, missedBars: 0 });
    expect(scan.snapshot()).toMatchObject({ listed: 0, read: 0 });
  });

  it("stops for half an hour when the feed refuses, and says so", async () => {
    const { scan, asked, at } = setup(["base:0xa", "base:0xb"], [], () => {
      throw new Error("HTTP 429 from the chart feed");
    });
    await scan.run(END);
    expect(scan.snapshot().pausedUntil).toBe(END + 20 + 1800);
    asked.length = 0;
    at(END + 320);
    await scan.run(END + 300);
    expect(asked).toEqual([]);
  });
});
