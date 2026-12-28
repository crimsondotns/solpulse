const SUBSCRIPTS = ["₀", "₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];

function subscript(n: number): string {
  return String(n)
    .split("")
    .map((digit) => SUBSCRIPTS[Number(digit)] ?? digit)
    .join("");
}

export function formatPrice(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return "—";
  if (value === 0) return "$0";

  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";

  if (abs >= 1000) {
    return `${sign}$${abs.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  }
  if (abs >= 1) {
    return `${sign}$${abs.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    })}`;
  }
  if (abs >= 0.01) {
    return `${sign}$${abs.toFixed(4)}`;
  }
  if (abs >= 0.0001) {
    return `${sign}$${abs.toFixed(6)}`;
  }

  const fixed = abs.toFixed(18).replace(/0+$/, "");
  const match = fixed.match(/^0\.(0+)(\d+)/);
  if (!match) {
    return `${sign}$${abs.toExponential(3)}`;
  }

  const zeros = match[1].length;
  const digits = match[2].slice(0, 4);
  if (zeros >= 3) {
    return `${sign}$0.0${subscript(zeros)}${digits}`;
  }
  return `${sign}$0.${"0".repeat(zeros)}${digits}`;
}

export function formatUsd(value: number | null, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}$${(abs / 1_000_000_000).toFixed(digits)}B`;
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(digits)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(digits)}K`;
  return `${sign}$${abs.toFixed(abs >= 100 ? 0 : 2)}`;
}

export function formatPct(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(Math.abs(value) >= 100 ? 0 : 2)}%`;
}

export function formatRatio(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${value.toFixed(value >= 10 ? 1 : 2)}%`;
}

export function formatCount(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return Math.round(value).toLocaleString("en-US");
}

export function formatAgeThai(createdAt: number | null, now = Date.now()): string {
  if (!createdAt || !Number.isFinite(createdAt)) return "ไม่ทราบอายุ";
  const ms = Math.max(0, now - createdAt);
  const totalMinutes = Math.floor(ms / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) return `${days} วัน ${hours} ชม.`;
  if (hours > 0) return `${hours} ชม. ${minutes} นาที`;
  if (minutes > 0) return `${minutes} นาที`;
  return "ไม่ถึง 1 นาที";
}

export function formatBangkokTime(timestamp: number): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(new Date(timestamp));

  const hour = parts.find((part) => part.type === "hour")?.value ?? "00";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  const second = parts.find((part) => part.type === "second")?.value ?? "00";
  return `${hour}:${minute}:${second}`;
}

export function shortAddress(address: string): string {
  if (address.length <= 12) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function pctClass(value: number | null): string {
  if (value == null || !Number.isFinite(value) || value === 0) return "text-zinc-400";
  return value > 0 ? "text-emerald-400" : "text-rose-400";
}
