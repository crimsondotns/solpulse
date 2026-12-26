import { memo, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Search, X, Zap } from "lucide-react";
import type { LiveTokenSnapshot, TriggerEvent } from "@/lib/solpulse/types";
import { deltaTone, formatAge, formatCount, formatPct, formatPrice, formatTime, formatUsd, toneClass } from "@/lib/solpulse/format";
import { fill, useI18n } from "@/lib/solpulse/i18n";
import { useBench } from "@/lib/solpulse/store";
import { CHAIN_IDS, CHAINS, splitCoin, type ChainId } from "@/lib/solpulse/chains";
import { ChainIcon, CopyMintButton, PairSocials, TokenAvatar, TokenLinks } from "./primitives";
import { PairPage } from "./pair-page";
import { Sheet } from "./sheet";

type SortKey =
  | "change1mPct"
  | "change1hPct"
  | "change6hPct"
  | "change24hPct"
  | "volume24hUsd"
  | "traders24h"
  | "liquidityUsd"
  | "poolAgeDays";

interface LiveFeedProps {
  tokens: LiveTokenSnapshot[];
  events: TriggerEvent[];
  simulating: boolean;
  onSimulate: () => void;
  simNotice: string | null;
  onSnipe: (mint: string) => void;
}

export function LiveFeed(props: LiveFeedProps) {
  const { t, tr } = useI18n();
  const {
    tokens,
    events,
      simulating,
    onSimulate,
    simNotice,
    onSnipe,
  } = props;

  const [query, setQuery] = useState("");
  const [panel, setPanel] = useState<"tape" | "decisions">("tape");
  const [readFilter, setReadFilter] = useState<"all" | "unread" | "read">("all");
  const [focused, setFocused] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("liquidityUsd");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [picked, setPicked] = useState<string | null>(null);
  const [chain, setChain] = useState<ChainId | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const prevPrices = useRef<Map<string, number>>(new Map());
  const [flash, setFlash] = useState<Record<string, "up" | "down">>({});

  useEffect(() => {
    const updates: Record<string, "up" | "down"> = {};
    let changed = false;
    for (const token of tokens) {
      const prev = prevPrices.current.get(token.mint);
      if (prev !== undefined && prev > 0 && token.priceUsd > 0 && token.priceUsd !== prev) {
        updates[token.mint] = token.priceUsd > prev ? "up" : "down";
        changed = true;
      }
      prevPrices.current.set(token.mint, token.priceUsd);
    }
    if (changed) setFlash((current) => ({ ...current, ...updates }));
  }, [tokens]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
      if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        searchRef.current?.focus();
      } else if (event.key === "Escape" && document.activeElement === searchRef.current) {
        if (query) setQuery("");
        else searchRef.current?.blur();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [query]);

  const recentSignals = useMemo(() => {
    const cutoff = Date.now() - 60_000;
    return new Set(events.filter((event) => event.decision === "TRIGGERED" && event.ts >= cutoff).map((event) => event.mint));
  }, [events]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = tokens.filter(
      (token) =>
        (!chain || splitCoin(token.mint).chain === chain) &&
        (!q ||
          token.symbol.toLowerCase().includes(q) ||
          token.name.toLowerCase().includes(q) ||
          token.mint.toLowerCase().includes(q)),
    );
    const dir = sortDir === "desc" ? -1 : 1;
    return [...filtered].sort((a, b) => {
      const av = typeof a[sortKey] === "number" ? a[sortKey] : -999999;
      const bv = typeof b[sortKey] === "number" ? b[sortKey] : -999999;
      return (av - bv) * dir;
    });
  }, [tokens, query, chain, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((dir) => (dir === "desc" ? "asc" : "desc"));
    else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const SortIcon = sortDir === "desc" ? ArrowDown : ArrowUp;
  const readEventIds = useBench((state) => state.readEventIds);
  const feedLive = useBench((state) => state.feedLive);
  const feedError = useBench((state) => state.feedError);
  const markEventRead = useBench((state) => state.markEventRead);
  const markEventUnread = useBench((state) => state.markEventUnread);
  const markAllEventsRead = useBench((state) => state.markAllEventsRead);
  const readSet = useMemo(() => new Set(readEventIds), [readEventIds]);
  const unread = events.filter((event) => !readSet.has(event.id));
  const newest = unread[0] ?? null;
  const shownDecisions =
    readFilter === "unread" ? unread : readFilter === "read" ? events.filter((event) => readSet.has(event.id)) : events;
  const opened = picked ? (tokens.find((token) => token.mint === picked) ?? null) : null;

  if (panel === "tape" && opened)
    return (
      <PairPage
        token={opened}
        event={events.find((item) => item.mint === opened.mint) ?? null}
        notice={simNotice}
        onBack={() => setPicked(null)}
        onSnipe={() => onSnipe(opened.mint)}
      />
    );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="sticky top-0 z-20 bg-canvas px-4 py-4 md:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div role="tablist" aria-label={t.pairsSections} className="flex items-baseline gap-6">
            <button
              type="button"
              role="tab"
              aria-selected={panel === "tape"}
              onClick={() => {
                setPanel("tape");
                setPicked(null);
              }}
              className={`text-2xl ${panel === "tape" ? "font-medium text-ink" : "text-mute"}`}
            >
              {t.pairs}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={panel === "decisions"}
              onClick={() => setPanel("decisions")}
              className={`inline-flex items-baseline gap-2 text-2xl ${panel === "decisions" ? "font-medium text-ink" : "text-mute"}`}
            >
              {t.decisions}
              {unread.length > 0 ? <span className="text-sm font-normal">{unread.length}</span> : null}
            </button>
          </div>
          {panel === "tape" ? (
            <div className="flex w-full items-center gap-2 lg:w-auto">
              <div className="composer flex h-9 min-w-0 flex-1 items-center gap-2 px-4 lg:w-72 lg:flex-none">
                <Search className="size-4 shrink-0 text-mute" strokeWidth={1.5} />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  placeholder={t.searchPlaceholder}
                  className="h-full min-w-0 flex-1 bg-transparent text-base leading-6 outline-none placeholder:text-mute"
                />
                {query ? (
                  <button type="button" aria-label={t.clearSearch} onClick={() => setQuery("")} className="text-mute">
                    <X className="size-4" strokeWidth={1.5} />
                  </button>
                ) : !focused ? (
                  <kbd className="num hidden text-xs text-mute sm:inline">/</kbd>
                ) : null}
              </div>
              <button type="button" onClick={onSimulate} disabled={simulating} className="btn-line shrink-0">
                <Zap className="size-4" strokeWidth={1.5} />
                {simulating ? t.testing : t.testSignal}
              </button>
            </div>
          ) : (
            <div role="group" aria-label={t.readState} className="flex gap-2">
              {(
                [
                  ["all", t.all],
                  ["unread", t.unread],
                  ["read", t.read],
                ] as const
              ).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={readFilter === id} onClick={() => setReadFilter(id)} className="chip">
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
        {panel === "tape" ? (
          <div role="group" aria-label={t.chain} className="mt-4 flex gap-2 overflow-x-auto">
            <button type="button" aria-pressed={!chain} onClick={() => setChain(null)} className="chip shrink-0">
              {t.allChains}
            </button>
            {CHAIN_IDS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={chain === id}
                onClick={() => setChain(chain === id ? null : id)}
                className="chip inline-flex shrink-0 items-center gap-1.5"
              >
                <ChainIcon chain={id} className="size-4" />
                {CHAINS[id].name}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div key={panel} className={`panel-in flex min-h-0 flex-1 flex-col gap-6 px-4 py-6 md:px-8 ${panel === "tape" ? "overflow-hidden" : "overflow-y-auto"}`}>
        {panel === "decisions" ? (
          <p className="max-w-prose text-pretty text-base leading-6 text-mute">
            {unread.length > 0
              ? fill(t.unreadIntro, { count: unread.length })
              : events.length === 0
                ? t.noDecisions
                : t.allRead}
          </p>
        ) : simNotice ? (
          <p className="text-base">{tr(simNotice)}</p>
        ) : null}

      {panel === "tape" ? (
          <Sheet tape>
            {!feedLive && !feedError ? (
              <TapeSkeleton />
            ) : !feedLive ? (
              <p className="px-1 py-6 text-base text-mute">{tr("DEX Screener did not answer.")}</p>
            ) : (
            <div className="tape-grid" role="table">
              <div className="tape-row tape-head" role="row">
                <div className="tape-pair" role="columnheader">
                  <span className="col-span-3">{t.pair}</span>
                  <span className="size-9 shrink-0" aria-hidden="true" />
                </div>
                <SortHead label={t.m5} title={t.m5Title} active={sortKey === "change1mPct"} onClick={() => toggleSort("change1mPct")} icon={SortIcon} />
                <SortHead label={t.h1} title={t.h1Title} active={sortKey === "change1hPct"} onClick={() => toggleSort("change1hPct")} icon={SortIcon} />
                <SortHead label={t.h6} title={t.h6Title} active={sortKey === "change6hPct"} onClick={() => toggleSort("change6hPct")} icon={SortIcon} />
                <SortHead label={t.h24} title={t.h24Title} active={sortKey === "change24hPct"} onClick={() => toggleSort("change24hPct")} icon={SortIcon} />
                <div className="tape-num" role="columnheader">{t.price}</div>
                <SortHead label={t.volume} title={t.volumeTitle} active={sortKey === "volume24hUsd"} onClick={() => toggleSort("volume24hUsd")} icon={SortIcon} />
                <SortHead label={t.traders} title={t.tradersTitle} active={sortKey === "traders24h"} onClick={() => toggleSort("traders24h")} icon={SortIcon} />
                <SortHead label={t.liquidity} active={sortKey === "liquidityUsd"} onClick={() => toggleSort("liquidityUsd")} icon={SortIcon} />
                <SortHead label={t.age} active={sortKey === "poolAgeDays"} onClick={() => toggleSort("poolAgeDays")} icon={SortIcon} />
                <div className="tape-links" role="columnheader">{t.links}</div>
              </div>
              {rows.length === 0 ? (
                <div className="tape-row" role="row">
                  <div className="tape-empty" role="cell">
                    {query ? fill(t.noMatch, { query }) : t.noPairs}{" "}
                    {query ? (
                      <button type="button" onClick={() => setQuery("")} className="text-ink underline underline-offset-4">
                        {t.clear}
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : (
                rows.map((token, index) => (
                  <TokenRow
                    key={token.mint}
                    rank={index + 1}
                    token={token}
                    flash={flash[token.mint]}
                    signal={recentSignals.has(token.mint)}
                    onSelect={setPicked}
                  />
                ))
              )}
            </div>
            )}
          </Sheet>
      ) : (
        <div className="space-y-5">
          {newest ? (
            <div className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-base">
                <span className="font-medium">{fill(t.unreadCount, { count: unread.length })}</span> {newest.symbol}{" "}
                {newest.decision === "TRIGGERED" ? t.enteredOnPaper : t.wasRejected}
              </p>
              <button type="button" onClick={() => markAllEventsRead()} className="btn-line shrink-0">
                {t.markAllRead}
              </button>
            </div>
          ) : null}
          {shownDecisions.length === 0 ? (
            <p className="text-base leading-6 text-mute">
              {events.length === 0 ? t.nothingYet : readFilter === "unread" ? t.nothingUnread : t.nothingInFilter}
            </p>
          ) : (
            <ol>
              {shownDecisions.map((event) => {
                const read = readSet.has(event.id);
                return (
                  <li key={event.id} className="flex items-start gap-3 border-b border-line py-4">
                    <span className={`mt-2 size-1.5 shrink-0 rounded-full ${read ? "bg-transparent" : "bg-ink"}`} aria-hidden="true" />
                    <TokenAvatar symbol={event.symbol} mint={event.mint} />
                    <button type="button" onClick={() => markEventRead(event.id)} className="min-w-0 flex-1 text-left">
                      <p className={`flex min-w-0 items-baseline gap-1 text-base ${read ? "text-mute" : ""}`}>
                        <span className="truncate font-medium" data-tip={event.symbol}>{event.symbol}</span>
                        <span className={`shrink-0 ${event.decision === "TRIGGERED" ? "text-up" : "text-down"}`}>
                          {event.decision === "TRIGGERED" ? t.enteredOnPaper : t.wasRejected}
                        </span>
                      </p>
                      <p className="mt-1 truncate text-sm leading-5 text-mute" data-tip={`${tr(event.profileName)} · ${tr(event.reason)}`}>
                        {tr(event.profileName)} · {tr(event.reason)}
                      </p>
                      <p className="num mt-2 text-xs text-mute">
                        {formatPct(event.change1mPct)} {fill(t.eventAt, { time: formatTime(event.ts) })}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => (read ? markEventUnread(event.id) : markEventRead(event.id))}
                      className="shrink-0 text-sm text-mute hover:text-ink"
                    >
                      {read ? t.setUnread : t.setRead}
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
      </div>
    </div>
  );
}

function TapeSkeleton() {
  return (
    <div className="tape-grid" aria-hidden="true">
      {Array.from({ length: 12 }, (_, index) => (
        <div className="tape-row" key={index}>
          <div className="tape-pair">
            <span className="shimmer h-3 w-6 rounded-full" />
            <span className="shimmer size-7 rounded-full" />
            <span className="flex min-w-0 flex-1 flex-col gap-2">
              <span className="shimmer h-3 w-24 rounded-full" />
              <span className="shimmer h-3 w-16 rounded-full" />
            </span>
            <span className="size-9 shrink-0" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-12 rounded-full" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-12 rounded-full" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-12 rounded-full" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-12 rounded-full" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-14 rounded-full" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-16 rounded-full" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-10 rounded-full" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-14 rounded-full" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-10 rounded-full" />
          </div>
          <div className="tape-links">
            <span className="shimmer size-4 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

function SortHead({
  label,
  title,
  active,
  onClick,
  icon: Icon,
}: {
  label: string;
  title?: string;
  active: boolean;
  onClick: () => void;
  icon: typeof ArrowDown;
}) {
  return (
    <div className="tape-num" role="columnheader">
      <button type="button" data-tip={title} onClick={onClick} className={`inline-flex w-full items-center justify-end gap-1 ${active ? "text-ink" : ""}`}>
        {active ? <Icon className="size-3" strokeWidth={1.5} /> : null}
        {label}
      </button>
    </div>
  );
}

function tokenStatus(token: LiveTokenSnapshot, signal: boolean) {
  if (signal) return "signal" as const;
  if (token.warmedUp && !token.unreliable) return "live" as const;
  return "warming" as const;
}

function PriceCell({ token, flash }: { token: LiveTokenSnapshot; flash?: "up" | "down" }) {
  return (
    <span key={`${token.mint}-${token.lastTickTs}`} className={`tabular-nums ${flash === "up" ? "tick-up" : flash === "down" ? "tick-down" : "text-ink"}`}>
      {formatPrice(token.priceUsd)}
    </span>
  );
}

/** Hundreds of rows, and the store ticks every second: a row draws again only when its own data changed. */
const TokenRow = memo(function TokenRow({
  rank,
  token,
  flash,
  signal,
  onSelect,
}: {
  rank: number;
  token: LiveTokenSnapshot;
  flash?: "up" | "down";
  signal: boolean;
  onSelect: (mint: string) => void;
}) {
  const { t, lang } = useI18n();
  const live = token.warmedUp && !token.unreliable;
  const status = tokenStatus(token, signal);
  return (
    <div role="row" onClick={() => onSelect(token.mint)} className="tape-row group cursor-pointer">
      <div className="tape-pair" role="cell">
        <span className="shrink-0 text-xs tabular-nums text-mute">#{rank}</span>
        <TokenAvatar symbol={token.symbol} mint={token.mint} />
        <div className="min-w-0 flex-1 overflow-hidden">
          <p className="flex min-w-0 items-center gap-1 font-medium">
            <span className="truncate" data-tip={token.symbol}>{token.symbol}</span>
            {status === "signal" ? <span className="shrink-0 font-normal text-up">{t.signal}</span> : null}
            {status === "warming" ? <span className="shrink-0 font-normal text-warn">{t.warming}</span> : null}
          </p>
          <p className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-xs text-mute" data-tip={token.name}>{token.name}</span>
            <PairSocials socials={token.socials} />
          </p>
        </div>
        <span className={`inline-flex size-9 shrink-0 items-center justify-center ${"opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"}`}>
          <CopyMintButton mint={token.mint} />
        </span>
      </div>
      <div className={`tape-num font-medium ${live ? toneClass(deltaTone(token.change1mPct)) : "text-mute"}`} role="cell">
        {live ? formatPct(token.change1mPct) : "—"}
      </div>
      <div className={`tape-num font-medium ${toneClass(deltaTone(token.change1hPct))}`} role="cell">{formatPct(token.change1hPct)}</div>
      <div className={`tape-num font-medium ${toneClass(deltaTone(token.change6hPct))}`} role="cell">{formatPct(token.change6hPct)}</div>
      <div className={`tape-num font-medium ${toneClass(deltaTone(token.change24hPct))}`} role="cell">{formatPct(token.change24hPct)}</div>
      <div className="tape-num" role="cell">
        <PriceCell token={token} flash={flash} />
      </div>
      <div className="tape-num text-mute" role="cell">{formatUsd(token.volume24hUsd)}</div>
      <div className="tape-num text-mute" role="cell">{formatCount(token.traders24h)}</div>
      <div className="tape-num text-mute" role="cell">{formatUsd(token.liquidityUsd)}</div>
      <div className="tape-num text-mute" role="cell">{formatAge(token.poolAgeDays, lang)}</div>
      <div className="tape-links" role="cell">
        <TokenLinks mint={token.mint} pairUrl={token.pairUrl} />
      </div>
    </div>
  );
});
