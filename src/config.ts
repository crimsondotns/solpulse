import dotenv from "dotenv";
import path from "node:path";

dotenv.config();

function envInt(key: string, fallback: number): number {
  const raw = process.env[key];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function envBool(key: string, fallback: boolean): boolean {
  const raw = process.env[key];
  if (!raw) return fallback;
  return raw.toLowerCase() === "true" || raw === "1";
}

export interface AppConfig {
  port: number;
  host: string;
  webAppUrl: string;
  dbPath: string;
  pollIntervalMs: number;
  universeRefreshMs: number;
  solanaRpcUrl: string;
  solanaRpcWsUrl: string;
  jupiterQuoteUrl: string;
  jupiterApiKey: string;
  telegramBotToken: string;
  telegramChatId: string;
  latencyPenaltyBps: number;
  recordTicks: boolean;
}

export function loadConfig(): AppConfig {
  return {
    port: envInt("PORT", 3456),
    host: process.env.HOST || "127.0.0.1",
    webAppUrl: (process.env.WEB_APP_URL || "").trim() || "http://localhost:8080",
    dbPath: path.resolve(process.cwd(), process.env.DB_PATH || "./data/sniper.db"),
    pollIntervalMs: Math.max(1000, envInt("POLL_INTERVAL_MS", 3000)),
    universeRefreshMs: Math.max(60_000, envInt("UNIVERSE_REFRESH_MS", 600_000)),
    solanaRpcUrl: process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com",
    solanaRpcWsUrl: (process.env.SOLANA_RPC_WS_URL || "").trim(),
    jupiterQuoteUrl: process.env.JUPITER_QUOTE_URL || "https://lite-api.jup.ag/swap/v1/quote",
    jupiterApiKey: (process.env.JUPITER_API_KEY || "").trim(),
    telegramBotToken: (process.env.TELEGRAM_BOT_TOKEN || "").trim(),
    telegramChatId: (process.env.TELEGRAM_CHAT_ID || "").trim(),
    latencyPenaltyBps: Math.max(0, envInt("LATENCY_PENALTY_BPS", 35)),
    recordTicks: envBool("RECORD_TICKS", false),
  };
}
