// Which coins to fetch in 5-minute bars: memecoins with a day of $50k+ traded at 3+ days old inside the exam period.
import fs from "node:fs";
import { MemeList } from "../../src/swap/memes.ts";
const DIR = "data/history/", DAY = 86400, FROM = Date.UTC(2025, 9, 1) / 1000, TO = Date.UTC(2026, 4, 29) / 1000;
const memes = new MemeList("data/coingecko.json"), out: any[] = [], skipped: string[] = [], late: number[] = [];
for (const p of JSON.parse(fs.readFileSync(DIR + "found.json", "utf8"))) {
  const mint = p.baseToken.address, file = `${DIR}daily/${mint}.json`;
  if (!fs.existsSync(file)) continue;
  const { slug, bars } = JSON.parse(fs.readFileSync(file, "utf8")), born = Math.min(p.pairCreatedAt / 1000, bars[0][0] + DAY);
  const good = bars.filter((b: number[]) => b[0] >= FROM && b[0] < TO && b[5] >= 5e4 && b[0] >= born + 3 * DAY);
  if (!good.length) continue;
  const kind = memes.kind(mint, p.baseToken.symbol);
  if (kind === "other") { skipped.push(p.baseToken.symbol); continue; }
  const price = Number(p.priceUsd), supply = (p.fdv ?? 0) / price || 0;
  out.push({ mint, sym: p.baseToken.symbol, name: p.baseToken.name, kind, slug, dex: p.dexId, pool: p.pairAddress, quote: p.quoteToken.symbol, born, supply, liq: p.liquidity?.usd ?? 0, price, days: good.length, from: Math.max(FROM, good[0][0] - 4 * DAY), to: Math.min(TO, good.at(-1)[0] + 5 * DAY), peak: Math.max(...good.map((b: number[]) => b[4])) * supply });
}
fs.writeFileSync(DIR + "picked.json", JSON.stringify(out));
const c = (f: any) => out.filter(f).length;
console.log({ picked: out.length, meme: c((x: any) => x.kind === "meme"), under5kNow: c((x: any) => x.liq < 5000), noSupply: c((x: any) => !x.supply), peak2M: c((x: any) => x.peak >= 2e6), peak2MdeadNow: c((x: any) => x.peak >= 2e6 && x.liq < 5000), coinDays: out.reduce((a, x) => a + x.days, 0), pages: Math.round(out.reduce((a, x) => a + (x.to - x.from) / 300 / 1000, 0)) });
console.log("not memecoins:", skipped.join(" ")); console.log("unknown:", out.filter((x) => x.kind === "unknown").sort((a, b) => b.peak - a.peak).slice(0, 80).map((x) => x.sym).join(" "));
