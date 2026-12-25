// Pure rules, matching the backtest: buy a 20-day high on 4h candles while SOL is
// above its 50-day average; sell 5×ATR below the highest close since entry.
export interface Candle {
  t: number; // open time, seconds
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export const H4 = 14_400;
export const BREAKOUT_BARS = 20 * 6;
export const ATR_MULT = 5;
export const SOL_SMA_DAYS = 50;

/** Wilder ATR(14), one value per candle. */
export function atr(candles: Candle[]): number[] {
  const out: number[] = [];
  let a = 0;
  candles.forEach((k, i) => {
    const prev = candles[i - 1]?.c;
    const tr = prev === undefined ? k.h - k.l : Math.max(k.h - k.l, Math.abs(k.h - prev), Math.abs(k.l - prev));
    a = i < 14 ? (a * i + tr) / (i + 1) : (a * 13 + tr) / 14;
    out.push(a);
  });
  return out;
}

/** True when the last closed candle closes above the high of the 20 days before it. */
export function isBreakout(closed: Candle[]): boolean {
  const i = closed.length - 1;
  if (i < BREAKOUT_BARS || !(closed[i].v > 0)) return false;
  return closed[i].c > Math.max(...closed.slice(i - BREAKOUT_BARS, i).map((k) => k.h));
}

/** `closes` are completed daily closes, oldest first. */
export function solUptrend(closes: number[]): boolean {
  if (closes.length < SOL_SMA_DAYS) return false;
  const last = closes.slice(-SOL_SMA_DAYS);
  return last[last.length - 1] > last.reduce((a, b) => a + b, 0) / SOL_SMA_DAYS;
}

/**
 * Replays every closed candle since entry, so a restart cannot miss an exit.
 * Returns the first candle whose close broke the trailing stop, or null.
 */
export function trailingExit(closed: Candle[], entryPrice: number, entryTs: number): { at: number; stop: number } | null {
  const ranges = atr(closed);
  const from = Math.floor(entryTs / H4) * H4;
  let peak = entryPrice;
  for (let i = 0; i < closed.length; i++) {
    if (closed[i].t < from) continue;
    peak = Math.max(peak, closed[i].c);
    const stop = peak - ATR_MULT * ranges[i];
    if (closed[i].c < stop) return { at: closed[i].t + H4, stop };
  }
  return null;
}
