import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { ClientProfile, ClientProfileInput } from "../types";

interface StrategyDrawerProps {
  open: boolean;
  initial: ClientProfile | null;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (input: ClientProfileInput, existingId?: string) => void;
}

const DEFAULT_FORM: ClientProfileInput = {
  name: "",
  enabled: true,
  minLiquidityUsd: 100_000,
  minPoolAgeDays: 90,
  minChange1mPct: 5,
  minUniqueBuyers5m: 5,
  maxSlippagePct: 10,
  tradeSizeSol: 0.5,
  takeProfitPct: 25,
  stopLossPct: 15,
  trailingStopPct: 8,
  recoverCostMoonbag: true,
  moonbagPct: 10,
  cooldownSec: 300,
  maxOpenPositions: 5,
  dailyLossLimitSol: 2,
  requireRevokedAuthorities: true,
};

function UnitInput({
  label,
  value,
  unit,
  step = "any",
  min = 0,
  onChange,
}: {
  label: string;
  value: number;
  unit: string;
  step?: string | number;
  min?: number;
  onChange: (val: number) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] font-medium text-[#9f9e9d]">{label}</span>
      <div className="grok-field flex h-[40px] items-center px-3">
        <input
          type="number"
          step={step}
          min={min}
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => onChange(Number(e.target.value))}
          className="h-full w-full bg-transparent tabular-nums text-[13px] text-[#e6e5e3] focus:outline-none"
        />
        <span className="ml-2 shrink-0 tabular-nums text-[11.5px] text-[#7b7a79]">{unit}</span>
      </div>
    </label>
  );
}

export function StrategyDrawer({
  open,
  initial,
  saving,
  error,
  onClose,
  onSave,
}: StrategyDrawerProps) {
  const [form, setForm] = useState<ClientProfileInput>(DEFAULT_FORM);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = initial;
      setForm(rest);
    } else {
      setForm(DEFAULT_FORM);
    }
  }, [open, initial]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const setField = <K extends keyof ClientProfileInput>(key: K, val: ClientProfileInput[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(form, initial?.id);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#1e1d1d]/70 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Right-anchored 460px Resend Drawer */}
      <form
        onSubmit={handleSubmit}
        className="relative z-10 flex h-full w-full max-w-[460px] flex-col border-l border-[#383836] bg-[#191919] shadow-[0_0_32px_rgba(123,95,253,0.14)]"
      >
        {/* Header */}
        <div className="flex h-[68px] shrink-0 items-center justify-between border-b border-white/[0.08] px-6">
          <h2 className="text-[18px] font-semibold text-[#e6e5e3]">
            {initial ? "Edit Strategy" : "New Strategy"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="flex h-8 w-8 items-center justify-center rounded-[10px] text-[#9f9e9d] transition-colors hover:bg-white/[0.06] hover:text-[#e6e5e3]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-6">
          {error && (
            <div className="rounded-[10px] border border-[#ff283a]/30 bg-[#ff283a]/10 px-3.5 py-2.5 text-[13px] text-[#ff283a]">
              {error}
            </div>
          )}

          {/* Strategy Name */}
          <div>
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-medium text-[#9f9e9d]">
                Strategy Name
              </span>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setField("name", e.target.value)}
                placeholder="e.g. Old Coin 1m Breakout"
                className="grok-field h-[40px] w-full px-3 text-[14px] placeholder-[#7b7a79]"
              />
            </label>
          </div>

          {/* Section 1: Entry Filter */}
          <section className="space-y-3.5 border-t border-white/[0.08] pt-5">
            <h3 className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7b7a79]">
              Entry Filter
            </h3>
            <div className="grid grid-cols-2 gap-3.5">
              <UnitInput
                label="Min 1m Change"
                value={form.minChange1mPct}
                unit="%"
                step={0.5}
                onChange={(v) => setField("minChange1mPct", v)}
              />
              <UnitInput
                label="Min Liquidity"
                value={form.minLiquidityUsd}
                unit="USD"
                step={10000}
                onChange={(v) => setField("minLiquidityUsd", v)}
              />
              <UnitInput
                label="Min Pool Age"
                value={form.minPoolAgeDays}
                unit="days"
                step={1}
                onChange={(v) => setField("minPoolAgeDays", v)}
              />
              <UnitInput
                label="Min Unique Buyers (5m)"
                value={form.minUniqueBuyers5m}
                unit="wallets"
                step={1}
                onChange={(v) => setField("minUniqueBuyers5m", Math.max(0, Math.round(v)))}
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-[10px] border border-white/[0.08] bg-[#1e1d1d]/40 px-3.5 py-2.5">
              <span className="text-[13px] text-[#e6e5e3]">Require Mint &amp; Freeze Revoked</span>
              <input
                type="checkbox"
                checked={form.requireRevokedAuthorities}
                onChange={(e) => setField("requireRevokedAuthorities", e.target.checked)}
                className="h-4 w-4 accent-[#7b5ffd]"
              />
            </label>
          </section>

          {/* Section 2: Exit & Moonbag Rules */}
          <section className="space-y-3.5 border-t border-white/[0.08] pt-5">
            <h3 className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7b7a79]">
              Exit &amp; Moonbag Rules
            </h3>
            <div className="grid grid-cols-2 gap-3.5">
              <UnitInput
                label="Take Profit"
                value={form.takeProfitPct}
                unit="%"
                step={1}
                onChange={(v) => setField("takeProfitPct", v)}
              />
              <UnitInput
                label="Stop Loss"
                value={form.stopLossPct}
                unit="%"
                step={1}
                onChange={(v) => setField("stopLossPct", v)}
              />
              <UnitInput
                label="Trailing Stop"
                value={form.trailingStopPct}
                unit="%"
                step={1}
                onChange={(v) => setField("trailingStopPct", v)}
              />
              <UnitInput
                label="Moonbag Size"
                value={form.moonbagPct}
                unit="%"
                step={1}
                onChange={(v) => setField("moonbagPct", v)}
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-[10px] border border-white/[0.08] bg-[#1e1d1d]/40 px-3.5 py-2.5">
              <span className="text-[13px] text-[#e6e5e3]">
                Recover Initial Cost @ 2x &amp; Keep Moonbag
              </span>
              <input
                type="checkbox"
                checked={form.recoverCostMoonbag}
                onChange={(e) => setField("recoverCostMoonbag", e.target.checked)}
                className="h-4 w-4 accent-[#7b5ffd]"
              />
            </label>
          </section>

          {/* Section 3: Risk Limits */}
          <section className="space-y-3.5 border-t border-white/[0.08] pt-5">
            <h3 className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7b7a79]">
              Risk Limits
            </h3>
            <div className="grid grid-cols-2 gap-3.5">
              <UnitInput
                label="Trade Size"
                value={form.tradeSizeSol}
                unit="SOL"
                step={0.1}
                onChange={(v) => setField("tradeSizeSol", v)}
              />
              <UnitInput
                label="Max Slippage"
                value={form.maxSlippagePct}
                unit="%"
                step={0.5}
                onChange={(v) => setField("maxSlippagePct", v)}
              />
              <UnitInput
                label="Max Open Positions"
                value={form.maxOpenPositions}
                unit="pos"
                step={1}
                onChange={(v) => setField("maxOpenPositions", Math.max(1, Math.round(v)))}
              />
              <UnitInput
                label="Daily Loss Limit"
                value={form.dailyLossLimitSol}
                unit="SOL"
                step={0.5}
                onChange={(v) => setField("dailyLossLimitSol", v)}
              />
              <UnitInput
                label="Per-Mint Cooldown"
                value={form.cooldownSec}
                unit="sec"
                step={30}
                onChange={(v) => setField("cooldownSec", Math.max(30, Math.round(v)))}
              />
            </div>
          </section>
        </div>

        {/* Sticky Footer */}
        <div className="flex shrink-0 items-center justify-end gap-3 border-t border-white/[0.08] bg-[#191919] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-[40px] items-center rounded-[10px] px-4 text-[14px] font-medium text-[#9f9e9d] transition-colors hover:text-[#e6e5e3]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-[40px] items-center justify-center rounded-full bg-[#e6e5e3] px-5 text-[15px] font-medium text-[#1e1d1d] transition-colors duration-150 hover:bg-[#f8f8f7] disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save Strategy"}
          </button>
        </div>
      </form>
    </div>
  );
}
