import { useEffect, useMemo, useState } from "react";
import { ArrowUp } from "lucide-react";
import { useBench } from "@/lib/solpulse/store";
import { loadDexFeed } from "@/lib/solpulse/feed";
import { usePhantom } from "@/lib/solpulse/use-phantom";
import { LangProvider } from "@/lib/solpulse/i18n";
import { ThemeProvider } from "@/lib/solpulse/theme";
import { SideRail, type NavTab } from "./nav";
import { LiveFeed } from "./live-feed";
import { ShadowLog } from "./shadow-log";
import { ConnectionsView } from "./connections";
import { CopiedToast } from "./primitives";

const TITLES: Record<NavTab, string> = {
  live: "SolPulse · Pairs",
  shadow: "SolPulse · Paper log",
  connections: "SolPulse · Feeds",
};

export function SolPulseApp() {
  const [tab, setTab] = useState<NavTab>("live");
  const [notice, setNotice] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);

  const tokens = useBench((state) => state.tokens);
  const profiles = useBench((state) => state.profiles);
  const trades = useBench((state) => state.trades);
  const events = useBench((state) => state.events);
  const wallet = usePhantom();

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
        new Notification(`${newest.symbol} entered`, { body: newest.reason });
      } catch {
        /* the browser refused the notice */
      }
    });
  }, []);

  useEffect(() => {
    document.title = TITLES[tab];
  }, [tab]);

  const tokensByMint = useMemo(() => new Map(tokens.map((token) => [token.mint, token])), [tokens]);
  const openShadowCount = trades.filter((trade) => trade.status === "OPEN").length;

  return (
    <LangProvider>
    <ThemeProvider>
    <div className="relative flex h-dvh flex-col overflow-hidden bg-canvas text-ink md:flex-row">
      <SideRail
        activeTab={tab}
        onSelectTab={setTab}
        pairCount={tokens.length}
        openShadowCount={openShadowCount}
        wallet={wallet.address}
        walletMissing={wallet.missing}
        onConnect={() => void wallet.connect()}
        onDisconnect={() => void wallet.disconnect()}
      />
      <main className="relative z-10 min-h-0 min-w-0 flex-1 overflow-y-auto">
        {tab === "live" ? (
          <LiveFeed
            tokens={tokens}
            events={events}
            profiles={profiles}
            simulating={simulating}
            simNotice={notice}
            wallet={wallet.address}
            canConnect={!wallet.missing}
            onConnect={() => void wallet.connect()}
            onSnipe={(mint) => {
              if (!wallet.address) return;
              setNotice(useBench.getState().snipe(mint, wallet.address));
            }}
            onSimulate={() => {
              setSimulating(true);
              setNotice(useBench.getState().simulate());
              window.setTimeout(() => setSimulating(false), 280);
            }}
          />
        ) : null}
        {tab !== "live" ? (
          <div className="px-4 py-6 md:px-8">
            {tab === "shadow" ? <ShadowLog trades={trades} tokensByMint={tokensByMint} onCloseTrade={(id) => useBench.getState().closeTrade(id)} /> : null}
            {tab === "connections" ? <ConnectionsView /> : null}
          </div>
        ) : null}
      </main>
      <CopiedToast />
      <BackToTop />
    </div>
    </ThemeProvider>
    </LangProvider>
  );
}

function BackToTop() {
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
      aria-label="Back to top"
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
