import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CircleArrowOutUpRight, Copy, ScanSearch } from "lucide-react";
import { useI18n } from "@/lib/solpulse/i18n";
import { CHAINS, dexUrl, splitCoin, type ChainId } from "@/lib/solpulse/chains";
import type { TokenSocial } from "@/lib/solpulse/types";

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

/** A chain's own mark. Solana's is ours; the rest are the ones DEX Screener shows. */
export function ChainIcon({ chain, className }: { chain: ChainId; className?: string }) {
  return (
    <img
      src={
        chain === "solana"
          ? "/tokens/solana.webp"
          : `https://dd.dexscreener.com/ds-data/chains/${chain}.png`
      }
      alt=""
      width={20}
      height={20}
      className={`object-contain ${className ?? ""}`}
    />
  );
}

function ChainBadge({ chain }: { chain: ChainId }) {
  return (
    <span
      className="absolute -right-2 -bottom-1.5 flex size-5 items-center justify-center overflow-hidden rounded-full bg-canvas"
      data-tip={CHAINS[chain].name}
    >
      <ChainIcon chain={chain} className="size-3.5" />
    </span>
  );
}

const NO_PICTURE = (
  <span className="inline-flex size-full rounded-full bg-wash" aria-hidden="true" />
);

function TokenPicture({ src }: { src: string }) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  if (state === "failed") return NO_PICTURE;
  return (
    <>
      {state === "loading" ? (
        <span className="shimmer absolute inset-0 rounded-full" aria-hidden="true" />
      ) : null}
      <img
        src={src}
        alt=""
        loading="lazy"
        width={28}
        height={28}
        className={`size-full rounded-full object-cover ${state === "ready" ? "" : "opacity-0"}`}
        onLoad={() => setState("ready")}
        onError={() => setState("failed")}
      />
    </>
  );
}

export function TokenAvatar({
  mint,
  size = "size-7",
}: {
  symbol: string;
  mint?: string;
  size?: string;
}) {
  const { chain, address } = splitCoin(mint ?? "");
  // The key starts another coin afresh. Resetting in an effect could run after a cached picture had
  // loaded, and hid it for good.
  return (
    <span className={`relative inline-flex shrink-0 ${size}`}>
      {mint ? (
        <TokenPicture
          key={mint}
          src={`https://cdn.dexscreener.com/tokens/${chain}/${address}.png`}
        />
      ) : (
        NO_PICTURE
      )}
      <ChainBadge chain={chain} />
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
      <p
        className={`toast frost rounded-full px-4 py-2 text-sm text-ink ${visible ? "toast-in" : "toast-out"}`}
        role="status"
      >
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
  return (
    <button
      type="button"
      onClick={(event) => event.stopPropagation()}
      className="inline-flex size-9 items-center justify-center rounded-full text-mute hover:bg-wash hover:text-ink"
      aria-label={t.copyMint}
      data-tip={t.copyMint}
      data-copy={splitCoin(mint).address}
    >
      <Copy className="size-4" strokeWidth={1.5} />
    </button>
  );
}

export function OutboundLink({ href, ...props }: ComponentProps<"a"> & { href: string }) {
  return <a {...props} href={href} target="_blank" rel="noreferrer noopener" />;
}

export function TokenLinks({ mint, pairUrl }: { mint: string; pairUrl?: string | null }) {
  const { chain, address } = splitCoin(mint);
  const { explorer, tokenUrl } = CHAINS[chain];
  const dex = pairUrl || dexUrl(mint);
  const scan = tokenUrl + address;
  return (
    <span className="inline-flex items-center gap-1">
      <OutboundLink
        href={dex}
        onClick={(event) => event.stopPropagation()}
        aria-label="DEX Screener"
        data-tip="DEX Screener"
        className="inline-flex size-9 items-center justify-center rounded-full text-mute hover:bg-wash hover:text-ink"
      >
        <CircleArrowOutUpRight className="size-4" strokeWidth={1.5} />
      </OutboundLink>
      <OutboundLink
        href={scan}
        onClick={(event) => event.stopPropagation()}
        aria-label={explorer}
        data-tip={explorer}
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

  // On the body: inside a sized container it would cover that container instead of the screen.
  return createPortal(
    <div
      className="scrim fixed inset-0 z-50 flex items-center justify-center px-4"
      onClick={onCancel}
    >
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
    </div>,
    document.body,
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
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${styles}`}
    >
      {children}
    </span>
  );
}

/** The coin's own links: website, X, Telegram. */
export function PairSocials({ socials }: { socials: TokenSocial[] }) {
  const { t } = useI18n();
  if (!socials?.length) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-mute">
      {socials.map((social) => (
        <OutboundLink
          key={social.kind}
          href={social.url}
          aria-label={social.kind === "website" ? t.website : social.kind}
          onClick={(event) => event.stopPropagation()}
          className="text-mute hover:text-ink"
        >
          <SocialGlyph kind={social.kind} />
        </OutboundLink>
      ))}
    </span>
  );
}

export function SocialGlyph({
  kind,
  className = "size-3.5",
}: {
  kind: TokenSocial["kind"];
  className?: string;
}) {
  if (kind === "x") {
    return (
      <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
        <path
          fill="currentColor"
          d="M9.3 7.1 13.6 2h-1.2L8.8 6.3 5.7 2H2.2l4.5 6.6L2.2 14h1.2l3.9-4.6 3.3 4.6h3.5L9.3 7.1Zm-1.4 1.6-.5-.6-3.6-5.1h1.5l2.9 4.2.5.6 3.8 5.4H11L7.9 8.7Z"
        />
      </svg>
    );
  }
  if (kind === "telegram") {
    return (
      <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
        <path
          fill="currentColor"
          d="M14.3 2.4 1.8 7.2c-.8.3-.8.8-.1 1l3.2 1 7.4-4.7c.4-.2.7 0 .4.3l-6 5.4-.2 3.2c.3 0 .5-.1.6-.3l1.6-1.5 3.3 2.4c.6.3 1 .2 1.2-.6l2.1-10c.2-.9-.3-1.3-1-.1Z"
        />
      </svg>
    );
  }
  if (kind === "instagram") {
    return (
      <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
        <path
          fill="currentColor"
          d="M8 4.6A3.4 3.4 0 1 0 11.4 8 3.4 3.4 0 0 0 8 4.6Zm0 5.6A2.2 2.2 0 1 1 10.2 8 2.2 2.2 0 0 1 8 10.2ZM11.7 4.5a.8.8 0 1 1 .8-.8.8.8 0 0 1-.8.8ZM14 5.3a3.3 3.3 0 0 0-.9-2.4 3.3 3.3 0 0 0-2.4-.9c-.9 0-1.2 0-3.7 0s-2.8 0-3.7.1a3.3 3.3 0 0 0-2.4.9 3.3 3.3 0 0 0-.9 2.4c0 .9 0 1.2-.1 3.7s0 2.8.1 3.7a3.3 3.3 0 0 0 .9 2.4 3.3 3.3 0 0 0 2.4.9c.9 0 1.2 0 3.7 0s2.8 0 3.7-.1a3.3 3.3 0 0 0 2.4-.9 3.3 3.3 0 0 0 .9-2.4c0-.9 0-1.2.1-3.7s0-2.8-.1-3.7Zm-1.2 7.3a1.9 1.9 0 0 1-1.1 1.1c-.7.3-2.5.2-3.7.2s-3 0-3.7-.2a1.9 1.9 0 0 1-1.1-1.1c-.3-.7-.2-2.5-.2-3.7s0-3 .2-3.7a1.9 1.9 0 0 1 1.1-1.1c.7-.3 2.5-.2 3.7-.2s3 0 3.7.2a1.9 1.9 0 0 1 1.1 1.1c.3.7.2 2.5.2 3.7s0 3-.2 3.7Z"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <circle cx="8" cy="8" r="5.2" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        d="M2.8 8h10.4M8 2.8c1.6 1.5 1.6 8.9 0 10.4M8 2.8c-1.6 1.5-1.6 8.9 0 10.4"
      />
    </svg>
  );
}
