import React, { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Search } from "lucide-react";

export function ReticleMark({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 text-[#e6e5e3]"
      aria-hidden="true"
    >
      <circle cx="16" cy="16" r="8.25" stroke="currentColor" strokeWidth="2.2" />
      <path d="M9.5 22.5L22.5 9.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M16 4.5V7.5M16 24.5V27.5M4.5 16H7.5M24.5 16H27.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function TokenAvatar({
  symbol,
  imageUrl,
  size = 28,
}: {
  symbol: string;
  imageUrl?: string | null;
  size?: 24 | 28;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  const dimClass = size === 24 ? "h-6 w-6 text-[10px]" : "h-7 w-7 text-[11px]";
  const initials = (symbol || "??").replace(/[^a-zA-Z0-9]/g, "").slice(0, 2).toUpperCase() || "??";

  if (imageUrl && !failed) {
    return (
      <img
        src={imageUrl}
        alt={symbol}
        width={size}
        height={size}
        onError={() => setFailed(true)}
        className={`${dimClass} shrink-0 rounded-full border border-white/[0.12] bg-[#282726] object-cover`}
      />
    );
  }

  return (
    <div
      aria-label={symbol}
      className={`${dimClass} flex shrink-0 items-center justify-center rounded-full border border-white/[0.12] bg-[#282726] tabular-nums font-medium tracking-tight text-[#9f9e9d]`}
    >
      {initials}
    </div>
  );
}

export function CopyMintButton({ mint }: { mint: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(mint);
      } else {
        const ta = document.createElement("textarea");
        ta.value = mint;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <button
      type="button"
      onClick={(e) => void handleCopy(e)}
      title={copied ? "Copied!" : `Copy CA: ${mint}`}
      aria-label={copied ? "Copied token address" : "Copy token address"}
      className={`inline-flex h-5 items-center gap-1 rounded-[8px] px-1 transition-colors duration-150 ${
        copied
          ? "text-[#26c873]"
          : "text-[#7b7a79] hover:bg-white/[0.06] hover:text-[#e6e5e3]"
      }`}
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 shrink-0" strokeWidth={2.4} />
          <span className="tabular-nums text-[11px] font-medium leading-none">Copied</span>
        </>
      ) : (
        <Copy className="h-3 w-3 shrink-0" strokeWidth={1.8} />
      )}
    </button>
  );
}

export function TokenExternalLinks({
  mint,
  pairUrl,
}: {
  mint: string;
  pairUrl?: string | null;
}) {
  const dexUrl = pairUrl || `https://dexscreener.com/solana/${mint}`;
  const solscanUrl = `https://solscan.io/token/${mint}`;

  return (
    <span className="inline-flex items-center gap-0.5 opacity-50 transition-opacity duration-150 group-hover:opacity-100">
      <a
        href={dexUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        title="Open on DEX Screener"
        aria-label="Open on DEX Screener"
        className="inline-flex h-5 w-5 items-center justify-center rounded-[8px] text-[#9f9e9d] transition-colors hover:bg-white/[0.06] hover:text-[#e6e5e3]"
      >
        <ExternalLink className="h-[13px] w-[13px]" strokeWidth={1.8} />
      </a>
      <a
        href={solscanUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        title="Inspect on Solscan"
        aria-label="Inspect on Solscan"
        className="inline-flex h-5 w-5 items-center justify-center rounded-[8px] text-[#9f9e9d] transition-colors hover:bg-white/[0.06] hover:text-[#e6e5e3]"
      >
        <Search className="h-[13px] w-[13px]" strokeWidth={1.8} />
      </a>
    </span>
  );
}
