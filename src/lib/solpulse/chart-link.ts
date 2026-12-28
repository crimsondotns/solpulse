import { useEffect, useState, type RefObject } from "react";
import { entryOf } from "./entry";
import { fill, useI18n } from "./i18n";
import type { LiveTokenSnapshot } from "./types";
import { useBars } from "./use-bars";

const DEX = "https://dexscreener.com";

/**
 * Tells the browser extension in /extension where the buy point is, and it draws it on DEX
 * Screener's chart: a page may not draw in another site's frame itself. The extension asks first,
 * so without it nothing is loaded or sent.
 */
export function useChartLink(
  frame: RefObject<HTMLIFrameElement | null>,
  token: LiveTokenSnapshot,
): void {
  const { t } = useI18n();
  const [asked, setAsked] = useState(0); // once for each time the frame has loaded
  const bars = useBars(asked ? token.bars : undefined);
  const { mint, symbol, poolAgeDays: ageDays, liquidityUsd: liquidity } = token;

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
    const entry = entryOf({ mint, symbol, ageDays, liquidity }, bars, now);
    if (!entry) return;
    const { buyAt: at, barAt, barClose, price, passed, total } = entry;
    const ready = passed === total;
    const label = fill(ready ? t.buyReady : t.buyPoint, { n: passed, all: total });
    frame.current?.contentWindow?.postMessage(
      { type: "solpulse:buy", at, barAt, barClose, price, label, ready },
      DEX,
    );
  }, [frame, asked, bars, mint, symbol, ageDays, liquidity, t]);
}
