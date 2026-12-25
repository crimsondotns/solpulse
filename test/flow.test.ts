import { describe, expect, it } from "vitest";
import { FlowStore, fromPair, toRow } from "../src/swap/flow.js";

describe("flow logger", () => {
  it("keeps a missing number as null instead of zero", () => {
    const row = toRow({ id: "m", usdPrice: 2, stats5m: { numBuys: 0 } }, 100);
    expect(row.usdPrice).toBe(2);
    expect(row.numBuys).toBe(0);
    expect(row.numSells).toBeNull();
    expect(row.holderCount).toBeNull();
  });

  it("never drops a coin and counts gaps between successful polls", () => {
    const store = new FlowStore(":memory:");
    store.watch("m", "M", "trending", 1);
    store.watch("m", "other", "signals", 2);
    expect(store.mints()).toEqual(["m"]);
    store.save(100, 1, [toRow({ id: "m" }, 100)]);
    store.save(160, 1, []);
    store.save(400, 1, [toRow({ id: "m" }, 400)]);
    expect(store.status()).toMatchObject({ coins: 1, rows: 2, polls: 2, first: 100, last: 400, gaps: 1 });
    store.close();
  });

  it("records an EVM pool like a Solana token, with the volume it does have", () => {
    const pair = {
      pairAddress: "0xP",
      baseToken: { address: "0xA", name: "Cat", symbol: "CAT" },
      priceUsd: "0.5",
      liquidity: { usd: 150_000 },
      volume: { h24: 70_000 },
      txns: { m5: { buys: 3, sells: 0 } },
      pairCreatedAt: 86_400_000,
      info: { socials: [{ type: "twitter", url: "https://x.com/cat" }] },
    };
    const token = fromPair("bsc:0xa", pair);
    expect(token).toMatchObject({ twitter: "https://x.com/cat", firstPool: { createdAt: "1970-01-02T00:00:00.000Z" } });
    expect(toRow(token, 100)).toMatchObject({
      mint: "bsc:0xa",
      usdPrice: 0.5,
      liquidity: 150_000,
      volume24h: 70_000,
      numBuys: 3,
      numSells: 0,
      buyVolume: null,
      holderCount: null,
    });
    expect(toRow({ id: "m", stats24h: { buyVolume: 2, sellVolume: 3 } }, 100).volume24h).toBe(5);
    expect(toRow({ id: "m" }, 100).volume24h).toBeNull();
  });

  it("drops old EVM rows but keeps every Solana row for the study", () => {
    const store = new FlowStore(":memory:");
    for (const t of [100, 200]) store.save(t, 2, [toRow({ id: "m" }, t), toRow({ id: "bsc:0xa" }, t)]);
    store.dropOldEvm(150);
    expect(store.status().rows).toBe(3);
    store.close();
  });
});
