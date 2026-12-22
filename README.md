# SolPulse — Solana 1m Momentum Shadow Sniper

Zero-cost ($0/month) Solana Established Token Momentum Sniper in **Shadow Mode** (paper trading only — never signs or executes real swaps) with a Grok Design System Web App and optional Telegram alerts.

## Quick Start

```bash
cp .env.example .env
npm install
npm run build
npm test
npm start
```

Open **http://localhost:3456** in your browser.

## Architecture (3-Tier Zero-Cost Data Feed)
- **Tier A (`src/universe/`)**: Discovers & enriches established Solana tokens every 10 minutes via DEX Screener + Solana RPC `getAccountInfo` (mint/freeze authority & decimals, 1h TTL cache).
- **Tier B (`src/feeds/`)**: Polls DEX Screener in batches of up to 30 mints with SHA-256 CDN cache repeat detection, plus optional free-tier Solana RPC WebSocket (`SOLANA_RPC_WS_URL`). Implements clean `DataFeed` interface so Phase 2 Yellowstone gRPC drops in cleanly.
- **Tier C (`src/sources/`)**: On-trigger GeckoTerminal `transactions.m5.buyers` wash-trade filter + Jupiter Quote API real slippage & exit pricing.
- **Shadow Mode (`src/shadow/`)**: Paper trading only with latency penalty, pessimistic SL-first gap fills, Recover Cost + 10% Moonbag partial fills, and restart-safe SQLite `scheduled_jobs` for separate `+1m / +5m / +15m` horizon marks.

## Optional `.env` Integrations
- `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID`: Enable rate-limited Telegram alerts + `/status` and `/profiles` commands.
- `SOLANA_RPC_WS_URL`: Enable free-tier RPC WebSocket feed (Helius / QuickNode / Shyft).
- `JUPITER_API_KEY`: Optional key if using a dedicated Jupiter endpoint.
