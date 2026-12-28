// Scores PLAN_ABC.md once. Refuses to run before the plan and the code are frozen in FROZEN_ABC.
import fs from "node:fs";
import { createHash } from "node:crypto";
import { coinsFromDisk, run, trade, type Coin, type Trade } from "./abc.mts";
const HERE = "scripts/backtest/", DAY = 86400;
const hash = (f: string) => createHash("sha256").update(fs.readFileSync(HERE + f)).digest("hex");
if (!fs.existsSync(HERE + "FROZEN_ABC")) throw Error("not frozen");
for (const line of fs.readFileSync(HERE + "FROZEN_ABC", "utf8").trim().split("\n").slice(1)) { const [h, f] = line.split("  "); if (hash(f) !== h) throw Error(`${f} changed after the freeze`); }

const mean = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN), pc = (x: number) => `${x >= 0 ? "+" : ""}${(x * 100).toFixed(2)}%`;
let seed = 11; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 8) / 2 ** 24;
const without = (tr: Trade[], key: (t: Trade) => any, n: number) => { const s = new Map<any, number>(); for (const t of tr) s.set(key(t), (s.get(key(t)) ?? 0) + t.r); const top = new Set([...s].sort((a, b) => b[1] - a[1]).slice(0, n).map((e) => e[0])); return mean(tr.filter((t) => !top.has(key(t))).map((t) => t.r)); };
const tstat = (tr: Trade[]) => { const m = mean(tr.map((t) => t.r)), b = new Map<number, number>(); for (const t of tr) { const k = Math.floor(t.t / DAY / 3); b.set(k, (b.get(k) ?? 0) + t.r - m); } return m / (Math.sqrt([...b.values()].reduce((s, x) => s + x * x, 0)) / tr.length); };
const book = (tr: Trade[]) => { let held: Trade[] = []; const ev: [number, number][] = []; let taken = 0; for (const t of [...tr].sort((a, b) => a.t - b.t)) { held = held.filter((h) => h.coin.t0 + h.end * 300 > t.t); if (held.length >= 10) continue; held.push(t); taken++; let prev = 0; for (let j = t.start + 72; j < t.end; j += 72) { const v = (t.coin.c[j] / t.coin.c[t.start] - 1) / 10; ev.push([t.coin.t0 + j * 300, v - prev]); prev = v; } ev.push([t.coin.t0 + t.end * 300, t.r / 10 - prev]); } let e = 1, peak = 1, dd = 0; for (const [, d] of ev.sort((a, b) => a[0] - b[0])) { e += d; peak = Math.max(peak, e); dd = Math.max(dd, peak - e); } return `${pc(e - 1)} worst fall ${(dd * 100).toFixed(0)} points (${taken} taken)`; };

const lower = (tr: Trade[], f: (t: Trade) => number) => { const by = new Map<Coin, number[]>(); for (const t of tr) (by.get(t.coin) ?? by.set(t.coin, []).get(t.coin)!).push(f(t)); const c = [...by.values()].map((a) => [a.reduce((s, x) => s + x, 0), a.length]), o: number[] = []; for (let k = 0; k < 4000; k++) { let s = 0, n = 0; for (let q = 0; q < c.length; q++) { const z = c[Math.floor(rnd() * c.length)]; s += z[0]; n += z[1]; } o.push(s / n); } return o.sort((a, b) => a - b)[100]; };
/** What the +2% lock changes on the same buys. */
const lockGain = (tr: Trade[]) => tr.map((t) => ({ ...t, r: trade(t.coin, t.i, true)!.r - trade(t.coin, t.i, false)!.r }));
const coins = coinsFromDisk(), byDay = new Map<string, [Coin, number][]>();
const spots = (x: Coin, big: boolean) => { const o: number[] = []; const f = big ? x.big : x.ok; for (let i = 0; i < x.n; i++) if (f[i]) o.push(i); return o; };
for (const big of [false, true]) for (const x of coins) for (const i of spots(x, big)) { const k = `${big}${Math.floor((x.t0 + i * 300) / DAY)}`; (byDay.get(k) ?? byDay.set(k, []).get(k)!).push([x, i]); }
const draw = (pick: () => [Coin, number] | undefined, lock: boolean) => { const o: number[] = []; for (let q = 0; q < 200 && o.length < 20; q++) { const p = pick(); if (!p) break; const z = trade(p[0], p[1], lock); if (z) o.push(z.r); } return o.length ? mean(o) : NaN; };
const cache = new Map<string, number[]>(), at = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

const V = { R: { big: false, lock: false, brakes: false }, "R+": { big: false, lock: false, brakes: true }, A: { big: true, lock: false, brakes: true }, B: { big: false, lock: true, brakes: true }, C: { big: true, lock: true, brakes: true } };
console.log("coins", coins.length);
const R = run(coins, V.R), Rp = run(coins, V["R+"]), A = run(coins, V.A), kept = R.filter((t) => t.coin.big[t.i]).map((t) => t.r), cut = R.filter((t) => !t.coin.big[t.i]).map((t) => t.r);
const gB = lockGain(Rp), gC = lockGain(A), aBetter = mean(kept) > mean(cut);
const better = { B: mean(gB.map((t) => t.r)) > 0 && without(gB, (t) => t.coin.mint, 3) > 0, A: aBetter, C: aBetter && mean(gC.map((t) => t.r)) > 0 && without(gC, (t) => t.coin.mint, 3) > 0 } as Record<string, boolean>;
console.log(`A keeps ${kept.length} of the rule's buys at ${pc(mean(kept))}, drops ${cut.length} at ${pc(mean(cut))}`);
console.log(`the lock changes a trade by ${pc(mean(gB.map((t) => t.r)))} on R+'s buys (${pc(without(gB, (t) => t.coin.mint, 3))} without the best 3 coins), ${pc(mean(gC.map((t) => t.r)))} on A's (${pc(without(gC, (t) => t.coin.mint, 3))})`);
for (const [name, o] of Object.entries(V)) {
  const tr = run(coins, o), r = tr.map((t) => t.r); if (!tr.length) { console.log(name, "no trades"); continue; }
  const same = mean(tr.map((t) => { const k = `${o.big}${t.coin.mint}`; const s = cache.get(k) ?? cache.set(k, spots(t.coin, o.big)).get(k)!; return draw(() => [t.coin, at(s)], o.lock); }).filter(Number.isFinite));
  const day = mean(tr.map((t) => { const s = byDay.get(`${o.big}${Math.floor(t.t / DAY)}`); return draw(() => s && at(s), o.lock); }).filter(Number.isFinite));
  const n = new Set(tr.map((t) => t.coin.mint)).size, w3 = without(tr, (t) => t.coin.mint, 3), ts = tr.map((t) => t.t).sort((a, b) => a - b), mid = Date.UTC(2026, 0, 30) / 1000;
  const marks = [tr.length >= 100 && n >= 20, mean(r) > 0 && tstat(tr) >= 2.4 && lower(tr, (t) => t.r) > 0, w3 > 0, mean(r) - Math.max(same, day) >= 0.02, better[name] ?? true], why: Record<string, number> = {}; for (const t of tr) why[t.why] = (why[t.why] ?? 0) + 1;
  console.log(`\n== ${name}: ${tr.length} trades, ${n} coins | mean ${pc(mean(r))} t ${tstat(tr).toFixed(2)} | profitable ${(r.filter((x) => x > 0).length / r.length * 100).toFixed(0)}% | median ${pc([...r].sort((a, b) => a - b)[r.length >> 1])}`);
  console.log(`   without best 3 coins ${pc(w3)}, best 3 days ${pc(without(tr, (t) => Math.floor(t.t / DAY), 3))} | random same coins ${pc(same)}, same days ${pc(day)} | 2 points dearer ${pc(mean(r) - 0.02)}`);
  console.log(`   to 29 Jan ${pc(mean(tr.filter((t) => t.t < mid).map((t) => t.r)))} (${tr.filter((t) => t.t < mid).length}), after ${pc(mean(tr.filter((t) => t.t >= mid).map((t) => t.r)))} | later fell 95%: ${pc(mean(tr.filter((t) => t.coin.lost95).map((t) => t.r)))} (${tr.filter((t) => t.coin.lost95).length}) | worst ${pc(Math.min(...r))} | ${JSON.stringify(why)}`);
  const side = run(coins, { ...o, pool: true }); console.log(`   lower bound by coin ${pc(lower(tr, (t) => t.r))} | average of coins ${pc(mean([...new Set(tr.map((t) => t.coin))].map((x) => mean(tr.filter((t) => t.coin === x).map((t) => t.r)))))} | ${Math.max(0, Math.ceil(r.reduce((s, x) => s + x, 0)))} more total losses bring it to zero | with the pool estimate ${pc(mean(side.map((t) => t.r)))} (${side.length})`);
  console.log(`   ten slots ${book(tr)} | marks ${marks.map((m, i) => `${i + 1}:${m ? "yes" : "NO"}`).join(" ")} => ${!marks[0] ? "NO VERDICT" : marks.every(Boolean) ? "PASS" : "FAIL"}`);
}
