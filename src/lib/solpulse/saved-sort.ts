import { useEffect, useState } from "react";

export interface Sort<Key extends string> {
  key: Key;
  desc: boolean;
}

/** What was saved, or null when it is missing, broken or for a column that is gone. */
export function readSort<Key extends string>(
  text: string | null,
  keys: readonly Key[],
): Sort<Key> | null {
  try {
    const saved = JSON.parse(text ?? "null") as Sort<Key> | null;
    return saved && keys.includes(saved.key) ? { key: saved.key, desc: saved.desc === true } : null;
  } catch {
    return null;
  }
}

/** The order last chosen for a table, kept in this browser. Null is the table's usual order. */
export function useSavedSort<Key extends string>(table: string, keys: readonly Key[]) {
  const name = `solpulse-sort-${table}`;
  const [sort, setSort] = useState<Sort<Key> | null>(null);
  // After the first draw, which has to match the page the server sent.
  useEffect(() => setSort(readSort(localStorage.getItem(name), keys)), [name, keys]);
  const change = (next: Sort<Key> | null) => {
    setSort(next);
    if (next) localStorage.setItem(name, JSON.stringify(next));
    else localStorage.removeItem(name);
  };
  return [sort, change] as const;
}
