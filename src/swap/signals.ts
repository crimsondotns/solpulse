// Forward paper test of the "quiet base, then breakout" idea. It records signals and
// what a real $100 Jupiter quote would have done next. No wallet, no transactions.
//
// The rules below are FROZEN. Tuning them after seeing results restarts the experiment.
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { USDC, type Market } from "./market.js";
import { H4, type Candle } from "./strategy.js";

export const BASE_BARS = 60; // history needed before the signal bar
export const MAX_GAP_BARS = 6; // GeckoTerminal omits bars with no trades
export const MIN_BAR_VOLUME_USD = 1000;
export const A_MAX_BASE_RANGE = 1.24;
export const A_MIN_ABOVE_MEAN = 1.122;
export const B_MIN_24H = 1.2;
export const B_MAX_OF_TOP = 0.4;
export const TAKE_PROFIT_PCT = 30;
export const STOP_PCT = -15;
export const HOLD_SEC = 7 * 86_400; // also the per-coin cooldown
export const STAKE_USD = 100;
export const FEE_USD = 0.05;
export const CONTROLS_PER_A = 5;
export const NO_ROUTE_STRIKES = 6;
export const EARLY_LOOK = 30;
export const VERDICT_AT = 100;

export type Group = "A" | "B" | "C";
export type Status = "open" | "win" | "loss" | "time" | "rug" | "untradable";

export interface Coin {
  mint: string;
  symbol: string;
  pool: string;
  liquidityUsd: number;
}

export interface Signal {
  id: number;
  grp: Group;
  mint: string;
  symbol: string;
  barT: number; // close time of the signal bar
  loggedAt: number;
  tokensRaw: string;
  roundTripPct: number;
  markPct: number;
  status: Status;
  strikes: number;
  closedAt: number | null;
  pnlPct: number | null;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);

/** Which rules the last closed candle meets. `eligible` also defines the control pool. */
export function detect(closed: Candle[]): { eligible: boolean; a: boolean; b: boolean } {
  const no = { eligible: false, a: false, b: false };
  if (closed.length < BASE_BARS + 1) return no;
  const w = closed.slice(-(BASE_BARS + 1));
  const last = w[BASE_BARS];
  if ((last.t - w[0].t) / H4 > BASE_BARS + MAX_GAP_BARS) return no;
  if (mean(w.map((k) => k.v)) < MIN_BAR_VOLUME_USD) return no;

  const base = w.slice(0, BASE_BARS - 6);
  const range = Math.max(...base.map((k) => k.h)) / Math.min(...base.map((k) => k.l));
  const top = closed.reduce((m, k) => Math.max(m, k.h), 0);
  return {
    eligible: true,
    a: range < A_MAX_BASE_RANGE && last.c > mean(w.map((k) => k.c)) * A_MIN_ABOVE_MEAN,
    b: last.c / w[BASE_BARS - 6].c >= B_MIN_24H && last.c <= top * B_MAX_OF_TOP,
  };
}

export class SignalStore {
  private readonly db: Database.Database;

  constructor(dbPath: string) {
    if (dbPath !== ":memory:") fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new Database(dbPath);
    this.db.pragma("journal_mode = WAL");
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS coins (
        mint TEXT PRIMARY KEY, symbol TEXT NOT NULL, pool TEXT NOT NULL, liquidityUsd REAL NOT NULL,
        firstSeen INTEGER NOT NULL, scannedBar INTEGER NOT NULL DEFAULT 0, eligibleBar INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS signals (
        id INTEGER PRIMARY KEY AUTOINCREMENT, grp TEXT NOT NULL, mint TEXT NOT NULL, symbol TEXT NOT NULL,
        barT INTEGER NOT NULL, loggedAt INTEGER NOT NULL, tokensRaw TEXT NOT NULL, roundTripPct REAL NOT NULL,
        markPct REAL NOT NULL, status TEXT NOT NULL, strikes INTEGER NOT NULL DEFAULT 0, closedAt INTEGER, pnlPct REAL,
        UNIQUE (grp, mint, barT)
      );
      CREATE TABLE IF NOT EXISTS scans (bar INTEGER PRIMARY KEY, total INTEGER NOT NULL, done INTEGER NOT NULL);
    `);
  }

  /** Coins are never removed: a coin that dies after being seen still counts. */
  see(coin: Coin, now: number): void {
    this.db
      .prepare(
        `INSERT INTO coins (mint, symbol, pool, liquidityUsd, firstSeen) VALUES (@mint, @symbol, @pool, @liquidityUsd, @now)
         ON CONFLICT(mint) DO UPDATE SET pool = excluded.pool, liquidityUsd = excluded.liquidityUsd`
      )
      .run({ ...coin, now });
  }

  coins(): (Coin & { firstSeen: number; scannedBar: number; eligibleBar: number })[] {
    return this.db.prepare("SELECT * FROM coins ORDER BY liquidityUsd DESC").all() as never;
  }

  scanned(mint: string, bar: number, eligible: boolean): void {
    this.db.prepare("UPDATE coins SET scannedBar = ?, eligibleBar = CASE WHEN ? THEN ? ELSE eligibleBar END WHERE mint = ?").run(bar, eligible ? 1 : 0, bar, mint);
  }

  scan(bar: number, total: number, done: number): void {
    this.db.prepare("INSERT INTO scans VALUES (?, ?, ?) ON CONFLICT(bar) DO UPDATE SET total = excluded.total, done = excluded.done").run(bar, total, done);
  }

  scans(limit: number): { bar: number; total: number; done: number }[] {
    return this.db.prepare("SELECT * FROM scans ORDER BY bar DESC LIMIT ?").all(limit) as never;
  }

  cooling(grp: Group, mint: string, barT: number): boolean {
    return this.db.prepare("SELECT 1 FROM signals WHERE grp = ? AND mint = ? AND barT > ?").get(grp, mint, barT - HOLD_SEC) !== undefined;
  }

  add(s: Omit<Signal, "id" | "strikes" | "closedAt" | "pnlPct">): void {
    this.db
      .prepare(
        `INSERT OR IGNORE INTO signals (grp, mint, symbol, barT, loggedAt, tokensRaw, roundTripPct, markPct, status)
         VALUES (@grp, @mint, @symbol, @barT, @loggedAt, @tokensRaw, @roundTripPct, @markPct, @status)`
      )
      .run(s);
  }

  signals(): Signal[] {
    return this.db.prepare("SELECT * FROM signals ORDER BY loggedAt DESC, id DESC").all() as Signal[];
  }

  mark(id: number, markPct: number, strikes: number): void {
    this.db.prepare("UPDATE signals SET markPct = ?, strikes = ? WHERE id = ?").run(markPct, strikes, id);
  }

  close(id: number, status: Status, pnlPct: number, now: number): void {
    this.db.prepare("UPDATE signals SET status = ?, markPct = ?, pnlPct = ?, closedAt = ? WHERE id = ?").run(status, pnlPct, pnlPct, now, id);
  }

  shutdown(): void {
    this.db.close();
  }
}

export class SignalTracker {
  constructor(
    private readonly market: Market,
    private readonly store: SignalStore,
    private readonly log: (msg: string) => void = console.log,
    private readonly random: () => number = Math.random
  ) {}

  /** The bar boundary to scan now, a few minutes late so the source has settled. */
  static bar(now: number): number {
    return Math.floor((now - 180) / H4) * H4;
  }

  /** Scans one coin that has not been read for this bar. False when nothing is left. */
  async scanNext(now: number, skip: Set<string>): Promise<boolean> {
    const bar = SignalTracker.bar(now);
    const coins = this.store.coins();
    const coin = coins.find((c) => c.scannedBar < bar && !skip.has(c.mint));
    if (!coin) return false;
    const candles = await this.market.candles(coin.mint, coin.pool);
    if (!candles?.length) {
      skip.add(coin.mint); // source failed: try again on the next pass
    } else {
      const closed = candles.filter((k) => k.t + H4 <= bar);
      const last = closed.at(-1);
      const fresh = last !== undefined && last.t + H4 === bar;
      const found = fresh ? detect(closed) : { eligible: false, a: false, b: false };
      // Nothing counts from before the coin was first listed: that would be hindsight.
      const live = bar > coin.firstSeen;
      let asked = true;
      if (live && found.a && !this.store.cooling("A", coin.mint, bar)) {
        asked = await this.record("A", coin, bar, now);
        if (asked) await this.controls(coin, bar, now);
      }
      if (live && found.b && !this.store.cooling("B", coin.mint, bar)) asked = (await this.record("B", coin, bar, now)) && asked;
      if (asked) this.store.scanned(coin.mint, bar, found.eligible);
      else skip.add(coin.mint);
    }
    const after = this.store.coins();
    this.store.scan(bar, after.length, after.filter((c) => c.scannedBar >= bar).length);
    return true;
  }

  /** Random coins at the same moment, so A is compared with the same market. */
  private async controls(a: Coin, bar: number, now: number): Promise<void> {
    const pool = this.store
      .coins()
      .filter((c) => c.mint !== a.mint && c.eligibleBar >= bar - H4 && c.liquidityUsd >= a.liquidityUsd / 2 && c.liquidityUsd <= a.liquidityUsd * 2)
      .filter((c) => !this.store.cooling("C", c.mint, bar));
    for (let n = 0; n < CONTROLS_PER_A && pool.length; n++) {
      const [pick] = pool.splice(Math.floor(this.random() * pool.length), 1);
      await this.record("C", pick, bar, now);
    }
  }

  /** False when Jupiter could not be asked, so the caller retries. */
  private async record(grp: Group, coin: Coin, bar: number, now: number): Promise<boolean> {
    const tokens = await this.market.quote(USDC, coin.mint, BigInt(STAKE_USD * 1_000_000));
    const back = tokens ? await this.market.quote(coin.mint, USDC, tokens) : tokens;
    if (tokens === null || back === null) return false;
    const tradable = tokens > 0n && back > 0n;
    const mark = tradable ? pnl(back) : 0;
    this.store.add({
      grp,
      mint: coin.mint,
      symbol: coin.symbol,
      barT: bar,
      loggedAt: now,
      tokensRaw: tokens.toString(),
      roundTripPct: tradable ? (1 - Number(back) / 1_000_000 / STAKE_USD) * 100 : 0,
      markPct: mark,
      status: tradable ? "open" : "untradable",
    });
    this.log(`[signals] ${grp} ${coin.symbol}${tradable ? "" : " (no route: not tradable)"}`);
    return true;
  }

  /** Asks what each open signal would sell for right now, and closes the ones that are done. */
  async poll(now: number): Promise<void> {
    for (const s of this.store.signals()) {
      if (s.status !== "open") continue;
      const out = await this.market.quote(s.mint, USDC, BigInt(s.tokensRaw));
      if (out === null) continue;
      if (out === 0n) {
        if (s.strikes + 1 >= NO_ROUTE_STRIKES) this.store.close(s.id, "rug", -100, now);
        else this.store.mark(s.id, s.markPct, s.strikes + 1);
        continue;
      }
      const value = pnl(out);
      if (value >= TAKE_PROFIT_PCT) this.store.close(s.id, "win", value, now);
      else if (value <= STOP_PCT) this.store.close(s.id, "loss", value, now);
      else if (now - s.loggedAt >= HOLD_SEC) this.store.close(s.id, "time", value, now);
      else this.store.mark(s.id, value, 0);
    }
  }
}

/** Percent result of selling for `out` raw USDC, after network fees both ways. */
function pnl(out: bigint): number {
  return ((Number(out) / 1_000_000 - 2 * FEE_USD) / STAKE_USD - 1) * 100;
}

export interface GroupStats {
  open: number;
  closed: number;
  untradable: number;
  wins: number;
  losses: number;
  mean: number | null;
  meanWithoutBest3: number | null;
}

export function stats(signals: Signal[], grp: Group): GroupStats {
  const mine = signals.filter((s) => s.grp === grp);
  const done = mine.filter((s) => s.pnlPct !== null);
  const sorted = done.map((s) => s.pnlPct!).sort((a, b) => b - a);
  return {
    open: mine.filter((s) => s.status === "open").length,
    closed: done.length,
    untradable: mine.filter((s) => s.status === "untradable").length,
    wins: done.filter((s) => s.status === "win").length,
    losses: done.filter((s) => s.status === "loss" || s.status === "rug").length,
    mean: done.length ? mean(sorted) : null,
    meanWithoutBest3: sorted.length > 3 ? mean(sorted.slice(3)) : null,
  };
}

/** 2.5th percentile of the mean, resampling whole clusters because signals in one move together. */
function lowerBound(done: Signal[], key: (s: Signal) => string | number, random: () => number): number {
  const groups = new Map<string | number, number[]>();
  for (const s of done) groups.set(key(s), [...(groups.get(key(s)) ?? []), s.pnlPct!]);
  const clusters = [...groups.values()];
  const means = Array.from({ length: 2000 }, () => mean(clusters.flatMap(() => clusters[Math.floor(random() * clusters.length)]))).sort((a, b) => a - b);
  return means[50];
}

export function verdict(signals: Signal[], random: () => number = Math.random): { state: "collecting" | "early" | "passed" | "failed"; n: number; lower: number | null } {
  const done = signals.filter((s) => s.grp === "A" && s.pnlPct !== null);
  const n = done.length;
  if (n < EARLY_LOOK) return { state: "collecting", n, lower: null };
  // The worse of the two ways of clustering: by coin, and by week.
  const lower = Math.min(lowerBound(done, (s) => s.mint, random), lowerBound(done, (s) => Math.floor(s.barT / HOLD_SEC), random));
  if (n < VERDICT_AT) return { state: "early", n, lower };
  const a = stats(signals, "A");
  const c = stats(signals, "C");
  const passed = lower > 0 && lower > (c.mean ?? 0) && (a.meanWithoutBest3 ?? -1) > 0;
  return { state: passed ? "passed" : "failed", n, lower };
}
