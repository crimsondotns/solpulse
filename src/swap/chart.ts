// Chart readout recorded with every entry. None of these filtered entries better on
// both backtest datasets, so they are measured, not used as gates.
import { atr, BREAKOUT_BARS, type Candle } from "./strategy.js";

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);

/** Wilder RSI(14) of the last close. */
export function rsi(closes: number[]): number {
  let gain = 0;
  let loss = 0;
  for (let i = 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    gain = (gain * 13 + Math.max(d, 0)) / 14;
    loss = (loss * 13 + Math.max(-d, 0)) / 14;
  }
  return loss === 0 ? (gain === 0 ? 50 : 100) : 100 - 100 / (1 + gain / loss);
}

export function readChart(candles: Candle[]): string {
  const i = candles.length - 1;
  const k = candles[i];
  const volume = k.v / (mean(candles.slice(i - 20, i).map((c) => c.v)) || 1);
  const trend = (k.c / mean(candles.slice(-300).map((c) => c.c)) - 1) * 100;
  const level = Math.max(...candles.slice(Math.max(0, i - BREAKOUT_BARS), i).map((c) => c.h));
  const stretch = (k.c - level) / (atr(candles)[i] || 1);
  const strength = ((k.c - k.l) / (k.h - k.l || 1)) * 100;
  return `volume ${volume.toFixed(1)}x · RSI ${rsi(candles.map((c) => c.c)).toFixed(0)} · ${trend >= 0 ? "+" : ""}${trend.toFixed(0)}% vs 50d avg · ${stretch.toFixed(1)} ATR over breakout · close at ${strength.toFixed(0)}% of bar`;
}
