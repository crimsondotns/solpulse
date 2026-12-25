// Paper-trading swap bot: real Jupiter quotes, no wallet, no transactions.
import path from "node:path";
import { loadConfig } from "../config.js";
import { sleep } from "../sources/http.js";
import { SolanaRpcClient } from "../sources/solana-rpc.js";
import { DEFAULT_SETTINGS, SwapBot } from "./bot.js";
import { MEMECOINS } from "./coins.js";
import { LiveMarket } from "./market.js";
import { evaluate } from "./report.js";
import { SwapStore } from "./store.js";

const CYCLE_MS = 5 * 60_000;

const config = loadConfig();
const store = new SwapStore(path.resolve(process.cwd(), process.env.SWAP_DB_PATH || "./data/swap.db"));
const market = new LiveMarket(new SolanaRpcClient(config.solanaRpcUrl), config.jupiterQuoteUrl, config.jupiterApiKey);
const bot = new SwapBot(market, store, MEMECOINS);
const args = process.argv.slice(2);

if (args.includes("--report")) {
  const positions = store.positions();
  console.log(`Paper equity $${bot.equity().toFixed(2)} (started $${DEFAULT_SETTINGS.startUsd})`);
  for (const p of positions.filter((x) => x.closedAt === null)) {
    console.log(`  open ${p.symbol}: ${((p.markPrice / p.entryPrice - 1) * 100).toFixed(1)}%`);
  }
  for (const c of evaluate(positions, store.snapshots(), DEFAULT_SETTINGS.startUsd, Math.floor(Date.now() / 1000))) {
    console.log(`${c.pass ? "PASS" : "----"}  ${c.name}: ${c.value}`);
  }
} else {
  if (args.includes("--resume")) bot.resume();
  console.log(`[swap] PAPER mode · ${Object.keys(MEMECOINS).length} memecoins · Ctrl+C to stop`);
  do {
    await bot.cycle().catch((err) => console.error("[swap] cycle failed:", err));
    if (!args.includes("--once")) await sleep(CYCLE_MS);
  } while (!args.includes("--once"));
}
store.shutdown();
