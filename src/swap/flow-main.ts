// pnpm flow            record one snapshot a minute until stopped
// pnpm flow --status   show how much has been recorded
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import path from "node:path";
import Database from "better-sqlite3";
import { loadConfig } from "../config.js";
import { CHAIN_IDS, splitCoin } from "../lib/solpulse/chains.js";
import { fetchTrending } from "../lib/solpulse/dexscreener.server.js";
import { httpClient, sleep } from "../sources/http.js";
import { SolanaRpcClient } from "../sources/solana-rpc.js";
import { FlowStore, fromPair, toRow, type Pair, type Token } from "./flow.js";
import { LiveMarket } from "./market.js";
import { MemeList } from "./memes.js";
import { LiveQuoter } from "./quoter.js";

const EVERY_MS = 60_000;
const UNIVERSE_MS = 30 * 60_000;
const MEMES_RETRY_MS = 5 * 60_000; // no EVM coin is recorded before the first memecoin list
const BATCH = 100; // Jupiter's limit
const PAIR_BATCH = 30; // DEX Screener's
const RAW_EVERY = 15; // polls
const EVM_KEEP_SEC = 7 * 86_400;
const QUOTES_PER_POLL = 3; // each is a buy and a sell quote, taking turns through the coins
const STAKE = 100_000_000n; // $100 in micro-dollars
const SOL = "So11111111111111111111111111111111111111112"; // recorded as the market's backdrop
const LOCK_PORT = 8789;

// Coins the user asked to follow, wherever they rank.
const PICKED: [string, string][] = [
  ["SI", "DEW9dSN6QpWyNthphCpMmAbZP1Q4cEKR9xQXAri98WDP"],
  ["USOV", "wNmBGjskgMDKidbKGjCeq5p6NgQJMy83FKbJ2VZpump"],
  ["RKC", "7HgfXftRBBqsYtAEYcqjGLQrNJLL6Tww9ek4rE3Apump"],
  ["ALTSZN", "CcLd8HTAKLWtQHatqPwBQjtuCA72FNB9E1ckRTEzpump"],
  ["AURA", "DtR4D9FtVoTX2569gaL837ZgrB6wNjj6tkmnX9Rdk9B2"],
  ["STONK", "6GmAFSYs4gk3FDao5FzzySQpPZaWsa4rUJHacpMpUNgx"],
  ["Imagine", "EpFTb2XcGiMyGLykZ9VYmyPWz2AHEwAggqSbwJpypump"],
];

const config = loadConfig();
const store = new FlowStore(path.resolve(process.cwd(), process.env.FLOW_DB_PATH || "./data/flow.db"));
const seconds = () => Math.floor(Date.now() / 1000);

if (process.argv.includes("--status")) {
  const s = store.status();
  const at = (t: number | null) => (t ? new Date(t * 1000).toLocaleString("th-TH") : "-");
  console.log(`coins ${s.coins} | rows ${s.rows} | polls ${s.polls} | ${at(s.first)} -> ${at(s.last)} | gaps over 3 min: ${s.gaps}`);
  process.exit(0);
}

// One recorder at a time.
await new Promise<void>((resolve) => {
  createServer()
    .once("error", () => {
      console.error(`[flow] already running (port ${LOCK_PORT} is taken)`);
      process.exit(1);
    })
    .listen(LOCK_PORT, "127.0.0.1", () => resolve());
});
// Keeps a Mac from idle sleeping while this runs. Closing the lid still sleeps it.
if (process.platform === "darwin") spawn("caffeinate", ["-i", "-w", String(process.pid)], { stdio: "ignore" }).on("error", () => {});

store.watch(SOL, "SOL", "reference", seconds());
for (const [symbol, mint] of PICKED) store.watch(mint, symbol, "picked", seconds());
// Start from what the signal logger already watches, when it has run on this machine.
try {
  const signals = new Database(path.resolve(process.cwd(), process.env.SIGNALS_DB_PATH || "./data/signals.db"), { readonly: true });
  for (const c of signals.prepare("SELECT mint, symbol FROM coins").all() as { mint: string; symbol: string }[])
    store.watch(c.mint, c.symbol, "signals", seconds());
  signals.close();
} catch {
  console.log("[flow] no signals.db, starting from the trending list only");
}

const base = config.jupiterApiKey ? "https://api.jup.ag" : "https://lite-api.jup.ag";
const headers: Record<string, string> = config.jupiterApiKey ? { "x-api-key": config.jupiterApiKey } : {};
const quoter = new LiveQuoter(new LiveMarket(new SolanaRpcClient(config.solanaRpcUrl), config.jupiterQuoteUrl, config.jupiterApiKey));
const memes = new MemeList(path.resolve(process.cwd(), "./data/coingecko.json"));

async function poll(keepRaw: boolean): Promise<void> {
  const t = seconds();
  const started = Date.now();
  const all = store.mints();
  const raw: Token[] = [];
  const errors: string[] = [];
  const mints = all.filter((id) => splitCoin(id).chain === "solana");
  const batches = [
    ...chunks(mints, BATCH).map((ids) => jupiter(ids)),
    ...CHAIN_IDS.filter((chain) => chain !== "solana").flatMap((chain) => {
      const pools = [...store.pools()].filter(([id]) => splitCoin(id).chain === chain);
      return chunks(pools, PAIR_BATCH).map((part) => dexScreener(chain, new Map(part)));
    }),
  ];
  for (const part of await Promise.all(batches))
    if (typeof part === "string") errors.push(part);
    else raw.push(...part);
  if (errors.length) console.log(`[flow] ${errors[0]}`);
  store.save(t, all.length, raw.map((x) => toRow(x, t)), Date.now() - started, errors.join("; ") || null);
  if (keepRaw && raw.length) store.keepRaw(t, raw);
}

function chunks<T>(list: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
}

/** Both return the error text when the source failed. */
async function jupiter(ids: string[]): Promise<Token[] | string> {
  const res = await httpClient.fetchJson<Token[]>(`${base}/tokens/v2/search?query=${ids.join(",")}`, { headers });
  return res.ok ? res.data.filter((x) => ids.includes(x.id)) : res.error;
}

async function dexScreener(chain: string, pools: Map<string, string>): Promise<Token[] | string> {
  const res = await httpClient.fetchJson<{ pairs?: Pair[] | null }>(
    `https://api.dexscreener.com/latest/dex/pairs/${chain}/${[...pools.values()].join(",")}`,
  );
  if (!res.ok) return res.error;
  const byPool = new Map((res.data.pairs ?? []).map((p) => [p.pairAddress.toLowerCase(), p]));
  return [...pools].flatMap(([id, pool]) => {
    const pair = byPool.get(pool.toLowerCase());
    return pair ? [fromPair(id, pair)] : [];
  });
}

let turn = 0;
async function quoteSome(): Promise<void> {
  const mints = store.mints().filter((m) => m !== SOL);
  for (let n = 0; n < Math.min(QUOTES_PER_POLL, mints.length); n++) {
    const mint = mints[turn++ % mints.length];
    const bought = await quoter.buy(mint, STAKE);
    const sold = bought?.out ? await quoter.sell(mint, bought.out) : bought;
    store.quoted(seconds(), mint, bought && bought.out, sold && sold.out);
  }
}

/** Coins found on the trending lists of every chain, memecoins only. */
async function lookForCoins(): Promise<void> {
  for (const [i, r] of (await fetchTrending()).entries()) {
    const symbol = r.symbol.trim();
    if (memes.kind(r.mint, symbol) === "other") continue;
    // The EVM lists are mostly not memecoins, so they wait until there is something to judge by.
    if (!memes.ready && splitCoin(r.mint).chain !== "solana") continue;
    // The January flow study was planned on the 6-hour list: "trending5m" keeps the others apart.
    store.watch(r.mint, symbol, r.trend === "5m" ? "trending5m" : "trending", seconds(), {
      rank: i + 1,
      pool: r.pairAddress,
      priceUsd: r.priceUsd,
      liquidityUsd: r.liquidityUsd,
      poolAgeDays: r.poolAgeDays,
      change1hPct: r.change1hPct,
      change24hPct: r.change24hPct,
    });
  }
  store.classify((mint, symbol) => memes.kind(mint, symbol));
  store.dropOldEvm(seconds() - EVM_KEEP_SEC);
}

let listedAt = 0;
let count = 0;
for (;;) {
  const started = Date.now();
  if (started - listedAt > UNIVERSE_MS) {
    listedAt = started;
    // Takes a minute, so prices do not wait for it. The first time, coins are looked for again after.
    const had = memes.ready;
    void memes
      .refresh()
      .then(() => {
        if (!had && memes.ready) listedAt = 0;
      })
      .catch((err) => {
        console.error("[flow] CoinGecko list failed:", err instanceof Error ? err.message : err);
        if (!memes.ready) listedAt = Date.now() - UNIVERSE_MS + MEMES_RETRY_MS;
      });
    await lookForCoins().catch((err) =>
      console.error("[flow] trending lists failed:", err instanceof Error ? err.message : err),
    );
  }
  try {
    await poll(count % RAW_EVERY === 0);
    await quoteSome();
    if (count++ % 10 === 0) {
      const s = store.status();
      console.log(`[flow] ${new Date().toLocaleTimeString("th-TH")} watching ${s.coins} coins, ${s.rows} rows`);
    }
  } catch (err) {
    console.error("[flow] poll failed:", err);
  }
  await sleep(Math.max(1_000, EVERY_MS - (Date.now() - started)));
}
