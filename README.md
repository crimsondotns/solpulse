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

## Paper swap bot (memecoins)

```bash
pnpm swap          # runs until stopped; checks every 5 minutes
pnpm swap:report   # paper equity and the pass/fail criteria
```

Separate from the bot above. Paper only: real Jupiter quotes, no wallet, no transactions. Data is kept in `data/swap.db`.

- **Buy:** a 4h close above the 20-day high, only while SOL is above its 50-day average.
- **Rug filters:** pinned memecoin list (`src/swap/coins.ts`), pool liquidity of $200k or more, mint and freeze authority revoked, buy-then-sell cost of 2% or less.
- **Sell:** 5×ATR below the highest close since entry; at once if pool liquidity falls 40% or a sell quote is 40% under cost.
- **Limits:** 10% of equity per coin. The live-money limits (-3% in a day, -15% in total) are logged in paper but do not block, so the backtested rules are what gets measured.
- **No sell route:** valued at zero at once, booked as a total loss after 6 checks.

No filter or stop can get out ahead of a sudden liquidity pull. Position size is the real limit on that loss.

## Architecture (3-Tier Zero-Cost Data Feed)
- **Tier A (`src/universe/`)**: Discovers & enriches established Solana tokens every 10 minutes via DEX Screener + Solana RPC `getAccountInfo` (mint/freeze authority & decimals, 1h TTL cache).
- **Tier B (`src/feeds/`)**: Polls DEX Screener in batches of up to 30 mints with SHA-256 CDN cache repeat detection, plus optional free-tier Solana RPC WebSocket (`SOLANA_RPC_WS_URL`). Implements clean `DataFeed` interface so Phase 2 Yellowstone gRPC drops in cleanly.
- **Tier C (`src/sources/`)**: On-trigger GeckoTerminal `transactions.m5.buyers` wash-trade filter + Jupiter Quote API real slippage & exit pricing.
- **Shadow Mode (`src/shadow/`)**: Paper trading only with latency penalty, pessimistic SL-first gap fills, Recover Cost + 10% Moonbag partial fills, and restart-safe SQLite `scheduled_jobs` for separate `+1m / +5m / +15m` horizon marks.

## Optional `.env` Integrations
- `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID`: Enable rate-limited Telegram alerts + `/status` and `/profiles` commands.
- `SOLANA_RPC_WS_URL`: Enable free-tier RPC WebSocket feed (Helius / QuickNode / Shyft).
- `JUPITER_API_KEY`: Optional key if using a dedicated Jupiter endpoint.

## Signal logger (forward paper test)

`pnpm signals` watches the memecoins on the DEX Screener trending feed and records, on every closed 4h bar, the signals defined in `src/swap/signals.ts`, priced with real Jupiter quotes. Dashboard: http://127.0.0.1:8788 (this machine only). It is the older 4h experiment and is not needed for the app, which shows the 5-minute paper trader below. No wallet, no transactions. The rules are frozen: changing them restarts the experiment, so delete `data/signals.db`. No verdict before 100 closed A signals.

### Flow data recorder (`pnpm flow`)

Once a minute it records what a price chart does not show for each watched memecoin (holders, buyers and sellers, organic volume, liquidity), plus sampled $100 Jupiter quotes, into `data/flow.db`. It only collects: no wallet, no transactions, and nothing in it has been shown to predict anything. How the data will be judged is fixed in `src/swap/FLOW_PLAN.md`.

- `pnpm flow` — record until stopped. The machine has to stay awake; only one recorder can run.
- `pnpm flow --status` — coins, rows, time covered and gaps.

### 5-minute paper trader (`pnpm paper`)

Runs the current rule on paper from what `pnpm flow` records, so both must be running. It buys when
RSI14 on 5-minute bars crosses back above 30 while the price is at least 1% above an hour earlier,
and sells at +30% or -15% in price, or after 24 h. Each rule trade gets two random trades to compare
against. Prices are real $100 Jupiter quotes; there is no wallet. Watch it
in the app (`pnpm dev` on the same machine): trades and scores under Paper log, the chart being read in the Bot office; results are kept in `data/paper5m.db`.

Only coins whose first pool is at least 3 days old can be bought (or serve as a random comparison).
A coin needs 100 bars in a row before it can signal. Bars the recorder was not running for are
fetched from GeckoTerminal (a few minutes for all coins), so a restart costs about an hour, not the
8 h 20 min it takes to record them. On past candles this rule was about break-even: it is not shown to make money.
