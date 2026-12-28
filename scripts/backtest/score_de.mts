// Scores PLAN_DE.md once, with PERIOD=2. Refuses to run before the plan and the code are frozen in FROZEN_DE.
import fs from "node:fs";
import { createHash } from "node:crypto";
import { coinsFromDisk, run, trade, type Coin, type Taken as Trade } from "./de.mts";
const HERE = "scripts/backtest/", DAY = 86400;
const hash = (f: string) => createHash("sha256").update(fs.readFileSync(HERE + f)).digest("hex");
if (!fs.existsSync(HERE + "FROZEN_DE")) throw Error("not frozen");
for (const line of fs.readFileSync(HERE + "FROZEN_DE", "utf8").trim().split("\n").slice(1)) { const [h, f] = line.split("  "); if (hash(f) !== h) throw Error(`${f} changed after the freeze`); }

const mean = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN), pc = (x: number) => `${x >= 0 ? "+" : ""}${(x * 100).toFixed(2)}%`;
let seed = 11; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 8) / 2 ** 24;
const without = (tr: Trade[], key: (t: Trade) => any, n: number) => { const s = new Map<any, number>(); for (const t of tr) s.set(key(t), (s.get(key(t)) ?? 0) + t.r); const top = new Set([...s].sort((a, b) => b[1] - a[1]).slice(0, n).map((e) => e[0])); return mean(tr.filter((t) => !top.has(key(t))).map((t) => t.r)); };
const tstat = (tr: Trade[]) => { const m = mean(tr.map((t) => t.r)), b = new Map<number, number>(); for (const t of tr) { const k = Math.floor(t.t / DAY / 3); b.set(k, (b.get(k) ?? 0) + t.r - m); } return m / (Math.sqrt([...b.values()].reduce((s, x) => s + x * x, 0)) / tr.length); };
const book = (tr: Trade[]) => { let held: Trade[] = []; const ev: [number, number][] = []; let taken = 0; for (const t of [...tr].sort((a, b) => a.t - b.t)) { held = held.filter((h) => h.coin.t0 + h.end * 300 > t.t); if (held.length >= 10) continue; held.push(t); taken++; let prev = 0; for (let j = t.start + 72; j < t.end; j += 72) { const v = (t.coin.c[j] / t.coin.c[t.start] - 1) / 10; ev.push([t.coin.t0 + j * 300, v - prev]); prev = v; } ev.push([t.coin.t0 + t.end * 300, t.r / 10 - prev]); } let e = 1, peak = 1, dd = 0; for (const [, d] of ev.sort((a, b) => a[0] - b[0])) { e += d; peak = Math.max(peak, e); dd = Math.max(dd, peak - e); } return `${pc(e - 1)} worst fall ${(dd * 100).toFixed(0)} points (${taken} taken)`; };

const lower = (tr: Trade[], f: (t: Trade) => number) => { const by = new Map<Coin, number[]>(); for (const t of tr) (by.get(t.coin) ?? by.set(t.coin, []).get(t.coin)!).push(f(t)); const c = [...by.values()].map((a) => [a.reduce((s, x) => s + x, 0), a.length]), o: number[] = []; for (let k = 0; k < 4000; k++) { let s = 0, n = 0; for (let q = 0; q < c.length; q++) { const z = c[Math.floor(rnd() * c.length)]; s += z[0]; n += z[1]; } o.push(s / n); } return o.sort((a, b) => a - b)[100]; };
const everyCoin = coinsFromDisk(), coins = everyCoin.filter((x) => x.meme), byDay = new Map<number, [Coin, number][]>(), mint = (t: Trade) => t.coin.mint;
const spots = (x: Coin, up: boolean) => { const o: number[] = []; for (let i = 0; i < x.n; i++) if (x.ok[i] && (!up || x.up[i])) o.push(i); return o; };
const draw = (pick: () => [Coin, number] | undefined) => { const o: number[] = []; for (let q = 0; q < 200 && o.length < 20; q++) { const p = pick(); if (!p) break; const z = trade(p[0], p[1], false); if (z) o.push(z.r); } return o.length ? mean(o) : NaN; };
const at = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
/** Mean of a minus mean of b, and its 95% interval by coin. */
const gap = (a: Trade[], b: Trade[]) => { const by = new Map<Coin, number[]>(); const put = (t: Trade, k: number) => { const e = by.get(t.coin) ?? by.set(t.coin, [0, 0, 0, 0]).get(t.coin)!; e[k] += t.r; e[k + 1]++; }; a.forEach((t) => put(t, 0)); b.forEach((t) => put(t, 2)); const c = [...by.values()], o: number[] = []; for (let k = 0; k < 4000; k++) { const s = [0, 0, 0, 0]; for (let q = 0; q < c.length; q++) { const z = at(c); for (let w = 0; w < 4; w++) s[w] += z[w]; } o.push(s[0] / s[1] - s[2] / s[3]); } o.sort((x, y) => x - y); const all = [0, 1, 2, 3].map((w) => c.reduce((s, z) => s + z[w], 0)); 
  // without the three coins that raise the difference most
  const diff = (l: number[][]) => { const s = [0, 1, 2, 3].map((w) => l.reduce((q, z) => q + z[w], 0)); return s[0] / s[1] - s[2] / s[3]; }; let left = [...c]; for (let k = 0; k < 3; k++) { let best = 0, low = Infinity; left.forEach((_, q) => { const d = diff(left.filter((__, w) => w !== q)); if (d < low) { low = d; best = q; } }); left.splice(best, 1); } return { d: all[0] / all[1] - all[2] / all[3], lo: o[100], hi: o[3899], without3: diff(left) }; };
const R = run(coins, "R"), D = run(coins, "D"), E = run(coins, "E"), CUT = Date.UTC(2026, 8, 26) / 1000;
const part = (tr: Trade[], k: number) => tr.filter((t) => (t.t >= CUT) === (k === 1)), diffOf = (a: Trade[], b: Trade[]) => mean(a.map((t) => t.r)) - mean(b.map((t) => t.r));
const kept = R.filter((t) => t.coin.up[t.i]), cut = R.filter((t) => !t.coin.up[t.i]), dR = gap(D, R), eR = gap(kept, cut);
const dP = [0, 1].map((k) => diffOf(part(D, k), part(R, k))), eP = [0, 1].map((k) => diffOf(part(kept, k), part(cut, k)));
const better: Record<string, boolean> = { R: true, D: dR.lo > 0 && dR.without3 > 0 && dP.every((d) => d > 0), E: eR.lo > 0 && eR.without3 > 0 && eP.every((d) => d > 0) };
console.log("coins", coins.length); const g = (x: typeof dR) => `${pc(x.d)} (${pc(x.lo)} to ${pc(x.hi)}), without the 3 coins that help most ${pc(x.without3)}`;
console.log(`D against R: ${g(dR)}; before and after 26 Sep ${dP.map(pc).join(", ")}`); console.log(`E, kept against dropped: ${g(eR)}; before and after 26 Sep ${eP.map(pc).join(", ")}`);
const RP = run(coins, "R", true), sum = (tr: Trade[]) => tr.reduce((s, t) => s + t.r, 0).toFixed(0); for (const [n, tr] of [["R", RP], ["D", run(coins, "D", true)], ["E", run(coins, "E", true)]] as const) console.log(`with the pool estimate of $100k: ${n} ${pc(mean(tr.map((t) => t.r)))} (${tr.length})`);
console.log(`with the ${everyCoin.length - coins.length} coins of unknown kind: ${(["R", "D", "E"] as const).map((k) => { const tr = run(everyCoin, k); return `${k} ${pc(mean(tr.map((t) => t.r)))} (${tr.length})`; }).join(", ")}`);
const any = (x: Coin) => { const o = new Uint8Array(x.n), s = spots(x, false); for (let k = 0; k < s.length / 100; k++) o[at(s)] = 1; return o; }; const blind = run(coins, "D", false, any); console.log(`random bar, then the same wait: ${pc(mean(blind.map((t) => t.r)))} (${blind.length})`);
const seen = new Set(JSON.parse(fs.readFileSync("data/history/picked.json", "utf8")).map((c: any) => c.mint));
for (const [name, tr] of [["R", R], ["D", D], ["E", E]] as const) {
  const up = name === "E", r = tr.map((t) => t.r), cache = new Map<string, number[]>(); byDay.clear();
  for (const x of coins) for (const i of spots(x, up)) { const k = Math.floor((x.t0 + i * 300) / DAY); (byDay.get(k) ?? byDay.set(k, []).get(k)!).push([x, i]); }
  const same = mean(tr.map((t) => { const s = cache.get(mint(t)) ?? cache.set(mint(t), spots(t.coin, up)).get(mint(t))!; return draw(() => (s.length ? [t.coin, at(s)] : undefined)); }).filter(Number.isFinite));
  const day = mean(tr.map((t) => { const s = byDay.get(Math.floor(t.t / DAY)); return draw(() => s && at(s)); }).filter(Number.isFinite));
  const n = new Set(tr.map(mint)).size, w3 = without(tr, mint, 3), half = [part(tr as Trade[], 0), part(tr as Trade[], 1)], dead = tr.filter((t) => t.coin.lost95), why: Record<string, number> = {}; for (const t of tr) why[t.why] = (why[t.why] ?? 0) + 1;
  const marks = [tr.length >= 100 && n >= 20, mean(r) > 0 && tstat(tr) >= 2.24 && lower(tr, (t) => t.r) > 0, w3 > 0, mean(r) - Math.max(same, day) >= 0.02, better[name]];
  console.log(`\n== ${name}: ${tr.length} trades, ${n} coins | mean ${pc(mean(r))} t ${tstat(tr).toFixed(2)} | profitable ${(r.filter((x) => x > 0).length / r.length * 100).toFixed(0)}% | lower bound by coin ${pc(lower(tr, (t) => t.r))} | without best 3 coins ${pc(w3)}`);
  console.log(`   random same coins ${pc(same)}, same days ${pc(day)} | 2 points dearer ${pc(mean(r) - 0.02)} | before and after 26 Sep ${half.map((h) => `${pc(mean(h.map((t) => t.r)))} (${h.length})`).join(", ")} | later fell 95% ${pc(mean(dead.map((t) => t.r)))} (${dead.length})`);
  const fresh = tr.filter((t) => !seen.has(mint(t))); console.log(`   total ${sum(tr as Trade[])} stakes | without the best 10 trades ${pc(mean([...r].sort((a, b) => b - a).slice(10)))} | coins not in the first period ${pc(mean(fresh.map((t) => t.r)))} (${fresh.length})`);
  console.log(`   worst ${pc(Math.min(...r))} | ${JSON.stringify(why)} | ${Math.max(0, Math.ceil(r.reduce((s, x) => s + x, 0)))} more total losses bring it to zero | ten slots ${book(tr)}`);
  console.log(`   marks ${marks.map((m, i) => `${i + 1}:${m ? "yes" : "NO"}`).join(" ")}${name === "R" ? "" : ` => ${!marks[0] ? "NO VERDICT" : marks.every(Boolean) ? "PASS" : "FAIL"}`}`);
}
