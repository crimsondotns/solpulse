import { useEffect, useMemo, useState } from "react";
import { ArrowUp } from "lucide-react";
import { useBench } from "@/lib/solpulse/store";
import { loadDexFeed } from "@/lib/solpulse/feed";
import { disconnectWallet, useWallet, useWalletDiscovery } from "@/lib/solpulse/wallet";
import { fill, LangProvider, useI18n } from "@/lib/solpulse/i18n";
import { ThemeProvider } from "@/lib/solpulse/theme";
import { SideRail, type NavTab } from "./nav";
import { LiveFeed } from "./live-feed";
import { ShadowLog } from "./shadow-log";
import { OfficeView } from "./office-view";
import { ConnectionsView } from "./connections";
import { CopiedToast } from "./primitives";
import { WalletPicker } from "./wallet-picker";

const TITLES = { live: "pairs", office: "office", shadow: "paperLog", connections: "feeds" } as const;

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
  const { t, tr } = useI18n();
  const [tab, setTab] = useState<NavTab>("live");
  const [notice, setNotice] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);

  const tokens = useBench((state) => state.tokens);
  const profiles = useBench((state) => state.profiles);
  const trades = useBench((state) => state.trades);
  const events = useBench((state) => state.events);
  const wallet = useWallet((state) => state.address);
  const openPicker = useWallet((state) => state.openPicker);
  useWalletDiscovery();

  useEffect(() => {
    void useBench.persist.rehydrate();
    const timer = window.setInterval(() => useBench.getState().tick(), 1000);
    const pull = () => {
      void loadDexFeed()
        .then((rows) => useBench.getState().applyFeed(rows))
        .catch(() => useBench.getState().failFeed("DEX Screener did not answer."));
    };
    pull();
    const feed = window.setInterval(pull, 20_000);
    return () => {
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
        new Notification(fill(t.entered, { symbol: newest.symbol }), { body: tr(newest.reason) });
      } catch {
        /* the browser refused the notice */
      }
    });
  }, [t, tr]);

  useEffect(() => {
    document.title = `SolPulse · ${t[TITLES[tab]]}`;
  }, [tab, t]);

  const tokensByMint = useMemo(() => new Map(tokens.map((token) => [token.mint, token])), [tokens]);
  const openShadowCount = trades.filter((trade) => trade.status === "OPEN").length;

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-canvas text-ink md:flex-row">
      <SideRail
        activeTab={tab}
        onSelectTab={setTab}
        pairCount={tokens.length}
        openShadowCount={openShadowCount}
        wallet={wallet}
        onConnect={openPicker}
        onDisconnect={() => void disconnectWallet()}
      />
      <main className="relative z-10 min-h-0 min-w-0 flex-1 overflow-y-auto">
        {tab === "live" ? (
          <LiveFeed
            tokens={tokens}
            events={events}
            profiles={profiles}
            simulating={simulating}
            simNotice={notice}
            wallet={wallet}
            onConnect={openPicker}
            onSnipe={(mint) => {
              if (!wallet) return;
              setNotice(useBench.getState().snipe(mint, wallet));
            }}
            onSimulate={() => {
              setSimulating(true);
              setNotice(useBench.getState().simulate());
              window.setTimeout(() => setSimulating(false), 280);
            }}
          />
        ) : null}
        {tab === "office" ? <OfficeView /> : null}
        {tab === "shadow" || tab === "connections" ? (
          <div className="px-4 py-6 md:px-8">
            {tab === "shadow" ? <ShadowLog trades={trades} tokensByMint={tokensByMint} onCloseTrade={(id) => useBench.getState().closeTrade(id)} /> : null}
            {tab === "connections" ? <ConnectionsView /> : null}
          </div>
        ) : null}
      </main>
      <CopiedToast />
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
