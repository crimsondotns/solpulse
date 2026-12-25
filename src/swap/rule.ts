// The 5-minute rule `pnpm paper` trades, as written in FLOW_PLAN.md: changing it restarts the test.
// Pure functions on finished bars. The app's pages use them too, so nothing here may need Node.
import type { Candle } from "./strategy.js";

export const BAR_SEC = 300;
const DAY_BARS = 288;

// Buying: the first three come from EA-Sports' Flush Low, the next two from Kikuii's Drop 15m.
const FALL_BARS = 6;
export const FALL = 1.15; // the highest high of those bars over this bar's low: a fall of 13%
export const FALL_PCT = (1 / FALL - 1) * 100;
export const MIN_REBOUND_PCT = 30; // where the bar closed, from its low (0) to its high (100)
export const BUY_RSI7 = 25;
export const MIN_CHANGE_3D_PCT = -50;
export const MAX_EMPTY_PCT = 25; // bars of the last 3 days in which nobody traded
export const MIN_AGE_DAYS = 3;
export const MIN_VOLUME_USD = 50_000; // over 24 h, in the pool the bars come from
export const MIN_LIQUIDITY_USD = 100_000;

// Selling, everything at once.
export const SELL_RSI14 = 70;
export const SELL_MIN_PCT = 6;
export const STOP_PCT = -30;
export const HOLD_SEC = 3 * 86_400;

/** What has to be collected on paper before the rule may be judged. */
export const VERDICT = { trades: 100, coins: 20, days: 30 };

/** A coin the recorder follows. */
export interface Coin {
  mint: string;
  symbol: string;
  source: string; // why it is followed: "picked" coins were chosen by the user
  unsure: boolean; // no list says whether it is a memecoin
  ageDays: number | null; // since its first pool; null when unknown
  liquidity: number | null;
}

/** What the rule sees on a coin's last bar with trades. */
export interface Reading extends Coin {
  traded: boolean; // that bar is the one that has just ended
  price: number;
  fallPct: number; // its low against the highest high of the 6 bars before
  reboundPct: number;
  rsi7: number;
  rsi14: number;
  change3dPct: number | null;
  emptyPct: number;
  volume24h: number;
  pool: boolean; // everything but the fall itself is right: random controls come from these
  signal: boolean;
}

/** Wilder RSI. The seed does not matter: the rule always has more than 600 bars behind it. */
export function rsi(closes: number[], n: number): number[] {
  let gain = 0;
  let loss = 0;
  return closes.map((c, i) => {
    if (i === 0) return 50;
    const d = c - closes[i - 1];
    gain = (gain * (n - 1) + Math.max(d, 0)) / n;
    loss = (loss * (n - 1) + Math.max(-d, 0)) / n;
    return loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  });
}

const highBefore = (bars: Candle[]) => Math.max(...bars.slice(-1 - FALL_BARS, -1).map((b) => b.h));

/** `bars` are finished bars that had trades, oldest first. `barEnd` is when the newest one ended. */
export function read(coin: Coin, bars: Candle[], barEnd: number): Reading {
  const last = bars[bars.length - 1];
  const closes = bars.map((b) => b.c);
  const newest = (count: number) => bars.filter((b) => b.t > last.t - count * BAR_SEC);
  const threeDaysAgo = bars.filter((b) => b.t <= last.t - 3 * DAY_BARS * BAR_SEC).at(-1);

  const traded = last.t === barEnd - BAR_SEC;
  const high = highBefore(bars);
  const reboundPct = last.h > last.l ? ((last.c - last.l) / (last.h - last.l)) * 100 : 0;
  const rsi7 = rsi(closes, 7).at(-1)!;
  const change3dPct = threeDaysAgo ? (last.c / threeDaysAgo.c - 1) * 100 : null;
  const emptyPct = (1 - newest(3 * DAY_BARS).length / (3 * DAY_BARS)) * 100;
  const volume24h = newest(DAY_BARS).reduce((sum, b) => sum + b.v, 0);

  const pool =
    traded &&
    (coin.ageDays ?? 0) >= MIN_AGE_DAYS &&
    (coin.liquidity ?? 0) >= MIN_LIQUIDITY_USD &&
    volume24h >= MIN_VOLUME_USD &&
    change3dPct !== null &&
    change3dPct >= MIN_CHANGE_3D_PCT &&
    emptyPct <= MAX_EMPTY_PCT;
  return {
    ...coin,
    traded,
    price: last.c,
    fallPct: (last.l / high - 1) * 100,
    reboundPct,
    rsi7,
    rsi14: rsi(closes, 14).at(-1)!,
    change3dPct,
    emptyPct,
    volume24h,
    pool,
    signal: pool && high >= last.l * FALL && reboundPct >= MIN_REBOUND_PCT && rsi7 < BUY_RSI7,
  };
}

/**
 * Why an open trade is sold on a finished bar; null keeps it. `movePct` is the price's change since
 * the buy. `rsi14` is null when nobody traded in the bar.
 */
export function exit(
  movePct: number,
  rsi14: number | null,
  heldSec: number,
): "stop" | "rsi" | "time" | null {
  if (movePct <= STOP_PCT) return "stop";
  if (rsi14 !== null && rsi14 >= SELL_RSI14 && movePct >= SELL_MIN_PCT) return "rsi";
  return heldSec >= HOLD_SEC ? "time" : null;
}

export const CHART_BARS = 60;

/** What the office wall draws for one coin: its reading, the bars behind it and the lines to watch. */
export interface Chart extends Reading {
  candles: Pick<Candle, "o" | "h" | "l" | "c">[];
  rsiLine: number[]; // RSI 14 for a coin the rule holds, RSI 7 for one it does not
  buyAt: number; // the bar's low had to reach this price
  entry: number | null; // the price when the rule bought it; null when it does not hold it
}

export function chart(reading: Reading, bars: Candle[], entry: number | null): Chart {
  const closes = bars.map((b) => b.c);
  return {
    ...reading,
    candles: bars.slice(-CHART_BARS).map(({ o, h, l, c }) => ({ o, h, l, c })),
    rsiLine: rsi(closes, entry === null ? 7 : 14).slice(-CHART_BARS),
    buyAt: highBefore(bars) / FALL,
    entry,
  };
}
