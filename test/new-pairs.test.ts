import { describe, expect, it } from "vitest";
import { isCoinId } from "../src/lib/solpulse/chains.js";
import { rowsFromApi, type ApiPair } from "../src/lib/solpulse/dexscreener.server.js";
import { buyPct, passesNew, risksOf } from "../src/lib/solpulse/new-pairs.js";
import type { DexRow } from "../src/lib/solpulse/types.js";

const row = (own: Partial<DexRow>) =>
  ({
    liquidityUsd: 50_000,
    marketCapUsd: 500_000,
    change1hPct: 0,
    buys1h: 6,
    sells1h: 4,
    boosts: 0,
    ...own,
  }) as DexRow;

describe("new pairs", () => {
  it("marks what the numbers warn of", () => {
    expect(risksOf(row({}))).toEqual([]);
    expect(risksOf(row({ liquidityUsd: 29_999 }))).toEqual(["thin"]);
    expect(risksOf(row({ marketCapUsd: 2_000_000 }))).toEqual(["thin"]); // 2.5% of the market cap
    expect(risksOf(row({ marketCapUsd: 0 }))).toEqual([]);
    expect(risksOf(row({ change1hPct: -25, buys1h: 1, boosts: 10 }))).toEqual([
      "selling",
      "dump",
      "boost",
    ]);
    expect(buyPct(row({}))).toBe(60);
    expect(buyPct(row({ buys1h: 0, sells1h: 0 }))).toBeNull();
  });

  it("hides by the same limits it marks with", () => {
    expect(passesNew(row({}), ["noThin", "buyLead", "noDump"])).toBe(true);
    expect(passesNew(row({ liquidityUsd: 1 }), ["noThin"])).toBe(false);
    expect(passesNew(row({ buys1h: 4 }), ["buyLead"])).toBe(false);
    expect(passesNew(row({ change1hPct: -25 }), ["noDump"])).toBe(false);
    expect(passesNew(row({ change1hPct: null }), ["noDump"])).toBe(true);
  });

  it("reads the official API: our chains only, each coin once with its deepest pool", () => {
    const pair = (chainId: string, address: string, usd: number, priceUsd = "1"): ApiPair => ({
      chainId,
      pairAddress: `pool${usd}`,
      baseToken: { address, symbol: "X" },
      priceUsd,
      liquidity: { usd },
      pairCreatedAt: 0.5 * 86_400_000,
      txns: { h1: { buys: 3, sells: 1 } },
      info: {
        websites: [{ url: "javascript:alert(1)" }],
        socials: [{ type: "twitter", url: "https://x.com/a" }],
      },
    });
    const rows = rowsFromApi(
      [
        pair("bsc", "0xAA", 1),
        pair("bsc", "0xaa", 5),
        pair("ton", "T", 9),
        pair("base", "0xB", 7, "0"),
      ],
      86_400_000,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      mint: "bsc:0xaa",
      pairAddress: "pool5",
      poolAgeDays: 0.5,
      buys1h: 3,
      socials: [{ kind: "x", url: "https://x.com/a" }],
    });
  });

  it("asks only for what can be a coin", () => {
    expect(isCoinId("So11111111111111111111111111111111111111112")).toBe(true);
    expect(isCoinId(`bsc:0x${"a".repeat(40)}`)).toBe(true);
    expect(isCoinId("bsc:0x12")).toBe(false);
    expect(isCoinId("../../latest")).toBe(false);
  });
});
