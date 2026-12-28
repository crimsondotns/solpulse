// The buy point drawn on a coin's chart. The rule itself is the bot's own, in swap/rule.ts.
import * as rule from "../../swap/rule";
import type { Candle } from "../../swap/strategy";
import { splitCoin } from "./chains";

const FALL_BARS = 6; // as in the rule

export interface Entry {
  buyAt: number; // the low the bar that is open now has to reach
  price: number; // now
  barAt: number; // when the last finished bar began
  barClose: number;
  /** The conditions of a buy that bar meets, of `total`. */
  passed: number;
  total: number;
}

/** Null until a bar has finished. `bars` may end with the one that is still open. */
export function entryOf(
  coin: { mint: string; symbol: string; ageDays: number; liquidity: number },
  bars: Candle[],
  now: number, // seconds
): Entry | null {
  const barEnd = now - (now % rule.BAR_SEC);
  const done = bars.filter((b) => b.t < barEnd);
  if (done.length <= FALL_BARS) return null;
  const r = rule.read({ ...coin, source: "", unsure: false }, done, barEnd);
  const checks = [
    r.fallPct <= rule.FALL_PCT,
    r.reboundPct >= rule.MIN_REBOUND_PCT,
    r.rsi7 < rule.BUY_RSI7,
    splitCoin(coin.mint).chain === "solana", // the only chain the bot buys on
    r.traded,
    coin.ageDays >= rule.MIN_AGE_DAYS,
    coin.liquidity >= rule.MIN_LIQUIDITY_USD,
    r.volume24h >= rule.MIN_VOLUME_USD,
    r.change3dPct !== null && r.change3dPct >= rule.MIN_CHANGE_3D_PCT,
    r.emptyPct <= rule.MAX_EMPTY_PCT,
  ];
  const last = done[done.length - 1];
  return {
    buyAt: Math.max(...done.slice(-FALL_BARS).map((b) => b.h)) / rule.FALL,
    price: bars[bars.length - 1].c,
    barAt: last.t,
    barClose: last.c,
    passed: checks.filter(Boolean).length,
    total: checks.length,
  };
}
