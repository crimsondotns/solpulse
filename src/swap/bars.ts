// Finished 5-minute bars from the DEX Screener chart feed, the source the paper rule was tested on.
// Their own chart page reads it, but it is not a documented API: it can change or close any day.
import { httpClient } from "../sources/http.js";
import { BAR_SEC } from "./rule.js";
import type { Candle } from "./strategy.js";

const PAGE_BARS = 1000; // the most one answer holds: at least three and a half days
const MIN_BARS = 200; // a pool with fewer is too new or too quiet
const OVERLAP = 3; // bars asked for again, because the newest one was still changing
const POOLS = 3; // deepest pools to look through for a chart
const REOPEN_SEC = 86_400; // a coin's deepest pool can change

/** What the feed calls each exchange. It depends on the kind of pool, so the names are tried in turn. */
const NAMES: Record<string, string[]> = {
  pumpswap: ["pumpfundex"],
  raydium: ["solamm", "raydium", "raydiumclmm", "raydiumcpmm", "solclmm", "solcpmm"],
  meteora: ["meteora", "meteoradlmm", "meteoradyn2", "meteoradbc", "meteoradyn"],
  orca: ["orca", "orcawp"],
};

interface Pool {
  dexId: string;
  pairAddress: string;
  baseToken: { address: string };
  quoteToken: { address: string };
  liquidity?: { usd?: number };
}

interface Series {
  openedAt: number;
  url: string | null; // null: the feed has no chart of this coin
  bars: Candle[];
}

/** The answer is Avro: zigzag varints, text with its length in front, little-endian doubles. */
export function decodeBars(buf: Buffer): Candle[] {
  let at = 0;
  const int = () => {
    let raw = 0n;
    for (let shift = 0n; ; shift += 7n) {
      const byte = buf.readUInt8(at++);
      raw |= BigInt(byte & 127) << shift;
      if (byte < 128) return Number((raw >> 1n) ^ -(raw & 1n));
    }
  };
  const text = () => {
    const size = int();
    at += size;
    return buf.toString("utf8", at - size, at);
  };
  const double = () => {
    at += 8;
    return buf.readDoubleLE(at - 8);
  };
  const optional = () => (int() === 1 ? Number(text()) : 0);
  const usd = () => {
    text(); // the same price in the pool's other token
    return optional();
  };

  const version = text();
  if (version !== "1.0.0") throw new Error(`unknown chart feed version ${version}`);
  const bars: Candle[] = [];
  if (int() !== 1) return bars; // no such pool
  while (at < buf.length) {
    const count = int();
    if (count < 0) int(); // then the size of the block comes first
    for (let n = Math.abs(count); n > 0; n--) {
      const t = double() / 1000;
      const [o, h, l, c] = [usd(), usd(), usd(), usd()];
      const v = optional();
      at += 16; // first and last block number
      if (c > 0 && v > 0) bars.push({ t, o, h: Math.max(h, o, c), l: Math.min(l, o, c), c, v });
    }
  }
  return bars;
}

/** Takes out prices nobody could have traded at, the same way as in the test. */
export function tidy(bars: Candle[]): Candle[] {
  const out = bars.map((b) => ({ ...b }));
  // One broken close between two good ones.
  for (let i = 1; i < out.length - 1; i++) {
    const before = out[i].c / out[i - 1].c;
    const after = out[i + 1].c / out[i].c;
    if ((before > 1.6 && after < 0.7) || (before < 0.6 && after > 1.5)) {
      const { o } = out[i];
      const c = out[i - 1].c;
      Object.assign(out[i], { c, h: Math.max(o, c), l: Math.min(o, c) });
    }
  }
  // Wicks far outside the bar and the close before it.
  for (let i = 1; i < out.length; i++) {
    const near = [out[i].o, out[i].c, out[i - 1].c];
    out[i].h = Math.min(out[i].h, Math.max(...near) * 1.6);
    out[i].l = Math.max(out[i].l, Math.min(...near) * 0.6);
  }
  return out;
}

export class BarFeed {
  /** Why the last unanswered request failed, for the log. */
  problem = "";
  private readonly series = new Map<string, Series>();

  /**
   * The bars of a coin's deepest pool that had trades and ended by `barEnd`, oldest first.
   * Empty when the feed has no chart of the coin, null when it did not answer.
   */
  async read(mint: string, barEnd: number): Promise<Candle[] | null> {
    const known = this.series.get(mint);
    const series =
      known && barEnd - known.openedAt < REOPEN_SEC
        ? await this.update(known, barEnd)
        : await this.open(mint, barEnd);
    if (!series) return null;
    this.series.set(mint, series);
    return tidy(series.bars.filter((b) => b.t < barEnd));
  }

  private async open(mint: string, openedAt: number): Promise<Series | null> {
    const res = await httpClient.fetchJson<Pool[]>(
      `https://api.dexscreener.com/token-pairs/v1/solana/${mint}`,
    );
    if (!res.ok) {
      this.problem = res.error;
      return null;
    }
    const pools = res.data
      .filter((p) => p.baseToken.address === mint && p.dexId in NAMES)
      .sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0))
      .slice(0, POOLS);
    for (const pool of pools)
      for (const name of NAMES[pool.dexId]) {
        const url = `https://feed.dexscreener.com/dex/chart/amm/v3/${name}/bars/solana/${pool.pairAddress}?bbn=&bts=&res=5&q=${pool.quoteToken.address}&uo=0`;
        const bars = await this.page(url, PAGE_BARS);
        if (!bars) return null;
        if (bars.length >= MIN_BARS) return { openedAt, url, bars };
      }
    return { openedAt, url: null, bars: [] };
  }

  private async update(series: Series, barEnd: number): Promise<Series | null> {
    if (series.url === null) return series;
    const missing = Math.ceil((barEnd - series.bars[series.bars.length - 1].t) / BAR_SEC);
    const fresh = await this.page(series.url, Math.min(PAGE_BARS, Math.max(0, missing) + OVERLAP));
    if (!fresh) return null;
    const from = fresh[0]?.t ?? Infinity;
    const bars = [...series.bars.filter((b) => b.t < from), ...fresh].slice(-PAGE_BARS);
    return { ...series, bars };
  }

  private async page(url: string, count: number): Promise<Candle[] | null> {
    try {
      const res = await fetch(`${url}&cb=${count}`, { signal: AbortSignal.timeout(15_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status} from the chart feed`);
      return decodeBars(Buffer.from(await res.arrayBuffer()));
    } catch (err) {
      this.problem = err instanceof Error ? err.message : String(err);
      return null;
    }
  }
}
