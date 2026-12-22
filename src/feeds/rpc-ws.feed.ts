import WebSocket from "ws";
import type { FeedHealth } from "../types.js";
import type { DataFeed, TickHandler } from "./types.js";

/**
 * Optional free-tier Solana RPC WebSocket feed scaffold (accountSubscribe).
 * Enabled automatically when SOLANA_RPC_WS_URL is configured in .env.
 * Includes heartbeat ping/pong and exponential reconnect backoff.
 */
export class RpcWsFeed implements DataFeed {
  public readonly name = "solana-rpc-ws";
  private ws: WebSocket | null = null;
  private running = false;
  private reconnectAttempts = 0;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private mints: string[] = [];
  private handlers: TickHandler[] = [];

  private health: FeedHealth = {
    source: "solana-rpc-ws",
    status: "degraded",
    lastTickTs: null,
    ticksPerMin: 0,
    duplicateCount: 0,
    errorCount: 0,
    rateLimitedUntil: null,
    message: "Idle (configure SOLANA_RPC_WS_URL to enable)",
  };

  constructor(private readonly wsUrl: string) {}

  setMints(mints: string[]): void {
    this.mints = Array.from(new Set(mints));
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.subscribeAccounts();
    }
  }

  onTick(handler: TickHandler): void {
    this.handlers.push(handler);
  }

  getHealth(): FeedHealth {
    return { ...this.health };
  }

  start(): void {
    if (!this.wsUrl || this.running) return;
    this.running = true;
    this.connect();
  }

  stop(): void {
    this.running = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.ws) {
      this.ws.removeAllListeners();
      this.ws.close();
      this.ws = null;
    }
  }

  private connect(): void {
    if (!this.running || !this.wsUrl) return;
    try {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.on("open", () => {
        this.reconnectAttempts = 0;
        this.health.status = "healthy";
        this.health.message = "Connected to Solana RPC WebSocket";
        this.subscribeAccounts();
        this.startHeartbeat();
      });

      this.ws.on("message", (raw) => {
        try {
          const msg = JSON.parse(raw.toString()) as {
            method?: string;
            params?: { result?: { context?: { slot?: number } } };
          };
          if (msg.method === "accountNotification") {
            this.health.lastTickTs = Date.now();
          }
        } catch {
          // Ignore malformed frames
        }
      });

      this.ws.on("error", (err) => {
        this.health.errorCount += 1;
        this.health.status = "degraded";
        this.health.message = err.message;
      });

      this.ws.on("close", () => {
        if (this.heartbeatTimer) {
          clearInterval(this.heartbeatTimer);
          this.heartbeatTimer = null;
        }
        if (this.running) {
          this.health.status = "degraded";
          this.health.message = "Reconnecting...";
          this.scheduleReconnect();
        }
      });
    } catch (err) {
      this.health.errorCount += 1;
      this.health.status = "down";
      this.health.message = err instanceof Error ? err.message : String(err);
      this.scheduleReconnect();
    }
  }

  private subscribeAccounts(): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    // Subscribe up to 10 accounts on free-tier WS to avoid subscription quota exhaustion
    const sample = this.mints.slice(0, 10);
    sample.forEach((mint, idx) => {
      this.ws?.send(
        JSON.stringify({
          jsonrpc: "2.0",
          id: idx + 1,
          method: "accountSubscribe",
          params: [mint, { encoding: "jsonParsed", commitment: "confirmed" }],
        })
      );
    });
  }

  private startHeartbeat(): void {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.ping();
      }
    }, 25_000);
  }

  private scheduleReconnect(): void {
    if (!this.running) return;
    this.reconnectAttempts += 1;
    const delayMs = Math.min(30_000, 1000 * 2 ** Math.min(this.reconnectAttempts, 5));
    this.reconnectTimer = setTimeout(() => this.connect(), delayMs);
  }
}
