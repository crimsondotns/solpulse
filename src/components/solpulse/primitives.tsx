import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { CandlestickChart, Check, Copy, ScanSearch } from "lucide-react";
import { useI18n } from "@/lib/solpulse/i18n";

export function ReticleMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="9" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M16 5.5v4.2M16 22.3v4.2M5.5 16h4.2M22.3 16h4.2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="1.5" fill="currentColor" />
    </svg>
  );
}

function SolanaBadge() {
  return (
    <span className="absolute -right-2 -bottom-1.5 flex size-5 items-center justify-center overflow-hidden rounded-full bg-canvas" title="Solana">
      <img src="/tokens/solana.webp" alt="" width={20} height={20} className="size-3.5 object-contain" />
    </span>
  );
}

export function TokenAvatar({ mint }: { symbol: string; mint?: string }) {
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setFailed(false);
    setReady(false);
  }, [mint]);
  const mark =
    !mint || failed ? (
      <span className="inline-flex size-7 rounded-full bg-wash" aria-hidden="true" />
    ) : (
      <>
        {ready ? null : <span className="shimmer absolute inset-0 rounded-full" aria-hidden="true" />}
        <img
          src={`https://cdn.dexscreener.com/tokens/solana/${mint}.png`}
          alt=""
          width={28}
          height={28}
          className={`size-7 rounded-full object-cover ${ready ? "" : "opacity-0"}`}
          onLoad={() => setReady(true)}
          onError={() => setFailed(true)}
        />
      </>
    );

  return (
    <span className="relative inline-flex size-7 shrink-0">
      {mark}
      <SolanaBadge />
    </span>
  );
}

const toastListeners = new Set<(visible: boolean) => void>();
let toastHideTimer = 0;
let toastClearTimer = 0;

function showCopiedToast() {
  window.clearTimeout(toastHideTimer);
  window.clearTimeout(toastClearTimer);
  toastListeners.forEach((listener) => listener(true));
  toastHideTimer = window.setTimeout(() => {
    toastListeners.forEach((listener) => listener(false));
  }, 1400);
}

export function CopiedToast() {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const onChange = (next: boolean) => {
      window.clearTimeout(toastClearTimer);
      if (next) {
        setMounted(true);
        setVisible(true);
        return;
      }
      setVisible(false);
      toastClearTimer = window.setTimeout(() => setMounted(false), 180);
    };
    toastListeners.add(onChange);
    return () => {
      toastListeners.delete(onChange);
    };
  }, []);

  if (!mounted) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
      <p className={`toast frost rounded-full px-4 py-2 text-sm text-ink ${visible ? "toast-in" : "toast-out"}`} role="status">
        {t.copied}
      </p>
    </div>
  );
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
  showCopiedToast();
}

export function CopyMintButton({ mint }: { mint: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await copyText(mint);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        void copy();
      }}
      className="inline-flex size-9 items-center justify-center rounded-full text-mute hover:bg-wash hover:text-ink"
      aria-label={copied ? t.copied : t.copyMint}
    >
      {copied ? <Check className="size-4" strokeWidth={1.5} /> : <Copy className="size-4" strokeWidth={1.5} />}
    </button>
  );
}

export function OutboundLink({ href, ...props }: ComponentProps<"a"> & { href: string }) {
  return <a {...props} href={href} target="_blank" rel="noreferrer noopener" />;
}

export function TokenLinks({ mint, pairUrl }: { mint: string; pairUrl?: string | null }) {
  const dex = pairUrl || `https://dexscreener.com/solana/${mint}`;
  const scan = `https://solscan.io/token/${mint}`;
  return (
    <span className="inline-flex items-center gap-1">
      <OutboundLink
        href={dex}
        onClick={(event) => event.stopPropagation()}
        aria-label="DEX Screener"
        title="DEX Screener"
        className="inline-flex size-9 items-center justify-center rounded-full text-mute hover:bg-wash hover:text-ink"
      >
        <CandlestickChart className="size-4" strokeWidth={1.5} />
      </OutboundLink>
      <OutboundLink
        href={scan}
        onClick={(event) => event.stopPropagation()}
        aria-label="Solscan"
        title="Solscan"
        className="inline-flex size-9 items-center justify-center rounded-full text-mute hover:bg-wash hover:text-ink"
      >
        <ScanSearch className="size-4" strokeWidth={1.5} />
      </OutboundLink>
    </span>
  );
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className="scrim fixed inset-0 z-50 flex items-center justify-center px-4" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-body"
        className="dialog"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="confirm-title">{title}</h2>
        <p id="confirm-body">{body}</p>
        <div className="dialog-actions">
          <button type="button" className="btn-quiet" onClick={onCancel}>
            {t.cancel}
          </button>
          <button type="button" className="btn-solid" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function StatusPill({
  tone,
  children,
}: {
  tone: "ink" | "line" | "chip" | "up" | "down" | "warn";
  children: ReactNode;
}) {
  const styles = {
    ink: "bg-ink text-canvas",
    line: "border border-line bg-wash text-ink",
    chip: "bg-wash text-mute",
    up: "border border-line bg-wash text-up",
    down: "border border-line bg-wash text-down",
    warn: "bg-wash text-warn",
  }[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${styles}`}>
      {children}
    </span>
  );
}
