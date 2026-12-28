import { useEffect, useMemo, useState, type RefObject } from "react";
import { entryOf } from "./entry";
import { fill, useI18n } from "./i18n";
import { orderLines, type Line } from "./order-lines";
import { useBench } from "./store";
import type { LiveTokenSnapshot } from "./types";
import type { Marks } from "./use-marks";
import { useBars } from "./use-bars";

const DEX = "https://dexscreener.com";

/**
 * Tells the browser extension in /extension where the open orders were bought and will be sold, or
 * without one where the buy point is, and it draws that on DEX Screener's chart: a page may not draw in another site's frame itself. The extension asks first,
 * so without it nothing is loaded or sent.
 */
export function useChartLink(
  frame: RefObject<HTMLIFrameElement | null>,
  token: LiveTokenSnapshot,
  meme: boolean | undefined, // unknown while the bot is not running
  held: Marks["held"],
): void {
  const { t } = useI18n();
  const [asked, setAsked] = useState(0); // once for each time the frame has loaded
  const bars = useBars(asked ? token.bars : undefined);
  const { mint, symbol, poolAgeDays: ageDays, liquidityUsd: liquidity } = token;

  const trades = useBench((state) => state.trades);
  const orders = useMemo(() => {
    const mine = trades.filter((trade) => trade.mint === mint && trade.status === "OPEN");
    const bot = held.filter((trade) => trade.mint === mint);
    const entries = [...mine.map((trade) => trade.entryPriceUsd), ...bot.map(({ price }) => price)];
    return JSON.stringify(orderLines(entries, token.priceUsd));
  }, [trades, held, mint, token.priceUsd]);

  useEffect(() => {
    const hear = ({ source, origin, data }: MessageEvent) => {
      if (
        origin === DEX &&
        source === frame.current?.contentWindow &&
        data?.type === "solpulse:ready"
      )
        setAsked((n) => n + 1);
    };
    window.addEventListener("message", hear);
    return () => window.removeEventListener("message", hear);
  }, [frame]);

  useEffect(() => {
    if (!asked || !bars) return;
    const now = Math.floor(Date.now() / 1000);
    const entry = entryOf({ mint, symbol, ageDays, liquidity, meme }, bars, now);
    if (!entry) return;
    const { buyAt: at, barAt, barClose, price, passed, total } = entry;
    const ready = passed === total;
    const label = fill(ready ? t.buyReady : t.buyPoint, { n: passed, all: total });
    const open = JSON.parse(orders) as Line[];
    const buy: Line = { kind: ready ? "ready" : "wait", price: at, label, far: false };
    const lines = open.length ? open : [buy];
    frame.current?.contentWindow?.postMessage(
      { type: "solpulse:lines", barAt, barClose, price, lines },
      DEX,
    );
  }, [frame, asked, bars, mint, symbol, ageDays, liquidity, meme, orders, t]);
}
