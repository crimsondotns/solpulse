// Real $100 prices on every chain, for paper trades: Jupiter on Solana, KyberSwap on EVM chains.
// It only asks for prices. Nothing here can sign or send a transaction.
import { CHAINS, splitCoin, type Evm } from "../lib/solpulse/chains.js";
import { httpClient, sleep } from "../sources/http.js";
import { USDC, type Market } from "./market.js";
import { FEE_USD } from "./signals.js";

export interface Quote {
  out: bigint; // 0n: no route, or a token that cannot be bought or sold
  feeUsd: number; // network fee of this swap
}

/** Dollars are micro-dollars. Null means the source could not be asked, which says nothing about the coin. */
export interface Quoter {
  buy(id: string, usd: bigint): Promise<Quote | null>;
  sell(id: string, tokens: bigint): Promise<Quote | null>;
}

const NO_ROUTE = /"code":(4008|4011)\b/; // KyberSwap: no route, token not found
const APPROVAL = 1.25; // an EVM sell also pays for a token approval, about a quarter of a swap
const SAFETY_MS = 10 * 60_000;
const GOPLUS_BUSY = 4029; // too many questions, sent as an HTTP 200 without a result
const BUSY_WAITS_MS = [10_000, 20_000, 30_000]; // a buy has five minutes from its bar

interface GoPlus {
  is_honeypot?: string;
  cannot_buy?: string;
  cannot_sell_all?: string;
}

export class LiveQuoter implements Quoter {
  private readonly checked = new Map<string, { at: number; safe: boolean }>();

  constructor(
    private readonly solana: Pick<Market, "quote">,
    private readonly wait: (ms: number) => Promise<unknown> = sleep,
  ) {}

  async buy(id: string, usd: bigint): Promise<Quote | null> {
    const { chain, address } = splitCoin(id);
    const evm = CHAINS[chain].evm;
    if (!evm) return this.jupiter(USDC, address, usd);
    const safe = await this.safe(id, evm, address, BUSY_WAITS_MS);
    if (safe === null) return null;
    if (!safe) return { out: 0n, feeUsd: 0 };
    return kyber(chain, evm.usd, address, usd * 10n ** BigInt(evm.usdDecimals - 6));
  }

  async sell(id: string, tokens: bigint): Promise<Quote | null> {
    const { chain, address } = splitCoin(id);
    const evm = CHAINS[chain].evm;
    if (!evm) return this.jupiter(address, USDC, tokens);
    // A coin can be made unsellable after it is bought, and the route would still show a price.
    if ((await this.safe(id, evm, address)) === false) return { out: 0n, feeUsd: 0 };
    const quote = await kyber(chain, address, evm.usd, tokens);
    return quote && { ...quote, out: quote.out / 10n ** BigInt(evm.usdDecimals - 6) };
  }

  private async jupiter(from: string, to: string, amount: bigint): Promise<Quote | null> {
    const out = await this.solana.quote(from, to, amount);
    return out === null ? null : { out, feeUsd: FEE_USD };
  }

  /**
   * False when GoPlus says the coin is a trap. Null when it gave no answer. Transfer taxes are not
   * looked at here: KyberSwap's output already has them taken off. `waits` is how long to give it
   * each time it is too busy; a sale does not wait.
   */
  private async safe(
    id: string,
    evm: Evm,
    address: string,
    waits: number[] = [],
  ): Promise<boolean | null> {
    const hit = this.checked.get(id);
    if (hit && Date.now() - hit.at < SAFETY_MS) return hit.safe;
    const ask = () =>
      httpClient.fetchJson<{ code?: number; result?: Record<string, GoPlus> | null }>(
        `https://api.gopluslabs.io/api/v1/token_security/${evm.chainId}?contract_addresses=${address}`,
        { retries: 1 },
      );
    let res = await ask();
    for (const ms of waits) {
      if (!res.ok || res.data.code !== GOPLUS_BUSY) break;
      await this.wait(ms);
      res = await ask();
    }
    const token = res.ok ? res.data.result?.[address.toLowerCase()] : undefined;
    if (token?.is_honeypot === undefined) return null;
    const safe = ![token.is_honeypot, token.cannot_buy, token.cannot_sell_all].includes("1");
    this.checked.set(id, { at: Date.now(), safe });
    return safe;
  }
}

async function kyber(
  chain: string,
  from: string,
  to: string,
  amount: bigint,
): Promise<Quote | null> {
  const res = await httpClient.fetchJson<{
    data?: { routeSummary?: { amountOut: string; gasUsd: string } };
  }>(
    `https://aggregator-api.kyberswap.com/${chain}/api/v1/routes?tokenIn=${from}&tokenOut=${to}&amountIn=${amount}`,
    { priority: "high", retries: 1, headers: { "x-client-id": "paper-bot" } },
  );
  if (!res.ok) return NO_ROUTE.test(res.error) ? { out: 0n, feeUsd: 0 } : null;
  const route = res.data.data?.routeSummary;
  return route ? { out: BigInt(route.amountOut), feeUsd: Number(route.gasUsd) * APPROVAL } : null;
}
