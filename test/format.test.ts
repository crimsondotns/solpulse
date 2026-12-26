import { describe, expect, it } from "vitest";
import { formatPrice, formatUsdFull } from "../src/lib/solpulse/format.js";

describe("formatPrice", () => {
  it.each([
    [0.000585, "$0.000585"], // three zeros: written out
    [0.0001, "$0.000100"],
    [0.0000999996, "$0.000100"], // rounds up out of the short form
    [0.0000395, "$0.0₄3950"],
    [0.00000395, "$0.0₅3950"],
    [1.234e-12, "$0.0₁₁1234"],
    [0.01801, "$0.01801"],
    [0, "—"],
  ])("%s", (price, text) => expect(formatPrice(price)).toBe(text));
});

it("writes an amount in full", () => expect(formatUsdFull(1_472_524.98)).toBe("$1,472,525"));
