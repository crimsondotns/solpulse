import { decodeBars, tidy } from "../../swap/bars.js";
import { BAR_SEC } from "../../swap/rule.js";
import type { Candle } from "../../swap/strategy.js";
import type { BarSource } from "./types.js";

const PAGE_BARS = 1000; // the most one answer holds: at least three and a half days
const OVERLAP = 3; // bars asked for again, because the newest one was still changing
const FRESH_MS = 8_000; // everyone looking at a coin shares one answer for this long
const KEEP = 40; // coins somebody may be looking at

interface Kept {
  at: number;
  bars: Promise<Candle[]>;
}

async function page(url: string, count: number): Promise<Candle[]> {
  const res = await fetch(`${url}&cb=${count}`, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} from the chart feed`);
  return decodeBars(Buffer.from(await res.arrayBuffer()));
}

async function update(url: string, old: Candle[]): Promise<Candle[]> {
  const last = old.at(-1);
  if (!last) return page(url, PAGE_BARS);
  const missing = Math.max(0, Math.ceil((Date.now() / 1000 - last.t) / BAR_SEC));
  const fresh = await page(url, Math.min(PAGE_BARS, missing + OVERLAP));
  const from = fresh[0]?.t ?? Infinity;
  return [...old.filter((b) => b.t < from), ...fresh].slice(-PAGE_BARS);
}

/**
 * Reads a pool's 5-minute bars that had trades, oldest first, the unfinished one included. It
 * remembers the last `keep` pools, and asks only for what is new in those.
 */
export function barReader(keep: number): (source: BarSource) => Promise<Candle[]> {
  const kept = new Map<string, Kept>();
  return async ({ feed, chain, pool, quote }) => {
    const url = `https://feed.dexscreener.com/dex/chart/amm/v3/${feed}/bars/${chain}/${pool}?bbn=&bts=&res=5&q=${quote}&uo=0`;
    const known = kept.get(url);
    if (known && Date.now() - known.at < FRESH_MS) return tidy(await known.bars);
    const old = known ? await known.bars.catch(() => []) : [];
    const bars = update(url, old);
    // A failed answer keeps the bars there were, so the next one only asks for what is missing.
    kept.delete(url);
    kept.set(url, { at: Date.now(), bars: bars.catch(() => old) });
    if (kept.size > keep) kept.delete(kept.keys().next().value!);
    return tidy(await bars);
  };
}

export const fetchBars = barReader(KEEP);
