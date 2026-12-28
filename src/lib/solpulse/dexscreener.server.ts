import { CHAIN_IDS, coinId, isChain, type ChainId, type Coin, type CoinPrices } from "./chains";
import { isBarSource } from "./bar-source.js";
import type { DexRow, TokenSocial } from "./types";

/** The top 100 pairs of one chain: liquidity at least $100k, pool at least 72 hours old. */
const screenUrl = (chain: ChainId, rank: "trendingScoreM5" | "trendingScoreH6") =>
  `wss://io.dexscreener.com/dex/screener/v7/pairs/h6/1?rankBy%5Bkey%5D=${rank}&rankBy%5Border%5D=desc&filters%5BchainIds%5D%5B0%5D=${chain}&filters%5Bliquidity%5D%5Bmin%5D=100000&filters%5BpairAge%5D%5Bmin%5D=72`;

type Field =
  | { field: number; kind: "var"; value: number }
  | { field: number; kind: "f64"; value: number }
  | { field: number; kind: "bytes"; slice: Buffer }; // text or a nested message: the caller knows which

function readVarint(buf: Buffer, index: number): [bigint, number] | null {
  let value = 0n;
  let shift = 0n;
  let cursor = index;
  while (cursor < buf.length && cursor - index < 10) {
    const byte = buf[cursor];
    cursor += 1;
    value |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return [value, cursor];
    shift += 7n;
  }
  return null;
}

function readFields(buf: Buffer): Field[] {
  const fields: Field[] = [];
  let index = 0;
  while (index < buf.length) {
    const key = readVarint(buf, index);
    if (!key) break;
    const field = Number(key[0] >> 3n);
    const wire = Number(key[0] & 7n);
    index = key[1];
    if (field <= 0 || field > 80) break;
    if (wire === 0) {
      const raw = readVarint(buf, index);
      if (!raw) break;
      index = raw[1];
      const asNumber = Number(raw[0]);
      if (!Number.isFinite(asNumber)) break;
      fields.push({ field, kind: "var", value: asNumber });
    } else if (wire === 1) {
      if (index + 8 > buf.length) break;
      fields.push({ field, kind: "f64", value: buf.readDoubleLE(index) });
      index += 8;
    } else if (wire === 5) {
      index += 4;
    } else if (wire === 2) {
      const length = readVarint(buf, index);
      if (!length) break;
      index = length[1];
      const size = Number(length[0]);
      if (size < 0 || index + size > buf.length) break;
      fields.push({ field, kind: "bytes", slice: buf.subarray(index, index + size) });
      index += size;
    } else break;
  }
  return fields;
}

function message(fields: Field[], field: number): Field[] | null {
  const found = fields.find((item) => item.field === field && item.kind === "bytes");
  return found && found.kind === "bytes" ? readFields(found.slice) : null;
}

function text(fields: Field[], field: number): string {
  const found = fields.find((item) => item.field === field && item.kind === "bytes");
  return found && found.kind === "bytes" ? found.slice.toString("utf8") : "";
}

function whole(fields: Field[], field: number): number {
  const found = fields.find((item) => item.field === field && item.kind === "var");
  return found && found.kind === "var" ? found.value : 0;
}

function decimal(fields: Field[] | null): number | null {
  if (!fields) return null;
  const found = fields.find((item) => item.field === 1 && item.kind === "f64");
  return found && found.kind === "f64" && Number.isFinite(found.value) ? found.value : null;
}

function socialsFrom(profile: Field[] | null): TokenSocial[] {
  if (!profile) return [];
  const links: TokenSocial[] = [];
  for (const item of profile) {
    if (item.field !== 4 || item.kind !== "bytes") continue;
    const link = readFields(item.slice);
    const url = text(link, 2);
    if (!url.startsWith("http")) continue;
    const label = text(message(link, 1) ?? [], 1).toLowerCase();
    const type = whole(link, 3);
    const host = url.toLowerCase();
    let kind: TokenSocial["kind"] = "website";
    if (host.includes("x.com") || host.includes("twitter.com") || type === 2) kind = "x";
    else if (host.includes("t.me") || host.includes("telegram") || type === 3) kind = "telegram";
    else if (host.includes("instagram.com") || type === 4) kind = "instagram";
    else if (label && label !== "website" && type !== 0) continue;
    if (links.some((entry) => entry.kind === kind)) continue;
    links.push({ kind, url });
  }
  return links;
}

export function decodeScreener(buffer: Buffer, now = Date.now()): DexRow[] {
  const root = readFields(buffer).find((item) => item.kind === "bytes");
  if (!root || root.kind !== "bytes") return [];
  const pairs = readFields(root.slice).filter((item) => item.field === 2 && item.kind === "bytes");
  const rows: DexRow[] = [];
  for (const pair of pairs) {
    if (pair.kind !== "bytes") continue;
    const fields = readFields(pair.slice);
    const chain = text(fields, 6);
    if (!isChain(chain)) continue;
    const base = message(fields, 10);
    const quote = message(fields, 11);
    const price = Number(text(message(fields, 13) ?? [], 1));
    const address = base ? text(base, 1) : "";
    if (!address || !Number.isFinite(price) || price <= 0) continue;
    const created = whole(message(fields, 25) ?? [], 1);
    const createdMs = created > 1e12 ? created : created * 1000;
    const ageDays = createdMs > 0 ? Math.max(0, (now - createdMs) / 86_400_000) : 0;
    const source = {
      feed: text(message(fields, 1) ?? [], 1),
      chain,
      pool: text(fields, 9),
      quote: quote ? text(quote, 1) : "",
    };
    rows.push({
      bars: isBarSource(source) ? source : undefined,
      mint: coinId(chain, address),
      symbol: base ? text(base, 3) || text(base, 2) : address.slice(0, 4),
      name: base ? text(base, 2) || text(base, 3) : "",
      pairAddress: text(fields, 9),
      dexId: text(fields, 7) || "solana",
      quoteSymbol: quote ? text(quote, 3) : "",
      priceUsd: price,
      liquidityUsd: decimal(message(fields, 22)) ?? 0,
      marketCapUsd: decimal(message(fields, 23)) ?? 0,
      poolAgeDays: ageDays,
      change5mPct: decimal(message(message(fields, 21) ?? [], 1)),
      change1hPct: decimal(message(message(fields, 21) ?? [], 2)),
      change6hPct: decimal(message(message(fields, 21) ?? [], 3)),
      change24hPct: decimal(message(message(fields, 21) ?? [], 4)),
      volume24hUsd: decimal(message(message(fields, 18) ?? [], 4)) ?? 0,
      traders24h: whole(message(fields, 17) ?? [], 4),
      buyers5m: whole(message(fields, 15) ?? [], 1),
      socials: socialsFrom(message(fields, 27)),
    });
  }
  const seen = new Set<string>();
  return rows.filter((row) => {
    if (seen.has(row.mint)) return false;
    seen.add(row.mint);
    return true;
  });
}

function screen(url: string): Promise<DexRow[]> {
  return new Promise((resolve, reject) => {
    const Socket = WebSocket as unknown as new (
      url: string,
      options: { headers: Record<string, string> },
    ) => WebSocket;
    const socket = new Socket(url, {
      headers: { Origin: "https://dexscreener.com", "User-Agent": "Mozilla/5.0" },
    });
    const timer = setTimeout(() => {
      socket.close();
      reject(new Error("DEX Screener timed out"));
    }, 8000);
    socket.addEventListener("message", async (event) => {
      const data = event.data;
      const buffer = Buffer.from(data instanceof Blob ? await data.arrayBuffer() : data);
      if (buffer.length < 1000) return;
      clearTimeout(timer);
      socket.close();
      resolve(decodeScreener(buffer));
    });
    socket.addEventListener("error", () => {
      clearTimeout(timer);
      reject(new Error("DEX Screener did not connect"));
    });
  });
}

/** The user's limit. Past it a coin has already run, or DEX Screener has its price wrong. */
export const MAX_CHANGE_24H_PCT = 1000;

/** The first list decides a coin that is in both, so its `trend` says where it was found. */
export function mergeLists(lists: { trend: DexRow["trend"]; rows: DexRow[] }[]): DexRow[] {
  const found = new Map<string, DexRow>();
  for (const { trend, rows } of lists)
    for (const row of rows)
      if (!found.has(row.mint) && (row.change24hPct ?? 0) < MAX_CHANGE_24H_PCT)
        found.set(row.mint, { ...row, trend });
  return [...found.values()];
}

/** One chain: trending over 6 hours, then what only the 5-minute list has. */
async function fetchChain(chain: ChainId): Promise<DexRow[]> {
  const [h6, m5] = await Promise.allSettled([
    screen(screenUrl(chain, "trendingScoreH6")),
    screen(screenUrl(chain, "trendingScoreM5")),
  ]);
  if (h6.status === "rejected" && m5.status === "rejected") throw h6.reason;
  return mergeLists([
    { trend: "6h", rows: h6.status === "fulfilled" ? h6.value : [] },
    { trend: "5m", rows: m5.status === "fulfilled" ? m5.value : [] },
  ]);
}

const CACHE_MS = 30_000;
let cache: { at: number; rows: Promise<DexRow[]> } | null = null;

/**
 * Every chain's list, a chain that does not answer left out. Ten connections a time, so all open
 * pages share one answer for half a minute.
 */
export function fetchTrending(): Promise<DexRow[]> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.rows;
  const rows = Promise.allSettled(CHAIN_IDS.map(fetchChain)).then((all) => {
    const lists = all.flatMap((chain) => (chain.status === "fulfilled" ? [chain.value] : []));
    if (!lists.length) throw new Error("DEX Screener did not answer");
    return lists.flat();
  });
  cache = { at: Date.now(), rows };
  rows.catch(() => (cache = null));
  return rows;
}

const WRAPPED: Record<Coin, string> = {
  SOL: "solana/So11111111111111111111111111111111111111112",
  BNB: "bsc/0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c",
  ETH: "ethereum/0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
};

interface CoinPool {
  baseToken: { address: string };
  priceUsd?: string;
  liquidity?: { usd?: number };
}

/** The price in the deepest pool that sells the coin itself; null when there is none. */
export function deepestPrice(pools: CoinPool[], address: string): number | null {
  const depth = (pool: CoinPool) => pool.liquidity?.usd ?? 0;
  const [best] = pools
    .filter((pool) => pool.baseToken.address.toLowerCase() === address.toLowerCase())
    .sort((a, b) => depth(b) - depth(a));
  const price = Number(best?.priceUsd);
  return price > 0 ? price : null;
}

const coinUsd: CoinPrices = {};
let coinsAt = 0;

/** What one SOL, BNB and ETH cost. A coin that does not answer keeps its last price. */
export async function fetchCoinPrices(): Promise<CoinPrices> {
  if (Date.now() - coinsAt < CACHE_MS) return coinUsd;
  coinsAt = Date.now();
  await Promise.allSettled(
    (Object.keys(WRAPPED) as Coin[]).map(async (coin) => {
      const answer = await fetch(`https://api.dexscreener.com/tokens/v1/${WRAPPED[coin]}`, {
        signal: AbortSignal.timeout(8000),
      });
      const price = deepestPrice(await answer.json(), WRAPPED[coin].split("/")[1]);
      if (price) coinUsd[coin] = price;
    }),
  );
  return coinUsd;
}
