// Which coins' bars are too incomplete to score, by day against the daily bars. Looks at volume only.
import fs from "node:fs";
import { DIR } from "./period.mjs";
const DAY = 86400, J = (f) => JSON.parse(fs.readFileSync(DIR + f)), out = [];
let days = 0, short = 0, coins = 0, missing = 0;
for (const c of J("picked.json")) {
  if (!fs.existsSync(`${DIR}bars/${c.mint}.json`)) { missing++; continue; }
  coins++; const sum = new Map(); for (const r of J(`bars/${c.mint}.json`)) { const d = Math.floor(r[0] / DAY) * DAY; sum.set(d, (sum.get(d) ?? 0) + r[5]); }
  let bad = 0; for (const b of J(`daily/${c.mint}.json`).bars) if (b[0] >= c.from && b[0] + DAY <= c.to && b[5] >= 5e4) { days++; const x = (sum.get(b[0]) ?? 0) / b[5]; if (x < 0.9) short++; if (x < 0.5) bad++; }
  if (bad) out.push({ mint: c.mint, sym: c.sym, bad, days: c.days, dead: c.price * c.supply < c.peak * 0.05 });
}
fs.writeFileSync(DIR + "exclude.json", JSON.stringify(out));
console.log({ coins, missing, days, shortBy10pct: short, excluded: out.length, excludedDead: out.filter((x) => x.dead).length }, out.map((x) => `${x.sym}:${x.bad}/${x.days}`).join(" "));
