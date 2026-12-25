// pnpm flow            record one snapshot a minute until stopped
// pnpm flow --status   show how much has been recorded
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import path from "node:path";
import Database from "better-sqlite3";
import { loadConfig } from "../config.js";
import { fetchSolanaTrending } from "../lib/solpulse/dexscreener.server.js";
import { httpClient, sleep } from "../sources/http.js";
import { SolanaRpcClient } from "../sources/solana-rpc.js";
import { NOT_MEME } from "./coins.js";
import { FlowStore, toRow, type Token } from "./flow.js";
import { LiveMarket, USDC } from "./market.js";

const EVERY_MS = 60_000;
const UNIVERSE_MS = 30 * 60_000;
const BATCH = 100;
const RAW_EVERY = 15; // polls
const QUOTES_PER_POLL = 3; // each is a buy and a sell quote, taking turns through the coins
const STAKE = 100_000_000n; // $100 in raw USDC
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
const market = new LiveMarket(new SolanaRpcClient(config.solanaRpcUrl), config.jupiterQuoteUrl, config.jupiterApiKey);

async function poll(keepRaw: boolean): Promise<void> {
  const t = seconds();
  const started = Date.now();
  const mints = store.mints();
  const rows = [];
  const raw: Token[] = [];
  const errors: string[] = [];
  for (let i = 0; i < mints.length; i += BATCH) {
    const wanted = new Set(mints.slice(i, i + BATCH));
    const res = await httpClient.fetchJson<Token[]>(`${base}/tokens/v2/search?query=${[...wanted].join(",")}`, { headers });
    if (!res.ok) errors.push(res.error);
    else {
      const found = res.data.filter((x) => wanted.has(x.id));
      raw.push(...found);
      rows.push(...found.map((x) => toRow(x, t)));
    }
  }
  if (errors.length) console.log(`[flow] ${errors[0]}`);
  store.save(t, mints.length, rows, Date.now() - started, errors.join("; ") || null);
  if (keepRaw && raw.length) store.keepRaw(t, raw);
}

let turn = 0;
async function quoteSome(): Promise<void> {
  const mints = store.mints().filter((m) => m !== SOL);
  for (let n = 0; n < Math.min(QUOTES_PER_POLL, mints.length); n++) {
    const mint = mints[turn++ % mints.length];
    const tokens = await market.quote(USDC, mint, STAKE);
    const back = tokens ? await market.quote(mint, USDC, tokens) : tokens;
    store.quoted(seconds(), mint, tokens, back);
  }
}

let listedAt = 0;
let count = 0;
for (;;) {
  const started = Date.now();
  if (started - listedAt > UNIVERSE_MS) {
    listedAt = started;
    try {
      for (const [i, r] of (await fetchSolanaTrending()).entries())
        if (!NOT_MEME.has(r.symbol.trim()))
          store.watch(r.mint, r.symbol.trim(), "trending", seconds(), {
            rank: i + 1,
            priceUsd: r.priceUsd,
            liquidityUsd: r.liquidityUsd,
            poolAgeDays: r.poolAgeDays,
            change1hPct: r.change1hPct,
            change24hPct: r.change24hPct,
          });
    } catch (err) {
      console.error("[flow] trending list failed:", err instanceof Error ? err.message : err);
    }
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
