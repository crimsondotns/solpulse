import { describe, expect, it } from "vitest";
import { surge, type Flow } from "../src/swap/surge.js";

/** $20,000 in five minutes on a coin that usually trades $1,000, three quarters of it buys. */
const flow = (more: Partial<Flow> = {}): Flow => ({
  t: 100,
  buyVolume: 15_000,
  sellVolume: 5_000,
  buyOrganicVolume: 3_000,
  sellOrganicVolume: 1_000,
  numBuys: 90,
  numSells: 30,
  numTraders: 60,
  numNetBuyers: 25,
  volume24h: 288_000,
  liquidity: 200_000,
  ...more,
});
const bots = { buyOrganicVolume: 0, sellOrganicVolume: 0 };

describe("unusual volume", () => {
  it("marks many real people buying far more than usual", () => {
    expect(surge(flow())).toEqual({
      kind: "in",
      at: 100,
      usd: 20_000,
      times: 20,
      buyPct: 75,
      traders: 60,
      trades: 120,
    });
    expect(surge(flow({ volume24h: 288_000 * 5 }))).toBeNull(); // 4 times the usual
    expect(surge(flow({ buyVolume: 11_000, sellVolume: 9_000 }))).toBeNull();
    expect(surge(flow({ numTraders: 15 }))).toBeNull();
  });

  it("marks volume that a few wallets make among themselves", () => {
    expect(surge(flow({ ...bots, numTraders: 8 }))?.kind).toBe("pumped");
    expect(surge(flow({ ...bots, numTraders: 15 }))?.kind).toBe("pumped"); // 8 trades each
    expect(surge(flow(bots))).toBeNull(); // many wallets, 2 trades each
    // A loop is one at its usual volume too.
    expect(surge(flow({ ...bots, volume24h: 9e6, numTraders: 5 }))?.kind).toBe("pumped");
  });

  it("does not count a number that was not reported as real people", () => {
    const unknown = { buyOrganicVolume: null, sellOrganicVolume: null };
    expect(surge(flow(unknown))).toBeNull();
    expect(surge(flow({ buyVolume: null }))).toBeNull(); // other chains report no volume by side
  });

  it("ignores small trades and thin pools", () => {
    expect(surge(flow({ buyVolume: 3_000, sellVolume: 1_000 }))).toBeNull();
    expect(surge(flow({ liquidity: 20_000 }))).toBeNull();
  });
});
