import { createServer, SseHub } from "./api/server.js";
import { loadConfig } from "./config.js";
import { SniperDatabase } from "./db/database.js";
import { DexScreenerPollFeed } from "./feeds/dexscreener.poll.js";
import { RpcWsFeed } from "./feeds/rpc-ws.feed.js";
import { TelegramNotifier } from "./notify/telegram.js";
import { RuleEngine } from "./rules/rule-engine.js";
import { ShadowEngine } from "./shadow/shadow-engine.js";
import { GeckoTerminalClient } from "./sources/geckoterminal.js";
import { JupiterQuoteClient } from "./sources/jupiter.js";
import { SolanaRpcClient } from "./sources/solana-rpc.js";
import { UniverseManager } from "./universe/universe.js";
import { RollingWindowEngine } from "./window/rolling-window.js";

async function main() {
  const config = loadConfig();
  const db = new SniperDatabase(config.dbPath);
  const sseHub = new SseHub();

  const rpc = new SolanaRpcClient(config.solanaRpcUrl);
  const gecko = new GeckoTerminalClient();
  const jupiter = new JupiterQuoteClient(config.jupiterQuoteUrl, config.jupiterApiKey);
  const rolling = new RollingWindowEngine();

  const primaryFeed = new DexScreenerPollFeed(config.pollIntervalMs);
  const wsFeed = config.solanaRpcWsUrl ? new RpcWsFeed(config.solanaRpcWsUrl) : null;

  const universe = new UniverseManager(db, rpc, config.universeRefreshMs, (mints) => {
    primaryFeed.setMints(mints);
    wsFeed?.setMints(mints);
  });

  let telegram!: TelegramNotifier;

  const shadow = new ShadowEngine(
    db,
    jupiter,
    config.latencyPenaltyBps,
    (mint) => rolling.getLatestTick(mint),
    (mint) => universe.getToken(mint),
    {
      onTradeOpened: (trade) => {
        sseHub.broadcast("trade", trade);
        telegram?.notifyTradeOpened(trade);
      },
      onTradeUpdated: (trade, fill) => {
        sseHub.broadcast("trade", trade);
        telegram?.notifyTradeExit(trade, fill);
      },
      onTradeClosed: (trade, fill) => {
        sseHub.broadcast("trade", trade);
        telegram?.notifyTradeExit(trade, fill);
      },
    }
  );

  telegram = new TelegramNotifier(
    config.telegramBotToken,
    config.telegramChatId,
    db,
    shadow,
    () => primaryFeed.getHealth(),
    () => universe.listTokens().length
  );

  const ruleEngine = new RuleEngine(
    db,
    universe,
    rolling,
    gecko,
    jupiter,
    shadow,
    () => primaryFeed.getHealth(),
    {
      onTriggerEvent: (ev) => {
        sseHub.broadcast("event", ev);
      },
    }
  );

  primaryFeed.onRateLimit((mints, untilMs) => {
    for (const mint of mints) {
      rolling.markUnreliable(mint, untilMs);
      universe.markUnreliable(mint, untilMs);
    }
    sseHub.broadcast("health", primaryFeed.getHealth());
  });

  primaryFeed.onTick((tick) => {
    if (config.recordTicks) {
      db.recordTick(tick);
    }

    // Never block exit checks on rolling-window warmup or pool switches
    void shadow.onPriceTick(tick).catch((err) => {
      console.error("[ShadowEngine] Tick error:", err);
    });

    const metrics = rolling.ingest(tick);
    if (!metrics) return;

    const token = universe.getToken(tick.mint);
    sseHub.broadcast("tick", {
      mint: tick.mint,
      symbol: token?.symbol ?? tick.mint.slice(0, 6),
      priceUsd: tick.priceUsd,
      priceInQuote: tick.priceInQuote,
      change1mPct: metrics.change1mPct !== null ? Number(metrics.change1mPct.toFixed(2)) : null,
      warmedUp: metrics.warmedUp,
      unreliable: metrics.unreliable,
      lastTickTs: tick.recvTs,
    });

    void ruleEngine.evaluateTick(tick, metrics).catch((err) => {
      console.error("[RuleEngine] Eval error:", err);
    });
  });

  const initialMints = universe.getTrackedMints();
  primaryFeed.setMints(initialMints);
  wsFeed?.setMints(initialMints);

  universe.start();
  primaryFeed.start();
  wsFeed?.start();
  shadow.startScheduler();
  telegram.start();

  const healthInterval = setInterval(() => {
    sseHub.broadcast("health", primaryFeed.getHealth());
  }, 5000);

  const server = await createServer(
    {
      config,
      db,
      universe,
      rolling,
      shadow,
      jupiter,
      primaryFeed,
      wsFeed,
      telegram,
    },
    sseHub
  );

  await server.listen({ port: config.port, host: config.host });
  console.log(`[Solana Sniper — Shadow Mode] Running at http://${config.host}:${config.port}`);

  const shutdown = async () => {
    clearInterval(healthInterval);
    primaryFeed.stop();
    wsFeed?.stop();
    universe.stop();
    shadow.stopScheduler();
    telegram.stop();
    await server.close();
    db.close();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

main().catch((err) => {
  console.error("Fatal startup error:", err);
  process.exit(1);
});
