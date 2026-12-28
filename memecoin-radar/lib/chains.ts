const CHAIN_ID = /^[a-z0-9-]{2,32}$/;
const EVM_ADDRESS = /^0x[a-fA-F0-9]{40}$/;
const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const TRON_ADDRESS = /^T[1-9A-HJ-NP-Za-km-z]{33}$/;
const GENERIC_ADDRESS = /^[a-zA-Z0-9._:-]{2,128}$/;

export const PRIMARY_CHAINS = ["solana", "base", "ethereum", "bsc"] as const;

export type ChainFilter = "all" | "other" | (typeof PRIMARY_CHAINS)[number];

const CHAIN_LABELS: Record<string, string> = {
  solana: "Solana",
  base: "Base",
  ethereum: "Ethereum",
  bsc: "BSC",
  arbitrum: "Arbitrum",
  polygon: "Polygon",
  avalanche: "Avalanche",
  fantom: "Fantom",
  sonic: "Sonic",
  tron: "Tron",
  optimism: "Optimism",
  blast: "Blast",
  sui: "Sui",
  ton: "TON",
  aptos: "Aptos",
  near: "NEAR",
  pulsechain: "PulseChain",
  cronos: "Cronos",
  linea: "Linea",
  mantle: "Mantle",
  scroll: "Scroll",
  zksync: "zkSync",
  robinhood: "Robinhood",
  xrpl: "XRPL",
  hyperliquid: "Hyperliquid",
};

const BUBBLEMAPS_SLUG: Record<string, string> = {
  solana: "sol",
  ethereum: "eth",
  bsc: "bsc",
  base: "base",
  arbitrum: "arbitrum",
  polygon: "polygon",
  avalanche: "avax",
  fantom: "ftm",
  sonic: "sonic",
};

export function isChainId(value: string): boolean {
  return CHAIN_ID.test(value);
}

export function isTokenAddress(chainId: string, address: string): boolean {
  if (!isChainId(chainId) || !address) return false;
  if (address.includes("/") || address.includes("?") || address.includes("#")) return false;
  if (chainId === "solana") return SOLANA_ADDRESS.test(address);
  if (chainId === "tron") return TRON_ADDRESS.test(address);
  if (EVM_ADDRESS.test(address)) return true;
  return GENERIC_ADDRESS.test(address);
}

export function normalizeAddress(chainId: string, address: string): string {
  if (EVM_ADDRESS.test(address)) return address.toLowerCase();
  return address;
}

export function tokenKey(chainId: string, address: string): string {
  return `${chainId}:${normalizeAddress(chainId, address)}`;
}

export function chainLabel(chainId: string): string {
  return CHAIN_LABELS[chainId] ?? chainId.replace(/(^|-)([a-z])/g, (_, p, c) => `${p}${c.toUpperCase()}`);
}

export function bubblemapsUrl(chainId: string, address: string): string | null {
  const slug = BUBBLEMAPS_SLUG[chainId];
  if (!slug || !isTokenAddress(chainId, address)) return null;
  return `https://app.bubblemaps.io/${slug}/token/${encodeURIComponent(address)}`;
}

export function xSearchUrl(address: string): string {
  return `https://x.com/search?q=${encodeURIComponent(address)}&f=live`;
}

export function sanitizeSearchQuery(raw: string): string | null {
  const query = raw.trim().replace(/\s+/g, " ");
  if (!query || query.length > 64) return null;
  if (/[\u0000-\u001F\u007F]/.test(query)) return null;
  return query;
}

export function isSafeHttpsUrl(value: string | null | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

export function isDexScreenerPairUrl(value: string | null | undefined): value is string {
  if (!isSafeHttpsUrl(value)) return false;
  try {
    const url = new URL(value);
    return url.hostname === "dexscreener.com" || url.hostname.endsWith(".dexscreener.com");
  } catch {
    return false;
  }
}

export function parseWatchIds(raw: string): Array<{ chainId: string; address: string }> {
  return raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 30)
    .map((part) => {
      const splitAt = part.indexOf(":");
      if (splitAt <= 0) return null;
      const chainId = part.slice(0, splitAt);
      const address = part.slice(splitAt + 1);
      if (!isTokenAddress(chainId, address)) return null;
      return { chainId, address };
    })
    .filter((item): item is { chainId: string; address: string } => item != null);
}
