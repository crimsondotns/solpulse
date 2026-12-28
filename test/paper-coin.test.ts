import { describe, expect, it } from "vitest";
import {
  closeTradeById,
  combinedPnl,
  createBench,
  inDollars,
  paperSnipe,
  realizedPnl,
} from "../src/lib/solpulse/engine";
import { deepestPrice } from "../src/lib/solpulse/dexscreener.server";
import type { LiveTokenSnapshot } from "../src/lib/solpulse/types";

const coinUsd = { SOL: 50, BNB: 400, ETH: 2000 };

const token = (mint: string) =>
  ({
    mint,
    symbol: "MEME",
    priceUsd: 1,
    change1mPct: 6,
    liquidityUsd: 5_000_000,
    poolAgeDays: 100,
    uniqueBuyers5m: 50,
    warmedUp: true,
    pairUrl: "",
  }) as LiveTokenSnapshot;

function snipe(mint: string) {
  const { state, notice } = paperSnipe(
    { ...createBench(), coinUsd, tokens: [token(mint)] },
    mint,
    "0x1111111111",
  );
  expect(state.trades, notice).toHaveLength(1);
  return state;
}

describe("manual paper orders", () => {
  it("cost $100, paid in the coin of their chain", () => {
    expect(snipe("So1MemeMint").trades[0]).toMatchObject({ sizeUsd: 100, sizeSol: 2 });
    expect(snipe("bsc:0xabc").trades[0].sizeSol).toBe(0.25);
    for (const chain of ["base", "ethereum", "robinhood"])
      expect(snipe(`${chain}:0xabc`).trades[0].sizeSol).toBe(0.05);
  });

  it("wait for the price of that coin", () => {
    const state = { ...createBench(), coinUsd: { SOL: 50 }, tokens: [token("bsc:0xabc")] };
    const result = paperSnipe(state, "bsc:0xabc", "0x1111111111");
    expect(result.state.trades).toHaveLength(0);
    expect(result.notice).toContain("No BNB price");
  });

  it("from before become $100 and keep their result in percent", () => {
    const [opened] = snipe("bsc:0xabc").trades;
    const old = { ...opened, sizeUsd: undefined, sizeSol: 0.1 };
    const state = { ...createBench(), tokens: [token("bsc:0xabc")], trades: [old] };
    const closed = closeTradeById(state, old.id).trades[0];
    for (const trade of [old, closed]) {
      const now = inDollars(trade, coinUsd);
      expect(now.sizeSol).toBe(0.25);
      expect(combinedPnl(now, 1.2) / 0.25).toBeCloseTo(combinedPnl(trade, 1.2) / 0.1, 10);
      // Once only: a later coin price does not change it again.
      expect(inDollars(now, { BNB: 800 })).toBe(now);
    }
    expect(realizedPnl(inDollars(closed, coinUsd))).toBeCloseTo(0, 10); // sold at the price it was bought
    expect(inDollars(old, {})).toBe(old);
  });
});

it("a coin's price comes from its deepest pool, not from one it only pays for", () => {
  const pool = (address: string, priceUsd: string, usd: number) => ({
    baseToken: { address },
    priceUsd,
    liquidity: { usd },
  });
  const pools = [pool("0xAB", "1", 10), pool("0xab", "400", 900), pool("0xmeme", "7", 9999)];
  expect(deepestPrice(pools, "0xAb")).toBe(400);
  expect(deepestPrice([], "0xab")).toBeNull();
});
