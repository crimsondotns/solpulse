// Forward paper test of the 5-minute rule in rule.ts, on Solana memecoins.
// Entries and exits are priced with real $100 quotes (quoter.ts). No wallet, no transactions.
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import type { Quoter } from "./quoter.js";
import { BAR_SEC, exit, type Chart, type Reading, type VERDICT } from "./rule.js";
import { STAKE_USD } from "./signals.js";
import type { Surge } from "./surge.js";
import type { WideSnapshot } from "./wide.js";
import type { TokenSocial } from "../lib/solpulse/types.js";

const NO_ROUTE_BARS = 6; // half an hour of answers that say it cannot be sold
const DAY_SEC = 86_400;
const LATE_SEC = 300; // the test bought one bar later; after that the price is not the signal's
const MAX_COST_PCT = 3; // buying and selling straight back, fees included
const CONTROLS = 2; // random coins bought beside each of the rule's, to compare it with
const CONTROL_TRIES = 6;
const BOOK_SLOTS = 10; // the example portfolio: this many trades at once
const BOOK_SHARE = 0.02; // of its money in each
export const BRAKE_PCT = -10; // this far under its best, it buys nothing more
const BOOK_PER_BAR = 3; // coins fall together, so it never fills up on a single bar

/** RANDOM coins pass the same checks except the fall itself, and are sold the same way. */
export type Group = "RULE" | "RANDOM";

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

// Not bought: "missed" got no answer, "untradable" has no route, "costly" costs too much to trade,
// "late" was found too long after its bar.
export type Status =
  "open" | "rsi" | "stop" | "time" | "rug" | "missed" | "untradable" | "costly" | "late";
const NOT_BOUGHT: Status[] = ["missed", "untradable", "costly", "late"];

export interface Trade {
  id: number;
  grp: Group;
  mint: string;
  symbol: string;
  source: string;
  barT: number; // when the bar it was bought on ended
  loggedAt: number;
  price: number; // that bar's close
  ageDays: number; // of the coin: 3 to 7 days old is reported on its own
  tokensRaw: string;
  roundTripPct: number;
  feeUsd: number; // network fees of the buy and the sell
  unsure: number; // 1: no list says whether it is a memecoin
  book: number; // 1: also taken by the example portfolio
  markPct: number; // result after costs: final once closed, until then what it would sell for
  status: Status;
  strikes: number; // bars in a row on which it had no route
  judgedBar: number; // end of the last bar it was judged on
  missedBars: number; // bars it was held but not judged on, because the bot or a source was down
  closedAt: number | null;
  day1Pct: number | null; // what selling after a day at the latest gave; null until that is known
  day1At: number | null;
  poolUsd: number | null; // the coin's liquidity when it was bought
  poolLeftPct: number | null; // least of it left while held, leaving out what the price itself did
}

/** Added after the first trades were stored. */
const LATER_COLUMNS = ["day1Pct REAL", "day1At INTEGER", "poolUsd REAL", "poolLeftPct REAL"];

export class PaperStore {
  private readonly db: Database.Database;

  constructor(dbPath: string) {
    if (dbPath !== ":memory:") fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new Database(dbPath);
    this.db.pragma("journal_mode = WAL");
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS trades (
        id INTEGER PRIMARY KEY AUTOINCREMENT, grp TEXT NOT NULL, mint TEXT NOT NULL, symbol TEXT NOT NULL, source TEXT NOT NULL,
        barT INTEGER NOT NULL, loggedAt INTEGER NOT NULL, price REAL NOT NULL, ageDays REAL NOT NULL,
        tokensRaw TEXT NOT NULL, roundTripPct REAL NOT NULL, feeUsd REAL NOT NULL, unsure INTEGER NOT NULL, book INTEGER NOT NULL,
        markPct REAL NOT NULL, status TEXT NOT NULL, strikes INTEGER NOT NULL DEFAULT 0,
        judgedBar INTEGER NOT NULL, missedBars INTEGER NOT NULL DEFAULT 0, closedAt INTEGER,
        UNIQUE (grp, mint, barT)
      );
      -- Bars the rule was run on, to know how many days it really ran.
      CREATE TABLE IF NOT EXISTS bars (t INTEGER PRIMARY KEY, ready INTEGER NOT NULL);
      -- When the example portfolio stopped buying. It stays stopped, also after a restart.
      CREATE TABLE IF NOT EXISTS brake (at INTEGER PRIMARY KEY, fallPct REAL NOT NULL);
    `);
    const known = this.db.pragma("table_info(trades)") as { name: string }[];
    for (const column of LATER_COLUMNS)
      if (!known.some(({ name }) => name === column.split(" ")[0]))
        this.db.exec(`ALTER TABLE trades ADD COLUMN ${column}`);
    // Sold within a day: the one-day limit would have changed nothing.
    this.db.exec(`UPDATE trades SET day1Pct = markPct, day1At = closedAt
                  WHERE day1At IS NULL AND closedAt - loggedAt < ${DAY_SEC}`);
  }

  /** Held, already decided on this bar, or sold so recently that the test still counted it as held. */
  busy(grp: Group, mint: string, barT: number): boolean {
    return (
      this.db
        .prepare(
          "SELECT 1 FROM trades WHERE grp = ? AND mint = ? AND (status = 'open' OR barT = ? OR closedAt >= ?)",
        )
        .get(grp, mint, barT, barT - BAR_SEC) !== undefined
    );
  }

  bookOpen(): number {
    return (
      this.db.prepare("SELECT COUNT(*) n FROM trades WHERE book = 1 AND status = 'open'").get() as {
        n: number;
      }
    ).n;
  }

  add(
    t: Omit<
      Trade,
      | "id"
      | "strikes"
      | "judgedBar"
      | "missedBars"
      | "closedAt"
      | "day1Pct"
      | "day1At"
      | "poolLeftPct"
    >,
  ): Trade {
    const { lastInsertRowid } = this.db
      .prepare(
        `INSERT INTO trades (grp, mint, symbol, source, barT, loggedAt, price, ageDays, tokensRaw, roundTripPct, feeUsd, unsure, book, markPct, status, judgedBar, poolUsd)
         VALUES (@grp, @mint, @symbol, @source, @barT, @loggedAt, @price, @ageDays, @tokensRaw, @roundTripPct, @feeUsd, @unsure, @book, @markPct, @status, @barT, @poolUsd)`,
      )
      .run(t);
    return this.db.prepare("SELECT * FROM trades WHERE id = ?").get(lastInsertRowid) as Trade;
  }

  update(id: number, change: Partial<Trade>): void {
    const set = Object.keys(change).map((key) => `${key} = @${key}`);
    this.db.prepare(`UPDATE trades SET ${set.join(", ")} WHERE id = @id`).run({ ...change, id });
  }

  trades(): Trade[] {
    return this.db.prepare("SELECT * FROM trades ORDER BY loggedAt DESC, id DESC").all() as Trade[];
  }

  ran(barEnd: number, ready: number): void {
    this.db.prepare("INSERT OR REPLACE INTO bars VALUES (?, ?)").run(barEnd, ready);
  }

  /** When the example portfolio stopped buying; null while it may buy. */
  brakedAt(): number | null {
    return (this.db.prepare("SELECT MIN(at) at FROM brake").get() as { at: number | null }).at;
  }

  brake(at: number, fallPct: number): void {
    this.db.prepare("INSERT OR IGNORE INTO brake VALUES (?, ?)").run(at, fallPct);
  }

  barsRun(): number {
    return (this.db.prepare("SELECT COUNT(*) n FROM bars").get() as { n: number }).n;
  }

  shutdown(): void {
    this.db.close();
  }
}

export class PaperTrader {
  private underAt: number | null = null; // the bar on which the portfolio was first seen too low

  constructor(
    private readonly quoter: Quoter,
    private readonly store: PaperStore,
    private readonly log: (msg: string) => void = console.log,
    private readonly clock: () => number = () => Math.floor(Date.now() / 1000),
    private readonly random: () => number = Math.random,
    /** Told about each trade once it is stored, with the coin's price when it was sold. */
    private readonly onTrade: (t: Trade, soldAt: number | null) => void = () => {},
  ) {}

  /** Buys every coin that signalled on the bar that ended at `barEnd`; `books` fills the portfolio. */
  async enter(readings: Reading[], barEnd: number, books = true): Promise<void> {
    // In random order, so the example portfolio does not favour whichever coin is listed first.
    const signals = readings.filter((r) => r.signal && !this.store.busy("RULE", r.mint, barEnd));
    // After an outage its open trades have old prices: it waits until they have been judged again.
    const blind = this.store
      .trades()
      .some((t) => t.book && t.status === "open" && t.judgedBar < barEnd - BAR_SEC);
    const stopped = !books || blind || this.store.brakedAt() !== null;
    let booked = 0;
    while (signals.length) {
      const book = !stopped && booked < BOOK_PER_BAR && this.store.bookOpen() < BOOK_SLOTS;
      if ((await this.buy("RULE", this.draw(signals), barEnd, book)) && book) booked++;
    }
  }

  /**
   * Buys two random coins for each one the rule bought on this bar, `among` the same kind of coins.
   * They can wait, the rule cannot.
   */
  async compare(
    readings: Reading[],
    barEnd: number,
    among: (mint: string) => boolean = () => true,
  ): Promise<void> {
    const here = this.store
      .trades()
      .filter((t) => t.barT === barEnd && !NOT_BOUGHT.includes(t.status) && among(t.mint));
    const rule = here.filter((t) => t.grp === "RULE").length;
    let missing = rule * CONTROLS - (here.length - rule);
    const pool = readings.filter(
      (r) => r.pool && !r.signal && among(r.mint) && !this.store.busy("RANDOM", r.mint, barEnd),
    );
    for (let tries = rule * CONTROL_TRIES; missing > 0 && tries > 0 && pool.length; tries--)
      if (await this.buy("RANDOM", this.draw(pool), barEnd, false)) missing--;
    if (missing > 0) this.log(`[paper] ${missing} random coin(s) short on this bar`);
  }

  /**
   * Stops the example portfolio once it is BRAKE_PCT under its best, and returns the fall when that
   * has just happened. Closed trades count at once. With the open ones it has to be that low on two
   * bars, as one bad quote is not a loss. The rule is still recorded, and open trades are still sold.
   */
  guard(barEnd: number): number | null {
    if (this.store.brakedAt() !== null) return null;
    const trades = this.store.trades();
    // What has no route now is worth nothing until it has one again.
    const { fallPct } = book(trades.map((t) => (t.strikes ? { ...t, markPct: -100 } : t)));
    const closed = book(trades.filter((t) => t.closedAt !== null)).fallPct;
    if (fallPct > BRAKE_PCT) this.underAt = null;
    else this.underAt ??= barEnd;
    const twice = this.underAt !== null && barEnd > this.underAt;
    if (closed > BRAKE_PCT && !twice) return null;
    this.store.brake(this.clock(), fallPct);
    this.log(`[paper] portfolio ${fallPct.toFixed(1)}% under its best: no more buys`);
    return fallPct;
  }

  private draw(from: Reading[]): Reading {
    return from.splice(Math.floor(this.random() * from.length), 1)[0];
  }

  /** True when it was bought. A rule's coin that could not be is noted; a random one is replaced. */
  private async buy(grp: Group, r: Reading, barEnd: number, book: boolean): Promise<boolean> {
    const late = this.clock() - barEnd > LATE_SEC;
    const bought = late ? null : await this.quoter.buy(r.mint, BigInt(STAKE_USD * 1_000_000));
    const sold = bought?.out ? await this.quoter.sell(r.mint, bought.out) : bought;
    const feeUsd = (bought?.feeUsd ?? 0) + (sold?.feeUsd ?? 0);
    const tradable = bought !== null && sold !== null && bought.out > 0n && sold.out > 0n;
    const mark = tradable ? pnl(sold.out, feeUsd) : 0;
    const status: Status = late
      ? "late"
      : bought === null || sold === null
        ? "missed"
        : !tradable
          ? "untradable"
          : -mark > MAX_COST_PCT
            ? "costly"
            : "open";
    if (grp === "RANDOM" && status !== "open") return false;
    const added = this.store.add({
      grp,
      mint: r.mint,
      symbol: r.symbol,
      source: r.source,
      barT: barEnd,
      loggedAt: this.clock(),
      price: r.price,
      ageDays: r.ageDays ?? 0,
      tokensRaw: (bought?.out ?? 0n).toString(),
      roundTripPct: tradable ? (1 - Number(sold.out) / 1_000_000 / STAKE_USD) * 100 : 0,
      feeUsd,
      unsure: r.unsure ? 1 : 0,
      book: book && status === "open" ? 1 : 0,
      markPct: mark,
      status,
      poolUsd: r.liquidity,
    });
    this.log(`[paper] ${grp} ${status === "open" ? "buy" : status} ${r.mint} ${r.symbol}`);
    if (status === "open") this.onTrade(added, null);
    return status === "open";
  }

  /**
   * Judges every open trade once on the bar that ended at `barEnd`: as in the backtest, one is sold
   * on a finished bar and never on a price in between. `rsi14` holds each coin's RSI on that bar,
   * null when nobody traded in it. A coin whose chart could not be read is missing.
   *
   * The rule looks at the move in the coin's price. The result recorded is what $100 really came
   * back as, after the spread, price impact, token taxes and fees.
   *
   * Called again for the same bar, it asks only about trades whose quote was not answered.
   *
   * Beside the result it notes what a limit of one day would have given, from the same quotes, and how
   * much of the pool (`pools`: liquidity by coin) is left. Neither decides anything.
   */
  async judge(
    barEnd: number,
    rsi14: Map<string, number | null>,
    pools: Map<string, number | null> = new Map(),
  ): Promise<void> {
    const due = this.store.trades().filter((t) => t.status === "open" && t.judgedBar < barEnd);
    let unanswered = 0;
    for (const t of due) {
      const quote = await this.quoter.sell(t.mint, BigInt(t.tokensRaw));
      if (quote === null) {
        unanswered++; // rate limit or outage: says nothing about the coin
        continue;
      }
      const skipped = (barEnd - t.judgedBar) / BAR_SEC - 1 + (rsi14.has(t.mint) ? 0 : 1);

      const now = this.clock();
      const strikes = quote.out === 0n ? t.strikes + 1 : 0;
      const paid = STAKE_USD * (1 - t.roundTripPct / 100);
      const move = (Number(quote.out) / 1_000_000 / paid - 1) * 100;
      const why: Status | null = strikes
        ? strikes < NO_ROUTE_BARS
          ? null
          : "rug"
        : exit(move, rsi14.get(t.mint) ?? null, now - t.loggedAt);
      // Without a route the last result stands, until it is called a rug.
      const markPct = why === "rug" ? -100 : strikes ? t.markPct : pnl(quote.out, t.feeUsd);

      // While it has no route it could not be sold after a day either.
      const dayOver = why !== null || (!strikes && now - t.loggedAt >= DAY_SEC);
      const left = poolLeft(t.poolUsd, pools.get(t.mint) ?? null, strikes ? 0 : move);

      this.store.update(t.id, {
        judgedBar: barEnd,
        missedBars: t.missedBars + skipped,
        strikes,
        markPct,
        ...(why && { status: why, closedAt: now }),
        ...(t.day1At === null && dayOver && { day1Pct: markPct, day1At: now }),
        ...(left !== null && { poolLeftPct: Math.min(left, t.poolLeftPct ?? left) }),
      });
      if (why) {
        this.log(`[paper] ${t.grp} sell ${t.symbol} ${markPct.toFixed(1)}% (${why})`);
        const soldAt = why === "rug" ? null : t.price * (1 + move / 100);
        this.onTrade({ ...t, markPct, status: why, closedAt: now }, soldAt);
      }
    }
    if (unanswered) this.log(`[paper] ${unanswered} of ${due.length} sell quotes unanswered`);
  }
}

/** Percent result of selling for `out` micro-dollars, after network fees both ways. */
function pnl(out: bigint, feeUsd: number): number {
  return ((Number(out) / 1_000_000 - feeUsd) / STAKE_USD - 1) * 100;
}

/**
 * How much of a pool is left, in percent. Its dollar value falls with the square root of the price
 * when nobody takes anything out, so that part is left out. Null when either value is unknown.
 */
function poolLeft(before: number | null, now: number | null, movePct: number): number | null {
  if (!before || now === null) return null;
  return (now / before / Math.sqrt(1 + movePct / 100)) * 100;
}

const DEAD_PCT = -90;

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/**
 * Averages take open trades at what they would sell for now. Winners are sold within hours and losers
 * can be held for days, so the closed trades alone look better than the rule is.
 */
export function stats(trades: Trade[], grp: Group) {
  const mine = trades.filter((t) => t.grp === grp);
  const held = mine.filter((t) => !NOT_BOUGHT.includes(t.status));
  const closed = held.filter((t) => t.status !== "open");
  const results = held.map((t) => t.markPct).sort((a, b) => b - a);
  return {
    open: held.length - closed.length,
    closed: closed.length,
    wins: closed.filter((t) => t.markPct > 0).length,
    mean: mean(results),
    meanClosed: mean(closed.map((t) => t.markPct)),
    meanWithoutBest3: mean(results.slice(3)),
    // The same trades, sold after a day at the latest.
    meanDay1: mean(held.map((t) => t.day1Pct ?? t.markPct)),
    dead: closed.filter((t) => t.markPct <= DEAD_PCT).length,
    notBought: mine.length - held.length,
    unwatched: held.filter((t) => t.missedBars > 0).length,
  };
}

/**
 * The rule as one portfolio: BOOK_SHARE of the money in each trade it had room for. Open trades count
 * at what they would sell for now, all together. `fallPct` is how far it is under its best.
 */
export function book(trades: Trade[]): {
  trades: number;
  resultPct: number;
  fallPct: number;
  worstFallPct: number;
} {
  const mine = trades.filter((t) => t.book);
  const events = mine.flatMap((t) => [
    { at: t.loggedAt, t, buy: true },
    ...(t.closedAt === null ? [] : [{ at: t.closedAt, t, buy: false }]),
  ]);
  events.sort((a, b) => (a.at === b.at ? Number(a.buy) - Number(b.buy) : a.at - b.at));
  const size = new Map<number, number>();
  let money = 1;
  let peak = 1;
  let worst = 0;
  for (const { t, buy } of events) {
    if (buy) {
      size.set(t.id, money * BOOK_SHARE);
      continue;
    }
    money += size.get(t.id)! * (t.markPct / 100);
    peak = Math.max(peak, money);
    worst = Math.min(worst, money / peak - 1);
  }
  for (const t of mine) if (t.closedAt === null) money += size.get(t.id)! * (t.markPct / 100);
  const fall = Math.min(0, money / peak - 1);
  return {
    trades: mine.length,
    resultPct: (money - 1) * 100,
    fallPct: fall * 100,
    worstFallPct: Math.min(worst, fall) * 100,
  };
}

/** How much of what VERDICT asks for has been collected. Days are days it really ran. */
export function progress(trades: Trade[], barsRun: number): typeof VERDICT {
  const done = trades.filter((t) => t.grp === "RULE" && t.closedAt !== null);
  return {
    trades: done.length,
    coins: new Set(done.map((t) => t.mint)).size,
    days: Math.floor((barsRun * BAR_SEC) / 86_400),
  };
}

/** What `pnpm paper` serves and the app's Paper log and Bot office draw. */
export interface PaperSnapshot {
  now: number;
  lastSnapshot: number;
  barAt: number;
  coins: number; // Solana memecoins the recorder follows
  ready: number; // of those, the ones the rule may buy as soon as they fall
  chartsDown: boolean; // DEX Screener's bars could not be read
  near: Reading[]; // furthest down, of the coins the rule may buy
  charts: (Chart & { profile: Profile })[];
  stats: Record<Group, ReturnType<typeof stats>>;
  progress: typeof VERDICT;
  book: ReturnType<typeof book> & { braked: boolean };
  surges: Record<string, Surge>; // by coin; the trader itself ignores them
  trades: (Trade & { entryMcap: number | null })[];
  wide: Omit<WideSnapshot, "trades"> & { trades: (Trade & { entryMcap: number | null })[] };
}
