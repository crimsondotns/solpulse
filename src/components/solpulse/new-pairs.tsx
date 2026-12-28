import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronsDown, Droplet, Star, TrendingDown, Zap } from "lucide-react";
import { isCoinId, splitCoin, type ChainId } from "@/lib/solpulse/chains";
import { rowToSnapshot } from "@/lib/solpulse/engine";
import { findPairs, loadCoins, loadNewPairs, MAX_COINS } from "@/lib/solpulse/feed";
import {
  deltaTone,
  formatAge,
  formatCount,
  formatPct,
  formatPrice,
  formatUsd,
  toneClass,
} from "@/lib/solpulse/format";
import { fill, useI18n } from "@/lib/solpulse/i18n";
import {
  buyPct,
  isRisk,
  liquidityPct,
  RISKS,
  risksOf,
  useSavedList,
  type Risk,
} from "@/lib/solpulse/new-pairs";
import {
  limitsOf,
  loadFilter,
  passes,
  saveFilter,
  type PairFilter,
} from "@/lib/solpulse/pair-filter";
import { useSavedSort, type Sort } from "@/lib/solpulse/saved-sort";
import type { DexRow, LiveTokenSnapshot } from "@/lib/solpulse/types";
import { useMarks } from "@/lib/solpulse/use-marks";
import { PairFilterButton, PickSection } from "./pair-filter";
import { PairPage } from "./pair-page";
import { CopyAddressButton, PairLink, PairSocials, TokenAvatar } from "./primitives";
import { Sheet } from "./sheet";
import { ListBar, SortHead, TapeSkeleton } from "./tape-parts";

const SORTS = {
  risk: (row: DexRow) => risksOf(row).length,
  m5: (row: DexRow) => row.change5mPct,
  h1: (row: DexRow) => row.change1hPct,
  h6: (row: DexRow) => row.change6hPct,
  h24: (row: DexRow) => row.change24hPct,
  volume: (row: DexRow) => row.volume1hUsd,
  traders: (row: DexRow) => row.traders24h,
  buys: buyPct,
  liquidity: (row: DexRow) => row.liquidityUsd,
  age: (row: DexRow) => row.poolAgeDays,
  marketCap: (row: DexRow) => row.marketCapUsd,
};
type SortKey = keyof typeof SORTS;
const SORT_KEYS = Object.keys(SORTS) as SortKey[];
const NEWEST: Sort<SortKey> = { key: "age", desc: false };
const PULL_MS = 20_000;

const byMint = (rows: DexRow[]) => new Map(rows.map((row) => [row.mint, row]));

interface NewPairsProps {
  pair: string | null; // the coin whose page is open
  listed?: LiveTokenSnapshot; // that coin in the main list, where it can also be ordered
  onOpen: (mint: string) => void;
  notice: string | null;
  onSnipe: (mint: string) => void;
}

/** Pools under 72 hours old on every chain. To look at only: the bots buy nothing from this list. */
export function NewPairs({ pair, listed, onOpen, notice, onSnipe }: NewPairsProps) {
  const { t, tr } = useI18n();
  const { surges, checks, held } = useMarks();
  const [rows, setRows] = useState<DexRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [extra, setExtra] = useState<DexRow[] | null>(null); // asked for by address
  const [found, setFound] = useState<{ query: string; rows: DexRow[] }>({ query: "", rows: [] });
  const [query, setQuery] = useState("");
  const [chain, setChain] = useState<ChainId | null>(null);
  const [starred, setStarred] = useState(false);
  const [stars, toggleStar] = useSavedList("solpulse-new-stars", isCoinId);
  const [hidden, toggleHidden, showAll] = useSavedList("solpulse-new-hidden", isRisk);
  const [filter, setFilter] = useState<PairFilter>({});
  // After the first draw, which has to match the page the server sent.
  useEffect(() => setFilter(loadFilter("new")), []);
  const changeFilter = (next: PairFilter) => {
    setFilter(next);
    saveFilter("new", next);
  };
  const [savedSort, setSort] = useSavedSort("new", SORT_KEYS);
  const { key: sortKey, desc } = savedSort ?? NEWEST;

  // The newest stars come first, for the limit on how many can be asked for.
  const asked = [...(pair ? [pair] : []), ...[...stars].reverse()].slice(0, MAX_COINS).join();
  useEffect(() => {
    let gone = false;
    const pull = () => {
      if (document.hidden) return;
      void loadNewPairs()
        .then((next) => {
          if (gone) return;
          setRows(next);
          setFailed(false);
        })
        .catch(() => gone || setFailed(true));
    };
    pull();
    const timer = window.setInterval(pull, PULL_MS);
    document.addEventListener("visibilitychange", pull);
    return () => {
      gone = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", pull);
    };
  }, []);

  useEffect(() => {
    if (!asked) return;
    let gone = false;
    const pull = () => {
      if (document.hidden) return;
      void loadCoins({ data: asked.split(",") })
        .then((next) => gone || setExtra(next))
        .catch(() => gone || setExtra((now) => now ?? []));
    };
    pull();
    const timer = window.setInterval(pull, PULL_MS);
    return () => {
      gone = true;
      window.clearInterval(timer);
    };
  }, [asked]);

  const typed = query.trim();
  useEffect(() => {
    if (typed.length < 2 || typed.length > 64) return;
    let gone = false;
    const timer = window.setTimeout(() => {
      void findPairs({ data: typed })
        .then((next) => gone || setFound({ query: typed, rows: next }))
        .catch(() => gone || setFound({ query: typed, rows: [] }));
    }, 400);
    return () => {
      gone = true;
      window.clearTimeout(timer);
    };
  }, [typed]);

  const shown = useMemo(() => {
    const q = typed.toLowerCase();
    const limits = limitsOf(filter);
    const matches = (row: DexRow) =>
      !q || [row.symbol, row.name, row.mint].some((text) => text.toLowerCase().includes(q));
    const base = starred
      ? [...byMint([...(extra ?? []), ...(rows ?? [])]).values()].filter((row) =>
          stars.includes(row.mint),
        )
      : (rows ?? []);
    const hits = !starred && found.query === typed ? found.rows : [];
    const all = [...byMint([...hits, ...base.filter(matches)]).values()];
    const value = (row: DexRow) => {
      const n = SORTS[sortKey](row);
      return n !== null && Number.isFinite(n) ? n : null;
    };
    return all
      .filter(
        (row) =>
          (!chain || splitCoin(row.mint).chain === chain) &&
          passes({ ...row, change1mPct: row.change5mPct }, limits) &&
          !risksOf(row).some((risk) => hidden.includes(risk)),
      )
      .sort((a, b) => {
        const [x, y] = [value(a), value(b)];
        // What is not known goes last either way.
        if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
        return desc ? y - x : x - y;
      });
  }, [rows, extra, found, typed, starred, stars, chain, filter, hidden, sortKey, desc]);

  const filtering = limitsOf(filter).length + hidden.length > 0;
  const clearFilters = () => {
    changeFilter({});
    showAll();
  };
  const total = starred ? stars.length : (rows?.length ?? 0);

  // Its page stays, with the last numbers, when the coin leaves the list.
  const last = useRef<LiveTokenSnapshot | undefined>(undefined);
  const row = pair
    ? [...(rows ?? []), ...(extra ?? []), ...found.rows].find((x) => x.mint === pair)
    : undefined;
  const fresh = useMemo(() => (row ? rowToSnapshot(row, Date.now()) : undefined), [row]);
  if (listed ?? fresh) last.current = listed ?? fresh;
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

  if (pair && opened)
    return (
      <PairPage
        token={opened}
        surge={surges[pair]}
        check={checks[pair]}
        held={held}
        event={null}
        notice={notice}
        onSnipe={listed ? () => onSnipe(pair) : undefined}
      />
    );
  if (pair)
    return (
      <div className="px-4 py-6 md:px-8">
        <h1 className="text-xl font-medium">{extra && rows ? t.pairGone : t.pairLoading}</h1>
      </div>
    );

  const SortIcon = desc ? ArrowDown : ArrowUp;
  const head = (key: SortKey, label: string, title?: string) => (
    <SortHead
      label={label}
      title={title}
      active={sortKey === key}
      onClick={() => setSort({ key, desc: sortKey === key ? !desc : key !== "age" })}
      icon={SortIcon}
    />
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <h1 className="sr-only">{t.newPairs}</h1>
      <ListBar chain={chain} onChain={setChain} query={query} onQuery={setQuery}>
        <button
          type="button"
          className="btn-line pair-filter-button"
          aria-pressed={starred}
          aria-label={t.fresh.starred}
          data-tip={t.fresh.starred}
          onClick={() => setStarred(!starred)}
        >
          <StarIcon on={starred} />
        </button>
        <PairFilterButton
          list="new"
          more={{
            count: hidden.length,
            clear: showAll,
            section: (
              <PickSection
                label={t.fresh.hide}
                options={RISKS.map((id) => ({ id, label: t.fresh.hides[id] }))}
                picked={hidden}
                onToggle={toggleHidden}
              />
            ),
          }}
          filter={filter}
          onChange={changeFilter}
          shown={shown.length}
          total={total}
        />
      </ListBar>

      <div className="panel-in flex min-h-0 flex-1 flex-col overflow-hidden px-4 py-6 md:px-8">
        <Sheet tape>
          {!rows && !failed ? (
            <TapeSkeleton />
          ) : !rows ? (
            <p className="px-1 py-6 text-base text-mute">{tr("DEX Screener did not answer.")}</p>
          ) : (
            <div className="tape-grid is-new" role="table">
              <div className="tape-row tape-head" role="row">
                <div className="tape-pair" role="columnheader">
                  <span className="col-span-3">{t.pair}</span>
                  <span className="size-9 shrink-0" aria-hidden="true" />
                </div>
                {head("risk", t.fresh.risk, t.fresh.riskTitle)}
                {head("m5", t.m5, t.m5Title)}
                {head("h1", t.h1, t.h1Title)}
                {head("h6", t.h6, t.h6Title)}
                {head("h24", t.h24, t.h24Title)}
                <div className="tape-num" role="columnheader">
                  {t.price}
                </div>
                {head("volume", t.volume, t.fresh.volumeTitle)}
                {head("traders", t.traders, t.tradersTitle)}
                {head("buys", t.fresh.buys, t.fresh.buysTitle)}
                {head("liquidity", t.liquidity)}
                {head("age", t.age)}
                {head("marketCap", t.marketCap)}
              </div>
              {shown.length ? (
                shown.map((item) => (
                  <NewRow
                    key={item.mint}
                    row={item}
                    star={stars.includes(item.mint)}
                    onStar={toggleStar}
                    onOpen={onOpen}
                  />
                ))
              ) : (
                <div className="tape-row" role="row">
                  <div className="tape-empty" role="cell">
                    {typed
                      ? fill(t.noMatch, { query: typed })
                      : starred && !stars.length
                        ? t.fresh.noStars
                        : filtering
                          ? t.filter.none
                          : t.noPairs}{" "}
                    {typed || filtering ? (
                      <button
                        type="button"
                        onClick={() => (typed ? setQuery("") : clearFilters())}
                        className="text-ink underline underline-offset-4"
                      >
                        {t.clear}
                      </button>
                    ) : null}
                  </div>
                </div>
              )}
            </div>
          )}
        </Sheet>
      </div>
    </div>
  );
}

function StarIcon({ on }: { on: boolean }) {
  return (
    <Star
      className={`size-4 ${on ? "fill-current text-warn" : ""}`}
      strokeWidth={1.5}
      aria-hidden="true"
    />
  );
}

const NewRow = memo(
  function NewRow({
    row,
    star,
    onStar,
    onOpen,
  }: {
    row: DexRow;
    star: boolean;
    onStar: (mint: string) => void;
    onOpen: (mint: string) => void;
  }) {
    const { t, lang } = useI18n();
    const { mint, symbol, name } = row;
    const link = { mint, under: "new" as const, onOpen };
    const buys = buyPct(row);
    const share = liquidityPct(row);
    const change = (pct: number | null) => (
      <div className={`tape-num font-medium ${toneClass(deltaTone(pct))}`} role="cell">
        {formatPct(pct)}
      </div>
    );
    return (
      <div role="row" className="tape-row group">
        <PairLink {...link} className="tape-open" tabIndex={-1} aria-hidden="true" />
        <div className="tape-pair" role="cell">
          <button
            type="button"
            className="-ml-1.5 inline-flex size-8 items-center justify-center rounded-full text-mute hover:text-ink"
            aria-pressed={star}
            aria-label={`${t.fresh.star} ${symbol}`}
            onClick={() => onStar(mint)}
          >
            <StarIcon on={star} />
          </button>
          <TokenAvatar symbol={symbol} mint={mint} image={row.image} />
          <div className="min-w-0 flex-1 overflow-hidden">
            <p className="flex min-w-0 items-center gap-1 font-medium">
              <PairLink {...link} className="truncate" data-tip={symbol}>
                {symbol}
              </PairLink>
            </p>
            <p className="flex min-w-0 items-center gap-1.5">
              <PairLink
                {...link}
                className="truncate text-xs text-mute"
                tabIndex={-1}
                data-tip={name}
              >
                {name}
              </PairLink>
              <PairSocials socials={row.socials} />
            </p>
          </div>
          <span className="inline-flex size-9 shrink-0 items-center justify-center opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
            <CopyAddressButton mint={mint} />
          </span>
        </div>
        <div className="tape-num gap-1.5" role="cell">
          {risksOf(row).map((risk) => (
            <RiskMark key={risk} risk={risk} row={row} />
          ))}
        </div>
        {change(row.change5mPct)}
        {change(row.change1hPct)}
        {change(row.change6hPct)}
        {change(row.change24hPct)}
        <div className="tape-num" role="cell">
          {formatPrice(row.priceUsd)}
        </div>
        <div className="tape-num text-mute" role="cell">
          <Told tip={`${t.h24} ${formatUsd(row.volume24hUsd)}`}>{formatUsd(row.volume1hUsd)}</Told>
        </div>
        <div className="tape-num text-mute" role="cell">
          {formatCount(row.traders24h)}
        </div>
        <div className="tape-num text-mute" role="cell">
          {buys === null ? (
            "—"
          ) : (
            <Told
              tip={fill(t.fresh.trades, {
                buys: formatCount(row.buys1h),
                sells: formatCount(row.sells1h),
              })}
            >
              {buys.toFixed(0)}%
              <span className="buy-bar" aria-hidden="true">
                <span style={{ width: `${buys}%` }} />
              </span>
            </Told>
          )}
        </div>
        <div className="tape-num text-mute" role="cell">
          {Number.isFinite(share) ? (
            <Told tip={fill(t.fresh.ofCap, { pct: share.toFixed(share < 10 ? 1 : 0) })}>
              {formatUsd(row.liquidityUsd)}
            </Told>
          ) : (
            formatUsd(row.liquidityUsd)
          )}
        </div>
        <div className="tape-num text-mute" role="cell">
          {formatAge(row.poolAgeDays, lang)}
        </div>
        <div className="tape-num text-mute" role="cell">
          {row.marketCapUsd > 0 ? formatUsd(row.marketCapUsd) : "—"}
        </div>
      </div>
    );
  },
  // Each answer brings new objects, most of them saying the same.
  (a, b) =>
    a.star === b.star &&
    a.onOpen === b.onOpen &&
    a.onStar === b.onStar &&
    JSON.stringify(a.row) === JSON.stringify(b.row),
);

/** A number whose tooltip says the rest. The cell lets presses through to the row's link. */
function Told({ tip, children }: { tip: string; children: React.ReactNode }) {
  return (
    <span data-tip={tip} className="pointer-events-auto flex flex-col items-end">
      {children}
    </span>
  );
}

const RISK_LOOK = {
  thin: [Droplet, "text-warn"],
  selling: [TrendingDown, "text-down"],
  dump: [ChevronsDown, "text-down"],
  boost: [Zap, "text-mute"],
} as const;

function RiskMark({ risk, row }: { risk: Risk; row: DexRow }) {
  const { t } = useI18n();
  const [Icon, tone] = RISK_LOOK[risk];
  const tip = fill(t.fresh.risks[risk], { n: row.boosts, pct: formatPct(row.change1hPct) });
  return (
    <span role="img" aria-label={tip} data-tip={tip} className={`pointer-events-auto ${tone}`}>
      <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
    </span>
  );
}
