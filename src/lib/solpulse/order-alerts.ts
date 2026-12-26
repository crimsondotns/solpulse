import type { OrderStep } from "@/notify/order-alert";
import { combinedPnl } from "./engine";
import { useBench } from "./store";
import type { ShadowTrade } from "./types";

const FRESH_MS = 5 * 60_000; // a tab that slept can hear about an order long after it

/** What was just bought or sold: the fills that `before` did not have. */
export function newSteps(
  now: ShadowTrade[],
  before: ShadowTrade[],
  clock = Date.now(),
): OrderStep[] {
  if (now === before) return [];
  const known = new Map(before.map((trade) => [trade.id, trade.fills.length]));
  return now.flatMap((trade) =>
    trade.fills.slice(known.get(trade.id) ?? 0).flatMap((fill) =>
      clock - fill.ts > FRESH_MS
        ? []
        : {
            tradeId: trade.id,
            kind: fill.kind,
            mint: trade.mint,
            symbol: trade.symbol.slice(0, 40),
            entryUsd: trade.entryPriceUsd,
            priceUsd: fill.priceUsd,
            sizeUsd: trade.sizeUsd ?? 0,
            size: trade.sizeSol,
            pct: (combinedPnl(trade, fill.priceUsd) / trade.sizeSol) * 100,
            soldPct: fill.ratioSold * 100,
            reason: trade.closeReason ?? "",
            heldSec: (fill.ts - trade.openedAt) / 1000,
          },
    ),
  );
}

/**
 * Tells the paper bot, which sends it to Telegram. Every open tab reports, and the bot sends each
 * step once. Without the bot there is no alert, and the order itself is not affected.
 */
export function reportOrders(): () => void {
  return useBench.subscribe((now, before) => {
    // Loading what was saved is not news.
    if (!useBench.persist.hasHydrated()) return;
    for (const step of newSteps(now.trades, before.trades))
      void fetch("/api/paper5m/order", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(step),
        keepalive: true,
      }).catch(() => undefined);
  });
}

/** The alerts are in the language of the app. The bot's own come without a page, so it remembers. */
export function tellLanguage(): void {
  const lang = window.localStorage.getItem("solpulse-lang") === "th" ? "th" : "en";
  void fetch("/api/paper5m/telegram", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ lang }),
  }).catch(() => undefined);
}
