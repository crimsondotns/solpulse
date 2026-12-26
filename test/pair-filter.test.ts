import { describe, expect, it } from "vitest";
import { limitsOf, passes, readAmount, type PairFilter } from "../src/lib/solpulse/pair-filter.js";
import type { LiveTokenSnapshot } from "../src/lib/solpulse/types.js";

const token = (more: Partial<LiveTokenSnapshot>) =>
  ({ liquidityUsd: 200_000, traders24h: 50, change1hPct: 2, ...more }) as LiveTokenSnapshot;
const kept = (filter: PairFilter, more: Partial<LiveTokenSnapshot> = {}) =>
  passes(token(more), limitsOf(filter));

describe("pair filter", () => {
  it.each([
    ["100k", 100_000],
    ["1.5M", 1_500_000],
    ["$1,000", 1_000],
    ["-5%", -5],
    ["0", 0],
    [" ", null],
    ["abc", undefined],
    ["1k5", undefined],
  ])("reads %j as %s", (text, value) => expect(readAmount(text)).toBe(value));

  it("keeps the pairs inside every limit, the limits included", () => {
    expect(kept({})).toBe(true);
    expect(kept({ liquidityUsd: { min: "200k", max: "" } })).toBe(true);
    expect(kept({ liquidityUsd: { min: "", max: "199k" } })).toBe(false);
    expect(kept({ liquidityUsd: { min: "1", max: "" }, traders24h: { min: "51", max: "" } })).toBe(
      false,
    );
  });

  it("drops a pair whose number is not known, but only when that number is limited", () => {
    expect(kept({ change1hPct: { min: "-99", max: "" } }, { change1hPct: null })).toBe(false);
    expect(kept({ traders24h: { min: "1", max: "" } }, { change1hPct: null })).toBe(true);
  });

  it("ignores a limit that is not a number", () => {
    expect(limitsOf({ traders24h: { min: "abc", max: "" } })).toEqual([]);
  });
});
