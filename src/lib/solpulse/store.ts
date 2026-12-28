import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Candle } from "@/swap/strategy";
import type { DexFeed } from "./feed";
import { applyBars } from "./order-exits";
import type { ClientProfile, ClientProfileInput } from "./types";
import {
  advanceBench,
  applyDexFeed,
  closeTradeById,
  createBench,
  paperSnipe,
  type BenchData,
} from "./engine";

interface BenchActions {
  tick: () => void;
  applyFeed: (feed: DexFeed) => void;
  failFeed: (message: string) => void;
  togglePause: () => void;
  snipe: (mint: string, wallet: string) => string;
  setLiveSwap: (on: boolean) => void;
  closeTrade: (id: string) => void;
  applyBars: (id: string, bars: Candle[]) => void;
  deleteTrade: (id: string) => void;
  hideBotTrade: (key: string) => void;
  saveProfile: (input: ClientProfileInput, existingId?: string) => void;
  toggleProfile: (id: string) => void;
  deleteProfile: (id: string) => void;
}

export type BenchStore = BenchData &
  BenchActions & {
    liveSwap: boolean;
    hiddenTrades: string[]; // the bot's, kept out of the log but not out of its results
  };

function fresh(): BenchData {
  return createBench();
}

export const useBench = create<BenchStore>()(
  persist(
    (set, get) => ({
      ...fresh(),
      liveSwap: false,
      hiddenTrades: [] as string[],
      tick: () => {
        const current = get();
        if (current.paused) return;
        const next = advanceBench(current);
        set(next);
      },
      applyFeed: ({ rows, coinUsd }) => {
        if (rows.length === 0) return;
        set(applyDexFeed(get(), rows, coinUsd));
      },
      failFeed: (message) => {
        if (get().feedLive) return;
        set({ feedError: message });
      },
      togglePause: () => set({ paused: !get().paused }),
      snipe: (mint, wallet) => {
        const result = paperSnipe(get(), mint, wallet);
        set(result.state);
        return result.notice;
      },
      setLiveSwap: (on) => set({ liveSwap: on }),
      closeTrade: (id) => set(closeTradeById(get(), id)),
      applyBars: (id, bars) => set(applyBars(get(), id, bars)),
      deleteTrade: (id) => set({ trades: get().trades.filter((trade) => trade.id !== id) }),
      hideBotTrade: (key) => set({ hiddenTrades: [...get().hiddenTrades, key] }),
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
    }),
    {
      name: "solpulse-bench-v1",
      skipHydration: true,
      // The "Established 5m breakout" rule was cancelled. Its profile only sizes manual orders now,
      // with the user's 3-day minimum age, and what the rule logged is dropped from the history.
      version: 4,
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
        liveSwap: state.liveSwap,
        hiddenTrades: state.hiddenTrades,
        paused: state.paused,
        elapsedSec: state.elapsedSec,
        lastTickTs: state.lastTickTs,
      }),
    },
  ),
);
