import type { LiveTokenSnapshot } from "./types";

/** What the list of pairs can be narrowed by, each with a least and a most. */
export const FILTER_KEYS = [
  "liquidityUsd",
  "marketCapUsd",
  "volume24hUsd",
  "traders24h",
  "poolAgeDays",
  "change1mPct", // over 5 minutes, whatever its name says
  "change1hPct",
  "change6hPct",
  "change24hPct",
] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];
/** As typed, such as "100k"; empty means no limit. */
export type PairFilter = Partial<Record<FilterKey, { min: string; max: string }>>;

const TIMES = { k: 1e3, m: 1e6, b: 1e9 };

/** "100k", "1.5M" and "1,000" as numbers; null when empty, undefined when it is not a number. */
export function readAmount(text: string): number | null | undefined {
  const typed = text.replace(/[,\s$%]/g, "").toLowerCase();
  if (!typed) return null;
  const [, digits, unit] = /^([+-]?(?:\d+\.?\d*|\.\d+))([kmb])?$/.exec(typed) ?? [];
  return digits === undefined
    ? undefined
    : Number(digits) * (unit ? TIMES[unit as keyof typeof TIMES] : 1);
}

type Limit = { key: FilterKey; min: number | null; max: number | null };

/** The limits that are set. One that cannot be read limits nothing. */
export function limitsOf(filter: PairFilter): Limit[] {
  return FILTER_KEYS.flatMap((key) => {
    const min = readAmount(filter[key]?.min ?? "") ?? null;
    const max = readAmount(filter[key]?.max ?? "") ?? null;
    return min === null && max === null ? [] : [{ key, min, max }];
  });
}

/** A pair whose number is not known passes no limit on it. */
export function passes(token: LiveTokenSnapshot, limits: Limit[]): boolean {
  return limits.every(({ key, min, max }) => {
    const value = token[key];
    return value !== null && (min === null || value >= min) && (max === null || value <= max);
  });
}

const KEY = "solpulse-pair-filter";

export function loadFilter(): PairFilter {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as PairFilter;
    return Object.fromEntries(
      FILTER_KEYS.flatMap((key) => {
        const { min, max } = saved[key] ?? {};
        return min || max ? [[key, { min: String(min ?? ""), max: String(max ?? "") }]] : [];
      }),
    );
  } catch {
    return {};
  }
}

export const saveFilter = (filter: PairFilter) => localStorage.setItem(KEY, JSON.stringify(filter));
