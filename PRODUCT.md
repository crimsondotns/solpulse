# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
A small team (and people the owner shares the dashboard with) who watch Solana momentum signals together. They open the web app to see which established tokens are moving right now and whether the shadow strategies would have entered. Some viewers are not the person who configured the strategies, so the screen must explain itself without a walkthrough.

## Product Purpose
Sniper is a zero-cost Solana "established token momentum" sniper that runs in **Shadow Mode only**: it paper-trades (never signs or sends swaps) so the team can judge strategies on real market data before risking money. Success: a viewer can tell within seconds which tokens crossed a strategy's threshold, what the shadow system did about it, and how the strategies are performing.

## Positioning
Not a trading terminal and not a token screener: it is a test bench for momentum rules. Every number on screen is either a live market reading or the outcome of a paper trade measured at +1m / +5m / +15m with pessimistic fills (latency penalty, stop-loss-first gaps).

## Operating Context
- Primary task (confirmed): watching the **Live Feed** of tokens that meet strategy conditions; it must be the fastest, clearest view.
- Secondary views: Strategies (create, edit, enable/disable profiles), Shadow Log (open/closed paper trades, horizon marks, manual close), Connections (DEX Screener, Solana RPC, Jupiter, GeckoTerminal, Telegram status).
- Data arrives continuously over SSE (snapshots, price ticks, trigger events, trades) and a 15s poll; the feed can be paused.
- Keyboard: "/" focuses the token filter, Esc clears it.
- Optional Telegram alerts mirror signals outside the app.

## Capabilities and Constraints
- Stack: React 18 + Vite 6 + Tailwind 3.4 + lucide-react, served by the Node backend at localhost:3456. Token layer lives in `web/src/styles/tokens.css` mapped through `web/tailwind.config.js`.
- Data per token: symbol, name, mint (CA), image, USD price, 1-minute change (null until warmed up; may be flagged unreliable), liquidity, pool age, DEX Screener pair link. Status vocabulary: Signal, Live, Warming. Trigger decisions: TRIGGERED / REJECTED with a reason.
- Shadow Mode is non-negotiable: the UI must never suggest real execution.
- Visual identity: the user said everything visual may change; only features and data are fixed.

## Brand Commitments
- Name: Sniper (the user allowed the reticle logo and dark theme to change).

## Evidence on Hand
- Live data only comes from the running backend; no real performance claims, win rates, or testimonials may be invented for the UI. Demo/empty states must say they are empty.

## Product Principles
1. The live signal is the headline; everything else is supporting context.
2. Paper, not money: always legible as a simulation, never as an order ticket.
3. Readable by someone who did not configure it: plain labels, thresholds shown next to the numbers they judge.
4. Numbers you can trust at a glance: aligned figures, honest empty and warming states.
