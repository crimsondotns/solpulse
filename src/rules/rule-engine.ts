import crypto from "node:crypto";
import type { SniperDatabase } from "../db/database.js";
import type { ShadowEngine } from "../shadow/shadow-engine.js";
import type { GeckoTerminalClient } from "../sources/geckoterminal.js";
import type { JupiterQuoteClient } from "../sources/jupiter.js";
import type { FeedHealth, PriceTick, TriggerEvent } from "../types.js";
import type { UniverseManager } from "../universe/universe.js";
import type { RollingWindowEngine, WindowMetrics } from "../window/rolling-window.js";

export interface RuleEngineCallbacks {
  onTriggerEvent?: (event: TriggerEvent) => void;
}

export class RuleEngine {
  constructor(
    private readonly db: SniperDatabase,
    private readonly universe: UniverseManager,
    private readonly rolling: RollingWindowEngine,
    private readonly gecko: GeckoTerminalClient,
    private readonly jupiter: JupiterQuoteClient,
    private readonly shadow: ShadowEngine,
    private readonly getFeedHealth: () => FeedHealth,
    private readonly callbacks: RuleEngineCallbacks = {}
  ) {}

  async evaluateTick(tick: PriceTick, metrics: WindowMetrics): Promise<void> {
    if (!metrics.warmedUp || metrics.unreliable || metrics.change1mPct === null) return;

    const health = this.getFeedHealth();
    if (health.status !== "healthy") return;

    const token = this.universe.getToken(tick.mint);
    if (!token) return;
    if (token.unreliableUntil && tick.recvTs < token.unreliableUntil) return;

    const profiles = this.db.listProfiles().filter((p) => p.enabled);
    if (profiles.length === 0) return;

    for (const profile of profiles) {
      // 1. Fast in-memory checks first
      if (token.liquidityUsd < profile.minLiquidityUsd) continue;
      if (token.poolAgeDays < profile.minPoolAgeDays) continue;
      if (metrics.change1mPct < profile.minChange1mPct) continue;

      // 2. Anti-wick 2-tick consecutive confirmation
      if (!this.rolling.isConfirmedSpike(tick.mint, profile.minChange1mPct)) {
        continue;
      }

      // 3. Pre-check cooldown, max open, and daily loss BEFORE burning Tier C API quota
      const preRisk = this.shadow.risk.preCheckEntry({
        profile,
        mint: tick.mint,
        getCurrentPriceInQuote: (m) => this.rolling.getLatestTick(m)?.priceInQuote ?? null,
        nowMs: tick.recvTs,
      });
      if (!preRisk.allowed) {
        continue;
      }

      // 4. Verify token decimals & mint/freeze authorities via RPC (fail-closed!)
      const fresh = await this.universe.ensureAuthoritiesFresh(tick.mint);
      if (!fresh || fresh.authorityCheckedAt === null) {
        this.logEvent(profile.id, profile.name, token, tick, metrics.change1mPct, "REJECTED", "DECIMALS_UNVERIFIED");
        continue;
      }
      if (profile.requireRevokedAuthorities) {
        if (fresh.mintAuthorityRevoked !== true || fresh.freezeAuthorityRevoked !== true) {
          this.logEvent(
            profile.id,
            profile.name,
            fresh,
            tick,
            metrics.change1mPct,
            "REJECTED",
            "ACTIVE_OR_UNKNOWN_AUTHORITY"
          );
          continue;
        }
      }

      // 5. Tier C: GeckoTerminal unique buyers (fail-closed when minUniqueBuyers5m > 0)
      let buyers5m: number | null = null;
      if (profile.minUniqueBuyers5m > 0) {
        const geckoRes = await this.gecko.getUniqueBuyers5m(tick.pool);
        buyers5m = geckoRes.buyers5m;
        if (buyers5m === null) {
          this.logEvent(
            profile.id,
            profile.name,
            fresh,
            tick,
            metrics.change1mPct,
            "REJECTED",
            "UNIQUE_BUYERS_UNAVAILABLE"
          );
          continue;
        }
        if (buyers5m < profile.minUniqueBuyers5m) {
          this.logEvent(
            profile.id,
            profile.name,
            fresh,
            tick,
            metrics.change1mPct,
            "REJECTED",
            `LOW_UNIQUE_BUYERS (${buyers5m} < ${profile.minUniqueBuyers5m})`
          );
          continue;
        }
      }

      // 6. Tier C: Jupiter Buy Quote (reject fallback estimates so Shadow PnL stays accurate)
      const buyQuote = await this.jupiter.quoteBuySolToToken({
        outputMint: fresh.mint,
        solAmount: profile.tradeSizeSol,
        tokenDecimals: fresh.decimals,
        fallbackPriceInQuote: tick.priceInQuote,
        liquidityUsd: fresh.liquidityUsd,
        slippageBps: Math.round(profile.maxSlippagePct * 100),
      });

      if (buyQuote.isFallbackEstimate) {
        this.logEvent(
          profile.id,
          profile.name,
          fresh,
          tick,
          metrics.change1mPct,
          "REJECTED",
          "JUPITER_QUOTE_UNAVAILABLE"
        );
        continue;
      }

      if (buyQuote.priceImpactPct > profile.maxSlippagePct) {
        this.logEvent(
          profile.id,
          profile.name,
          fresh,
          tick,
          metrics.change1mPct,
          "REJECTED",
          `SLIPPAGE_TOO_HIGH (${buyQuote.priceImpactPct.toFixed(2)}% > ${profile.maxSlippagePct}%)`
        );
        continue;
      }

      // 7. Transactional Shadow Entry
      const res = await this.shadow.openShadowTrade({
        profile,
        token: fresh,
        tick,
        buyQuote,
        change1mPct: Number(metrics.change1mPct.toFixed(2)),
        uniqueBuyers5m: buyers5m,
      });

      if (res.opened) {
        this.logEvent(
          profile.id,
          profile.name,
          fresh,
          tick,
          metrics.change1mPct,
          "TRIGGERED",
          `SHADOW_OPENED (slip ${buyQuote.priceImpactPct.toFixed(2)}%)`
        );
      } else {
        this.logEvent(profile.id, profile.name, fresh, tick, metrics.change1mPct, "REJECTED", res.reason);
      }
    }
  }

  private logEvent(
    profileId: string,
    profileName: string,
    token: { mint: string; symbol: string; liquidityUsd: number; poolAgeDays: number },
    tick: PriceTick,
    change1mPct: number,
    decision: "TRIGGERED" | "REJECTED",
    reason: string
  ): void {
    const ev: TriggerEvent = {
      id: crypto.randomUUID(),
      profileId,
      profileName,
      mint: token.mint,
      symbol: token.symbol,
      change1mPct: Number(change1mPct.toFixed(2)),
      priceUsd: tick.priceUsd,
      priceInQuote: tick.priceInQuote,
      liquidityUsd: token.liquidityUsd,
      poolAgeDays: token.poolAgeDays,
      decision,
      reason,
      ts: tick.recvTs,
    };
    this.db.insertTriggerEvent(ev);
    this.callbacks.onTriggerEvent?.(ev);
  }
}
