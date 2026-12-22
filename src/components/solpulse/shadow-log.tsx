import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight, List } from "lucide-react";
import type { LiveTokenSnapshot, ShadowTrade } from "@/lib/solpulse/types";
import { combinedPnl, realizedPnl, unrealizedPnl } from "@/lib/solpulse/engine";
import { deltaTone, formatPct, formatPrice, formatSol, formatTime, shortMint, toneClass } from "@/lib/solpulse/format";
import { fill, useI18n } from "@/lib/solpulse/i18n";
import { ConfirmDialog, CopyMintButton, TokenAvatar, TokenLinks } from "./primitives";
import { Sheet } from "./sheet";

type Filter = "all" | "open" | "closed";

interface ShadowLogProps {
  trades: ShadowTrade[];
  tokensByMint: Map<string, LiveTokenSnapshot>;
  onCloseTrade: (id: string) => void;
}

export function ShadowLog({ trades, tokensByMint, onCloseTrade }: ShadowLogProps) {
  const { t, tr } = useI18n();
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [closingId, setClosingId] = useState<string | null>(null);

  const filtered = trades.filter((trade) => {
    if (filter === "open") return trade.status === "OPEN";
    if (filter === "closed") return trade.status === "CLOSED";
    return true;
  });

  const markOf = (trade: ShadowTrade) => tokensByMint.get(trade.mint)?.priceUsd ?? null;
  const realized = trades.reduce((sum, trade) => sum + realizedPnl(trade), 0);
  const moonbags = trades
    .filter((trade) => trade.status === "OPEN" && trade.costRecovered)
    .reduce((sum, trade) => sum + unrealizedPnl(trade, markOf(trade)), 0);
  const closed = trades.filter((trade) => trade.status === "CLOSED");
  const wins = closed.filter((trade) => realizedPnl(trade) > 0).length;
  const winRate = closed.length === 0 ? null : (wins / closed.length) * 100;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-xl">
          <h1 className="text-balance text-2xl font-medium">{t.paperLog}</h1>
          <p className="mt-2 max-w-prose text-pretty text-base leading-6 text-mute">
            {fill(t.logSummary, { count: trades.length, realized: formatSol(realized, true), moonbags: formatSol(moonbags, true) })}{" "}
            {winRate === null ? t.logNoneClosed : fill(t.logWinRate, { pct: winRate.toFixed(0) })}
          </p>
        </div>
        <div className="flex w-fit gap-2" role="tablist" aria-label={t.filterTrades}>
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
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
              className="chip"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-16 text-center">
          <List className="size-5 text-mute" strokeWidth={1.5} />
          <p className="mt-4 max-w-sm text-base text-pretty text-mute">
            {t.logEmpty}
          </p>
        </div>
      ) : (
        <Sheet>
          <table>
            <thead>
              <tr>
                <th>{t.pair}</th>
                <th>{t.rule}</th>
                <th>{t.entry}</th>
                <th>{t.size}</th>
                <th>{t.slip}</th>
                <th>{t.state}</th>
                <th className="text-right">{t.combined}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((trade) => {
                const expanded = openId === trade.id;
                const pnl = combinedPnl(trade, markOf(trade));
                const pnlPct = trade.sizeSol > 0 ? (pnl / trade.sizeSol) * 100 : 0;
                return (
                  <Fragment key={trade.id}>
                    <tr key={trade.id}>
                      <td>
                        <button type="button" onClick={() => setOpenId(expanded ? null : trade.id)} className="flex max-w-[16rem] items-center gap-2 text-left font-medium">
                          {expanded ? <ChevronDown className="size-4 shrink-0 text-mute" /> : <ChevronRight className="size-4 shrink-0 text-mute" />}
                          <TokenAvatar symbol={trade.symbol} mint={trade.mint} />
                          <span className="min-w-0">
                            <span className="block truncate" title={trade.symbol}>{trade.symbol}</span>
                            {trade.source === "snipe" ? (
                              <span className="mt-0.5 block font-normal text-mute">{t.snipe}</span>
                            ) : trade.isSimulated ? (
                              <span className="mt-0.5 block font-normal text-mute">{t.test}</span>
                            ) : null}
                          </span>
                        </button>
                      </td>
                      <td>
                        <p className="max-w-[14rem] truncate text-sm" title={tr(trade.profileName)}>{tr(trade.profileName)}</p>
                        <p className="mt-0.5 flex items-center gap-2 text-mute">
                          <span className="tabular-nums">{shortMint(trade.mint)}</span>
                          <CopyMintButton mint={trade.mint} />
                          <TokenLinks mint={trade.mint} pairUrl={trade.pairUrl} />
                        </p>
                      </td>
                      <td className="text-sm">
                        <span className="block tabular-nums">{formatPrice(trade.entryPriceUsd)}</span>
                        <span className="block text-mute tabular-nums">{formatTime(trade.openedAt)}</span>
                      </td>
                      <td className="text-sm tabular-nums">{trade.sizeSol.toFixed(2)} SOL</td>
                      <td className="text-sm tabular-nums">{trade.entrySlippagePct.toFixed(1)}%</td>
                      <td className="text-sm">
                        <TradeStatus trade={trade} />
                      </td>
                      <td className={`text-right text-sm font-medium tabular-nums ${toneClass(deltaTone(pnl))}`}>
                        {formatSol(pnl, true)}
                        <span className="mt-0.5 block font-normal">{formatPct(pnlPct, 1)}</span>
                      </td>
                    </tr>
                    {expanded ? (
                      <tr>
                        <td colSpan={7} className="wrap">
                          <Detail
                            trade={trade}
                            mark={markOf(trade)}
                            closing={closingId === trade.id}
                            onClose={() => {
                              setClosingId(trade.id);
                              onCloseTrade(trade.id);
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
  );
}

function TradeStatus({ trade }: { trade: ShadowTrade }) {
  const { t } = useI18n();
  if (trade.status === "OPEN" && trade.costRecovered) {
    return <span>{fill(t.moonbagShare, { pct: Math.round(trade.remainingRatio * 100) })}</span>;
  }
  if (trade.status === "OPEN") return <span>{t.open}</span>;
  return <span className="text-mute">{t.closed}</span>;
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
            <span className="font-medium">{fill(t.costRecovery, { pct: Math.round((1 - trade.remainingRatio) * 100) })}</span>
            <span className="mt-1 block text-mute">
              {recoverFill
                ? fill(t.recoveredAt, { sol: trade.realizedSol.toFixed(4), price: formatPrice(recoverFill.priceUsd) })
                : fill(t.recovered, { sol: trade.realizedSol.toFixed(4) })}
            </span>
          </p>
          <p>
            <span className="font-medium">
              {fill(trade.status === "OPEN" ? t.moonbagOpen : t.moonbagClosed, { pct: Math.round(trade.remainingRatio * 100) })}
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
            {fill(t.markTrigger, { price: formatPrice(mark), pct: formatPct(trade.triggerChange1mPct, 1) })}
            {trade.closeReason ? ` · ${tr(trade.closeReason)}` : ""}
          </span>
        </p>
      )}
      {trade.horizonMarks.length > 0 ? (
        <p className="text-xs text-mute tabular-nums">
          {trade.horizonMarks.map((item) => fill(t.horizon, { min: item.horizonSec / 60, pct: formatPct(item.changePct, 1) })).join(", ")}
        </p>
      ) : (
        <p className="text-xs text-mute">{t.horizonNote}</p>
      )}
      {trade.status === "OPEN" ? (
        <>
          <button type="button" disabled={closing} onClick={() => setConfirmClose(true)} className="btn-line disabled:opacity-50">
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
