// What the logger is doing right now, for the office view. It only watches: the
// Market is passed through unchanged and nothing here feeds back into the rules.
import type { Market } from "./market.js";
import { BASE_BARS, detect } from "./signals.js";
import { H4, type Candle } from "./strategy.js";

export interface Task {
  text: string;
  at: number;
}

export interface Reading {
  symbol: string;
  at: number;
  bar: number;
  /** Price against the 61-bar mean; rule A wants more than 1.122. */
  above: number;
  /** High over low of the base; rule A wants less than 1.24. */
  range: number;
  eligible: boolean;
}

export function measure(
  closed: Candle[],
): { above: number; range: number; eligible: boolean } | null {
  if (closed.length < BASE_BARS + 1) return null;
  const w = closed.slice(-(BASE_BARS + 1));
  const base = w.slice(0, BASE_BARS - 6);
  return {
    above: w[BASE_BARS].c / (w.reduce((n, k) => n + k.c, 0) / w.length),
    range: Math.max(...base.map((k) => k.h)) / Math.min(...base.map((k) => k.l)),
    eligible: detect(closed).eligible,
  };
}

export class OfficeFeed {
  scout: Task | null = null;
  analyst: Task | null = null;
  clerk: Task | null = null;
  chart: { mint: string; symbol: string; candles: Candle[] } | null = null;
  readonly readings = new Map<string, Reading>();

  constructor(
    private readonly symbolOf: (mint: string) => string,
    private readonly now: () => number,
  ) {}

  wrap(market: Market): Market {
    return {
      pools: (mints) => market.pools(mints),
      liquidity: (pool) => market.liquidity(pool),
      solDailyCloses: () => market.solDailyCloses(),
      decimals: (mint) => market.decimals(mint),
      authoritiesRevoked: (mint) => market.authoritiesRevoked(mint),
      candles: async (mint, pool) => {
        const symbol = this.symbolOf(mint);
        // While the next coin downloads, keep naming the one that is on the screen.
        this.analyst = { text: this.chart ? `อ่านกราฟ ${this.chart.symbol}` : `กำลังดึงกราฟ ${symbol}`, at: this.now() };
        const candles = await market.candles(mint, pool);
        if (candles?.length) this.read(mint, symbol, candles);
        else this.analyst = { text: `ดึงกราฟ ${symbol} ไม่ได้`, at: this.now() };
        return candles;
      },
      quote: async (input, output, amount) => {
        const coin = this.symbolOf(input) || this.symbolOf(output);
        this.clerk = { text: `ถามราคา ${coin}`, at: this.now() };
        return market.quote(input, output, amount);
      },
    };
  }

  private read(mint: string, symbol: string, candles: Candle[]): void {
    const now = this.now();
    const bar = Math.floor((now - 180) / H4) * H4;
    const closed = candles.filter((k) => k.t + H4 <= bar);
    this.chart = { mint, symbol, candles: closed.slice(-(BASE_BARS + 1)) };
    const m = measure(closed);
    // A coin that did not trade in the latest bar has nothing current to plot.
    if (m && closed.at(-1)!.t + H4 === bar) this.readings.set(mint, { symbol, at: now, bar, ...m });
    this.analyst = { text: `อ่านกราฟ ${symbol}`, at: now };
  }
}
