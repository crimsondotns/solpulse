import type { ReactNode } from "react";

/** A card's colour for the wallets we suggest, and their marks while they are not installed. */
const KNOWN: Record<string, { color: string; art: ReactNode }> = {
  Phantom: {
    color: "#8b7be8",
    art: (
      <>
        <path
          d="M10 33c0-13 6-22 15-22s14 7 14 16-5 11-8 8c-2 3-5 3-7 0-2 3-6 4-7 1-2 3-7 3-7-3z"
          fill="#fff"
        />
        <ellipse cx="26" cy="23" rx="2" ry="3.4" fill="#8b7be8" />
        <ellipse cx="33" cy="23" rx="2" ry="3.4" fill="#8b7be8" />
      </>
    ),
  },
  MetaMask: {
    color: "#e2761b",
    art: (
      <>
        <path d="M9 10l12 8h6l12-8-3 14 2 9-9-2-5 5-5-5-9 2 2-9z" fill="#fff" />
        <path d="M17 24l5 3-5 1zM31 24l-5 3 5 1zM22 32h4l-2 3z" fill="#7a3a06" />
      </>
    ),
  },
  Jupiter: {
    color: "#16343c",
    art: (
      <g fill="none" stroke="#b6f06a" strokeWidth="3.4" strokeLinecap="round">
        <path d="M12 34c4-7 13-10 23-8" />
        <path d="M10 26c5-7 15-10 27-7" stroke="#4fd8c4" />
        <path d="M15 17c5-3 11-4 17-3" stroke="#59b6e8" />
      </g>
    ),
  },
  Rabby: {
    color: "#6478f0",
    art: (
      <>
        <path
          d="M17 21c-4-6-4-12-1-12s5 6 6 10h4c1-4 3-10 6-10s3 6-1 12c5 3 7 7 7 11 0 5-6 7-14 7s-14-2-14-7c0-4 2-8 7-11z"
          fill="#fff"
        />
        <circle cx="19" cy="29" r="2" fill="#3a49b0" />
        <circle cx="29" cy="29" r="2" fill="#3a49b0" />
      </>
    ),
  },
};

/** Any other wallet gets a colour from its name, so it keeps the same one every time. */
export function walletColor(name: string): string {
  if (Object.hasOwn(KNOWN, name)) return KNOWN[name].color;
  let hue = 0;
  for (const letter of name) hue = (hue * 31 + letter.charCodeAt(0)) % 360;
  return `hsl(${hue} 42% 42%)`;
}

export function WalletMark({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" fill={walletColor(name)} />
      {Object.hasOwn(KNOWN, name) ? (
        KNOWN[name].art
      ) : (
        <text x="24" y="33" textAnchor="middle" fontSize="26" fontWeight="500" fill="#fff">
          {[...name][0]}
        </text>
      )}
    </svg>
  );
}
