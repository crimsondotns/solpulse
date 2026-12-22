import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, List } from "lucide-react";
import type { LiveTokenSnapshot, ShadowTrade } from "../types";
import {
  deltaColor,
  formatPct,
  formatPrice,
  formatSol,
  formatTime,
  shortMint,
} from "../utils/format";
import { CopyMintButton, TokenAvatar, TokenExternalLinks } from "./TokenPrimitives";

type FilterMode = "ALL" | "OPEN" | "CLOSED";

interface ShadowLogProps {
  trades: ShadowTrade[];
  tokensByMint: Map<string, LiveTokenSnapshot>;
  closingId: string | null;
  onCloseTrade: (tradeId: string) => void;
}

export function ShadowLog({ trades, tokensByMint, closingId, onCloseTrade }: ShadowLogProps) {
  const [filter, setFilter] = useState<FilterMode>("ALL");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filtered = useMemo(() => {
    if (filter === "ALL") return trades;
    return trades.filter((t) => t.status === filter);
  }, [trades, filter]);

  const kpis = useMemo(() => {
    const closed = trades.filter((t) => t.status === "CLOSED");
    const wins = closed.filter((t) => t.pnlSol > 0).length;
    const realizedPnl = closed.reduce((acc, t) => acc + t.pnlSol, 0);

    let unrealizedMoonbags = 0;
    for (const t of trades) {
      if (t.status === "OPEN") {
        const live = tokensByMint.get(t.mint);
        const markPrice = live?.priceInQuote ?? t.entryPriceInQuote;
        const remaining = t.tokenAmountRemaining ?? 0;
        const markSol = remaining * markPrice;
        unrealizedMoonbags += t.realizedSol + markSol - t.sizeSol;
      }
    }

    return {
      totalTrades: trades.length,
      realizedPnl,
      unrealizedMoonbags,
      winRate: closed.length > 0 ? (wins / closed.length) * 100 : null,
    };
  }, [trades, tokensByMint]);

  const segments: { id: FilterMode; label: string }[] = [
    { id: "ALL", label: "All" },
    { id: "OPEN", label: "Open" },
    { id: "CLOSED", label: "Closed" },
  ];

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[28px] leading-[1.2] text-[#e6e5e3]">Shadow Log</h1>
          <p className="mt-2 text-[14px] leading-[1.5] text-[#9f9e9d]">
            Paper-simulated entries, cost-recovery partial fills, and live 10% moonbag tracking.
          </p>
        </div>

        <div className="inline-flex rounded-full border border-[#383836] bg-[#191919] p-1">
          {segments.map((seg) => (
            <button
              key={seg.id}
              type="button"
              onClick={() => setFilter(seg.id)}
              className={`h-8 rounded-[10px] px-3.5 text-[13px] font-medium transition-colors ${
                filter === seg.id
                  ? "bg-white/[0.08] text-[#e6e5e3]"
                  : "text-[#9f9e9d] hover:text-[#e6e5e3]"
              }`}
            >
              {seg.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4-Col KPI Strip */}
      <div className="grid grid-cols-2 divide-y divide-white/[0.06] rounded-[16px] border border-[#383836] bg-[#191919] md:grid-cols-4 md:divide-x md:divide-y-0">
        <div className="px-6 py-5">
          <div className="text-[12px] font-medium text-[#9f9e9d]">Total Trades</div>
          <div className="mt-1.5 tabular-nums text-[24px] font-medium leading-7  text-[#e6e5e3]">
            {kpis.totalTrades}
          </div>
        </div>
        <div className="px-6 py-5">
          <div className="text-[12px] font-medium text-[#9f9e9d]">Realized PnL</div>
          <div
            className={`mt-1.5 tabular-nums text-[24px] font-medium leading-7  ${
              kpis.realizedPnl === 0 ? "text-[#e6e5e3]" : deltaColor(kpis.realizedPnl)
            }`}
          >
            {formatSol(kpis.realizedPnl, true)}
          </div>
        </div>
        <div className="px-6 py-5">
          <div className="text-[12px] font-medium text-[#9f9e9d]">Unrealized (Moonbags)</div>
          <div
            className={`mt-1.5 tabular-nums text-[24px] font-medium leading-7  ${
              kpis.unrealizedMoonbags === 0 ? "text-[#e6e5e3]" : deltaColor(kpis.unrealizedMoonbags)
            }`}
          >
            {formatSol(kpis.unrealizedMoonbags, true)}
          </div>
        </div>
        <div className="px-6 py-5">
          <div className="text-[12px] font-medium text-[#9f9e9d]">Win Rate</div>
          <div className="mt-1.5 tabular-nums text-[24px] font-medium leading-7  text-[#e6e5e3]">
            {kpis.winRate !== null ? `${kpis.winRate.toFixed(1)}%` : "—"}
          </div>
        </div>
      </div>

      {/* Main Featured Container */}
      <div className="grok-panel overflow-hidden">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
            <List className="h-5 w-5 text-[#7b7a79]" strokeWidth={1.7} />
            <p className="mt-3 text-[14px] text-[#9f9e9d]">
              No shadow trades yet. Trigger a strategy or run Test Signal from Live Feed.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-white/[0.08] bg-[#191919]">
                <tr className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7b7a79]">
                  <th className="py-3.5 pl-6 pr-3 font-medium">TOKEN</th>
                  <th className="px-3 py-3.5 font-medium">STRATEGY</th>
                  <th className="px-3 py-3.5 text-right font-medium">ENTRY</th>
                  <th className="px-3 py-3.5 text-right font-medium">SIZE / SLIP</th>
                  <th className="px-3 py-3.5 text-right font-medium">STATUS</th>
                  <th className="py-3.5 pl-3 pr-6 text-right font-medium">COMBINED PNL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filtered.map((t) => {
                  const live = tokensByMint.get(t.mint);
                  const imageUrl = t.imageUrl ?? live?.imageUrl;
                  const pairUrl = t.pairUrl ?? live?.pairUrl;
                  const markPriceUsd = live?.priceUsd ?? t.entryPriceUsd;
                  const markPriceQuote = live?.priceInQuote ?? t.entryPriceInQuote;
                  const remainingTokens = t.tokenAmountRemaining ?? 0;
                  const unrealizedSol =
                    t.status === "OPEN" ? remainingTokens * markPriceQuote : 0;
                  const combinedPnlSol =
                    t.status === "CLOSED" ? t.pnlSol : t.realizedSol + unrealizedSol - t.sizeSol;
                  const combinedPnlPct =
                    t.sizeSol > 0 ? (combinedPnlSol / t.sizeSol) * 100 : t.pnlPct;

                  const isMoonbag = t.status === "OPEN" && t.costRecovered;
                  const isExpanded = expandedIds.has(t.id) || isMoonbag;
                  const costRecoveryFill = t.fills?.find(
                    (f) => f.kind === "COST_RECOVERY" || f.ratioSold >= 0.5
                  );

                  return (
                    <React.Fragment key={t.id}>
                      <tr
                        onClick={() => toggleExpand(t.id)}
                        className="group cursor-pointer transition-colors duration-150 hover:bg-white/[0.025]"
                      >
                        <td className="py-3 pl-6 pr-3">
                          <div className="flex items-center gap-2.5">
                            <span className="text-[#7b7a79]">
                              {isExpanded ? (
                                <ChevronDown className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5" />
                              )}
                            </span>
                            <TokenAvatar symbol={t.symbol} imageUrl={imageUrl} size={24} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-[14px] font-medium text-[#e6e5e3]">
                                  {t.symbol}
                                </span>
                                {t.isSimulated && (
                                  <span className="rounded-full border border-white/10 px-1.5 py-0.5 tabular-nums text-[10px] text-[#9f9e9d]">
                                    SIM
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1 leading-none">
                                <span className="tabular-nums text-[12px] text-[#9f9e9d]">
                                  {shortMint(t.mint)}
                                </span>
                                <CopyMintButton mint={t.mint} />
                                <TokenExternalLinks mint={t.mint} pairUrl={pairUrl} />
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-3 py-3 text-[13px] text-[#9f9e9d]">{t.profileName}</td>

                        <td className="px-3 py-3 text-right">
                          <div className="tabular-nums text-[13px] text-[#e6e5e3]">
                            {formatPrice(t.entryPriceUsd)}
                          </div>
                          <div className="tabular-nums text-[11.5px] text-[#7b7a79]">
                            {formatTime(t.openedAt)}
                          </div>
                        </td>

                        <td className="px-3 py-3 text-right tabular-nums text-[12.5px] text-[#9f9e9d]">
                          {t.sizeSol.toFixed(2)} SOL · {t.entrySlippagePct.toFixed(1)}%
                        </td>

                        <td className="px-3 py-3 text-right">
                          {isMoonbag ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7b5ffd]/15 px-2.5 py-0.5 tabular-nums text-[11.5px] font-medium text-[#b3a6ff]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#7b5ffd]" />
                              10% MOONBAG
                            </span>
                          ) : t.status === "OPEN" ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#26c873]/10 px-2.5 py-0.5 tabular-nums text-[11.5px] font-medium text-[#26c873]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#26c873]" />
                              OPEN
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-white/[0.06] px-2.5 py-0.5 tabular-nums text-[11.5px] font-medium text-[#9f9e9d]">
                              CLOSED
                            </span>
                          )}
                        </td>

                        <td className="py-3 pl-3 pr-6 text-right">
                          <div className={`tabular-nums text-[13px] font-medium ${deltaColor(combinedPnlSol)}`}>
                            {formatSol(combinedPnlSol, true)}
                          </div>
                          <div className={`tabular-nums text-[11.5px] ${deltaColor(combinedPnlPct)}`}>
                            {formatPct(combinedPnlPct, 1)}
                          </div>
                        </td>
                      </tr>

                      {/* Inline Indented Partial-Fill Tree Sub-Rows */}
                      {isExpanded && (
                        <tr className="bg-[#1e1d1d]/40">
                          <td colSpan={6} className="py-3 pl-14 pr-6">
                            <div className="space-y-2 border-l border-[#383836] pl-4">
                              {t.costRecovered ? (
                                <>
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                                    <span className="tabular-nums text-[#9f9e9d]">
                                      ↳ Leg 1 · Cost Recovery (90% sold)
                                    </span>
                                    <span className="tabular-nums text-[#e6e5e3]">
                                      Fill {formatPrice(costRecoveryFill?.priceUsd ?? markPriceUsd)} ·
                                      Recovered {t.realizedSol.toFixed(4)} SOL
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                                    <span className="tabular-nums text-[#b3a6ff]">
                                      ↳ Leg 2 · Moonbag (10% open)
                                    </span>
                                    <div className="flex items-center gap-3">
                                      <span className="tabular-nums text-[#9f9e9d]">
                                        Mark {formatPrice(markPriceUsd)} · Unrealized{" "}
                                        <span className={deltaColor(unrealizedSol)}>
                                          +{unrealizedSol.toFixed(4)} SOL
                                        </span>
                                      </span>
                                      {t.status === "OPEN" && (
                                        <button
                                          type="button"
                                          disabled={closingId === t.id}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            onCloseTrade(t.id);
                                          }}
                                          className="h-7 rounded-full border border-[#383836] bg-transparent px-3 text-[11.5px] font-medium text-[#e6e5e3] hover:border-white/30 hover:bg-[#282726] disabled:opacity-50"
                                        >
                                          {closingId === t.id ? "Closing…" : "Close Shadow"}
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </>
                              ) : (
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                                  <span className="tabular-nums text-[#9f9e9d]">
                                    ↳ Position · Mark {formatPrice(markPriceUsd)} · Trigger{" "}
                                    {formatPct(t.triggerChange1mPct, 2)}
                                    {t.closeReason ? ` · ${t.closeReason}` : ""}
                                  </span>
                                  <div className="flex items-center gap-3">
                                    {t.horizonMarks && t.horizonMarks.length > 0 && (
                                      <span className="tabular-nums text-[11.5px] text-[#7b7a79]">
                                        {t.horizonMarks
                                          .map(
                                            (h) =>
                                              `+${h.horizonSec / 60}m ${formatPct(h.changePct, 1)}`
                                          )
                                          .join(" · ")}
                                      </span>
                                    )}
                                    {t.status === "OPEN" && (
                                      <button
                                        type="button"
                                        disabled={closingId === t.id}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onCloseTrade(t.id);
                                        }}
                                        className="h-7 rounded-full border border-[#383836] bg-transparent px-3 text-[11.5px] font-medium text-[#e6e5e3] hover:border-white/30 hover:bg-[#282726] disabled:opacity-50"
                                      >
                                        {closingId === t.id ? "Closing…" : "Close Shadow"}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
