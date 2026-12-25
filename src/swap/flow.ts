// Records, once a minute, what a price chart does not show: holders, buyers and sellers,
// organic volume and liquidity (Jupiter token data). No wallet, no transactions.
// It only collects. Nothing here has been shown to predict anything.
import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import Database from "better-sqlite3";

const STATS = [
  "priceChange",
  "holderChange",
  "liquidityChange",
  "volumeChange",
  "buyVolume",
  "sellVolume",
  "buyOrganicVolume",
  "sellOrganicVolume",
  "numBuys",
  "numSells",
  "numTraders",
  "numNetBuyers",
  "numOrganicBuyers",
] as const;

const COLUMNS = [
  "t",
  "mint",
  "updatedAt",
  "priceBlockId",
  "usdPrice",
  "liquidity",
  "holderCount",
  "mcap",
  "organicScore",
  "topHoldersPct",
  ...STATS,
  "volume24h",
] as const;

export interface Token {
  id: string;
  name?: string;
  symbol?: string;
  website?: string;
  twitter?: string;
  telegram?: string;
  firstPool?: { createdAt?: string };
  updatedAt?: string;
  priceBlockId?: number;
  usdPrice?: number;
  liquidity?: number;
  holderCount?: number;
  mcap?: number;
  organicScore?: number;
  audit?: { topHoldersPercentage?: number };
  stats5m?: Partial<Record<(typeof STATS)[number], number>>;
  stats24h?: { buyVolume?: number; sellVolume?: number };
  volume24h?: number;
}

/** One DEX Screener pool. It has no holders or organic volume, and does not split volume by side. */
export interface Pair {
  pairAddress: string;
  baseToken: { address: string; name?: string; symbol?: string };
  priceUsd?: string;
  liquidity?: { usd?: number };
  volume?: { h24?: number };
  txns?: { m5?: { buys?: number; sells?: number } };
  marketCap?: number;
  pairCreatedAt?: number;
  info?: { websites?: { url: string }[]; socials?: { type?: string; url: string }[] };
}

/** An EVM coin in the shape Jupiter gives Solana ones, so everything after this treats them alike. */
export function fromPair(id: string, pair: Pair): Token {
  const social = (type: string) => pair.info?.socials?.find((s) => s.type === type)?.url;
  return {
    id,
    name: pair.baseToken.name,
    symbol: pair.baseToken.symbol,
    website: pair.info?.websites?.[0]?.url,
    twitter: social("twitter"),
    telegram: social("telegram"),
    firstPool: pair.pairCreatedAt
      ? { createdAt: new Date(pair.pairCreatedAt).toISOString() }
      : undefined,
    usdPrice: Number(pair.priceUsd) || undefined,
    liquidity: pair.liquidity?.usd,
    mcap: pair.marketCap,
    stats5m: { numBuys: pair.txns?.m5?.buys, numSells: pair.txns?.m5?.sells },
    volume24h: pair.volume?.h24,
  };
}

export type Row = Record<(typeof COLUMNS)[number], string | number | null>;

/** A missing number stays null: "not reported" must not become zero. */
export function toRow(token: Token, t: number): Row {
  const row = {
    t,
    mint: token.id,
    updatedAt: token.updatedAt ?? null,
    priceBlockId: token.priceBlockId ?? null,
    usdPrice: token.usdPrice ?? null,
    liquidity: token.liquidity ?? null,
    holderCount: token.holderCount ?? null,
    mcap: token.mcap ?? null,
    organicScore: token.organicScore ?? null,
    topHoldersPct: token.audit?.topHoldersPercentage ?? null,
  } as Row;
  for (const key of STATS) row[key] = token.stats5m?.[key] ?? null;
  const day = token.stats24h;
  row.volume24h = token.volume24h ?? (day ? (day.buyVolume ?? 0) + (day.sellVolume ?? 0) : null);
  return row;
}

export class FlowStore {
  private readonly db: Database.Database;

  constructor(dbPath: string) {
    if (dbPath !== ":memory:") fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new Database(dbPath);
    this.db.pragma("journal_mode = WAL");
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS coins (mint TEXT PRIMARY KEY, symbol TEXT NOT NULL, source TEXT NOT NULL, addedAt INTEGER NOT NULL, info TEXT);
      CREATE TABLE IF NOT EXISTS snaps (${COLUMNS.join(", ")}, PRIMARY KEY (mint, t));
      CREATE TABLE IF NOT EXISTS polls (t INTEGER PRIMARY KEY, asked INTEGER NOT NULL, got INTEGER NOT NULL, ms INTEGER, error TEXT);
      -- Everything the source returned, gzipped, kept less often in case a field matters later.
      CREATE TABLE IF NOT EXISTS raw (t INTEGER PRIMARY KEY, json BLOB NOT NULL);
      -- What $100 would really have bought and sold for. NULL: could not ask. '0': no route.
      CREATE TABLE IF NOT EXISTS quotes (t INTEGER NOT NULL, mint TEXT NOT NULL, tokens TEXT, usdcBack TEXT, PRIMARY KEY (mint, t));
      PRAGMA user_version = 1;
    `);
    // Added 2026-12-25 for the all-chain paper trader; older rows keep null.
    this.addColumn("snaps", "volume24h");
    this.addColumn("coins", "kind TEXT"); // memes.ts: meme, unknown or other
  }

  private addColumn(table: string, column: string): void {
    const has = (this.db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some(
      (c) => c.name === column.split(" ")[0],
    );
    if (!has) this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${column}`);
  }

  /** Coins are never removed: one that dies after being picked up still counts. */
  watch(mint: string, symbol: string, source: string, now: number, info?: object): void {
    this.db.prepare("INSERT OR IGNORE INTO coins (mint, symbol, source, addedAt, info) VALUES (?, ?, ?, ?, ?)").run(mint, symbol, source, now, info ? JSON.stringify(info) : null);
  }

  keepRaw(t: number, tokens: unknown[]): void {
    this.db.prepare("INSERT OR REPLACE INTO raw VALUES (?, ?)").run(t, gzipSync(JSON.stringify(tokens)));
  }

  quoted(t: number, mint: string, tokens: bigint | null, usdcBack: bigint | null): void {
    this.db.prepare("INSERT OR REPLACE INTO quotes VALUES (?, ?, ?, ?)").run(t, mint, tokens?.toString() ?? null, usdcBack?.toString() ?? null);
  }

  /** EVM prices only feed the paper trader, which looks back a day. Solana rows are the flow study's. */
  dropOldEvm(before: number): void {
    this.db.prepare("DELETE FROM snaps WHERE mint LIKE '%:%' AND t < ?").run(before);
  }

  /** What kind of coin each one is, as far as known today. */
  classify(kindOf: (mint: string, symbol: string) => string): void {
    const update = this.db.prepare("UPDATE coins SET kind = ? WHERE mint = ?");
    this.db.transaction(() => {
      for (const c of this.db.prepare("SELECT mint, symbol FROM coins").all() as { mint: string; symbol: string }[])
        update.run(kindOf(c.mint, c.symbol), c.mint);
    })();
  }

  /** The pool each coin was found in. Its price always comes from that one pool. */
  pools(): Map<string, string> {
    const rows = this.db.prepare("SELECT mint, json_extract(info, '$.pool') pool FROM coins WHERE pool IS NOT NULL").all();
    return new Map((rows as { mint: string; pool: string }[]).map((r) => [r.mint, r.pool]));
  }

  mints(): string[] {
    return (this.db.prepare("SELECT mint FROM coins ORDER BY addedAt, mint").all() as { mint: string }[]).map((r) => r.mint);
  }

  /** One poll, failed or not, so "the source failed" is never read as "nothing happened". */
  save(t: number, asked: number, rows: Row[], ms = 0, error: string | null = null): void {
    const insert = this.db.prepare(`INSERT OR REPLACE INTO snaps (${COLUMNS.join(", ")}) VALUES (${COLUMNS.map((c) => `@${c}`).join(", ")})`);
    this.db.transaction(() => {
      for (const row of rows) insert.run(row);
      this.db.prepare("INSERT OR REPLACE INTO polls VALUES (?, ?, ?, ?, ?)").run(t, asked, rows.length, ms, error);
    })();
  }

  status(): { coins: number; rows: number; polls: number; first: number | null; last: number | null; gaps: number } {
    const one = <T>(sql: string) => this.db.prepare(sql).get() as T;
    const polls = one<{ n: number; first: number | null; last: number | null }>("SELECT COUNT(*) n, MIN(t) first, MAX(t) last FROM polls WHERE got > 0");
    return {
      coins: one<{ n: number }>("SELECT COUNT(*) n FROM coins").n,
      rows: one<{ n: number }>("SELECT COUNT(*) n FROM snaps").n,
      polls: polls.n,
      first: polls.first,
      last: polls.last,
      // More than three minutes between successful polls: the machine slept or the source failed.
      gaps: one<{ n: number }>("SELECT COUNT(*) n FROM (SELECT t - LAG(t) OVER (ORDER BY t) d FROM polls WHERE got > 0) WHERE d > 180").n,
    };
  }

  close(): void {
    this.db.close();
  }
}
