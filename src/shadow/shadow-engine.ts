import crypto from "node:crypto";
import type { SniperDatabase } from "../db/database.js";
import { computeCooldownBucket, RiskManager } from "../risk/risk-manager.js";
import type { JupiterQuoteClient } from "../sources/jupiter.js";
import type {
  ClientProfile,
  FillKind,
  JupiterQuoteResult,
  PriceTick,
  ProfileAnalytics,
  ShadowFill,
  ShadowTrade,
  TokenMeta,
} from "../types.js";

export interface ShadowEngineCallbacks {
  onTradeOpened?: (trade: ShadowTrade) => void;
  onTradeUpdated?: (trade: ShadowTrade, fill: ShadowFill) => void;
  onTradeClosed?: (trade: ShadowTrade, fill: ShadowFill) => void;
}

/**
 * Shadow Mode Engine — PAPER TRADING ONLY.
 * Never holds private keys, never signs transactions, never submits swaps.
 */
export class ShadowEngine {
  private schedulerTimer: NodeJS.Timeout | null = null;
  private processingJobs = false;
  public readonly risk: RiskManager;
  private readonly closingTrades = new Set<string>();

  constructor(
    private readonly db: SniperDatabase,
    private readonly jupiter: JupiterQuoteClient,
    private readonly latencyPenaltyBps: number,
    private readonly getLatestTick: (mint: string) => PriceTick | null,
    private readonly getTokenMeta: (mint: string) => TokenMeta | undefined,
    private readonly callbacks: ShadowEngineCallbacks = {}
  ) {
    this.risk = new RiskManager(db);
  }

  startScheduler(): void {
    if (this.schedulerTimer) return;
    this.schedulerTimer = setInterval(() => {
      void this.processDueJobs(Date.now());
    }, 1000);
  }

  stopScheduler(): void {
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  async openShadowTrade(params: {
    profile: ClientProfile;
    token: TokenMeta;
    tick: PriceTick;
    buyQuote: JupiterQuoteResult;
    change1mPct: number;
    uniqueBuyers5m: number | null;
    isSimulated?: boolean;
    nowMs?: number;
  }): Promise<{ opened: true; trade: ShadowTrade } | { opened: false; reason: string }> {
    const nowMs = params.nowMs ?? params.tick.recvTs;
    const { profile, token, tick, buyQuote } = params;

    const penaltyMult = 1 + this.latencyPenaltyBps / 10_000;
    const entryPriceInQuote = buyQuote.effectivePriceInQuote * penaltyMult;
    const usdPerQuote = tick.priceInQuote > 0 ? tick.priceUsd / tick.priceInQuote : 0;
    const entryPriceUsd = entryPriceInQuote * usdPerQuote;
    const tokenAmountInitial = entryPriceInQuote > 0 ? profile.tradeSizeSol / entryPriceInQuote : 0;
    // Simulated trades use unique negative bucket so they never collide with real cooldown buckets
    const cooldownBucket = params.isSimulated
      ? -Math.floor(nowMs)
      : computeCooldownBucket(nowMs, profile.cooldownSec);

    const trade: ShadowTrade = {
      id: crypto.randomUUID(),
      profileId: profile.id,
      profileName: profile.name,
      mint: token.mint,
      symbol: token.symbol,
      pool: tick.pool,
      quoteMint: tick.quoteMint,
      cooldownBucket,
      status: "OPEN",
      sizeSol: profile.tradeSizeSol,
      tokenAmountInitial,
      tokenAmountRemaining: tokenAmountInitial,
      entryPriceInQuote,
      entryPriceUsd,
      entrySlippagePct: buyQuote.priceImpactPct,
      entryLatencyPenaltyBps: this.latencyPenaltyBps,
      entryIsFallbackQuote: buyQuote.isFallbackEstimate,
      peakPriceInQuote: entryPriceInQuote,
      costRecovered: false,
      stopFloorPriceInQuote: null,
      realizedSol: 0,
      pnlSol: 0,
      pnlPct: 0,
      closeReason: null,
      triggerChange1mPct: params.change1mPct,
      uniqueBuyers5m: params.uniqueBuyers5m,
      isSimulated: Boolean(params.isSimulated),
      openedAt: nowMs,
      closedAt: null,
    };

    const reserved = this.risk.reserveAndInsertTrade({
      profile,
      trade,
      getCurrentPriceInQuote: (mint) => this.getLatestTick(mint)?.priceInQuote ?? null,
      nowMs,
    });

    if (!reserved.inserted) {
      return { opened: false, reason: reserved.reason };
    }

    const entryFill: ShadowFill = {
      id: crypto.randomUUID(),
      tradeId: trade.id,
      kind: "ENTRY",
      ratioSold: 1,
      solAmount: profile.tradeSizeSol,
      tokenAmount: tokenAmountInitial,
      priceInQuote: entryPriceInQuote,
      priceUsd: entryPriceUsd,
      priceImpactPct: buyQuote.priceImpactPct,
      isFallbackQuote: buyQuote.isFallbackEstimate,
      ts: nowMs,
      note: buyQuote.routeLabels.join(" -> "),
    };
    this.db.insertFill(entryFill);

    for (const horizonSec of [60, 300, 900] as const) {
      this.db.enqueueJob("HORIZON_MARK", trade.id, nowMs + horizonSec * 1000, {
        horizonSec,
        mint: token.mint,
      });
    }

    const fullTrade = this.db.getTrade(trade.id) ?? trade;
    this.callbacks.onTradeOpened?.(fullTrade);
    return { opened: true, trade: fullTrade };
  }

  async onPriceTick(tick: PriceTick): Promise<void> {
    const openTrades = this.db.listOpenTrades(tick.mint);
    if (openTrades.length === 0) return;

    for (const trade of openTrades) {
      if (this.closingTrades.has(trade.id)) continue;
      const profile = this.db.getProfile(trade.profileId);
      if (!profile) continue;

      await this.evaluateTradeOnTick(trade, profile, tick);
    }
  }

  async evaluateTradeOnTick(
    trade: ShadowTrade,
    profile: ClientProfile,
    tick: PriceTick
  ): Promise<void> {
    // Re-read fresh state to prevent race conditions across sequential async ticks
    const fresh = this.db.getTrade(trade.id);
    if (!fresh || fresh.status !== "OPEN") return;

    let peak = fresh.peakPriceInQuote;
    if (tick.priceInQuote > peak) {
      peak = tick.priceInQuote;
      this.db.db
        .prepare("UPDATE shadow_trades SET peak_price_in_quote = ? WHERE id = ?")
        .run(peak, fresh.id);
      fresh.peakPriceInQuote = peak;
    }

    const slPrice =
      fresh.stopFloorPriceInQuote ?? fresh.entryPriceInQuote * (1 - profile.stopLossPct / 100);
    const tpPrice = fresh.entryPriceInQuote * (1 + profile.takeProfitPct / 100);

    // 1. PESSIMISTIC PRIORITY: Stop Loss / Floor checked FIRST
    if (tick.priceInQuote <= slPrice) {
      const kind: FillKind = fresh.costRecovered ? "MOONBAG_EXIT" : "SL";
      await this.executeExitFill({
        tradeId: fresh.id,
        tick,
        ratioOfRemaining: 1,
        kind,
        closeTrade: true,
        note: fresh.costRecovered
          ? `Moonbag floor hit (${tick.priceInQuote.toExponential(4)} <= ${slPrice.toExponential(4)})`
          : `Stop Loss hit (${tick.priceInQuote.toExponential(4)} <= ${slPrice.toExponential(4)})`,
      });
      return;
    }

    // 2. Take Profit / Recover Cost + Moonbag
    if (!fresh.costRecovered && tick.priceInQuote >= tpPrice) {
      if (profile.recoverCostMoonbag) {
        const sellRatio = Math.max(0.1, Math.min(0.99, 1 - profile.moonbagPct / 100));
        await this.executeExitFill({
          tradeId: fresh.id,
          tick,
          ratioOfRemaining: sellRatio,
          kind: "RECOVER_COST",
          closeTrade: false,
          setCostRecovered: true,
          newStopFloor: fresh.entryPriceInQuote,
          note: `TP reached — sold ${(sellRatio * 100).toFixed(0)}% to recover cost, keeping ${profile.moonbagPct}% moonbag`,
        });
        return;
      } else {
        await this.executeExitFill({
          tradeId: fresh.id,
          tick,
          ratioOfRemaining: 1,
          kind: "TP",
          closeTrade: true,
          note: `Take Profit hit (+${profile.takeProfitPct}%)`,
        });
        return;
      }
    }

    // 3. Trailing Stop
    if (profile.trailingStopPct > 0 && (fresh.costRecovered || peak > fresh.entryPriceInQuote)) {
      const trailPrice = peak * (1 - profile.trailingStopPct / 100);
      if (tick.priceInQuote <= trailPrice) {
        const kind: FillKind = fresh.costRecovered ? "MOONBAG_EXIT" : "TRAILING_STOP";
        await this.executeExitFill({
          tradeId: fresh.id,
          tick,
          ratioOfRemaining: 1,
          kind,
          closeTrade: true,
          note: `Trailing Stop (-${profile.trailingStopPct}% from peak ${peak.toExponential(4)})`,
        });
      }
    }
  }

  async manualCloseTrade(tradeId: string): Promise<ShadowTrade | null> {
    if (this.closingTrades.has(tradeId)) {
      return this.db.getTrade(tradeId);
    }
    const trade = this.db.getTrade(tradeId);
    if (!trade || trade.status !== "OPEN") return trade;
    const latest = this.getLatestTick(trade.mint);
    const tick: PriceTick = latest ?? {
      mint: trade.mint,
      pool: trade.pool,
      priceUsd: trade.entryPriceUsd,
      priceInQuote: trade.entryPriceInQuote,
      quoteMint: trade.quoteMint,
      recvTs: Date.now(),
      source: "manual-close",
    };

    await this.executeExitFill({
      tradeId: trade.id,
      tick,
      ratioOfRemaining: 1,
      kind: "MANUAL_CLOSE",
      closeTrade: true,
      note: "Closed manually from dashboard",
    });

    return this.db.getTrade(tradeId);
  }

  private async executeExitFill(params: {
    tradeId: string;
    tick: PriceTick;
    ratioOfRemaining: number;
    kind: FillKind;
    closeTrade: boolean;
    setCostRecovered?: boolean;
    newStopFloor?: number;
    note: string;
  }): Promise<void> {
    if (this.closingTrades.has(params.tradeId)) return;
    this.closingTrades.add(params.tradeId);

    try {
      // Re-read authoritative state inside guard to prevent duplicate fills/closes
      const trade = this.db.getTrade(params.tradeId);
      if (!trade || trade.status !== "OPEN") return;
      if (params.kind === "RECOVER_COST" && trade.costRecovered) return;

      const { tick, ratioOfRemaining, kind, closeTrade } = params;
      const token = this.getTokenMeta(trade.mint);
      const tokenToSell = trade.tokenAmountRemaining * ratioOfRemaining;
      const decimals = token?.decimals ?? 6;
      const liquidityUsd = token?.liquidityUsd ?? 100_000;

      const sellQuote = await this.jupiter.quoteSellTokenToSol({
        inputMint: trade.mint,
        tokenAmount: tokenToSell,
        tokenDecimals: decimals,
        fallbackPriceInQuote: tick.priceInQuote,
        liquidityUsd,
      });

      // Apply exit latency penalty symmetrically with entry
      const exitPenaltyMult = Math.max(0.01, 1 - this.latencyPenaltyBps / 10_000);
      const penalizedQuotePx = sellQuote.effectivePriceInQuote * exitPenaltyMult;

      // Pessimistic gap fill: never fill better than observed tick price on SL/trailing/moonbag exit
      const effectivePriceInQuote =
        kind === "SL" || kind === "TRAILING_STOP" || kind === "MOONBAG_EXIT"
          ? Math.min(penalizedQuotePx, tick.priceInQuote * exitPenaltyMult)
          : penalizedQuotePx;

      const solReceived = tokenToSell * effectivePriceInQuote;
      const usdPerQuote = tick.priceInQuote > 0 ? tick.priceUsd / tick.priceInQuote : 0;
      const fillPriceUsd = effectivePriceInQuote * usdPerQuote;

      // Re-verify trade is still OPEN right before committing
      const commitTx = this.db.db.transaction(() => {
        const current = this.db.getTrade(trade.id);
        if (!current || current.status !== "OPEN") return null;
        if (kind === "RECOVER_COST" && current.costRecovered) return null;

        const fill: ShadowFill = {
          id: crypto.randomUUID(),
          tradeId: current.id,
          kind,
          ratioSold: ratioOfRemaining,
          solAmount: Number(solReceived.toFixed(6)),
          tokenAmount: tokenToSell,
          priceInQuote: effectivePriceInQuote,
          priceUsd: fillPriceUsd,
          priceImpactPct: sellQuote.priceImpactPct,
          isFallbackQuote: sellQuote.isFallbackEstimate,
          ts: tick.recvTs,
          note: params.note,
        };
        this.db.insertFill(fill);

        const newRemaining = closeTrade ? 0 : Math.max(0, current.tokenAmountRemaining - tokenToSell);
        const newRealizedSol = Number((current.realizedSol + solReceived).toFixed(6));
        const newPnlSol = Number((newRealizedSol - current.sizeSol).toFixed(6));
        const newPnlPct = current.sizeSol > 0 ? Number(((newPnlSol / current.sizeSol) * 100).toFixed(2)) : 0;

        this.db.db
          .prepare(
            `UPDATE shadow_trades SET
              status = ?,
              token_amount_remaining = ?,
              cost_recovered = ?,
              stop_floor_price_in_quote = ?,
              realized_sol = ?,
              pnl_sol = ?,
              pnl_pct = ?,
              close_reason = ?,
              closed_at = ?
             WHERE id = ?`
          )
          .run(
            closeTrade ? "CLOSED" : "OPEN",
            newRemaining,
            params.setCostRecovered ? 1 : current.costRecovered ? 1 : 0,
            params.newStopFloor !== undefined ? params.newStopFloor : current.stopFloorPriceInQuote,
            newRealizedSol,
            newPnlSol,
            newPnlPct,
            closeTrade ? kind : current.closeReason,
            closeTrade ? tick.recvTs : null,
            current.id
          );

        return fill;
      });

      const committedFill = commitTx();
      if (!committedFill) return;

      const updated = this.db.getTrade(trade.id);
      if (updated) {
        if (closeTrade) {
          this.callbacks.onTradeClosed?.(updated, committedFill);
        } else {
          this.callbacks.onTradeUpdated?.(updated, committedFill);
        }
      }
    } finally {
      this.closingTrades.delete(params.tradeId);
    }
  }

  async processDueJobs(nowMs = Date.now()): Promise<number> {
    if (this.processingJobs) return 0;
    this.processingJobs = true;
    let processed = 0;
    try {
      const due = this.db.claimDueJobs(nowMs, 20);
      for (const job of due) {
        if (job.jobType === "HORIZON_MARK") {
          const payload = JSON.parse(job.payload) as { horizonSec: 60 | 300 | 900; mint: string };
          const trade = this.db.getTrade(job.tradeId);
          if (!trade) {
            this.db.completeJob(job.id, "FAILED");
            continue;
          }
          const latest = this.getLatestTick(payload.mint);
          const token = this.getTokenMeta(payload.mint);
          const priceInQuote = latest?.priceInQuote ?? token?.priceInQuote ?? trade.entryPriceInQuote;
          const priceUsd = latest?.priceUsd ?? token?.priceUsd ?? trade.entryPriceUsd;
          const changePct =
            trade.entryPriceInQuote > 0
              ? Number((((priceInQuote - trade.entryPriceInQuote) / trade.entryPriceInQuote) * 100).toFixed(2))
              : 0;

          this.db.insertHorizonMark({
            id: crypto.randomUUID(),
            tradeId: trade.id,
            horizonSec: payload.horizonSec,
            priceUsd,
            priceInQuote,
            changePct,
            markedAt: nowMs,
          });
          this.db.completeJob(job.id, "DONE");
          processed += 1;
        }
      }
    } finally {
      this.processingJobs = false;
    }
    return processed;
  }

  /**
   * Computes per-profile analytics directly from SQLite (no 1000-row cap)
   * and strictly excludes is_simulated=1 test trades.
   */
  getProfileAnalytics(): ProfileAnalytics[] {
    const profiles = this.db.listProfiles();

    return profiles.map((p) => {
      const agg = this.db.db
        .prepare(
          `SELECT
             COUNT(*) as total_trades,
             SUM(CASE WHEN status = 'OPEN' THEN 1 ELSE 0 END) as open_trades,
             SUM(CASE WHEN status = 'CLOSED' THEN 1 ELSE 0 END) as closed_trades,
             SUM(CASE WHEN status = 'CLOSED' AND pnl_sol > 0 THEN 1 ELSE 0 END) as wins,
             SUM(CASE WHEN status = 'CLOSED' AND pnl_sol <= 0 THEN 1 ELSE 0 END) as losses,
             COALESCE(SUM(CASE WHEN status = 'CLOSED' THEN pnl_sol ELSE 0 END), 0) as realized_pnl,
             COALESCE(AVG(entry_slippage_pct), 0) as avg_slip
           FROM shadow_trades
           WHERE profile_id = ? AND is_simulated = 0`
        )
        .get(p.id) as {
        total_trades: number;
        open_trades: number | null;
        closed_trades: number | null;
        wins: number | null;
        losses: number | null;
        realized_pnl: number;
        avg_slip: number;
      };

      const openRows = this.db.db
        .prepare(
          "SELECT mint, size_sol, realized_sol, token_amount_remaining, entry_price_in_quote FROM shadow_trades WHERE profile_id = ? AND is_simulated = 0 AND status = 'OPEN'"
        )
        .all(p.id) as Array<{
        mint: string;
        size_sol: number;
        realized_sol: number;
        token_amount_remaining: number;
        entry_price_in_quote: number;
      }>;

      let unrealizedPnlSol = 0;
      for (const t of openRows) {
        const px = this.getLatestTick(t.mint)?.priceInQuote ?? t.entry_price_in_quote;
        unrealizedPnlSol += t.realized_sol + t.token_amount_remaining * px - t.size_sol;
      }

      const avgMark = (sec: 60 | 300 | 900): number | null => {
        const row = this.db.db
          .prepare(
            `SELECT AVG(hm.change_pct) as avg_pct
             FROM horizon_marks hm
             JOIN shadow_trades st ON st.id = hm.trade_id
             WHERE st.profile_id = ? AND st.is_simulated = 0 AND hm.horizon_sec = ?`
          )
          .get(p.id, sec) as { avg_pct: number | null };
        return row.avg_pct === null ? null : Number(row.avg_pct.toFixed(2));
      };

      const closed = Number(agg.closed_trades ?? 0);
      const wins = Number(agg.wins ?? 0);
      const losses = Number(agg.losses ?? 0);
      const realizedPnlSol = Number(agg.realized_pnl ?? 0);

      return {
        profileId: p.id,
        profileName: p.name,
        totalTrades: Number(agg.total_trades ?? 0),
        openTrades: Number(agg.open_trades ?? 0),
        closedTrades: closed,
        wins,
        losses,
        winRatePct: closed > 0 ? Number(((wins / closed) * 100).toFixed(1)) : 0,
        realizedPnlSol: Number(realizedPnlSol.toFixed(4)),
        unrealizedPnlSol: Number(unrealizedPnlSol.toFixed(4)),
        totalPnlSol: Number((realizedPnlSol + unrealizedPnlSol).toFixed(4)),
        avgSlippagePct: Number(Number(agg.avg_slip ?? 0).toFixed(2)),
        avgMark1mPct: avgMark(60),
        avgMark5mPct: avgMark(300),
        avgMark15mPct: avgMark(900),
      };
    });
  }
}
