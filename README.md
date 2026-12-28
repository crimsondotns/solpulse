# SolPulse — Solana 1m Momentum Shadow Sniper

Zero-cost ($0/month) Solana Established Token Momentum Sniper in **Shadow Mode** (paper trading only — never signs or executes real swaps) with a Grok Design System Web App and optional Telegram alerts.

## Quick Start

```bash
cp -n .env.example .env   # keeps an existing .env
pnpm install
pnpm test:bot
pnpm all                  # web app, data recorder and 5-minute paper trader together; Ctrl+C stops them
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

Once a minute it records what a price chart does not show for each watched memecoin (holders, buyers and sellers, organic volume, liquidity), plus sampled $100 quotes, into `data/flow.db`. Coins come from the DEX Screener lists trending over 5 minutes and 6 hours on five chains, leaving out coins up 1,000% or more in 24 h. EVM coins have price, liquidity, volume and trade counts only, and are kept for 7 days. It only collects: no wallet, no transactions, and nothing in it has been shown to predict anything. How the data will be judged is fixed in `src/swap/FLOW_PLAN.md`.

- `pnpm flow` — record until stopped. The machine has to stay awake; only one recorder can run.
- `pnpm flow --status` — coins, rows, time covered and gaps.

### 5-minute paper trader (`pnpm paper`)

Trades one rule on paper, day and night, on the Solana memecoins that `pnpm flow` follows, so both must be running. Each trade is $100 at real Jupiter quotes. The rule looks only at finished 5-minute bars and lives in `src/swap/rule.ts`.

| | |
| --- | --- |
| Which coins | At least 3 days old, $100k liquidity, $50k volume in 24 h, still worth at least half of the price 3 days ago, trades in at least 75% of the bars since then, and at most 3% lost by buying and selling straight back |
| Buys when | The price fell at least 13% within about 30 minutes, the bar closed at least 30% of the way up from its low, and RSI 7 is under 25 |
| Sells everything when | RSI 14 reaches 70 with the price up at least 6%, or the price is down 30%, or 3 days have passed |

**The rule is not proven to make money.** On old bars it had never seen, it averaged +5.6% a trade after costs (1,299 trades, 141 coins), against -0.5% for random entries. But on the 12 newest coins it lost 5.5% a trade (48 trades), and with the money split over ten slots it was once down 31%. On EVM chains it averaged -0.5% a trade, so only Solana is traded.

Each buy is compared with two random coins bought on the same bar and sold by the same rule. Averages include open trades at their current value, because this rule sells winners sooner than losers. There is no verdict before 100 closed trades from 20 coins and 30 days of running. How it will be judged is fixed in `src/swap/FLOW_PLAN.md`.

The bars come from DEX Screener's own chart feed. It is not a documented API and can change at any time. When it stops answering, the app says so and nothing is bought. The machine has to stay awake: trades held while it slept are marked, because nobody was there to sell them.

No wallet, no transactions. View it in the app (`pnpm dev` on the same machine): trades and scores under Paper log, the chart being read in the Bot office. Results are kept in `data/paper5m-2.db`; the first run, set aside on 28 Dec 2026, is in `data/paper5m.db`. Those of the two rules it replaced are in `data/paper5m-old-rules.db`.

## Lines on the DEX Screener chart

`extension/` is a small browser extension that draws the bot's buy point, RSI 7 and RSI 14 on the DEX
Screener chart inside the app. It needs no permissions and only acts when the chart is shown by
`localhost:8080`. To install it, open `edge://extensions` (or `chrome://extensions`), turn on
Developer mode, choose Load unpacked and pick the `extension` folder.

A coin with an open order shows its entry, stop loss and take profit instead of the buy point. After an update of `extension/`, press Reload on it in the same place.
