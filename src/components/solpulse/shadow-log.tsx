import { Fragment, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { LiveTokenSnapshot, ShadowTrade } from "@/lib/solpulse/types";
import { combinedPnl, realizedPnl, unrealizedPnl } from "@/lib/solpulse/engine";
import { deltaTone, formatPct, formatPrice, formatSol, toneClass } from "@/lib/solpulse/format";
import { fill, useI18n } from "@/lib/solpulse/i18n";
import { usePaper } from "@/lib/solpulse/use-paper";
import { CHAINS } from "@/lib/solpulse/chains";
import type { Group, Trade } from "@/swap/paper5m";
import { ChainIcon, ConfirmDialog, TokenAvatar, TokenLinks } from "./primitives";
import { Sheet } from "./sheet";

type By = "drop" | "dropRandom" | "rule" | "random" | "mine";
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
  open: boolean;
  status: string;
  pct: number | null;
  trade?: ShadowTrade; // only browser trades can be opened and closed by hand
}

interface PaperLogProps {
  trades: ShadowTrade[];
  tokensByMint: Map<string, LiveTokenSnapshot>;
  onCloseTrade: (id: string) => void;
}

const BY: Record<Group, By> = {
  DROP: "drop",
  DROP_RANDOM: "dropRandom",
  RULE: "rule",
  RANDOM: "random",
};

const average = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** One log for every paper trade. The bot's score is never mixed with hand-made orders. */
export function PaperLog({ trades, tokensByMint, onCloseTrade }: PaperLogProps) {
  const { t, tr, lang } = useI18n();
  const copy = t.bot;
  const { live, state } = usePaper();
  const [only, setOnly] = useState<By | null>(null);
  const [show, setShow] = useState<State>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [closingId, setClosingId] = useState<string | null>(null);

  const markOf = (trade: ShadowTrade) => tokensByMint.get(trade.mint)?.priceUsd ?? null;
  const pctOf = (trade: ShadowTrade) =>
    trade.sizeSol > 0 ? (combinedPnl(trade, markOf(trade)) / trade.sizeSol) * 100 : 0;
  const botStatus: Record<Trade["status"], string> = {
    open: copy.open,
    win: copy.win,
    loss: copy.loss,
    time: copy.time,
    rug: copy.rug,
    untradable: copy.untradable,
    costly: copy.costly,
    missed: copy.noPrice,
  };

  const rows: Row[] = [
    ...(live?.trades ?? []).map((trade): Row => {
      const priced = !["untradable", "missed", "costly"].includes(trade.status);
      const notes = [trade.source === "picked" ? copy.picked : "", trade.unsure ? copy.unsure : ""];
      return {
        key: `bot-${trade.id}`,
        by: BY[trade.grp],
        mint: trade.mint,
        symbol: trade.symbol,
        note: notes.filter(Boolean).join(" · ") || undefined,
        amount: "$100",
        at: trade.loggedAt * 1000,
        open: trade.status === "open",
        status: botStatus[trade.status] + (trade.late ? ` (${copy.lateMark})` : ""),
        pct: priced ? trade.markPct : null,
      };
    }),
    ...trades.map((trade): Row => {
      const open = trade.status === "OPEN";
      return {
        key: trade.id,
        by: "mine",
        mint: trade.mint,
        symbol: trade.symbol,
        pairUrl: trade.pairUrl,
        note: trade.source === "snipe" ? t.snipe : trade.source === "test" ? t.test : undefined,
        amount: `${trade.sizeSol.toFixed(2)} SOL`,
        at: trade.openedAt,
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
  ].sort((a, b) => Number(b.open) - Number(a.open) || b.at - a.at);

  const shown = rows.filter(
    (row) => (!only || row.by === only) && (show === "all" || row.open === (show === "open")),
  );

  const done = trades.filter((trade) => trade.status === "CLOSED");
  const realized = trades.reduce((sum, trade) => sum + realizedPnl(trade), 0);
  const botCard = (grp: Group) => {
    const s = live?.stats[grp];
    return {
      mean: s?.mean ?? null,
      counts: s ? fill(copy.summary, { closed: s.closed, wins: s.wins, open: s.open }) : "—",
      extra: s
        ? [
            fill(copy.withoutBest, { pct: formatPct(s.meanWithoutBest3, 1) }),
            s.missed ? fill(copy.missed, { count: s.missed }) : "",
            s.late ? fill(copy.late, { count: s.late }) : "",
            grp === "DROP" && live?.book.closed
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
    { id: "drop", name: copy.byDrop, ...botCard("DROP") },
    { id: "dropRandom", name: copy.byDropChance, ...botCard("DROP_RANDOM") },
    { id: "rule", name: copy.byRule, ...botCard("RULE") },
    { id: "random", name: copy.byChance, ...botCard("RANDOM") },
    {
      id: "mine",
      name: copy.byYou,
      mean: average(done.map(pctOf)),
      counts: fill(copy.summary, {
        closed: done.length,
        wins: done.filter((trade) => realizedPnl(trade) > 0).length,
        open: trades.length - done.length,
      }),
      extra: fill(copy.realized, { sol: formatSol(realized, true) }),
    },
  ] as const;

  const byName: Record<By, string> = {
    drop: copy.rowDrop,
    dropRandom: copy.rowRandom,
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
      <div className="max-w-prose">
        <h1 className="text-balance text-2xl font-medium">{t.paperLog}</h1>
        <p className="mt-2 text-pretty text-base leading-6">{state}</p>
        <p className="mt-2 text-pretty text-sm leading-6 text-mute">{copy.rule}</p>
      </div>

      <section>
        <dl className="grid max-w-5xl gap-x-12 gap-y-6 text-sm leading-6 md:grid-cols-2">
          {[
            [copy.byDrop, copy.dropBuys, copy.dropSells],
            [copy.byRule, copy.rsiBuys, copy.rsiSells],
          ].map(([name, buys, sells]) => (
            <div key={name}>
              <dt className="text-base font-medium">{name}</dt>
              <dd className="mt-1 text-pretty">
                <span className="text-mute">{copy.ruleBuys}</span> {buys}
              </dd>
              <dd className="mt-1 text-pretty">
                <span className="text-mute">{copy.ruleSells}</span> {sells}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 max-w-prose text-pretty text-sm leading-6 text-warn">{copy.proof}</p>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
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

      {live ? (
        <section>
          <h2 className="text-base font-medium">{copy.byChain}</h2>
          <p className="mt-1 text-sm text-mute">{copy.chainNote}</p>
          <Sheet>
            <table>
              <thead>
                <tr>
                  <th>{t.chain}</th>
                  <th className="text-right">{copy.closedOf}</th>
                  <th className="text-right">{copy.held}</th>
                  <th className="text-right">{copy.perTrade}</th>
                  <th className="text-right">{copy.perRandom}</th>
                </tr>
              </thead>
              <tbody>
                {live.chains.map(({ chain, rule, random }) => (
                  <tr key={chain} className="text-sm tabular-nums">
                    <td>
                      <span className="flex items-center gap-2">
                        <ChainIcon chain={chain} className="size-5" />
                        {CHAINS[chain].name}
                      </span>
                    </td>
                    <td className="text-right">{rule.closed} / 100</td>
                    <td className="text-right">{rule.open}</td>
                    <td className={`text-right ${toneClass(deltaTone(rule.mean))}`}>
                      {formatPct(rule.mean, 1)}
                    </td>
                    <td className={`text-right ${toneClass(deltaTone(random.mean))}`}>
                      {formatPct(random.mean, 1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Sheet>
        </section>
      ) : null}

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
                  <th>{copy.coin}</th>
                  <th>{copy.by}</th>
                  <th>{copy.bought}</th>
                  <th>{copy.status}</th>
                  <th className="text-right">{copy.result}</th>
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
                        <td className="text-sm tabular-nums">
                          <span className="block">{when(row.at)}</span>
                          {row.trade ? (
                            <span className="block text-mute">
                              {formatPrice(row.trade.entryPriceUsd)}
                            </span>
                          ) : null}
                        </td>
                        <td className="text-sm">{row.status}</td>
                        <td
                          className={`text-right text-sm font-medium tabular-nums ${toneClass(deltaTone(row.pct))}`}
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
                          <td colSpan={5} className="wrap">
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
