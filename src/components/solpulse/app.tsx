import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "@tanstack/react-router";
import { ArrowUp } from "lucide-react";
import { coinId, isChain, splitCoin } from "@/lib/solpulse/chains";
import { reportOrders, tellLanguage } from "@/lib/solpulse/order-alerts";
import { shareWithTabs } from "@/lib/solpulse/tabs";
import { useBench } from "@/lib/solpulse/store";
import { watchOrders } from "@/lib/solpulse/watch-orders";
import { loadDexFeed } from "@/lib/solpulse/feed";
import { addressFor, useWallet, useWalletDiscovery } from "@/lib/solpulse/wallet";
import { fill, LangProvider, useI18n } from "@/lib/solpulse/i18n";
import { ThemeProvider } from "@/lib/solpulse/theme";
import { SideRail, tabOf } from "./nav";
import { LiveFeed } from "./live-feed";
import { NewPairs } from "./new-pairs";
import { PaperLog } from "./shadow-log";
import { OfficeView } from "./office-view";
import { Tips } from "./tips";
import { WalletPicker } from "./wallet-picker";

const TITLES = { live: "pairs", new: "newPairs", office: "office", shadow: "paperLog" } as const;

export function SolPulseApp() {
  return (
    <LangProvider>
      <ThemeProvider>
        <Bench />
      </ThemeProvider>
    </LangProvider>
  );
}

function Bench() {
  const { t, tr, lang } = useI18n();
  const tab = useLocation({ select: ({ pathname }) => tabOf(pathname) });
  const { chain, address } = useParams({ strict: false });
  const pair = chain && address ? (isChain(chain) ? coinId(chain, address) : address) : null;
  const navigate = useNavigate();
  const openPair = useCallback(
    (mint: string) =>
      void navigate({ to: "/pair/$chain/$address", params: splitCoin(mint) }),
    [navigate],
  );
  const openNew = useCallback(
    (mint: string) => void navigate({ to: "/new/$chain/$address", params: splitCoin(mint) }),
    [navigate],
  );
  const [notice, setNotice] = useState<string | null>(null);

  const tokens = useBench((state) => state.tokens);
  const trades = useBench((state) => state.trades);
  const events = useBench((state) => state.events);
  const feedLive = useBench((state) => state.feedLive);
  useWalletDiscovery();
  useEffect(tellLanguage, [lang]);

  useEffect(() => {
    void useBench.persist.rehydrate();
    const stopSharing = shareWithTabs();
    const stopReporting = reportOrders();
    const stopWatching = watchOrders();
    const timer = window.setInterval(() => useBench.getState().tick(), 1000);
    const pull = () => {
      void loadDexFeed()
        .then((feed) => useBench.getState().applyFeed(feed))
        .catch(() => useBench.getState().failFeed("DEX Screener did not answer."));
    };
    pull();
    const feed = window.setInterval(pull, 20_000);
    return () => {
      stopSharing();
      stopReporting();
      stopWatching();
      window.clearInterval(timer);
      window.clearInterval(feed);
    };
  }, []);

  useEffect(() => {
    let seen = useBench.getState().events[0]?.id ?? null;
    return useBench.subscribe((state) => {
      const newest = state.events[0];
      if (!newest || newest.id === seen) return;
      seen = newest.id;
      if (newest.decision !== "TRIGGERED") return;
      if (window.localStorage.getItem("solpulse-notify") !== "on") return;
      if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
      try {
        new Notification(fill(t.entered, { symbol: newest.symbol }), {
          body: tr(newest.reason),
          tag: newest.id, // two tabs show it once
        });
      } catch {
        /* the browser refused the notice */
      }
    });
  }, [t, tr]);

  const tokensByMint = useMemo(() => new Map(tokens.map((token) => [token.mint, token])), [tokens]);
  const pairSymbol = pair ? tokensByMint.get(pair)?.symbol : undefined;
  useEffect(() => {
    document.title = `${pairSymbol ?? t[TITLES[tab]]} · SolPulse`;
  }, [pairSymbol, tab, t]);

  const snipe = (mint: string) => {
    const wallet = useWallet.getState().current;
    if (wallet) setNotice(useBench.getState().snipe(mint, addressFor(wallet, mint)));
  };
  const openShadowCount = trades.filter((trade) => trade.status === "OPEN").length;

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-canvas text-ink md:flex-row">
      <SideRail
        activeTab={tab}
        pairCount={tokens.length}
        openShadowCount={openShadowCount}
      />
      <main className="relative z-10 min-h-0 min-w-0 flex-1 overflow-y-auto">
        {tab === "live" ? (
          <LiveFeed
            tokens={tokens}
            events={events}
            pair={pair}
            onOpen={openPair}
            onBack={() => void navigate({ to: "/" })}
            notice={notice}
            onSnipe={snipe}
          />
        ) : null}
        {tab === "new" ? (
          <NewPairs
            pair={pair}
            listed={pair && feedLive ? tokensByMint.get(pair) : undefined}
            onOpen={openNew}
            notice={notice}
            onSnipe={snipe}
          />
        ) : null}
        {tab === "office" ? <OfficeView /> : null}
        {tab === "shadow" ? (
          <PaperLog trades={trades} tokensByMint={tokensByMint} onOpen={openPair} />
        ) : null}
      </main>
      <Tips />
      <WalletPicker />
      <BackToTop />
    </div>
  );
}

function BackToTop() {
  const { t } = useI18n();
  const [show, setShow] = useState(false);

  useEffect(() => {
    const update = () => {
      const sheet = document.querySelector<HTMLElement>(".sheet.tape");
      const main = document.querySelector<HTMLElement>("main");
      setShow((sheet?.scrollTop ?? 0) > 280 || (main?.scrollTop ?? 0) > 280);
    };
    update();
    document.addEventListener("scroll", update, true);
    return () => document.removeEventListener("scroll", update, true);
  }, []);

  if (!show) return null;

  return (
    <button
      type="button"
      className="back-top"
      aria-label={t.backToTop}
      onClick={() => {
        const sheet = document.querySelector<HTMLElement>(".sheet.tape");
        const main = document.querySelector<HTMLElement>("main");
        const target = sheet && sheet.scrollTop > 0 ? sheet : main;
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        target?.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      }}
    >
      <ArrowUp className="size-4" strokeWidth={1.5} />
    </button>
  );
}
