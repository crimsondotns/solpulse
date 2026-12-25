// Runs the signal logger and serves its dashboard on this machine only.
import { createServer } from "node:http";
import path from "node:path";
import { loadConfig } from "../config.js";
import { splitCoin } from "../lib/solpulse/chains.js";
import { fetchTrending } from "../lib/solpulse/dexscreener.server.js";
import { sleep } from "../sources/http.js";
import { SolanaRpcClient } from "../sources/solana-rpc.js";
import { NOT_MEME } from "./coins.js";
import { LiveMarket } from "./market.js";
import { OfficeFeed } from "./office.js";
import { OFFICE_PAGE } from "./office-page.js";
import { SIGNALS_PAGE } from "./signals-page.js";
import { H4 } from "./strategy.js";
import { SignalStore, SignalTracker, stats, verdict, EARLY_LOOK, VERDICT_AT } from "./signals.js";

const PORT = Number(process.env.SIGNALS_PORT || 8788);
const POLL_MS = 5 * 60_000;
const UNIVERSE_MS = 30 * 60_000;

const config = loadConfig();
const store = new SignalStore(
  path.resolve(process.cwd(), process.env.SIGNALS_DB_PATH || "./data/signals.db"),
);
const seconds = () => Math.floor(Date.now() / 1000);
const feed = new OfficeFeed(
  (mint) => store.coins().find((c) => c.mint === mint)?.symbol ?? "",
  seconds,
);
const market = feed.wrap(
  new LiveMarket(
    new SolanaRpcClient(config.solanaRpcUrl),
    config.jupiterQuoteUrl,
    config.jupiterApiKey,
  ),
);
const tracker = new SignalTracker(market, store);

createServer((req, res) => {
  // Lets the web app on this machine read the bot. Everything served here is read-only.
  const origin = req.headers.origin;
  if (origin && /^http:\/\/(localhost|127\.0\.0\.1):808[01]$/.test(origin)) res.setHeader("access-control-allow-origin", origin);
  const url = new URL(req.url ?? "/", "http://local");
  if (url.pathname === "/coins") {
    const rows = store
      .coins()
      .sort((x, y) => y.eligibleBar - x.eligibleBar)
      .map((c) => ({ mint: c.mint, symbol: c.symbol }));
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(rows));
  } else if (req.url === "/") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(SIGNALS_PAGE);
  } else if (req.url === "/office") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(OFFICE_PAGE);
  } else if (req.url === "/office-data") {
    const signals = store.signals().filter((s) => s.grp === "A");
    const bar = SignalTracker.bar(seconds());
    const coins = store.coins();
    res.writeHead(200, { "content-type": "application/json" }).end(
      JSON.stringify({
        now: seconds(),
        nextBar: bar + H4 + 180,
        coins: coins.length,
        scanned: coins.filter((c) => c.scannedBar >= bar).length,
        open: signals.filter((s) => s.status === "open").length,
        closed: signals.filter((s) => s.pnlPct !== null).length,
        scout: feed.scout,
        analyst: feed.analyst,
        clerk: feed.clerk,
        chart: feed.chart,
        readings: [...feed.readings].filter(([, r]) => r.bar === bar).map(([mint, r]) => ({ mint, ...r })),
      }),
    );
  } else if (req.url === "/data") {
    const signals = store.signals();
    res.writeHead(200, { "content-type": "application/json" }).end(
      JSON.stringify({
        now: seconds(),
        coins: store.coins().length,
        scans: store.scans(12),
        verdict: verdict(signals),
        goals: { early: EARLY_LOOK, verdict: VERDICT_AT },
        stats: { A: stats(signals, "A"), B: stats(signals, "B"), C: stats(signals, "C") },
        signals,
      }),
    );
  } else {
    res.writeHead(404).end();
  }
}).listen(PORT, "127.0.0.1", () =>
  console.log(`[signals] PAPER mode · dashboard http://127.0.0.1:${PORT}`),
);

let polledAt = 0;
let listedAt = 0;
const skip = new Set<string>();
const drawn = new Set<string>();
let reviewed = 0;
for (;;) {
  try {
    if (Date.now() - listedAt > UNIVERSE_MS) {
      feed.scout = { text: "หาเหรียญฮิตบน DexScreener", at: seconds() };
      // This experiment was frozen on Solana's 6-hour list.
      const rows = (await fetchTrending()).filter((r) => r.trend === "6h" && splitCoin(r.mint).chain === "solana");
      for (const r of rows) {
        if (!NOT_MEME.has(r.symbol.trim()))
          store.see(
            {
              mint: r.mint,
              symbol: r.symbol.trim(),
              pool: r.pairAddress,
              liquidityUsd: r.liquidityUsd,
            },
            seconds(),
          );
      }
      listedAt = Date.now();
      feed.scout = { text: `เจอแล้ว เฝ้า ${store.coins().length} เหรียญ`, at: seconds() };
      console.log(`[signals] watching ${store.coins().length} coins`);
    }
    if (Date.now() - polledAt > POLL_MS) {
      polledAt = Date.now();
      skip.clear();
      await tracker.poll(seconds());
    }
    if (!(await tracker.scanNext(seconds(), skip))) {
      // Nothing left to scan. After a restart the map is empty, so fill it in (display only).
      const bar = SignalTracker.bar(seconds());
      const unseen = store
        .coins()
        .find((c) => feed.readings.get(c.mint)?.bar !== bar && !drawn.has(`${c.mint}:${bar}`));
      if (unseen) {
        drawn.add(`${unseen.mint}:${bar}`);
        await market.candles(unseen.mint, unseen.pool);
      } else {
        // All read: go back over them from the cache, so the screen keeps moving until the next bar.
        const read = [...feed.readings].filter(([, r]) => r.bar === bar);
        const next = store.coins().find((c) => c.mint === read[reviewed++ % (read.length || 1)]?.[0]);
        if (next) {
          await market.candles(next.mint, next.pool);
          feed.analyst = { text: `ทบทวนกราฟ ${next.symbol}`, at: seconds() };
        }
        await sleep(8_000);
      }
    }
  } catch (err) {
    console.error("[signals] cycle failed:", err);
    await sleep(60_000);
  }
}
