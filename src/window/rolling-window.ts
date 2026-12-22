import type { PriceTick } from "../types.js";

export interface WindowMetrics {
  mint: string;
  pool: string;
  source: string;
  currentPriceInQuote: number;
  currentPriceUsd: number;
  change1mPct: number | null;
  change1mUsdPct: number | null;
  prevChange1mPct: number | null;
  lookbackAgeMs: number | null;
  warmedUp: boolean;
  unreliable: boolean;
  lastTickTs: number;
}

interface TokenWindowState {
  pinnedSource: string;
  pinnedPool: string;
  warmupUntilTs: number;
  unreliableUntilTs: number;
  ticks: PriceTick[];
  lastChange1mPct: number | null;
  prevChange1mPct: number | null;
  lastChange1mUsdPct: number | null;
  lastLookbackAgeMs: number | null;
  lastTickTs: number;
}

const LOOKBACK_MIN_MS = 55_000;
const LOOKBACK_TARGET_MS = 60_000;
const LOOKBACK_MAX_MS = 65_000;
const WARMUP_MS = 60_000;
const MAX_GAP_MS = 35_000;
const RETENTION_MS = 120_000;

export class RollingWindowEngine {
  private readonly states = new Map<string, TokenWindowState>();

  markUnreliable(mint: string, untilMs: number): void {
    const state = this.states.get(mint);
    if (!state) return;
    state.unreliableUntilTs = Math.max(state.unreliableUntilTs, untilMs);
    state.warmupUntilTs = Math.max(state.warmupUntilTs, untilMs + WARMUP_MS);
    state.lastChange1mPct = null;
    state.prevChange1mPct = null;
  }

  /**
   * Ingest a PriceTick and return updated WindowMetrics.
   * - Different source for the same mint is ignored (1 source pinned).
   * - If the primary pool changes within the same source, switches to the new pool
   *   and resets ticks + 60s warmup so cross-pool jumps never trigger false spikes
   *   and open trades never stall.
   */
  ingest(tick: PriceTick): WindowMetrics | null {
    if (!Number.isFinite(tick.priceInQuote) || tick.priceInQuote <= 0) return null;
    if (!Number.isFinite(tick.priceUsd) || tick.priceUsd <= 0) return null;

    let state = this.states.get(tick.mint);
    if (!state) {
      state = {
        pinnedSource: tick.source,
        pinnedPool: tick.pool,
        warmupUntilTs: tick.recvTs + WARMUP_MS,
        unreliableUntilTs: 0,
        ticks: [],
        lastChange1mPct: null,
        prevChange1mPct: null,
        lastChange1mUsdPct: null,
        lastLookbackAgeMs: null,
        lastTickTs: tick.recvTs,
      };
      this.states.set(tick.mint, state);
    }

    if (tick.source !== state.pinnedSource) {
      return null;
    }

    if (tick.pool !== state.pinnedPool) {
      // Primary pool changed: switch cleanly and restart warmup so exits never stall
      state.pinnedPool = tick.pool;
      state.ticks = [];
      state.warmupUntilTs = tick.recvTs + WARMUP_MS;
      state.lastChange1mPct = null;
      state.prevChange1mPct = null;
      state.lastChange1mUsdPct = null;
      state.lastLookbackAgeMs = null;
    }

    if (state.ticks.length > 0 && tick.recvTs - state.lastTickTs > MAX_GAP_MS) {
      state.warmupUntilTs = tick.recvTs + WARMUP_MS;
      state.lastChange1mPct = null;
      state.prevChange1mPct = null;
    }

    state.ticks.push(tick);
    state.lastTickTs = tick.recvTs;

    const pruneBefore = tick.recvTs - RETENTION_MS;
    while (state.ticks.length > 0 && state.ticks[0]!.recvTs < pruneBefore) {
      state.ticks.shift();
    }

    const unreliable = tick.recvTs < state.unreliableUntilTs;
    const warmedUp = tick.recvTs >= state.warmupUntilTs && !unreliable;

    let bestRef: PriceTick | null = null;
    let bestDist = Infinity;
    for (let i = state.ticks.length - 2; i >= 0; i--) {
      const candidate = state.ticks[i]!;
      const ageMs = tick.recvTs - candidate.recvTs;
      if (ageMs < LOOKBACK_MIN_MS) continue;
      if (ageMs > LOOKBACK_MAX_MS) break;
      const dist = Math.abs(ageMs - LOOKBACK_TARGET_MS);
      if (dist < bestDist) {
        bestDist = dist;
        bestRef = candidate;
      }
    }

    let change1mPct: number | null = null;
    let change1mUsdPct: number | null = null;
    let lookbackAgeMs: number | null = null;

    if (warmedUp && bestRef && bestRef.priceInQuote > 0) {
      change1mPct = ((tick.priceInQuote - bestRef.priceInQuote) / bestRef.priceInQuote) * 100;
      change1mUsdPct =
        bestRef.priceUsd > 0 ? ((tick.priceUsd - bestRef.priceUsd) / bestRef.priceUsd) * 100 : null;
      lookbackAgeMs = tick.recvTs - bestRef.recvTs;
    }

    state.prevChange1mPct = state.lastChange1mPct;
    state.lastChange1mPct = change1mPct;
    state.lastChange1mUsdPct = change1mUsdPct;
    state.lastLookbackAgeMs = lookbackAgeMs;

    return {
      mint: tick.mint,
      pool: state.pinnedPool,
      source: state.pinnedSource,
      currentPriceInQuote: tick.priceInQuote,
      currentPriceUsd: tick.priceUsd,
      change1mPct,
      change1mUsdPct,
      prevChange1mPct: state.prevChange1mPct,
      lookbackAgeMs,
      warmedUp,
      unreliable,
      lastTickTs: tick.recvTs,
    };
  }

  isConfirmedSpike(mint: string, thresholdPct: number): boolean {
    const state = this.states.get(mint);
    if (!state) return false;
    if (state.lastChange1mPct === null || state.prevChange1mPct === null) return false;
    return state.lastChange1mPct >= thresholdPct && state.prevChange1mPct >= thresholdPct;
  }

  getLatestTick(mint: string): PriceTick | null {
    const state = this.states.get(mint);
    if (!state || state.ticks.length === 0) return null;
    return state.ticks[state.ticks.length - 1]!;
  }

  getMetrics(mint: string): WindowMetrics | null {
    const state = this.states.get(mint);
    if (!state || state.ticks.length === 0) return null;
    const latest = state.ticks[state.ticks.length - 1]!;
    const now = Date.now();
    const unreliable = now < state.unreliableUntilTs;
    const warmedUp = latest.recvTs >= state.warmupUntilTs && !unreliable;
    return {
      mint,
      pool: state.pinnedPool,
      source: state.pinnedSource,
      currentPriceInQuote: latest.priceInQuote,
      currentPriceUsd: latest.priceUsd,
      change1mPct: state.lastChange1mPct,
      change1mUsdPct: state.lastChange1mUsdPct,
      prevChange1mPct: state.prevChange1mPct,
      lookbackAgeMs: state.lastLookbackAgeMs,
      warmedUp,
      unreliable,
      lastTickTs: state.lastTickTs,
    };
  }
}
