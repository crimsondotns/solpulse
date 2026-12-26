import { Check, ChevronRight, MessageCircle, TriangleAlert, Users, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import type { AlertField, AlertView } from "@/notify/alert-settings";
import { joinChat } from "@/notify/chat-ids";
import { chainOf } from "@/lib/solpulse/chains";
import { formatCoin, formatPrice } from "@/lib/solpulse/format";
import { useI18n } from "@/lib/solpulse/i18n";
import { useBench } from "@/lib/solpulse/store";
import { ConfirmDialog } from "./confirm";
import { GlassDialog } from "./glass-dialog";

export function ConnectionsPanel() {
  return (
    <div className="max-h-[min(26rem,60dvh)] space-y-4 overflow-y-auto">
      <Telegram />
      <LiveSwap />
    </div>
  );
}

const FIELDS = ["token", "chat"] as const;
const EMPTY = { token: "", chat: "" };

/** One row with the status; its dialog says where the paper bot sends its alerts. The bot keeps the settings, so they work with the page closed. */
function Telegram() {
  const { t } = useI18n();
  const text = t.telegram;
  const [view, setView] = useState<AlertView | "offline" | "elsewhere" | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [wrong, setWrong] = useState<AlertField | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  // What cannot be undone is asked about first: the saved token is shown nowhere.
  const [asked, setAsked] = useState<"forget" | "replace" | null>(null);

  const ask = async (init?: RequestInit) => {
    setBusy(true);
    setWrong(null);
    try {
      const res = await fetch("/api/paper5m/telegram", init);
      // The app hides these settings from every machine but its own.
      if (res.status === 403) return setView("elsewhere");
      const body = (await res.json()) as AlertView & { field?: AlertField };
      if (body.field) return setWrong(body.field);
      // A deployed build has no bot behind this path.
      if (!res.ok || !body.state) return setView("offline");
      setView(body);
      setForm({ token: "", chat: body.chat });
    } catch {
      setView("offline");
    } finally {
      setBusy(false);
    }
  };
  // Asked again on each opening, which also drops what was typed but not saved.
  useEffect(() => void ask(), [open]);

  const close = () => setOpen(false);
  useEffect(() => {
    if (!open) return;
    // The browser closes this dialog; the settings behind it stay open.
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") event.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  const live = typeof view === "string" ? null : view;
  const send = () =>
    void ask({
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(form),
    });
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (live?.hasToken && form.token.trim()) setAsked("replace");
    else send();
  };
  const state = live?.state ?? (typeof view === "string" ? view : "idle");
  const status = {
    ok: t.statusConnected,
    failed: t.statusDown,
    checking: t.statusConnecting,
    idle: t.statusConnecting,
    off: t.statusNotConnected,
    nochat: t.statusNotConnected,
    offline: t.statusNotConnected,
    elsewhere: t.statusElsewhere,
  }[state];
  const problem = live?.problem ? ` (${live.problem})` : "";
  const message = wrong
    ? text.wrong[wrong]
    : state === "failed"
      ? text.failed + problem
      : state === "nochat"
        ? live?.chats.length
          ? text.nochat
          : text.nobody
        : state === "offline"
          ? text.offline
          : state === "elsewhere"
            ? text.elsewhere
            : null;
  const changed = form.token.trim() !== "" || form.chat.trim() !== (live?.chat ?? "");
  const tone = state === "ok" ? "text-up" : state === "failed" ? "text-warn" : "text-mute";

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className="settings-row w-full text-left hover:bg-ink/5"
        onClick={() => setOpen(true)}
      >
        <span>Telegram</span>
        <span className={`flex items-center gap-1 ${tone}`}>
          {status}
          <ChevronRight className="size-4 text-mute" strokeWidth={1.5} aria-hidden="true" />
        </span>
      </button>
      {open
        ? createPortal(
            <GlassDialog className="telegram" aria-labelledby="telegram-title" onClose={close}>
              <div className="telegram-side">
                <Plane />
                {/* Takes the first focus, or a phone would open its keyboard over the dialog. */}
                <h2 id="telegram-title" tabIndex={-1}>
                  Telegram
                </h2>
                <p>{text.about}</p>
                <SampleAlert />
              </div>
              <form onSubmit={save} autoComplete="off">
                <div className="telegram-head">
                  <span className={`telegram-state is-${state}`}>{status}</span>
                  <button type="button" aria-label={text.close} onClick={close}>
                    <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
                <div aria-live="polite">
                  {message ? <p className="telegram-note">{message}</p> : null}
                </div>
                {live?.chats.map(({ name, chatId, topicId }) => {
                  const id = joinChat(chatId, topicId);
                  const Icon = chatId.startsWith("-") ? Users : MessageCircle;
                  return (
                    <button
                      key={id}
                      type="button"
                      className="telegram-chat"
                      aria-pressed={form.chat === id}
                      onClick={() => setForm({ ...form, chat: id })}
                    >
                      <Icon className="size-4" strokeWidth={1.5} aria-hidden="true" />
                      <span>{name}</span>
                      <small>{id}</small>
                    </button>
                  );
                })}
                {FIELDS.map((key) => (
                  <label key={key} className="telegram-field">
                    <span>
                      <small>{text[key]}</small>
                      <input
                        name={`telegram-${key}`}
                        type={key === "token" ? "password" : "text"}
                        autoComplete={key === "token" ? "new-password" : "off"}
                        spellCheck={false}
                        aria-invalid={wrong === key}
                        value={form[key]}
                        placeholder={
                          key === "token" && live?.hasToken ? `•••••••• ${text.tokenSaved}` : "xxxx"
                        }
                        onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                      />
                    </span>
                    {wrong === key ? (
                      <TriangleAlert className="size-4 text-down" aria-hidden="true" />
                    ) : key === "token" && live?.hasToken && !form.token ? (
                      <Check className="size-4 text-up" aria-hidden="true" />
                    ) : null}
                  </label>
                ))}
                <div className="telegram-actions">
                  <button
                    type="submit"
                    className="btn-solid disabled:opacity-50"
                    disabled={busy || !live || !(form.token.trim() || live.hasToken)}
                  >
                    {busy && live
                      ? text.saving
                      : state === "ok" && !changed
                        ? text.test
                        : text.save}
                  </button>
                  {live?.hasToken ? (
                    <button
                      type="button"
                      className="btn-soft"
                      disabled={busy}
                      onClick={() => setAsked("forget")}
                    >
                      {text.forget}
                    </button>
                  ) : null}
                </div>
              </form>
            </GlassDialog>,
            document.body,
          )
        : null}
      {open && asked
        ? createPortal(
            <ConfirmDialog
              open
              kind={asked === "forget" ? "remove" : "replace"}
              title={asked === "forget" ? text.forgetTitle : text.replaceTitle}
              body={asked === "forget" ? text.forgetBody : text.replaceBody}
              confirmLabel={asked === "forget" ? text.forget : text.replace}
              onCancel={() => setAsked(null)}
              onConfirm={() => {
                setAsked(null);
                if (asked === "forget") void ask({ method: "DELETE" });
                else send();
              }}
            />,
            document.body,
          )
        : null}
    </>
  );
}

function Plane() {
  return (
    <span className="telegram-plane" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
      </svg>
    </span>
  );
}

/** The user's last order as its alert looks in the chat (drawn by notify/trade-card.ts). */
function SampleAlert() {
  const { sample } = useI18n().t.telegram;
  const last = useBench((state) => state.trades[0]);
  // Before the first order: a coin that does not exist, so it recommends none.
  const [symbol, size, price] = last
    ? [
        last.symbol,
        formatCoin(last.sizeSol, chainOf(last.mint).coin),
        formatPrice(last.entryPriceUsd),
      ]
    : ["MEME", "1.0000 SOL", "$0.01234"];
  return (
    <div className="telegram-sample" aria-hidden="true">
      <div>
        <b className="max-w-full truncate">{symbol}</b>
        <span>{sample.bought}</span>
        <strong>${last?.sizeUsd ?? 100}</strong>
        <small>{size}</small>
        <small>{price}</small>
      </div>
      <p>
        <b>
          {sample.bought} {symbol}
        </b>{" "}
        · <i>{sample.chart}</i> · {sample.paper}
      </p>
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
