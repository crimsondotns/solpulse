// pnpm paper: trades the 5-minute rule on paper from what `pnpm flow` records.
import { createServer } from "node:http";
import path from "node:path";
import Database from "better-sqlite3";
import { loadConfig } from "../config.js";
import { sleep } from "../sources/http.js";
import { SolanaRpcClient } from "../sources/solana-rpc.js";
import { LiveMarket } from "./market.js";
import { BAR_SEC, MIN_BARS, PaperStore, PaperTrader, read, stats, type Reading, type Sample } from "./paper5m.js";
import { PAPER_PAGE } from "./paper5m-page.js";

const PORT = Number(process.env.PAPER_PORT || 8790);
const TICK_MS = 15_000;
const POLL_SEC = 60;
const LATE_SEC = 240; // older than this and the price is no longer the signal's

const at = (file: string) => path.resolve(process.cwd(), file);
const config = loadConfig();
const flow = new Database(at(process.env.FLOW_DB_PATH || "./data/flow.db"), { readonly: true, fileMustExist: true });
const store = new PaperStore(at(process.env.PAPER_DB_PATH || "./data/paper5m.db"));
const trader = new PaperTrader(new LiveMarket(new SolanaRpcClient(config.solanaRpcUrl), config.jupiterQuoteUrl, config.jupiterApiKey), store);
const seconds = () => Math.floor(Date.now() / 1000);

const lastSnapshot = () => (flow.prepare("SELECT MAX(t) t FROM polls WHERE got > 0").get() as { t: number | null }).t ?? 0;

function readAll(barEnd: number): Reading[] {
  const coins = flow.prepare("SELECT mint, symbol, source FROM coins WHERE source != 'reference'").all() as { mint: string; symbol: string; source: string }[];
  const history = flow.prepare("SELECT t, usdPrice, liquidity, buyVolume, sellVolume FROM snaps WHERE mint = ? AND t >= ? AND t < ? ORDER BY t");
  return coins.map((c) => read(c.mint, c.symbol, c.source, history.all(c.mint, barEnd - 86_400, barEnd) as Sample[], barEnd));
}

let readings: Reading[] = [];
let barAt = 0;

// Listening first also keeps a second copy from starting.
await new Promise<void>((resolve) => {
  createServer((req, res) => {
    if (req.url === "/") res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(PAPER_PAGE);
    else if (req.url === "/data") {
      const trades = store.trades();
      res.writeHead(200, { "content-type": "application/json" }).end(
        JSON.stringify({
          now: seconds(),
          lastSnapshot: lastSnapshot(),
          barAt,
          minBars: MIN_BARS,
          coins: readings.length,
          ready: readings.filter((r) => r.bars >= MIN_BARS).length,
          longest: Math.max(0, ...readings.map((r) => r.bars)),
          up: readings.filter((r) => r.up).sort((a, b) => a.rsi! - b.rsi!),
          stats: { RULE: stats(trades, "RULE"), RANDOM: stats(trades, "RANDOM") },
          trades,
        })
      );
    } else res.writeHead(404).end();
  })
    .once("error", () => {
      console.error(`[paper] port ${PORT} is taken: already running?`);
      process.exit(1);
    })
    .listen(PORT, "127.0.0.1", () => resolve());
});
console.log(`[paper] PAPER mode, no wallet · http://127.0.0.1:${PORT}`);

let polledAt = 0;
for (;;) {
  try {
    const now = seconds();
    const barEnd = now - (now % BAR_SEC);
    // Wait until the recorder has moved past the bar, so the bar is complete.
    if (barEnd > barAt && lastSnapshot() >= barEnd) {
      barAt = barEnd;
      readings = readAll(barEnd);
      if (now - barEnd <= LATE_SEC) await trader.enter(readings, barEnd, now);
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
