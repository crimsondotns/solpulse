// Daily bars of every coin found, to see which of them traded enough during the exam period.
import fs from "node:fs";
import { DIR } from "./period.mjs";
import { page, stats, QUOTE, SL } from "./feed.mjs";
const list = JSON.parse(fs.readFileSync(DIR + "found.json"));
const queue = list.filter((p) => !fs.existsSync(`${DIR}daily/${p.baseToken.address}.json`));
let ok = 0, none = 0;
const start = Date.now();
async function work() {
  for (let p; (p = queue.shift()); ) {
    let got = null, slug;
    for (slug of SL[p.dexId]) if ((got = await page(slug, p.pairAddress, QUOTE[p.quoteToken.symbol], "", "solana", 1440))?.length) break;
    if (got?.length) { ok++; fs.writeFileSync(`${DIR}daily/${p.baseToken.address}.json`, JSON.stringify({ slug, bars: got.map((b) => [b.t, ...b.k]) })); } else none++;
    if ((ok + none) % 200 === 0) console.log(ok, none, "left", queue.length, JSON.stringify(stats), Math.round((Date.now() - start) / 1000) + "s");
  }
}
await Promise.all(Array.from({ length: 8 }, work));
console.log("DONE", ok, none, JSON.stringify(stats), Math.round((Date.now() - start) / 1000) + "s");
