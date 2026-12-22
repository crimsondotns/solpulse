import React from "react";
import type { ConfigStatus } from "../types";

interface ConnectionsViewProps {
  config: ConfigStatus | null;
}

interface SettingRow {
  title: string;
  description: string;
  statusLabel: string;
  badgeClass: string;
  dotClass: string;
  meta: string;
}

export function ConnectionsView({ config }: ConnectionsViewProps) {
  const rows: SettingRow[] = config
    ? [
        {
          title: "DEX Screener Feed",
          description: "Zero-cost Solana pool polling & rolling 1m momentum feed",
          statusLabel:
            config.integrations.dexscreenerPoll.status === "healthy"
              ? "Connected"
              : config.integrations.dexscreenerPoll.status,
          badgeClass:
            config.integrations.dexscreenerPoll.status === "healthy"
              ? "bg-[#26c873]/10 text-[#26c873]"
              : config.integrations.dexscreenerPoll.status === "degraded"
              ? "bg-[#ff9704]/10 text-[#ff9704]"
              : "bg-[#ff283a]/10 text-[#ff283a]",
          dotClass:
            config.integrations.dexscreenerPoll.status === "healthy"
              ? "bg-[#26c873]"
              : config.integrations.dexscreenerPoll.status === "degraded"
              ? "bg-[#ff9704]"
              : "bg-[#ff283a]",
          meta: `Poll ${config.pollIntervalMs / 1000}s · ${config.integrations.dexscreenerPoll.cost}`,
        },
        {
          title: "GeckoTerminal",
          description: "Tier C on-trigger unique buyer count check to filter wash trades",
          statusLabel: "Ready",
          badgeClass: "bg-[#26c873]/10 text-[#26c873]",
          dotClass: "bg-[#26c873]",
          meta: config.integrations.geckoterminal.cost,
        },
        {
          title: "Jupiter Quote Engine",
          description: "Simulated buy & sell execution quotes with real slippage estimation",
          statusLabel: config.integrations.jupiterQuote.hasApiKey ? "API Key" : "Public",
          badgeClass: "bg-[#26c873]/10 text-[#26c873]",
          dotClass: "bg-[#26c873]",
          meta: `Latency +${config.latencyPenaltyBps} bps · ${config.integrations.jupiterQuote.cost}`,
        },
        {
          title: "Solana RPC WebSocket",
          description: "Optional free-tier accountSubscribe push feed (Helius / QuickNode / Shyft)",
          statusLabel: config.integrations.solanaRpcWs.configured ? "Connected" : "Optional",
          badgeClass: config.integrations.solanaRpcWs.configured
            ? "bg-[#26c873]/10 text-[#26c873]"
            : "bg-white/[0.06] text-[#9f9e9d]",
          dotClass: config.integrations.solanaRpcWs.configured ? "bg-[#26c873]" : "bg-[#7b7a79]",
          meta: "SOLANA_RPC_WS_URL",
        },
        {
          title: "Telegram Alerts",
          description: "Push shadow entry/exit alerts and /status commands via grammY",
          statusLabel: config.integrations.telegramBot.configured ? "Configured" : "Not Set",
          badgeClass: config.integrations.telegramBot.configured
            ? "bg-[#26c873]/10 text-[#26c873]"
            : "bg-[#ff9704]/10 text-[#ff9704]",
          dotClass: config.integrations.telegramBot.configured ? "bg-[#26c873]" : "bg-[#ff9704]",
          meta: "TELEGRAM_BOT_TOKEN · TELEGRAM_CHAT_ID",
        },
        {
          title: "Shadow Portfolio Mode",
          description: "Paper-only simulation engine — zero private keys or on-chain signing",
          statusLabel: "SHADOW",
          badgeClass: "bg-[#7b5ffd]/15 text-[#b3a6ff]",
          dotClass: "bg-[#7b5ffd]",
          meta: `Universe refresh ${Math.round(config.universeRefreshMs / 60000)}m`,
        },
      ]
    : [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-[28px] leading-[1.2] text-[#e6e5e3]">Connections</h1>
        <p className="mt-2 text-[14px] leading-[1.5] text-[#9f9e9d]">
          Live market data feeds, quote providers, and shadow execution defaults.
        </p>
      </div>

      <div className="grok-panel max-w-3xl overflow-hidden">
        <div className="divide-y divide-white/[0.06]">
          {!config
            ? Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex h-[76px] items-center justify-between px-6">
                  <div className="space-y-2">
                    <div className="h-3.5 w-36 rounded bg-white/[0.06]" />
                    <div className="h-3 w-64 rounded bg-white/[0.04]" />
                  </div>
                  <div className="h-6 w-20 rounded-full bg-white/[0.06]" />
                </div>
              ))
            : rows.map((row) => (
                <div
                  key={row.title}
                  className="flex items-center justify-between gap-4 px-6 py-4 transition-colors duration-150 hover:bg-white/[0.025]"
                >
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium text-[#e6e5e3]">{row.title}</div>
                    <div className="mt-0.5 text-[13px] text-[#9f9e9d]">{row.description}</div>
                    <div className="mt-1 tabular-nums text-[12px] text-[#7b7a79]">{row.meta}</div>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 tabular-nums text-[12px] font-medium ${row.badgeClass}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${row.dotClass}`} />
                    {row.statusLabel}
                  </span>
                </div>
              ))}
        </div>
      </div>
    </div>
  );
}
