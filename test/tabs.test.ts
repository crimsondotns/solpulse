import { describe, expect, it } from "vitest";
import { newsOf, withNews } from "../src/lib/solpulse/tabs.js";
import type { BenchStore } from "../src/lib/solpulse/store.js";

const trade = (id: string, status = "OPEN", peak = 1) => ({ id, status, peakPriceUsd: peak });
const bench = (more: object) =>
  ({
    trades: [],
    events: [],
    profiles: [],
    hiddenTrades: [],
    liveSwap: false,
    ...more,
  }) as unknown as BenchStore;

describe("two tabs of the app", () => {
  it("tells of new and closed trades, new events and switches, not of prices", () => {
    const before = bench({ trades: [trade("a")] });
    expect(
      newsOf({ ...before, trades: bench({ trades: [trade("a", "OPEN", 2)] }).trades }, before),
    ).toBeNull();
    expect(newsOf({ ...before, elapsedSec: 5 }, before)).toBeNull();
    const now = bench({
      trades: [trade("b"), trade("a", "CLOSED")],
      events: [{ id: "e" }],
      profiles: before.profiles,
      hiddenTrades: before.hiddenTrades,
    });
    expect(newsOf(now, before)).toEqual({ trades: now.trades, events: now.events, deleted: [] });
    expect(newsOf({ ...before, liveSwap: true }, before)).toMatchObject({ liveSwap: true });
  });

  it("adds news once, and never opens a closed trade again", () => {
    const mine = bench({ trades: [trade("a"), trade("c", "CLOSED")], events: [{ id: "e" }] });
    const news = bench({
      trades: [trade("b"), trade("a", "CLOSED"), trade("c")],
      events: [{ id: "e" }, { id: "f" }],
    });
    const { trades, events } = news;
    const once = withNews(mine, { trades, events, deleted: [] });
    expect(once.trades.map((x) => `${x.id} ${x.status}`)).toEqual([
      "b OPEN",
      "a CLOSED",
      "c CLOSED",
    ]);
    expect(once.events.map((x) => x.id)).toEqual(["f", "e"]);
    expect(once).not.toHaveProperty("liveSwap");
    expect(withNews(once, { trades, events, deleted: [] })).toEqual(once);
  });

  it("deletes in every tab what was deleted in one", () => {
    const before = bench({ trades: [trade("a"), trade("b")] });
    const news = newsOf({ ...before, trades: before.trades.slice(1) }, before);
    expect(news).toMatchObject({ deleted: ["a"], trades: [] });
    expect(withNews(before, news!).trades.map((x) => x.id)).toEqual(["b"]);
  });
});
