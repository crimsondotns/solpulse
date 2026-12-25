import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ClientProfile, ClientProfileInput, ConfigStatus, DexRow, FeedHealth } from "./types";
import { LATENCY_PENALTY_BPS } from "./types";
import {
  advanceBench,
  applyDexFeed,
  closeTradeById,
  createBench,
  paperSnipe,
  testSignal,
  type BenchData,
} from "./engine";

interface BenchActions {
  tick: () => void;
  applyFeed: (rows: DexRow[]) => void;
  failFeed: (message: string) => void;
  togglePause: () => void;
  simulate: () => string;
  snipe: (mint: string, wallet: string) => string;
  setLiveSwap: (on: boolean) => void;
  closeTrade: (id: string) => void;
  saveProfile: (input: ClientProfileInput, existingId?: string) => void;
  toggleProfile: (id: string) => void;
  deleteProfile: (id: string) => void;
  markEventRead: (id: string) => void;
  markEventUnread: (id: string) => void;
  markAllEventsRead: () => void;
}

export type BenchStore = BenchData & BenchActions & { readEventIds: string[]; liveSwap: boolean };

function fresh(): BenchData {
  return createBench();
}

export const useBench = create<BenchStore>()(
  persist(
    (set, get) => ({
      ...fresh(),
      readEventIds: [] as string[],
      liveSwap: false,
      tick: () => {
        const current = get();
        if (current.paused) return;
        const next = advanceBench(current);
        set(next);
      },
      applyFeed: (rows) => {
        if (rows.length === 0) return;
        set(applyDexFeed(get(), rows));
      },
      failFeed: (message) => {
        if (get().feedLive) return;
        set({ feedError: message });
      },
      togglePause: () => set({ paused: !get().paused }),
      simulate: () => {
        const result = testSignal(get());
        set(result.state);
        return result.notice;
      },
      snipe: (mint, wallet) => {
        const result = paperSnipe(get(), mint, wallet);
        set(result.state);
        return result.notice;
      },
      setLiveSwap: (on) => set({ liveSwap: on }),
      closeTrade: (id) => set(closeTradeById(get(), id)),
      saveProfile: (input, existingId) => {
        const now = Date.now();
        const profiles = get().profiles;
        if (existingId) {
          set({
            profiles: profiles.map((profile) =>
              profile.id === existingId ? { ...profile, ...input, updatedAt: now } : profile,
            ),
          });
          return;
        }
        const profile: ClientProfile = {
          ...input,
          id: `strat_${Math.random().toString(36).slice(2, 10)}`,
          createdAt: now,
          updatedAt: now,
        };
        set({ profiles: [profile, ...profiles] });
      },
      toggleProfile: (id) =>
        set({
          profiles: get().profiles.map((profile) =>
            profile.id === id
              ? { ...profile, enabled: !profile.enabled, updatedAt: Date.now() }
              : profile,
          ),
        }),
      deleteProfile: (id) =>
        set({ profiles: get().profiles.filter((profile) => profile.id !== id) }),
      markEventRead: (id) => {
        const ids = get().readEventIds;
        if (ids.includes(id)) return;
        set({ readEventIds: [id, ...ids].slice(0, 80) });
      },
      markEventUnread: (id) =>
        set({ readEventIds: get().readEventIds.filter((item) => item !== id) }),
      markAllEventsRead: () => set({ readEventIds: get().events.map((event) => event.id) }),
    }),
    {
      name: "solpulse-bench-v1",
      skipHydration: true,
      // The "Established 5m breakout" rule was cancelled. Its profile only sizes manual orders now,
      // with the user's 3-day minimum age, and what the rule logged is dropped from the history.
      version: 3,
      migrate: (saved) => {
        const state = saved as BenchStore;
        return {
          ...state,
          trades: state.trades?.filter(
            (trade) => trade.source === "snipe" || trade.source === "test" || trade.isSimulated,
          ),
          events: state.events?.filter(
            (event) =>
              event.reason.startsWith("Paper snipe") || event.reason.startsWith("Test signal"),
          ),
          profiles: state.profiles?.map((profile) =>
            profile.id === "strat_breakout"
              ? { ...profile, name: "Manual order", minPoolAgeDays: 3 }
              : profile,
          ),
        };
      },
      partialize: (state) => ({
        tokens: state.tokens,
        histories: state.histories,
        profiles: state.profiles,
        trades: state.trades,
        events: state.events,
        readEventIds: state.readEventIds,
        liveSwap: state.liveSwap,
        paused: state.paused,
        elapsedSec: state.elapsedSec,
        lastTickTs: state.lastTickTs,
      }),
    },
  ),
);

export function feedHealth(
  state: Pick<BenchData, "paused" | "lastTickTs" | "feedLive" | "feedError">,
): FeedHealth {
  if (state.feedLive) {
    return {
      source: "dexscreener",
      status: state.paused ? "degraded" : "healthy",
      lastTickTs: state.lastTickTs,
      ticksPerMin: 3,
      duplicateCount: 0,
      errorCount: 0,
      rateLimitedUntil: null,
      message:
        "DEX Screener · trending 5m and 6h on five chains · liquidity at least $100k · pair age at least 72 hours.",
    };
  }
  return {
    source: "local-replay",
    status: state.feedError ? "down" : state.paused ? "degraded" : "healthy",
    lastTickTs: state.lastTickTs,
    ticksPerMin: state.paused ? 0 : 60,
    duplicateCount: 0,
    errorCount: state.feedError ? 1 : 0,
    rateLimitedUntil: null,
    message:
      state.feedError ?? "Waiting for DEX Screener. Showing the local replay until it answers.",
  };
}

export const CONFIG: ConfigStatus = {
  mode: "shadow",
  pollIntervalMs: 1000,
  universeRefreshMs: 600_000,
  latencyPenaltyBps: LATENCY_PENALTY_BPS,
  integrations: {
    dexscreenerPoll: {
      configured: true,
      cost: "Public screener stream · no API key",
      status: "live",
    },
    geckoterminal: {
      configured: false,
      cost: "Buyer counts are part of the replay, not a live wash-trade filter",
      note: "Not connected",
    },
    jupiterQuote: {
      configured: false,
      hasApiKey: false,
      cost: "Slippage is modeled, including a latency penalty",
      endpoint: "local",
    },
    solanaRpcWs: {
      configured: false,
      cost: "Optional",
      status: "not set",
    },
    telegramBot: {
      configured: false,
      hasToken: false,
      hasChatId: false,
      cost: "Off",
    },
  },
};
