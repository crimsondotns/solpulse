import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

export interface Position {
  id: number;
  mint: string;
  symbol: string;
  pool: string; // chart and liquidity are read from the pool used at entry
  openedAt: number; // seconds
  costUsd: number; // USDC spent, fees included
  tokensRaw: string;
  decimals: number;
  entryPrice: number; // USD per token actually paid
  legCostPct: number; // cost of one swap, measured at entry
  markPrice: number;
  entryLiquidityUsd: number;
  chart: string; // chart readout at entry
  closedAt: number | null;
  proceedsUsd: number | null;
  exitReason: string | null;
}

export interface Snapshot {
  ts: number;
  equityUsd: number;
  solClose: number;
  solUp: number; // 0 | 1
}

export class SwapStore {
  private readonly db: Database.Database;

  constructor(dbPath: string) {
    if (dbPath !== ":memory:") fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new Database(dbPath);
    this.db.pragma("journal_mode = WAL");
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS positions (
        id INTEGER PRIMARY KEY AUTOINCREMENT, mint TEXT NOT NULL, symbol TEXT NOT NULL, pool TEXT NOT NULL,
        openedAt INTEGER NOT NULL, costUsd REAL NOT NULL, tokensRaw TEXT NOT NULL, decimals INTEGER NOT NULL,
        entryPrice REAL NOT NULL, legCostPct REAL NOT NULL, markPrice REAL NOT NULL, entryLiquidityUsd REAL NOT NULL, chart TEXT NOT NULL,
        closedAt INTEGER, proceedsUsd REAL, exitReason TEXT
      );
      CREATE UNIQUE INDEX IF NOT EXISTS one_open_per_coin ON positions(mint) WHERE closedAt IS NULL;
      CREATE TABLE IF NOT EXISTS snapshots (ts INTEGER PRIMARY KEY, equityUsd REAL, solClose REAL, solUp INTEGER);
      CREATE TABLE IF NOT EXISTS state (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
  }

  get(key: string): string | null {
    return (this.db.prepare("SELECT value FROM state WHERE key = ?").get(key) as { value: string } | undefined)?.value ?? null;
  }

  set(key: string, value: string): void {
    this.db.prepare("INSERT INTO state VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(key, value);
  }

  open(p: Omit<Position, "id" | "closedAt" | "proceedsUsd" | "exitReason">): void {
    this.db
      .prepare(
        `INSERT INTO positions (mint, symbol, pool, openedAt, costUsd, tokensRaw, decimals, entryPrice, legCostPct, markPrice, entryLiquidityUsd, chart)
         VALUES (@mint, @symbol, @pool, @openedAt, @costUsd, @tokensRaw, @decimals, @entryPrice, @legCostPct, @markPrice, @entryLiquidityUsd, @chart)`
      )
      .run(p);
  }

  close(id: number, closedAt: number, proceedsUsd: number, exitReason: string): void {
    this.db.prepare("UPDATE positions SET closedAt = ?, proceedsUsd = ?, exitReason = ? WHERE id = ?").run(closedAt, proceedsUsd, exitReason, id);
  }

  mark(id: number, price: number): void {
    this.db.prepare("UPDATE positions SET markPrice = ? WHERE id = ?").run(price, id);
  }

  positions(): Position[] {
    return this.db.prepare("SELECT * FROM positions ORDER BY id").all() as Position[];
  }

  snapshot(s: Snapshot): void {
    this.db.prepare("INSERT OR REPLACE INTO snapshots VALUES (@ts, @equityUsd, @solClose, @solUp)").run(s);
  }

  snapshots(): Snapshot[] {
    return this.db.prepare("SELECT * FROM snapshots ORDER BY ts").all() as Snapshot[];
  }

  shutdown(): void {
    this.db.close();
  }
}
