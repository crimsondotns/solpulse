import { describe, expect, it } from "vitest";
import { readSort } from "../src/lib/solpulse/saved-sort";

const KEYS = ["age", "volume"] as const;

describe("the saved order of a table", () => {
  it("reads back what was saved", () => {
    expect(readSort('{"key":"age","desc":false}', KEYS)).toEqual({ key: "age", desc: false });
  });

  it("falls back to the usual order when nothing usable was saved", () => {
    for (const text of [null, "", "{", "null", "7", '{"key":"gone","desc":true}'])
      expect(readSort(text, KEYS)).toBeNull();
  });
});
