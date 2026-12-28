"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  PRIMARY_CHAINS,
  bubblemapsUrl,
  chainLabel,
  tokenKey,
  xSearchUrl,
  type ChainFilter,
} from "@/lib/chains";
import {
  formatAgeThai,
  formatBangkokTime,
  formatCount,
  formatPct,
  formatPrice,
  formatRatio,
  formatUsd,
  pctClass,
  shortAddress,
} from "@/lib/format";
import {
  buySellRatio,
  isBuyDominant1h,
  isHeavyDump1h,
  passesSafetyFilter,
  riskBadges,
} from "@/lib/risk";
import type { RadarPayload, RadarToken, RefreshMode, SortKey, WatchItem } from "@/lib/types";

const WATCHLIST_KEY = "memecoin-radar-watchlist-v2";

const SORT_OPTIONS: Array<{ key: SortKey; label: string }> = [
  { key: "volume1h", label: "Volume 1h" },
  { key: "change1h", label: "% เปลี่ยน 1 ชม." },
  { key: "marketCap", label: "Market Cap" },
  { key: "liquidity", label: "Liquidity" },
  { key: "buySell", label: "อัตรา Buy/Sell" },
  { key: "newest", label: "เหรียญใหม่สุด" },
];

function readWatchlist(): WatchItem[] {
  try {
    const raw = localStorage.getItem(WATCHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WatchItem[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item?.chainId && item?.address);
  } catch {
    return [];
  }
}

function matchesQuery(token: RadarToken, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    token.symbol.toLowerCase().includes(q) ||
    token.name.toLowerCase().includes(q) ||
    token.address.toLowerCase().includes(q) ||
    token.chainId.toLowerCase().includes(q)
  );
}

function sortTokens(tokens: RadarToken[], sortKey: SortKey): RadarToken[] {
  const copy = [...tokens];
  copy.sort((a, b) => {
    switch (sortKey) {
      case "change1h":
        return (b.priceChange.h1 ?? -Infinity) - (a.priceChange.h1 ?? -Infinity);
      case "marketCap":
        return (b.marketCap ?? b.fdv ?? 0) - (a.marketCap ?? a.fdv ?? 0);
      case "liquidity":
        return (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0);
      case "buySell": {
        const ar = buySellRatio(a.txns.h1.buys, a.txns.h1.sells) ?? -1;
        const br = buySellRatio(b.txns.h1.buys, b.txns.h1.sells) ?? -1;
        return br - ar;
      }
      case "newest":
        return (b.pairCreatedAt ?? 0) - (a.pairCreatedAt ?? 0);
      case "volume1h":
      default:
        return (b.volume.h1 ?? 0) - (a.volume.h1 ?? 0);
    }
  });
  return copy;
}

function inChainFilter(token: RadarToken, filter: ChainFilter): boolean {
  if (filter === "all") return true;
  if (filter === "other") return !PRIMARY_CHAINS.includes(token.chainId as (typeof PRIMARY_CHAINS)[number]);
  return token.chainId === filter;
}

function TokenIcon({ token }: { token: RadarToken }) {
  const [failed, setFailed] = useState(false);
  if (!token.iconUrl || failed) {
    return (
      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#18202b] text-[11px] font-semibold text-teal-200">
        {token.symbol.slice(0, 3).toUpperCase()}
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={token.iconUrl}
      alt=""
      className="h-9 w-9 rounded-full bg-[#18202b] object-cover"
      onError={() => setFailed(true)}
    />
  );
}

function ChangePills({ token }: { token: RadarToken }) {
  const frames: Array<["5m" | "1h" | "6h" | "24h", number | null]> = [
    ["5m", token.priceChange.m5],
    ["1h", token.priceChange.h1],
    ["6h", token.priceChange.h6],
    ["24h", token.priceChange.h24],
  ];
  return (
    <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
      {frames.map(([label, value]) => (
        <span key={label} className={pctClass(value)}>
          {label} {formatPct(value)}
        </span>
      ))}
    </div>
  );
}

function RatioBar({ buys, sells }: { buys: number; sells: number }) {
  const total = buys + sells;
  const buyPct = total === 0 ? 50 : (buys / total) * 100;
  return (
    <div className="ratio-bar" title={`Buy ${buys} / Sell ${sells}`}>
      <span style={{ width: `${buyPct}%` }} />
      <span style={{ width: `${100 - buyPct}%` }} />
    </div>
  );
}

function ActionLinks({ token }: { token: RadarToken }) {
  const maps = bubblemapsUrl(token.chainId, token.address);
  return (
    <div className="flex flex-wrap gap-1.5">
      <a
        href={token.pairUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-md border border-[#243041] px-2 py-1 text-[11px] text-zinc-200 hover:border-teal-400/50"
        onClick={(event) => event.stopPropagation()}
      >
        DEX Screener
      </a>
      <a
        href={xSearchUrl(token.address)}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-md border border-[#243041] px-2 py-1 text-[11px] text-zinc-200 hover:border-teal-400/50"
        onClick={(event) => event.stopPropagation()}
      >
        เช็ก X (CA)
      </a>
      {maps ? (
        <a
          href={maps}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-md border border-[#243041] px-2 py-1 text-[11px] text-zinc-200 hover:border-teal-400/50"
          onClick={(event) => event.stopPropagation()}
        >
          Bubblemaps
        </a>
      ) : null}
    </div>
  );
}

export function RadarApp() {
  const [tokens, setTokens] = useState<RadarToken[]>([]);
  const [searchResults, setSearchResults] = useState<RadarToken[]>([]);
  const [watchTokens, setWatchTokens] = useState<RadarToken[]>([]);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshMode, setRefreshMode] = useState<RefreshMode>(10);
  const [sortKey, setSortKey] = useState<SortKey>("volume1h");
  const [chainFilter, setChainFilter] = useState<ChainFilter>("all");
  const [hideThin, setHideThin] = useState(false);
  const [buyLeadOnly, setBuyLeadOnly] = useState(false);
  const [hideDump, setHideDump] = useState(false);
  const [tab, setTab] = useState<"feed" | "watchlist">("feed");
  const [query, setQuery] = useState("");
  const [watchlist, setWatchlist] = useState<WatchItem[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const searchTimer = useRef<number | null>(null);

  const watchSet = useMemo(
    () => new Set(watchlist.map((item) => tokenKey(item.chainId, item.address))),
    [watchlist],
  );

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 1800);
  }, []);

  const loadRadar = useCallback(async () => {
    try {
      const response = await fetch("/api/radar", { cache: "no-store" });
      const payload = (await response.json()) as RadarPayload;
      if (!response.ok) throw new Error(payload.error || "โหลดเรดาร์ไม่สำเร็จ");
      setTokens(payload.tokens);
      setUpdatedAt(payload.updatedAt);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดเรดาร์ไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadWatchlistTokens = useCallback(async (items: WatchItem[]) => {
    if (items.length === 0) {
      setWatchTokens([]);
      return;
    }
    const ids = items.map((item) => `${item.chainId}:${item.address}`).join(",");
    try {
      const response = await fetch(`/api/tokens?ids=${encodeURIComponent(ids)}`, { cache: "no-store" });
      const payload = (await response.json()) as RadarPayload;
      if (response.ok) setWatchTokens(payload.tokens);
    } catch {
      // Keep the last watchlist snapshot if a refresh fails.
    }
  }, []);

  const runSearch = useCallback(async (value: string) => {
    const q = value.trim();
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { cache: "no-store" });
      const payload = (await response.json()) as RadarPayload;
      if (response.ok) setSearchResults(payload.tokens);
    } catch {
      setSearchResults([]);
    }
  }, []);

  useEffect(() => {
    setWatchlist(readWatchlist());
  }, []);

  useEffect(() => {
    void loadRadar();
  }, [loadRadar]);

  useEffect(() => {
    void loadWatchlistTokens(watchlist);
  }, [watchlist, loadWatchlistTokens]);

  useEffect(() => {
    if (refreshMode === 0) return;
    const id = window.setInterval(() => {
      void loadRadar();
      void loadWatchlistTokens(watchlist);
      if (query.trim().length >= 2) void runSearch(query);
    }, refreshMode * 1000);
    return () => window.clearInterval(id);
  }, [refreshMode, loadRadar, loadWatchlistTokens, watchlist, query, runSearch]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (searchTimer.current) window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(() => {
      void runSearch(query);
    }, 400);
    return () => {
      if (searchTimer.current) window.clearTimeout(searchTimer.current);
    };
  }, [query, runSearch]);

  const persistWatchlist = (next: WatchItem[]) => {
    setWatchlist(next);
    localStorage.setItem(WATCHLIST_KEY, JSON.stringify(next));
  };

  const toggleWatch = (token: RadarToken) => {
    const key = tokenKey(token.chainId, token.address);
    const exists = watchSet.has(key);
    const next = exists
      ? watchlist.filter((item) => tokenKey(item.chainId, item.address) !== key)
      : [...watchlist, { chainId: token.chainId, address: token.address }];
    persistWatchlist(next);
    showToast(exists ? "นำออกจาก Watchlist แล้ว" : "ปักหมุดใน Watchlist แล้ว");
  };

  const copyCa = async (token: RadarToken) => {
    try {
      await navigator.clipboard.writeText(token.address);
      showToast("คัดลอก CA แล้ว");
    } catch {
      showToast("คัดลอกไม่สำเร็จ");
    }
  };

  const sourceTokens = useMemo(() => {
    if (tab === "watchlist") {
      const byKey = new Map(watchTokens.map((token) => [tokenKey(token.chainId, token.address), token]));
      for (const token of tokens) {
        const key = tokenKey(token.chainId, token.address);
        if (watchSet.has(key) && !byKey.has(key)) byKey.set(key, token);
      }
      return [...byKey.values()];
    }

    if (query.trim().length >= 2) {
      const merged = new Map<string, RadarToken>();
      for (const token of searchResults) merged.set(tokenKey(token.chainId, token.address), token);
      for (const token of tokens) {
        if (matchesQuery(token, query)) {
          const key = tokenKey(token.chainId, token.address);
          if (!merged.has(key)) merged.set(key, token);
        }
      }
      return [...merged.values()];
    }

    return tokens;
  }, [tab, watchTokens, tokens, watchSet, query, searchResults]);

  const chainCounts = useMemo(() => {
    const counts: Record<string, number> = { all: sourceTokens.length, other: 0 };
    for (const chain of PRIMARY_CHAINS) counts[chain] = 0;
    for (const token of sourceTokens) {
      counts[token.chainId] = (counts[token.chainId] ?? 0) + 1;
      if (!PRIMARY_CHAINS.includes(token.chainId as (typeof PRIMARY_CHAINS)[number])) {
        counts.other += 1;
      }
    }
    return counts;
  }, [sourceTokens]);

  const visibleTokens = useMemo(() => {
    const exactCa = query.trim();
    const skipFilters =
      exactCa.length >= 32 &&
      sourceTokens.some((token) => token.address.toLowerCase() === exactCa.toLowerCase());

    let rows = sourceTokens.filter((token) => inChainFilter(token, chainFilter));
    if (!skipFilters) {
      if (query.trim() && tab === "feed" && query.trim().length < 2) {
        rows = rows.filter((token) => matchesQuery(token, query));
      }
      if (hideThin) rows = rows.filter((token) => (token.liquidityUsd ?? 0) >= 30_000);
      if (buyLeadOnly) rows = rows.filter(isBuyDominant1h);
      if (hideDump) rows = rows.filter((token) => !isHeavyDump1h(token));
    }
    return sortTokens(rows, sortKey);
  }, [sourceTokens, chainFilter, query, tab, hideThin, buyLeadOnly, hideDump, sortKey]);

  const kpis = useMemo(() => {
    const scoped = sourceTokens.filter((token) => inChainFilter(token, chainFilter));
    const safe = scoped.filter(passesSafetyFilter);
    const gainer = [...scoped].sort((a, b) => (b.priceChange.h1 ?? -Infinity) - (a.priceChange.h1 ?? -Infinity))[0];
    const volume = [...scoped].sort((a, b) => (b.volume.h1 ?? 0) - (a.volume.h1 ?? 0))[0];
    return { total: scoped.length, safe: safe.length, gainer, volume };
  }, [sourceTokens, chainFilter]);

  const chainTabs: Array<{ id: ChainFilter; label: string }> = [
    { id: "all", label: "ทุกเชน (All)" },
    { id: "solana", label: "Solana" },
    { id: "base", label: "Base" },
    { id: "ethereum", label: "Ethereum" },
    { id: "bsc", label: "BSC" },
    { id: "other", label: "และอื่นๆ" },
  ];

  const otherChainCounts = useMemo(() => {
    return Object.entries(chainCounts)
      .filter(([chainId]) => chainId !== "all" && chainId !== "other" && !PRIMARY_CHAINS.includes(chainId as (typeof PRIMARY_CHAINS)[number]))
      .sort((a, b) => b[1] - a[1]);
  }, [chainCounts]);

  return (
    <div className="radar-shell">
      <header className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-1 flex items-center gap-2 text-[11px] font-semibold tracking-[0.18em] text-teal-300">
            <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-teal-300" />
            LIVE MULTI-CHAIN
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            เรดาร์มีมคอยน์เรียลไทม์ — Multi-Chain
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            รวม Boost และโปรไฟล์ล่าสุดจาก DEX Screener ทุกเชน แล้วจัดอันดับด้วยสภาพคล่อง วอลุ่ม และแรงซื้อขาย
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-lg border border-[#243041] bg-[#0d1117] px-3 py-2 text-xs text-zinc-300">
            {updatedAt
              ? `อัปเดตล่าสุด ${formatBangkokTime(updatedAt)} น. (UTC+7)`
              : "กำลังดึงข้อมูลสด..."}
          </div>
          <select
            value={refreshMode}
            onChange={(event) => setRefreshMode(Number(event.target.value) as RefreshMode)}
            className="rounded-lg border border-[#243041] bg-[#0d1117] px-3 py-2 text-sm text-zinc-200"
          >
            <option value={10}>รีเฟรช 10 วินาที</option>
            <option value={30}>รีเฟรช 30 วินาที</option>
            <option value={0}>หยุดพัก</option>
          </select>
          <button
            type="button"
            onClick={() => {
              void loadRadar();
              void loadWatchlistTokens(watchlist);
              if (query.trim().length >= 2) void runSearch(query);
            }}
            className="rounded-lg bg-teal-400 px-3 py-2 text-sm font-semibold text-[#06211c] hover:bg-teal-300"
          >
            รีเฟรชทันที
          </button>
        </div>
      </header>

      <section className="mb-3 flex flex-wrap gap-2">
        {chainTabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setChainFilter(item.id)}
            className={`rounded-full border px-3 py-1.5 text-sm ${
              chainFilter === item.id
                ? "border-teal-300/60 bg-teal-400/10 text-teal-200"
                : "border-[#243041] bg-[#0d1117] text-zinc-300 hover:border-zinc-500"
            }`}
          >
            {item.label}
            <span className="ml-2 font-mono text-xs text-zinc-400">{chainCounts[item.id] ?? 0}</span>
          </button>
        ))}
      </section>
      {otherChainCounts.length > 0 ? (
        <div className="mb-3 flex flex-wrap gap-2 text-xs text-zinc-400">
          {otherChainCounts.map(([chainId, count]) => (
            <span key={chainId} className="rounded-full border border-[#243041] px-2 py-1">
              {chainLabel(chainId)} {count}
            </span>
          ))}
        </div>
      ) : null}

      <section className="kpi-grid mb-3">
        <article className="panel p-3">
          <div className="text-xs text-zinc-400">เหรียญที่ติดตาม</div>
          <div className="mt-1 font-mono text-2xl text-white">{kpis.total}</div>
        </article>
        <article className="panel p-3">
          <div className="text-xs text-zinc-400">ผ่านเกณฑ์สภาพคล่อง</div>
          <div className="mt-1 font-mono text-2xl text-teal-300">{kpis.safe}</div>
        </article>
        <article className="panel p-3">
          <div className="text-xs text-zinc-400">ขึ้นแรงสุดใน 1 ชม.</div>
          <div className="mt-1 truncate text-lg font-semibold text-white">
            {kpis.gainer ? `$${kpis.gainer.symbol}` : "—"}
          </div>
          <div className={`font-mono text-sm ${pctClass(kpis.gainer?.priceChange.h1 ?? null)}`}>
            {kpis.gainer ? `${formatPct(kpis.gainer.priceChange.h1)} · ${chainLabel(kpis.gainer.chainId)}` : "รอข้อมูล"}
          </div>
        </article>
        <article className="panel p-3">
          <div className="text-xs text-zinc-400">วอลุ่ม 1 ชม. สูงสุด</div>
          <div className="mt-1 truncate text-lg font-semibold text-white">
            {kpis.volume ? `$${kpis.volume.symbol}` : "—"}
          </div>
          <div className="font-mono text-sm text-zinc-300">
            {kpis.volume ? `${formatUsd(kpis.volume.volume.h1)} · ${chainLabel(kpis.volume.chainId)}` : "รอข้อมูล"}
          </div>
        </article>
      </section>

      <section className="panel mb-3 p-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ค้นหาชื่อ ทีกเกอร์ หรือวาง CA ได้ทุกเชน"
            className="w-full rounded-lg border border-[#243041] bg-[#0b1016] px-3 py-2 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-teal-400/50 lg:max-w-md"
          />
          <select
            value={sortKey}
            onChange={(event) => setSortKey(event.target.value as SortKey)}
            className="rounded-lg border border-[#243041] bg-[#0b1016] px-3 py-2 text-sm text-zinc-200"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.key} value={option.key}>
                เรียงตาม {option.label}
              </option>
            ))}
          </select>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab("feed")}
              className={`rounded-lg px-3 py-2 text-sm ${tab === "feed" ? "bg-white text-black" : "border border-[#243041] text-zinc-300"}`}
            >
              ฟีดสด
            </button>
            <button
              type="button"
              onClick={() => setTab("watchlist")}
              className={`rounded-lg px-3 py-2 text-sm ${tab === "watchlist" ? "bg-white text-black" : "border border-[#243041] text-zinc-300"}`}
            >
              Watchlist ({watchlist.length})
            </button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <FilterChip active={hideThin} onClick={() => setHideThin((value) => !value)} label="ซ่อนสภาพคล่องบาง (Liq >= $30K)" />
          <FilterChip active={buyLeadOnly} onClick={() => setBuyLeadOnly((value) => !value)} label="เฉพาะแรงซื้อนำ (1h)" />
          <FilterChip active={hideDump} onClick={() => setHideDump((value) => !value)} label="ซ่อนเหรียญร่วงหนัก (1h > -25%)" />
        </div>
      </section>

      {error ? (
        <div className="mb-3 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="panel p-8 text-center text-sm text-zinc-400">กำลังโหลดข้อมูลสดจาก DEX Screener...</div>
      ) : visibleTokens.length === 0 ? (
        <div className="panel p-8 text-center text-sm text-zinc-400">
          {tab === "watchlist"
            ? "ยังไม่มีเหรียญใน Watchlist กดดาวที่แถวเหรียญเพื่อปักหมุด"
            : "ไม่พบเหรียญตามตัวกรองนี้ ลองเปลี่ยนเชนหรือค้นหา CA โดยตรง"}
        </div>
      ) : (
        <>
          <section className="panel desktop-table table-wrap">
            <table className="token-table">
              <thead>
                <tr>
                  <th>เหรียญ</th>
                  <th>ราคา</th>
                  <th>MCap / Liq</th>
                  <th>Volume</th>
                  <th>Buy/Sell 1h</th>
                  <th>ความเสี่ยง</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {visibleTokens.map((token) => {
                  const key = tokenKey(token.chainId, token.address);
                  const open = expanded === key;
                  const badges = riskBadges(token, now);
                  return (
                    <TokenRows
                      key={key}
                      token={token}
                      open={open}
                      badges={badges}
                      watched={watchSet.has(key)}
                      now={now}
                      onToggle={() => setExpanded(open ? null : key)}
                      onWatch={() => toggleWatch(token)}
                      onCopy={() => void copyCa(token)}
                    />
                  );
                })}
              </tbody>
            </table>
          </section>

          <section className="mobile-card space-y-2">
            {visibleTokens.map((token) => {
              const key = tokenKey(token.chainId, token.address);
              const open = expanded === key;
              return (
                <article key={key} className="panel p-3" onClick={() => setExpanded(open ? null : key)}>
                  <div className="flex items-start gap-3">
                    <TokenIcon token={token} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <div className="truncate font-semibold text-white">{token.name}</div>
                        <span className="chain-badge">{chainLabel(token.chainId)}</span>
                      </div>
                      <div className="text-sm text-zinc-400">
                        ${token.symbol} · {formatAgeThai(token.pairCreatedAt, now)}
                      </div>
                      <div className="mt-1 font-mono text-sm text-white">{formatPrice(token.priceUsd)}</div>
                      <ChangePills token={token} />
                    </div>
                    <button
                      type="button"
                      className="text-lg text-amber-300"
                      onClick={(event) => {
                        event.stopPropagation();
                        toggleWatch(token);
                      }}
                    >
                      {watchSet.has(key) ? "★" : "☆"}
                    </button>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-zinc-300">
                    <div>MCap {formatUsd(token.marketCap ?? token.fdv)}</div>
                    <div>Liq {formatUsd(token.liquidityUsd)}</div>
                    <div>Vol 1h {formatUsd(token.volume.h1)}</div>
                    <div>
                      Liq/MCap {formatRatio(token.liqMcapRatio)}
                    </div>
                  </div>
                  <div className="mt-2">
                    <RatioBar buys={token.txns.h1.buys} sells={token.txns.h1.sells} />
                    <div className="mt-1 text-[11px] text-zinc-400">
                      1h Buy {formatCount(token.txns.h1.buys)} / Sell {formatCount(token.txns.h1.sells)}
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {riskBadges(token, now).map((badge) => (
                      <span key={badge.key} className={`badge badge-${badge.tone}`}>
                        {badge.label}
                      </span>
                    ))}
                  </div>
                  {open ? (
                    <div className="mt-3 space-y-2 border-t border-[#243041] pt-3 text-xs text-zinc-300">
                      <button
                        type="button"
                        className="font-mono text-teal-200"
                        onClick={(event) => {
                          event.stopPropagation();
                          void copyCa(token);
                        }}
                      >
                        {token.address}
                      </button>
                      <div>DEX {token.dexId} / {token.quoteSymbol || "—"}</div>
                      <div>
                        Vol 6h {formatUsd(token.volume.h6)} · 24h {formatUsd(token.volume.h24)}
                      </div>
                      <div>
                        24h Buy {formatCount(token.txns.h24.buys)} / Sell {formatCount(token.txns.h24.sells)}
                      </div>
                      {token.description ? <p className="text-zinc-400">{token.description}</p> : null}
                      <ActionLinks token={token} />
                    </div>
                  ) : null}
                </article>
              );
            })}
          </section>
        </>
      )}

      <footer className="mt-4 text-xs text-zinc-500">
        ข้อมูลสดจาก DEX Screener Public API · ไม่ใช่คำแนะนำการลงทุน · Watchlist เก็บในเบราว์เซอร์นี้
      </footer>

      {toast ? <div className="toast">{toast}</div> : null}
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-xs ${
        active ? "border-teal-300/50 bg-teal-400/10 text-teal-200" : "border-[#243041] text-zinc-300"
      }`}
    >
      {label}
    </button>
  );
}

function TokenRows({
  token,
  open,
  badges,
  watched,
  now,
  onToggle,
  onWatch,
  onCopy,
}: {
  token: RadarToken;
  open: boolean;
  badges: ReturnType<typeof riskBadges>;
  watched: boolean;
  now: number;
  onToggle: () => void;
  onWatch: () => void;
  onCopy: () => void;
}) {
  const ratio = buySellRatio(token.txns.h1.buys, token.txns.h1.sells);
  return (
    <>
      <tr className="main-row" onClick={onToggle}>
        <td>
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="text-lg text-amber-300"
              onClick={(event) => {
                event.stopPropagation();
                onWatch();
              }}
            >
              {watched ? "★" : "☆"}
            </button>
            <TokenIcon token={token} />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <div className="truncate font-semibold text-white">{token.name}</div>
                <span className="chain-badge">{chainLabel(token.chainId)}</span>
              </div>
              <div className="text-xs text-zinc-400">
                ${token.symbol} · {formatAgeThai(token.pairCreatedAt, now)}
              </div>
              <button
                type="button"
                className="font-mono text-[11px] text-teal-200 hover:underline"
                onClick={(event) => {
                  event.stopPropagation();
                  onCopy();
                }}
              >
                {shortAddress(token.address)}
              </button>
            </div>
          </div>
        </td>
        <td>
          <div className="font-mono text-sm text-white">{formatPrice(token.priceUsd)}</div>
          <ChangePills token={token} />
        </td>
        <td className="font-mono text-xs text-zinc-200">
          <div>MCap {formatUsd(token.marketCap ?? token.fdv)}</div>
          <div>FDV {formatUsd(token.fdv)}</div>
          <div>Liq {formatUsd(token.liquidityUsd)}</div>
          <div>Liq/MCap {formatRatio(token.liqMcapRatio)}</div>
        </td>
        <td className="font-mono text-xs text-zinc-200">
          <div>1h {formatUsd(token.volume.h1)}</div>
          <div>6h {formatUsd(token.volume.h6)}</div>
          <div>24h {formatUsd(token.volume.h24)}</div>
        </td>
        <td>
          <div className="font-mono text-xs text-zinc-200">
            {formatCount(token.txns.h1.buys)} / {formatCount(token.txns.h1.sells)}
          </div>
          <div className="mt-1 text-[11px] text-zinc-400">
            อัตรา {ratio == null ? "—" : Number.isFinite(ratio) ? ratio.toFixed(2) : "∞"}
          </div>
          <div className="mt-1">
            <RatioBar buys={token.txns.h1.buys} sells={token.txns.h1.sells} />
          </div>
          <div className="mt-1 font-mono text-[11px] text-zinc-500">
            24h {formatCount(token.txns.h24.buys)} / {formatCount(token.txns.h24.sells)}
          </div>
        </td>
        <td>
          <div className="flex max-w-[220px] flex-wrap gap-1">
            {badges.map((badge) => (
              <span key={badge.key} className={`badge badge-${badge.tone}`}>
                {badge.label}
              </span>
            ))}
          </div>
        </td>
        <td>
          <ActionLinks token={token} />
        </td>
      </tr>
      {open ? (
        <tr>
          <td colSpan={7} className="bg-[#0b1016] text-sm text-zinc-300">
            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <div className="text-xs text-zinc-500">สัญญา / คู่เทรด</div>
                <button type="button" className="mt-1 break-all font-mono text-teal-200" onClick={onCopy}>
                  {token.address}
                </button>
                <div className="mt-1 font-mono text-xs text-zinc-400">{token.pairAddress || "—"}</div>
                <div className="mt-1 text-xs">
                  {chainLabel(token.chainId)} · {token.dexId} / {token.quoteSymbol || "—"}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">แรงซื้อขาย 5 นาที และ 24 ชม.</div>
                <div className="mt-1 font-mono text-xs">
                  5m Buy {formatCount(token.txns.m5.buys)} / Sell {formatCount(token.txns.m5.sells)}
                </div>
                <div className="font-mono text-xs">
                  24h Buy {formatCount(token.txns.h24.buys)} / Sell {formatCount(token.txns.h24.sells)}
                </div>
                <div className="mt-1 font-mono text-xs">Vol 5m {formatUsd(token.volume.m5)}</div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">รายละเอียด</div>
                <p className="mt-1 text-xs text-zinc-400">{token.description || "ไม่มีคำอธิบายจากฟีดนี้"}</p>
                <div className="mt-2">
                  <ActionLinks token={token} />
                </div>
              </div>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}
