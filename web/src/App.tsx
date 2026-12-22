import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TopNav, type NavTab } from "./components/TopNav";
import { LiveFeed } from "./components/LiveFeed";
import { StrategiesView } from "./components/StrategiesView";
import { StrategyDrawer } from "./components/StrategyDrawer";
import { ShadowLog } from "./components/ShadowLog";
import { ConnectionsView } from "./components/ConnectionsView";
import type {
  ClientProfile,
  ClientProfileInput,
  ConfigStatus,
  FeedHealth,
  LiveTokenSnapshot,
  ProfileAnalytics,
  ShadowTrade,
  TriggerEvent,
} from "./types";

const TAB_TITLES: Record<NavTab, string> = {
  live: "Sniper · Live Feed",
  strategies: "Sniper · Strategies",
  shadow: "Sniper · Shadow Log",
  connections: "Sniper · Connections",
};

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      (data as { error?: string; reason?: string }).error ??
        (data as { reason?: string }).reason ??
        `HTTP ${res.status}`
    );
  }
  return data as T;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("live");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [tokens, setTokens] = useState<LiveTokenSnapshot[]>([]);
  const [profiles, setProfiles] = useState<ClientProfile[]>([]);
  const [trades, setTrades] = useState<ShadowTrade[]>([]);
  const [analytics, setAnalytics] = useState<ProfileAnalytics[]>([]);
  const [events, setEvents] = useState<TriggerEvent[]>([]);
  const [config, setConfig] = useState<ConfigStatus | null>(null);
  const [feedHealth, setFeedHealth] = useState<FeedHealth | null>(null);

  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<ClientProfile | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);

  const [simulating, setSimulating] = useState(false);
  const [simNotice, setSimNotice] = useState<string | null>(null);
  const [closingId, setClosingId] = useState<string | null>(null);

  // Route-aware document title
  useEffect(() => {
    document.title = TAB_TITLES[activeTab];
  }, [activeTab]);

  const loadAll = useCallback(async () => {
    try {
      const [uRes, pRes, tRes, aRes, eRes, cRes, hRes] = await Promise.all([
        apiJson<{ tokens: LiveTokenSnapshot[] }>("/api/universe"),
        apiJson<{ profiles: ClientProfile[] }>("/api/profiles"),
        apiJson<{ trades: ShadowTrade[] }>("/api/trades"),
        apiJson<{ analytics: ProfileAnalytics[] }>("/api/analytics"),
        apiJson<{ events: TriggerEvent[] }>("/api/events"),
        apiJson<ConfigStatus>("/api/config-status"),
        apiJson<{ primaryFeed: FeedHealth }>("/api/health"),
      ]);
      setTokens(uRes.tokens ?? []);
      setProfiles(pRes.profiles ?? []);
      setTrades(tRes.trades ?? []);
      setAnalytics(aRes.analytics ?? []);
      setEvents(eRes.events ?? []);
      setConfig(cRes);
      setFeedHealth(hRes.primaryFeed ?? null);
    } catch {
      // Quietly retry on next interval / SSE reconnect
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
    const timer = window.setInterval(() => {
      if (!pausedRef.current) {
        void loadAll();
      }
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [loadAll]);

  // Live SSE stream
  useEffect(() => {
    const es = new EventSource("/api/stream");

    es.addEventListener("snapshot", (ev) => {
      if (pausedRef.current) return;
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          tokens?: LiveTokenSnapshot[];
          health?: FeedHealth;
        };
        if (data.tokens) setTokens(data.tokens);
        if (data.health) setFeedHealth(data.health);
        setLoading(false);
      } catch {
        // ignore malformed frame
      }
    });

    es.addEventListener("tick", (ev) => {
      if (pausedRef.current) return;
      try {
        const tick = JSON.parse((ev as MessageEvent).data) as {
          mint: string;
          priceUsd: number;
          priceInQuote: number;
          change1mPct: number | null;
          warmedUp: boolean;
          unreliable: boolean;
          lastTickTs: number;
        };
        setTokens((prev) =>
          prev.map((t) =>
            t.mint === tick.mint
              ? {
                  ...t,
                  priceUsd: tick.priceUsd,
                  priceInQuote: tick.priceInQuote,
                  change1mPct: tick.change1mPct,
                  warmedUp: tick.warmedUp,
                  unreliable: tick.unreliable,
                  lastTickTs: tick.lastTickTs,
                }
              : t
          )
        );
      } catch {
        // ignore
      }
    });

    es.addEventListener("health", (ev) => {
      try {
        setFeedHealth(JSON.parse((ev as MessageEvent).data) as FeedHealth);
      } catch {
        // ignore
      }
    });

    es.addEventListener("trade", (ev) => {
      try {
        const trade = JSON.parse((ev as MessageEvent).data) as ShadowTrade;
        setTrades((prev) => {
          const exists = prev.some((t) => t.id === trade.id);
          return exists ? prev.map((t) => (t.id === trade.id ? trade : t)) : [trade, ...prev];
        });
      } catch {
        // ignore
      }
    });

    es.addEventListener("event", (ev) => {
      try {
        const item = JSON.parse((ev as MessageEvent).data) as TriggerEvent;
        setEvents((prev) => [item, ...prev].slice(0, 60));
      } catch {
        // ignore
      }
    });

    return () => es.close();
  }, []);

  const openNewStrategy = () => {
    setEditingProfile(null);
    setDrawerError(null);
    setDrawerOpen(true);
  };

  const openEditStrategy = (p: ClientProfile) => {
    setEditingProfile(p);
    setDrawerError(null);
    setDrawerOpen(true);
  };

  const handleSaveStrategy = async (input: ClientProfileInput, existingId?: string) => {
    setSavingProfile(true);
    setDrawerError(null);
    try {
      if (existingId) {
        const res = await apiJson<{ profile: ClientProfile }>(`/api/profiles/${existingId}`, {
          method: "PUT",
          body: JSON.stringify(input),
        });
        setProfiles((prev) => prev.map((p) => (p.id === existingId ? res.profile : p)));
      } else {
        const res = await apiJson<{ profile: ClientProfile }>("/api/profiles", {
          method: "POST",
          body: JSON.stringify(input),
        });
        setProfiles((prev) => [res.profile, ...prev]);
      }
      setDrawerOpen(false);
    } catch (err) {
      setDrawerError(err instanceof Error ? err.message : "Failed to save strategy");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleStrategy = async (p: ClientProfile) => {
    const { id, createdAt: _c, updatedAt: _u, ...rest } = p;
    const next = { ...rest, enabled: !p.enabled };
    setProfiles((prev) =>
      prev.map((item) => (item.id === id ? { ...item, enabled: next.enabled } : item))
    );
    try {
      const res = await apiJson<{ profile: ClientProfile }>(`/api/profiles/${id}`, {
        method: "PUT",
        body: JSON.stringify(next),
      });
      setProfiles((prev) => prev.map((item) => (item.id === id ? res.profile : item)));
    } catch {
      void loadAll();
    }
  };

  const handleDeleteStrategy = async (p: ClientProfile) => {
    setProfiles((prev) => prev.filter((item) => item.id !== p.id));
    try {
      await apiJson(`/api/profiles/${p.id}`, { method: "DELETE" });
    } catch {
      void loadAll();
    }
  };

  const handleSimulate = async () => {
    setSimulating(true);
    setSimNotice(null);
    try {
      const res = await apiJson<{ ok: boolean; trade?: ShadowTrade }>("/api/simulate", {
        method: "POST",
        body: JSON.stringify({}),
      });
      if (res.trade) {
        setSimNotice(`Simulated shadow entry on ${res.trade.symbol} · logged in Shadow Log`);
        void loadAll();
      }
    } catch (err) {
      setSimNotice(err instanceof Error ? `Signal rejected: ${err.message}` : "Signal rejected");
    } finally {
      setSimulating(false);
    }
  };

  const handleCloseTrade = async (tradeId: string) => {
    setClosingId(tradeId);
    try {
      const res = await apiJson<{ trade: ShadowTrade }>(`/api/trades/${tradeId}/close`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setTrades((prev) => prev.map((t) => (t.id === tradeId ? res.trade : t)));
      void loadAll();
    } catch {
      // ignore
    } finally {
      setClosingId(null);
    }
  };

  const tokensByMint = useMemo(() => {
    const map = new Map<string, LiveTokenSnapshot>();
    for (const t of tokens) map.set(t.mint, t);
    return map;
  }, [tokens]);

  const activeStrategies = useMemo(() => profiles.filter((p) => p.enabled).length, [profiles]);
  const openShadowCount = useMemo(() => trades.filter((t) => t.status === "OPEN").length, [trades]);
  const overallWinRate = useMemo(() => {
    const totalClosed = analytics.reduce((acc, a) => acc + a.closedTrades, 0);
    if (totalClosed === 0) return null;
    const totalWins = analytics.reduce((acc, a) => acc + a.wins, 0);
    return (totalWins / totalClosed) * 100;
  }, [analytics]);

  return (
    <div className="min-h-screen w-full bg-[#1e1d1d] text-[#e6e5e3]">
      <TopNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onNewStrategy={openNewStrategy}
        feedHealth={feedHealth}
        pairCount={tokens.length}
        strategyCount={profiles.length}
        openShadowCount={openShadowCount}
        paused={paused}
        onTogglePause={() => setPaused((p) => !p)}
        mobileOpen={mobileMenuOpen}
        onToggleMobile={() => setMobileMenuOpen((v) => !v)}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <main className="mx-auto max-w-[1120px] px-6 py-10">
        {activeTab === "live" && (
          <LiveFeed
            tokens={tokens}
            loading={loading}
            events={events}
            profiles={profiles}
            activeStrategies={activeStrategies}
            totalStrategies={profiles.length}
            openShadowCount={openShadowCount}
            winRatePct={overallWinRate}
            simulating={simulating}
            onSimulate={handleSimulate}
            simNotice={simNotice}
          />
        )}

        {activeTab === "strategies" && (
          <StrategiesView
            profiles={profiles}
            onNew={openNewStrategy}
            onEdit={openEditStrategy}
            onToggle={handleToggleStrategy}
            onDelete={handleDeleteStrategy}
          />
        )}

        {activeTab === "shadow" && (
          <ShadowLog
            trades={trades}
            tokensByMint={tokensByMint}
            closingId={closingId}
            onCloseTrade={handleCloseTrade}
          />
        )}

        {activeTab === "connections" && <ConnectionsView config={config} />}
      </main>

      <StrategyDrawer
        open={drawerOpen}
        initial={editingProfile}
        saving={savingProfile}
        error={drawerError}
        onClose={() => setDrawerOpen(false)}
        onSave={handleSaveStrategy}
      />
    </div>
  );
}
