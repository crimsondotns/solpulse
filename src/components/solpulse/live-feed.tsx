import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Search, X, Zap } from "lucide-react";
import type { ClientProfile, LiveTokenSnapshot, TriggerEvent } from "@/lib/solpulse/types";
import { deltaTone, formatAge, formatCount, formatPct, formatPrice, formatTime, formatUsd, toneClass } from "@/lib/solpulse/format";
import { shortAddress } from "@/lib/solpulse/phantom";
import { useBench } from "@/lib/solpulse/store";
import { swapSolForMint } from "@/lib/solpulse/swap";
import { useTheme } from "@/lib/solpulse/theme";
import { ConfirmDialog, CopyMintButton, OutboundLink, TokenAvatar, TokenLinks } from "./primitives";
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
  profiles: ClientProfile[];
  simulating: boolean;
  onSimulate: () => void;
  simNotice: string | null;
  wallet: string | null;
  canConnect: boolean;
  onConnect: () => void;
  onSnipe: (mint: string) => void;
}

export function LiveFeed(props: LiveFeedProps) {
  const {
    tokens,
    events,
    profiles,
    simulating,
    onSimulate,
    simNotice,
    wallet,
    canConnect,
    onConnect,
    onSnipe,
  } = props;

  const [query, setQuery] = useState("");
  const [panel, setPanel] = useState<"tape" | "decisions">("tape");
  const [readFilter, setReadFilter] = useState<"all" | "unread" | "read">("all");
  const [focused, setFocused] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("liquidityUsd");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [picked, setPicked] = useState<string | null>(null);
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

  const threshold = useMemo(() => {
    const enabled = profiles.filter((profile) => profile.enabled);
    if (enabled.length === 0) return null;
    return Math.min(...enabled.map((profile) => profile.minChange1mPct));
  }, [profiles]);

  const recentSignals = useMemo(() => {
    const cutoff = Date.now() - 60_000;
    return new Set(events.filter((event) => event.decision === "TRIGGERED" && event.ts >= cutoff).map((event) => event.mint));
  }, [events]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? tokens.filter(
          (token) =>
            token.symbol.toLowerCase().includes(q) ||
            token.name.toLowerCase().includes(q) ||
            token.mint.toLowerCase().includes(q),
        )
      : tokens;
    const dir = sortDir === "desc" ? -1 : 1;
    return [...filtered].sort((a, b) => {
      const av = typeof a[sortKey] === "number" ? a[sortKey] : -999999;
      const bv = typeof b[sortKey] === "number" ? b[sortKey] : -999999;
      return (av - bv) * dir;
    });
  }, [tokens, query, sortKey, sortDir]);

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

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="sticky top-0 z-20 bg-canvas px-4 py-4 md:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div role="tablist" aria-label="Pairs sections" className="flex items-baseline gap-6">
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
              Pairs
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={panel === "decisions"}
              onClick={() => setPanel("decisions")}
              className={`inline-flex items-baseline gap-2 text-2xl ${panel === "decisions" ? "font-medium text-ink" : "text-mute"}`}
            >
              Decisions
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
                  placeholder="Symbol or mint"
                  className="h-full min-w-0 flex-1 bg-transparent text-base leading-6 outline-none placeholder:text-mute"
                />
                {query ? (
                  <button type="button" aria-label="Clear search" onClick={() => setQuery("")} className="text-mute">
                    <X className="size-4" strokeWidth={1.5} />
                  </button>
                ) : !focused ? (
                  <kbd className="num hidden text-xs text-mute sm:inline">/</kbd>
                ) : null}
              </div>
              <button type="button" onClick={onSimulate} disabled={simulating} className="btn-line shrink-0">
                <Zap className="size-4" strokeWidth={1.5} />
                {simulating ? "Testing" : "Test signal"}
              </button>
            </div>
          ) : (
            <div role="group" aria-label="Read state" className="flex gap-2">
              {(
                [
                  ["all", "All"],
                  ["unread", "Unread"],
                  ["read", "Read"],
                ] as const
              ).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={readFilter === id} onClick={() => setReadFilter(id)} className="chip">
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div key={panel} className={`panel-in flex min-h-0 flex-1 flex-col gap-6 px-4 py-6 md:px-8 ${panel === "tape" && !opened ? "overflow-hidden" : "overflow-y-auto"}`}>
        {panel === "decisions" ? (
          <p className="max-w-prose text-pretty text-base leading-6 text-mute">
            {unread.length > 0
              ? `${unread.length} still unread. Open one to mark it read, or clear the banner.`
              : events.length === 0
                ? "No decision yet. A rule has to cross, or you can run Test signal from Pairs."
                : "Everything here has been read."}
          </p>
        ) : simNotice ? (
          <p className="text-base">{simNotice}</p>
        ) : null}

      {panel === "tape" && opened ? (
        <PairPage
          token={opened}
          event={events.find((item) => item.mint === opened.mint) ?? null}
          wallet={wallet}
          canConnect={canConnect}
          onBack={() => setPicked(null)}
          onConnect={onConnect}
          onSnipe={() => onSnipe(opened.mint)}
        />
      ) : panel === "tape" ? (
          <Sheet tape>
            {!feedLive && !feedError ? (
              <TapeSkeleton />
            ) : !feedLive ? (
              <p className="px-1 py-6 text-base text-mute">DEX Screener did not answer.</p>
            ) : (
            <div className="tape-grid" role="table">
              <div className="tape-row tape-head" role="row">
                <div className="tape-pair" role="columnheader">
                  <span className="col-span-3">Pair</span>
                  <span className="size-9 shrink-0" aria-hidden="true" />
                </div>
                <SortHead label="5m" title="5 minute change" active={sortKey === "change1mPct"} onClick={() => toggleSort("change1mPct")} icon={SortIcon} />
                <SortHead label="1h" title="1 hour change" active={sortKey === "change1hPct"} onClick={() => toggleSort("change1hPct")} icon={SortIcon} />
                <SortHead label="6h" title="6 hour change" active={sortKey === "change6hPct"} onClick={() => toggleSort("change6hPct")} icon={SortIcon} />
                <SortHead label="24h" title="24 hour change" active={sortKey === "change24hPct"} onClick={() => toggleSort("change24hPct")} icon={SortIcon} />
                <div className="tape-num" role="columnheader">Price</div>
                <SortHead label="Volume" title="24 hour volume" active={sortKey === "volume24hUsd"} onClick={() => toggleSort("volume24hUsd")} icon={SortIcon} />
                <SortHead label="Traders" title="24 hour traders" active={sortKey === "traders24h"} onClick={() => toggleSort("traders24h")} icon={SortIcon} />
                <SortHead label="Liquidity" active={sortKey === "liquidityUsd"} onClick={() => toggleSort("liquidityUsd")} icon={SortIcon} />
                <SortHead label="Age" active={sortKey === "poolAgeDays"} onClick={() => toggleSort("poolAgeDays")} icon={SortIcon} />
                <div className="tape-links" role="columnheader">Links</div>
              </div>
              {rows.length === 0 ? (
                <div className="tape-row" role="row">
                  <div className="tape-empty" role="cell">
                    {query ? `Nothing matches “${query}”.` : "No pairs in the bench yet."}{" "}
                    {query ? (
                      <button type="button" onClick={() => setQuery("")} className="text-ink underline underline-offset-4">
                        Clear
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
                    threshold={threshold}
                    selected={false}
                    onSelect={() => setPicked(token.mint)}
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
                <span className="font-medium">{unread.length} unread.</span> {newest.symbol}{" "}
                {newest.decision === "TRIGGERED" ? "entered on paper" : "was rejected"}.
              </p>
              <button type="button" onClick={() => markAllEventsRead()} className="btn-line shrink-0">
                Mark read
              </button>
            </div>
          ) : null}
          {shownDecisions.length === 0 ? (
            <p className="text-base leading-6 text-mute">
              {events.length === 0 ? "Nothing to read yet." : readFilter === "unread" ? "Nothing unread." : "Nothing in this filter."}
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
                        <span className="truncate font-medium" title={event.symbol}>{event.symbol}</span>
                        <span className={`shrink-0 ${event.decision === "TRIGGERED" ? "text-up" : "text-down"}`}>
                          {event.decision === "TRIGGERED" ? "entered on paper" : "was rejected"}
                        </span>
                      </p>
                      <p className="mt-1 truncate text-sm leading-5 text-mute" title={`${event.profileName}. ${event.reason}`}>
                        {event.profileName}. {event.reason}
                      </p>
                      <p className="num mt-2 text-xs text-mute">
                        {formatPct(event.change1mPct)} at {formatTime(event.ts)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => (read ? markEventUnread(event.id) : markEventRead(event.id))}
                      className="shrink-0 text-sm text-mute hover:text-ink"
                    >
                      {read ? "Unread" : "Read"}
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
      <button type="button" title={title ?? label} onClick={onClick} className={`inline-flex w-full items-center justify-end gap-1 ${active ? "text-ink" : ""}`}>
        {active ? <Icon className="size-3" strokeWidth={1.5} /> : null}
        {label}
      </button>
    </div>
  );
}

function tokenStatus(token: LiveTokenSnapshot, signal: boolean, threshold: number | null) {
  const crossed =
    token.warmedUp &&
    !token.unreliable &&
    token.change1mPct !== null &&
    threshold !== null &&
    token.change1mPct >= threshold;
  if (signal || crossed) return "signal" as const;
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

function TokenRow({
  rank,
  token,
  flash,
  signal,
  threshold,
  selected,
  onSelect,
}: {
  rank: number;
  token: LiveTokenSnapshot;
  flash?: "up" | "down";
  signal: boolean;
  threshold: number | null;
  selected: boolean;
  onSelect: () => void;
}) {
  const live = token.warmedUp && !token.unreliable;
  const status = tokenStatus(token, signal, threshold);
  return (
    <div role="row" aria-selected={selected} onClick={onSelect} className="tape-row group cursor-pointer">
      <div className="tape-pair" role="cell">
        <span className="w-6 shrink-0 text-xs tabular-nums text-mute">#{rank}</span>
        <TokenAvatar symbol={token.symbol} mint={token.mint} />
        <div className="min-w-0 flex-1 overflow-hidden">
          <p className="flex min-w-0 items-center gap-1 font-medium">
            <span className="truncate" title={token.symbol}>{token.symbol}</span>
            {status === "signal" ? <span className="shrink-0 font-normal text-up">Signal</span> : null}
            {status === "warming" ? <span className="shrink-0 font-normal text-warn">Warming</span> : null}
          </p>
          <p className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-xs text-mute" title={token.name}>{token.name}</span>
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
      <div className="tape-num text-mute" role="cell">{formatAge(token.poolAgeDays)}</div>
      <div className="tape-links" role="cell">
        <TokenLinks mint={token.mint} pairUrl={token.pairUrl} />
      </div>
    </div>
  );
}

function PairSocials({ socials }: { socials: LiveTokenSnapshot["socials"] }) {
  if (!socials?.length) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-mute">
      {socials.map((social) => (
        <OutboundLink
          key={social.kind}
          href={social.url}
          aria-label={social.kind}
          onClick={(event) => event.stopPropagation()}
          className="text-mute hover:text-ink"
        >
          <SocialGlyph kind={social.kind} />
        </OutboundLink>
      ))}
    </span>
  );
}

function SocialGlyph({ kind }: { kind: LiveTokenSnapshot["socials"][number]["kind"] }) {
  if (kind === "x") {
    return (
      <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
        <path fill="currentColor" d="M9.3 7.1 13.6 2h-1.2L8.8 6.3 5.7 2H2.2l4.5 6.6L2.2 14h1.2l3.9-4.6 3.3 4.6h3.5L9.3 7.1Zm-1.4 1.6-.5-.6-3.6-5.1h1.5l2.9 4.2.5.6 3.8 5.4H11L7.9 8.7Z" />
      </svg>
    );
  }
  if (kind === "telegram") {
    return (
      <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
        <path fill="currentColor" d="M14.3 2.4 1.8 7.2c-.8.3-.8.8-.1 1l3.2 1 7.4-4.7c.4-.2.7 0 .4.3l-6 5.4-.2 3.2c.3 0 .5-.1.6-.3l1.6-1.5 3.3 2.4c.6.3 1 .2 1.2-.6l2.1-10c.2-.9-.3-1.3-1-.1Z" />
      </svg>
    );
  }
  if (kind === "instagram") {
    return (
      <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
        <path fill="currentColor" d="M8 4.6A3.4 3.4 0 1 0 11.4 8 3.4 3.4 0 0 0 8 4.6Zm0 5.6A2.2 2.2 0 1 1 10.2 8 2.2 2.2 0 0 1 8 10.2ZM11.7 4.5a.8.8 0 1 1 .8-.8.8.8 0 0 1-.8.8ZM14 5.3a3.3 3.3 0 0 0-.9-2.4 3.3 3.3 0 0 0-2.4-.9c-.9 0-1.2 0-3.7 0s-2.8 0-3.7.1a3.3 3.3 0 0 0-2.4.9 3.3 3.3 0 0 0-.9 2.4c0 .9 0 1.2-.1 3.7s0 2.8.1 3.7a3.3 3.3 0 0 0 .9 2.4 3.3 3.3 0 0 0 2.4.9c.9 0 1.2 0 3.7 0s2.8 0 3.7-.1a3.3 3.3 0 0 0 2.4-.9 3.3 3.3 0 0 0 .9-2.4c0-.9 0-1.2.1-3.7s0-2.8-.1-3.7Zm-1.2 7.3a1.9 1.9 0 0 1-1.1 1.1c-.7.3-2.5.2-3.7.2s-3 0-3.7-.2a1.9 1.9 0 0 1-1.1-1.1c-.3-.7-.2-2.5-.2-3.7s0-3 .2-3.7a1.9 1.9 0 0 1 1.1-1.1c.7-.3 2.5-.2 3.7-.2s3 0 3.7.2a1.9 1.9 0 0 1 1.1 1.1c.3.7.2 2.5.2 3.7s0 3-.2 3.7Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
      <circle cx="8" cy="8" r="5.2" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path fill="none" stroke="currentColor" strokeWidth="1.3" d="M2.8 8h10.4M8 2.8c1.6 1.5 1.6 8.9 0 10.4M8 2.8c-1.6 1.5-1.6 8.9 0 10.4" />
    </svg>
  );
}

function PairPage({
  token,
  event,
  wallet,
  canConnect,
  onBack,
  onConnect,
  onSnipe,
}: {
  token: LiveTokenSnapshot;
  event: TriggerEvent | null;
  wallet: string | null;
  canConnect: boolean;
  onBack: () => void;
  onConnect: () => void;
  onSnipe: () => void;
}) {
  const { theme } = useTheme();
  const liveSwap = useBench((state) => state.liveSwap);
  const [chartReady, setChartReady] = useState(false);
  const [confirmSnipe, setConfirmSnipe] = useState(false);
  const [swapError, setSwapError] = useState<string | null>(null);
  const [swapping, setSwapping] = useState(false);
  const live = token.warmedUp && !token.unreliable;
  const authorities =
    token.mintAuthorityRevoked && token.freezeAuthorityRevoked
      ? "Mint and freeze authorities are revoked."
      : token.mintAuthorityRevoked === false || token.freezeAuthorityRevoked === false
        ? "An authority is still set."
        : null;
  useEffect(() => {
    setChartReady(false);
  }, [token.pairUrl]);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-8 xl:flex-row">
      <article className="w-full shrink-0 xl:max-w-sm">
      <button type="button" onClick={onBack} aria-label="Back" className="inline-flex size-9 items-center justify-center rounded-full text-mute hover:bg-wash hover:text-ink">
        <ArrowLeft className="size-5" strokeWidth={1.5} />
      </button>
      <div className="mt-6 flex items-center gap-3">
        <TokenAvatar symbol={token.symbol} mint={token.mint} />
        <div className="min-w-0">
          <h2 className="truncate text-2xl font-medium" title={token.symbol}>{token.symbol}</h2>
          <p className="flex min-w-0 items-center gap-1.5 text-base text-mute">
            <span className="truncate" title={token.name}>{token.name}</span>
            <PairSocials socials={token.socials} />
          </p>
        </div>
      </div>
      <p className={`mt-6 text-xl font-medium tabular-nums ${live ? toneClass(deltaTone(token.change1mPct)) : "text-mute"}`}>
        {live ? formatPct(token.change1mPct) : "—"}
      </p>
      <p className="text-base text-mute">in five minutes</p>
      <p className="mt-2 text-base tabular-nums">{formatPrice(token.priceUsd)}</p>
      <p className="mt-4 max-w-prose text-base leading-6 text-mute">
        {live
          ? `The pool is ${formatAge(token.poolAgeDays)} old, with ${formatUsd(token.liquidityUsd)} of liquidity and a ${formatUsd(token.marketCapUsd)} market cap. ${token.uniqueBuyers5m} buyers in five minutes.`
          : `Still warming, so the five-minute move is not used yet. The pool is ${formatAge(token.poolAgeDays)} old with ${formatUsd(token.liquidityUsd)} of liquidity.`}
        {authorities ? ` ${authorities}` : ""}
      </p>
      {event ? (
        <p className="mt-4 max-w-prose text-base leading-6">
          <span className={event.decision === "TRIGGERED" ? "text-up" : "text-down"}>
            {event.decision === "TRIGGERED" ? "Entered on paper" : "Rejected"}
          </span>
          <span className="text-mute">
            {" "}
            at {formatTime(event.ts)}. {event.reason}
          </span>
        </p>
      ) : null}
      <div className="mt-6 space-y-3">
        {wallet ? (
          <button type="button" onClick={() => setConfirmSnipe(true)} className="btn-solid" disabled={swapping}>
            {liveSwap ? "Swap" : "Paper snipe"}
          </button>
        ) : (
          <button type="button" onClick={onConnect} disabled={!canConnect} className="btn-solid">
            Connect Phantom
          </button>
        )}
        <p className="text-base text-mute">
          {swapError
            ? swapError
            : wallet
              ? liveSwap
                ? `Tagged ${shortAddress(wallet)}. Phantom approves the swap.`
                : `Tagged ${shortAddress(wallet)}. Signs nothing.`
              : "Phantom only names the paper fill."}
        </p>
      </div>
      </article>
      <div className="dex-embed">
        {chartReady ? null : <div className="shimmer absolute inset-0" aria-hidden="true" />}
        <iframe
          title={`${token.symbol} on DEX Screener`}
          src={dexEmbed(token.pairUrl, theme)}
          loading="lazy"
          allow="fullscreen"
          onLoad={() => setChartReady(true)}
          className={chartReady ? "" : "opacity-0"}
        />
      </div>
      <ConfirmDialog
        open={confirmSnipe}
        title={liveSwap ? `Swap SOL for ${token.symbol}?` : `Paper snipe ${token.symbol}?`}
        body={
          liveSwap
            ? "Phantom will ask you to sign a real swap. It does not send until you approve."
            : "This opens a paper position at the current price. The entry cannot be undone."
        }
        confirmLabel={liveSwap ? "Swap" : "Paper snipe"}
        onCancel={() => setConfirmSnipe(false)}
        onConfirm={() => {
          setConfirmSnipe(false);
          if (!liveSwap) {
            onSnipe();
            return;
          }
          if (!wallet) return;
          const profile = useBench.getState().profiles.find((item) => item.enabled) ?? useBench.getState().profiles[0];
          setSwapping(true);
          setSwapError(null);
          void swapSolForMint({
            owner: wallet,
            mint: token.mint,
            sol: profile?.tradeSizeSol ?? 0,
            slippagePct: profile?.maxSlippagePct ?? 1,
          })
            .then((signature) => setSwapError(`Sent ${signature.slice(0, 8)}…`))
            .catch((error: unknown) => setSwapError(error instanceof Error ? error.message : "Swap failed."))
            .finally(() => setSwapping(false));
        }}
      />
    </div>
  );
}

function dexEmbed(pairUrl: string, theme: "dark" | "light") {
  const base = pairUrl.split("?")[0];
  const params = new URLSearchParams({
    embed: "1",
    loadChartSettings: "0",
    chartTheme: theme,
    theme,
    chartStyle: "0",
    chartType: "marketCap",
    interval: "15",
  });
  return `${base}?${params.toString()}`;
}
