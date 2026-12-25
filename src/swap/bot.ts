import { readChart } from "./chart.js";
import { USDC, USDC_DECIMALS, type Market, type PoolInfo } from "./market.js";
import { H4, isBreakout, solUptrend, trailingExit, type Candle } from "./strategy.js";
import type { Position, SwapStore } from "./store.js";

export interface SwapSettings {
  startUsd: number;
  positionPct: number; // of equity per entry
  maxPositions: number;
  minLiquidityUsd: number;
  maxRoundTripPct: number; // buy then sell immediately
  latencyBps: number; // paper penalty for the price moving before a swap lands
  networkFeeUsd: number; // per swap
  dailyHaltPct: number; // stop new entries for the UTC day
  totalHaltPct: number; // stop new entries until resumed by hand
  enforceHalts: boolean; // false in paper: log the halt but keep measuring the backtested rules
  rugLiquidityDropPct: number; // sell at once if the pool loses this much since entry
  rugLossPct: number; // sell at once if a real sell quote is this far under cost
  noRouteStrikes: number; // checks in a row with no sell route before booking a total loss
}

export const DEFAULT_SETTINGS: SwapSettings = {
  startUsd: 1000,
  positionPct: 10,
  maxPositions: 10,
  minLiquidityUsd: 200_000,
  maxRoundTripPct: 2,
  latencyBps: 35,
  networkFeeUsd: 0.05,
  dailyHaltPct: 3,
  totalHaltPct: 15,
  enforceHalts: false,
  rugLiquidityDropPct: 40,
  rugLossPct: 40,
  noRouteStrikes: 6,
};

/** A breakout older than this (e.g. after downtime) is not chased. */
const ENTRY_WINDOW_SEC = 3600;
const GUARD_EVERY_MS = 2 * 60_000;

const usdcRaw = (usd: number) => BigInt(Math.floor(usd * 10 ** USDC_DECIMALS));
const usdcNum = (raw: bigint) => Number(raw) / 10 ** USDC_DECIMALS;
const tokensNum = (p: Position) => Number(p.tokensRaw) / 10 ** p.decimals;

export class SwapBot {
  private guardedAt = 0;

  constructor(
    private readonly market: Market,
    private readonly store: SwapStore,
    private readonly coins: Record<string, string>,
    private readonly settings: SwapSettings = DEFAULT_SETTINGS,
    private readonly log: (line: string) => void = console.log
  ) {}

  private openPositions(): Position[] {
    return this.store.positions().filter((p) => p.closedAt === null);
  }

  private cash(): number {
    return this.store.positions().reduce((a, p) => a - p.costUsd + (p.proceedsUsd ?? 0), this.settings.startUsd);
  }

  equity(): number {
    return this.openPositions().reduce((a, p) => a + tokensNum(p) * p.markPrice, this.cash());
  }

  /** One pass: manage open positions, then look for entries, then record equity. */
  async cycle(now = Math.floor(Date.now() / 1000)): Promise<void> {
    // Rug guard first: it runs every cycle and does not wait for a 4h close.
    await this.guard(now);
    for (const p of this.openPositions()) {
      await this.guardIfDue(now);
      const candles = await this.market.candles(p.mint, p.pool);
      if (!candles?.length) {
        this.log(`[swap] ${p.symbol}: no chart data, keeping position and retrying`);
        continue;
      }
      await this.maybeExit(p, candles, now);
    }

    const sol = await this.market.solDailyCloses();
    if (!sol?.length) {
      this.log("[swap] no SOL data: no new entries this cycle");
      return;
    }
    const up = solUptrend(sol);
    const halt = this.haltReason(now);
    if (up && !(halt && this.settings.enforceHalts)) {
      const pools = await this.market.pools(Object.values(this.coins));
      for (const [symbol, mint] of Object.entries(this.coins)) {
        // A full chart scan takes minutes: don't leave open positions unwatched.
        await this.guardIfDue(now);
        const pool = pools.get(mint);
        if (pool) await this.maybeEnter(symbol, mint, pool, now);
      }
    }

    const equityUsd = this.equity();
    this.store.snapshot({ ts: now, equityUsd, solClose: sol[sol.length - 1], solUp: up ? 1 : 0 });
    const note = halt ? ` · ${this.settings.enforceHalts ? "entries halted" : "live limit hit"}: ${halt}` : "";
    this.log(`[swap] equity $${equityUsd.toFixed(2)} · open ${this.openPositions().length} · SOL ${up ? "up" : "down (waiting in USDC)"}${note}`);
  }

  private haltReason(now: number): string | null {
    const equity = this.equity();
    if (this.store.get("halted")) return this.store.get("halted");
    const base = Number(this.store.get("haltBase") ?? this.settings.startUsd);
    if (equity <= base * (1 - this.settings.totalHaltPct / 100)) {
      const reason = `down ${this.settings.totalHaltPct}% in total`;
      this.store.set("halted", reason);
      return reason;
    }
    const day = String(Math.floor(now / 86_400));
    if (this.store.get("day") !== day) {
      this.store.set("day", day);
      this.store.set("dayStart", String(equity));
    }
    return equity <= Number(this.store.get("dayStart")) * (1 - this.settings.dailyHaltPct / 100)
      ? `down ${this.settings.dailyHaltPct}% today`
      : null;
  }

  private async maybeExit(p: Position, candles: Candle[], now: number): Promise<void> {
    if (!trailingExit(candles, p.entryPrice, p.openedAt)) return;
    const out = await this.market.quote(p.mint, USDC, BigInt(p.tokensRaw));
    if (!out) {
      this.log(`[swap] ${p.symbol}: stop hit but no sell quote, retrying next cycle`);
      return;
    }
    this.sell(p, usdcNum(out), now, "TRAILING_STOP");
  }

  private async guardIfDue(now: number): Promise<void> {
    if (Date.now() - this.guardedAt > GUARD_EVERY_MS) await this.guard(now);
  }

  private async guard(now: number): Promise<void> {
    this.guardedAt = Date.now();
    for (const p of this.openPositions()) await this.rugCheck(p, now);
  }

  /** Marks the position at a real sell quote and gets out if it looks rugged. */
  private async rugCheck(p: Position, now: number): Promise<void> {
    const out = await this.market.quote(p.mint, USDC, BigInt(p.tokensRaw));
    const key = `noroute:${p.id}`;
    if (out === null) {
      this.log(`[swap] WARNING ${p.symbol}: cannot get a sell quote`);
      return;
    }
    if (out === 0n) {
      // Jupiter answered and found no way to sell: worth nothing until it does.
      const strikes = Number(this.store.get(key) ?? 0) + 1;
      this.store.set(key, String(strikes));
      this.store.mark(p.id, 0);
      this.log(`[swap] WARNING ${p.symbol}: no sell route (${strikes}/${this.settings.noRouteStrikes})`);
      if (strikes >= this.settings.noRouteStrikes) this.sell(p, 0, now, "RUG_NO_ROUTE");
      return;
    }
    this.store.set(key, "0");
    const value = usdcNum(out);
    this.store.mark(p.id, value / tokensNum(p));
    const liquidity = await this.market.liquidity(p.pool);
    const drained = liquidity !== null && liquidity < p.entryLiquidityUsd * (1 - this.settings.rugLiquidityDropPct / 100);
    const crashed = value < p.costUsd * (1 - this.settings.rugLossPct / 100);
    if (drained || crashed) this.sell(p, value, now, drained ? "RUG_LIQUIDITY" : "RUG_CRASH");
  }

  private sell(p: Position, quotedUsd: number, now: number, reason: string): void {
    const proceeds = quotedUsd > 0 ? quotedUsd * (1 - this.settings.latencyBps / 10_000) - this.settings.networkFeeUsd : 0;
    this.store.close(p.id, now, proceeds, reason);
    this.log(`[swap] SELL ${p.symbol} $${proceeds.toFixed(2)} (${((proceeds / p.costUsd - 1) * 100).toFixed(1)}%) ${reason}`);
  }

  private async maybeEnter(symbol: string, mint: string, pool: PoolInfo, now: number): Promise<void> {
    const all = this.store.positions();
    const open = all.filter((p) => p.closedAt === null);
    if (open.length >= this.settings.maxPositions || open.some((p) => p.mint === mint)) return;
    if (pool.liquidityUsd < this.settings.minLiquidityUsd) return;

    const candles = await this.market.candles(mint, pool.pool);
    const last = candles?.[candles.length - 1];
    if (!candles || !last || now - (last.t + H4) > ENTRY_WINDOW_SEC || !isBreakout(candles)) return;
    // Don't re-buy on the same candle that was just traded.
    if (all.some((p) => p.mint === mint && (p.closedAt ?? p.openedAt) >= last.t + H4)) return;

    const size = Math.min((this.equity() * this.settings.positionPct) / 100, this.cash() - this.settings.networkFeeUsd);
    if (size < this.settings.startUsd * 0.02) return;
    if (!(await this.market.authoritiesRevoked(mint))) return this.log(`[swap] skip ${symbol}: mint/freeze authority not confirmed revoked`);
    const decimals = await this.market.decimals(mint);
    const tokens = decimals === null ? null : await this.market.quote(USDC, mint, usdcRaw(size));
    const back = tokens ? await this.market.quote(mint, USDC, tokens) : null;
    if (decimals === null || !tokens || !back) return this.log(`[swap] skip ${symbol}: no two-way Jupiter quote`);
    const roundTripPct = (1 - usdcNum(back) / size) * 100;
    if (roundTripPct > this.settings.maxRoundTripPct) return this.log(`[swap] skip ${symbol}: round trip costs ${roundTripPct.toFixed(2)}%`);

    const tokensRaw = (tokens * BigInt(10_000 - this.settings.latencyBps)) / 10_000n;
    const costUsd = size + this.settings.networkFeeUsd;
    const entryPrice = size / (Number(tokensRaw) / 10 ** decimals);
    const legCostPct = roundTripPct / 2 + this.settings.latencyBps / 100 + (this.settings.networkFeeUsd / size) * 100;
    const chart = readChart(candles);
    this.store.open({ mint, symbol, pool: pool.pool, openedAt: now, costUsd, tokensRaw: tokensRaw.toString(), decimals, entryPrice, legCostPct, markPrice: entryPrice, entryLiquidityUsd: pool.liquidityUsd, chart });
    this.log(`[swap] BUY ${symbol} $${size.toFixed(2)} at $${entryPrice.toPrecision(4)} (cost ${legCostPct.toFixed(2)}% per swap) · ${chart}`);
  }

  resume(): void {
    this.store.set("halted", "");
    this.store.set("haltBase", String(this.equity()));
  }
}
