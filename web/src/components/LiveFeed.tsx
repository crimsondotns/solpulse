import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  X,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Zap,
  Inbox,
} from "lucide-react";
import type { ClientProfile, LiveTokenSnapshot, TriggerEvent } from "../types";
import {
  deltaColor,
  formatAge,
  formatPct,
  formatPrice,
  formatTime,
  formatUsd,
  shortMint,
} from "../utils/format";
import { CopyMintButton, TokenAvatar, TokenExternalLinks } from "./TokenPrimitives";

type SortKey = "change1mPct" | "liquidityUsd" | "poolAgeDays";

interface LiveFeedProps {
  tokens: LiveTokenSnapshot[];
  loading: boolean;
  events: TriggerEvent[];
  profiles: ClientProfile[];
  activeStrategies: number;
  totalStrategies: number;
  openShadowCount: number;
  winRatePct: number | null;
  simulating: boolean;
  onSimulate: () => void;
  simNotice: string | null;
}

export function LiveFeed({
  tokens,
  loading,
  events,
  profiles,
  activeStrategies,
  totalStrategies,
  openShadowCount,
  winRatePct,
  simulating,
  onSimulate,
  simNotice,
}: LiveFeedProps) {
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("liquidityUsd");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [triggersOpen, setTriggersOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const prevPricesRef = useRef<Map<string, number>>(new Map());
  const [flashMap, setFlashMap] = useState<Record<string, { dir: "up" | "down"; seq: number }>>({});

  // Track live price tick direction for subtle 400ms color flash
  useEffect(() => {
    const prevMap = prevPricesRef.current;
    const updates: Record<string, { dir: "up" | "down"; seq: number }> = {};
    const nowSeq = Date.now();
    let changed = false;

    for (const t of tokens) {
      const prev = prevMap.get(t.mint);
      if (prev !== undefined && prev > 0 && t.priceUsd > 0 && t.priceUsd !== prev) {
        updates[t.mint] = { dir: t.priceUsd > prev ? "up" : "down", seq: nowSeq };
        changed = true;
      }
      prevMap.set(t.mint, t.priceUsd);
    }

    if (changed) {
      setFlashMap((curr) => ({ ...curr, ...updates }));
    }
  }, [tokens]);

  // Keyboard shortcuts: "/" focuses search, "Esc" clears search when focused
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (e.key === "/" && !isInput && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape" && document.activeElement === searchInputRef.current) {
        if (query) {
          setQuery("");
        } else {
          searchInputRef.current?.blur();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [query]);

  // Minimum active strategy 1m threshold for highlighting live breakouts
  const minActiveChangeThreshold = useMemo(() => {
    const enabled = profiles.filter((p) => p.enabled);
    if (enabled.length === 0) return null;
    return Math.min(...enabled.map((p) => p.minChange1mPct));
  }, [profiles]);

  // Mints that triggered a signal within the last 60s
  const recentSignalMints = useMemo(() => {
    const cutoff = Date.now() - 60_000;
    const set = new Set<string>();
    for (const ev of events) {
      if (ev.decision === "TRIGGERED" && ev.ts >= cutoff) {
        set.add(ev.mint);
      }
    }
    return set;
  }, [events]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? tokens.filter(
          (t) =>
            t.symbol.toLowerCase().includes(q) ||
            t.name.toLowerCase().includes(q) ||
            t.mint.toLowerCase().includes(q)
        )
      : tokens;

    const dir = sortDir === "desc" ? -1 : 1;
    return [...filtered].sort((a, b) => {
      const av =
        sortKey === "change1mPct"
          ? a.change1mPct ?? -999_999
          : sortKey === "liquidityUsd"
          ? a.liquidityUsd
          : a.poolAgeDays;
      const bv =
        sortKey === "change1mPct"
          ? b.change1mPct ?? -999_999
          : sortKey === "liquidityUsd"
          ? b.liquidityUsd
          : b.poolAgeDays;
      return (av - bv) * dir;
    });
  }, [tokens, query, sortKey, sortDir]);

  const SortIcon = sortDir === "desc" ? ArrowDown : ArrowUp;

  return (
    <div className="space-y-8">
      {/* Spacious Editorial Header Row */}
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[28px] leading-[1.2] text-[#e6e5e3]">Live Feed</h1>
          <p className="mt-2 text-[14px] leading-[1.5] text-[#9f9e9d]">
            Real-time Solana DEX Screener universe with 1-minute momentum and shadow triggers.
          </p>
          {simNotice && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#7b5ffd]/30 bg-[#7b5ffd]/10 px-3 py-1 tabular-nums text-[12px] text-[#b3a6ff]">
              {simNotice}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          {/* Resend Search Input with "/" shortcut & purple focus ring */}
          <div className="grok-input relative flex h-[40px] w-full items-center sm:w-64">
            <Search
              className="pointer-events-none ml-3 h-4 w-4 shrink-0 text-[#7b7a79]"
              strokeWidth={1.8}
            />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter symbol or CA…"
              className="h-full w-full bg-transparent px-2.5 text-[14px] text-[#e6e5e3] placeholder-[#7b7a79] focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="mr-2 flex h-6 w-6 items-center justify-center rounded-[8px] text-[#9f9e9d] hover:bg-white/[0.06] hover:text-[#e6e5e3]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              !searchFocused && (
                <kbd className="pointer-events-none mr-2.5 rounded-[4px] border border-white/10 bg-white/[0.04] px-1.5 py-0.5 tabular-nums text-[11px] leading-none text-[#9f9e9d]">
                  /
                </kbd>
              )
            )}
          </div>

          <button
            type="button"
            disabled={simulating}
            onClick={onSimulate}
            className="inline-flex h-[40px] shrink-0 items-center gap-1.5 rounded-[10px] px-3 text-[14px] font-medium text-[#9f9e9d] transition-colors duration-200 hover:bg-white/[0.05] hover:text-[#e6e5e3] disabled:opacity-50"
          >
            <Zap className="h-4 w-4 text-[#9f9e9d]" strokeWidth={1.8} />
            <span>{simulating ? "Simulating…" : "Test Signal"}</span>
          </button>
        </div>
      </div>

      {/* Resend 4-Col KPI Strip inside #191919 rounded-full container */}
      <div className="grid grid-cols-2 divide-y divide-white/[0.06] rounded-[16px] border border-[#383836] bg-[#191919] md:grid-cols-4 md:divide-x md:divide-y-0">
        <div className="px-6 py-5">
          <div className="text-[12px] font-medium text-[#9f9e9d]">Pairs</div>
          <div className="mt-1.5 tabular-nums text-[24px] font-medium leading-7  text-[#e6e5e3]">
            {tokens.length}
          </div>
        </div>
        <div className="px-6 py-5">
          <div className="text-[12px] font-medium text-[#9f9e9d]">Active Strategies</div>
          <div className="mt-1.5 tabular-nums text-[24px] font-medium leading-7  text-[#e6e5e3]">
            {activeStrategies}
            <span className="text-[16px] text-[#7b7a79]"> / {totalStrategies}</span>
          </div>
        </div>
        <div className="px-6 py-5">
          <div className="text-[12px] font-medium text-[#9f9e9d]">Open Shadow</div>
          <div className="mt-1.5 tabular-nums text-[24px] font-medium leading-7  text-[#e6e5e3]">
            {openShadowCount}
          </div>
        </div>
        <div className="px-6 py-5">
          <div className="text-[12px] font-medium text-[#9f9e9d]">Win Rate</div>
          <div className="mt-1.5 tabular-nums text-[24px] font-medium leading-7  text-[#e6e5e3]">
            {winRatePct !== null ? `${winRatePct.toFixed(1)}%` : "—"}
          </div>
        </div>
      </div>

      {/* Main Data Container — Resend Featured Container with Subtle Purple Glow */}
      <div className="grok-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="border-b border-white/[0.08] bg-[#191919]">
              <tr className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7b7a79]">
                <th className="py-3.5 pl-6 pr-3 font-medium">TOKEN</th>
                <th className="px-3 py-3.5 text-right font-medium">PRICE</th>
                <th className="px-3 py-3.5 text-right font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort("change1mPct")}
                    className={`inline-flex items-center justify-end gap-1 uppercase tracking-[0.06em] transition-colors hover:text-[#e6e5e3] ${
                      sortKey === "change1mPct" ? "text-[#e6e5e3]" : "text-[#7b7a79]"
                    }`}
                  >
                    <span>1M CHANGE</span>
                    {sortKey === "change1mPct" && <SortIcon className="h-3 w-3" />}
                  </button>
                </th>
                <th className="px-3 py-3.5 text-right font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort("liquidityUsd")}
                    className={`inline-flex items-center justify-end gap-1 uppercase tracking-[0.06em] transition-colors hover:text-[#e6e5e3] ${
                      sortKey === "liquidityUsd" ? "text-[#e6e5e3]" : "text-[#7b7a79]"
                    }`}
                  >
                    <span>LIQUIDITY</span>
                    {sortKey === "liquidityUsd" && <SortIcon className="h-3 w-3" />}
                  </button>
                </th>
                <th className="px-3 py-3.5 text-right font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort("poolAgeDays")}
                    className={`inline-flex items-center justify-end gap-1 uppercase tracking-[0.06em] transition-colors hover:text-[#e6e5e3] ${
                      sortKey === "poolAgeDays" ? "text-[#e6e5e3]" : "text-[#7b7a79]"
                    }`}
                  >
                    <span>POOL AGE</span>
                    {sortKey === "poolAgeDays" && <SortIcon className="h-3 w-3" />}
                  </button>
                </th>
                <th className="py-3.5 pl-3 pr-6 text-right font-medium">STATUS</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-white/[0.06]">
              {loading && tokens.length === 0
                ? Array.from({ length: 10 }).map((_, idx) => (
                    <tr key={idx} className="h-[52px]">
                      <td className="py-2.5 pl-6 pr-3">
                        <div className="flex items-center gap-3">
                          <div className="h-7 w-7 shrink-0 rounded-full bg-white/[0.06]" />
                          <div className="space-y-1.5">
                            <div className="h-3.5 w-16 rounded bg-white/[0.06]" />
                            <div className="h-2.5 w-24 rounded bg-white/[0.04]" />
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="ml-auto h-3.5 w-20 rounded bg-white/[0.06]" />
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="ml-auto h-3.5 w-14 rounded bg-white/[0.06]" />
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="ml-auto h-3.5 w-16 rounded bg-white/[0.06]" />
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="ml-auto h-3.5 w-10 rounded bg-white/[0.06]" />
                      </td>
                      <td className="py-2.5 pl-3 pr-6 text-right">
                        <div className="ml-auto h-6 w-16 rounded-full bg-white/[0.06]" />
                      </td>
                    </tr>
                  ))
                : rows.map((t) => {
                    const flash = flashMap[t.mint];
                    const isSignal = recentSignalMints.has(t.mint);
                    const isLive = t.warmedUp && !t.unreliable;
                    const crossedThreshold =
                      isLive &&
                      t.change1mPct !== null &&
                      minActiveChangeThreshold !== null &&
                      t.change1mPct >= minActiveChangeThreshold;

                    return (
                      <tr
                        key={t.mint}
                        className="group transition-colors duration-150 hover:bg-white/[0.025]"
                      >
                        {/* TOKEN: 28px Avatar + 2-Line Stack + Copy CA + External Links */}
                        <td className="py-2.5 pl-6 pr-3">
                          <div className="flex items-center gap-3">
                            <TokenAvatar symbol={t.symbol} imageUrl={t.imageUrl} size={28} />
                            <div className="min-w-0">
                              <div className="truncate text-[14px] font-medium leading-[1.35] text-[#e6e5e3]">
                                {t.symbol}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1 leading-none">
                                <span className="tabular-nums text-[12px] text-[#9f9e9d]">
                                  {shortMint(t.mint)}
                                </span>
                                <CopyMintButton mint={t.mint} />
                                <TokenExternalLinks mint={t.mint} pairUrl={t.pairUrl} />
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* PRICE with 400ms tick flash */}
                        <td className="px-3 py-2.5 text-right">
                          <span
                            key={flash ? `${t.mint}-${flash.seq}` : t.mint}
                            className={`tabular-nums text-[13px] font-medium text-[#e6e5e3] ${
                              flash?.dir === "up"
                                ? "tick-up"
                                : flash?.dir === "down"
                                ? "tick-down"
                                : ""
                            }`}
                          >
                            {formatPrice(t.priceUsd)}
                          </span>
                        </td>

                        {/* 1M CHANGE */}
                        <td className="px-3 py-2.5 text-right">
                          <span
                            className={`tabular-nums text-[13px] font-medium ${
                              isLive ? deltaColor(t.change1mPct) : "text-[#7b7a79]"
                            }`}
                          >
                            {isLive ? formatPct(t.change1mPct, 2) : "—"}
                          </span>
                        </td>

                        {/* LIQUIDITY */}
                        <td className="px-3 py-2.5 text-right tabular-nums text-[13px] text-[#e6e5e3]">
                          {formatUsd(t.liquidityUsd)}
                        </td>

                        {/* POOL AGE */}
                        <td className="px-3 py-2.5 text-right tabular-nums text-[13px] text-[#9f9e9d]">
                          {formatAge(t.poolAgeDays)}
                        </td>

                        {/* STATUS: Resend Pill Badge (rounded-full) */}
                        <td className="py-2.5 pl-3 pr-6 text-right">
                          {isSignal || crossedThreshold ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7b5ffd]/15 px-2.5 py-0.5 tabular-nums text-[12px] font-medium text-[#b3a6ff]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#7b5ffd]" />
                              Signal
                            </span>
                          ) : isLive ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#26c873]/10 px-2.5 py-0.5 tabular-nums text-[12px] font-medium text-[#26c873]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#26c873]" />
                              Live
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ff9704]/10 px-2.5 py-0.5 tabular-nums text-[12px] font-medium text-[#ff9704]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#ff9704]" />
                              Warming
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>

        {!loading && rows.length === 0 && (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <Inbox className="h-5 w-5 text-[#7b7a79]" strokeWidth={1.7} />
            <p className="mt-3 text-[14px] text-[#9f9e9d]">
              {query ? `No tokens matching "${query}".` : "No Solana pairs loaded yet."}
            </p>
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="mt-4 inline-flex h-10 items-center rounded-[10px] border border-white/10 bg-[#191919] px-4 text-[13px] font-medium text-[#e6e5e3] hover:border-white/20 hover:bg-[#282726]"
              >
                Clear search
              </button>
            )}
          </div>
        )}

        {/* Collapsible Recent Triggers Footer Bar */}
        <div className="border-t border-white/[0.08] bg-[#1e1d1d]/30">
          <button
            type="button"
            onClick={() => setTriggersOpen((v) => !v)}
            className="flex h-11 w-full items-center justify-between px-6 text-left text-[13px] text-[#9f9e9d] transition-colors hover:text-[#e6e5e3]"
          >
            <span className="flex items-center gap-2">
              {triggersOpen ? (
                <ChevronDown className="h-3.5 w-3.5 text-[#7b7a79]" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-[#7b7a79]" />
              )}
              <span className="font-medium">Recent Triggers</span>
              <span className="tabular-nums text-[12px] text-[#7b7a79]">({events.length})</span>
            </span>
            {events[0] && (
              <span className="hidden tabular-nums text-[12px] text-[#7b7a79] sm:inline">
                Last: {events[0].symbol} · {events[0].decision} · {formatTime(events[0].ts)}
              </span>
            )}
          </button>

          {triggersOpen && (
            <div className="max-h-52 overflow-auto border-t border-white/[0.06] bg-[#1e1d1d]/50 px-6 py-3">
              {events.length === 0 ? (
                <p className="py-3 text-center text-[13px] text-[#7b7a79]">
                  No trigger evaluations recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-white/[0.05]">
                  {events.slice(0, 20).map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-4 py-2 text-[12px]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 tabular-nums text-[11px] font-medium ${
                            ev.decision === "TRIGGERED"
                              ? "bg-[#26c873]/10 text-[#26c873]"
                              : "bg-[#ff283a]/10 text-[#ff283a]"
                          }`}
                        >
                          {ev.decision}
                        </span>
                        <span className="font-medium text-[#e6e5e3]">{ev.symbol}</span>
                        <span className="truncate text-[#9f9e9d]">{ev.reason}</span>
                      </div>
                      <span className="shrink-0 tabular-nums text-[11.5px] text-[#7b7a79]">
                        {formatTime(ev.ts)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
