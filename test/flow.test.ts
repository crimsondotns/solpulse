import { describe, expect, it } from "vitest";
import { FlowStore, toRow } from "../src/swap/flow.js";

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
});
