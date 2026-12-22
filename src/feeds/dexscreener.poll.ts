import crypto from "node:crypto";
import { aggregatePairsByMint, chunkArray, fetchDexScreenerTokensBatch } from "../sources/dexscreener.js";
import type { FeedHealth, PriceTick } from "../types.js";
import type { DataFeed, RateLimitHandler, TickHandler } from "./types.js";

export class DexScreenerPollFeed implements DataFeed {
  public readonly name = "dexscreener-poll";
  private mints: string[] = [];
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private polling = false;
  private handlers: TickHandler[] = [];
  private rateLimitHandlers: RateLimitHandler[] = [];

  // SHA-256 fingerprint per mint to detect CDN cache repeats
  private readonly lastHashByMint = new Map<string, string>();
  private readonly tickTimestamps: number[] = [];

  private health: FeedHealth = {
    source: "dexscreener-poll",
    status: "healthy",
    lastTickTs: null,
    ticksPerMin: 0,
    duplicateCount: 0,
    errorCount: 0,
    rateLimitedUntil: null,
    message: "Initialized",
  };

  constructor(private readonly pollIntervalMs = 3000) {}

  setMints(mints: string[]): void {
    this.mints = Array.from(new Set(mints));
  }

  onTick(handler: TickHandler): void {
    this.handlers.push(handler);
  }

  onRateLimit(handler: RateLimitHandler): void {
    this.rateLimitHandlers.push(handler);
  }

  getHealth(): FeedHealth {
    const now = Date.now();
    this.pruneTickTimestamps(now);
    const status =
      this.health.rateLimitedUntil && now < this.health.rateLimitedUntil
        ? "degraded"
        : this.health.status;
    return {
      ...this.health,
      status,
      ticksPerMin: this.tickTimestamps.length,
    };
  }

  /**
   * Pure helper exported for unit testing CDN cache dedupe.
   */
  shouldEmitPayload(mint: string, rawFingerprint: string): boolean {
    const hash = crypto.createHash("sha256").update(rawFingerprint).digest("hex");
    const prev = this.lastHashByMint.get(mint);
    if (prev === hash) {
      this.health.duplicateCount += 1;
      return false;
    }
    this.lastHashByMint.set(mint, hash);
    return true;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    void this.pollOnce();
    this.timer = setInterval(() => {
      void this.pollOnce();
    }, this.pollIntervalMs);
  }

  stop(): void {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private pruneTickTimestamps(now: number): void {
    const cutoff = now - 60_000;
    while (this.tickTimestamps.length > 0 && this.tickTimestamps[0]! < cutoff) {
      this.tickTimestamps.shift();
    }
  }

  async pollOnce(): Promise<void> {
    if (this.polling || this.mints.length === 0) return;
    this.polling = true;
    try {
      const batches = chunkArray(this.mints, 30);
      let hadError = false;
      let rateLimited = false;

      for (const batch of batches) {
        if (!this.running) break;
        const res = await fetchDexScreenerTokensBatch(batch, (_host, retryMs) => {
          const until = Date.now() + Math.max(retryMs, 60_000);
          this.health.rateLimitedUntil = until;
          for (const cb of this.rateLimitHandlers) cb(batch, until);
        });

        if (res.rateLimited) {
          rateLimited = true;
          this.health.errorCount += 1;
          this.health.status = "degraded";
          this.health.message = "Rate limited (HTTP 429) — backing off 60s";
          const until = Date.now() + 60_000;
          this.health.rateLimitedUntil = until;
          for (const cb of this.rateLimitHandlers) cb(batch, until);
          break;
        }

        if (res.error) {
          hadError = true;
          this.health.errorCount += 1;
          this.health.message = res.error;
          continue;
        }

        const parsedMap = aggregatePairsByMint(res.pairs);
        const now = Date.now();

        for (const [mint, info] of parsedMap.entries()) {
          // Detect CDN cache repeats: duplicate payload hash = no new tick
          if (!this.shouldEmitPayload(mint, info.rawFingerprint)) {
            continue;
          }

          const tick: PriceTick = {
            mint,
            pool: info.primaryPool,
            priceUsd: info.priceUsd,
            priceInQuote: info.priceInQuote,
            quoteMint: info.quoteMint,
            recvTs: now,
            source: this.name,
          };

          this.health.lastTickTs = now;
          this.tickTimestamps.push(now);
          for (const h of this.handlers) {
            h(tick);
          }
        }
      }

      if (!rateLimited && !hadError) {
        this.health.status = "healthy";
        this.health.message = `Polling ${this.mints.length} tokens in ${batches.length} batch(es)`;
      } else if (hadError && !rateLimited) {
        this.health.status = this.health.errorCount >= 5 ? "down" : "degraded";
      }
    } finally {
      this.polling = false;
    }
  }
}
