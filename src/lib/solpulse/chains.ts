// The chains the app trades. Shared by the web app and the bots, so nothing here may need Node.
//
// A Solana coin is known by its bare mint. A coin on any other chain is "bsc:0x…", which lets every
// list, database and saved trade that is keyed by `mint` hold it without a second column.

export interface Evm {
  chainId: number;
  /** The dollar coin paper trades are priced in. Decimals were read from each contract. */
  usd: string;
  usdDecimals: number;
}

export type Coin = "SOL" | "BNB" | "ETH";
export type CoinPrices = Partial<Record<Coin, number>>; // in dollars

export interface Chain {
  name: string;
  explorer: string;
  tokenUrl: string;
  accountUrl: string;
  coingecko: string; // CoinGecko's name for it
  coin: Coin; // what an order there is paid in
  evm?: Evm;
}

export type ChainId = "solana" | "bsc" | "base" | "ethereum" | "robinhood";

/** Keys are DEX Screener's chain names. */
export const CHAINS: Record<ChainId, Chain> = {
  solana: {
    name: "Solana",
    explorer: "Solscan",
    tokenUrl: "https://solscan.io/token/",
    accountUrl: "https://solscan.io/account/",
    coingecko: "solana",
    coin: "SOL",
  },
  bsc: {
    name: "BNB Chain",
    explorer: "BscScan",
    tokenUrl: "https://bscscan.com/token/",
    accountUrl: "https://bscscan.com/address/",
    coingecko: "binance-smart-chain",
    coin: "BNB",
    evm: { chainId: 56, usd: "0x55d398326f99059fF775485246999027B3197955", usdDecimals: 18 },
  },
  base: {
    name: "Base",
    explorer: "BaseScan",
    tokenUrl: "https://basescan.org/token/",
    accountUrl: "https://basescan.org/address/",
    coingecko: "base",
    coin: "ETH",
    evm: { chainId: 8453, usd: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", usdDecimals: 6 },
  },
  ethereum: {
    name: "Ethereum",
    explorer: "Etherscan",
    tokenUrl: "https://etherscan.io/token/",
    accountUrl: "https://etherscan.io/address/",
    coingecko: "ethereum",
    coin: "ETH",
    evm: { chainId: 1, usd: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", usdDecimals: 6 },
  },
  robinhood: {
    name: "Robinhood Chain",
    explorer: "Etherscan",
    tokenUrl: "https://robin.etherscan.io/token/",
    accountUrl: "https://robin.etherscan.io/address/",
    coingecko: "robinhood",
    coin: "ETH",
    evm: { chainId: 4663, usd: "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168", usdDecimals: 6 },
  },
};

export const CHAIN_IDS = Object.keys(CHAINS) as ChainId[];

export function isChain(chain: string): chain is ChainId {
  return Object.hasOwn(CHAINS, chain);
}

/** EVM addresses are the same in any letter case, so one coin must not become two. */
export function coinId(chain: ChainId, address: string): string {
  return chain === "solana" ? address : `${chain}:${address.toLowerCase()}`;
}

export function splitCoin(id: string): { chain: ChainId; address: string } {
  const at = id.indexOf(":");
  const chain = id.slice(0, Math.max(0, at));
  return isChain(chain) ? { chain, address: id.slice(at + 1) } : { chain: "solana", address: id };
}

/** Whether it can be a coin's id at all, before it goes into an address we ask. */
export function isCoinId(id: string): boolean {
  const { chain, address } = splitCoin(String(id));
  return chain === "solana"
    ? /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)
    : /^0x[0-9a-f]{40}$/.test(address);
}

export function chainOf(id: string): Chain {
  return CHAINS[splitCoin(id).chain];
}

/** The coin's own page in this app, under Pairs or under New Pairs. */
export function pairPath(id: string, under: "pair" | "new" = "pair"): string {
  const { chain, address } = splitCoin(id);
  return `/${under}/${chain}/${address}`;
}

export function dexUrl(id: string, pool?: string): string {
  const { chain, address } = splitCoin(id);
  return `https://dexscreener.com/${chain}/${pool || address}`;
}
