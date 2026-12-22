import cors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyInstance } from "fastify";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AppConfig } from "../config.js";
import type { SniperDatabase } from "../db/database.js";
import type { DataFeed } from "../feeds/types.js";
import type { TelegramNotifier } from "../notify/telegram.js";
import type { ShadowEngine } from "../shadow/shadow-engine.js";
import type { JupiterQuoteClient } from "../sources/jupiter.js";
import {
  ClientProfileInputSchema,
  type FeedHealth,
  type LiveTokenSnapshot,
  type PriceTick,
} from "../types.js";
import type { UniverseManager } from "../universe/universe.js";
import type { RollingWindowEngine } from "../window/rolling-window.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface ServerDeps {
  config: AppConfig;
  db: SniperDatabase;
  universe: UniverseManager;
  rolling: RollingWindowEngine;
  shadow: ShadowEngine;
  jupiter: JupiterQuoteClient;
  primaryFeed: DataFeed;
  wsFeed: DataFeed | null;
  telegram: TelegramNotifier;
}

export class SseHub {
  private readonly clients = new Set<{ write: (chunk: string) => void }>();

  add(client: { write: (chunk: string) => void }): void {
    this.clients.add(client);
  }

  remove(client: { write: (chunk: string) => void }): void {
    this.clients.delete(client);
  }

  broadcast(event: string, data: unknown): void {
    if (this.clients.size === 0) return;
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const c of this.clients) {
      try {
        c.write(payload);
      } catch {
        this.clients.delete(c);
      }
    }
  }
}

export async function createServer(deps: ServerDeps, sseHub: SseHub): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });
  await app.register(cors, {
    origin: [
      `http://127.0.0.1:${deps.config.port}`,
      `http://localhost:${deps.config.port}`,
      "http://localhost:5173",
      "http://127.0.0.1:5173",
    ],
  });

  const buildUniverseSnapshots = (): LiveTokenSnapshot[] => {
    const now = Date.now();
    return deps.universe.listTokens().map((t) => {
      const m = deps.rolling.getMetrics(t.mint);
      return {
        mint: t.mint,
        symbol: t.symbol,
        name: t.name,
        primaryPool: t.primaryPool,
        quoteSymbol: t.quoteSymbol,
        liquidityUsd: t.liquidityUsd,
        marketCapUsd: t.marketCapUsd,
        poolAgeDays: t.poolAgeDays,
        priceUsd: m?.currentPriceUsd ?? t.priceUsd ?? 0,
        priceInQuote: m?.currentPriceInQuote ?? t.priceInQuote ?? 0,
        change1mPct: m?.change1mPct !== null && m?.change1mPct !== undefined ? Number(m.change1mPct.toFixed(2)) : null,
        change1mUsdPct:
          m?.change1mUsdPct !== null && m?.change1mUsdPct !== undefined ? Number(m.change1mUsdPct.toFixed(2)) : null,
        warmedUp: m?.warmedUp ?? false,
        unreliable: Boolean(m?.unreliable || (t.unreliableUntil && now < t.unreliableUntil)),
        mintAuthorityRevoked: t.mintAuthorityRevoked,
        freezeAuthorityRevoked: t.freezeAuthorityRevoked,
        lastTickTs: m?.lastTickTs ?? t.lastUpdatedAt ?? null,
        imageUrl: t.imageUrl ?? null,
        pairUrl: t.pairUrl ?? `https://dexscreener.com/solana/${t.mint}`,
      };
    });
  };

  // ---- Health & Config Status ----

  app.get("/api/health", async () => {
    const feeds: FeedHealth[] = [deps.primaryFeed.getHealth()];
    if (deps.wsFeed) feeds.push(deps.wsFeed.getHealth());
    return {
      ok: true,
      mode: "SHADOW_MODE",
      uptimeSec: Math.floor(process.uptime()),
      universeCount: deps.universe.listTokens().length,
      openShadowTrades: deps.db.listOpenTrades().length,
      feeds,
      primaryFeed: deps.primaryFeed.getHealth(),
      timestamp: Date.now(),
    };
  });

  app.get("/api/config-status", async () => {
    return {
      mode: "SHADOW_MODE_PAPER_ONLY",
      port: deps.config.port,
      pollIntervalMs: deps.config.pollIntervalMs,
      universeRefreshMs: deps.config.universeRefreshMs,
      latencyPenaltyBps: deps.config.latencyPenaltyBps,
      recordTicks: deps.config.recordTicks,
      integrations: {
        dexscreenerPoll: { configured: true, cost: "$0/mo", status: deps.primaryFeed.getHealth().status },
        geckoterminal: { configured: true, cost: "$0/mo", note: "Tier C on-trigger unique buyers check" },
        jupiterQuote: {
          configured: true,
          hasApiKey: Boolean(deps.config.jupiterApiKey),
          cost: "$0/mo",
          endpoint: deps.config.jupiterQuoteUrl,
        },
        solanaRpcWs: {
          configured: Boolean(deps.config.solanaRpcWsUrl),
          cost: "$0/mo (free tier optional)",
          status: deps.wsFeed ? deps.wsFeed.getHealth().status : "disabled",
        },
        telegramBot: {
          configured: deps.telegram.isConfigured(),
          hasToken: Boolean(deps.config.telegramBotToken),
          hasChatId: Boolean(deps.config.telegramChatId),
          cost: "$0/mo",
        },
      },
    };
  });

  // ---- Universe & Live Feed ----

  app.get("/api/universe", async () => {
    return { tokens: buildUniverseSnapshots() };
  });

  // ---- Profiles CRUD ----

  app.get("/api/profiles", async () => {
    return { profiles: deps.db.listProfiles() };
  });

  app.post("/api/profiles", async (req, reply) => {
    const parsed = ClientProfileInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid profile payload", issues: parsed.error.issues });
    }
    const created = deps.db.createProfile(parsed.data);
    return reply.code(201).send({ profile: created });
  });

  app.put<{ Params: { id: string } }>("/api/profiles/:id", async (req, reply) => {
    const parsed = ClientProfileInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid profile payload", issues: parsed.error.issues });
    }
    const updated = deps.db.updateProfile(req.params.id, parsed.data);
    if (!updated) {
      return reply.code(404).send({ error: "Profile not found" });
    }
    return { profile: updated };
  });

  app.delete<{ Params: { id: string } }>("/api/profiles/:id", async (req, reply) => {
    const deleted = deps.db.deleteProfile(req.params.id);
    if (!deleted) {
      return reply.code(404).send({ error: "Profile not found" });
    }
    return { ok: true };
  });

  // ---- Shadow Trades, Analytics, Events ----

  app.get("/api/trades", async () => {
    const trades = deps.db.listTrades(100).map((trade) => {
      const meta = deps.universe.getToken(trade.mint);
      return {
        ...trade,
        imageUrl: meta?.imageUrl ?? null,
        pairUrl: meta?.pairUrl ?? `https://dexscreener.com/solana/${trade.mint}`,
      };
    });
    return { trades };
  });

  app.post<{ Params: { id: string } }>("/api/trades/:id/close", async (req, reply) => {
    const updated = await deps.shadow.manualCloseTrade(req.params.id);
    if (!updated) {
      return reply.code(404).send({ error: "Trade not found" });
    }
    sseHub.broadcast("trade", updated);
    return { trade: updated };
  });

  app.get("/api/analytics", async () => {
    return { analytics: deps.shadow.getProfileAnalytics() };
  });

  app.get("/api/events", async () => {
    return { events: deps.db.listTriggerEvents(60) };
  });

  // ---- Simulate Trigger (Instant UI & Shadow Engine Verification) ----

  app.post<{ Body?: { profileId?: string; mint?: string } }>("/api/simulate", async (req, reply) => {
    const body = req.body ?? {};
    const profiles = deps.db.listProfiles();
    const profile =
      (body.profileId ? profiles.find((p) => p.id === body.profileId) : profiles.find((p) => p.enabled) ?? profiles[0]) ??
      null;
    if (!profile) {
      return reply.code(400).send({ error: "No profile available to simulate" });
    }

    const tokens = deps.universe.listTokens();
    const token =
      (body.mint ? tokens.find((t) => t.mint === body.mint) : tokens[0]) ?? {
        mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
        symbol: "BONK",
        name: "Bonk",
        primaryPool: "sim-bonk-pool",
        quoteMint: "So11111111111111111111111111111111111111112",
        quoteSymbol: "SOL",
        liquidityUsd: 2_500_000,
        marketCapUsd: 1_200_000_000,
        fdvUsd: 1_200_000_000,
        volume24hUsd: 45_000_000,
        poolCreatedAt: Date.now() - 400 * 86_400_000,
        poolAgeDays: 400,
        decimals: 5,
        mintAuthorityRevoked: true,
        freezeAuthorityRevoked: true,
        authorityCheckedAt: Date.now(),
        lastUpdatedAt: Date.now(),
        unreliableUntil: null,
        priceUsd: 0.000025,
        priceInQuote: 0.00000016,
      };

    const now = Date.now();
    const latest = deps.rolling.getLatestTick(token.mint);
    const tick: PriceTick = latest ?? {
      mint: token.mint,
      pool: token.primaryPool,
      priceUsd: token.priceUsd ?? 0.000025,
      priceInQuote: token.priceInQuote ?? 0.00000016,
      quoteMint: token.quoteMint,
      recvTs: now,
      source: "simulator",
    };

    const buyQuote = await deps.jupiter.quoteBuySolToToken({
      outputMint: token.mint,
      solAmount: profile.tradeSizeSol,
      tokenDecimals: token.decimals,
      fallbackPriceInQuote: tick.priceInQuote,
      liquidityUsd: token.liquidityUsd,
      slippageBps: Math.round(profile.maxSlippagePct * 100),
    });

    // Use a unique timestamp offset if needed so manual simulate tests can run repeatedly
    const simChange = Number((profile.minChange1mPct + 2.4).toFixed(2));
    const opened = await deps.shadow.openShadowTrade({
      profile,
      token,
      tick: { ...tick, recvTs: now },
      buyQuote,
      change1mPct: simChange,
      uniqueBuyers5m: Math.max(profile.minUniqueBuyers5m + 4, 12),
      isSimulated: true,
      nowMs: now,
    });

    const ev = {
      id: crypto.randomUUID(),
      profileId: profile.id,
      profileName: profile.name,
      mint: token.mint,
      symbol: token.symbol,
      change1mPct: simChange,
      priceUsd: tick.priceUsd,
      priceInQuote: tick.priceInQuote,
      liquidityUsd: token.liquidityUsd,
      poolAgeDays: token.poolAgeDays,
      decision: opened.opened ? ("TRIGGERED" as const) : ("REJECTED" as const),
      reason: opened.opened ? "SIMULATED_SHADOW_ENTRY" : opened.reason,
      ts: now,
    };
    deps.db.insertTriggerEvent(ev);
    sseHub.broadcast("event", ev);

    if (!opened.opened) {
      return reply.code(409).send({ ok: false, reason: opened.reason, event: ev });
    }
    return { ok: true, trade: opened.trade, event: ev };
  });

  // ---- Server-Sent Events (Live Stream) ----

  app.get("/api/stream", (req, reply) => {
    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    const client = {
      write: (chunk: string) => {
        reply.raw.write(chunk);
      },
    };
    sseHub.add(client);

    // Send initial snapshot immediately
    client.write(`event: snapshot\ndata: ${JSON.stringify({ tokens: buildUniverseSnapshots(), health: deps.primaryFeed.getHealth() })}\n\n`);

    const ping = setInterval(() => {
      try {
        reply.raw.write(": ping\n\n");
      } catch {
        clearInterval(ping);
        sseHub.remove(client);
      }
    }, 15_000);

    req.raw.on("close", () => {
      clearInterval(ping);
      sseHub.remove(client);
    });
  });

  // ---- Serve Built Frontend (web/dist) ----

  const webDist = path.resolve(__dirname, "../../web/dist");
  if (fs.existsSync(webDist)) {
    await app.register(fastifyStatic, {
      root: webDist,
      prefix: "/",
    });

    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith("/api/")) {
        return reply.code(404).send({ error: "API route not found" });
      }
      return reply.sendFile("index.html");
    });
  } else {
    app.get("/", async () => ({
      message: "Solana Sniper Shadow Mode API is running. Run 'npm run build' to build the web UI.",
    }));
  }

  return app;
}
