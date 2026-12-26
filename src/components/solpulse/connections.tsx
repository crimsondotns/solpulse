import { ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import type { AlertField, AlertView } from "@/notify/alert-settings";
import { joinChat } from "@/notify/chat-ids";
import { useI18n } from "@/lib/solpulse/i18n";
import { useBench } from "@/lib/solpulse/store";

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
  const [view, setView] = useState<AlertView | "offline" | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [wrong, setWrong] = useState<AlertField | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const row = useRef<HTMLButtonElement>(null);

  const ask = async (init?: RequestInit) => {
    setBusy(true);
    setWrong(null);
    try {
      const res = await fetch("/api/paper5m/telegram", init);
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

  const close = () => {
    setOpen(false);
    row.current?.focus();
  };
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation(); // the settings behind it stay open
      close();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  const save = (event: FormEvent) => {
    event.preventDefault();
    void ask({
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(form),
    });
  };

  const live = view && view !== "offline" ? view : null;
  const state = live?.state ?? (view === "offline" ? "offline" : "idle");
  const status = {
    ok: t.statusConnected,
    failed: t.statusDown,
    checking: t.statusConnecting,
    idle: t.statusConnecting,
    off: t.statusNotConnected,
    nochat: t.statusNotConnected,
    offline: t.statusNotConnected,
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
          : null;
  const tone = state === "ok" ? "text-up" : state === "failed" ? "text-warn" : "text-mute";

  return (
    <>
      <button
        ref={row}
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
            <div
              className="scrim fixed inset-0 z-50 flex items-center justify-center px-4"
              onMouseDown={close}
            >
              <form
                role="dialog"
                aria-modal="true"
                aria-labelledby="telegram-title"
                className="dialog max-h-[90dvh] overflow-y-auto"
                onSubmit={save}
                onMouseDown={(event) => event.stopPropagation()}
                autoComplete="off"
              >
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <h2 id="telegram-title">Telegram</h2>
                  <span className={`shrink-0 ${tone}`}>{status}</span>
                </div>
                {/* Only what needs doing: the status beside the title says the rest. */}
                <div aria-live="polite">
                  {message ? <p className="note text-pretty">{message}</p> : null}
                </div>
                {live?.chats.length ? (
                  <ul className="mt-2">
                    {live.chats.map(({ name, chatId, topicId }) => (
                      <li key={`${chatId}/${topicId}`}>
                        <button
                          type="button"
                          className="flex min-h-10 w-full items-center justify-between gap-3 rounded-lg px-3.5 text-left text-sm hover:bg-ink/5"
                          onClick={() => setForm({ ...form, chat: joinChat(chatId, topicId) })}
                        >
                          <span className="truncate">{name}</span>
                          <span className="shrink-0 text-mute tabular-nums">
                            {joinChat(chatId, topicId)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className="mt-3 space-y-2">
                  {FIELDS.map((key) => (
                    <label key={key} className="settings-row">
                      <span className="shrink-0">{text[key]}</span>
                      <span className="dialog-input !w-56 min-w-0">
                        <input
                          name={`telegram-${key}`}
                          type={key === "token" ? "password" : "text"}
                          autoComplete={key === "token" ? "new-password" : "off"}
                          spellCheck={false}
                          autoFocus={key === "token"}
                          aria-invalid={wrong === key}
                          value={form[key]}
                          placeholder={
                            key === "chat" ? "xxxx" : live?.hasToken ? text.tokenSaved : undefined
                          }
                          onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                        />
                      </span>
                    </label>
                  ))}
                </div>
                <div className="dialog-actions">
                  {live?.hasToken ? (
                    <button
                      type="button"
                      className="btn-quiet"
                      disabled={busy}
                      onClick={() => void ask({ method: "DELETE" })}
                    >
                      {text.forget}
                    </button>
                  ) : null}
                  <button type="button" className="btn-quiet" onClick={close}>
                    {text.close}
                  </button>
                  <button
                    type="submit"
                    className="btn-solid disabled:opacity-50"
                    disabled={busy || !live || !(form.token.trim() || live.hasToken)}
                  >
                    {busy && live ? text.saving : text.save}
                  </button>
                </div>
              </form>
            </div>,
            document.body,
          )
        : null}
    </>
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
