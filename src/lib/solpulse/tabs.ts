import { useBench, type BenchStore } from "./store";

// Each tab keeps its own copy of the bench and saves it every second, so without this the tabs would
// save over each other: an order placed in one, or real swaps switched off, would come undone.

type Shared = Pick<BenchStore, "trades" | "events"> &
  Partial<Pick<BenchStore, "liveSwap" | "profiles" | "hiddenTrades">>;
type News = Shared & { deleted: string[] };

const MAX_EVENTS = 60;

/** What the last change did that the other tabs have to know; null for prices and time passing. */
export function newsOf(now: BenchStore, before: BenchStore): News | null {
  const known = new Map(before.trades.map((trade) => [trade.id, trade.status]));
  const trades =
    now.trades === before.trades
      ? []
      : now.trades.filter(
          ({ id, status }) => !known.has(id) || (status === "CLOSED" && known.get(id) === "OPEN"),
        );
  const kept = new Set(now.trades.map((trade) => trade.id));
  const deleted = before.trades.flatMap(({ id }) => (kept.has(id) ? [] : [id]));
  const seen = new Set(before.events.map((event) => event.id));
  const events =
    now.events === before.events ? [] : now.events.filter((event) => !seen.has(event.id));
  const settings = {
    ...(now.liveSwap !== before.liveSwap && { liveSwap: now.liveSwap }),
    ...(now.hiddenTrades !== before.hiddenTrades && { hiddenTrades: now.hiddenTrades }),
    ...(now.profiles !== before.profiles && { profiles: now.profiles }),
  };
  return trades.length || events.length || deleted.length || Object.keys(settings).length
    ? { trades, events, deleted, ...settings }
    : null;
}

/** Adds another tab's news. A trade closed in one tab is closed in all, and never opens again. */
export function withNews(state: Shared, { trades, events, deleted, ...settings }: News): Shared {
  const closed = new Map(trades.filter((x) => x.status === "CLOSED").map((x) => [x.id, x]));
  const mine = new Set(state.trades.map((trade) => trade.id));
  const seen = new Set(state.events.map((event) => event.id));
  return {
    ...settings,
    trades: [
      ...trades.filter((trade) => !mine.has(trade.id)),
      ...state.trades
        .filter((trade) => !deleted.includes(trade.id))
        .map((trade) => (trade.status === "OPEN" ? (closed.get(trade.id) ?? trade) : trade)),
    ],
    events: [...events.filter((event) => !seen.has(event.id)), ...state.events].slice(
      0,
      MAX_EVENTS,
    ),
  };
}

export function shareWithTabs(): () => void {
  const channel = new BroadcastChannel("solpulse-bench");
  let receiving = false;
  const stop = useBench.subscribe((now, before) => {
    // Loading what was saved is not news.
    if (receiving || !useBench.persist.hasHydrated()) return;
    const news = newsOf(now, before);
    if (news) channel.postMessage(news);
  });
  channel.onmessage = ({ data }: MessageEvent<News>) => {
    receiving = true;
    useBench.setState(withNews(useBench.getState(), data));
    receiving = false;
  };
  return () => {
    stop();
    channel.close();
  };
}
