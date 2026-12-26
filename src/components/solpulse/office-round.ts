import { useEffect, useRef, useState } from "react";
import type { PaperSnapshot } from "@/swap/paper5m";
import * as rule from "@/swap/rule";
import { fill, type useI18n } from "@/lib/solpulse/i18n";
import { formatPct, formatPrice, formatUsd } from "@/lib/solpulse/format";

/** How long the cats spend on one coin, in seconds: they run in, speak in turn, judge, run back. */
export const ROUND_SEC = 15;
/** The second at which they go back to their desks. */
export const BACK_AT = 11;
const PARTY_SEC = 10;

export type Key = "scout" | "analyst" | "clerk" | "judge";
export const KEYS: readonly Key[] = ["scout", "analyst", "clerk", "judge"];
export interface Staff {
  key: Key;
  name: string;
  busy: boolean;
  say: string;
}
type Live = Pick<PaperSnapshot, "trades" | "barAt" | "charts">;

/** Seconds since 1970, once a second; 0 until the page runs in the browser. */
export function useClock() {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Math.floor(Date.now() / 1000));
    tick();
    const timer = window.setInterval(tick, 1_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

export type News = { kind: "bought" | "sold"; symbol: string; pct: number | null };

/** The rule's newest buy or sale, for a few seconds after it happened. Nothing on the first load. */
export function useNews(live: Live | null) {
  const seen = useRef<Map<number, string> | null>(null);
  const [news, setNews] = useState<News | null>(null);
  useEffect(() => {
    if (!live) return;
    const before = seen.current;
    const mine = live.trades.filter((trade) => trade.grp === "RULE");
    seen.current = new Map(mine.map((trade) => [trade.id, trade.status]));
    if (!before) return;
    const bought = mine.find((trade) => !before.has(trade.id) && trade.status === "open");
    const sold = mine.find((trade) => before.get(trade.id) === "open" && trade.status !== "open");
    if (sold) setNews({ kind: "sold", symbol: sold.symbol, pct: sold.markPct });
    else if (bought) setNews({ kind: "bought", symbol: bought.symbol, pct: null });
  }, [live]);
  useEffect(() => {
    if (!news) return;
    const timer = window.setTimeout(() => setNews(null), PARTY_SEC * 1000);
    return () => window.clearTimeout(timer);
  }, [news]);
  return news;
}

type Copy = ReturnType<typeof useI18n>["t"]["scene"];

/** What each cat says about the coin on the table: the rule's own numbers, and at the end its answer. */
export function linesFor(
  chart: rule.Chart,
  copy: Copy,
): Record<Key, { ok: boolean; text: string }> {
  const { entry } = chart;
  const scout = {
    ok:
      (chart.ageDays ?? 0) >= rule.MIN_AGE_DAYS && (chart.liquidity ?? 0) >= rule.MIN_LIQUIDITY_USD,
    text: fill(copy.sayCoin, {
      days: chart.ageDays === null ? "–" : Math.floor(chart.ageDays),
      usd: formatUsd(chart.liquidity),
    }),
  };
  if (entry !== null) {
    const gain = (chart.price / entry - 1) * 100;
    const sells =
      (gain >= rule.SELL_MIN_PCT && chart.rsi14 >= rule.SELL_RSI14) || gain <= rule.STOP_PCT;
    return {
      scout,
      analyst: {
        ok: chart.rsi14 >= rule.SELL_RSI14,
        text: fill(copy.sayRsi, {
          n: 14,
          rsi: chart.rsi14.toFixed(0),
          need: `≥\u00a0${rule.SELL_RSI14}`,
        }),
      },
      clerk: {
        ok: gain >= rule.SELL_MIN_PCT,
        text: fill(copy.sayHeld, {
          entry: formatPrice(entry),
          price: formatPrice(chart.price),
          pct: formatPct(gain, 1),
        }),
      },
      judge: { ok: sells, text: sells ? copy.verdictSell : copy.verdictHold },
    };
  }
  return {
    scout,
    analyst: {
      ok: chart.rsi7 < rule.BUY_RSI7,
      text: fill(copy.sayRsi, {
        n: 7,
        rsi: chart.rsi7.toFixed(0),
        need: `<\u00a0${rule.BUY_RSI7}`,
      }),
    },
    clerk: {
      ok: chart.fallPct <= rule.FALL_PCT,
      text: fill(copy.sayFall, { pct: formatPct(chart.fallPct, 1) }),
    },
    judge: { ok: chart.signal, text: chart.signal ? copy.verdictBuy : copy.verdictWait },
  };
}
