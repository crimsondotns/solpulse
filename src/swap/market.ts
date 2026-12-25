import { CHAINS, splitCoin } from "../lib/solpulse/chains.js";
import { httpClient, sleep } from "../sources/http.js";
import type { SolanaRpcClient } from "../sources/solana-rpc.js";
import { USDC_MINT } from "../types.js";
import { H4, type Candle } from "./strategy.js";

export interface PoolInfo {
  pool: string;
  liquidityUsd: number;
}

export interface Market {
  /** The deepest SOL or USDC pool of each mint. */
  pools(mints: string[]): Promise<Map<string, PoolInfo>>;
  /** Current liquidity of one pool; null when unknown. */
  liquidity(pool: string): Promise<number | null>;
  /** Closed 4h candles in USD, oldest first; null when the source failed. */
  candles(mint: string, pool: string): Promise<Candle[] | null>;
  /** Completed SOL daily closes, oldest first; null when the source failed. */
  solDailyCloses(): Promise<number[] | null>;
  /** Real Jupiter route output in raw units. 0n: no route exists. null: could not ask. Never estimated. */
  quote(inputMint: string, outputMint: string, rawAmount: bigint): Promise<bigint | null>;
  decimals(mint: string): Promise<number | null>;
  /** False unless mint and freeze authority are both confirmed revoked. */
  authoritiesRevoked(mint: string): Promise<boolean>;
}

interface DexPair {
  pairAddress: string;
  baseToken: { address: string };
  quoteToken: { symbol: string };
  liquidity?: { usd?: number };
}

export const USDC = USDC_MINT;
export const USDC_DECIMALS = 6;

const GECKO_GAP_MS = 6500;
const GECKO_BACKOFF_MS = 40_000;

export class LiveMarket implements Market {
  private nextGecko = 0;
  private readonly candleCache = new Map<string, { boundary: number; candles: Candle[] }>();
  private solCache: { day: number; closes: number[] } | null = null;

  constructor(
    private readonly rpc: SolanaRpcClient,
    private readonly quoteUrl: string,
    private readonly apiKey: string
  ) {}

  private poolCache: { at: number; pools: Map<string, PoolInfo> } | null = null;

  async pools(mints: string[]): Promise<Map<string, PoolInfo>> {
    const cache = this.poolCache;
    if (cache && Date.now() - cache.at < 3_600_000 && mints.every((m) => cache.pools.has(m))) return cache.pools;
    const out = new Map<string, PoolInfo>();
    for (const mint of mints) {
      const res = await httpClient.fetchJson<DexPair[]>(`https://api.dexscreener.com/token-pairs/v1/solana/${mint}`);
      if (!res.ok) continue;
      const best = res.data
        .filter((p) => p.baseToken.address === mint && ["SOL", "USDC"].includes(p.quoteToken.symbol))
        .sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0))[0];
      if (best) out.set(mint, { pool: best.pairAddress, liquidityUsd: best.liquidity?.usd ?? 0 });
    }
    if (out.size === mints.length) this.poolCache = { at: Date.now(), pools: out };
    return out;
  }

  async liquidity(pool: string): Promise<number | null> {
    const res = await httpClient.fetchJson<{ pairs?: DexPair[] | null }>(`https://api.dexscreener.com/latest/dex/pairs/solana/${pool}`);
    return (res.ok ? res.data.pairs?.[0]?.liquidity?.usd : null) ?? null;
  }

  async candles(mint: string, pool: string): Promise<Candle[] | null> {
    const now = Math.floor(Date.now() / 1000);
    const boundary = Math.floor(now / H4) * H4;
    const key = `${mint}:${pool}`;
    const hit = this.candleCache.get(key);
    if (hit?.boundary === boundary) return hit.candles;

    const url = `https://api.geckoterminal.com/api/v2/networks/solana/pools/${pool}/ohlcv/hour?aggregate=4&limit=1000&currency=usd&token=${mint}`;
    const list = await this.ohlcv(url);
    if (!list?.length) return null;
    const candles = list
      .map(([t, o, h, l, c, v]) => ({ t, o, h, l, c, v }))
      .filter((k) => k.t + H4 <= now && k.c > 0)
      .sort((a, b) => a.t - b.t);
    // Just after a boundary the newest candle may still be settling: don't cache it yet.
    if (now - boundary > 120) this.candleCache.set(key, { boundary, candles });
    return candles;
  }

  /**
   * GeckoTerminal's free tier allows only a handful of requests a minute, so space
   * them out and wait out a 429. The shared client gives up too early for that.
   */
  private async ohlcv(url: string): Promise<number[][] | null> {
    for (let attempt = 0; attempt < 3; attempt++) {
      await sleep(Math.max(0, this.nextGecko - Date.now()));
      this.nextGecko = Date.now() + GECKO_GAP_MS;
      const res = await fetch(url, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
      if (res?.ok) {
        const body = (await res.json()) as { data?: { attributes?: { ohlcv_list?: number[][] } } };
        return body.data?.attributes?.ohlcv_list ?? null;
      }
      if (res && res.status !== 429 && res.status < 500) return null;
      this.nextGecko = Date.now() + GECKO_BACKOFF_MS;
    }
    return null;
  }

  /** Finished 5-minute candles of the last day or so, oldest first; null when the source failed. */
  async candles5m(id: string, pool: string): Promise<Candle[] | null> {
    const { chain, address } = splitCoin(id);
    const url = `https://api.geckoterminal.com/api/v2/networks/${CHAINS[chain].gecko}/pools/${pool}/ohlcv/minute?aggregate=5&limit=300&currency=usd&token=${address}`;
    const list = await this.ohlcv(url);
    if (!list?.length) return null;
    const now = Math.floor(Date.now() / 1000);
    return list
      .map(([t, o, h, l, c, v]) => ({ t, o, h, l, c, v }))
      .filter((k) => k.t + 300 <= now && k.c > 0)
      .sort((a, b) => a.t - b.t);
  }

  async solDailyCloses(): Promise<number[] | null> {
    const now = Date.now();
    const day = Math.floor(now / 86_400_000);
    if (this.solCache?.day === day) return this.solCache.closes;
    const res = await httpClient.fetchJson<Array<[number, string, string, string, string, string, number]>>(
      "https://data-api.binance.vision/api/v3/klines?symbol=SOLUSDT&interval=1d&limit=120"
    );
    if (!res.ok) return null;
    const closes = res.data.filter((k) => k[6] < now).map((k) => Number(k[4]));
    if (now % 86_400_000 > 120_000) this.solCache = { day, closes };
    return closes;
  }

  async quote(inputMint: string, outputMint: string, rawAmount: bigint): Promise<bigint | null> {
    const url = new URL(this.quoteUrl);
    url.searchParams.set("inputMint", inputMint);
    url.searchParams.set("outputMint", outputMint);
    url.searchParams.set("amount", rawAmount.toString());
    url.searchParams.set("slippageBps", "100");
    const res = await httpClient.fetchJson<{ outAmount?: string }>(url.toString(), {
      priority: "high",
      retries: 1,
      headers: this.apiKey ? { "x-api-key": this.apiKey } : {},
    });
    if (res.ok) return res.data.outAmount ? BigInt(res.data.outAmount) : null;
    return /NO_ROUTES_FOUND|COULD_NOT_FIND_ANY_ROUTE|TOKEN_NOT_TRADABLE/.test(res.error) ? 0n : null;
  }

  async decimals(mint: string): Promise<number | null> {
    return (await this.rpc.getTokenAuthorities(mint).catch(() => null))?.decimals ?? null;
  }

  async authoritiesRevoked(mint: string): Promise<boolean> {
    const a = await this.rpc.getTokenAuthorities(mint).catch(() => null);
    return a?.mintAuthorityRevoked === true && a.freezeAuthorityRevoked === true;
  }
}
