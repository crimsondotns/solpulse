import type { SniperDatabase } from "../db/database.js";
import type { ClientProfile, ShadowTrade } from "../types.js";

const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;

export function getBangkokDayStartMs(nowMs = Date.now()): number {
  const shifted = nowMs + BANGKOK_OFFSET_MS;
  const dayStartShifted = Math.floor(shifted / 86_400_000) * 86_400_000;
  return dayStartShifted - BANGKOK_OFFSET_MS;
}

export function computeCooldownBucket(nowMs: number, cooldownSec: number): number {
  return Math.floor(nowMs / (Math.max(1, cooldownSec) * 1000));
}

export class RiskManager {
  constructor(private readonly db: SniperDatabase) {}

  /**
   * Computes today's (Asia/Bangkok) realized + mark-to-market PnL in SOL for REAL (non-simulated) shadow trades.
   */
  computeDailyPnlSol(
    profileId: string,
    getCurrentPriceInQuote: (mint: string) => number | null,
    nowMs = Date.now()
  ): number {
    const dayStart = getBangkokDayStartMs(nowMs);
    const closedRows = this.db.db
      .prepare(
        `SELECT COALESCE(SUM(pnl_sol), 0) as total
         FROM shadow_trades
         WHERE profile_id = ? AND is_simulated = 0 AND status = 'CLOSED' AND closed_at >= ?`
      )
      .get(profileId, dayStart) as { total: number };

    const openTrades = this.db.db
      .prepare(
        "SELECT * FROM shadow_trades WHERE profile_id = ? AND is_simulated = 0 AND status = 'OPEN'"
      )
      .all(profileId) as Array<{
      mint: string;
      size_sol: number;
      realized_sol: number;
      token_amount_remaining: number;
      entry_price_in_quote: number;
    }>;

    let unrealized = 0;
    for (const t of openTrades) {
      const px = getCurrentPriceInQuote(t.mint) ?? t.entry_price_in_quote;
      const mtmSol = t.token_amount_remaining * px;
      unrealized += t.realized_sol + mtmSol - t.size_sol;
    }

    return Number((Number(closedRows.total || 0) + unrealized).toFixed(6));
  }

  /**
   * Fast pre-check BEFORE Tier C API calls (GeckoTerminal / Jupiter) to save rate-limit quota.
   */
  preCheckEntry(params: {
    profile: ClientProfile;
    mint: string;
    getCurrentPriceInQuote: (mint: string) => number | null;
    nowMs?: number;
  }): { allowed: true } | { allowed: false; reason: string } {
    const nowMs = params.nowMs ?? Date.now();
    const { profile, mint } = params;

    const lastRow = this.db.db
      .prepare(
        `SELECT MAX(opened_at) as last_opened
         FROM shadow_trades
         WHERE profile_id = ? AND mint = ? AND is_simulated = 0`
      )
      .get(profile.id, mint) as { last_opened: number | null };

    if (lastRow.last_opened !== null && nowMs - lastRow.last_opened < profile.cooldownSec * 1000) {
      const remaining = Math.ceil((profile.cooldownSec * 1000 - (nowMs - lastRow.last_opened)) / 1000);
      return { allowed: false, reason: `COOLDOWN_ACTIVE (${remaining}s left)` };
    }

    const openRow = this.db.db
      .prepare(
        "SELECT COUNT(*) as c FROM shadow_trades WHERE profile_id = ? AND is_simulated = 0 AND status = 'OPEN'"
      )
      .get(profile.id) as { c: number };

    if (openRow.c >= profile.maxOpenPositions) {
      return { allowed: false, reason: `MAX_OPEN_REACHED (${openRow.c}/${profile.maxOpenPositions})` };
    }

    const dailyPnlSol = this.computeDailyPnlSol(profile.id, params.getCurrentPriceInQuote, nowMs);
    if (dailyPnlSol <= -Math.abs(profile.dailyLossLimitSol)) {
      return {
        allowed: false,
        reason: `DAILY_LOSS_LIMIT_HIT (${dailyPnlSol.toFixed(3)} SOL <= -${profile.dailyLossLimitSol} SOL)`,
      };
    }

    return { allowed: true };
  }

  /**
   * Transactional risk check + atomic trade insertion with true rolling cooldown
   * AND SQLite UNIQUE(profile_id, mint, cooldown_bucket) idempotency enforcement.
   */
  reserveAndInsertTrade(params: {
    profile: ClientProfile;
    trade: ShadowTrade;
    getCurrentPriceInQuote: (mint: string) => number | null;
    nowMs?: number;
  }): { inserted: true; trade: ShadowTrade } | { inserted: false; reason: string } {
    const nowMs = params.nowMs ?? Date.now();
    const { profile, trade } = params;

    const tx = this.db.db.transaction(() => {
      if (!trade.isSimulated) {
        const pre = this.preCheckEntry({
          profile,
          mint: trade.mint,
          getCurrentPriceInQuote: params.getCurrentPriceInQuote,
          nowMs,
        });
        if (!pre.allowed) {
          return { inserted: false as const, reason: pre.reason };
        }
      }

      try {
        this.db.db
          .prepare(
            `INSERT INTO shadow_trades (
              id, profile_id, profile_name, mint, symbol, pool, quote_mint,
              cooldown_bucket, status, size_sol, token_amount_initial, token_amount_remaining,
              entry_price_in_quote, entry_price_usd, entry_slippage_pct, entry_latency_penalty_bps,
              entry_is_fallback_quote, peak_price_in_quote, cost_recovered, stop_floor_price_in_quote,
              realized_sol, pnl_sol, pnl_pct, close_reason, trigger_change_1m_pct,
              unique_buyers_5m, is_simulated, opened_at, closed_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            trade.id,
            trade.profileId,
            trade.profileName,
            trade.mint,
            trade.symbol,
            trade.pool,
            trade.quoteMint,
            trade.cooldownBucket,
            trade.status,
            trade.sizeSol,
            trade.tokenAmountInitial,
            trade.tokenAmountRemaining,
            trade.entryPriceInQuote,
            trade.entryPriceUsd,
            trade.entrySlippagePct,
            trade.entryLatencyPenaltyBps,
            trade.entryIsFallbackQuote ? 1 : 0,
            trade.peakPriceInQuote,
            trade.costRecovered ? 1 : 0,
            trade.stopFloorPriceInQuote,
            trade.realizedSol,
            trade.pnlSol,
            trade.pnlPct,
            trade.closeReason,
            trade.triggerChange1mPct,
            trade.uniqueBuyers5m,
            trade.isSimulated ? 1 : 0,
            trade.openedAt,
            trade.closedAt
          );
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes("UNIQUE constraint failed")) {
          return { inserted: false as const, reason: `COOLDOWN_ACTIVE (bucket ${trade.cooldownBucket})` };
        }
        throw err;
      }

      return { inserted: true as const, trade };
    });

    return tx();
  }
}
