import Database from "better-sqlite3";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type {
  ClientProfile,
  ClientProfileInput,
  HorizonMark,
  PriceTick,
  ShadowFill,
  ShadowTrade,
  TokenMeta,
  TriggerEvent,
} from "../types.js";

export interface ScheduledJobRow {
  id: string;
  jobType: "HORIZON_MARK";
  tradeId: string;
  dueAt: number;
  payload: string;
  status: "PENDING" | "DONE" | "FAILED";
  attempts: number;
  createdAt: number;
  completedAt: number | null;
}

export class SniperDatabase {
  public readonly db: Database.Database;

  constructor(dbPath: string) {
    if (dbPath !== ":memory:") {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new Database(dbPath);
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("foreign_keys = ON");
    this.db.pragma("busy_timeout = 5000");
    this.migrate();
    this.seedDefaultProfiles();
  }

  close(): void {
    this.db.close();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS profiles (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        min_liquidity_usd REAL NOT NULL,
        min_pool_age_days REAL NOT NULL,
        min_change_1m_pct REAL NOT NULL,
        min_unique_buyers_5m INTEGER NOT NULL,
        max_slippage_pct REAL NOT NULL,
        trade_size_sol REAL NOT NULL,
        take_profit_pct REAL NOT NULL,
        stop_loss_pct REAL NOT NULL,
        trailing_stop_pct REAL NOT NULL,
        recover_cost_moonbag INTEGER NOT NULL DEFAULT 1,
        moonbag_pct REAL NOT NULL DEFAULT 10,
        cooldown_sec INTEGER NOT NULL DEFAULT 300,
        max_open_positions INTEGER NOT NULL DEFAULT 5,
        daily_loss_limit_sol REAL NOT NULL DEFAULT 2,
        require_revoked_authorities INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS tokens (
        mint TEXT PRIMARY KEY,
        symbol TEXT NOT NULL,
        name TEXT NOT NULL,
        primary_pool TEXT NOT NULL,
        quote_mint TEXT NOT NULL,
        quote_symbol TEXT NOT NULL,
        liquidity_usd REAL NOT NULL,
        market_cap_usd REAL NOT NULL,
        fdv_usd REAL NOT NULL,
        volume_24h_usd REAL NOT NULL,
        pool_created_at INTEGER NOT NULL,
        pool_age_days REAL NOT NULL,
        decimals INTEGER NOT NULL DEFAULT 6,
        mint_authority_revoked INTEGER,
        freeze_authority_revoked INTEGER,
        authority_checked_at INTEGER,
        last_updated_at INTEGER NOT NULL,
        unreliable_until INTEGER,
        price_usd REAL,
        price_in_quote REAL,
        image_url TEXT,
        pair_url TEXT
      );

      CREATE TABLE IF NOT EXISTS shadow_trades (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        profile_name TEXT NOT NULL,
        mint TEXT NOT NULL,
        symbol TEXT NOT NULL,
        pool TEXT NOT NULL,
        quote_mint TEXT NOT NULL,
        cooldown_bucket INTEGER NOT NULL,
        status TEXT NOT NULL,
        size_sol REAL NOT NULL,
        token_amount_initial REAL NOT NULL,
        token_amount_remaining REAL NOT NULL,
        entry_price_in_quote REAL NOT NULL,
        entry_price_usd REAL NOT NULL,
        entry_slippage_pct REAL NOT NULL,
        entry_latency_penalty_bps INTEGER NOT NULL,
        entry_is_fallback_quote INTEGER NOT NULL DEFAULT 0,
        peak_price_in_quote REAL NOT NULL,
        cost_recovered INTEGER NOT NULL DEFAULT 0,
        stop_floor_price_in_quote REAL,
        realized_sol REAL NOT NULL DEFAULT 0,
        pnl_sol REAL NOT NULL DEFAULT 0,
        pnl_pct REAL NOT NULL DEFAULT 0,
        close_reason TEXT,
        trigger_change_1m_pct REAL NOT NULL,
        unique_buyers_5m INTEGER,
        is_simulated INTEGER NOT NULL DEFAULT 0,
        opened_at INTEGER NOT NULL,
        closed_at INTEGER,
        UNIQUE(profile_id, mint, cooldown_bucket)
      );

      CREATE INDEX IF NOT EXISTS idx_shadow_trades_status ON shadow_trades(status);
      CREATE INDEX IF NOT EXISTS idx_shadow_trades_profile ON shadow_trades(profile_id, opened_at);

      CREATE TABLE IF NOT EXISTS shadow_fills (
        id TEXT PRIMARY KEY,
        trade_id TEXT NOT NULL REFERENCES shadow_trades(id) ON DELETE CASCADE,
        kind TEXT NOT NULL,
        ratio_sold REAL NOT NULL,
        sol_amount REAL NOT NULL,
        token_amount REAL NOT NULL,
        price_in_quote REAL NOT NULL,
        price_usd REAL NOT NULL,
        price_impact_pct REAL NOT NULL,
        is_fallback_quote INTEGER NOT NULL DEFAULT 0,
        ts INTEGER NOT NULL,
        note TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_shadow_fills_trade ON shadow_fills(trade_id);

      CREATE TABLE IF NOT EXISTS horizon_marks (
        id TEXT PRIMARY KEY,
        trade_id TEXT NOT NULL REFERENCES shadow_trades(id) ON DELETE CASCADE,
        horizon_sec INTEGER NOT NULL,
        price_usd REAL NOT NULL,
        price_in_quote REAL NOT NULL,
        change_pct REAL NOT NULL,
        marked_at INTEGER NOT NULL,
        UNIQUE(trade_id, horizon_sec)
      );

      CREATE TABLE IF NOT EXISTS scheduled_jobs (
        id TEXT PRIMARY KEY,
        job_type TEXT NOT NULL,
        trade_id TEXT NOT NULL,
        due_at INTEGER NOT NULL,
        payload TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'PENDING',
        attempts INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        completed_at INTEGER
      );

      CREATE INDEX IF NOT EXISTS idx_scheduled_jobs_due ON scheduled_jobs(status, due_at);

      CREATE TABLE IF NOT EXISTS trigger_events (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        profile_name TEXT NOT NULL,
        mint TEXT NOT NULL,
        symbol TEXT NOT NULL,
        change_1m_pct REAL NOT NULL,
        price_usd REAL NOT NULL,
        price_in_quote REAL NOT NULL,
        liquidity_usd REAL NOT NULL,
        pool_age_days REAL NOT NULL,
        decision TEXT NOT NULL,
        reason TEXT NOT NULL,
        ts INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_trigger_events_ts ON trigger_events(ts DESC);

      CREATE TABLE IF NOT EXISTS recorded_ticks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        mint TEXT NOT NULL,
        pool TEXT NOT NULL,
        price_usd REAL NOT NULL,
        price_in_quote REAL NOT NULL,
        quote_mint TEXT NOT NULL,
        slot INTEGER,
        source_ts INTEGER,
        recv_ts INTEGER NOT NULL,
        source TEXT NOT NULL
      );
    `);

    // Safe column migrations for existing databases
    const tokenCols = new Set(
      (this.db.prepare("PRAGMA table_info(tokens)").all() as Array<{ name: string }>).map((c) => c.name)
    );
    if (!tokenCols.has("image_url")) {
      this.db.exec("ALTER TABLE tokens ADD COLUMN image_url TEXT");
    }
    if (!tokenCols.has("pair_url")) {
      this.db.exec("ALTER TABLE tokens ADD COLUMN pair_url TEXT");
    }
  }

  private seedDefaultProfiles(): void {
    const count = (this.db.prepare("SELECT COUNT(*) as c FROM profiles").get() as { c: number }).c;
    if (count > 0) return;

    this.createProfile({
      name: "Established Momentum ($100K+ / 90d+)",
      enabled: true,
      minLiquidityUsd: 100_000,
      minPoolAgeDays: 90,
      minChange1mPct: 5,
      minUniqueBuyers5m: 5,
      maxSlippagePct: 10,
      tradeSizeSol: 0.5,
      takeProfitPct: 25,
      stopLossPct: 15,
      trailingStopPct: 8,
      recoverCostMoonbag: true,
      moonbagPct: 10,
      cooldownSec: 300,
      maxOpenPositions: 5,
      dailyLossLimitSol: 2,
      requireRevokedAuthorities: true,
    });

    this.createProfile({
      name: "High-Cap Breakout ($500K+ / 180d+)",
      enabled: true,
      minLiquidityUsd: 500_000,
      minPoolAgeDays: 180,
      minChange1mPct: 3,
      minUniqueBuyers5m: 8,
      maxSlippagePct: 5,
      tradeSizeSol: 1.0,
      takeProfitPct: 20,
      stopLossPct: 10,
      trailingStopPct: 8,
      recoverCostMoonbag: true,
      moonbagPct: 10,
      cooldownSec: 300,
      maxOpenPositions: 5,
      dailyLossLimitSol: 3,
      requireRevokedAuthorities: true,
    });
  }

  // ---- Profiles ----

  private mapProfile(row: Record<string, unknown>): ClientProfile {
    return {
      id: String(row.id),
      name: String(row.name),
      enabled: Boolean(row.enabled),
      minLiquidityUsd: Number(row.min_liquidity_usd),
      minPoolAgeDays: Number(row.min_pool_age_days),
      minChange1mPct: Number(row.min_change_1m_pct),
      minUniqueBuyers5m: Number(row.min_unique_buyers_5m),
      maxSlippagePct: Number(row.max_slippage_pct),
      tradeSizeSol: Number(row.trade_size_sol),
      takeProfitPct: Number(row.take_profit_pct),
      stopLossPct: Number(row.stop_loss_pct),
      trailingStopPct: Number(row.trailing_stop_pct),
      recoverCostMoonbag: Boolean(row.recover_cost_moonbag),
      moonbagPct: Number(row.moonbag_pct),
      cooldownSec: Number(row.cooldown_sec),
      maxOpenPositions: Number(row.max_open_positions),
      dailyLossLimitSol: Number(row.daily_loss_limit_sol),
      requireRevokedAuthorities: Boolean(row.require_revoked_authorities),
      createdAt: Number(row.created_at),
      updatedAt: Number(row.updated_at),
    };
  }

  listProfiles(): ClientProfile[] {
    const rows = this.db.prepare("SELECT * FROM profiles ORDER BY created_at ASC").all() as Record<string, unknown>[];
    return rows.map((r) => this.mapProfile(r));
  }

  getProfile(id: string): ClientProfile | null {
    const row = this.db.prepare("SELECT * FROM profiles WHERE id = ?").get(id) as Record<string, unknown> | undefined;
    return row ? this.mapProfile(row) : null;
  }

  createProfile(input: ClientProfileInput): ClientProfile {
    const now = Date.now();
    const id = crypto.randomUUID();
    this.db
      .prepare(
        `INSERT INTO profiles (
          id, name, enabled, min_liquidity_usd, min_pool_age_days, min_change_1m_pct,
          min_unique_buyers_5m, max_slippage_pct, trade_size_sol, take_profit_pct,
          stop_loss_pct, trailing_stop_pct, recover_cost_moonbag, moonbag_pct,
          cooldown_sec, max_open_positions, daily_loss_limit_sol, require_revoked_authorities,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        input.name,
        input.enabled ? 1 : 0,
        input.minLiquidityUsd,
        input.minPoolAgeDays,
        input.minChange1mPct,
        input.minUniqueBuyers5m,
        input.maxSlippagePct,
        input.tradeSizeSol,
        input.takeProfitPct,
        input.stopLossPct,
        input.trailingStopPct,
        input.recoverCostMoonbag ? 1 : 0,
        input.moonbagPct,
        input.cooldownSec,
        input.maxOpenPositions,
        input.dailyLossLimitSol,
        input.requireRevokedAuthorities ? 1 : 0,
        now,
        now
      );
    return this.getProfile(id)!;
  }

  updateProfile(id: string, input: ClientProfileInput): ClientProfile | null {
    const existing = this.getProfile(id);
    if (!existing) return null;
    const now = Date.now();
    this.db
      .prepare(
        `UPDATE profiles SET
          name = ?, enabled = ?, min_liquidity_usd = ?, min_pool_age_days = ?, min_change_1m_pct = ?,
          min_unique_buyers_5m = ?, max_slippage_pct = ?, trade_size_sol = ?, take_profit_pct = ?,
          stop_loss_pct = ?, trailing_stop_pct = ?, recover_cost_moonbag = ?, moonbag_pct = ?,
          cooldown_sec = ?, max_open_positions = ?, daily_loss_limit_sol = ?, require_revoked_authorities = ?,
          updated_at = ?
        WHERE id = ?`
      )
      .run(
        input.name,
        input.enabled ? 1 : 0,
        input.minLiquidityUsd,
        input.minPoolAgeDays,
        input.minChange1mPct,
        input.minUniqueBuyers5m,
        input.maxSlippagePct,
        input.tradeSizeSol,
        input.takeProfitPct,
        input.stopLossPct,
        input.trailingStopPct,
        input.recoverCostMoonbag ? 1 : 0,
        input.moonbagPct,
        input.cooldownSec,
        input.maxOpenPositions,
        input.dailyLossLimitSol,
        input.requireRevokedAuthorities ? 1 : 0,
        now,
        id
      );
    return this.getProfile(id);
  }

  deleteProfile(id: string): boolean {
    const res = this.db.prepare("DELETE FROM profiles WHERE id = ?").run(id);
    return res.changes > 0;
  }

  // ---- Tokens ----

  upsertToken(t: TokenMeta): void {
    this.db
      .prepare(
        `INSERT INTO tokens (
          mint, symbol, name, primary_pool, quote_mint, quote_symbol,
          liquidity_usd, market_cap_usd, fdv_usd, volume_24h_usd,
          pool_created_at, pool_age_days, decimals,
          mint_authority_revoked, freeze_authority_revoked, authority_checked_at,
          last_updated_at, unreliable_until, price_usd, price_in_quote, image_url, pair_url
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(mint) DO UPDATE SET
          symbol = excluded.symbol,
          name = excluded.name,
          primary_pool = excluded.primary_pool,
          quote_mint = excluded.quote_mint,
          quote_symbol = excluded.quote_symbol,
          liquidity_usd = excluded.liquidity_usd,
          market_cap_usd = excluded.market_cap_usd,
          fdv_usd = excluded.fdv_usd,
          volume_24h_usd = excluded.volume_24h_usd,
          pool_created_at = MIN(tokens.pool_created_at, excluded.pool_created_at),
          pool_age_days = MAX(tokens.pool_age_days, excluded.pool_age_days),
          decimals = excluded.decimals,
          mint_authority_revoked = COALESCE(excluded.mint_authority_revoked, tokens.mint_authority_revoked),
          freeze_authority_revoked = COALESCE(excluded.freeze_authority_revoked, tokens.freeze_authority_revoked),
          authority_checked_at = COALESCE(excluded.authority_checked_at, tokens.authority_checked_at),
          last_updated_at = excluded.last_updated_at,
          unreliable_until = COALESCE(excluded.unreliable_until, tokens.unreliable_until),
          price_usd = COALESCE(excluded.price_usd, tokens.price_usd),
          price_in_quote = COALESCE(excluded.price_in_quote, tokens.price_in_quote),
          image_url = COALESCE(excluded.image_url, tokens.image_url),
          pair_url = COALESCE(excluded.pair_url, tokens.pair_url)`
      )
      .run(
        t.mint,
        t.symbol,
        t.name,
        t.primaryPool,
        t.quoteMint,
        t.quoteSymbol,
        t.liquidityUsd,
        t.marketCapUsd,
        t.fdvUsd,
        t.volume24hUsd,
        t.poolCreatedAt,
        t.poolAgeDays,
        t.decimals,
        t.mintAuthorityRevoked === null ? null : t.mintAuthorityRevoked ? 1 : 0,
        t.freezeAuthorityRevoked === null ? null : t.freezeAuthorityRevoked ? 1 : 0,
        t.authorityCheckedAt,
        t.lastUpdatedAt,
        t.unreliableUntil,
        t.priceUsd ?? null,
        t.priceInQuote ?? null,
        t.imageUrl ?? null,
        t.pairUrl ?? null
      );
  }

  listTokens(): TokenMeta[] {
    const rows = this.db.prepare("SELECT * FROM tokens ORDER BY liquidity_usd DESC").all() as Record<string, unknown>[];
    return rows.map((r) => ({
      mint: String(r.mint),
      symbol: String(r.symbol),
      name: String(r.name),
      primaryPool: String(r.primary_pool),
      quoteMint: String(r.quote_mint),
      quoteSymbol: String(r.quote_symbol),
      liquidityUsd: Number(r.liquidity_usd),
      marketCapUsd: Number(r.market_cap_usd),
      fdvUsd: Number(r.fdv_usd),
      volume24hUsd: Number(r.volume_24h_usd),
      poolCreatedAt: Number(r.pool_created_at),
      poolAgeDays: Number(r.pool_age_days),
      decimals: Number(r.decimals),
      mintAuthorityRevoked: r.mint_authority_revoked === null ? null : Boolean(r.mint_authority_revoked),
      freezeAuthorityRevoked: r.freeze_authority_revoked === null ? null : Boolean(r.freeze_authority_revoked),
      authorityCheckedAt: r.authority_checked_at === null ? null : Number(r.authority_checked_at),
      lastUpdatedAt: Number(r.last_updated_at),
      unreliableUntil: r.unreliable_until === null ? null : Number(r.unreliable_until),
      priceUsd: r.price_usd === null ? undefined : Number(r.price_usd),
      priceInQuote: r.price_in_quote === null ? undefined : Number(r.price_in_quote),
      imageUrl: r.image_url ? String(r.image_url) : null,
      pairUrl: r.pair_url ? String(r.pair_url) : null,
    }));
  }

  // ---- Shadow Trades, Fills, Horizon Marks ----

  private mapTrade(row: Record<string, unknown>): ShadowTrade {
    return {
      id: String(row.id),
      profileId: String(row.profile_id),
      profileName: String(row.profile_name),
      mint: String(row.mint),
      symbol: String(row.symbol),
      pool: String(row.pool),
      quoteMint: String(row.quote_mint),
      cooldownBucket: Number(row.cooldown_bucket),
      status: row.status as "OPEN" | "CLOSED",
      sizeSol: Number(row.size_sol),
      tokenAmountInitial: Number(row.token_amount_initial),
      tokenAmountRemaining: Number(row.token_amount_remaining),
      entryPriceInQuote: Number(row.entry_price_in_quote),
      entryPriceUsd: Number(row.entry_price_usd),
      entrySlippagePct: Number(row.entry_slippage_pct),
      entryLatencyPenaltyBps: Number(row.entry_latency_penalty_bps),
      entryIsFallbackQuote: Boolean(row.entry_is_fallback_quote),
      peakPriceInQuote: Number(row.peak_price_in_quote),
      costRecovered: Boolean(row.cost_recovered),
      stopFloorPriceInQuote: row.stop_floor_price_in_quote === null ? null : Number(row.stop_floor_price_in_quote),
      realizedSol: Number(row.realized_sol),
      pnlSol: Number(row.pnl_sol),
      pnlPct: Number(row.pnl_pct),
      closeReason: row.close_reason === null ? null : String(row.close_reason),
      triggerChange1mPct: Number(row.trigger_change_1m_pct),
      uniqueBuyers5m: row.unique_buyers_5m === null ? null : Number(row.unique_buyers_5m),
      isSimulated: Boolean(row.is_simulated),
      openedAt: Number(row.opened_at),
      closedAt: row.closed_at === null ? null : Number(row.closed_at),
    };
  }

  getFillsForTrade(tradeId: string): ShadowFill[] {
    const rows = this.db
      .prepare("SELECT * FROM shadow_fills WHERE trade_id = ? ORDER BY ts ASC")
      .all(tradeId) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      tradeId: String(r.trade_id),
      kind: r.kind as ShadowFill["kind"],
      ratioSold: Number(r.ratio_sold),
      solAmount: Number(r.sol_amount),
      tokenAmount: Number(r.token_amount),
      priceInQuote: Number(r.price_in_quote),
      priceUsd: Number(r.price_usd),
      priceImpactPct: Number(r.price_impact_pct),
      isFallbackQuote: Boolean(r.is_fallback_quote),
      ts: Number(r.ts),
      note: r.note === null ? undefined : String(r.note),
    }));
  }

  getHorizonMarksForTrade(tradeId: string): HorizonMark[] {
    const rows = this.db
      .prepare("SELECT * FROM horizon_marks WHERE trade_id = ? ORDER BY horizon_sec ASC")
      .all(tradeId) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      tradeId: String(r.trade_id),
      horizonSec: Number(r.horizon_sec) as 60 | 300 | 900,
      priceUsd: Number(r.price_usd),
      priceInQuote: Number(r.price_in_quote),
      changePct: Number(r.change_pct),
      markedAt: Number(r.marked_at),
    }));
  }

  getTrade(id: string): ShadowTrade | null {
    const row = this.db.prepare("SELECT * FROM shadow_trades WHERE id = ?").get(id) as
      | Record<string, unknown>
      | undefined;
    if (!row) return null;
    const t = this.mapTrade(row);
    t.fills = this.getFillsForTrade(t.id);
    t.horizonMarks = this.getHorizonMarksForTrade(t.id);
    return t;
  }

  listTrades(limit = 100): ShadowTrade[] {
    const rows = this.db
      .prepare("SELECT * FROM shadow_trades ORDER BY opened_at DESC LIMIT ?")
      .all(limit) as Record<string, unknown>[];
    return rows.map((r) => {
      const t = this.mapTrade(r);
      t.fills = this.getFillsForTrade(t.id);
      t.horizonMarks = this.getHorizonMarksForTrade(t.id);
      return t;
    });
  }

  listOpenTrades(mint?: string): ShadowTrade[] {
    const rows = (
      mint
        ? this.db.prepare("SELECT * FROM shadow_trades WHERE status = 'OPEN' AND mint = ?").all(mint)
        : this.db.prepare("SELECT * FROM shadow_trades WHERE status = 'OPEN'").all()
    ) as Record<string, unknown>[];
    return rows.map((r) => this.mapTrade(r));
  }

  insertFill(fill: ShadowFill): void {
    this.db
      .prepare(
        `INSERT INTO shadow_fills (
          id, trade_id, kind, ratio_sold, sol_amount, token_amount,
          price_in_quote, price_usd, price_impact_pct, is_fallback_quote, ts, note
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        fill.id,
        fill.tradeId,
        fill.kind,
        fill.ratioSold,
        fill.solAmount,
        fill.tokenAmount,
        fill.priceInQuote,
        fill.priceUsd,
        fill.priceImpactPct,
        fill.isFallbackQuote ? 1 : 0,
        fill.ts,
        fill.note ?? null
      );
  }

  insertHorizonMark(mark: HorizonMark): void {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO horizon_marks (
          id, trade_id, horizon_sec, price_usd, price_in_quote, change_pct, marked_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        mark.id,
        mark.tradeId,
        mark.horizonSec,
        mark.priceUsd,
        mark.priceInQuote,
        mark.changePct,
        mark.markedAt
      );
  }

  // ---- Scheduled Jobs ----

  enqueueJob(jobType: "HORIZON_MARK", tradeId: string, dueAt: number, payload: Record<string, unknown>): void {
    this.db
      .prepare(
        `INSERT INTO scheduled_jobs (id, job_type, trade_id, due_at, payload, status, attempts, created_at)
         VALUES (?, ?, ?, ?, ?, 'PENDING', 0, ?)`
      )
      .run(crypto.randomUUID(), jobType, tradeId, dueAt, JSON.stringify(payload), Date.now());
  }

  claimDueJobs(nowMs: number, limit = 20): ScheduledJobRow[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM scheduled_jobs
         WHERE status = 'PENDING' AND due_at <= ?
         ORDER BY due_at ASC LIMIT ?`
      )
      .all(nowMs, limit) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      jobType: r.job_type as "HORIZON_MARK",
      tradeId: String(r.trade_id),
      dueAt: Number(r.due_at),
      payload: String(r.payload),
      status: r.status as "PENDING" | "DONE" | "FAILED",
      attempts: Number(r.attempts),
      createdAt: Number(r.created_at),
      completedAt: r.completed_at === null ? null : Number(r.completed_at),
    }));
  }

  completeJob(id: string, status: "DONE" | "FAILED"): void {
    this.db
      .prepare("UPDATE scheduled_jobs SET status = ?, attempts = attempts + 1, completed_at = ? WHERE id = ?")
      .run(status, Date.now(), id);
  }

  // ---- Trigger Events & Recorded Ticks ----

  insertTriggerEvent(ev: TriggerEvent): void {
    this.db
      .prepare(
        `INSERT INTO trigger_events (
          id, profile_id, profile_name, mint, symbol, change_1m_pct,
          price_usd, price_in_quote, liquidity_usd, pool_age_days,
          decision, reason, ts
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        ev.id,
        ev.profileId,
        ev.profileName,
        ev.mint,
        ev.symbol,
        ev.change1mPct,
        ev.priceUsd,
        ev.priceInQuote,
        ev.liquidityUsd,
        ev.poolAgeDays,
        ev.decision,
        ev.reason,
        ev.ts
      );
  }

  listTriggerEvents(limit = 50): TriggerEvent[] {
    const rows = this.db
      .prepare("SELECT * FROM trigger_events ORDER BY ts DESC LIMIT ?")
      .all(limit) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      profileId: String(r.profile_id),
      profileName: String(r.profile_name),
      mint: String(r.mint),
      symbol: String(r.symbol),
      change1mPct: Number(r.change_1m_pct),
      priceUsd: Number(r.price_usd),
      priceInQuote: Number(r.price_in_quote),
      liquidityUsd: Number(r.liquidity_usd),
      poolAgeDays: Number(r.pool_age_days),
      decision: r.decision as "TRIGGERED" | "REJECTED",
      reason: String(r.reason),
      ts: Number(r.ts),
    }));
  }

  recordTick(tick: PriceTick): void {
    this.db
      .prepare(
        `INSERT INTO recorded_ticks (mint, pool, price_usd, price_in_quote, quote_mint, slot, source_ts, recv_ts, source)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        tick.mint,
        tick.pool,
        tick.priceUsd,
        tick.priceInQuote,
        tick.quoteMint,
        tick.slot ?? null,
        tick.sourceTs ?? null,
        tick.recvTs,
        tick.source
      );
  }
}
