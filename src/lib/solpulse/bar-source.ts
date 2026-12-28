import { isChain } from "./chains.js";
import type { BarSource } from "./types.js";

/** These end up in an address the server asks, so only plain names and addresses pass. */
export function isBarSource(x: unknown): x is BarSource {
  const { feed, chain, pool, quote } = (x ?? {}) as Record<keyof BarSource, unknown>;
  const plain = (value: unknown, form: RegExp) => typeof value === "string" && form.test(value);
  return (
    typeof chain === "string" &&
    isChain(chain) &&
    plain(feed, /^[\w-]{1,32}$/) &&
    plain(pool, /^\w{20,80}$/) &&
    plain(quote, /^\w{20,80}$/)
  );
}
