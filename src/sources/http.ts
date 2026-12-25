export interface BucketConfig {
  capacity: number;
  refillPerSec: number;
  reservedHighPriority?: number;
}

class TokenBucket {
  private tokens: number;
  private lastRefillMs: number;
  private blockedUntilMs = 0;

  constructor(private readonly cfg: BucketConfig) {
    this.tokens = cfg.capacity;
    this.lastRefillMs = Date.now();
  }

  private refill(now: number): void {
    const elapsedSec = Math.max(0, (now - this.lastRefillMs) / 1000);
    this.tokens = Math.min(this.cfg.capacity, this.tokens + elapsedSec * this.cfg.refillPerSec);
    this.lastRefillMs = now;
  }

  setBlockedUntil(untilMs: number): void {
    if (untilMs > this.blockedUntilMs) {
      this.blockedUntilMs = untilMs;
    }
  }

  getBlockedUntil(): number {
    return this.blockedUntilMs;
  }

  async acquire(priority: "normal" | "high" = "normal", maxWaitMs = 8000): Promise<boolean> {
    const deadline = Date.now() + maxWaitMs;
    while (Date.now() <= deadline) {
      const now = Date.now();
      if (now < this.blockedUntilMs) {
        const wait = Math.min(this.blockedUntilMs - now, deadline - now);
        if (wait <= 0) return false;
        await sleep(Math.min(wait, 500));
        continue;
      }
      this.refill(now);
      const minRequired =
        priority === "normal" ? 1 + (this.cfg.reservedHighPriority ?? 0) : 1;
      if (this.tokens >= minRequired) {
        this.tokens -= 1;
        return true;
      }
      const deficit = minRequired - this.tokens;
      const waitMs = Math.ceil((deficit / this.cfg.refillPerSec) * 1000);
      await sleep(Math.min(Math.max(waitMs, 50), 500));
    }
    return false;
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Per-host conservative limits (~80% of free tier limits)
const DEFAULT_HOST_LIMITS: Record<string, BucketConfig> = {
  "api.dexscreener.com": { capacity: 12, refillPerSec: 3.5 },
  "api.geckoterminal.com": { capacity: 5, refillPerSec: 0.4 },
  "lite-api.jup.ag": { capacity: 5, refillPerSec: 0.8, reservedHighPriority: 2 },
  "api.jup.ag": { capacity: 5, refillPerSec: 0.8, reservedHighPriority: 2 },
  "quote-api.jup.ag": { capacity: 5, refillPerSec: 0.8, reservedHighPriority: 2 },
  "aggregator-api.kyberswap.com": { capacity: 5, refillPerSec: 2, reservedHighPriority: 2 },
  "api.gopluslabs.io": { capacity: 3, refillPerSec: 0.4 },
  "api.coingecko.com": { capacity: 2, refillPerSec: 0.15 },
  "api.mainnet-beta.solana.com": { capacity: 6, refillPerSec: 2.5, reservedHighPriority: 2 },
};

export interface RateLimitedFetchOptions {
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  body?: string;
  priority?: "normal" | "high";
  timeoutMs?: number;
  retries?: number;
  onRateLimit?: (host: string, retryAfterMs: number) => void;
}

export class HttpRateLimitedClient {
  private readonly buckets = new Map<string, TokenBucket>();

  private getBucket(host: string): TokenBucket {
    let bucket = this.buckets.get(host);
    if (!bucket) {
      const cfg = DEFAULT_HOST_LIMITS[host] ?? { capacity: 6, refillPerSec: 2 };
      bucket = new TokenBucket(cfg);
      this.buckets.set(host, bucket);
    }
    return bucket;
  }

  getHostBlockedUntil(host: string): number {
    return this.getBucket(host).getBlockedUntil();
  }

  async fetchJson<T>(url: string, options: RateLimitedFetchOptions = {}): Promise<{ ok: true; data: T; status: number } | { ok: false; status: number; rateLimited: boolean; error: string }> {
    const parsed = new URL(url);
    const host = parsed.host;
    const bucket = this.getBucket(host);
    const retries = options.retries ?? 2;
    const timeoutMs = options.timeoutMs ?? 8000;

    for (let attempt = 0; attempt <= retries; attempt++) {
      const acquired = await bucket.acquire(options.priority ?? "normal", timeoutMs);
      if (!acquired) {
        return { ok: false, status: 429, rateLimited: true, error: `Local rate limiter busy for ${host}` };
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const res = await fetch(url, {
          method: options.method ?? "GET",
          headers: {
            Accept: "application/json",
            "User-Agent": "solana-sniper-shadow/0.1",
            ...options.headers,
          },
          body: options.body,
          signal: controller.signal,
        });
        clearTimeout(timer);

        if (res.status === 429) {
          const retryHeader = res.headers.get("retry-after");
          let retryMs = 60_000;
          if (retryHeader) {
            const secs = Number(retryHeader);
            if (Number.isFinite(secs) && secs > 0) {
              retryMs = Math.max(secs * 1000, 10_000);
            }
          }
          bucket.setBlockedUntil(Date.now() + retryMs);
          options.onRateLimit?.(host, retryMs);
          return { ok: false, status: 429, rateLimited: true, error: `HTTP 429 from ${host}` };
        }

        if (res.status >= 500 && attempt < retries) {
          const backoff = Math.min(3000, 300 * 2 ** attempt) + Math.floor(Math.random() * 250);
          await sleep(backoff);
          continue;
        }

        if (!res.ok) {
          const text = await res.text().catch(() => "");
          return { ok: false, status: res.status, rateLimited: false, error: `HTTP ${res.status}: ${text.slice(0, 160)}` };
        }

        const data = (await res.json()) as T;
        return { ok: true, data, status: res.status };
      } catch (err) {
        clearTimeout(timer);
        if (attempt < retries) {
          const backoff = Math.min(3000, 300 * 2 ** attempt) + Math.floor(Math.random() * 250);
          await sleep(backoff);
          continue;
        }
        return {
          ok: false,
          status: 0,
          rateLimited: false,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }

    return { ok: false, status: 0, rateLimited: false, error: "Exhausted retries" };
  }
}

export const httpClient = new HttpRateLimitedClient();
