import { CONFIG, feedHealth, useBench } from "@/lib/solpulse/store";

export function ConnectionsView() {
  const paused = useBench((state) => state.paused);
  const lastTickTs = useBench((state) => state.lastTickTs);
  const feedLive = useBench((state) => state.feedLive);
  const feedError = useBench((state) => state.feedError);
  const health = feedHealth({ paused, lastTickTs, feedLive, feedError });
  const config = CONFIG;

  const cards = [
    {
      title: "DEX Screener feed",
      body: "Solana pairs ranked by the 6-hour trending score, with at least $100k of liquidity and a pool at least 72 hours old.",
      status: feedLive ? "Live" : feedError ? "Down" : "Connecting",
      tone: feedError ? ("warn" as const) : ("ink" as const),
      meta: health.message ?? "",
    },
    {
      title: "GeckoTerminal",
      body: "On-trigger unique-buyer check, used to reject wash-trade shaped flow.",
      status: "Not connected",
      tone: "chip" as const,
      meta: config.integrations.geckoterminal.cost,
    },
    {
      title: "Jupiter quote",
      body: "Buy and sell quotes so the paper fill includes slippage, not a mid price.",
      status: "Modeled",
      tone: "line" as const,
      meta: `Latency +${config.latencyPenaltyBps} bps · ${config.integrations.jupiterQuote.cost}`,
    },
    {
      title: "Solana RPC websocket",
      body: "Optional free-tier account updates. This bench does not open a socket.",
      status: "Not set",
      tone: "chip" as const,
      meta: "SOLANA_RPC_WS_URL",
    },
    {
      title: "Telegram alerts",
      body: "Would mirror shadow entries outside the app. No bot token is stored here.",
      status: "Not set",
      tone: "warn" as const,
      meta: "TELEGRAM_BOT_TOKEN · TELEGRAM_CHAT_ID",
    },
    {
      title: "Shadow portfolio",
      body: "Paper-only engine. No private key, no signature, no swap.",
      status: "Shadow",
      tone: "ink" as const,
      meta: `Universe refresh ${Math.round(config.universeRefreshMs / 60000)}m · ${health.message ?? ""}`,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="max-w-xl">
        <h1 className="text-balance text-2xl font-medium">Feeds</h1>
        <p className="mt-2 max-w-prose text-pretty text-base leading-6 text-mute">
          A paper bench. Prices come from DEX Screener. Nothing here signs or sends a trade.
        </p>
      </div>
      <ul className="plate">
        {cards.map((card) => (
          <li key={card.title} className="border-b border-seam px-4 py-4 last:border-b-0">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-base font-medium">{card.title}</h2>
              <span className={`text-sm ${card.tone === "warn" ? "text-warn" : "text-mute"}`}>{card.status}</span>
            </div>
            <p className="mt-2 max-w-prose text-base leading-6 text-pretty text-mute">{card.body}</p>
            <p className="mt-2 text-xs text-mute">{card.meta}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
