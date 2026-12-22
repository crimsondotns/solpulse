import { Bot } from "grammy";
import type { SniperDatabase } from "../db/database.js";
import type { ShadowEngine } from "../shadow/shadow-engine.js";
import type { FeedHealth, ShadowFill, ShadowTrade } from "../types.js";

export class TelegramNotifier {
  private bot: Bot | null = null;
  private readonly queue: string[] = [];
  private drainTimer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly token: string,
    private readonly chatId: string,
    private readonly db: SniperDatabase,
    private readonly shadow: ShadowEngine,
    private readonly getFeedHealth: () => FeedHealth,
    private readonly getUniverseCount: () => number
  ) {}

  isConfigured(): boolean {
    return Boolean(this.token && this.chatId);
  }

  private isAuthorizedChat(incomingChatId: number | string | undefined): boolean {
    if (!this.chatId) return false;
    return String(incomingChatId ?? "") === String(this.chatId);
  }

  start(): void {
    if (!this.token) return;
    this.bot = new Bot(this.token);

    this.bot.command("status", async (ctx) => {
      if (!this.isAuthorizedChat(ctx.chat?.id)) return;
      const health = this.getFeedHealth();
      const open = this.db.listOpenTrades().filter((t) => !t.isSimulated);
      const analytics = this.shadow.getProfileAnalytics();
      const totalPnl = analytics.reduce((acc, a) => acc + a.totalPnlSol, 0);

      const text = [
        "📡 Solana Sniper — Shadow Mode Status",
        `• Feed: ${health.status.toUpperCase()} (${health.ticksPerMin} ticks/min)`,
        `• Universe: ${this.getUniverseCount()} tokens`,
        `• Open Shadow Trades: ${open.length}`,
        `• Net Shadow PnL: ${totalPnl >= 0 ? "+" : ""}${totalPnl.toFixed(4)} SOL`,
      ].join("\n");
      await ctx.reply(text);
    });

    this.bot.command("profiles", async (ctx) => {
      if (!this.isAuthorizedChat(ctx.chat?.id)) return;
      const profiles = this.db.listProfiles();
      if (profiles.length === 0) {
        await ctx.reply("No client profiles configured.");
        return;
      }
      const lines = profiles.map(
        (p) =>
          `• ${p.name} [${p.enabled ? "ACTIVE" : "PAUSED"}] — Liq >= $${Math.round(p.minLiquidityUsd / 1000)}K | Age >= ${p.minPoolAgeDays}d | 1m >= +${p.minChange1mPct}% | Size ${p.tradeSizeSol} SOL`
      );
      await ctx.reply(lines.join("\n"));
    });

    this.bot.catch((err) => {
      console.error("[Telegram] Bot error:", err.message);
    });

    this.running = true;
    void this.bot.start().catch((err) => {
      console.error("[Telegram] Failed to start polling:", err instanceof Error ? err.message : String(err));
    });

    this.drainTimer = setInterval(() => {
      void this.drainOne();
    }, 1100);
  }

  stop(): void {
    this.running = false;
    if (this.drainTimer) {
      clearInterval(this.drainTimer);
      this.drainTimer = null;
    }
    if (this.bot) {
      void this.bot.stop();
      this.bot = null;
    }
  }

  notifyTradeOpened(trade: ShadowTrade): void {
    if (!this.isConfigured()) return;
    if (this.getFeedHealth().status !== "healthy" && !trade.isSimulated) return;

    const msg = [
      `🟢 SHADOW ENTRY — ${trade.symbol}${trade.isSimulated ? " (SIMULATED)" : ""}`,
      `• Profile: ${trade.profileName}`,
      `• 1m Change: +${trade.triggerChange1mPct.toFixed(2)}%`,
      `• Entry: $${trade.entryPriceUsd.toPrecision(5)} | Size: ${trade.sizeSol} SOL`,
      `• Est. Slippage: ${trade.entrySlippagePct.toFixed(2)}%${trade.entryIsFallbackQuote ? " (est)" : " (Jupiter)"}`,
      `• Mint: ${trade.mint}`,
      `(Paper trade only — no real swap executed.)`,
    ].join("\n");
    this.enqueue(msg);
  }

  notifyTradeExit(trade: ShadowTrade, fill: ShadowFill): void {
    if (!this.isConfigured()) return;
    const icon = trade.pnlSol >= 0 ? "✅" : "🛑";
    const msg = [
      `${icon} SHADOW ${fill.kind} — ${trade.symbol}`,
      `• Profile: ${trade.profileName}`,
      `• Fill: ${(fill.ratioSold * 100).toFixed(0)}% sold @ $${fill.priceUsd.toPrecision(5)}`,
      `• Realized SOL: ${trade.realizedSol.toFixed(4)} SOL`,
      `• PnL: ${trade.pnlSol >= 0 ? "+" : ""}${trade.pnlSol.toFixed(4)} SOL (${trade.pnlPct >= 0 ? "+" : ""}${trade.pnlPct.toFixed(2)}%)`,
    ].join("\n");
    this.enqueue(msg);
  }

  private enqueue(text: string): void {
    if (this.queue.length >= 50) this.queue.shift();
    this.queue.push(text);
  }

  private async drainOne(): Promise<void> {
    if (!this.running || !this.bot || !this.chatId || this.queue.length === 0) return;
    const text = this.queue.shift();
    if (!text) return;
    try {
      await this.bot.api.sendMessage(this.chatId, text);
    } catch (err) {
      console.error("[Telegram] Send failed:", err instanceof Error ? err.message : String(err));
    }
  }
}
