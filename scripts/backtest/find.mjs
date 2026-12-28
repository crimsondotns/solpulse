// Finds Solana coins born before the exam period ended, dead ones included, by plain word searches.
import fs from "node:fs";
import { DIR, TO } from "./period.mjs";
const BORN_BEFORE = (TO - 3 * 86400) * 1000, found = new Map();
const words = fs.readFileSync("scripts/backtest/words.txt", "utf8").trim().split(" "), queue = words.flatMap((w) => [w, `${w}%20sol`]);
let bad = 0;
async function work() {
  for (let q; (q = queue.shift()); ) {
    const r = await fetch(`https://api.dexscreener.com/latest/dex/search?q=${q}`, { signal: AbortSignal.timeout(15000) }).catch(() => null);
    if (!r?.ok) { bad++; await new Promise((s) => setTimeout(s, 3000)); continue; }
    for (const p of (await r.json()).pairs ?? []) {
      if (p.chainId !== "solana" || !["SOL", "USDC"].includes(p.quoteToken.symbol) || !(p.pairCreatedAt < BORN_BEFORE) || !["pumpswap", "raydium", "meteora", "orca"].includes(p.dexId)) continue;
      const old = found.get(p.baseToken.address);
      if (!old || (p.liquidity?.usd ?? 0) > (old.liquidity?.usd ?? 0)) found.set(p.baseToken.address, p);
    }
    await new Promise((s) => setTimeout(s, 700));
  }
}
await Promise.all(Array.from({ length: 5 }, work));
fs.writeFileSync(DIR + "found.json", JSON.stringify([...found.values()]));
console.log("words", words.length, "coins", found.size, "failed", bad, "pool under $5k now", [...found.values()].filter((p) => (p.liquidity?.usd ?? 0) < 5000).length);
