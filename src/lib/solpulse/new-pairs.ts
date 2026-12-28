import { useCallback, useEffect, useState } from "react";
import { isCoinId } from "./chains";
import type { DexRow } from "./types";

export type Risk = "thin" | "selling" | "dump" | "boost";

const THIN_USD = 30_000;
const THIN_PCT = 5; // of the market cap
const DUMP_PCT = -25; // over one hour

/** Little to sell into: the price falls hard, or the pool can be emptied in one go. */
const isThin = (row: DexRow) => row.liquidityUsd < THIN_USD || liquidityPct(row) < THIN_PCT;

/** Liquidity as a share of the market cap; a coin without a known one is not judged by it. */
export const liquidityPct = (row: DexRow) =>
  row.marketCapUsd > 0 ? (row.liquidityUsd / row.marketCapUsd) * 100 : Infinity;

export const buyPct = ({ buys1h, sells1h }: DexRow): number | null =>
  buys1h + sells1h ? (buys1h / (buys1h + sells1h)) * 100 : null;

/** What a look at the numbers warns of. None of them means the coin is safe. */
export function risksOf(row: DexRow): Risk[] {
  const risks: Risk[] = [];
  if (isThin(row)) risks.push("thin");
  if (row.sells1h > row.buys1h) risks.push("selling");
  if (row.change1hPct !== null && row.change1hPct <= DUMP_PCT) risks.push("dump");
  if (row.boosts > 0) risks.push("boost");
  return risks;
}

export const NEW_FILTERS = ["noThin", "buyLead", "noDump"] as const;
export type NewFilter = (typeof NEW_FILTERS)[number];

export function passesNew(row: DexRow, filters: readonly NewFilter[]): boolean {
  return filters.every((filter) => {
    if (filter === "noThin") return !isThin(row);
    if (filter === "buyLead") return row.buys1h > row.sells1h;
    return row.change1hPct === null || row.change1hPct > DUMP_PCT;
  });
}

/** Words kept in this browser, such as the starred coins. What is not `known` is dropped. */
export function useSavedList<T extends string>(name: string, known: (item: string) => boolean) {
  const [list, setList] = useState<T[]>([]);
  // After the first draw, which has to match the page the server sent.
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(name) ?? "[]");
      if (Array.isArray(saved)) setList(saved.filter((x) => typeof x === "string" && known(x)));
    } catch {
      /* broken: start empty */
    }
  }, [name, known]);
  // The same function every time, so a table's rows need not draw again.
  const toggle = useCallback(
    (item: T) =>
      setList((now) => {
        const next = now.includes(item) ? now.filter((x) => x !== item) : [...now, item];
        localStorage.setItem(name, JSON.stringify(next));
        return next;
      }),
    [name],
  );
  return [list, toggle] as const;
}

export const isNewFilter = (item: string) => NEW_FILTERS.includes(item as NewFilter);
export const isStar = isCoinId;
