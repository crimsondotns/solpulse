import React from "react";
import { Menu, Pause, Play, Plus, X } from "lucide-react";
import type { FeedHealth } from "../types";
import { ReticleMark } from "./TokenPrimitives";

export type NavTab = "live" | "strategies" | "shadow" | "connections";

interface TopNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onNewStrategy: () => void;
  feedHealth: FeedHealth | null;
  pairCount: number;
  strategyCount: number;
  openShadowCount: number;
  paused: boolean;
  onTogglePause: () => void;
  mobileOpen: boolean;
  onToggleMobile: () => void;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: "live", label: "Live Feed" },
  { id: "strategies", label: "Strategies" },
  { id: "shadow", label: "Shadow Log" },
  { id: "connections", label: "Connections" },
];

export function TopNav({
  activeTab,
  onSelectTab,
  onNewStrategy,
  feedHealth,
  pairCount,
  strategyCount,
  openShadowCount,
  paused,
  onTogglePause,
  mobileOpen,
  onToggleMobile,
  onCloseMobile,
}: TopNavProps) {
  const dotClass = paused
    ? "bg-[#7b7a79]"
    : !feedHealth || feedHealth.status === "healthy"
    ? "bg-[#26c873] live-dot"
    : feedHealth.status === "degraded"
    ? "bg-[#ff9704]"
    : "bg-[#ff283a]";

  return (
    <header className="grok-topbar sticky top-0 z-30 w-full bg-[#1e1d1d]/85 backdrop-blur-md">
      <div className="mx-auto flex h-[72px] max-w-[1120px] items-center justify-between gap-4 border-b border-white/[0.08] px-6">
        {/* Left: Brand + Resend Feature Pill */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onSelectTab("live")}
            className="flex items-center gap-2.5 text-left transition-opacity hover:opacity-90"
          >
            <ReticleMark size={22} />
            <span className="text-[16px] font-semibold  text-[#e6e5e3]">SolPulse</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab("connections")}
            title="DEX Screener feed status"
            className="grok-status-pill hidden items-center gap-2 rounded-full px-3 py-1 text-[12px] font-medium text-[#e6e5e3] transition-colors sm:inline-flex"
          >
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`} />
            <span className="tabular-nums text-[11.5px] text-[#e6e5e3]">
              {paused ? "Paused" : `Shadow · ${pairCount} pairs`}
            </span>
          </button>
        </div>

        {/* Center: Clean Resend Nav Links */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[14px] font-medium transition-colors duration-200 ${
                  active
                    ? "text-[#e6e5e3]"
                    : "text-[#9f9e9d] hover:bg-white/[0.05] hover:text-[#e6e5e3]"
                }`}
              >
                <span>{item.label}</span>
                {item.id === "strategies" && strategyCount > 0 && (
                  <span className="tabular-nums text-[11px] text-[#7b7a79]">{strategyCount}</span>
                )}
                {item.id === "shadow" && openShadowCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#26c873]/10 px-1.5 py-0.5 tabular-nums text-[10.5px] text-[#26c873]">
                    {openShadowCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Quiet Pause Ghost + Resend Dark Contained Primary CTA */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onTogglePause}
            className="hidden items-center gap-1.5 rounded-[10px] px-2.5 py-2 text-[14px] font-medium text-[#9f9e9d] transition-colors duration-200 hover:text-[#e6e5e3] sm:inline-flex"
          >
            {paused ? (
              <>
                <Play className="h-3.5 w-3.5" strokeWidth={2} />
                <span>Resume</span>
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5" strokeWidth={2} />
                <span>Pause</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onNewStrategy}
            className="inline-flex h-[40px] items-center justify-center gap-1.5 rounded-full bg-[#e6e5e3] px-4 text-[15px] font-medium text-[#1e1d1d] transition-colors duration-150 hover:bg-[#f8f8f7]"
          >
            <Plus className="h-4 w-4" strokeWidth={2.2} />
            <span className="hidden sm:inline">New Strategy</span>
            <span className="sm:hidden">New</span>
          </button>

          <button
            type="button"
            onClick={onToggleMobile}
            aria-label="Toggle menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-[#9f9e9d] hover:bg-white/[0.05] hover:text-[#e6e5e3] md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Nav Dropdown */}
      {mobileOpen && (
        <div className="border-b border-white/[0.08] bg-[#191919] px-6 py-4 md:hidden">
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(item.id);
                    onCloseMobile();
                  }}
                  className={`flex h-11 items-center justify-between rounded-[10px] px-3 text-[14px] font-medium transition-colors ${
                    active
                      ? "bg-white/[0.06] text-[#e6e5e3]"
                      : "text-[#9f9e9d] hover:bg-white/[0.04] hover:text-[#e6e5e3]"
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === "strategies" && (
                    <span className="tabular-nums text-[12px] text-[#7b7a79]">{strategyCount}</span>
                  )}
                  {item.id === "shadow" && openShadowCount > 0 && (
                    <span className="rounded-full bg-[#26c873]/10 px-2 py-0.5 tabular-nums text-[11px] text-[#26c873]">
                      {openShadowCount}
                    </span>
                  )}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                onTogglePause();
                onCloseMobile();
              }}
              className="mt-2 flex h-11 items-center justify-between rounded-[10px] border border-white/10 px-3 text-[14px] font-medium text-[#9f9e9d] hover:text-[#e6e5e3]"
            >
              <span>{paused ? "Resume Feed" : "Pause Feed"}</span>
              <span className="tabular-nums text-[12px] text-[#7b7a79]">{pairCount} pairs</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
