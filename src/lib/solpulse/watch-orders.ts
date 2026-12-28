import { loadBars } from "./feed";
import { useBench } from "./store";

const EVERY_MS = 15_000;

/** Keeps selling the user's open paper orders by the rule, while a tab is open. */
export function watchOrders(): () => void {
  let busy = false;
  const look = async () => {
    const { trades, paused } = useBench.getState();
    if (busy || paused || !useBench.persist.hasHydrated()) return;
    busy = true;
    for (const { id, status, bars } of trades)
      if (status === "OPEN" && bars)
        await loadBars({ data: bars })
          .then((candles) => useBench.getState().applyBars(id, candles))
          .catch(() => undefined); // asked again next time: nothing is missed
    busy = false;
  };
  const timer = window.setInterval(() => void look(), EVERY_MS);
  return () => window.clearInterval(timer);
}
