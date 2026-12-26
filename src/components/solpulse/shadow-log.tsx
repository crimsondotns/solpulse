import { Fragment, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, CircleHelp, X } from "lucide-react";
import type { LiveTokenSnapshot, ShadowTrade } from "@/lib/solpulse/types";
import { combinedPnl, realizedPnl, unrealizedPnl } from "@/lib/solpulse/engine";
import {
  deltaTone,
  formatPct,
  formatPrice,
  formatSol,
  formatUsd,
  formatUsdFull,
  toneClass,
} from "@/lib/solpulse/format";
import { fill, useI18n } from "@/lib/solpulse/i18n";
import { usePaper } from "@/lib/solpulse/use-paper";
import type { Group, Trade } from "@/swap/paper5m";
import { VERDICT } from "@/swap/rule";
import { ConfirmDialog } from "./confirm";
import { TokenAvatar, TokenLinks } from "./primitives";
import { Sheet } from "./sheet";

type By = "rule" | "random" | "mine";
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
  pct: number | null;
  trade?: ShadowTrade; // only browser trades can be opened and closed by hand
}

type SortKey = "symbol" | "by" | "at" | "price" | "mcap" | "status" | "pct";
interface Sort {
  key: SortKey;
  desc: boolean;
}
const TEXT_KEYS: SortKey[] = ["symbol", "by", "status"];

/** Without a chosen column: held trades first, then the newest. Unknown values always go last. */
function compare(a: Row, b: Row, sort: Sort | null): number {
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
  onCloseTrade: (id: string) => void;
}

const BY: Record<Group, By> = { RULE: "rule", RANDOM: "random" };

const average = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** One log for every paper trade. The bot's score is never mixed with hand-made orders. */
export function PaperLog({ trades, tokensByMint, onCloseTrade }: PaperLogProps) {
  const { t, tr, lang } = useI18n();
  const copy = t.bot;
  const { live, state } = usePaper();
  const [only, setOnly] = useState<By | null>(null);
  const [show, setShow] = useState<State>("all");
  const [sort, setSort] = useState<Sort | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [closingId, setClosingId] = useState<string | null>(null);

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

  const rows: Row[] = [
    ...(live?.trades ?? []).map((trade): Row => {
      const priced = !["untradable", "missed", "costly", "late"].includes(trade.status);
      const notes = [trade.source === "picked" ? copy.picked : "", trade.unsure ? copy.unsure : ""];
      return {
        key: `bot-${trade.id}`,
        by: BY[trade.grp],
        mint: trade.mint,
        symbol: trade.symbol,
        note: notes.filter(Boolean).join(" · ") || undefined,
        amount: "$100",
        at: trade.loggedAt * 1000,
        price: priced ? trade.price : null,
        mcap: priced ? (trade.entryMcap ?? null) : null,
        open: trade.status === "open",
        status: botStatus[trade.status] + (trade.missedBars ? ` (${copy.gap})` : ""),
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
        amount: `${trade.sizeSol.toFixed(2)} SOL`,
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
    .filter(
      (row) => (!only || row.by === only) && (show === "all" || row.open === (show === "open")),
    )
    .sort((a, b) => compare(a, b, sort));

  const done = trades.filter((trade) => trade.status === "CLOSED");
  const realized = trades.reduce((sum, trade) => sum + realizedPnl(trade), 0);
  const botCard = (grp: Group) => {
    const s = live?.stats[grp];
    return {
      mean: s?.mean ?? null,
      counts: s ? fill(copy.summary, { closed: s.closed, wins: s.wins, open: s.open }) : "—",
      extra: s
        ? [
            fill(copy.closedOnly, { pct: formatPct(s.meanClosed, 1) }),
            fill(copy.withoutBest, { pct: formatPct(s.meanWithoutBest3, 1) }),
            s.notBought ? fill(copy.notBought, { count: s.notBought }) : "",
            s.unwatched ? fill(copy.unwatched, { count: s.unwatched }) : "",
            grp === "RULE" && live?.book.trades
              ? fill(copy.portfolio, {
                  pct: formatPct(live.book.resultPct, 1),
                  fall: formatPct(live.book.worstFallPct, 1),
                })
              : "",
          ]
            .filter(Boolean)
            .join(" · ")
        : "",
    };
  };
  const cards = [
    { id: "rule", name: copy.byRule, ...botCard("RULE") },
    { id: "random", name: copy.byChance, ...botCard("RANDOM") },
    {
      id: "mine",
      name: copy.byYou,
      mean: average(trades.map(pctOf)),
      counts: fill(copy.summary, {
        closed: done.length,
        wins: done.filter((trade) => realizedPnl(trade) > 0).length,
        open: trades.length - done.length,
      }),
      extra: fill(copy.realized, { sol: formatSol(realized, true) }),
    },
  ] as const;

  const byName: Record<By, string> = {
    rule: copy.rowRule,
    random: copy.rowRandom,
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
    <div className="space-y-8">
      <div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-2xl font-medium">{t.paperLog}</h1>
          <button type="button" popoverTarget="paper-rule" className="chip">
            <CircleHelp className="size-4" strokeWidth={1.5} aria-hidden />
            {copy.hint}
          </button>
        </div>
        <p className="mt-1 text-pretty text-sm leading-6 text-mute">{state}</p>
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

      <div className="grid gap-4 md:grid-cols-3">
        {cards.map((card) => (
          <button
            key={card.id}
            type="button"
            aria-pressed={only === card.id}
            onClick={() => setOnly(only === card.id ? null : card.id)}
            className={`flex flex-col items-start rounded-xl border p-4 text-left hover:bg-wash ${only === card.id ? "border-ink" : "border-line"}`}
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

      <div>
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
          <Sheet>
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
                        <td className="text-sm">{row.status}</td>
                        <td
                          className={`text-right! text-sm font-medium tabular-nums ${toneClass(deltaTone(row.pct))}`}
                        >
                          {formatPct(row.pct, 1)}
                          {row.trade ? (
                            <span className="block font-normal">
                              {formatSol(combinedPnl(row.trade, markOf(row.trade)), true)}
                            </span>
                          ) : null}
                        </td>
                      </tr>
                      {expanded && row.trade ? (
                        <tr>
                          <td colSpan={7} className="wrap">
                            <Detail
                              trade={row.trade}
                              mark={markOf(row.trade)}
                              closing={closingId === row.key}
                              onClose={() => {
                                setClosingId(row.key);
                                onCloseTrade(row.key);
                                window.setTimeout(() => setClosingId(null), 250);
                              }}
                            />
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
    </div>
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

function Detail({
  trade,
  mark,
  closing,
  onClose,
}: {
  trade: ShadowTrade;
  mark: number | null;
  closing: boolean;
  onClose: () => void;
}) {
  const { t, tr } = useI18n();
  const bag = unrealizedPnl(trade, mark);
  const recoverFill = trade.fills.find((fill) => fill.kind === "recover");
  const [confirmClose, setConfirmClose] = useState(false);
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
                    sol: trade.realizedSol.toFixed(4),
                    price: formatPrice(recoverFill.priceUsd),
                  })
                : fill(t.recovered, { sol: trade.realizedSol.toFixed(4) })}
            </span>
          </p>
          <p>
            <span className="font-medium">
              {fill(trade.status === "OPEN" ? t.moonbagOpen : t.moonbagClosed, {
                pct: Math.round(trade.remainingRatio * 100),
              })}
            </span>
            <span className={`mt-1 block tabular-nums ${toneClass(deltaTone(bag))}`}>
              {fill(t.markPnl, { price: formatPrice(mark), pnl: formatSol(bag, true) })}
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
      {trade.status === "OPEN" ? (
        <>
          <button
            type="button"
            disabled={closing}
            onClick={() => setConfirmClose(true)}
            className="btn-line disabled:opacity-50"
          >
            {closing ? t.closing : t.closePaper}
          </button>
          <ConfirmDialog
            open={confirmClose}
            kind="close"
            title={fill(t.closeTitle, { symbol: trade.symbol })}
            body={t.closeBody}
            confirmLabel={t.closeTrade}
            onCancel={() => setConfirmClose(false)}
            onConfirm={() => {
              setConfirmClose(false);
              onClose();
            }}
          />
        </>
      ) : null}
    </div>
  );
}
