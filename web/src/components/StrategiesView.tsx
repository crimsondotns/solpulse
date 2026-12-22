import React from "react";
import { Pencil, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import type { ClientProfile } from "../types";
import { formatUsd } from "../utils/format";

interface StrategiesViewProps {
  profiles: ClientProfile[];
  onNew: () => void;
  onEdit: (profile: ClientProfile) => void;
  onToggle: (profile: ClientProfile) => void;
  onDelete: (profile: ClientProfile) => void;
}

export function StrategiesView({
  profiles,
  onNew,
  onEdit,
  onToggle,
  onDelete,
}: StrategiesViewProps) {
  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[28px] leading-[1.2] text-[#e6e5e3]">Strategies</h1>
          <p className="mt-2 text-[14px] leading-[1.5] text-[#9f9e9d]">
            Rule-based Solana entry filters, slippage caps, and automated 10% moonbag exits.
          </p>
        </div>

        <button
          type="button"
          onClick={onNew}
          className="inline-flex h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#e6e5e3] px-4 text-[15px] font-medium text-[#1e1d1d] transition-colors duration-150 hover:bg-[#f8f8f7]"
        >
          <Plus className="h-4 w-4" strokeWidth={2.2} />
          <span>New Strategy</span>
        </button>
      </div>

      {/* Resend Featured Container */}
      <div className="grok-panel overflow-hidden">
        {profiles.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
            <SlidersHorizontal className="h-5 w-5 text-[#7b7a79]" strokeWidth={1.7} />
            <p className="mt-3 text-[14px] text-[#9f9e9d]">No strategies configured yet.</p>
            <button
              type="button"
              onClick={onNew}
              className="mt-4 inline-flex h-[40px] items-center gap-1.5 rounded-full bg-[#e6e5e3] px-5 text-[15px] font-medium text-[#1e1d1d] hover:bg-[#f8f8f7]"
            >
              <Plus className="h-4 w-4" strokeWidth={2.2} />
              <span>Create Strategy</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-white/[0.08] bg-[#191919]">
                <tr className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7b7a79]">
                  <th className="py-3.5 pl-6 pr-3 font-medium">STRATEGY</th>
                  <th className="px-3 py-3.5 font-medium">ENTRY RULE</th>
                  <th className="px-3 py-3.5 font-medium">EXIT &amp; MOONBAG</th>
                  <th className="px-3 py-3.5 text-right font-medium">SIZE / SLIP</th>
                  <th className="px-3 py-3.5 text-center font-medium">ACTIVE</th>
                  <th className="py-3.5 pl-3 pr-6 text-right font-medium">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {profiles.map((p) => (
                  <tr
                    key={p.id}
                    className="transition-colors duration-150 hover:bg-white/[0.025]"
                  >
                    <td className="py-4 pl-6 pr-3">
                      <div className="text-[14px] font-medium text-[#e6e5e3]">{p.name}</div>
                      <div className="mt-0.5 tabular-nums text-[12px] text-[#7b7a79]">
                        Max {p.maxOpenPositions} open · Loss cap {p.dailyLossLimitSol} SOL
                      </div>
                    </td>
                    <td className="px-3 py-4 tabular-nums text-[12px] text-[#e6e5e3]">
                      1m ≥ +{p.minChange1mPct}% · Liq ≥ {formatUsd(p.minLiquidityUsd)} · Age ≥{" "}
                      {p.minPoolAgeDays}d
                    </td>
                    <td className="px-3 py-4 tabular-nums text-[12px] text-[#9f9e9d]">
                      {p.recoverCostMoonbag
                        ? `Cost Recovery @ 2x · ${p.moonbagPct}% Moonbag`
                        : `TP +${p.takeProfitPct}%`}{" "}
                      · SL -{p.stopLossPct}%
                    </td>
                    <td className="px-3 py-4 text-right tabular-nums text-[12.5px] text-[#e6e5e3]">
                      {p.tradeSizeSol} SOL · ≤{p.maxSlippagePct}%
                    </td>
                    <td className="px-3 py-4 text-center">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={p.enabled}
                        aria-label={`Toggle ${p.name}`}
                        onClick={() => onToggle(p)}
                        className={`relative inline-flex h-5 w-9 items-center rounded-full border transition-colors duration-200 ${
                          p.enabled
                            ? "border-[#26c873]/40 bg-[#26c873]/20"
                            : "border-white/10 bg-[#1e1d1d]"
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 rounded-full transition-transform duration-200 ${
                            p.enabled
                              ? "translate-x-[18px] bg-[#26c873]"
                              : "translate-x-[2px] bg-[#7b7a79]"
                          }`}
                        />
                      </button>
                    </td>
                    <td className="py-4 pl-3 pr-6 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(p)}
                          title="Edit strategy"
                          aria-label={`Edit ${p.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] border border-transparent text-[#9f9e9d] transition-colors hover:border-white/10 hover:bg-white/[0.05] hover:text-[#e6e5e3]"
                        >
                          <Pencil className="h-3.5 w-3.5" strokeWidth={1.8} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(p)}
                          title="Delete strategy"
                          aria-label={`Delete ${p.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] border border-transparent text-[#9f9e9d] transition-colors hover:border-[#ff283a]/30 hover:bg-[#ff283a]/10 hover:text-[#ff283a]"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
