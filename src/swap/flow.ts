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
] as const;

export interface Token {
  id: string;
  symbol?: string;
  updatedAt?: string;
  priceBlockId?: number;
  usdPrice?: number;
  liquidity?: number;
  holderCount?: number;
  mcap?: number;
  organicScore?: number;
  audit?: { topHoldersPercentage?: number };
  stats5m?: Partial<Record<(typeof STATS)[number], number>>;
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
  }

  /** Coins are never removed: one that dies after being picked up still counts. */
  watch(mint: string, symbol: string, source: string, now: number, info?: object): void {
    this.db.prepare("INSERT OR IGNORE INTO coins VALUES (?, ?, ?, ?, ?)").run(mint, symbol, source, now, info ? JSON.stringify(info) : null);
  }

  keepRaw(t: number, tokens: unknown[]): void {
    this.db.prepare("INSERT OR REPLACE INTO raw VALUES (?, ?)").run(t, gzipSync(JSON.stringify(tokens)));
  }

  quoted(t: number, mint: string, tokens: bigint | null, usdcBack: bigint | null): void {
    this.db.prepare("INSERT OR REPLACE INTO quotes VALUES (?, ?, ?, ?)").run(t, mint, tokens?.toString() ?? null, usdcBack?.toString() ?? null);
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
