// Forward paper test of two 5-minute rules on every chain, fed by the flow recorder's snapshots.
// Entries and exits are priced with real $100 quotes (quoter.ts). No wallet, no transactions.
// The rules are the ones written in FLOW_PLAN.md: changing one restarts its experiment.
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { CHAIN_IDS, splitCoin, type ChainId } from "../lib/solpulse/chains.js";
import type { Quoter } from "./quoter.js";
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

export const DROP_BARS = 48; // 4 hours
export const DROP_PCT = -16;
export const DROP_MIN_LIQUIDITY_USD = 100_000;
export const DROP_MIN_VOLUME_USD = 50_000; // over 24 h
export const MAX_COST_PCT = 3; // buying and selling straight back, fees included
export const CONTROL_TRIES = 6;
export const BOOK_SLOTS = 10; // the example portfolio: a tenth of the money in each trade
export const BOOK_PER_BAR = 3; // dumps come together, so it never fills up on a single one

export type Group = "RULE" | "RANDOM" | "DROP" | "DROP_RANDOM";

interface Rule {
  grp: Group;
  control: Group; // random coins bought beside it, with the same exits and checks
  fires: (r: Reading) => boolean;
  pool: (r: Reading) => boolean; // coins a control may be picked from
  targetPct: number;
  stopPct: number;
  maxCostPct: number;
}

/** DROP was chosen on old bars and failed its own final test (FLOW_PLAN.md). RULE is the one before it. */
export const RULES: Rule[] = [
  {
    grp: "DROP",
    control: "DROP_RANDOM",
    fires: (r) => r.dropSignal,
    pool: (r) => r.dropPool,
    targetPct: 20,
    stopPct: -20,
    maxCostPct: MAX_COST_PCT,
  },
  {
    grp: "RULE",
    control: "RANDOM",
    fires: (r) => r.signal,
    pool: (r) => r.up,
    targetPct: TAKE_PROFIT_PCT,
    stopPct: STOP_PCT,
    maxCostPct: Infinity,
  },
];
const ruleOf = (grp: Group) => RULES.find((r) => r.grp === grp || r.control === grp)!;

export interface Sample {
  t: number;
  usdPrice: number | null;
  liquidity: number | null;
  buyVolume: number | null;
  sellVolume: number | null;
  // EVM sources count trades but do not split volume by side.
  numBuys?: number | null;
  numSells?: number | null;
  volume24h?: number | null;
}

export interface Reading {
  mint: string; // see chains.ts: "bsc:0x…" outside Solana
  symbol: string;
  source: string; // why the recorder watches it: "picked" coins were chosen by the user
  bars: number;
  rsi: number | null;
  change1hPct: number | null;
  up: boolean; // passes the 1 h filter and is tradable, so it can also be a random control
  signal: boolean;
  change4hPct: number | null;
  liquidity: number | null;
  volume24h: number | null;
  dropPool: boolean; // big and active enough for the drop rule
  dropSignal: boolean;
  unsure?: boolean; // no list says whether it is a memecoin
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
  // One broken price between two good ones, removed the same way as in the backtest.
  for (let i = 1; i < out.length - 1; i++) {
    const before = out[i] / out[i - 1];
    const after = out[i + 1] / out[i];
    if ((before > 1.6 && after < 0.7) || (before < 0.6 && after > 1.5)) out[i] = out[i - 1];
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
  const since = (bars: number) => (n > bars ? (c[n - 1] / c[n - 1 - bars] - 1) * 100 : null);
  const change4hPct = since(DROP_BARS);
  const liquidity = latest?.liquidity ?? null;
  const volume24h = latest?.volume24h ?? null;
  const trading =
    latest !== undefined &&
    barEnd - latest.t <= MAX_SAMPLE_AGE_SEC &&
    (latest.buyVolume ?? 0) +
      (latest.sellVolume ?? 0) +
      (latest.numBuys ?? 0) +
      (latest.numSells ?? 0) >
      0;
  const up =
    n >= MIN_BARS &&
    trading &&
    (liquidity ?? 0) >= MIN_LIQUIDITY_USD &&
    c[n - 1] >= c[n - 13] * 1.01;
  const dropPool =
    change4hPct !== null &&
    trading &&
    (liquidity ?? 0) >= DROP_MIN_LIQUIDITY_USD &&
    (volume24h ?? 0) >= DROP_MIN_VOLUME_USD;
  return {
    mint,
    symbol,
    source,
    bars: n,
    rsi: n >= MIN_BARS ? r[n - 1] : null,
    change1hPct: since(12),
    up,
    signal: up && r[n - 1] >= 30 && r[n - 2] < 30,
    change4hPct,
    liquidity,
    volume24h,
    dropPool,
    dropSignal: dropPool && change4hPct <= DROP_PCT,
  };
}

/** The user only trades coins at least this old. An unknown age does not pass. */
export function ofAge(reading: Reading, bornSec: number | undefined, barEnd: number): Reading {
  const ageDays = bornSec ? (barEnd - bornSec) / 86_400 : null;
  const old = ageDays !== null && ageDays >= MIN_AGE_DAYS;
  return {
    ...reading,
    ageDays,
    up: reading.up && old,
    signal: reading.signal && old,
    dropPool: reading.dropPool && old,
    dropSignal: reading.dropSignal && old,
  };
}

export const CHART_BARS = 60;

/** What the office wall draws for one coin: its reading plus the bars behind it. */
export interface Chart extends Reading {
  candles: { o: number; h: number; l: number; c: number }[];
  rsiLine: (number | null)[];
  target: number | null; // the price the 1 h filter needs
  dropLine: number | null; // the price the drop rule buys at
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
    dropLine: c.length > DROP_BARS ? c[c.length - 1 - DROP_BARS] * (1 + DROP_PCT / 100) : null,
  };
}

// Not bought: "missed" got no answer, "untradable" has no route or is a trap, "costly" costs too much.
export type Status = "open" | "win" | "loss" | "time" | "rug" | "untradable" | "missed" | "costly";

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
  feeUsd: number; // network fees of the buy and the sell
  unsure: number; // 1: no list says whether it is a memecoin
  book: number; // 1: also taken by the example portfolio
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
    for (const [name, type] of [
      ["warmBars", "INTEGER NOT NULL DEFAULT 0"],
      ["feeUsd", `REAL NOT NULL DEFAULT ${2 * FEE_USD}`],
      ["unsure", "INTEGER NOT NULL DEFAULT 0"],
      ["book", "INTEGER NOT NULL DEFAULT 0"],
    ])
      if (!columns.some((c) => c.name === name))
        this.db.exec(`ALTER TABLE trades ADD COLUMN ${name} ${type}`);
  }

  isOpen(grp: Group, mint: string): boolean {
    return (
      this.db
        .prepare("SELECT 1 FROM trades WHERE grp = ? AND mint = ? AND status = 'open'")
        .get(grp, mint) !== undefined
    );
  }

  /** A coin that could not be bought keeps signalling every bar: once a day is enough to note it. */
  noted(grp: Group, mint: string, status: Status, since: number): boolean {
    return (
      this.db
        .prepare("SELECT 1 FROM trades WHERE grp = ? AND mint = ? AND status = ? AND loggedAt > ?")
        .get(grp, mint, status, since) !== undefined
    );
  }

  bookOpen(): number {
    return (
      this.db.prepare("SELECT COUNT(*) n FROM trades WHERE book = 1 AND status = 'open'").get() as {
        n: number;
      }
    ).n;
  }

  add(t: Omit<Trade, "id" | "strikes" | "seenAt" | "late" | "closedAt" | "pnlPct">): void {
    this.db
      .prepare(
        `INSERT OR IGNORE INTO trades (grp, mint, symbol, source, barT, loggedAt, tokensRaw, roundTripPct, markPct, status, seenAt, warmBars, feeUsd, unsure, book)
         VALUES (@grp, @mint, @symbol, @source, @barT, @loggedAt, @tokensRaw, @roundTripPct, @markPct, @status, @loggedAt, @warmBars, @feeUsd, @unsure, @book)`,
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
    private readonly quoter: Quoter,
    private readonly store: PaperStore,
    private readonly log: (msg: string) => void = console.log,
    private readonly random: () => number = Math.random,
  ) {}

  /** Buys every coin that signalled on this bar, each with random coins of its chain to compare with. */
  async enter(readings: Reading[], barT: number, now: number): Promise<void> {
    for (const rule of RULES) {
      // In random order, so the example portfolio does not favour whichever coin is listed first.
      const signals = readings.filter((r) => rule.fires(r) && !this.store.isOpen(rule.grp, r.mint));
      let booked = 0;
      while (signals.length) {
        const r = this.draw(signals);
        const book =
          rule.grp === "DROP" && booked < BOOK_PER_BAR && this.store.bookOpen() < BOOK_SLOTS;
        if (!(await this.buy(rule, rule.grp, r, barT, now, book))) continue;
        if (book) booked++;
        const { chain } = splitCoin(r.mint);
        const pool = readings.filter(
          (x) =>
            rule.pool(x) &&
            x.mint !== r.mint &&
            splitCoin(x.mint).chain === chain &&
            !this.store.isOpen(rule.control, x.mint),
        );
        let controls = 0;
        for (let n = 0; n < CONTROL_TRIES && controls < CONTROLS && pool.length; n++)
          if (await this.buy(rule, rule.control, this.draw(pool), barT, now, false)) controls++;
        if (controls < CONTROLS)
          this.log(`[paper] only ${controls} coin(s) to compare ${r.symbol} against`);
      }
    }
  }

  private draw(from: Reading[]): Reading {
    return from.splice(Math.floor(this.random() * from.length), 1)[0];
  }

  /** True when it was bought. A rule's coin that could not be is noted; a control's is just replaced. */
  private async buy(
    rule: Rule,
    grp: Group,
    r: Reading,
    barT: number,
    now: number,
    book: boolean,
  ): Promise<boolean> {
    const bought = await this.quoter.buy(r.mint, BigInt(STAKE_USD * 1_000_000));
    const sold = bought?.out ? await this.quoter.sell(r.mint, bought.out) : bought;
    const feeUsd = (bought?.feeUsd ?? 0) + (sold?.feeUsd ?? 0);
    const tradable = bought !== null && sold !== null && bought.out > 0n && sold.out > 0n;
    const mark = tradable ? pnl(sold.out, feeUsd) : 0;
    const status: Status =
      bought === null || sold === null
        ? "missed"
        : !tradable
          ? "untradable"
          : -mark > rule.maxCostPct
            ? "costly"
            : "open";
    if (status !== "open") {
      if (grp === rule.control || this.store.noted(grp, r.mint, status, now - HOLD_SEC))
        return false;
    }
    this.store.add({
      grp,
      mint: r.mint,
      symbol: r.symbol,
      source: r.source,
      barT,
      loggedAt: now,
      warmBars: r.warm ?? 0,
      tokensRaw: (bought?.out ?? 0n).toString(),
      roundTripPct: tradable ? (1 - Number(sold.out) / 1_000_000 / STAKE_USD) * 100 : 0,
      markPct: mark,
      status,
      feeUsd,
      unsure: r.unsure ? 1 : 0,
      book: book && status === "open" ? 1 : 0,
    });
    this.log(`[paper] ${grp} ${status === "open" ? "buy" : status} ${r.mint} ${r.symbol}`);
    return status === "open";
  }

  /** Jupiter and the EVM sources have separate limits, so neither waits for the other. */
  async poll(now: number): Promise<void> {
    const open = this.store.trades().filter((t) => t.status === "open");
    const solana = open.filter((t) => splitCoin(t.mint).chain === "solana");
    const evm = open.filter((t) => splitCoin(t.mint).chain !== "solana");
    const unanswered = (await Promise.all([this.price(solana, now), this.price(evm, now)])).reduce(
      (a, b) => a + b,
    );
    if (unanswered) this.log(`[paper] ${unanswered} of ${open.length} sell quotes unanswered`);
  }

  /**
   * Asks what each open trade would sell for right now, and closes the ones that are done.
   * The target and stop are moves in the coin's price, as in the backtest; the result recorded is
   * what $100 really came back as, after the spread, price impact, token taxes and fees.
   * Returns how many got no answer.
   */
  private async price(trades: Trade[], now: number): Promise<number> {
    let unanswered = 0;
    for (const t of trades) {
      const quote = await this.quoter.sell(t.mint, BigInt(t.tokensRaw));
      if (quote === null) {
        unanswered++; // rate limit or outage: says nothing about the coin
        continue;
      }
      const late = now - t.seenAt > LATE_SEC;
      if (quote.out === 0n) {
        if (t.strikes + 1 >= NO_ROUTE_STRIKES) this.store.close(t.id, "rug", -100, now, late);
        else this.store.strike(t.id, t.strikes + 1);
        continue;
      }
      const rule = ruleOf(t.grp);
      const value = pnl(quote.out, t.feeUsd);
      const move =
        (Number(quote.out) / 1_000_000 / (STAKE_USD * (1 - t.roundTripPct / 100)) - 1) * 100;
      const status =
        move >= rule.targetPct
          ? "win"
          : move <= rule.stopPct
            ? "loss"
            : now - t.loggedAt >= HOLD_SEC
              ? "time"
              : null;
      if (status) {
        this.store.close(t.id, status, value, now, late);
        this.log(`[paper] ${t.grp} sell ${t.symbol} ${value.toFixed(1)}%${late ? " (late)" : ""}`);
      } else this.store.mark(t.id, value, now);
    }
    return unanswered;
  }
}

/** Percent result of selling for `out` micro-dollars, after network fees both ways. */
function pnl(out: bigint, feeUsd: number): number {
  return ((Number(out) / 1_000_000 - feeUsd) / STAKE_USD - 1) * 100;
}

export function stats(trades: Trade[], grp: Group) {
  const mine = trades.filter((t) => t.grp === grp);
  const done = mine.flatMap((t) => (t.pnlPct === null ? [] : [t.pnlPct])).sort((a, b) => b - a);
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  return {
    open: mine.filter((t) => t.status === "open").length,
    closed: done.length,
    late: mine.filter((t) => t.late).length,
    missed: mine.filter((t) => ["missed", "untradable", "costly"].includes(t.status)).length,
    wins: done.filter((v) => v > 0).length,
    mean: mean(done),
    meanWithoutBest3: mean(done.slice(3)),
  };
}

/** The drop rule as one portfolio: a tenth of the money in each trade it had room for. */
export function book(trades: Trade[]): { closed: number; resultPct: number; worstFallPct: number } {
  const mine = trades.filter((t) => t.book);
  const events = mine.flatMap((t) => [
    { at: t.loggedAt, t, buy: true },
    ...(t.closedAt === null ? [] : [{ at: t.closedAt, t, buy: false }]),
  ]);
  events.sort((a, b) => a.at - b.at || Number(a.buy) - Number(b.buy));
  const size = new Map<number, number>();
  let money = 1;
  let peak = 1;
  let worst = 0;
  for (const { t, buy } of events) {
    if (buy) {
      size.set(t.id, money / BOOK_SLOTS);
      continue;
    }
    money += (size.get(t.id) ?? 0) * ((t.pnlPct ?? 0) / 100);
    peak = Math.max(peak, money);
    worst = Math.min(worst, money / peak - 1);
  }
  return {
    closed: size.size - mine.filter((t) => t.closedAt === null).length,
    resultPct: (money - 1) * 100,
    worstFallPct: worst * 100,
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
  near: Reading[]; // furthest down over 4 h, of the coins the drop rule may buy
  charts: (Chart & { profile: Profile })[];
  stats: Record<Group, ReturnType<typeof stats>>;
  /** The drop rule chain by chain: only Solana's old bars were behind it. */
  chains: { chain: ChainId; rule: ReturnType<typeof stats>; random: ReturnType<typeof stats> }[];
  book: ReturnType<typeof book>;
  trades: Trade[];
}

export function scores(trades: Trade[]): Pick<PaperSnapshot, "stats" | "chains" | "book"> {
  return {
    stats: {
      DROP: stats(trades, "DROP"),
      DROP_RANDOM: stats(trades, "DROP_RANDOM"),
      RULE: stats(trades, "RULE"),
      RANDOM: stats(trades, "RANDOM"),
    },
    chains: CHAIN_IDS.map((chain) => {
      const here = trades.filter((t) => splitCoin(t.mint).chain === chain);
      return { chain, rule: stats(here, "DROP"), random: stats(here, "DROP_RANDOM") };
    }),
    book: book(trades),
  };
}
