import { SOL_MINT } from "../types.js";
import { httpClient } from "./http.js";

const SOL_QUOTE_SYMBOLS = new Set(["SOL", "WSOL"]);

export interface DexScreenerPair {
  chainId: string;
  dexId: string;
  url?: string;
  pairAddress: string;
  baseToken: { address: string; name: string; symbol: string };
  quoteToken: { address: string; name: string; symbol: string };
  priceNative?: string;
  priceUsd?: string;
  txns?: {
    m5?: { buys: number; sells: number };
    h1?: { buys: number; sells: number };
    h24?: { buys: number; sells: number };
  };
  volume?: { m5?: number; h1?: number; h24?: number };
  liquidity?: { usd?: number; base?: number; quote?: number };
  fdv?: number;
  marketCap?: number;
  pairCreatedAt?: number;
  info?: {
    imageUrl?: string;
    header?: string;
    openGraph?: string;
  };
}

export interface ParsedTokenPool {
  mint: string;
  symbol: string;
  name: string;
  primaryPool: string;
  quoteMint: string;
  quoteSymbol: string;
  liquidityUsd: number;
  marketCapUsd: number;
  fdvUsd: number;
  volume24hUsd: number;
  priceUsd: number;
  priceInQuote: number;
  oldestPoolCreatedAt: number;
  rawFingerprint: string;
  imageUrl: string | null;
  pairUrl: string | null;
}

export function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export async function fetchDexScreenerTokensBatch(
  mints: string[],
  onRateLimit?: (host: string, retryAfterMs: number) => void
): Promise<{ pairs: DexScreenerPair[]; rateLimited: boolean; error?: string }> {
  if (mints.length === 0) return { pairs: [], rateLimited: false };
  const batch = mints.slice(0, 30);
  const url = `https://api.dexscreener.com/tokens/v1/solana/${batch.join(",")}`;
  const res = await httpClient.fetchJson<DexScreenerPair[]>(url, {
    priority: "normal",
    timeoutMs: 8000,
    onRateLimit,
  });
  if (!res.ok) {
    return { pairs: [], rateLimited: res.rateLimited, error: res.error };
  }
  const pairs = Array.isArray(res.data) ? res.data : [];
  return { pairs, rateLimited: false };
}

export async function discoverSolanaMints(): Promise<string[]> {
  const discovered = new Set<string>();
  const url = "https://api.dexscreener.com/token-boosts/top/v1";
  const res = await httpClient.fetchJson<Array<{ chainId?: string; tokenAddress?: string }>>(url, {
    priority: "normal",
    timeoutMs: 8000,
    retries: 1,
  });
  if (res.ok && Array.isArray(res.data)) {
    for (const item of res.data) {
      if (item.chainId === "solana" && item.tokenAddress) {
        discovered.add(item.tokenAddress);
      }
    }
  }
  return Array.from(discovered).slice(0, 20);
}

/**
 * Aggregates DexScreener pairs by base mint.
 * Uses SOL/WSOL-quoted pairs ONLY so priceInQuote is strictly denominated in SOL
 * and matches Jupiter SOL quotes without currency mismatch.
 * Pool age is still computed from the oldest pair across all Solana pools for that mint.
 */
export function aggregatePairsByMint(pairs: DexScreenerPair[]): Map<string, ParsedTokenPool> {
  const oldestByMint = new Map<string, number>();
  const imageByMint = new Map<string, string>();
  const solPoolsByMint = new Map<string, DexScreenerPair[]>();
  const now = Date.now();

  for (const p of pairs) {
    if (p.chainId !== "solana" || !p.baseToken?.address) continue;
    const mint = p.baseToken.address;
    if (p.pairCreatedAt && p.pairCreatedAt > 0) {
      const prev = oldestByMint.get(mint) ?? now;
      if (p.pairCreatedAt < prev) oldestByMint.set(mint, p.pairCreatedAt);
    }
    if (p.info?.imageUrl && !imageByMint.has(mint)) {
      imageByMint.set(mint, p.info.imageUrl);
    }
    const quoteSym = (p.quoteToken?.symbol || "").toUpperCase();
    if (!SOL_QUOTE_SYMBOLS.has(quoteSym)) continue;
    const list = solPoolsByMint.get(mint) ?? [];
    list.push(p);
    solPoolsByMint.set(mint, list);
  }

  const result = new Map<string, ParsedTokenPool>();

  for (const [mint, list] of solPoolsByMint.entries()) {
    list.sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0));
    const best = list[0];
    if (!best) continue;

    const priceUsd = Number(best.priceUsd ?? 0);
    const priceInQuote = Number(best.priceNative ?? 0);
    if (!Number.isFinite(priceUsd) || priceUsd <= 0 || !Number.isFinite(priceInQuote) || priceInQuote <= 0) {
      continue;
    }

    const fp = [
      best.pairAddress,
      best.priceUsd ?? "",
      best.priceNative ?? "",
      best.volume?.m5 ?? "",
      best.txns?.m5?.buys ?? "",
      best.txns?.m5?.sells ?? "",
      best.liquidity?.usd ?? "",
    ].join("|");

    result.set(mint, {
      mint,
      symbol: best.baseToken.symbol || mint.slice(0, 6),
      name: best.baseToken.name || best.baseToken.symbol || mint.slice(0, 6),
      primaryPool: best.pairAddress,
      quoteMint: best.quoteToken?.address || SOL_MINT,
      quoteSymbol: "SOL",
      liquidityUsd: Number(best.liquidity?.usd ?? 0),
      marketCapUsd: Number(best.marketCap ?? best.fdv ?? 0),
      fdvUsd: Number(best.fdv ?? best.marketCap ?? 0),
      volume24hUsd: Number(best.volume?.h24 ?? 0),
      priceUsd,
      priceInQuote,
      oldestPoolCreatedAt: oldestByMint.get(mint) ?? now,
      rawFingerprint: fp,
      imageUrl: best.info?.imageUrl ?? imageByMint.get(mint) ?? null,
      pairUrl: best.url ?? `https://dexscreener.com/solana/${mint}`,
    });
  }

  return result;
}
