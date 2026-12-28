// 5-minute bars of the picked coins, exam period only, checked day by day against the daily bars.
// Run again to fill in what failed. A coin is saved only when every page arrived.
import fs from "node:fs";
import { DIR } from "./period.mjs";
import { page, stats, QUOTE } from "./feed.mjs";
const DAY = 86400, J = (f) => JSON.parse(fs.readFileSync(DIR + f));
const MAJORS = /^(NEAR|BNB|ADA|USDC-SOL|SOL-.*|.*-USDT|BCH|XMR|DEXE|LTC|TRX|ZEC|XRP|AVAX|ENA|SPDR|BUILD|SPCX)$/;
const blocks = J("blocks.json"), only = process.argv[2]?.split(",");
const blockAfter = (t) => blocks.find((d) => d[0] >= t + DAY)[1];
const all = J("picked.json").filter((c) => (only ? only.includes(c.sym) : c.kind === "meme" || !MAJORS.test(c.sym.trim())));
const queue = all.filter((c) => !fs.existsSync(`${DIR}bars/${c.mint}.json`)).sort((a, b) => b.to - b.from - (a.to - a.from));
const failed = [], thin = [];
let ok = 0;
async function fetchCoin(c) {
  const bars = new Map();
  for (let before = blockAfter(c.to); ; ) {
    const got = await page(c.slug, c.pool, QUOTE[c.quote], before);
    if (got === null) throw Error("page failed");
    const fresh = got.filter((b) => !bars.has(b.t));
    for (const b of fresh) bars.set(b.t, b.k);
    if (!fresh.length || got[0].t <= c.from) break;
    before = got[0].lo;
  }
  return [...bars].filter(([t]) => t >= c.from && t < c.to).sort((a, b) => a[0] - b[0]).map(([t, k]) => [t, ...k]);
}
/** Days whose 5-minute volume is under 90% of the daily bar's. */
function badDays(c, rows) {
  const sum = new Map();
  for (const r of rows) { const d = Math.floor(r[0] / DAY) * DAY; sum.set(d, (sum.get(d) ?? 0) + r[5]); }
  return J(`daily/${c.mint}.json`).bars.filter((b) => b[0] >= c.from && b[0] + DAY <= c.to && b[5] >= 1000 && (sum.get(b[0]) ?? 0) < b[5] * 0.9).length;
}
const start = Date.now(), say = (x) => console.log(x, ok, "failed", failed.length, "thin", thin.length, "left", queue.length, JSON.stringify(stats), Math.round((Date.now() - start) / 1000) + "s");
async function work() {
  for (let c; (c = queue.shift()); ) {
    try {
      const rows = await fetchCoin(c), bad = badDays(c, rows);
      if (bad) thin.push([c.sym, c.mint, bad, c.days]);
      fs.writeFileSync(`${DIR}bars/${c.mint}.json`, JSON.stringify(rows)); ok++;
    } catch (e) { failed.push([c.sym, c.mint, e.message]); }
    if ((ok + failed.length) % 25 === 0) say("");
  }
}
await Promise.all(Array.from({ length: 12 }, work));
if (!only) fs.writeFileSync(DIR + "gaps.json", JSON.stringify({ failed, thin }));
say("DONE"); console.log("failed", JSON.stringify(failed)); console.log("days short", JSON.stringify(thin.map((t) => [t[0], t[2], t[3]])));
