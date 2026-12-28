import { cached } from "./cache";
import {
  isChainId,
  isDexScreenerPairUrl,
  isSafeHttpsUrl,
  isTokenAddress,
  normalizeAddress,
  tokenKey,
} from "./chains";
import type { RadarPayload, RadarToken, Timeframe, WatchItem } from "./types";

const DEX_ORIGIN = "https://api.dexscreener.com";
const TIMEFRAMES: Timeframe[] = ["m5", "h1", "h6", "h24"];
const MAX_ENRICH_PER_CHAIN = 90;

type BoostItem = {
  chainId?: string;
  tokenAddress?: string;
  amount?: number;
  totalAmount?: number;
  icon?: string;
  description?: string;
  url?: string;
};

type ProfileItem = {
  chainId?: string;
  tokenAddress?: string;
  icon?: string;
  description?: string;
  url?: string;
};

type DexPair = {
  chainId?: string;
  dexId?: string;
  url?: string;
  pairAddress?: string;
  baseToken?: { address?: string; name?: string; symbol?: string };
  quoteToken?: { address?: string; name?: string; symbol?: string };
  priceUsd?: string;
  txns?: Partial<Record<Timeframe, { buys?: number; sells?: number }>>;
  volume?: Partial<Record<Timeframe, number>>;
  priceChange?: Partial<Record<Timeframe, number>>;
  liquidity?: { usd?: number };
  fdv?: number;
  marketCap?: number;
  pairCreatedAt?: number;
  info?: { imageUrl?: string };
  boosts?: { active?: number };
};

type TokenMeta = {
  chainId: string;
  address: string;
  icon?: string;
  description?: string;
  boosted: boolean;
  boostAmount: number | null;
  sources: RadarToken["sources"];
};

async function fetchJson<T>(path: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(`${DEX_ORIGIN}${path}`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "MemecoinRadar/1.0",
      },
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`DEX Screener ${path} failed: ${response.status}`);
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function resolveIcon(icon: string | undefined, pairImage: string | undefined): string | null {
  if (isSafeHttpsUrl(pairImage)) return pairImage;
  if (isSafeHttpsUrl(icon)) return icon;
  if (icon && /^[A-Za-z0-9_-]{6,80}$/.test(icon)) {
    return `https://cdn.dexscreener.com/cms/images/${icon}?width=128&height=128&fit=crop&quality=95&format=auto`;
  }
  return null;
}

function emptyTxns(): RadarToken["txns"] {
  return {
    m5: { buys: 0, sells: 0 },
    h1: { buys: 0, sells: 0 },
    h6: { buys: 0, sells: 0 },
    h24: { buys: 0, sells: 0 },
  };
}

function countChains(tokens: RadarToken[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const token of tokens) {
    counts[token.chainId] = (counts[token.chainId] ?? 0) + 1;
  }
  return counts;
}

function mapPair(
  pair: DexPair,
  meta: TokenMeta | undefined,
  source: RadarToken["sources"][number],
): RadarToken | null {
  const chainId = pair.chainId;
  const address = pair.baseToken?.address;
  if (!chainId || !address || !isTokenAddress(chainId, address)) return null;

  const pairPath = pair.pairAddress || address;
  const pairUrl = isDexScreenerPairUrl(pair.url)
    ? pair.url
    : `https://dexscreener.com/${encodeURIComponent(chainId)}/${encodeURIComponent(pairPath)}`;

  const txns = emptyTxns();
  const priceChange = { m5: null, h1: null, h6: null, h24: null } as RadarToken["priceChange"];
  const volume = { m5: null, h1: null, h6: null, h24: null } as RadarToken["volume"];

  for (const frame of TIMEFRAMES) {
    txns[frame] = {
      buys: pair.txns?.[frame]?.buys ?? 0,
      sells: pair.txns?.[frame]?.sells ?? 0,
    };
    priceChange[frame] = asNumber(pair.priceChange?.[frame]);
    volume[frame] = asNumber(pair.volume?.[frame]);
  }

  const marketCap = asNumber(pair.marketCap);
  const fdv = asNumber(pair.fdv);
  const liquidityUsd = asNumber(pair.liquidity?.usd);
  const denom = marketCap ?? fdv;
  const liqMcapRatio =
    liquidityUsd != null && denom != null && denom > 0 ? (liquidityUsd / denom) * 100 : null;

  const boostFromPair = asNumber(pair.boosts?.active);
  const boostAmount = Math.max(meta?.boostAmount ?? 0, boostFromPair ?? 0) || null;
  const boosted = Boolean(meta?.boosted || (boostFromPair != null && boostFromPair > 0));

  return {
    chainId,
    address,
    name: pair.baseToken?.name?.trim() || "Unknown",
    symbol: pair.baseToken?.symbol?.trim() || "???",
    iconUrl: resolveIcon(meta?.icon, pair.info?.imageUrl),
    pairAddress: pair.pairAddress ?? "",
    pairUrl,
    dexId: pair.dexId ?? "unknown",
    quoteSymbol: pair.quoteToken?.symbol ?? "",
    priceUsd: asNumber(pair.priceUsd),
    priceChange,
    marketCap,
    fdv,
    liquidityUsd,
    liqMcapRatio,
    volume,
    txns,
    pairCreatedAt: asNumber(pair.pairCreatedAt),
    boosted,
    boostAmount,
    description: meta?.description?.trim() || null,
    sources: meta?.sources?.length ? meta.sources : [source],
  };
}

function pickBestPairs(pairs: DexPair[], wanted?: Set<string>): Map<string, DexPair> {
  const best = new Map<string, DexPair>();
  for (const pair of pairs) {
    const chainId = pair.chainId;
    const address = pair.baseToken?.address;
    if (!chainId || !address || !isTokenAddress(chainId, address)) continue;
    const key = tokenKey(chainId, address);
    if (wanted && !wanted.has(key)) continue;

    const current = best.get(key);
    const liquidity = pair.liquidity?.usd ?? 0;
    const currentLiquidity = current?.liquidity?.usd ?? -1;
    if (!current || liquidity > currentLiquidity) {
      best.set(key, pair);
    }
  }
  return best;
}

async function enrichByChain(groups: Map<string, string[]>): Promise<DexPair[]> {
  const jobs: Array<Promise<DexPair[]>> = [];

  for (const [chainId, addresses] of groups) {
    if (!isChainId(chainId)) continue;
    const unique = [...new Set(addresses.filter((address) => isTokenAddress(chainId, address)))].slice(
      0,
      MAX_ENRICH_PER_CHAIN,
    );
    for (let i = 0; i < unique.length; i += 30) {
      const batch = unique.slice(i, i + 30);
      const path = `/tokens/v1/${encodeURIComponent(chainId)}/${batch.map(encodeURIComponent).join(",")}`;
      jobs.push(
        cached(`tokens:${chainId}:${batch.map((address) => normalizeAddress(chainId, address)).join(",")}`, () =>
          fetchJson<DexPair[]>(path),
        ).then((pairs) => (Array.isArray(pairs) ? pairs : [])),
      );
    }
  }

  const results = await Promise.all(jobs);
  return results.flat();
}

function collectMeta(
  top: BoostItem[],
  latest: BoostItem[],
  profiles: ProfileItem[],
): Map<string, TokenMeta> {
  const meta = new Map<string, TokenMeta>();

  const upsert = (
    item: { chainId?: string; tokenAddress?: string; icon?: string; description?: string },
    source: RadarToken["sources"][number],
    boosted: boolean,
    boostAmount: number | null,
  ) => {
    const chainId = item.chainId;
    const address = item.tokenAddress;
    if (!chainId || !address || !isTokenAddress(chainId, address)) return;

    const key = tokenKey(chainId, address);
    const current = meta.get(key);
    if (!current) {
      meta.set(key, {
        chainId,
        address,
        icon: item.icon,
        description: item.description,
        boosted,
        boostAmount,
        sources: [source],
      });
      return;
    }
    if (!current.sources.includes(source)) current.sources.push(source);
    current.boosted = current.boosted || boosted;
    current.boostAmount = Math.max(current.boostAmount ?? 0, boostAmount ?? 0) || current.boostAmount;
    current.icon = current.icon || item.icon;
    current.description = current.description || item.description;
  };

  for (const item of top) {
    upsert(item, "topBoost", true, asNumber(item.totalAmount) ?? asNumber(item.amount));
  }
  for (const item of latest) {
    upsert(item, "latestBoost", true, asNumber(item.totalAmount) ?? asNumber(item.amount));
  }
  for (const item of profiles) {
    upsert(item, "profile", false, null);
  }

  return meta;
}

function groupAddresses(items: Array<{ chainId: string; address: string }>): Map<string, string[]> {
  const groups = new Map<string, string[]>();
  for (const item of items) {
    const list = groups.get(item.chainId) ?? [];
    list.push(item.address);
    groups.set(item.chainId, list);
  }
  return groups;
}

export async function loadRadar(): Promise<RadarPayload> {
  return cached("radar", async () => {
    const [top, latest, profiles] = await Promise.all([
      fetchJson<BoostItem[]>("/token-boosts/top/v1"),
      fetchJson<BoostItem[]>("/token-boosts/latest/v1"),
      fetchJson<ProfileItem[]>("/token-profiles/latest/v1"),
    ]);

    const meta = collectMeta(
      Array.isArray(top) ? top : [],
      Array.isArray(latest) ? latest : [],
      Array.isArray(profiles) ? profiles : [],
    );
    const items = [...meta.values()];
    const pairs = await enrichByChain(groupAddresses(items));
    const wanted = new Set(items.map((item) => tokenKey(item.chainId, item.address)));
    const best = pickBestPairs(pairs, wanted);

    const tokens: RadarToken[] = [];
    for (const item of items) {
      const pair = best.get(tokenKey(item.chainId, item.address));
      if (!pair) continue;
      const mapped = mapPair(pair, item, "profile");
      if (mapped) tokens.push(mapped);
    }

    return {
      updatedAt: Date.now(),
      tokens,
      chainCounts: countChains(tokens),
    };
  });
}

export async function searchPairs(query: string): Promise<RadarPayload> {
  return cached(`search:${query.toLowerCase()}`, async () => {
    const payload = await fetchJson<{ pairs?: DexPair[] }>(
      `/latest/dex/search?q=${encodeURIComponent(query)}`,
    );
    const pairs = Array.isArray(payload.pairs) ? payload.pairs : [];
    const best = pickBestPairs(pairs);
    const tokens = [...best.values()]
      .map((pair) => mapPair(pair, undefined, "search"))
      .filter((token): token is RadarToken => token != null)
      .sort((a, b) => (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0));

    return {
      updatedAt: Date.now(),
      tokens,
      chainCounts: countChains(tokens),
    };
  });
}

export async function loadTokens(items: WatchItem[]): Promise<RadarPayload> {
  const unique: WatchItem[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (!isTokenAddress(item.chainId, item.address)) continue;
    const key = tokenKey(item.chainId, item.address);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
    if (unique.length >= 30) break;
  }

  if (unique.length === 0) {
    return { updatedAt: Date.now(), tokens: [], chainCounts: {} };
  }

  const cacheKey = `watch:${unique
    .map((item) => tokenKey(item.chainId, item.address))
    .sort()
    .join(",")}`;

  return cached(cacheKey, async () => {
    const pairs = await enrichByChain(groupAddresses(unique));
    const wanted = new Set(unique.map((item) => tokenKey(item.chainId, item.address)));
    const best = pickBestPairs(pairs, wanted);
    const tokens = unique
      .map((item) => {
        const pair = best.get(tokenKey(item.chainId, item.address));
        return pair ? mapPair(pair, undefined, "watchlist") : null;
      })
      .filter((token): token is RadarToken => token != null);

    return {
      updatedAt: Date.now(),
      tokens,
      chainCounts: countChains(tokens),
    };
  });
}
