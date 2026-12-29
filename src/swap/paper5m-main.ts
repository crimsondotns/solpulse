// pnpm paper: trades the 5-minute rule on paper. `pnpm flow` says which coins to follow and how deep
// their pools are, DEX Screener gives the bars. The app's pages draw it: this only answers /data and
// /telegram, the settings of the alerts.
import { createServer } from "node:http";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import Database from "better-sqlite3";
import { loadConfig } from "../config.js";
import { answerOrder, answerSettings, loadSettings } from "../notify/alert-settings.js";
import { PaperAlerts } from "../notify/paper-alerts.js";
import { SentLog } from "../notify/sent-log.js";
import { sleep } from "../sources/http.js";
import { SolanaRpcClient } from "../sources/solana-rpc.js";
import { BarFeed } from "./bars.js";
import { LiveMarket } from "./market.js";
import {
  PaperStore,
  PaperTrader,
  book,
  progress,
  socialsOf,
  stats,
  type PaperSnapshot,
  type Profile,
  type Trade,
} from "./paper5m.js";
import { LiveQuoter } from "./quoter.js";
import {
  BAR_SEC,
  MIN_AGE_DAYS,
  MIN_LIQUIDITY_USD,
  MIN_VOLUME_USD,
  chart,
  read,
  type Chart,
  type Coin,
  type Reading,
} from "./rule.js";
import type { Candle } from "./strategy.js";
import { surge, type Flow, type Surge } from "./surge.js";
import { barReader } from "../lib/solpulse/bars.server.js";
import { fetchTrending } from "../lib/solpulse/dexscreener.server.js";
import { MemeList } from "./memes.js";
import { WideScan } from "./wide.js";

const PORT = Number(process.env.PAPER_PORT || 8790);
const TICK_MS = 15_000;
const SETTLE_SEC = 10; // a finished bar was final in the feed within 2 seconds
const STALE_SEC = 180; // the recorder writes once a minute
const READERS = 6;
const SURGE_SEC = 900; // how long unusual volume stays marked
const WALL = 5; // coins the office takes turns to draw

const at = (file: string) => path.resolve(process.cwd(), file);
const config = loadConfig();
const flow = new Database(at(process.env.FLOW_DB_PATH || "./data/flow.db"), {
  readonly: true,
  fileMustExist: true,
});
const store = new PaperStore(at(process.env.PAPER_DB_PATH || "./data/paper5m-2.db"));
const market = new LiveMarket(
  new SolanaRpcClient(config.solanaRpcUrl),
  config.jupiterQuoteUrl,
  config.jupiterApiKey,
);
const alertFile = at("./data/telegram.json");
const alerts = new PaperAlerts(
  loadSettings(alertFile) ?? {
    token: config.telegramBotToken,
    chatId: config.telegramChatId,
    topicId: "",
  },
  undefined,
  undefined,
  undefined,
  new SentLog(at("./data/telegram-sent.json")),
);
const trader = new PaperTrader(
  new LiveQuoter(market),
  store,
  undefined,
  undefined,
  undefined,
  (t, soldAt) => {
    // Once the portfolio has stopped, signals are only recorded: nobody should follow them.
    const stopped = store.brakedAt();
    if (t.book || stopped === null || t.loggedAt < stopped) void alerts.trade(t, soldAt);
  },
);
const feed = new BarFeed();
// The rest of the website's coins, in a file of their own.
const wideStore = new PaperStore(at(process.env.WIDE_DB_PATH || "./data/paper5m-wide.db"));
let memes = new MemeList(at("./data/coingecko.json")); // `pnpm flow` keeps the file up to date
const wide = new WideScan({
  list: fetchTrending,
  bars: barReader(700),
  kind: (mint, symbol) => memes.kind(mint, symbol),
  ours: () => new Set(coins(seconds()).flatMap((c) => (c.meme ? [c.mint] : []))),
  trader: new PaperTrader(new LiveQuoter(market), wideStore, (msg) =>
    console.log(msg.replace("[paper]", "[wide]")),
  ),
  store: wideStore,
  heldFile: at(process.env.WIDE_HELD_PATH || "./data/wide-held.json"),
});
const seconds = () => Math.floor(Date.now() / 1000);

const lastSnapshot = () =>
  (flow.prepare("SELECT MAX(t) t FROM polls WHERE got > 0").get() as { t: number | null }).t ?? 0;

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

// Coins of the other chains have a prefix ("bsc:0x…"). The rule was only tested on Solana.
const recorded = flow.prepare(`
  SELECT c.mint, c.symbol, c.source, c.kind, s.t, s.liquidity, s.volume24h
  FROM coins c
  JOIN snaps s ON s.mint = c.mint AND s.t = (SELECT MAX(t) FROM snaps WHERE mint = c.mint)
  WHERE c.mint NOT LIKE '%:%' AND c.source != 'reference'
`);

/** Every Solana coin the recorder follows, and whether its bars are worth reading. */
function coins(now: number): (Coin & { meme: boolean; worth: boolean })[] {
  const rows = recorded.all() as {
    mint: string;
    symbol: string;
    source: string;
    kind: string | null;
    t: number;
    liquidity: number | null;
    volume24h: number | null;
  }[];
  return rows.map(({ t, kind, volume24h, ...c }) => {
    const born = Date.parse(listings.get(c.mint)?.firstPool?.createdAt ?? "") / 1000;
    const ageDays = Number.isFinite(born) ? (now - born) / 86_400 : null;
    const liquidity = now - t <= STALE_SEC ? c.liquidity : null;
    const meme = c.source === "picked" || kind !== "other";
    return {
      ...c,
      liquidity,
      ageDays,
      unsure: c.source !== "picked" && kind !== "meme",
      meme,
      // The volume here is over all of a coin's pools, so never less than the one the rule looks at.
      worth:
        meme &&
        (liquidity ?? 0) >= MIN_LIQUIDITY_USD &&
        (volume24h ?? 0) >= MIN_VOLUME_USD &&
        (ageDays ?? 0) >= MIN_AGE_DAYS,
    };
  });
}

let following = 0;
let chartsDown = false;
let readings: Reading[] = [];
let pools = new Map<string, number | null>();
const bars = new Map<string, Candle[]>();

/** Reads the bar that has just ended, for the coins that may be bought and the ones held. */
async function readBar(barEnd: number): Promise<void> {
  readListings();
  const all = coins(seconds());
  pools = new Map(all.map((c) => [c.mint, c.liquidity]));
  const held = new Set(openTrades().map((t) => t.mint));
  const asked = all.filter((c) => c.worth || held.has(c.mint));
  const queue = [...asked];
  const next: Reading[] = [];
  let failed = 0;
  bars.clear();
  const reader = async () => {
    for (let coin = queue.pop(); coin; coin = queue.pop()) {
      const list = await feed.read(coin.mint, barEnd);
      if (list === null) failed++;
      else if (list.length) {
        bars.set(coin.mint, list);
        next.push(read(coin, list, barEnd));
      }
    }
  };
  await Promise.all(Array.from({ length: READERS }, reader));
  if (failed)
    console.log(`[paper] no bars for ${failed} of ${asked.length} coins: ${feed.problem}`);
  following = all.filter((c) => c.meme).length;
  chartsDown = failed > asked.length / 2;
  readings = next;
  const ready = readings.filter((r) => r.pool).length;
  if (ready) store.ran(barEnd, ready);
}

const openTrades = () => store.trades().filter((t) => t.status === "open");
const byFall = (a: Reading, b: Reading) => a.fallPct - b.fallPct;

/** Coins the rule holds first, then the ones closest to a buy. */
function wall(): Chart[] {
  const held = new Map(
    openTrades()
      .filter((t) => t.grp === "RULE")
      .map((t) => [t.mint, t.price]),
  );
  const rank = (r: Reading) => (held.has(r.mint) ? 0 : r.signal ? 1 : r.pool ? 2 : 3);
  return [...readings]
    .sort((a, b) => rank(a) - rank(b) || byFall(a, b))
    .slice(0, WALL)
    .map((r) => chart(r, bars.get(r.mint)!, held.get(r.mint) ?? null));
}

const lastSnap = flow.prepare(
  "SELECT t, usdPrice, mcap, liquidity, holderCount FROM snaps WHERE mint = ? ORDER BY t DESC LIMIT 1",
);
function profileOf(mint: string): Profile {
  const s = lastSnap.get(mint) as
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

const supplyAt = flow.prepare(`
  SELECT mcap / usdPrice supply FROM snaps
  WHERE mint = ? AND t BETWEEN ? AND ? AND mcap > 0 AND usdPrice > 0 ORDER BY t DESC LIMIT 1
`);
const entryMcaps = new Map<number, number | null>();
/** Market cap at the price a trade was entered at, from what the recorder saw in the hour before. */
function entryMcap(trade: Trade): number | null {
  let mcap = entryMcaps.get(trade.id);
  if (mcap === undefined) {
    const seen = supplyAt.get(trade.mint, trade.loggedAt - 3600, trade.loggedAt) as
      { supply: number } | undefined;
    mcap = seen ? seen.supply * trade.price : null;
    entryMcaps.set(trade.id, mcap);
  }
  return mcap;
}

const recentFlow = flow.prepare("SELECT * FROM snaps WHERE mint = ? AND t >= ? ORDER BY t DESC");
let surgesAt = 0;
let surges: Record<string, Surge> = {};
/** The newest unusual volume of each coin; worked out once for each round of the recorder. */
function readSurges(): Record<string, Surge> {
  const newest = lastSnapshot();
  if (newest === surgesAt) return surges;
  surgesAt = newest;
  surges = {};
  for (const { mint } of recorded.all() as { mint: string }[])
    for (const row of recentFlow.all(mint, newest - SURGE_SEC) as Flow[]) {
      const found = surge(row);
      if (!found) continue;
      surges[mint] = found;
      break;
    }
  return surges;
}

function wideNow(): PaperSnapshot["wide"] {
  const now = wide.snapshot();
  return { ...now, trades: now.trades.map((t) => ({ ...t, entryMcap: wide.mcapAt(t) })) };
}

let doneAt = 0; // the bar the main test has finished with
let wideAt = 0;
/** Beside the main loop, and always after it: the main test never waits for this one. */
async function followWide(): Promise<void> {
  for (;;) {
    try {
      if (doneAt > wideAt) {
        wideAt = doneAt;
        memes = new MemeList(at("./data/coingecko.json"));
        await wide.run(wideAt);
      } else await wide.again();
    } catch (err) {
      console.error("[wide] cycle failed:", err);
    }
    await sleep(TICK_MS);
  }
}

let barAt = 0;
let charts: Chart[] = [];

// Listening first also keeps a second copy from starting.
await new Promise<void>((resolve) => {
  createServer((req, res) => {
    if (req.url === "/telegram")
      return void answerSettings(req, res, alerts, alertFile).catch((err: Error) => {
        console.error(`[telegram] settings not saved: ${err.message}`);
        if (!res.headersSent) res.writeHead(500);
        res.end();
      });
    if (req.url === "/order")
      return void answerOrder(req, res, alerts).catch(() => {
        if (!res.headersSent) res.writeHead(500);
        res.end();
      });
    if (req.url !== "/data") return void res.writeHead(404).end();
    const trades = store.trades();
    const buyable = readings.filter((r) => r.pool);
    const snapshot: PaperSnapshot = {
      now: seconds(),
      lastSnapshot: lastSnapshot(),
      barAt,
      coins: following,
      ready: buyable.length,
      chartsDown,
      near: buyable.sort(byFall).slice(0, WALL),
      charts: charts.map((c) => ({ ...c, profile: profileOf(c.mint) })),
      stats: { RULE: stats(trades, "RULE"), RANDOM: stats(trades, "RANDOM") },
      progress: progress(trades, store.barsRun()),
      book: { ...book(trades), braked: store.brakedAt() !== null },
      surges: readSurges(),
      trades: trades.map((t) => ({ ...t, entryMcap: entryMcap(t) })),
      wide: wideNow(),
    };
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(snapshot));
  })
    .once("error", () => {
      console.error(`[paper] port ${PORT} is taken: already running?`);
      process.exit(1);
    })
    .listen(PORT, "127.0.0.1", () => resolve());
});
console.log("[paper] PAPER mode, no wallet · see the app's Bot office and Paper log");
void alerts.check();
void followWide();

for (;;) {
  try {
    const now = seconds();
    const barEnd = now - (now % BAR_SEC);
    const ended = barEnd > barAt && now - barEnd >= SETTLE_SEC;
    if (ended) {
      await readBar(barEnd);
      barAt = barEnd;
      await trader.enter(readings, barEnd);
    }
    // Between bars this only asks again for the sell quotes that were not answered.
    const rsi14 = new Map(readings.map((r) => [r.mint, r.traded ? r.rsi14 : null]));
    await trader.judge(barAt, rsi14, pools);
    const fall = trader.guard(barAt);
    if (fall !== null) void alerts.braked(fall);
    if (ended) {
      await trader.compare(readings, barEnd);
      charts = wall();
      doneAt = barEnd;
    }
  } catch (err) {
    console.error("[paper] cycle failed:", err);
  }
  await sleep(TICK_MS);
}
