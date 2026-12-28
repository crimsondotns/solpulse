// Sells the user's own paper orders by the bot's rule, on finished 5-minute bars. The bars reach back
// further than an order may be held, so what happened while the app was closed is made up for.
import * as rule from "../../swap/rule.js";
import type { Candle } from "../../swap/strategy.js";
import { closeRemainder, type BenchData } from "./engine";
import type { ShadowTrade } from "./types";

const WHY = {
  stop: "Stop loss",
  rsi: `RSI ${rule.SELL_RSI14}, took profit`,
  time: `Held for ${rule.HOLD_SEC / 86_400} days`,
};
const STALE_MS = 60_000; // the website's list is read every 20 seconds

/** The order, sold on the first bar that says so. `bars` had trades, oldest first. */
export function sellOnBars(trade: ShadowTrade, bars: Candle[], now: number): ShadowTrade {
  if (trade.status !== "OPEN") return trade;
  const from = trade.sellFrom ?? now;
  const done = bars.filter((b) => (b.t + rule.BAR_SEC) * 1000 <= now);
  const last = done.at(-1);
  if (!last) return trade;
  // The coin had a price when it was bought, so bars that begin later are not all there were.
  if (done[0].t * 1000 > from)
    return closeRemainder(trade, last.c, now, "Not watched for too long", "close");

  const rsi14 = rule.rsi(
    done.map((b) => b.c),
    14,
  );
  for (const [i, bar] of done.entries()) {
    if (bar.t * 1000 < from) continue; // it also has prices from before the buy
    const end = (bar.t + rule.BAR_SEC) * 1000;
    const move = (bar.c / trade.entryPriceUsd - 1) * 100;
    const why = rule.exit(move, rsi14[i], (end - trade.openedAt) / 1000);
    if (why) return closeRemainder(trade, bar.c, end, WHY[why], "close");
  }
  // Nobody trades it any more.
  const over = now - trade.openedAt >= rule.HOLD_SEC * 1000;
  return over ? closeRemainder(trade, last.c, now, WHY.time, "close") : trade;
}

/** Takes in the bars of one order. A coin that left the website's list gets its price from them. */
export function applyBars(
  state: BenchData,
  tradeId: string,
  bars: Candle[],
  now = Date.now(),
): Pick<BenchData, "trades" | "tokens"> {
  const found = state.trades.find((trade) => trade.id === tradeId);
  const price = bars.at(-1)?.c;
  if (!found || !price) return state;
  return {
    trades: state.trades.map((trade) => (trade === found ? sellOnBars(trade, bars, now) : trade)),
    tokens: state.tokens.map((token) =>
      token.mint === found.mint && now - (token.lastTickTs ?? 0) > STALE_MS
        ? { ...token, priceUsd: price, marketCapUsd: token.marketCapUsd * (price / token.priceUsd) }
        : token,
    ),
  };
}
