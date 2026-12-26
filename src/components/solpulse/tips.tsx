import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check, Copy } from "lucide-react";
import { useI18n } from "@/lib/solpulse/i18n";
import { topLayer } from "@/lib/solpulse/top-layer";
import { copyText } from "./primitives";
import { tipsCss } from "./tips-style";

// One layer draws every tooltip in the app. An element asks for one with data-tip; data-tip-label adds
// a heading, data-copy makes a press copy that text, data-tip-side="right" puts it beside the element.

const STAY_MS = 400; // time to move from the element onto its tip
const WAIT_MS = 120;

const TIP_STYLES = ["glass", "ticket", "cat"] as const;
type TipStyle = (typeof TIP_STYLES)[number];
const KEY = "solpulse-tip";
const watchers = new Set<() => void>();
const saved = () => TIP_STYLES.find((id) => id === localStorage.getItem(KEY)) ?? "glass";
const watch = (watcher: () => void) => {
  watchers.add(watcher);
  return () => watchers.delete(watcher);
};
const useTipStyle = () => useSyncExternalStore<TipStyle>(watch, saved, () => "glass");

interface Tip {
  el: HTMLElement;
  text: string;
  label: string | null;
  copy: string | null;
  right: boolean;
}

export function Tips() {
  const look = useTipStyle();
  const [tip, setTip] = useState<Tip | null>(null);
  const [done, setDone] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let timer = 0;
    let shown: HTMLElement | null = null;
    const hide = () => {
      window.clearTimeout(timer);
      shown = null;
      setTip(null);
      setDone(false);
    };
    const show = (el: HTMLElement) => {
      window.clearTimeout(timer);
      if (el === shown) return;
      // A shortened name needs a tip only when it really is cut off.
      if (el.classList.contains("truncate") && el.scrollWidth <= el.clientWidth) return hide();
      shown = el;
      setDone(false);
      setTip({
        el,
        text: el.dataset.tip!,
        label: el.dataset.tipLabel ?? null,
        copy: el.dataset.copy ?? null,
        right: el.dataset.tipSide === "right",
      });
    };
    const target = (event: Event) =>
      event.target instanceof Element ? event.target.closest<HTMLElement>("[data-tip]") : null;
    const onTip = (event: Event) =>
      event.target instanceof Node && box.current?.contains(event.target);

    const over = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      if (onTip(event)) return window.clearTimeout(timer);
      const el = target(event);
      window.clearTimeout(timer);
      if (el) timer = window.setTimeout(() => show(el), shown ? 0 : WAIT_MS);
      else if (shown) timer = window.setTimeout(hide, STAY_MS);
    };
    const leave = () => {
      window.clearTimeout(timer);
      if (shown) timer = window.setTimeout(hide, STAY_MS);
    };
    const focus = (event: FocusEvent) => {
      const el = target(event);
      if (el?.matches(":focus-visible")) show(el);
    };
    // Capture, because table rows stop the click of the buttons inside them.
    const click = (event: MouseEvent) => {
      const el = onTip(event) ? shown : target(event);
      if (!el?.dataset.copy) return hide();
      if (onTip(event)) event.stopPropagation();
      show(el);
      setDone(true);
      void copyText(el.dataset.copy);
    };
    const key = (event: KeyboardEvent) => event.key === "Escape" && hide();
    document.addEventListener("pointerover", over);
    document.documentElement.addEventListener("pointerleave", leave);
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", hide);
    document.addEventListener("click", click, true);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerover", over);
      document.documentElement.removeEventListener("pointerleave", leave);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", hide);
      document.removeEventListener("click", click, true);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, []);

  // Above the element, or below when there is no room; always inside the window.
  useLayoutEffect(() => {
    const el = box.current;
    if (!tip || !el) return;
    const from = tip.el.getBoundingClientRect();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const below = !tip.right && from.top - h < 8;
    const middle = from.left + from.width / 2;
    const x = tip.right ? from.right : Math.min(Math.max(middle - w / 2, 8), innerWidth - w - 8);
    const y = tip.right ? from.top + from.height / 2 - h / 2 : below ? from.bottom : from.top - h;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.setProperty("--tip-x", `${middle - x}px`);
    el.dataset.side = tip.right ? "right" : below ? "below" : "above";
  }, [tip, look]);

  useEffect(() => {
    if (!tip || tip.el.getAttribute("aria-label") === tip.text) return;
    tip.el.setAttribute("aria-describedby", "tip");
    return () => tip.el.removeAttribute("aria-describedby");
  }, [tip]);

  return (
    <>
      <style>{tipsCss}</style>
      {tip
        ? createPortal(
            <div
              key={tip.text}
              ref={box}
              id="tip"
              role="tooltip"
              className={`tip-box ${tip.copy ? "can-copy" : ""}`}
              // Pressing it must not take the focus, or it would close before the click.
              onMouseDown={(event) => event.preventDefault()}
            >
              <TipLook look={look} tip={tip} done={done} />
            </div>,
            topLayer(),
          )
        : null}
    </>
  );
}

/** What a tip looks like in each style. */
function TipLook({
  look,
  tip,
  done,
}: {
  look: TipStyle;
  tip: Pick<Tip, "text" | "label" | "copy">;
  done: boolean;
}) {
  const { t } = useI18n();
  const { text, label, copy } = tip;
  const Icon = done ? Check : Copy;
  const icon = copy ? (
    <Icon
      key={String(done)}
      className="tip-icon"
      strokeWidth={done ? 2.5 : 1.75}
      aria-hidden="true"
    />
  ) : null;
  let body: ReactNode;
  if (look === "ticket")
    body = (
      <>
        <span className="tip-main">
          {label ? <span className="tip-label">{label}</span> : null}
          <span className="tip-text">{text}</span>
        </span>
        {copy ? <span className="tip-stub">{icon}</span> : null}
      </>
    );
  else if (look === "cat")
    body = (
      <>
        <PeekCat happy={done} />
        <span className="tip-text">{done ? t.copied : text}</span>
        {done ? null : icon}
      </>
    );
  else
    body = (
      <>
        <span className="tip-text">{text}</span>
        {copy ? <span className="tip-copy">{icon}</span> : null}
      </>
    );
  return (
    <div className={`tip tip-${look} ${done ? "is-done" : ""} ${copy ? "has-copy" : ""}`}>
      {body}
    </div>
  );
}

function PeekCat({ happy }: { happy: boolean }) {
  return (
    <svg className="tip-face" viewBox="-60 -58 120 66" aria-hidden="true">
      <path d="M-42-10l-3-42 30 20zM42-10l3-42-30 20z" fill="#f4a259" />
      <path d="M-37-24l-2-18 13 9zM37-24l2-18-13 9z" fill="#f2a0a8" />
      <path d="M-46 8q-6-46 46-46T46 8z" fill="#f4a259" />
      <path
        d="M-9-37q3 7 1 12M0-38v14M9-37q-3 7-1 12"
        stroke="#d9782f"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
      <ellipse cy="4" rx="20" ry="13" fill="#ffe3c2" />
      {happy ? (
        <path
          d="M-23-9q7-9 14 0M9-9q7-9 14 0"
          stroke="#1b1430"
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
      ) : (
        <g className="tip-eyes">
          <ellipse cx="-16" cy="-10" rx="5.5" ry="7" fill="#1b1430" />
          <ellipse cx="16" cy="-10" rx="5.5" ry="7" fill="#1b1430" />
          <circle cx="-14" cy="-13" r="2" fill="#fff" />
          <circle cx="18" cy="-13" r="2" fill="#fff" />
        </g>
      )}
      <path d="M-4-2h8l-4 5z" fill="#d9637a" />
      <circle cx="-31" cy="0" r="6" fill="#f2a0a8" opacity=".7" />
      <circle cx="31" cy="0" r="6" fill="#f2a0a8" opacity=".7" />
    </svg>
  );
}

/** The choice of style in the settings, each shown as it looks. */
export function TipStylePicker() {
  const { t } = useI18n();
  const chosen = useTipStyle();
  return (
    <fieldset className="tip-picker">
      <legend>{t.tipStyle}</legend>
      <div>
        {TIP_STYLES.map((id) => (
          <label key={id}>
            <input
              type="radio"
              name="tip-style"
              className="sr-only"
              checked={chosen === id}
              onChange={() => {
                localStorage.setItem(KEY, id);
                watchers.forEach((watcher) => watcher());
              }}
            />
            <span className="tip-sample" aria-hidden="true">
              <TipLook look={id} tip={{ text: "$1,472", label: null, copy: "1472" }} done={false} />
            </span>
            {t.tipStyles[id]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
