// The Solana block number at the start of each day, read from the daily bars of the busiest coins. Pages are asked for by block.
import fs from "node:fs";
import { DIR } from "./period.mjs";
import { page, QUOTE } from "./feed.mjs";
const days = new Map();
const busy = JSON.parse(fs.readFileSync(DIR + "picked.json")).sort((a, b) => b.days - a.days).slice(0, 25);
await Promise.all(busy.map(async (c) => { for (const b of (await page(c.slug, c.pool, QUOTE[c.quote], "", "solana", 1440)) ?? []) days.set(b.t, Math.min(days.get(b.t) ?? Infinity, b.lo)); }));
const out = [...days].sort((a, b) => a[0] - b[0]).filter((d) => d[0] >= Date.UTC(2025, 8, 20) / 1000);
fs.writeFileSync(DIR + "blocks.json", JSON.stringify(out));
const rate = out.slice(1).map((d, i) => (d[1] - out[i][1]) / (d[0] - out[i][0]));
console.log(out.length, "days, blocks a second", Math.min(...rate).toFixed(2), "to", Math.max(...rate).toFixed(2));
