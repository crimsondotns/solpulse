import { useState } from "react";
import { useI18n } from "@/lib/solpulse/i18n";
import { feedHealth, useBench } from "@/lib/solpulse/store";

/** Outside services the app connects to. A new one is one more entry in `connectors`. */
export function ConnectionsPanel() {
  const { t, tr } = useI18n();
  const paused = useBench((state) => state.paused);
  const lastTickTs = useBench((state) => state.lastTickTs);
  const feedLive = useBench((state) => state.feedLive);
  const feedError = useBench((state) => state.feedError);
  const health = feedHealth({ paused, lastTickTs, feedLive, feedError });

  const connectors = [
    { name: "Telegram", body: t.telegramBody, status: t.statusNotConnected, tone: "text-mute" },
    {
      name: "DEX Screener",
      body: feedLive ? t.feedDexBody : tr(health.message ?? ""),
      status: feedLive ? t.statusLive : feedError ? t.statusDown : t.statusConnecting,
      tone: feedLive ? "text-up" : feedError ? "text-warn" : "text-mute",
    },
  ];

  return (
    <div className="max-h-[min(26rem,60dvh)] space-y-4 overflow-y-auto">
      <ul>
        {connectors.map(({ name, body, status, tone }) => (
          <li key={name} className="border-b border-line py-3 first:pt-0">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <h3 className="font-medium">{name}</h3>
              <span className={`shrink-0 ${tone}`}>{status}</span>
            </div>
            <p className="note text-pretty">{body}</p>
          </li>
        ))}
      </ul>
      <LiveSwap />
    </div>
  );
}

/** The switch for real swaps, with what a real swap would spend while it is on. */
function LiveSwap() {
  const { t } = useI18n();
  const on = useBench((state) => state.liveSwap);
  const profile = useBench((state) => state.profiles.find((x) => x.enabled) ?? state.profiles[0]);
  const save = (change: { tradeSizeSol: number } | { maxSlippagePct: number }) =>
    useBench.getState().saveProfile({ ...profile, ...change }, profile.id);
  return (
    <div>
      <div className="settings-row">
        <span>{t.liveSwap}</span>
        <button
          type="button"
          className="switch"
          aria-pressed={on}
          aria-label={t.liveSwap}
          onClick={() => useBench.getState().setLiveSwap(!on)}
        />
      </div>
      <p className="note">{t.liveSwapNote}</p>
      {on && profile ? (
        <div className="mt-3 space-y-2">
          <Amount
            label={t.size}
            suffix="SOL"
            value={profile.tradeSizeSol}
            onSave={(tradeSizeSol) => save({ tradeSizeSol })}
          />
          <Amount
            label={t.slippage}
            suffix="%"
            value={profile.maxSlippagePct}
            onSave={(maxSlippagePct) => save({ maxSlippagePct })}
          />
        </div>
      ) : null}
    </div>
  );
}

/** Saves each valid amount as it is typed; anything else goes back to the saved one on leaving. */
function Amount({
  label,
  suffix,
  value,
  onSave,
}: {
  label: string;
  suffix: string;
  value: number;
  onSave: (value: number) => void;
}) {
  const [text, setText] = useState(String(value));
  return (
    <label className="settings-row">
      <span>{label}</span>
      <span className="dialog-input">
        <input
          value={text}
          inputMode="decimal"
          onChange={(event) => {
            setText(event.target.value);
            const next = Number(event.target.value);
            if (Number.isFinite(next) && next > 0) onSave(next);
          }}
          onBlur={() => setText(String(value))}
        />
        <span>{suffix}</span>
      </span>
    </label>
  );
}
