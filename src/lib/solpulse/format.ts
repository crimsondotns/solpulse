export function formatCount(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return `${Math.round(n)}`;
}

export function formatUsd(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

/** Every digit, for the tooltip of a shortened amount. */
export function formatUsdFull(n: number): string {
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

export function formatPrice(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n) || n <= 0) return "—";
  if (n >= 1000) return `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  if (n >= 1) return `$${n.toFixed(4)}`;
  if (n >= 0.01) return `$${n.toFixed(5)}`;
  // Four or more zeros after the point are counted in a small digit: $0.00003950 is $0.0₄3950.
  const [digits, exponent] = n.toExponential(3).split("e-");
  const zeros = Number(exponent) - 1;
  if (zeros < 4) return `$${n.toFixed(6)}`;
  const small = String(zeros).replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[Number(d)]);
  return `$0.0${small}${digits.replace(".", "")}`;
}

export function formatPct(n: number | null | undefined, digits = 2): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  const sign = n > 0 ? "+" : n < 0 ? "-" : "";
  const abs = Math.abs(n);
  if (abs >= 10_000) {
    const scaled = abs / 1000;
    return `${sign}${scaled >= 100 ? scaled.toFixed(0) : scaled.toFixed(1)}k%`;
  }
  if (abs >= 100) return `${sign}${abs.toFixed(0)}%`;
  return `${sign}${abs.toFixed(digits)}%`;
}

/** An amount of a chain's own coin. The dearer ones get one more digit. */
export function formatCoin(n: number, coin: string, signed = false): string {
  if (!Number.isFinite(n)) return "—";
  const sign = signed && n > 0 ? "+" : "";
  return `${sign}${n.toFixed(coin === "SOL" ? 4 : 5)} ${coin}`;
}

const AGE_UNITS = {
  en: { y: "y", mo: "mo", d: "d", h: "h", m: "m" },
  th: { y: " ปี", mo: " ด.", d: " วัน", h: " ชม.", m: " นาที" },
};

export function formatAge(days: number | null | undefined, lang: "en" | "th" = "en"): string {
  if (days === null || days === undefined || !Number.isFinite(days) || days < 0) return "—";
  const unit = AGE_UNITS[lang];
  const minutes = Math.floor(days * 24 * 60);
  const years = Math.floor(minutes / (365 * 24 * 60));
  const months = Math.floor((minutes - years * 365 * 24 * 60) / (30 * 24 * 60));
  const dayCount = Math.floor(minutes / (24 * 60));
  const hours = Math.floor(minutes / 60);
  if (years > 0) return months > 0 ? `${years}${unit.y} ${months}${unit.mo}` : `${years}${unit.y}`;
  if (dayCount >= 30) return `${Math.floor(dayCount / 30)}${unit.mo}`;
  if (dayCount >= 1) return `${dayCount}${unit.d}`;
  if (hours >= 1) return `${hours}${unit.h}`;
  return `${minutes}${unit.m}`;
}

export function shortMint(mint: string): string {
  if (!mint || mint.length <= 10) return mint;
  return `${mint.slice(0, 4)}…${mint.slice(-4)}`;
}

export function formatTime(ts: number | null | undefined): string {
  if (!ts) return "—";
  return new Date(ts).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function deltaTone(n: number | null | undefined): "up" | "down" | "flat" {
  if (n === null || n === undefined || !Number.isFinite(n) || n === 0) return "flat";
  return n > 0 ? "up" : "down";
}

export function toneClass(tone: "up" | "down" | "flat"): string {
  if (tone === "up") return "text-up";
  if (tone === "down") return "text-down";
  return "text-mute";
}
