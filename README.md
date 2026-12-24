# SolPulse — Solana 1m Momentum Shadow Sniper

Zero-cost ($0/month) Solana Established Token Momentum Sniper in **Shadow Mode** (paper trading only — never signs or executes real swaps) with a Grok Design System Web App and optional Telegram alerts.

## Quick Start

```bash
cp -n .env.example .env   # keeps an existing .env
pnpm install
pnpm test:bot
pnpm start                # paper-trading bot + API on http://localhost:3456
pnpm dev                  # web app on http://localhost:8080 (separate terminal)
```

Open the app at **http://localhost:8080**. Opening port 3456 in a browser redirects there (change the target with `WEB_APP_URL`), so `pnpm dev` must be running.
Check the bot at **http://localhost:3456/api/health**. Use `pnpm dev:bot` to restart it on code changes.
The web app does not read from the bot yet; it still runs its own in-browser simulation.

## Architecture (3-Tier Zero-Cost Data Feed)
- **Tier A (`src/universe/`)**: Discovers & enriches established Solana tokens every 10 minutes via DEX Screener + Solana RPC `getAccountInfo` (mint/freeze authority & decimals, 1h TTL cache).
- **Tier B (`src/feeds/`)**: Polls DEX Screener in batches of up to 30 mints with SHA-256 CDN cache repeat detection, plus optional free-tier Solana RPC WebSocket (`SOLANA_RPC_WS_URL`). Implements clean `DataFeed` interface so Phase 2 Yellowstone gRPC drops in cleanly.
- **Tier C (`src/sources/`)**: On-trigger GeckoTerminal `transactions.m5.buyers` wash-trade filter + Jupiter Quote API real slippage & exit pricing.
- **Shadow Mode (`src/shadow/`)**: Paper trading only with latency penalty, pessimistic SL-first gap fills, Recover Cost + 10% Moonbag partial fills, and restart-safe SQLite `scheduled_jobs` for separate `+1m / +5m / +15m` horizon marks.

## Optional `.env` Integrations
- `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID`: Enable rate-limited Telegram alerts + `/status` and `/profiles` commands.
- `SOLANA_RPC_WS_URL`: Enable free-tier RPC WebSocket feed (Helius / QuickNode / Shyft).
- `JUPITER_API_KEY`: Optional key if using a dedicated Jupiter endpoint.
