import { useEffect, useState } from "react";
import type { Candle } from "@/swap/strategy";
import { loadBars } from "./feed";
import type { BarSource } from "./types";

const EVERY_MS = 10_000;

/** A pool's 5-minute bars, kept up to date. Null while loading, empty when there is no chart. */
export function useBars(source: BarSource | undefined): Candle[] | null {
  const [bars, setBars] = useState<Candle[] | null>(null);
  const key = source ? JSON.stringify(source) : null;
  useEffect(() => {
    setBars(key ? null : []);
    if (!key) return;
    let on = true;
    const load = () => {
      if (document.hidden) return;
      loadBars({ data: JSON.parse(key) as BarSource })
        .then((next) => on && setBars(next))
        // Bars already on the screen stay there.
        .catch(() => on && setBars((old) => old ?? []));
    };
    load();
    const timer = window.setInterval(load, EVERY_MS);
    document.addEventListener("visibilitychange", load);
    return () => {
      on = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [key]);
  return bars;
}
