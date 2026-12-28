import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { Activity, Sparkles, Cat, Check, ChevronDown, PanelLeft, ScrollText, Settings, Wallet } from "lucide-react";
import { disconnectWallet, useWallet } from "@/lib/solpulse/wallet";
import { useI18n } from "@/lib/solpulse/i18n";
import { useTheme } from "@/lib/solpulse/theme";
import { ConnectionsPanel } from "./connections";
import { TipStylePicker } from "./tips";
import { ConfirmDialog } from "./confirm";
import { WalletMenu } from "./wallet-menu";

export type NavTab = "live" | "new" | "office" | "shadow";

const NAV_ITEMS = [
  { id: "live", to: "/", label: "pairs", icon: Activity },
  { id: "new", to: "/new", label: "newPairs", icon: Sparkles },
  { id: "office", to: "/office", label: "office", icon: Cat },
  { id: "shadow", to: "/paper", label: "paperLog", icon: ScrollText },
] as const;

/** A coin's page belongs to the list of pairs. */
export const tabOf = (pathname: string): NavTab =>
  NAV_ITEMS.find(({ id, to }) => id !== "live" && pathname.startsWith(to))?.id ?? "live";

interface RailProps {
  activeTab: NavTab;
  pairCount: number;
  openShadowCount: number;
}

export function SideRail({
  activeTab,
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
            <Link
              key={item.id}
              to={item.to}
              aria-current={active ? "page" : undefined}
              data-tip={collapsed ? t[item.label] : undefined}
              data-tip-side="right"
              className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2 text-left text-sm md:w-full ${
                collapsed ? "md:justify-center md:px-2" : "justify-between"
              } ${active ? "bg-wash font-medium text-ink" : "text-mute hover:bg-wash hover:text-ink"}`}
            >
              <span className="flex items-center gap-3">
                <Icon className="size-5 shrink-0" strokeWidth={1.5} />
                <span className={collapsed ? "md:sr-only" : ""}>{t[item.label]}</span>
              </span>
              {count !== null && count > 0 ? <span className={`num text-xs text-mute ${collapsed ? "md:sr-only" : ""}`}>{count}</span> : null}
            </Link>
          );
        })}
      </nav>

      <div className={`mt-auto flex flex-col gap-2 ${collapsed ? "md:items-center" : ""}`}>
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          data-tip={collapsed ? t.settings : undefined}
          data-tip-side="right"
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
            data-tip={collapsed ? t.connect : undefined}
            data-tip-side="right"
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
              kind="leave"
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
  const { lang, setLang, t } = useI18n();
  const { theme, setTheme } = useTheme();
  const [tab, setTab] = useState<SettingsTab>("appearance");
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
    setTab("appearance");
    setNotify(window.localStorage.getItem("solpulse-notify") === "on" && canNotify());
    setNotifyNote(notifyStatus(t));
  }, [open, t]);

  if (!open) return null;

  const toggleNotify = async () => {
    if (notify) {
      window.localStorage.setItem("solpulse-notify", "off");
      setNotify(false);
      setNotifyNote(t.notifyOff);
      return;
    }
    if (!window.isSecureContext) return setNotifyNote(t.notifyAddress);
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
            <TipStylePicker />
          </div>

          <div role="tabpanel" inert={tab !== "notifications"} className={tab === "notifications" ? undefined : "is-off"}>
            <div className="settings-row">
              <span>{t.browserNotifications}</span>
              <button type="button" className="switch" aria-pressed={notify} aria-label={t.browserNotifications} onClick={() => void toggleNotify()} />
            </div>
            <p className="note">{notifyNote}</p>
          </div>

          <div role="tabpanel" inert={tab !== "connections"} className={tab === "connections" ? undefined : "is-off"}>
            <ConnectionsPanel />
          </div>
        </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

const SETTINGS_TABS: { id: SettingsTab }[] = [{ id: "appearance" }, { id: "notifications" }, { id: "connections" }];

type SettingsTab = "appearance" | "notifications" | "connections";

function canNotify() {
  return typeof Notification !== "undefined" && Notification.permission === "granted";
}

function notifyStatus(t: ReturnType<typeof useI18n>["t"]) {
  if (!window.isSecureContext) return t.notifyAddress;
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
