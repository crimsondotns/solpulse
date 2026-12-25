// Which coins are memecoins. The trending lists of the EVM chains are mostly protocol tokens,
// stablecoins and tokenised stocks. CoinGecko files coins by category, so a coin it lists outside
// "Meme" is not one. A coin it does not list at all stays "unknown": new memecoins look like that,
// and so does a new stock token.
import fs from "node:fs";
import { CHAIN_IDS, CHAINS, coinId, splitCoin, type ChainId } from "../lib/solpulse/chains.js";
import { httpClient, sleep } from "../sources/http.js";
import { NOT_MEME } from "./coins.js";

export type Kind = "meme" | "unknown" | "other";

/** pump.fun, Bonk, Four.meme and Flap mark every coin they launch in its address. */
const LAUNCHPAD: Partial<Record<ChainId, RegExp>> = {
  solana: /(pump|bonk)$/,
  bsc: /(4444|7777)$/,
};

const DAY_MS = 86_400_000;
const PAGE_GAP_MS = 6_000;
const API = "https://api.coingecko.com/api/v3/coins";

export class MemeList {
  /** Every coin CoinGecko lists, by our id: true when it is in the Meme category. */
  private listed = new Map<string, boolean>();
  private at = 0;

  constructor(private readonly file: string) {
    try {
      const saved = JSON.parse(fs.readFileSync(file, "utf8")) as {
        at: number;
        coins: [string, boolean][];
      };
      this.at = saved.at;
      this.listed = new Map(saved.coins);
    } catch {
      /* first run */
    }
  }

  /** False until a list has been fetched once. Without it an EVM coin cannot be judged at all. */
  get ready(): boolean {
    return this.listed.size > 0;
  }

  kind(id: string, symbol: string): Kind {
    if (NOT_MEME.has(symbol.trim())) return "other";
    const { chain, address } = splitCoin(id);
    if (LAUNCHPAD[chain]?.test(address)) return "meme"; // CoinGecko files many of these elsewhere
    const meme = this.listed.get(id);
    return meme === undefined ? "unknown" : meme ? "meme" : "other";
  }

  /** At most once a day. Throws, keeping the old list, when CoinGecko does not answer in full. */
  async refresh(): Promise<void> {
    if (Date.now() - this.at < DAY_MS) return;
    const all = await get<{ id: string; platforms?: Record<string, string | null> }[]>(
      "/list?include_platform=true",
    );
    const memes = new Set<string>();
    // Largest first. Past eight pages they are too small to have $100k of liquidity.
    for (let page = 1; page <= 8; page++) {
      await sleep(PAGE_GAP_MS);
      const coins = await get<{ id: string }[]>(
        `/markets?vs_currency=usd&category=meme-token&per_page=250&page=${page}`,
      );
      for (const coin of coins) memes.add(coin.id);
      if (coins.length < 250) break;
    }
    const coins = new Map<string, boolean>();
    for (const coin of all)
      for (const chain of CHAIN_IDS) {
        const address = coin.platforms?.[CHAINS[chain].coingecko];
        if (address) coins.set(coinId(chain, address), memes.has(coin.id));
      }
    this.listed = coins;
    this.at = Date.now();
    fs.writeFileSync(this.file, JSON.stringify({ at: this.at, coins: [...coins] }));
  }
}

/** The free plan refuses often. The next try then waits out the block, which lasts about a minute. */
async function get<T>(path: string): Promise<T> {
  let error = "";
  for (let n = 0; n < 4; n++) {
    const res = await httpClient.fetchJson<T>(API + path, { timeoutMs: 70_000 });
    if (res.ok) return res.data;
    error = res.error;
  }
  throw new Error(error);
}
