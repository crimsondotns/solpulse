// Past 5-minute candles for the bars the recorder was not running for, so a coin does not have to
// wait 8 h 20 min before it can signal. They feed the RSI history only (see FLOW_PLAN.md).
import { BAR_SEC, type Sample } from "./paper5m.js";
import type { Candle } from "./strategy.js";

// The 1 h change and the RSI cross read the last 13 bars, so those always come from the recorder.
export const RECORDED_ONLY_BARS = 13;
export const MIN_OVERLAP = 6;
export const MAX_SEAM_OFFSET = 0.03;
export const MAX_SEAM_SPREAD = 0.01;

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1];

/**
 * `recorded` with the older bars it lacks filled from `candles`, scaled to the recorder's price
 * level. Returns `recorded` unchanged when the two do not agree on the bars they share.
 */
export function withWarmup(
  recorded: Sample[],
  candles: Candle[],
  barEnd: number,
): { samples: Sample[]; warmBars: number } {
  const unchanged = { samples: recorded, warmBars: 0 };
  const own = new Map<number, number>();
  for (const s of recorded)
    if (s.t < barEnd && s.usdPrice) own.set(Math.floor(s.t / BAR_SEC), s.usdPrice);

  const ratios = candles.flatMap((k) => {
    const price = k.t + BAR_SEC <= barEnd ? own.get(Math.floor(k.t / BAR_SEC)) : undefined;
    return price ? [price / k.c] : [];
  });
  if (ratios.length < MIN_OVERLAP) return unchanged;
  const scale = median(ratios);
  if (Math.abs(scale - 1) > MAX_SEAM_OFFSET) return unchanged;
  if (median(ratios.map((r) => Math.abs(r / scale - 1))) > MAX_SEAM_SPREAD) return unchanged;

  const newest = barEnd / BAR_SEC - RECORDED_ONLY_BARS;
  const oldest = (barEnd - 86_400) / BAR_SEC;
  const filled = candles.filter((k) => {
    const bar = Math.floor(k.t / BAR_SEC);
    return bar >= oldest && bar < newest && !own.has(bar);
  });
  // Four samples a bar so the chart gets real candles; the last one is the close.
  const added = filled.flatMap((k) =>
    [k.o, k.h, k.l, k.c].map((price, i) => ({
      t: k.t + [0, 1, 2, BAR_SEC - 1][i],
      usdPrice: price * scale,
      liquidity: null,
      buyVolume: null,
      sellVolume: null,
    })),
  );
  return {
    samples: [...added, ...recorded].sort((a, b) => a.t - b.t),
    warmBars: filled.length,
  };
}
