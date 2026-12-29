import { Fragment, useRef, useState, type ReactNode } from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";
import {
  ArrowDown,
  ArrowUp,
  ChartCandlestick,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  CircleX,
  EllipsisVertical,
  Trash2,
  X,
} from "lucide-react";
import type { LiveTokenSnapshot, ShadowTrade } from "@/lib/solpulse/types";
import { combinedPnl, realizedPnl, unrealizedPnl } from "@/lib/solpulse/engine";
import {
  deltaTone,
  formatPct,
  formatPrice,
  formatCoin,
  formatUsd,
  formatUsdFull,
  toneClass,
} from "@/lib/solpulse/format";
import { CHAINS, chainOf } from "@/lib/solpulse/chains";
import { fill, useI18n } from "@/lib/solpulse/i18n";
import { useSavedSort, type Sort } from "@/lib/solpulse/saved-sort";
import { useBench } from "@/lib/solpulse/store";
import { usePaper } from "@/lib/solpulse/use-paper";
import type { Group, PaperSnapshot, Trade } from "@/swap/paper5m";
import { VERDICT } from "@/swap/rule";
import { ConfirmDialog } from "./confirm";
import { PairLink, TokenAvatar, TokenLinks } from "./primitives";
import { Sheet } from "./sheet";

type By = "rule" | "random" | "wide" | "mine";
type State = "all" | "open" | "closed";

interface Row {
  key: string;
  by: By;
  mint: string;
  symbol: string;
  pairUrl?: string;
  note?: string;
  amount: string;
  at: number; // ms
  price: number | null; // at entry, null when it was never bought
  mcap: number | null; // at entry
  open: boolean;
  status: string;
  gap?: boolean; // the bot was off for part of this trade
  pct: number | null;
  trade?: ShadowTrade; // only browser trades can be opened, closed and deleted by hand
}

const SORT_KEYS = ["symbol", "by", "at", "price", "mcap", "status", "pct"] as const;
type SortKey = (typeof SORT_KEYS)[number];
const TEXT_KEYS: SortKey[] = ["symbol", "by", "status"];

/** Without a chosen column: held trades first, then the newest. Unknown values always go last. */
function compare(a: Row, b: Row, sort: Sort<SortKey> | null): number {
  const usual = Number(b.open) - Number(a.open) || b.at - a.at;
  if (!sort) return usual;
  const x = a[sort.key];
  const y = b[sort.key];
  if (x === null || y === null) return Number(x === null) - Number(y === null) || usual;
  const order = typeof x === "string" ? x.localeCompare(String(y)) : Number(x) - Number(y);
  return (sort.desc ? -order : order) || usual;
}

interface PaperLogProps {
  trades: ShadowTrade[];
  tokensByMint: Map<string, LiveTokenSnapshot>;
  onOpen: (mint: string) => void;
}

const BY: Record<Group, By> = { RULE: "rule", RANDOM: "random" };

type Stats = PaperSnapshot["stats"]["RULE"];

const average = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

const wideCounts = ({ read, listed, noChart, failed }: PaperSnapshot["wide"]) => ({
  read,
  listed,
  noChart,
  failed,
});

/** The coins of the whole website by chain. Each chain has to prove itself on its own. */
function Chains({ chains }: { chains: PaperSnapshot["wide"]["chains"] }) {
  const { t } = useI18n();
  const copy = t.bot;
  const number = "text-right! text-sm tabular-nums";
  return (
    <Sheet>
      <table>
        <thead>
          <tr>
            <th>{copy.chain}</th>
            {[
              copy.onSite,
              copy.readCol,
              copy.buyable,
              copy.open,
              copy.closedCol,
              copy.ruleMean,
              copy.randomMean,
            ].map((name) => (
              <th key={name} className="text-right!">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {chains.map(({ chain, listed, read, buyable, rule, random }) => (
            <tr key={chain}>
              <td className="font-medium">{CHAINS[chain].name}</td>
              {[listed, read, buyable, rule.open, rule.closed].map((value, i) => (
                <td key={i} className={number}>
                  {value}
                </td>
              ))}
              {[rule.mean, random.mean].map((mean, i) => (
                <td key={i} className={`${number} ${toneClass(deltaTone(mean))}`}>
                  {formatPct(mean, 1)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Sheet>
  );
}

/** One log for every paper trade. The bot's score is never mixed with hand-made orders. */
export function PaperLog({ trades, tokensByMint, onOpen }: PaperLogProps) {
  const { t, tr, lang } = useI18n();
  const copy = t.bot;
  const { live, state } = usePaper();
  const [only, setOnly] = useState<By | null>(null);
  const [show, setShow] = useState<State>("all");
  const [sort, setSort] = useSavedSort("paper", SORT_KEYS);
  const [openId, setOpenId] = useState<string | null>(null);
  const [asked, setAsked] = useState<{ what: "close" | "remove"; row: Row } | null>(null);
  const hidden = useBench((bench) => bench.hiddenTrades);
  const { closeTrade, deleteTrade, hideBotTrade } = useBench.getState();

  // First press sorts, the second turns it around, the third goes back to the usual order.
  const pressSort = (key: SortKey) => {
    const first = !TEXT_KEYS.includes(key);
    if (sort?.key !== key) setSort({ key, desc: first });
    else setSort(sort.desc === first ? { key, desc: !first } : null);
  };

  const markOf = (trade: ShadowTrade) => tokensByMint.get(trade.mint)?.priceUsd ?? null;
  const pctOf = (trade: ShadowTrade) =>
    trade.sizeSol > 0 ? (combinedPnl(trade, markOf(trade)) / trade.sizeSol) * 100 : 0;
  const botStatus: Record<Trade["status"], string> = {
    open: copy.open,
    rsi: copy.rsi,
    stop: copy.stop,
    time: copy.time,
    rug: copy.rug,
    untradable: copy.untradable,
    costly: copy.costly,
    missed: copy.noPrice,
    late: copy.late,
  };

  const wide = live?.wide;
  const rows: Row[] = [
    ...[
      ...(live?.trades ?? []).map((trade) => ({ trade, by: BY[trade.grp] })),
      ...(wide?.trades ?? []).map((trade) => ({ trade, by: "wide" as const })),
    ].map(({ trade, by }): Row => {
      const priced = !["untradable", "missed", "costly", "late"].includes(trade.status);
      const notes = [trade.source === "picked" ? copy.picked : "", trade.unsure ? copy.unsure : ""];
      return {
        // The time too: the bot counts from 1 again when it gets a new file.
        key: `${by === "wide" ? "wide" : "bot"}-${trade.id}-${trade.loggedAt}`,
        by,
        mint: trade.mint,
        symbol: trade.symbol,
        note: notes.filter(Boolean).join(" · ") || undefined,
        amount: "$100",
        at: trade.loggedAt * 1000,
        price: priced ? trade.price : null,
        mcap: priced ? (trade.entryMcap ?? null) : null,
        open: trade.status === "open",
        status: botStatus[trade.status],
        gap: trade.missedBars > 0,
        pct: priced ? trade.markPct : null,
      };
    }),
    ...trades.map((trade): Row => {
      const open = trade.status === "OPEN";
      // Not saved with these orders, so taken from the coin's supply while it is in the feed.
      const token = tokensByMint.get(trade.mint);
      const supply = token?.priceUsd ? token.marketCapUsd / token.priceUsd : 0;
      return {
        key: trade.id,
        by: "mine",
        mint: trade.mint,
        symbol: trade.symbol,
        pairUrl: trade.pairUrl,
        note: trade.source === "snipe" ? t.snipe : trade.source === "test" ? t.test : undefined,
        amount:
          (trade.sizeUsd ? `$${trade.sizeUsd} · ` : "") +
          formatCoin(trade.sizeSol, chainOf(trade.mint).coin),
        at: trade.openedAt,
        price: trade.entryPriceUsd,
        mcap: supply > 0 ? supply * trade.entryPriceUsd : null,
        open,
        status: !open
          ? trade.closeReason
            ? tr(trade.closeReason)
            : t.closed
          : trade.costRecovered
            ? fill(t.moonbagShare, { pct: Math.round(trade.remainingRatio * 100) })
            : copy.open,
        pct: pctOf(trade),
        trade,
      };
    }),
  ];

  const shown = rows
    .filter((row) => {
      if (only && row.by !== only) return false;
      if (hidden.includes(row.key)) return false;
      return show === "all" || row.open === (show === "open");
    })
    .sort((a, b) => compare(a, b, sort));

  const done = trades.filter((trade) => trade.status === "CLOSED");
  // One sum for each coin: SOL and BNB do not add up.
  const realized = new Map<string, number>();
  for (const trade of trades) {
    if (trade.remainingRatio === 1) continue;
    const { coin } = chainOf(trade.mint);
    realized.set(coin, (realized.get(coin) ?? 0) + realizedPnl(trade));
  }
  const botCard = (s: Stats | undefined, grp?: Group) => {
    return {
      mean: s?.mean ?? null,
      counts: s ? fill(copy.summary, { closed: s.closed, wins: s.wins, open: s.open }) : "—",
      extra: s
        ? [
            fill(copy.closedOnly, { pct: formatPct(s.meanClosed, 1) }),
            fill(copy.withoutBest, { pct: formatPct(s.meanWithoutBest3, 1) }),
            s.open + s.closed ? fill(copy.day1, { pct: formatPct(s.meanDay1, 1) }) : "",
            s.dead ? fill(copy.dead, { count: s.dead }) : "",
            s.notBought ? fill(copy.notBought, { count: s.notBought }) : "",
            s.unwatched ? fill(copy.unwatched, { count: s.unwatched }) : "",
            grp === "RULE" && live?.book.trades
              ? fill(copy.portfolio, {
                  pct: formatPct(live.book.resultPct, 1),
                  fall: formatPct(live.book.worstFallPct, 1),
                })
              : "",
            grp === "RULE" && live?.book.braked ? copy.braked : "",
          ]
            .filter(Boolean)
            .join(" · ")
        : "",
    };
  };
  const cards = [
    { id: "rule", name: copy.byRule, ...botCard(live?.stats.RULE, "RULE") },
    { id: "random", name: copy.byChance, ...botCard(live?.stats.RANDOM) },
    { id: "wide", name: copy.byWide, ...botCard(wide?.rule) },
    {
      id: "mine",
      name: copy.byYou,
      mean: average(trades.map(pctOf)),
      counts: fill(copy.summary, {
        closed: done.length,
        wins: done.filter((trade) => realizedPnl(trade) > 0).length,
        open: trades.length - done.length,
      }),
      extra: realized.size
        ? fill(copy.realized, {
            sum: [...realized].map(([coin, sum]) => formatCoin(sum, coin, true)).join(" · "),
          })
        : "",
    },
  ] as const;

  const byName: Record<By, string> = {
    rule: copy.rowRule,
    random: copy.rowRandom,
    wide: copy.rowWide,
    mine: copy.rowYou,
  };
  const when = (ms: number) =>
    new Date(ms).toLocaleString(lang === "th" ? "th-TH" : "en-GB", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div className="flex flex-col gap-8 px-4 py-6 md:h-full md:px-8 md:*:shrink-0">
      <div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-2xl font-medium">{t.paperLog}</h1>
          <button type="button" popoverTarget="paper-rule" className="chip">
            <CircleHelp className="size-4" strokeWidth={1.5} aria-hidden />
            {copy.hint}
          </button>
        </div>
        <p className="mt-1 text-pretty text-sm leading-6 text-mute">{state}</p>
        {wide ? (
          <p
            className={`text-pretty text-sm leading-6 ${wide.pausedUntil ? "text-warn" : "text-mute"}`}
          >
            {wide.pausedUntil
              ? fill(copy.widePaused, { time: when(wide.pausedUntil * 1000) })
              : wide.barAt
                ? fill(copy.wideRead, { ...wideCounts(wide), time: when(wide.barAt * 1000) })
                : copy.wideWait}
          </p>
        ) : null}
      </div>

      {/* The browser closes it on Escape or a press outside. */}
      <section
        id="paper-rule"
        popover="auto"
        aria-labelledby="paper-rule-title"
        className="dialog m-auto max-h-[85dvh] w-[min(calc(100%-2rem),34rem)]! overflow-y-auto text-sm leading-6 text-ink backdrop:bg-black/50"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="paper-rule-title" className="text-base font-medium">
            {copy.byRule}
          </h2>
          <button
            type="button"
            popoverTarget="paper-rule"
            popoverTargetAction="hide"
            aria-label={copy.hintClose}
            className="-m-2 p-2 text-mute hover:text-ink"
          >
            <X className="size-4" strokeWidth={1.5} aria-hidden />
          </button>
        </div>
        <dl className="mt-3 space-y-3">
          {[
            [copy.ruleCoins, copy.coins],
            [copy.ruleBuys, copy.buys],
            [copy.ruleSells, copy.sells],
          ].map(([name, text]) => (
            <div key={name} className="text-pretty">
              <dt className="text-mute">{name}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4! text-sm! text-pretty text-warn!">{copy.proof}</p>
        {live ? (
          <p className="mt-3! text-sm! text-pretty text-ink! tabular-nums">
            {fill(copy.progress, {
              ...live.progress,
              needTrades: VERDICT.trades,
              needCoins: VERDICT.coins,
              needDays: VERDICT.days,
            })}
          </p>
        ) : null}
        <p className="mt-3! text-sm! text-pretty">{copy.rule}</p>
      </section>

      <div className="flex flex-col gap-4 md:flex-row">
        {cards.map((card) => (
          <button
            key={card.id}
            type="button"
            aria-pressed={only === card.id}
            onClick={() => setOnly(only === card.id ? null : card.id)}
            className={`flex flex-1 flex-col items-start rounded-xl border p-4 text-left hover:bg-wash ${only === card.id ? "border-ink" : "border-line"}`}
          >
            <span className="text-sm text-mute">{card.name}</span>
            <span
              className={`mt-1 text-3xl font-medium tabular-nums ${toneClass(deltaTone(card.mean))}`}
            >
              {formatPct(card.mean, 1)}
            </span>
            <span className="mt-1 text-sm">{card.counts}</span>
            <span className="text-sm text-mute">{card.extra}</span>
          </button>
        ))}
      </div>

      {only === "wide" && wide ? <Chains chains={wide.chains} /> : null}

      {/* The table takes the height that is left and scrolls inside it. */}
      <div className="flex flex-col md:min-h-80 md:flex-1 md:shrink!">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2" role="group" aria-label={t.filterTrades}>
            {(
              [
                ["all", t.all],
                ["open", t.open],
                ["closed", t.closed],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={show === id}
                onClick={() => setShow(id)}
                className="chip"
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-sm text-mute">{copy.cardHint}</p>
        </div>

        {shown.length === 0 ? (
          <p className="mt-4 text-base text-mute">{rows.length ? t.nothingInFilter : t.logEmpty}</p>
        ) : (
          <Sheet fill>
            <table>
              <thead>
                <tr>
                  {(
                    [
                      ["symbol", copy.coin],
                      ["by", copy.by],
                      ["at", copy.bought],
                      ["price", copy.entryPrice, true],
                      ["mcap", copy.entryMcap, true],
                      ["status", copy.status],
                      ["pct", copy.result, true],
                    ] as const
                  ).map(([key, label, right]) => (
                    <SortHead
                      key={key}
                      label={label}
                      right={right}
                      desc={sort?.key === key ? sort.desc : null}
                      onClick={() => pressSort(key)}
                    />
                  ))}
                  <th>
                    <span className="sr-only">{copy.actions}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => {
                  const expanded = openId === row.key;
                  const name: ReactNode = (
                    <>
                      <TokenAvatar symbol={row.symbol} mint={row.mint} />
                      <span className="font-medium">{row.symbol}</span>
                    </>
                  );
                  return (
                    <Fragment key={row.key}>
                      <tr>
                        <td>
                          <span className="flex items-center gap-2">
                            {row.trade ? (
                              <button
                                type="button"
                                aria-expanded={expanded}
                                onClick={() => setOpenId(expanded ? null : row.key)}
                                className="flex items-center gap-2 text-left"
                              >
                                {expanded ? (
                                  <ChevronDown className="size-4 shrink-0 text-mute" />
                                ) : (
                                  <ChevronRight className="size-4 shrink-0 text-mute" />
                                )}
                                {name}
                              </button>
                            ) : (
                              <span className="flex items-center gap-2 pl-6">{name}</span>
                            )}
                            <TokenLinks mint={row.mint} pairUrl={row.pairUrl} />
                          </span>
                        </td>
                        <td className="text-sm">
                          <span className="block">
                            {byName[row.by]}
                            {row.note ? <span className="text-mute"> · {row.note}</span> : null}
                          </span>
                          <span className="block text-mute tabular-nums">{row.amount}</span>
                        </td>
                        <td className="text-sm tabular-nums">{when(row.at)}</td>
                        <td className="text-right! text-sm tabular-nums">
                          {formatPrice(row.price)}
                        </td>
                        <td className="text-right! text-sm tabular-nums">
                          {row.mcap === null ? (
                            "—"
                          ) : (
                            <button
                              type="button"
                              className="tabular-nums"
                              data-tip={formatUsdFull(row.mcap)}
                              data-tip-label={copy.entryMcap}
                              data-copy={String(Math.round(row.mcap))}
                            >
                              {formatUsd(row.mcap)}
                            </button>
                          )}
                        </td>
                        <td className="text-sm">
                          {row.status}
                          {row.gap ? <span className="block text-mute">{copy.gap}</span> : null}
                        </td>
                        <td
                          className={`text-right! text-sm font-medium tabular-nums ${toneClass(deltaTone(row.pct))}`}
                        >
                          {formatPct(row.pct, 1)}
                          {row.trade ? (
                            <span className="block font-normal">
                              {formatCoin(
                                combinedPnl(row.trade, markOf(row.trade)),
                                chainOf(row.mint).coin,
                                true,
                              )}
                            </span>
                          ) : null}
                        </td>
                        <td className="pl-0!">
                          <RowMenu
                            row={row}
                            onOpen={tokensByMint.has(row.mint) ? onOpen : undefined}
                            onAsk={(what) => setAsked({ what, row })}
                          />
                        </td>
                      </tr>
                      {expanded && row.trade ? (
                        <tr>
                          <td colSpan={8} className="wrap">
                            <Detail trade={row.trade} mark={markOf(row.trade)} />
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </Sheet>
        )}
      </div>
      {asked ? (
        <ConfirmDialog
          open
          kind={asked.what}
          title={fill(asked.what === "close" ? t.closeTitle : copy.removeTitle, {
            symbol: asked.row.symbol,
          })}
          body={
            asked.what === "close"
              ? t.closeBody
              : asked.row.trade
                ? copy.removeBody
                : copy.removeBotBody
          }
          confirmLabel={asked.what === "close" ? t.closeTrade : copy.remove}
          onCancel={() => setAsked(null)}
          onConfirm={() => {
            const { what, row } = asked;
            if (what === "close") closeTrade(row.key);
            else if (row.trade) deleteTrade(row.key);
            else hideBotTrade(row.key);
            setAsked(null);
          }}
        />
      ) : null}
    </div>
  );
}

function RowMenu({
  row,
  onOpen,
  onAsk,
}: {
  row: Row;
  onOpen?: (mint: string) => void;
  onAsk: (what: "close" | "remove") => void;
}) {
  const { t } = useI18n();
  const copy = t.bot;
  const trigger = useRef<HTMLButtonElement>(null);
  const pending = useRef<"close" | "remove" | null>(null);
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        ref={trigger}
        className="ml-auto flex size-9 items-center justify-center rounded-full text-mute hover:bg-wash hover:text-ink data-[state=open]:bg-wash data-[state=open]:text-ink"
        aria-label={`${copy.actions} ${row.symbol}`}
      >
        <EllipsisVertical className="size-4" strokeWidth={1.5} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          className="wallet-menu min-w-48!"
          align="end"
          sideOffset={4}
          collisionPadding={12}
          onCloseAutoFocus={(event) => {
            // The dialog opens only after the menu has handed focus back, or it would lose it.
            const what = pending.current;
            pending.current = null;
            if (!what) return;
            event.preventDefault();
            trigger.current?.focus();
            onAsk(what);
          }}
        >
          {onOpen ? (
            <Menu.Item asChild>
              <PairLink mint={row.mint} onOpen={onOpen}>
                <ChartCandlestick className="size-4" strokeWidth={1.5} aria-hidden />
                {copy.openPair}
              </PairLink>
            </Menu.Item>
          ) : null}
          {row.trade && row.open ? (
            <Menu.Item onSelect={() => (pending.current = "close")}>
              <CircleX className="size-4" strokeWidth={1.5} aria-hidden />
              {t.closePaper}
            </Menu.Item>
          ) : null}
          <Menu.Item className="text-down" onSelect={() => (pending.current = "remove")}>
            <Trash2 className="size-4" strokeWidth={1.5} aria-hidden />
            {copy.remove}
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

function SortHead({
  label,
  right = false,
  desc,
  onClick,
}: {
  label: string;
  right?: boolean;
  desc: boolean | null; // null: not sorted by this column
  onClick: () => void;
}) {
  const Icon = desc ? ArrowDown : ArrowUp;
  return (
    <th aria-sort={desc === null ? undefined : desc ? "descending" : "ascending"}>
      <button
        type="button"
        onClick={onClick}
        className={`flex w-full items-center gap-1 hover:text-ink ${right ? "justify-end" : ""} ${desc === null ? "" : "text-ink"}`}
      >
        {label}
        {desc === null ? null : <Icon className="size-3" strokeWidth={1.5} aria-hidden />}
      </button>
    </th>
  );
}

function Detail({ trade, mark }: { trade: ShadowTrade; mark: number | null }) {
  const { t, tr } = useI18n();
  const { coin } = chainOf(trade.mint);
  const bag = unrealizedPnl(trade, mark);
  const recoverFill = trade.fills.find((fill) => fill.kind === "recover");
  return (
    <div className="space-y-3 text-sm">
      {trade.costRecovered ? (
        <>
          <p>
            <span className="font-medium">
              {fill(t.costRecovery, { pct: Math.round((1 - trade.remainingRatio) * 100) })}
            </span>
            <span className="mt-1 block text-mute">
              {recoverFill
                ? fill(t.recoveredAt, {
                    sum: formatCoin(trade.realizedSol, coin),
                    price: formatPrice(recoverFill.priceUsd),
                  })
                : fill(t.recovered, { sum: formatCoin(trade.realizedSol, coin) })}
            </span>
          </p>
          <p>
            <span className="font-medium">
              {fill(trade.status === "OPEN" ? t.moonbagOpen : t.moonbagClosed, {
                pct: Math.round(trade.remainingRatio * 100),
              })}
            </span>
            <span className={`mt-1 block tabular-nums ${toneClass(deltaTone(bag))}`}>
              {fill(t.markPnl, { price: formatPrice(mark), pnl: formatCoin(bag, coin, true) })}
            </span>
          </p>
        </>
      ) : (
        <p>
          <span className="font-medium">{t.position}</span>
          <span className="mt-1 block text-mute">
            {fill(t.markTrigger, {
              price: formatPrice(mark),
              pct: formatPct(trade.triggerChange1mPct, 1),
            })}
            {trade.closeReason ? ` · ${tr(trade.closeReason)}` : ""}
          </span>
        </p>
      )}
      {trade.horizonMarks.length > 0 ? (
        <p className="text-xs text-mute tabular-nums">
          {trade.horizonMarks
            .map((item) =>
              fill(t.horizon, { min: item.horizonSec / 60, pct: formatPct(item.changePct, 1) }),
            )
            .join(", ")}
        </p>
      ) : (
        <p className="text-xs text-mute">{t.horizonNote}</p>
      )}
    </div>
  );
}
