import { useRef, useState } from "react";
import type { LiveTokenSnapshot, TriggerEvent } from "@/lib/solpulse/types";
import {
  deltaTone,
  formatAge,
  formatCount,
  formatPct,
  formatTime,
  formatUsd,
  toneClass,
} from "@/lib/solpulse/format";
import { useChartLink } from "@/lib/solpulse/chart-link";
import type { Marks } from "@/lib/solpulse/use-marks";
import { fill, useI18n } from "@/lib/solpulse/i18n";
import { useBench } from "@/lib/solpulse/store";
import { swapSolForMint } from "@/lib/solpulse/swap";
import { useTheme } from "@/lib/solpulse/theme";
import { addressFor, familyOf, useWallet } from "@/lib/solpulse/wallet";
import { PairHeader } from "./pair-header";
import type { Surge } from "@/swap/surge";
import { ConfirmDialog } from "./confirm";

interface PairPageProps {
  token: LiveTokenSnapshot;
  surge?: Surge;
  check?: Marks["checks"][string];
  held: Marks["held"];
  event: TriggerEvent | null;
  notice: string | null;
  onSnipe?: () => void; // missing on a coin that can only be looked at
}

/**
 * One coin, filling the screen: every number in one strip under the header, the chart across the
 * full width down to the bottom edge.
 */
export function PairPage(props: PairPageProps) {
  const { token, event, notice } = props;
  const { theme } = useTheme();
  const { t, tr, lang } = useI18n();
  const live = token.warmedUp && !token.unreliable;

  const change = (label: string, pct: number | null) =>
    [label, formatPct(pct), toneClass(deltaTone(pct))] as const;
  const stats = [
    change(t.m5, live ? token.change1mPct : null),
    change(t.h1, token.change1hPct),
    change(t.h6, token.change6hPct),
    change(t.h24, token.change24hPct),
    [t.liquidity, formatUsd(token.liquidityUsd), ""] as const,
    [t.marketCap, formatUsd(token.marketCapUsd), ""] as const,
    [t.age, formatAge(token.poolAgeDays, lang), ""] as const,
    [t.volume, formatUsd(token.volume24hUsd), ""] as const,
    [t.traders, formatCount(token.traders24h), ""] as const,
    [t.buyers5m, formatCount(token.uniqueBuyers5m), ""] as const,
  ];
  const risky = token.mintAuthorityRevoked === false || token.freezeAuthorityRevoked === false;
  const authorities =
    token.mintAuthorityRevoked && token.freezeAuthorityRevoked
      ? t.authoritiesRevoked
      : risky
        ? t.authoritySet
        : null;

  return (
    <div className="panel-in flex h-full min-h-0 flex-col">
      <PairHeader
        token={token}
        surge={props.surge}
        order={props.onSnipe ? <OrderButton {...props} onSnipe={props.onSnipe} /> : null}
      />

      <div className="min-h-0 flex-1 overflow-y-auto [container-type:size]">
        {/* Exactly one screen: the chart takes the height that is left. */}
        <div className="flex h-[100cqh] min-h-96 flex-col">
          <dl className="flex shrink-0 justify-between gap-5 overflow-x-auto px-4 py-2 md:px-8">
            {stats.map(([label, value, tone]) => (
              <div
                key={label}
                className="flex shrink-0 flex-row-reverse items-baseline gap-1.5 whitespace-nowrap"
              >
                <dt className="text-xs text-mute">{label}</dt>
                <dd className={`text-lg font-medium tabular-nums ${tone}`}>{value}</dd>
              </div>
            ))}
          </dl>
          {authorities || event || notice ? (
            <div className="flex shrink-0 flex-wrap gap-x-6 gap-y-1 px-4 pb-2 text-sm leading-6 md:px-8">
              {authorities ? (
                <p className={risky ? "text-warn" : "text-mute"}>{authorities}</p>
              ) : null}
              {event ? (
                <p>
                  <span className={event.decision === "TRIGGERED" ? "text-up" : "text-down"}>
                    {event.decision === "TRIGGERED" ? t.enteredLabel : t.rejectedLabel}
                  </span>
                  <span className="text-mute">
                    {" "}
                    {fill(t.eventAt, { time: formatTime(event.ts) })} · {tr(event.reason)}
                  </span>
                </p>
              ) : null}
              {notice ? <p>{tr(notice)}</p> : null}
            </div>
          ) : null}
          <div className="min-h-0 flex-1 px-2 pb-2 md:px-4 md:pb-4">
            <Chart
              key={token.mint}
              token={token}
              theme={theme}
              meme={props.check && props.check[2] === 1}
              held={props.held}
            />
          </div>
        </div>
      </div>
      {/* On a phone the button that buys stays on the bottom edge. */}
      {props.onSnipe ? (
        <div className="@container shrink-0">
          <div className="border-t border-line px-4 py-2.5 @4xl:hidden [&>div>button]:h-11 [&>div>button]:flex-1">
            <OrderButton {...props} onSnipe={props.onSnipe} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Chart({
  token,
  theme,
  meme,
  held,
}: {
  token: LiveTokenSnapshot;
  theme: "dark" | "light";
  meme?: boolean;
  held: Marks["held"];
}) {
  const { t } = useI18n();
  const [ready, setReady] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  useChartLink(frame, token, meme, held);
  /* A phone has no room for the trade table and the drawing tools: they squash the candles. */
  const [narrow] = useState(() => window.matchMedia("(max-width: 767px)").matches);
  return (
    <div className="relative h-full overflow-hidden rounded-xl border border-line">
      {ready ? null : <div className="shimmer absolute inset-0" aria-hidden="true" />}
      <iframe
        ref={frame}
        title={fill(t.chartTitle, { symbol: token.symbol })}
        src={dexEmbed(token.pairUrl, theme, narrow)}
        loading="lazy"
        allow="fullscreen"
        onLoad={() => setReady(true)}
        className={`absolute inset-0 size-full border-0 ${ready ? "" : "opacity-0"}`}
      />
    </div>
  );
}

function dexEmbed(pairUrl: string, theme: "dark" | "light", narrow: boolean) {
  const base = pairUrl.split("?")[0];
  const params = new URLSearchParams({
    embed: "1",
    info: "0", // their info tab repeats the header above
    loadChartSettings: "0",
    chartTheme: theme,
    theme,
    chartStyle: "0",
    chartType: "marketCap",
    interval: "5",
    ...(narrow ? { trades: "0", chartLeftToolbar: "0" } : {}),
  });
  return `${base}?${params.toString()}`;
}

function OrderButton({ token, onSnipe }: PairPageProps & { onSnipe: () => void }) {
  const family = familyOf(token.mint);
  const swapOn = useBench((state) => state.liveSwap);
  const liveSwap = swapOn && family === "solana"; // the only chain a real swap is built for
  const { t, tr } = useI18n();
  const connection = useWallet((state) => state.current);
  const onConnect = useWallet((state) => state.openPicker);
  // A real swap of a Solana coin needs a Solana wallet; a paper order only notes an address.
  const wrongWallet = liveSwap && connection !== null && !connection.solana;
  const wallet = connection && !wrongWallet ? addressFor(connection, token.mint) : undefined;
  const profile = useBench((state) => state.profiles.find((x) => x.enabled) ?? state.profiles[0]);
  const sol = profile?.tradeSizeSol ?? 0;
  const slippagePct = profile?.maxSlippagePct ?? 1;
  const walletName = connection?.wallet.name ?? t.yourWallet;
  const [confirm, setConfirm] = useState(false);
  const [swapResult, setSwapResult] = useState<string | null>(null);
  const [swapping, setSwapping] = useState(false);

  const send = () => {
    setConfirm(false);
    if (!liveSwap) {
      onSnipe();
      return;
    }
    if (!wallet) return;
    setSwapping(true);
    setSwapResult(null);
    void swapSolForMint({
      owner: wallet,
      mint: token.mint,
      sol,
      slippagePct,
    })
      .then((signature) => setSwapResult(`Sent ${signature.slice(0, 8)}…`))
      .catch((error: unknown) =>
        setSwapResult(error instanceof Error ? error.message : "Swap failed."),
      )
      .finally(() => setSwapping(false));
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      {wallet ? (
        <button
          type="button"
          onClick={() => setConfirm(true)}
          className="btn-solid"
          disabled={swapping}
        >
          {liveSwap ? t.swap : t.paperSnipe}
        </button>
      ) : (
        <button type="button" onClick={onConnect} className="btn-solid">
          {wrongWallet ? t.connectSolana : t.connect}
        </button>
      )}
      {swapResult ? <p className="text-sm leading-6 text-mute">{tr(swapResult)}</p> : null}
      <ConfirmDialog
        open={confirm}
        kind="buy"
        title={fill(liveSwap ? t.swapTitle : t.snipeTitle, { symbol: token.symbol })}
        body={
          liveSwap
            ? fill(t.swapBody, { wallet: walletName, sol, slippage: slippagePct })
            : swapOn
              ? t.evmPaperOnly
              : t.snipeBody
        }
        confirmLabel={liveSwap ? t.swap : t.paperSnipe}
        onCancel={() => setConfirm(false)}
        onConfirm={send}
      />
    </div>
  );
}
