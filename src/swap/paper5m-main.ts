// pnpm paper: trades the 5-minute rules on paper from what `pnpm flow` records.
// The app's office page draws it; this process only answers /data.
import { createServer } from "node:http";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import Database from "better-sqlite3";
import { loadConfig } from "../config.js";
import { sleep } from "../sources/http.js";
import { SolanaRpcClient } from "../sources/solana-rpc.js";
import { LiveMarket } from "./market.js";
import {
  BAR_SEC,
  DROP_BARS,
  MIN_BARS,
  PaperStore,
  PaperTrader,
  chart,
  ofAge,
  read,
  scores,
  socialsOf,
  type Chart,
  type PaperSnapshot,
  type Profile,
  type Reading,
  type Sample,
} from "./paper5m.js";
import { splitCoin } from "../lib/solpulse/chains.js";
import { LiveQuoter } from "./quoter.js";
import type { Candle } from "./strategy.js";
import { withWarmup } from "./warmup.js";

const PORT = Number(process.env.PAPER_PORT || 8790);
const TICK_MS = 15_000;
const POLL_SEC = 60;
const LATE_SEC = 240; // older than this and the price is no longer the signal's
const WARMUP_RETRY_SEC = 900;

const at = (file: string) => path.resolve(process.cwd(), file);
const config = loadConfig();
const flow = new Database(at(process.env.FLOW_DB_PATH || "./data/flow.db"), {
  readonly: true,
  fileMustExist: true,
});
const store = new PaperStore(at(process.env.PAPER_DB_PATH || "./data/paper5m.db"));
const market = new LiveMarket(
  new SolanaRpcClient(config.solanaRpcUrl),
  config.jupiterQuoteUrl,
  config.jupiterApiKey,
);
const trader = new PaperTrader(new LiveQuoter(market), store);
const seconds = () => Math.floor(Date.now() / 1000);

const lastSnapshot = () =>
  (flow.prepare("SELECT MAX(t) t FROM polls WHERE got > 0").get() as { t: number | null }).t ?? 0;

const history = flow.prepare(
  "SELECT t, usdPrice, liquidity, buyVolume, sellVolume, numBuys, numSells, volume24h FROM snaps WHERE mint = ? AND t >= ? AND t < ? ORDER BY t",
);
/** Past candles per coin, fetched again after a restart. flow.db stays as recorded. */
const candles = new Map<string, Candle[]>();
const series = (mint: string, barEnd: number) =>
  withWarmup(
    history.all(mint, barEnd - 86_400, barEnd) as Sample[],
    candles.get(mint) ?? [],
    barEnd,
  );

const knownPools = new Map<string, string>();
function readAll(barEnd: number): Reading[] {
  const coins = flow
    .prepare(
      "SELECT mint, symbol, source, kind, json_extract(info, '$.pool') pool FROM coins WHERE source = 'picked' OR (source != 'reference' AND kind IS NOT 'other')",
    )
    .all() as {
    mint: string;
    symbol: string;
    source: string;
    kind: string | null;
    pool: string | null;
  }[];
  return coins.map((c) => {
    if (c.pool) knownPools.set(c.mint, c.pool);
    const { samples, warmBars } = series(c.mint, barEnd);
    const reading = {
      ...read(c.mint, c.symbol, c.source, samples, barEnd),
      warm: warmBars,
      unsure: c.source !== "picked" && c.kind !== "meme",
    };
    return ofAge(reading, bornAt(c.mint), barEnd);
  });
}

let readings: Reading[] = [];
let barAt = 0;
let charts: Chart[] = [];

type Listing = {
  id: string;
  name?: string;
  website?: string;
  twitter?: string;
  telegram?: string;
  firstPool?: { createdAt?: string };
};
/** The source's own description of each coin, from the full answers the recorder keeps. */
const listings = new Map<string, Listing>();
function readListings(): void {
  const row = flow.prepare("SELECT json FROM raw ORDER BY t DESC LIMIT 1").get() as
    { json: Buffer } | undefined;
  if (row)
    for (const x of JSON.parse(gunzipSync(row.json).toString()) as Listing[]) listings.set(x.id, x);
}
const bornAt = (mint: string) => {
  const created = listings.get(mint)?.firstPool?.createdAt;
  return created ? Date.parse(created) / 1000 : undefined;
};

const latest = flow.prepare(
  "SELECT t, usdPrice, mcap, liquidity, holderCount FROM snaps WHERE mint = ? ORDER BY t DESC LIMIT 1",
);
function profileOf(mint: string): Profile {
  const s = latest.get(mint) as
    | {
        t: number;
        usdPrice: number | null;
        mcap: number | null;
        liquidity: number | null;
        holderCount: number | null;
      }
    | undefined;
  const listing = listings.get(mint);
  return {
    name: listing?.name ?? null,
    price: s?.usdPrice ?? null,
    priceAt: s?.t ?? null,
    mcap: s?.mcap ?? null,
    liquidity: s?.liquidity ?? null,
    holders: s?.holderCount ?? null,
    socials: socialsOf(listing),
  };
}

/** Of the coins the drop rule may buy, the ones that have fallen most come first. */
const byFall = (a: Reading, b: Reading) => (a.change4hPct ?? 0) - (b.change4hPct ?? 0);

/** Held coins first, then the ones closest to a signal. */
function closest(all: Reading[], barEnd: number): Chart[] {
  const held = new Set(
    store
      .trades()
      .filter((t) => t.status === "open")
      .map((t) => t.mint),
  );
  const rank = (r: Reading) =>
    held.has(r.mint) ? 0 : r.dropSignal || r.signal ? 1 : r.dropPool ? 2 : 3;
  return all
    .filter((r) => r.bars > 1)
    .sort((a, b) => rank(a) - rank(b) || byFall(a, b) || b.bars - a.bars)
    .slice(0, 5)
    .map((r) => chart(r, series(r.mint, barEnd).samples, barEnd));
}

/**
 * Fetches history for coins that do not have enough bars yet. Runs beside the main loop: the free
 * candle source takes several seconds a coin, and sells must not wait for it.
 */
async function warmUp(): Promise<never> {
  const tried = new Map<string, number>();
  for (;;) {
    try {
      const due = readings
        .filter((r) => r.bars < MIN_BARS && seconds() - (tried.get(r.mint) ?? 0) > WARMUP_RETRY_SEC)
        .sort((a, b) => Number(b.source === "picked") - Number(a.source === "picked"));
      if (due.length) {
        const lost = due.filter(
          (r) => !knownPools.has(r.mint) && splitCoin(r.mint).chain === "solana",
        );
        if (lost.length)
          for (const [mint, info] of await market.pools(lost.map((r) => r.mint)))
            knownPools.set(mint, info.pool);
        for (const r of due) {
          tried.set(r.mint, seconds());
          const pool = knownPools.get(r.mint);
          const list = pool ? await market.candles5m(r.mint, pool) : null;
          if (list) candles.set(r.mint, list);
        }
        console.log(`[paper] past candles for ${candles.size} of ${readings.length} coins`);
      }
    } catch (err) {
      console.error("[paper] warm-up failed:", err);
    }
    await sleep(TICK_MS);
  }
}

// Listening first also keeps a second copy from starting.
await new Promise<void>((resolve) => {
  createServer((req, res) => {
    if (req.url !== "/data") return void res.writeHead(404).end();
    const trades = store.trades();
    const snapshot: PaperSnapshot = {
      now: seconds(),
      lastSnapshot: lastSnapshot(),
      barAt,
      minBars: DROP_BARS + 1,
      coins: readings.length,
      ready: readings.filter((r) => r.bars > DROP_BARS).length,
      longest: Math.max(0, ...readings.map((r) => r.bars)),
      near: readings
        .filter((r) => r.dropPool)
        .sort(byFall)
        .slice(0, 5),
      charts: charts.map((c) => ({ ...c, profile: profileOf(c.mint) })),
      ...scores(trades),
      trades,
    };
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(snapshot));
  })
    .once("error", () => {
      console.error(`[paper] port ${PORT} is taken: already running?`);
      process.exit(1);
    })
    .listen(PORT, "127.0.0.1", () => resolve());
});
console.log("[paper] PAPER mode, no wallet · see the app's office page");

void warmUp();
let polledAt = 0;
for (;;) {
  try {
    const now = seconds();
    const barEnd = now - (now % BAR_SEC);
    // Wait until the recorder has moved past the bar, so the bar is complete.
    if (barEnd > barAt && lastSnapshot() >= barEnd) {
      barAt = barEnd;
      readListings();
      readings = readAll(barEnd);
      if (now - barEnd <= LATE_SEC) await trader.enter(readings, barEnd, now);
      charts = closest(readings, barEnd);
    }
    if (now - polledAt >= POLL_SEC) {
      polledAt = now;
      await trader.poll(now);
    }
  } catch (err) {
    console.error("[paper] cycle failed:", err);
  }
  await sleep(TICK_MS);
}
