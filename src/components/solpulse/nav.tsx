import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Activity, Cat, Check, ChevronDown, PanelLeft, Rss, ScrollText, Settings, Wallet } from "lucide-react";
import { askAgent } from "@/lib/solpulse/agent";
import { swapSolForMint } from "@/lib/solpulse/swap";
import { splitCoin } from "@/lib/solpulse/chains";
import { addressFor, disconnectWallet, useWallet } from "@/lib/solpulse/wallet";
import { useI18n } from "@/lib/solpulse/i18n";
import { useTheme } from "@/lib/solpulse/theme";
import { useBench } from "@/lib/solpulse/store";
import { ConfirmDialog } from "./primitives";
import { WalletMenu } from "./wallet-menu";
import type { ClientProfile } from "@/lib/solpulse/types";

export type NavTab = "live" | "office" | "shadow" | "connections";

const NAV_ITEMS: { id: NavTab; label: "pairs" | "office" | "paperLog" | "feeds"; icon: typeof Activity }[] = [
  { id: "live", label: "pairs", icon: Activity },
  { id: "office", label: "office", icon: Cat },
  { id: "shadow", label: "paperLog", icon: ScrollText },
  { id: "connections", label: "feeds", icon: Rss },
];

interface RailProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  pairCount: number;
  openShadowCount: number;
}

export function SideRail({
  activeTab,
  onSelectTab,
  pairCount,
  openShadowCount,
}: RailProps) {
  const { t } = useI18n();
  const [collapsed, setCollapsed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const connected = useWallet((state) => state.current);
  const openPicker = useWallet((state) => state.openPicker);

  useEffect(() => {
    setCollapsed(window.localStorage.getItem("solpulse-rail") === "collapsed");
  }, []);

  const toggleRail = () => {
    setCollapsed((current) => {
      const next = !current;
      window.localStorage.setItem("solpulse-rail", next ? "collapsed" : "open");
      return next;
    });
  };

  return (
    <aside
      className={`app-rail flex shrink-0 flex-col gap-4 border-b border-line bg-canvas px-3 py-4 md:h-full md:gap-6 md:overflow-y-auto md:border-r md:border-b-0 ${
        collapsed ? "md:w-16 md:px-2" : "md:w-60"
      }`}
    >
      <div className={`flex items-center gap-2 ${collapsed ? "md:flex-col" : ""}`}>
        <button
          type="button"
          onClick={toggleRail}
          aria-label={collapsed ? t.expand : t.collapse}
          className={`hidden size-9 items-center justify-center rounded-full text-mute hover:bg-wash hover:text-ink md:inline-flex ${collapsed ? "" : "ml-auto"}`}
        >
          <PanelLeft className="size-5" strokeWidth={1.5} />
        </button>
      </div>

      <nav className="flex gap-1 overflow-x-auto md:flex-col" aria-label={t.sections}>
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          const count =
            item.id === "shadow" ? openShadowCount : item.id === "live" ? pairCount : null;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              title={t[item.label]}
              onClick={() => onSelectTab(item.id)}
              className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2 text-left text-sm md:w-full ${
                collapsed ? "md:justify-center md:px-2" : "justify-between"
              } ${active ? "bg-wash font-medium text-ink" : "text-mute hover:bg-wash hover:text-ink"}`}
            >
              <span className="flex items-center gap-3">
                <Icon className="size-5 shrink-0" strokeWidth={1.5} />
                <span className={collapsed ? "md:sr-only" : ""}>{t[item.label]}</span>
              </span>
              {count !== null && count > 0 ? <span className={`num text-xs text-mute ${collapsed ? "md:sr-only" : ""}`}>{count}</span> : null}
            </button>
          );
        })}
      </nav>

      <div className={`mt-auto flex flex-col gap-2 ${collapsed ? "md:items-center" : ""}`}>
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          title={t.settings}
          className={`flex items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-mute hover:bg-wash hover:text-ink ${
            collapsed ? "md:justify-center md:px-2" : ""
          }`}
        >
          <Settings className="size-5 shrink-0" strokeWidth={1.5} />
          <span className={collapsed ? "md:sr-only" : ""}>{t.settings}</span>
        </button>
        {connected ? (
          <WalletMenu collapsed={collapsed} onDisconnect={() => setLeaving(true)} />
        ) : (
          <button
            type="button"
            onClick={openPicker}
            className={`btn-line ${collapsed ? "icon-only" : "w-full"}`}
            title={t.connect}
          >
            <Wallet className="size-4" strokeWidth={1.5} />
            <span className={collapsed ? "md:sr-only" : ""}>{t.connect}</span>
          </button>
        )}
      </div>
      {leaving && connected
        ? createPortal(
            <ConfirmDialog
              open
              title={`${t.disconnect} ${connected.wallet.name}?`}
              body={t.disconnectNote}
              confirmLabel={t.disconnect}
              onCancel={() => setLeaving(false)}
              onConfirm={() => {
                setLeaving(false);
                void disconnectWallet();
              }}
            />,
            document.body,
          )
        : null}
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </aside>
  );
}

function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lang, setLang, t, tr } = useI18n();
  const { theme, setTheme } = useTheme();
  const profiles = useBench((state) => state.profiles);
  const liveSwap = useBench((state) => state.liveSwap);
  const wallet = useWallet((state) => state.current);
  const [order, setOrder] = useState("");
  const [orderNote, setOrderNote] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [tab, setTab] = useState<SettingsTab>("appearance");
  const [agentId, setAgentId] = useState<string | null>(null);
  const [size, setSize] = useState("");
  const [slip, setSlip] = useState("");
  const [take, setTake] = useState("");
  const [stop, setStop] = useState("");
  const [openMax, setOpenMax] = useState("");
  const [revoked, setRevoked] = useState(true);
  const [notify, setNotify] = useState(false);
  const [notifyNote, setNotifyNote] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const list = useBench.getState().profiles;
    const current = list.find((item) => item.enabled) ?? list[0];
    setTab("appearance");
    setAgentId(current?.id ?? null);
    setNotify(window.localStorage.getItem("solpulse-notify") === "on" && canNotify());
    setNotifyNote(notifyStatus(t));
  }, [open, t]);

  useEffect(() => {
    if (!open || !agentId) return;
    const current = useBench.getState().profiles.find((item) => item.id === agentId);
    if (!current) return;
    setSize(String(current.tradeSizeSol));
    setSlip(String(current.maxSlippagePct));
    setTake(String(current.takeProfitPct));
    setStop(String(current.stopLossPct));
    setOpenMax(String(current.maxOpenPositions));
    setRevoked(current.requireRevokedAuthorities);
  }, [open, agentId]);

  if (!open) return null;

  const agent = profiles.find((item) => item.id === agentId) ?? null;

  const runOrder = () => {
    if (!agent) return;
    const text = order.trim();
    if (!text) {
      setOrderNote(["Write an order first."]);
      return;
    }
    const saved: ClientProfile = {
      ...agent,
      tradeSizeSol: keepNumber(size, agent.tradeSizeSol),
      maxSlippagePct: keepNumber(slip, agent.maxSlippagePct),
      takeProfitPct: keepNumber(take, agent.takeProfitPct),
      stopLossPct: keepNumber(stop, agent.stopLossPct),
      maxOpenPositions: Math.round(keepNumber(openMax, agent.maxOpenPositions)),
      requireRevokedAuthorities: revoked,
    };
    useBench.getState().saveProfile(saved, agent.id);
    // A real swap can only be sent on Solana.
    const tokens = useBench
      .getState()
      .tokens.filter(
        (token) =>
          token.priceUsd > 0 && (!liveSwap || splitCoin(token.mint).chain === "solana"),
      );
    if (tokens.length === 0) {
      setOrderNote(["The tape is empty."]);
      return;
    }
    setRunning(true);
    setOrderNote(["Asking your wallet…"]);
    void askAgent({
      data: {
        order: text,
        tape: tokens.slice(0, 24).map((token) => ({
          mint: token.mint,
          symbol: token.symbol,
          change1mPct: token.change1mPct,
          liquidityUsd: token.liquidityUsd,
        })),
      },
    })
      .then(async (pick) => {
        if (!liveSwap) {
          setOrderNote([`${pick.symbol}.`, pick.reason, useBench.getState().snipe(pick.mint, wallet ? addressFor(wallet, pick.mint) : "paper")]);
          return;
        }
        if (!wallet?.solana) {
          setOrderNote(["Connect a Solana wallet first."]);
          return;
        }
        setOrderNote(["Asking your wallet…", pick.symbol]);
        const signature = await swapSolForMint({
          owner: wallet.solana.address,
          mint: pick.mint,
          sol: saved.tradeSizeSol,
          slippagePct: saved.maxSlippagePct,
        });
        setOrderNote([`${pick.symbol}.`, pick.reason, `${signature.slice(0, 8)}…`]);
      })
      .catch((error: unknown) => setOrderNote([error instanceof Error ? error.message : "Swap failed."]))
      .finally(() => setRunning(false));
  };

  const toggleNotify = async () => {
    if (notify) {
      window.localStorage.setItem("solpulse-notify", "off");
      setNotify(false);
      setNotifyNote(t.notifyOff);
      return;
    }
    if (typeof Notification === "undefined") {
      setNotifyNote(t.notifyMissing);
      return;
    }
    const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (permission !== "granted") {
      setNotify(false);
      setNotifyNote(permission === "denied" ? t.notifyBlocked : t.notifyDenied);
      return;
    }
    window.localStorage.setItem("solpulse-notify", "on");
    setNotify(true);
    setNotifyNote(t.notifyOn);
  };

  return createPortal(
    <div className="scrim fixed inset-0 z-50 flex items-center justify-center px-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="dialog settings"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div role="tablist" aria-label={t.settings} className="settings-tabs">
          {SETTINGS_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={tab === item.id ? "text-ink" : "text-mute hover:bg-wash hover:text-ink"}
            >
              {t[item.id]}
            </button>
          ))}
        </div>
        <div className="settings-main">
        <h2 id="settings-title">{t[tab]}</h2>
        <div className="settings-panels">
          <div role="tabpanel" inert={tab !== "appearance"} className={tab === "appearance" ? "flex flex-col gap-4" : "is-off flex flex-col gap-4"}>
            <SettingSelect
              label={t.theme}
              value={theme}
              options={[
                { id: "dark", label: t.dark },
                { id: "light", label: t.light },
              ]}
              onChange={(id) => setTheme(id === "light" ? "light" : "dark")}
            />
            <SettingSelect
              label={t.language}
              value={lang}
              options={[
                { id: "en", label: "English" },
                { id: "th", label: "ไทย" },
              ]}
              onChange={(id) => setLang(id === "th" ? "th" : "en")}
            />
          </div>

          <div role="tabpanel" inert={tab !== "notifications"} className={tab === "notifications" ? undefined : "is-off"}>
            <div className="settings-row">
              <span>{t.browserNotifications}</span>
              <button type="button" className="switch" aria-pressed={notify} aria-label={t.browserNotifications} onClick={() => void toggleNotify()} />
            </div>
            <p className="note">{notifyNote}</p>
          </div>

          <div role="tabpanel" inert={tab !== "agents"} className={tab === "agents" ? "flex flex-col gap-4" : "is-off flex flex-col gap-4"}>
            {agent ? (
              <>
                <label className="agent-order">
                  <span className="sr-only">{t.order}</span>
                  <textarea
                    value={order}
                    onChange={(event) => setOrder(event.target.value)}
                    placeholder={t.orderPlaceholder}
                    rows={3}
                  />
                </label>
                {orderNote.length > 0 ? <p className="note">{orderNote.map(tr).join(" ")}</p> : <p className="note">{t.agentBy}</p>}
                <div className="settings-row">
                  <span>{t.liveSwap}</span>
                  <button
                    type="button"
                    className="switch"
                    aria-pressed={liveSwap}
                    aria-label={t.liveSwap}
                    onClick={() => useBench.getState().setLiveSwap(!liveSwap)}
                  />
                </div>
                <p className="note">{t.liveSwapNote}</p>
                <SettingField label={t.size} suffix="SOL" value={size} onChange={setSize} />
                <SettingField label={t.slippage} suffix="%" value={slip} onChange={setSlip} />
                <SettingField label={t.takeProfit} suffix="%" value={take} onChange={setTake} />
                <SettingField label={t.stopLoss} suffix="%" value={stop} onChange={setStop} />
              </>
            ) : (
              <p className="note">{t.noAgent}</p>
            )}
            <div className="dialog-actions">
              <button type="button" className="btn-quiet" onClick={onClose}>
                {t.cancel}
              </button>
              <button type="button" className="btn-solid" onClick={runOrder} disabled={!agent || running}>
                {running ? t.orderAsking : t.run}
              </button>
            </div>
          </div>
        </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

const SETTINGS_TABS: { id: SettingsTab }[] = [{ id: "appearance" }, { id: "notifications" }, { id: "agents" }];

type SettingsTab = "appearance" | "notifications" | "agents";

function canNotify() {
  return typeof Notification !== "undefined" && Notification.permission === "granted";
}

function notifyStatus(t: ReturnType<typeof useI18n>["t"]) {
  if (typeof Notification === "undefined") return t.notifyMissing;
  if (Notification.permission === "denied") return t.notifyBlocked;
  if (window.localStorage.getItem("solpulse-notify") === "on" && Notification.permission === "granted") return t.notifyOn;
  return t.notifyOff;
}

function SettingSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { id: string; label: string }[];
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [box, setBox] = useState({ top: 0, right: 0 });
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const current = options.find((item) => item.id === value) ?? options[0];

  useEffect(() => {
    if (!open || !rootRef.current) return;
    const place = () => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect) return;
      setBox({ top: rect.bottom + 4, right: window.innerWidth - rect.right });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="settings-row">
      <span>{label}</span>
      <div className="setting-select" ref={rootRef}>
        <button type="button" className="setting-select-btn" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((next) => !next)}>
          <span>{current?.label}</span>
          <ChevronDown className="size-3.5" strokeWidth={1.5} />
        </button>
        {open
          ? createPortal(
              <div ref={menuRef} className="setting-select-menu" role="listbox" style={{ top: box.top, right: box.right }}>
                {options.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={item.id === value}
                    onClick={() => {
                      onChange(item.id);
                      setOpen(false);
                    }}
                  >
                    {item.id === value ? <Check className="size-3.5" strokeWidth={1.5} /> : <span className="size-3.5" aria-hidden="true" />}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>,
              document.body,
            )
          : null}
      </div>
    </div>
  );
}

function SettingField({
  label,
  value,
  onChange,
  suffix,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  suffix?: string;
}) {
  return (
    <label className="settings-row">
      <span>{label}</span>
      <span className="dialog-input">
        <input value={value} onChange={(event) => onChange(event.target.value)} inputMode="decimal" />
        {suffix ? <span>{suffix}</span> : null}
      </span>
    </label>
  );
}

function keepNumber(value: string, fallback: number) {
  const next = Number(value);
  return Number.isFinite(next) && next >= 0 ? next : fallback;
}
