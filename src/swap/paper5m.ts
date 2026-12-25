// Forward paper test of the current 5-minute rule, fed by the flow recorder's snapshots.
// Entries and exits are priced with real $100 Jupiter quotes. No wallet, no transactions.
// The rule is the one written in FLOW_PLAN.md: changing it restarts the experiment.
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { USDC, type Market } from "./market.js";
import { FEE_USD, STAKE_USD, STOP_PCT, TAKE_PROFIT_PCT } from "./signals.js";
import type { TokenSocial } from "../lib/solpulse/types.js";

export const BAR_SEC = 300;
// RSI from fewer bars disagrees with the backtest: 48 bars matched 28 of its 32 signals, 100 matched 31.
export const MIN_BARS = 100;
export const MAX_SAMPLE_AGE_SEC = 90;
export const NO_ROUTE_STRIKES = 30; // one a minute
export const LATE_SEC = 300; // an exit found after this long without a quote is flagged
export const MAX_EMPTY_BARS = 3; // a longer gap starts the series again
export const HOLD_SEC = 86_400;
export const MIN_LIQUIDITY_USD = 20_000;
export const CONTROLS = 2;
export const MIN_AGE_DAYS = 3;

export interface Sample {
  t: number;
  usdPrice: number | null;
  liquidity: number | null;
  buyVolume: number | null;
  sellVolume: number | null;
}

export interface Reading {
  mint: string;
  symbol: string;
  source: string; // why the recorder watches it: "picked" coins were chosen by the user
  bars: number;
  rsi: number | null;
  change1hPct: number | null;
  up: boolean; // passes the 1 h filter and is tradable, so it can also be a random control
  signal: boolean;
  warm?: number; // bars behind it taken from past candles, not the recorder
  ageDays?: number | null; // since the coin's first pool; null when unknown
}

/** Wilder RSI(14), seeded the same way as the backtest. */
export function rsi(closes: number[], n = 14): number[] {
  let gain = 0;
  let loss = 0;
  return closes.map((c, i) => {
    if (i === 0) return 50;
    const d = c - closes[i - 1];
    gain = (gain * (n - 1) + Math.max(d, 0)) / n;
    loss = (loss * (n - 1) + Math.max(-d, 0)) / n;
    return loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  });
}

/**
 * 5-minute closes up to the bar that ends at `barEnd`, from one-minute samples in time order.
 * Empty when that last bar has no sample of its own: a filled-in price is not a signal.
 */
export function closes(samples: Sample[], barEnd: number): number[] {
  const last = new Map<number, number>();
  for (const s of samples)
    if (s.t < barEnd && s.usdPrice) last.set(Math.floor(s.t / BAR_SEC), s.usdPrice);
  const end = barEnd / BAR_SEC - 1;
  if (!last.has(end)) return [];
  let out: number[] = [];
  let empty = 0;
  for (let b = Math.min(...last.keys()); b <= end; b++) {
    const price = last.get(b);
    if (price === undefined) {
      empty++;
      continue;
    }
    if (empty > MAX_EMPTY_BARS) out = [];
    else for (; empty > 0; empty--) out.push(out[out.length - 1]);
    empty = 0;
    out.push(price);
  }
  return out;
}

export function read(
  mint: string,
  symbol: string,
  source: string,
  samples: Sample[],
  barEnd: number,
): Reading {
  const c = closes(samples, barEnd);
  const n = c.length;
  const r = rsi(c);
  const latest = samples.filter((s) => s.t < barEnd).at(-1);
  const change = n > 12 ? (c[n - 1] / c[n - 13] - 1) * 100 : null;
  const tradable =
    latest !== undefined &&
    barEnd - latest.t <= MAX_SAMPLE_AGE_SEC &&
    (latest.liquidity ?? 0) >= MIN_LIQUIDITY_USD &&
    (latest.buyVolume ?? 0) + (latest.sellVolume ?? 0) > 0;
  const up = n >= MIN_BARS && tradable && c[n - 1] >= c[n - 13] * 1.01;
  return {
    mint,
    symbol,
    source,
    bars: n,
    rsi: n >= MIN_BARS ? r[n - 1] : null,
    change1hPct: change,
    up,
    signal: up && r[n - 1] >= 30 && r[n - 2] < 30,
  };
}

/** The user only trades coins at least this old. An unknown age does not pass. */
export function ofAge(reading: Reading, bornSec: number | undefined, barEnd: number): Reading {
  const ageDays = bornSec ? (barEnd - bornSec) / 86_400 : null;
  const old = ageDays !== null && ageDays >= MIN_AGE_DAYS;
  return { ...reading, ageDays, up: reading.up && old, signal: reading.signal && old };
}

export const CHART_BARS = 60;

/** What the office wall draws for one coin: its reading plus the bars behind it. */
export interface Chart extends Reading {
  candles: { o: number; h: number; l: number; c: number }[];
  rsiLine: (number | null)[];
  target: number | null; // the price the 1 h filter needs
}

/** Who the coin is and what it costs now, from the recorder's latest data. */
export interface Profile {
  name: string | null;
  price: number | null;
  priceAt: number | null;
  mcap: number | null;
  liquidity: number | null;
  holders: number | null;
  socials: TokenSocial[];
}

/** Links are written by whoever made the coin, so only https addresses get through. */
export function socialsOf(
  token: { website?: string; twitter?: string; telegram?: string } | undefined,
): TokenSocial[] {
  return (["website", "twitter", "telegram"] as const).flatMap((key) => {
    const url = token?.[key];
    return url?.startsWith("https://")
      ? [{ kind: key === "twitter" ? ("x" as const) : key, url }]
      : [];
  });
}

/** Candles come from one sample a minute, so their wicks are shorter than an exchange's. */
export function chart(reading: Reading, samples: Sample[], barEnd: number): Chart {
  const c = closes(samples, barEnd);
  const from = Math.max(0, c.length - CHART_BARS);
  const buckets = new Map<number, number[]>();
  for (const s of samples) {
    if (s.t >= barEnd || !s.usdPrice) continue;
    const b = Math.floor(s.t / BAR_SEC);
    buckets.set(b, [...(buckets.get(b) ?? []), s.usdPrice]);
  }
  const candles = c.slice(from).map((close, i) => {
    const prices = buckets.get(barEnd / BAR_SEC - c.length + from + i) ?? [close];
    return { o: prices[0], h: Math.max(...prices), l: Math.min(...prices), c: close };
  });
  const r = rsi(c);
  return {
    ...reading,
    candles,
    rsiLine: r.slice(from).map((v, i) => (from + i < 14 ? null : v)),
    target: c.length > 12 ? c[c.length - 13] * 1.01 : null,
  };
}

export type Group = "RULE" | "RANDOM";
// "missed": the rule fired but Jupiter gave no quote, so nothing was bought.
export type Status = "open" | "win" | "loss" | "time" | "rug" | "untradable" | "missed";

export interface Trade {
  id: number;
  grp: Group;
  mint: string;
  symbol: string;
  source: string;
  barT: number;
  loggedAt: number;
  tokensRaw: string;
  roundTripPct: number;
  markPct: number;
  status: Status;
  strikes: number;
  seenAt: number; // last time it could be priced
  late: number; // 1: closed after a stretch with no quote, so not at the barrier
  closedAt: number | null;
  pnlPct: number | null;
  warmBars: number; // how much of the RSI history at entry came from past candles
}

export class PaperStore {
  private readonly db: Database.Database;

  constructor(dbPath: string) {
    if (dbPath !== ":memory:") fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new Database(dbPath);
    this.db.pragma("journal_mode = WAL");
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS trades (
        id INTEGER PRIMARY KEY AUTOINCREMENT, grp TEXT NOT NULL, mint TEXT NOT NULL, symbol TEXT NOT NULL, source TEXT NOT NULL,
        barT INTEGER NOT NULL, loggedAt INTEGER NOT NULL, tokensRaw TEXT NOT NULL, roundTripPct REAL NOT NULL,
        markPct REAL NOT NULL, status TEXT NOT NULL, strikes INTEGER NOT NULL DEFAULT 0,
        seenAt INTEGER NOT NULL, late INTEGER NOT NULL DEFAULT 0, closedAt INTEGER, pnlPct REAL,
        UNIQUE (grp, mint, barT)
      );
    `);
    const columns = this.db.prepare("PRAGMA table_info(trades)").all() as { name: string }[];
    if (!columns.some((c) => c.name === "warmBars"))
      this.db.exec("ALTER TABLE trades ADD COLUMN warmBars INTEGER NOT NULL DEFAULT 0");
  }

  isOpen(grp: Group, mint: string): boolean {
    return (
      this.db
        .prepare("SELECT 1 FROM trades WHERE grp = ? AND mint = ? AND status = 'open'")
        .get(grp, mint) !== undefined
    );
  }

  add(t: Omit<Trade, "id" | "strikes" | "seenAt" | "late" | "closedAt" | "pnlPct">): void {
    this.db
      .prepare(
        `INSERT OR IGNORE INTO trades (grp, mint, symbol, source, barT, loggedAt, tokensRaw, roundTripPct, markPct, status, seenAt, warmBars)
         VALUES (@grp, @mint, @symbol, @source, @barT, @loggedAt, @tokensRaw, @roundTripPct, @markPct, @status, @loggedAt, @warmBars)`,
      )
      .run(t);
  }

  trades(): Trade[] {
    return this.db.prepare("SELECT * FROM trades ORDER BY loggedAt DESC, id DESC").all() as Trade[];
  }

  mark(id: number, markPct: number, seenAt: number): void {
    this.db
      .prepare("UPDATE trades SET markPct = ?, strikes = 0, seenAt = ? WHERE id = ?")
      .run(markPct, seenAt, id);
  }

  strike(id: number, strikes: number): void {
    this.db.prepare("UPDATE trades SET strikes = ? WHERE id = ?").run(strikes, id);
  }

  close(id: number, status: Status, pnlPct: number, now: number, late = false): void {
    this.db
      .prepare(
        "UPDATE trades SET status = ?, markPct = ?, pnlPct = ?, closedAt = ?, late = ? WHERE id = ?",
      )
      .run(status, pnlPct, pnlPct, now, late ? 1 : 0, id);
  }

  shutdown(): void {
    this.db.close();
  }
}

export class PaperTrader {
  constructor(
    private readonly market: Pick<Market, "quote">,
    private readonly store: PaperStore,
    private readonly log: (msg: string) => void = console.log,
    private readonly random: () => number = Math.random,
  ) {}

  /** Buys every coin that signalled on this bar, each time with random coins to compare against. */
  async enter(readings: Reading[], barT: number, now: number): Promise<void> {
    for (const r of readings) {
      if (!r.signal || this.store.isOpen("RULE", r.mint)) continue;
      if (!(await this.buy("RULE", r, barT, now))) continue;
      const pool = readings.filter(
        (x) => x.up && x.mint !== r.mint && !this.store.isOpen("RANDOM", x.mint),
      );
      if (pool.length < CONTROLS)
        this.log(`[paper] only ${pool.length} coin(s) to compare ${r.symbol} against`);
      for (let n = 0; n < CONTROLS && pool.length; n++)
        await this.buy(
          "RANDOM",
          pool.splice(Math.floor(this.random() * pool.length), 1)[0],
          barT,
          now,
        );
    }
  }

  /** False when Jupiter could not be asked: a late fill would not be the rule's price. */
  private async buy(grp: Group, r: Reading, barT: number, now: number): Promise<boolean> {
    const tokens = await this.market.quote(USDC, r.mint, BigInt(STAKE_USD * 1_000_000));
    const back = tokens ? await this.market.quote(r.mint, USDC, tokens) : tokens;
    const trade = {
      grp,
      mint: r.mint,
      symbol: r.symbol,
      source: r.source,
      barT,
      loggedAt: now,
      warmBars: r.warm ?? 0,
    };
    if (tokens === null || back === null) {
      this.store.add({ ...trade, tokensRaw: "0", roundTripPct: 0, markPct: 0, status: "missed" });
      this.log(`[paper] missed ${grp} ${r.symbol}: no quote`);
      return false;
    }
    const tradable = tokens > 0n && back > 0n;
    const mark = tradable ? pnl(back) : 0;
    this.store.add({
      ...trade,
      tokensRaw: tokens.toString(),
      roundTripPct: tradable ? (1 - Number(back) / 1_000_000 / STAKE_USD) * 100 : 0,
      markPct: mark,
      status: tradable ? "open" : "untradable",
    });
    this.log(`[paper] ${grp} buy ${r.symbol}${tradable ? "" : " (no route: not tradable)"}`);
    return true;
  }

  /**
   * Asks what each open trade would sell for right now, and closes the ones that are done.
   * The target and stop are moves in the coin's price, as in the backtest; the result recorded is
   * what $100 really came back as, after the spread, price impact and fees.
   */
  async poll(now: number): Promise<void> {
    let asked = 0;
    let unanswered = 0;
    for (const t of this.store.trades()) {
      if (t.status !== "open") continue;
      asked++;
      const out = await this.market.quote(t.mint, USDC, BigInt(t.tokensRaw));
      if (out === null) {
        unanswered++; // rate limit or outage: says nothing about the coin
        continue;
      }
      const late = now - t.seenAt > LATE_SEC;
      if (out === 0n) {
        if (t.strikes + 1 >= NO_ROUTE_STRIKES) this.store.close(t.id, "rug", -100, now, late);
        else this.store.strike(t.id, t.strikes + 1);
        continue;
      }
      const value = pnl(out);
      const move = (Number(out) / 1_000_000 / (STAKE_USD * (1 - t.roundTripPct / 100)) - 1) * 100;
      const status =
        move >= TAKE_PROFIT_PCT
          ? "win"
          : move <= STOP_PCT
            ? "loss"
            : now - t.loggedAt >= HOLD_SEC
              ? "time"
              : null;
      if (status) {
        this.store.close(t.id, status, value, now, late);
        this.log(`[paper] ${t.grp} sell ${t.symbol} ${value.toFixed(1)}%${late ? " (late)" : ""}`);
      } else this.store.mark(t.id, value, now);
    }
    if (unanswered) this.log(`[paper] ${unanswered} of ${asked} sell quotes unanswered`);
  }
}

/** Percent result of selling for `out` raw USDC, after network fees both ways. */
function pnl(out: bigint): number {
  return ((Number(out) / 1_000_000 - 2 * FEE_USD) / STAKE_USD - 1) * 100;
}

export function stats(trades: Trade[], grp: Group) {
  const mine = trades.filter((t) => t.grp === grp);
  const done = mine.flatMap((t) => (t.pnlPct === null ? [] : [t.pnlPct])).sort((a, b) => b - a);
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  return {
    open: mine.filter((t) => t.status === "open").length,
    closed: done.length,
    late: mine.filter((t) => t.late).length,
    missed: mine.filter((t) => t.status === "missed" || t.status === "untradable").length,
    wins: done.filter((v) => v > 0).length,
    mean: mean(done),
    meanWithoutBest3: mean(done.slice(3)),
  };
}

/** What `pnpm paper` serves and the app's 5m bot page draws. */
export interface PaperSnapshot {
  now: number;
  lastSnapshot: number;
  barAt: number;
  minBars: number;
  coins: number;
  ready: number;
  longest: number;
  up: Reading[];
  charts: (Chart & { profile: Profile })[];
  stats: Record<Group, ReturnType<typeof stats>>;
  trades: Trade[];
}
