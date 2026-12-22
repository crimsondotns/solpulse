import type { FeedHealth, PriceTick } from "../types.js";

export type TickHandler = (tick: PriceTick) => void;
export type RateLimitHandler = (mints: string[], unreliableUntilMs: number) => void;

/**
 * Modular DataFeed interface.
 * Phase 1 uses DexScreenerPollFeed (+ optional RpcWsFeed).
 * Phase 2 can drop in YellowstoneFeed implementing this exact interface
 * without touching the rolling window, rule engine, shadow engine, or UI.
 */
export interface DataFeed {
  readonly name: string;
  start(): void;
  stop(): void;
  setMints(mints: string[]): void;
  onTick(handler: TickHandler): void;
  onRateLimit?(handler: RateLimitHandler): void;
  getHealth(): FeedHealth;
}
