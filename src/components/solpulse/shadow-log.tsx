import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight, List } from "lucide-react";
import type { LiveTokenSnapshot, ShadowTrade } from "@/lib/solpulse/types";
import { combinedPnl, realizedPnl, unrealizedPnl } from "@/lib/solpulse/engine";
import { deltaTone, formatPct, formatPrice, formatSol, formatTime, shortMint, toneClass } from "@/lib/solpulse/format";
import { ConfirmDialog, CopyMintButton, TokenAvatar, TokenLinks } from "./primitives";
import { Sheet } from "./sheet";

type Filter = "all" | "open" | "closed";

interface ShadowLogProps {
  trades: ShadowTrade[];
  tokensByMint: Map<string, LiveTokenSnapshot>;
  onCloseTrade: (id: string) => void;
}

export function ShadowLog({ trades, tokensByMint, onCloseTrade }: ShadowLogProps) {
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
          <h1 className="text-balance text-2xl font-medium">Paper log</h1>
          <p className="mt-2 max-w-prose text-pretty text-base leading-6 text-mute">
            {trades.length} paper trades. Realized {formatSol(realized, true)}. Moonbags still open are {formatSol(moonbags, true)}.
            {winRate === null ? " Nothing has closed yet." : ` ${winRate.toFixed(0)} percent of closed trades finished ahead.`}
          </p>
        </div>
        <div className="flex w-fit gap-2" role="tablist" aria-label="Filter trades">
          {(
            [
              ["all", "All"],
              ["open", "Open"],
              ["closed", "Closed"],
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
            No paper trades yet. Wait for a rule to cross, or run Test signal from Pairs.
          </p>
        </div>
      ) : (
        <Sheet>
          <table>
            <thead>
              <tr>
                <th>Pair</th>
                <th>Rule</th>
                <th>Entry</th>
                <th>Size</th>
                <th>Slip</th>
                <th>State</th>
                <th className="text-right">Combined</th>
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
                              <span className="mt-0.5 block font-normal text-mute">Snipe</span>
                            ) : trade.isSimulated ? (
                              <span className="mt-0.5 block font-normal text-mute">Test</span>
                            ) : null}
                          </span>
                        </button>
                      </td>
                      <td>
                        <p className="max-w-[14rem] truncate text-sm" title={trade.profileName}>{trade.profileName}</p>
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
  if (trade.status === "OPEN" && trade.costRecovered) {
    return <span>{Math.round(trade.remainingRatio * 100)}% moonbag</span>;
  }
  if (trade.status === "OPEN") return <span>Open</span>;
  return <span className="text-mute">Closed</span>;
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
  const bag = unrealizedPnl(trade, mark);
  const recoverFill = trade.fills.find((fill) => fill.kind === "recover");
  const [confirmClose, setConfirmClose] = useState(false);
  return (
    <div className="space-y-3 text-sm">
      {trade.costRecovered ? (
        <>
          <p>
            <span className="font-medium">Cost recovery, {Math.round((1 - trade.remainingRatio) * 100)}% sold</span>
            <span className="mt-1 block text-mute">
              Recovered {trade.realizedSol.toFixed(4)} SOL
              {recoverFill ? ` at ${formatPrice(recoverFill.priceUsd)}` : ""}
            </span>
          </p>
          <p>
            <span className="font-medium">
              Moonbag, {Math.round(trade.remainingRatio * 100)}% {trade.status === "OPEN" ? "still open" : "closed"}
            </span>
            <span className={`mt-1 block tabular-nums ${toneClass(deltaTone(bag))}`}>
              Mark {formatPrice(mark)}, {formatSol(bag, true)}
            </span>
          </p>
        </>
      ) : (
        <p>
          <span className="font-medium">Position</span>
          <span className="mt-1 block text-mute">
            Mark {formatPrice(mark)}. Trigger {formatPct(trade.triggerChange1mPct, 1)}
            {trade.closeReason ? `. ${trade.closeReason}` : ""}
          </span>
        </p>
      )}
      {trade.horizonMarks.length > 0 ? (
        <p className="text-xs text-mute tabular-nums">
          {trade.horizonMarks.map((item) => `+${item.horizonSec / 60}m ${formatPct(item.changePct, 1)}`).join(", ")}
        </p>
      ) : (
        <p className="text-xs text-mute">Marks print at 1 minute, 5 minutes, and 15 minutes after entry.</p>
      )}
      {trade.status === "OPEN" ? (
        <>
          <button type="button" disabled={closing} onClick={() => setConfirmClose(true)} className="btn-line disabled:opacity-50">
            {closing ? "Closing" : "Close paper trade"}
          </button>
          <ConfirmDialog
            open={confirmClose}
            title={`Close ${trade.symbol}?`}
            body="The paper fill is locked at the current mark. This cannot be undone."
            confirmLabel="Close trade"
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
