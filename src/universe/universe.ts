import type { SniperDatabase } from "../db/database.js";
import {
  aggregatePairsByMint,
  chunkArray,
  discoverSolanaMints,
  fetchDexScreenerTokensBatch,
} from "../sources/dexscreener.js";
import type { SolanaRpcClient } from "../sources/solana-rpc.js";
import type { TokenMeta } from "../types.js";

// Seed list of established Solana tokens so the dashboard has live data immediately on launch
export const ESTABLISHED_SEED_MINTS: string[] = [
  "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", // BONK
  "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm", // WIF
  "7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr", // POPCAT
  "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",  // JUP
  "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R", // RAY
  "orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE",  // ORCA
  "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3", // PYTH
  "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL",  // JTO
  "ukHH6c7mMyiWCf1b9pnWe25TSpkDDt3H5pQZgZ74J82",  // BOME
  "MEW1gQWJ3nEXg2qgERiKu7FAFj79PHvQVREQUzScPP5",  // MEW
  "2qEHjDLDLbuBgRYvsxhc5D6uDWAivNFZGan56P1tpump", // PNUT
  "ED5nyyWEzpPPiWimP8vYm7sD7TD3LAt3Q3gRTWHzPJBY", // MOODENG
  "9BB6NFEcjBCtnNLFko2FqVQBq8HHM13kCyYcdQbgpump", // FARTCOIN
  "GJAFwWjJ3vnTsrQVabjBVK2TYB1YtRCQXRDfDgUnpump", // ACT
  "rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof",  // RENDER
  "hntyVP6YFm1Hg25TN9WGLqM12b8TQmcknKrdu1oxWux",  // HNT
  "2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv", // PENGU
  "6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN", // TRUMP
];

export class UniverseManager {
  private readonly tokens = new Map<string, TokenMeta>();
  private timer: NodeJS.Timeout | null = null;
  private refreshing = false;

  constructor(
    private readonly db: SniperDatabase,
    private readonly rpc: SolanaRpcClient,
    private readonly refreshIntervalMs = 600_000,
    private readonly onUniverseUpdated?: (mints: string[]) => void
  ) {
    // Load previously cached tokens from SQLite on boot
    for (const t of this.db.listTokens()) {
      this.tokens.set(t.mint, t);
    }
  }

  getToken(mint: string): TokenMeta | undefined {
    return this.tokens.get(mint);
  }

  listTokens(): TokenMeta[] {
    return Array.from(this.tokens.values()).sort((a, b) => b.liquidityUsd - a.liquidityUsd);
  }

  getTrackedMints(): string[] {
    const mints = Array.from(this.tokens.keys());
    return mints.length > 0 ? mints : [...ESTABLISHED_SEED_MINTS];
  }

  markUnreliable(mint: string, untilMs: number): void {
    const t = this.tokens.get(mint);
    if (!t) return;
    t.unreliableUntil = Math.max(t.unreliableUntil ?? 0, untilMs);
    this.db.upsertToken(t);
  }

  start(): void {
    void this.refresh();
    this.timer = setInterval(() => {
      void this.refresh();
    }, this.refreshIntervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async refresh(): Promise<void> {
    if (this.refreshing) return;
    this.refreshing = true;
    try {
      const discovered = await discoverSolanaMints().catch(() => []);
      const candidateMints = Array.from(new Set([...ESTABLISHED_SEED_MINTS, ...discovered])).slice(0, 60);
      const batches = chunkArray(candidateMints, 30);
      const now = Date.now();

      for (const batch of batches) {
        const res = await fetchDexScreenerTokensBatch(batch);
        if (res.error || res.rateLimited) continue;
        const parsed = aggregatePairsByMint(res.pairs);

        for (const [mint, info] of parsed.entries()) {
          const existing = this.tokens.get(mint);
          const poolAgeDays = Math.max(0, (now - info.oldestPoolCreatedAt) / (1000 * 60 * 60 * 24));
          const meta: TokenMeta = {
            mint,
            symbol: info.symbol,
            name: info.name,
            primaryPool: info.primaryPool,
            quoteMint: info.quoteMint,
            quoteSymbol: info.quoteSymbol,
            liquidityUsd: info.liquidityUsd,
            marketCapUsd: info.marketCapUsd,
            fdvUsd: info.fdvUsd,
            volume24hUsd: info.volume24hUsd,
            poolCreatedAt: info.oldestPoolCreatedAt,
            poolAgeDays: Number(poolAgeDays.toFixed(1)),
            decimals: existing?.decimals ?? 6,
            mintAuthorityRevoked: existing?.mintAuthorityRevoked ?? null,
            freezeAuthorityRevoked: existing?.freezeAuthorityRevoked ?? null,
            authorityCheckedAt: existing?.authorityCheckedAt ?? null,
            lastUpdatedAt: now,
            unreliableUntil: existing?.unreliableUntil ?? null,
            priceUsd: info.priceUsd,
            priceInQuote: info.priceInQuote,
            imageUrl: info.imageUrl ?? existing?.imageUrl ?? null,
            pairUrl: info.pairUrl ?? existing?.pairUrl ?? `https://dexscreener.com/solana/${mint}`,
          };
          this.tokens.set(mint, meta);
          this.db.upsertToken(meta);
        }
      }

      // Gently enrich authority info for top tokens lacking recent check (1h TTL)
      const stale = this.listTokens()
        .filter((t) => !t.authorityCheckedAt || now - t.authorityCheckedAt > 3_600_000)
        .slice(0, 10);

      for (const t of stale) {
        const auth = await this.rpc.getTokenAuthorities(t.mint).catch(() => null);
        if (auth) {
          t.decimals = auth.decimals;
          t.mintAuthorityRevoked = auth.mintAuthorityRevoked;
          t.freezeAuthorityRevoked = auth.freezeAuthorityRevoked;
          t.authorityCheckedAt = auth.checkedAt;
          this.tokens.set(t.mint, t);
          this.db.upsertToken(t);
        }
      }

      this.onUniverseUpdated?.(this.getTrackedMints());
    } finally {
      this.refreshing = false;
    }
  }

  async ensureAuthoritiesFresh(mint: string): Promise<TokenMeta | undefined> {
    const t = this.tokens.get(mint);
    if (!t) return undefined;
    const now = Date.now();
    if (!t.authorityCheckedAt || now - t.authorityCheckedAt > 3_600_000) {
      const auth = await this.rpc.getTokenAuthorities(mint).catch(() => null);
      if (auth) {
        t.decimals = auth.decimals;
        t.mintAuthorityRevoked = auth.mintAuthorityRevoked;
        t.freezeAuthorityRevoked = auth.freezeAuthorityRevoked;
        t.authorityCheckedAt = auth.checkedAt;
        this.tokens.set(mint, t);
        this.db.upsertToken(t);
      }
    }
    return t;
  }
}
