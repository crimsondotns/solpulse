import { fill, useI18n } from "@/lib/solpulse/i18n";
import { CONFIG, feedHealth, useBench } from "@/lib/solpulse/store";

export function ConnectionsView() {
  const { t, tr } = useI18n();
  const paused = useBench((state) => state.paused);
  const lastTickTs = useBench((state) => state.lastTickTs);
  const feedLive = useBench((state) => state.feedLive);
  const feedError = useBench((state) => state.feedError);
  const health = feedHealth({ paused, lastTickTs, feedLive, feedError });
  const config = CONFIG;
  const healthNote = tr(health.message ?? "");

  const cards = [
    {
      title: t.feedDex,
      body: t.feedDexBody,
      status: feedLive ? t.statusLive : feedError ? t.statusDown : t.statusConnecting,
      tone: feedError ? ("warn" as const) : ("ink" as const),
      meta: healthNote,
    },
    {
      title: "GeckoTerminal",
      body: t.feedGeckoBody,
      status: t.statusNotConnected,
      tone: "chip" as const,
      meta: tr(config.integrations.geckoterminal.cost),
    },
    {
      title: t.feedJupiter,
      body: t.feedJupiterBody,
      status: t.statusModeled,
      tone: "line" as const,
      meta: `${fill(t.latency, { bps: config.latencyPenaltyBps })} · ${tr(config.integrations.jupiterQuote.cost)}`,
    },
    {
      title: "Solana RPC websocket",
      body: t.feedRpcBody,
      status: t.statusNotSet,
      tone: "chip" as const,
      meta: "SOLANA_RPC_WS_URL",
    },
    {
      title: t.feedTelegram,
      body: t.feedTelegramBody,
      status: t.statusNotSet,
      tone: "warn" as const,
      meta: "TELEGRAM_BOT_TOKEN · TELEGRAM_CHAT_ID",
    },
    {
      title: t.feedShadow,
      body: t.feedShadowBody,
      status: t.statusShadow,
      tone: "ink" as const,
      meta: `${fill(t.universeRefresh, { min: Math.round(config.universeRefreshMs / 60000) })} · ${healthNote}`,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="max-w-xl">
        <h1 className="text-balance text-2xl font-medium">{t.feeds}</h1>
        <p className="mt-2 max-w-prose text-pretty text-base leading-6 text-mute">
          {t.feedsIntro}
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
