import { httpClient } from "./http.js";

interface PoolBuyersCacheEntry {
  buyers5m: number | null;
  fetchedAt: number;
}

const CACHE_TTL_MS = 45_000;

export class GeckoTerminalClient {
  private readonly cache = new Map<string, PoolBuyersCacheEntry>();

  async getUniqueBuyers5m(poolAddress: string): Promise<{ buyers5m: number | null; cached: boolean; error?: string }> {
    const now = Date.now();
    const cached = this.cache.get(poolAddress);
    if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
      return { buyers5m: cached.buyers5m, cached: true };
    }

    const url = `https://api.geckoterminal.com/api/v2/networks/solana/pools/${encodeURIComponent(poolAddress)}`;
    const res = await httpClient.fetchJson<{
      data?: {
        attributes?: {
          transactions?: {
            m5?: { buyers?: number; sellers?: number };
          };
        };
      };
    }>(url, {
      priority: "high",
      timeoutMs: 6000,
      retries: 1,
      headers: { Accept: "application/json;version=20230302" },
    });

    if (!res.ok) {
      return { buyers5m: null, cached: false, error: res.error };
    }

    const m5 = res.data?.data?.attributes?.transactions?.m5;
    const buyers5m = typeof m5?.buyers === "number" ? m5.buyers : null;

    this.cache.set(poolAddress, { buyers5m, fetchedAt: now });
    return { buyers5m, cached: false };
  }
}
