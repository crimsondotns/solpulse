import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Search, X } from "lucide-react";
import type { LiveTokenSnapshot, TriggerEvent } from "@/lib/solpulse/types";
import { deltaTone, formatAge, formatCount, formatPct, formatPrice, formatUsd, toneClass } from "@/lib/solpulse/format";
import { fill, useI18n } from "@/lib/solpulse/i18n";
import { useBench } from "@/lib/solpulse/store";
import { CHAIN_IDS, CHAINS, dexUrl, splitCoin, type ChainId } from "@/lib/solpulse/chains";
import { ChainIcon, CopyAddressButton, OutboundLink, PairLink, PairSocials, TokenAvatar } from "./primitives";
import { limitsOf, loadFilter, passes, saveFilter, type PairFilter } from "@/lib/solpulse/pair-filter";
import { PairFilterButton } from "./pair-filter";
import { PairPage } from "./pair-page";
import { useSavedSort, type Sort } from "@/lib/solpulse/saved-sort";
import { Sheet } from "./sheet";
import { SurgeMark } from "./surge-mark";
import { useMarks } from "@/lib/solpulse/use-marks";
import type { Surge } from "@/swap/surge";

const SORT_KEYS = [
  "change1mPct",
  "change1hPct",
  "change6hPct",
  "change24hPct",
  "volume24hUsd",
  "traders24h",
  "liquidityUsd",
  "poolAgeDays",
  "marketCapUsd",
  "passed",
] as const;
type SortKey = (typeof SORT_KEYS)[number];
const USUAL: Sort<SortKey> = { key: "liquidityUsd", desc: true };

interface LiveFeedProps {
  tokens: LiveTokenSnapshot[];
  events: TriggerEvent[];
  pair: string | null; // the coin whose page is open
  onOpen: (mint: string) => void;
  onBack: () => void;
  notice: string | null;
  onSnipe: (mint: string) => void;
}

export function LiveFeed(props: LiveFeedProps) {
  const { t, tr } = useI18n();
  const {
    tokens,
    events,
    pair,
    onOpen,
    onBack,
    notice,
    onSnipe,
  } = props;

  const { surges, checks, held } = useMarks();
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [savedSort, setSort] = useSavedSort("pairs", SORT_KEYS);
  const { key: sortKey, desc } = savedSort ?? USUAL;
  const [chain, setChain] = useState<ChainId | null>(null);
  const [filter, setFilter] = useState<PairFilter>({});
  // After the first draw, which has to match the page the server sent.
  useEffect(() => setFilter(loadFilter()), []);
  const changeFilter = (next: PairFilter) => {
    setFilter(next);
    saveFilter(next);
  };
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
    const limits = limitsOf(filter);
    const filtered = tokens.filter(
      (token) =>
        (!chain || splitCoin(token.mint).chain === chain) &&
        passes(token, limits) &&
        (!q ||
          token.symbol.toLowerCase().includes(q) ||
          token.name.toLowerCase().includes(q) ||
          token.mint.toLowerCase().includes(q)),
    );
    const dir = desc ? -1 : 1;
    return [...filtered].sort((a, b) => {
      const value = (token: LiveTokenSnapshot) =>
        (sortKey === "passed" ? checks[token.mint]?.[0] : token[sortKey]) ?? -999999;
      return (value(a) - value(b)) * dir;
    });
  }, [tokens, query, chain, filter, sortKey, desc, checks]);

  const filtering = limitsOf(filter).length > 0;

  const toggleSort = (key: SortKey) => setSort({ key, desc: sortKey === key ? !desc : true });

  const SortIcon = desc ? ArrowDown : ArrowUp;
  const feedLive = useBench((state) => state.feedLive);
  const feedError = useBench((state) => state.feedError);
  // Before the first answer the list holds made-up coins.
  const listed = pair && feedLive ? tokens.find((token) => token.mint === pair) : undefined;
  // A coin can leave the list while its page is open: the page stays, with the last numbers.
  const last = useRef(listed);
  if (listed) last.current = listed;
  const opened = last.current?.mint === pair ? last.current : undefined;

  // Coming back to the list finds it where it was left.
  const top = useRef(0);
  useLayoutEffect(() => {
    const sheet = document.querySelector(".sheet.tape");
    if (pair || !sheet) return;
    sheet.scrollTop = top.current;
    const keep = () => void (top.current = sheet.scrollTop);
    sheet.addEventListener("scroll", keep, { passive: true });
    return () => sheet.removeEventListener("scroll", keep);
  }, [pair]);

  if (opened)
    return (
      <PairPage
        token={opened}
        surge={surges[opened.mint]}
        check={checks[opened.mint]}
        held={held}
        event={events.find((item) => item.mint === opened.mint) ?? null}
        notice={notice}
        onSnipe={() => onSnipe(opened.mint)}
      />
    );

  if (pair)
    return (
      <div className="px-4 py-6 md:px-8">
        <h1 className="text-xl font-medium">{feedLive ? t.pairGone : feedError ? tr("DEX Screener did not answer.") : t.pairLoading}</h1>
        {feedLive || feedError ? (
          <p className="mt-3 flex gap-4 text-sm">
            <button type="button" onClick={onBack} className="underline underline-offset-4">{t.pairs}</button>
            <OutboundLink href={dexUrl(pair)} className="underline underline-offset-4">DEX Screener</OutboundLink>
          </p>
        ) : null}
      </div>
    );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <h1 className="sr-only">{t.pairs}</h1>
      <div className="sticky top-0 z-20 bg-canvas px-4 py-4 md:px-8">
        <div className="flex flex-col gap-4 min-[90rem]:flex-row min-[90rem]:items-center min-[90rem]:justify-between">
          <div role="group" aria-label={t.chain} className="flex min-w-0 gap-2 overflow-x-auto">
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
          <div className="flex items-center gap-2 min-[90rem]:shrink-0">
            <div className="composer flex h-9 min-w-0 flex-1 items-center gap-2 px-4 min-[90rem]:w-64 min-[90rem]:flex-none">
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
            <PairFilterButton filter={filter} onChange={changeFilter} shown={rows.length} total={tokens.length} />
          </div>
        </div>
      </div>

      <div className="panel-in flex min-h-0 flex-1 flex-col gap-6 overflow-hidden px-4 py-6 md:px-8">
        {notice ? (
          <p className="text-base">{tr(notice)}</p>
        ) : null}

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
                <SortHead label={t.marketCap} active={sortKey === "marketCapUsd"} onClick={() => toggleSort("marketCapUsd")} icon={SortIcon} />
                <SortHead label={t.passed} title={t.passedTitle} active={sortKey === "passed"} onClick={() => toggleSort("passed")} icon={SortIcon} />
              </div>
              {rows.length === 0 ? (
                <div className="tape-row" role="row">
                  <div className="tape-empty" role="cell">
                    {query ? fill(t.noMatch, { query }) : filtering ? t.filter.none : t.noPairs}{" "}
                    {query || filtering ? (
                      <button type="button" onClick={() => (query ? setQuery("") : changeFilter({}))} className="text-ink underline underline-offset-4">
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
                    surge={surges[token.mint]}
                    passed={checks[token.mint]?.[0]}
                    total={checks[token.mint]?.[1]}
                    onOpen={onOpen}
                  />
                ))
              )}
            </div>
            )}
          </Sheet>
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
          <div className="tape-num">
            <span className="shimmer h-3 w-14 rounded-full" />
          </div>
          <div className="tape-num">
            <span className="shimmer h-3 w-8 rounded-full" />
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
  surge,
  passed,
  total,
  onOpen,
}: {
  rank: number;
  token: LiveTokenSnapshot;
  flash?: "up" | "down";
  signal: boolean;
  surge?: Surge;
  passed?: number; // of the rule's conditions; missing until the bot has read the coin
  total?: number;
  onOpen: (mint: string) => void;
}) {
  const { t, lang } = useI18n();
  const live = token.warmedUp && !token.unreliable;
  const status = tokenStatus(token, signal);
  return (
    <div role="row" className="tape-row group">
      {/* Behind the whole row, so any part of it can be opened in a new tab. */}
      <PairLink mint={token.mint} onOpen={onOpen} className="tape-open" tabIndex={-1} aria-hidden="true" />
      <div className="tape-pair" role="cell">
        <span className="shrink-0 text-xs tabular-nums text-mute">#{rank}</span>
        <TokenAvatar symbol={token.symbol} mint={token.mint} />
        <div className="min-w-0 flex-1 overflow-hidden">
          <p className="flex min-w-0 items-center gap-1 font-medium">
            <PairLink mint={token.mint} onOpen={onOpen} className="truncate" data-tip={token.symbol}>{token.symbol}</PairLink>
            <SurgeMark surge={surge} className="size-3.5" />
            {status === "signal" ? <span className="shrink-0 font-normal text-up">{t.signal}</span> : null}
            {status === "warming" ? <span className="shrink-0 font-normal text-warn">{t.warming}</span> : null}
          </p>
          <p className="flex min-w-0 items-center gap-1.5">
            <PairLink mint={token.mint} onOpen={onOpen} className="truncate text-xs text-mute" tabIndex={-1} data-tip={token.name}>{token.name}</PairLink>
            <PairSocials socials={token.socials} />
          </p>
        </div>
        <span className={`inline-flex size-9 shrink-0 items-center justify-center ${"opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"}`}>
          <CopyAddressButton mint={token.mint} />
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
      <div className="tape-num text-mute" role="cell">{token.marketCapUsd > 0 ? formatUsd(token.marketCapUsd) : "—"}</div>
      <div className={`tape-num ${passed !== undefined && passed === total ? "font-medium text-up" : "text-mute"}`} role="cell">
        {passed === undefined ? "—" : `${passed}/${total}`}
      </div>
    </div>
  );
});
