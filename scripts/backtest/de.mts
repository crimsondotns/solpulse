// The simulator of abc.mts with the two buying moments of PLAN_DE.md. abc.mts stays as it was frozen.
// Run with PERIOD=2. `check` compares the signals with rule.ts and shows no result.
import fs from "node:fs";
import { DIR, TO as END } from "./period.mjs";
import * as rule from "../../src/swap/rule.ts";
import { tidy } from "../../src/swap/bars.ts";
const BAR = 300, DAY = 86400, COST = 0.017, LATE = 24, HOLD = rule.HOLD_SEC / BAR;
const LAST_BUY = END - 3 * DAY - 3 * 3600;
const now = new Map<string, any>(JSON.parse(fs.readFileSync(DIR + "found.json", "utf8")).map((p: any) => [p.baseToken.address, p]));

export interface Coin { mint: string; sym: string; born: number; t0: number; n: number; c: Float64Array; v: Float64Array; rsi14: Float64Array; ok: Uint8Array; up: Uint8Array; big: Uint8Array; deep: Uint8Array; signal: Uint8Array; rows: any[]; lost95: boolean; meme: boolean; order: number }
export interface Trade { coin: Coin; i: number; start: number; end: number; r: number; why: string; t: number }

function wilder(cs: number[], n: number) { let g = 0, l = 0; return cs.map((c, i) => { if (!i) return 50; const d = c - cs[i - 1]; g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n; return l === 0 ? 100 : 100 - 100 / (1 + g / l); }); }

export function load(m: any): Coin | null {
  const raw: number[][] = JSON.parse(fs.readFileSync(`${DIR}bars/${m.mint}.json`, "utf8")).filter((b: number[]) => b[4] > 0 && b[5] > 0);
  if (raw.length < 300) return null;
  const clean = tidy(raw.map((b) => ({ t: b[0], o: b[1], h: b[2], l: b[3], c: b[4], v: b[5] }))), rows = clean.map((b, i) => [b.t, b.o, b.h, b.l, b.c, b.v, raw[i][6] * (b.c / raw[i][4])]);
  const t0 = rows[0][0], n = (Math.min(END, m.to) - t0) / BAR | 0, p = now.get(m.mint);
  const x: Coin = { mint: m.mint, sym: m.sym, born: m.born, t0, n, c: new Float64Array(n), v: new Float64Array(n), rsi14: new Float64Array(n).fill(NaN), ok: new Uint8Array(n), up: new Uint8Array(n), big: new Uint8Array(n), deep: new Uint8Array(n), signal: new Uint8Array(n), rows, lost95: m.price * m.supply < m.peak * 0.05, meme: m.kind === "meme", order: [...m.mint as string].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0, 7) };
  const cs = rows.map((b) => b[4]), r7 = wilder(cs, 7), r14 = wilder(cs, 14), solNow = Number(p.priceUsd) / Number(p.priceNative) || 1, usdc = m.quote === "USDC";
  let back3 = 0, from3 = 0, from1 = 0, vol = 0;
  for (let k = 0; k < rows.length; k++) {
    const [t, , h, l, c, v, native] = rows[k], i = (t - t0) / BAR; if (i >= n) break;
    x.c[i] = c; x.v[i] = v; x.rsi14[i] = r14[k]; vol += v;
    while (rows[from1][0] <= t - DAY) vol -= rows[from1++][5];
    while (rows[from3][0] <= t - 3 * DAY) from3++;
    while (back3 + 1 < k && rows[back3 + 1][0] <= t - 3 * DAY) back3++;
    if (k < 300 || rows[back3][0] > t - 3 * DAY) continue;
    const age = (t + BAR - m.born) / DAY, sol = usdc ? 1 : c / native, solRef = usdc ? 1 : solNow;
    const pool = m.liq < 5000 ? Infinity : m.liq * Math.sqrt((c * sol) / (m.price * solRef));
    if (age < rule.MIN_AGE_DAYS || vol < rule.MIN_VOLUME_USD) continue;
    if ((c / rows[back3][4] - 1) * 100 < rule.MIN_CHANGE_3D_PCT || (1 - (k - from3 + 1) / 864) * 100 > rule.MAX_EMPTY_PCT) continue;
    x.ok[i] = 1; x.big[i] = age >= 14 && c * m.supply >= 2e6 ? 1 : 0; x.deep[i] = pool >= 250_000 ? 2 : pool >= rule.MIN_LIQUIDITY_USD ? 1 : 0;
    let high = 0; for (let q = k - 6; q < k; q++) high = Math.max(high, rows[q][2]);
    if (high >= l * rule.FALL && h > l && ((c - l) / (h - l)) * 100 >= rule.MIN_REBOUND_PCT && r7[k] < rule.BUY_RSI7) x.signal[i] = 1;
  }
  let last = rows[0][4]; for (let i = 0; i < n; i++) { if (x.v[i]) last = x.c[i]; else x.c[i] = last; }
  const ema = new Float64Array(n); for (let i = 0, e = x.c[0]; i < n; i++) { e += (x.c[i] - e) * (2 / 289); ema[i] = e; if (i >= 72 && e > ema[i - 72]) x.up[i] = 1; }
  return x;
}

/** One trade decided on bar i; null when nobody traded in the next bar. */
export function trade(x: Coin, i: number, lock: boolean): Trade | null {
  const start = i + 1; if (start >= x.n || !x.v[start]) return null;
  let armed = false, why = "end", j = start + 1;
  for (; j < x.n; j++) {
    const move = (x.c[j] / x.c[start] - 1) * 100;
    if (move >= 8) armed = true;
    const e = rule.exit(move, x.v[j] ? x.rsi14[j] : null, (j - start) * BAR);
    if (e) { why = e; break; }
    if (lock && armed && move <= 2) { why = "lock"; break; }
  }
  let k = Math.min(j + 1, x.n - 1), gross = 0;
  if (why === "end") { for (let q = x.n - 1; q > x.n - 1 - LATE && q > start; q--) if (x.v[q]) { gross = x.c[x.n - 1] / x.c[start]; break; } }
  else { const lim = j + 1 + LATE; while (k < Math.min(lim, x.n - 1) && !x.v[k]) k++; gross = x.v[k] ? x.c[k] / x.c[start] : 0; }
  return { coin: x, i, start, end: k, r: Math.max(gross * (1 - COST / 2) / (1 + COST / 2) - 1, -1), why, t: x.t0 + i * BAR };
}

export const WAIT = 48, LOWER = 0.95;
/** The bar on which D decides to buy after a signal on bar i; -1 when the price never got there or the coin no longer passes. */
export function later(x: Coin, i: number): number { for (let j = i + 1; j <= i + WAIT && j < x.n; j++) if (x.v[j] && x.c[j] <= x.c[i] * LOWER) return x.ok[j] ? j : -1; return -1; }

export interface Taken extends Trade { signal: number }
export function run(coins: Coin[], kind: "R" | "D" | "E", pool = false, random?: (x: Coin) => Uint8Array): Taken[] {
  const out: Taken[] = [];
  for (const x of coins) {
    let free = -1; const signal = random ? random(x) : x.signal;
    for (let i = 0; i < x.n; i++) {
      if (!signal[i] || (pool && !x.deep[i]) || i <= free || x.t0 + i * BAR >= LAST_BUY || (kind === "E" && !x.up[i])) continue;
      const at = kind === "D" ? later(x, i) : i;
      if (at < 0) { free = i + WAIT; continue; }
      const z = trade(x, at, false);
      if (!z) { if (kind === "D") free = at; continue; }
      out.push({ ...z, signal: i }); free = z.end;
    }
  }
  return out.sort((a, b) => a.t - b.t || a.coin.order - b.coin.order);
}

export function coinsFromDisk(): Coin[] { const bad = new Set(JSON.parse(fs.readFileSync(DIR + "exclude.json", "utf8")).map((e: any) => e.mint)); return JSON.parse(fs.readFileSync(DIR + "picked.json", "utf8")).filter((m: any) => fs.existsSync(`${DIR}bars/${m.mint}.json`) && !bad.has(m.mint)).map(load).filter(Boolean); }

if (process.argv[2] === "check") {
  const coins = coinsFromDisk(); let same = 0, diff = 0, days = 0, big = 0; const signals = { R: 0, A: 0 }, sc = new Set(), ac = new Set();
  for (const x of coins) {
    const idx = [...x.signal.keys()].filter((i) => x.signal[i]);
    for (const i of idx) { signals.R++; sc.add(x.mint); if (x.big[i]) { signals.A++; ac.add(x.mint); } }
    for (let i = 0; i < x.n; i++) { days += x.ok[i]; big += x.big[i]; }
    const some = [...idx.slice(0, 3), ...Array.from({ length: 4 }, (_, q) => Math.floor(x.n * (0.3 + q * 0.17)))];
    for (const i of some) { if (!x.v[i]) continue; const t = x.t0 + i * BAR, bars = x.rows.filter((b) => b[0] <= t).map((b) => ({ t: b[0], o: b[1], h: b[2], l: b[3], c: b[4], v: b[5] })); if (bars.length < 301) continue; const r = rule.read({ mint: "", symbol: "", source: "", unsure: false, ageDays: (t + BAR - x.born) / DAY, liquidity: x.ok[i] ? 1e9 : 0 }, bars, t + BAR); if (r.signal === !!x.signal[i]) same++; else diff++; }
  }
  console.log({ coins: coins.length, sameAsRule: same, different: diff, coinDaysOpen: Math.round(days / 288), coinDaysA: Math.round(big / 288), signals, coinsWithSignal: sc.size, coinsWithSignalA: ac.size, lost95: coins.filter((x) => x.lost95).length });
}
