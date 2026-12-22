import { httpClient } from "./http.js";

export interface TokenAuthorityInfo {
  decimals: number;
  mintAuthorityRevoked: boolean;
  freezeAuthorityRevoked: boolean;
  checkedAt: number;
}

const AUTHORITY_TTL_MS = 60 * 60 * 1000; // 1 hour

export class SolanaRpcClient {
  private readonly cache = new Map<string, TokenAuthorityInfo>();

  constructor(private readonly rpcUrl: string) {}

  async getTokenAuthorities(mint: string, forceRefresh = false): Promise<TokenAuthorityInfo | null> {
    const now = Date.now();
    const cached = this.cache.get(mint);
    if (!forceRefresh && cached && now - cached.checkedAt < AUTHORITY_TTL_MS) {
      return cached;
    }

    const body = JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getAccountInfo",
      params: [mint, { encoding: "jsonParsed" }],
    });

    const res = await httpClient.fetchJson<{
      result?: {
        value?: {
          data?: {
            parsed?: {
              info?: {
                decimals?: number;
                mintAuthority?: string | null;
                freezeAuthority?: string | null;
              };
            };
          };
        };
      };
    }>(this.rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      priority: "normal",
      timeoutMs: 6000,
      retries: 1,
    });

    if (!res.ok) return cached ?? null;
    const info = res.data?.result?.value?.data?.parsed?.info;
    if (!info) return cached ?? null;

    const parsed: TokenAuthorityInfo = {
      decimals: typeof info.decimals === "number" ? info.decimals : 6,
      mintAuthorityRevoked: info.mintAuthority === null || info.mintAuthority === undefined,
      freezeAuthorityRevoked: info.freezeAuthority === null || info.freezeAuthority === undefined,
      checkedAt: now,
    };

    this.cache.set(mint, parsed);
    return parsed;
  }
}
