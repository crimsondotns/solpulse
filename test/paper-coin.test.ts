import { describe, expect, it } from "vitest";
import {
  closeTradeById,
  combinedPnl,
  createBench,
  inChainCoin,
  paperSnipe,
  realizedPnl,
} from "../src/lib/solpulse/engine";
import type { LiveTokenSnapshot } from "../src/lib/solpulse/types";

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
    { ...createBench(), tokens: [token(mint)] },
    mint,
    "0x1111111111",
  );
  expect(state.trades, notice).toHaveLength(1);
  return state;
}

describe("manual paper orders", () => {
  it("are paid in the coin of their chain", () => {
    expect(snipe("So1MemeMint").trades[0].sizeSol).toBe(0.5);
    expect(snipe("bsc:0xabc").trades[0].sizeSol).toBe(0.1);
    expect(snipe("base:0xabc").trades[0].sizeSol).toBe(0.03);
  });

  it("saved in SOL on another chain keep their result in percent", () => {
    const [opened] = snipe("bsc:0xabc").trades;
    const old = { ...opened, sizeSol: 0.5 };
    const state = { ...createBench(), tokens: [token("bsc:0xabc")], trades: [old] };
    const closed = closeTradeById(state, old.id).trades[0];
    for (const trade of [old, closed]) {
      const now = inChainCoin(trade);
      expect(now.sizeSol).toBe(0.1);
      expect(combinedPnl(now, 1.2) / 0.1).toBeCloseTo(combinedPnl(trade, 1.2) / 0.5, 10);
      expect(inChainCoin(now)).toEqual(now);
    }
    expect(realizedPnl(inChainCoin(closed))).toBeLessThan(0);
  });

  it("on Solana are left as they were", () => {
    const [trade] = snipe("So1MemeMint").trades;
    expect(inChainCoin(trade)).toBe(trade);
  });
});
