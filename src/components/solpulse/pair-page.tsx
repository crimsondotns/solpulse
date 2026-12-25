import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import type { LiveTokenSnapshot, TriggerEvent } from "@/lib/solpulse/types";
import {
  deltaTone,
  formatAge,
  formatCount,
  formatPct,
  formatPrice,
  formatTime,
  formatUsd,
  toneClass,
} from "@/lib/solpulse/format";
import { fill, useI18n } from "@/lib/solpulse/i18n";
import { useBench } from "@/lib/solpulse/store";
import { swapSolForMint } from "@/lib/solpulse/swap";
import { useTheme } from "@/lib/solpulse/theme";
import { splitCoin } from "@/lib/solpulse/chains";
import { addressFor, familyOf, useWallet } from "@/lib/solpulse/wallet";
import { ConfirmDialog, CopyMintButton, PairSocials, TokenAvatar, TokenLinks } from "./primitives";

interface PairPageProps {
  token: LiveTokenSnapshot;
  event: TriggerEvent | null;
  notice: string | null;
  onBack: () => void;
  onSnipe: () => void;
}

/**
 * One coin, filling the screen: every number in one strip under the header, the chart across the
 * full width and the coin's banner resting on the bottom edge.
 */
export function PairPage(props: PairPageProps) {
  const { token, event, onBack } = props;
  const { theme } = useTheme();
  const { t, tr, lang } = useI18n();
  const banner = useBanner(token.mint);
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
  const price = formatPrice(token.priceUsd);

  return (
    <div className="panel-in flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-center gap-3 border-b border-line px-4 py-3 md:px-8">
        <button
          type="button"
          onClick={onBack}
          aria-label={t.back}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-mute hover:bg-wash hover:text-ink"
        >
          <ArrowLeft className="size-5" strokeWidth={1.5} />
        </button>
        <TokenAvatar symbol={token.symbol} mint={token.mint} />
        <div className="min-w-0">
          <h1 className="truncate text-xl font-medium leading-7" title={token.symbol}>
            {token.symbol}
          </h1>
          <p className="flex min-w-0 items-center gap-2 text-sm text-mute">
            {/* A phone has one line here: the price matters more than the long name. */}
            <span className="font-medium tabular-nums text-ink md:hidden">{price}</span>
            <span className="hidden truncate md:inline" title={token.name}>
              {token.name}
            </span>
            <PairSocials socials={token.socials} />
          </p>
        </div>
        <p className="hidden pl-4 text-2xl font-medium tabular-nums md:block">{price}</p>
        <span className="flex-1" />
        <span className="flex shrink-0 items-center">
          <CopyMintButton mint={token.mint} />
          <TokenLinks mint={token.mint} pairUrl={token.pairUrl} />
        </span>
        <div className="hidden lg:block">
          <OrderButton {...props} compact />
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto [container-type:size]">
        {/* Exactly one screen: the banner under the chart rests on the bottom edge. */}
        <div className="flex h-[100cqh] min-h-96 flex-col">
          <dl className="flex shrink-0 justify-between gap-6 overflow-x-auto px-4 py-2 md:px-8">
            {stats.map(([label, value, tone]) => (
              <div key={label} className="shrink-0 text-sm">
                <dt className="text-mute">{label}</dt>
                <dd className={`font-medium tabular-nums ${tone}`}>{value}</dd>
              </div>
            ))}
          </dl>
          {authorities || event ? (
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
            </div>
          ) : null}
          <div className="min-h-0 flex-1 px-2 pb-2 md:px-4 md:pb-4">
            <Chart key={token.mint} token={token} theme={theme}>
              {banner ? (
                <img
                  src={banner}
                  alt=""
                  className="aspect-[3/1] max-h-[16dvh] w-full shrink-0 border-t border-line bg-field object-contain"
                />
              ) : null}
            </Chart>
          </div>
        </div>
        {/* Narrower than the header button's breakpoint: the button follows one screen down. */}
        <div className="px-4 py-3 md:px-8 lg:hidden">
          <OrderButton {...props} />
        </div>
      </div>
    </div>
  );
}

function Chart({
  token,
  theme,
  children,
}: {
  token: LiveTokenSnapshot;
  theme: "dark" | "light";
  children?: ReactNode;
}) {
  const { t } = useI18n();
  const [ready, setReady] = useState(false);
  /* A phone has no room for the trade table and the drawing tools: they squash the candles. */
  const [narrow] = useState(() => window.matchMedia("(max-width: 767px)").matches);
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-line">
      <div className="relative min-h-0 flex-1">
        {ready ? null : <div className="shimmer absolute inset-0" aria-hidden="true" />}
        <iframe
          title={fill(t.chartTitle, { symbol: token.symbol })}
          src={dexEmbed(token.pairUrl, theme, narrow)}
          loading="lazy"
          allow="fullscreen"
          onLoad={() => setReady(true)}
          className={`absolute inset-0 size-full border-0 ${ready ? "" : "opacity-0"}`}
        />
      </div>
      {children}
    </div>
  );
}

/** The header picture the coin's team gave DEX Screener; null when there is none. */
function useBanner(mint: string): string | null {
  const [found, setFound] = useState<{ mint: string; url: string } | null>(null);
  useEffect(() => {
    const stop = new AbortController();
    const { chain, address } = splitCoin(mint);
    fetch(`https://api.dexscreener.com/tokens/v1/${chain}/${address}`, { signal: stop.signal })
      .then((res) => (res.ok ? res.json() : []))
      .then((pairs: { info?: { header?: string } }[]) => {
        const header = pairs.find((pair) => pair.info?.header)?.info?.header;
        if (header?.startsWith("https://cdn.dexscreener.com/")) setFound({ mint, url: header });
      })
      .catch(() => {});
    return () => stop.abort();
  }, [mint]);
  return found?.mint === mint ? found.url : null;
}

function dexEmbed(pairUrl: string, theme: "dark" | "light", narrow: boolean) {
  const base = pairUrl.split("?")[0];
  const params = new URLSearchParams({
    embed: "1",
    info: "0", // their info tab repeats the header above and the banner below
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

function OrderButton({ token, notice, onSnipe, compact }: PairPageProps & { compact?: boolean }) {
  const family = familyOf(token.mint);
  const swapOn = useBench((state) => state.liveSwap);
  const liveSwap = swapOn && family === "solana"; // the only chain a real swap is built for
  const { t, tr } = useI18n();
  const connection = useWallet((state) => state.current);
  const onConnect = useWallet((state) => state.openPicker);
  // A real swap of a Solana coin needs a Solana wallet; a paper order only notes an address.
  const wrongWallet = liveSwap && connection !== null && !connection.solana;
  const wallet = connection && !wrongWallet ? addressFor(connection, token.mint) : undefined;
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
    const { profiles } = useBench.getState();
    const profile = profiles.find((item) => item.enabled) ?? profiles[0];
    setSwapping(true);
    setSwapResult(null);
    void swapSolForMint({
      owner: wallet,
      mint: token.mint,
      sol: profile?.tradeSizeSol ?? 0,
      slippagePct: profile?.maxSlippagePct ?? 1,
    })
      .then((signature) => setSwapResult(`Sent ${signature.slice(0, 8)}…`))
      .catch((error: unknown) =>
        setSwapResult(error instanceof Error ? error.message : "Swap failed."),
      )
      .finally(() => setSwapping(false));
  };

  return (
    <div className={compact ? "flex flex-wrap items-center gap-3" : "space-y-3"}>
      {wallet ? (
        <button
          type="button"
          onClick={() => setConfirm(true)}
          className={compact ? "btn-solid" : "btn-solid w-full"}
          disabled={swapping}
        >
          {liveSwap ? t.swap : t.paperSnipe}
        </button>
      ) : (
        <button
          type="button"
          onClick={onConnect}
          className={compact ? "btn-solid" : "btn-solid w-full"}
        >
          {wrongWallet ? t.connectSolana : t.connect}
        </button>
      )}
      {compact && !swapResult ? null : (
        <p className="text-sm leading-6 text-mute">
          {swapResult
            ? tr(swapResult)
            : wallet
              ? swapOn && !liveSwap
                ? t.evmPaperOnly
                : fill(liveSwap ? t.walletSwapReady : t.walletPaperReady, { wallet: walletName })
              : wrongWallet
                ? t.solanaWalletNeeded
                : t.walletOnlyNames}
        </p>
      )}
      {notice ? <p className="text-sm leading-6">{tr(notice)}</p> : null}
      <ConfirmDialog
        open={confirm}
        title={fill(liveSwap ? t.swapTitle : t.snipeTitle, { symbol: token.symbol })}
        body={
          liveSwap
            ? fill(t.swapBody, { wallet: walletName })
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
