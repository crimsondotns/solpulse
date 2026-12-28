import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, it } from "vitest";
import { closeTradeById, createBench, paperSnipe } from "../src/lib/solpulse/engine";
import { newSteps } from "../src/lib/solpulse/order-alerts";
import type { LiveTokenSnapshot } from "../src/lib/solpulse/types";
import { answerOrder } from "../src/notify/alert-settings";
import { orderNews, readStep, type OrderStep } from "../src/notify/order-alert";
import { PaperAlerts } from "../src/notify/paper-alerts";
import { caption, plain } from "../src/notify/trade-card";

const token = {
  mint: "bsc:0xabc",
  symbol: "CAT",
  priceUsd: 1,
  change1mPct: 6,
  liquidityUsd: 5_000_000,
  poolAgeDays: 100,
  uniqueBuyers5m: 50,
  warmedUp: true,
  pairUrl: "",
} as LiveTokenSnapshot;
const empty = { ...createBench(), coinUsd: { BNB: 400 }, tokens: [token] };
const bought = paperSnipe(empty, token.mint, "0x1111111111").state;
const sold = closeTradeById(
  { ...bought, tokens: [{ ...token, priceUsd: 0.8 }] },
  bought.trades[0].id,
);
const buy = newSteps(bought.trades, []);
const sale = newSteps(sold.trades, bought.trades);

const setup = (settings = { token: "SECRET", chatId: "42", topicId: "" }) => {
  const sent: string[] = [];
  const request = (async (_: string, init: RequestInit) => {
    sent.push(String((init.body as FormData).get("caption")));
    return { json: async () => ({ ok: true }) };
  }) as unknown as typeof fetch;
  return {
    sent,
    alerts: new PaperAlerts(
      settings,
      () => {},
      request,
      undefined,
      undefined,
      async () => Buffer.from("PNG"),
    ),
  };
};

describe("alerts for manual paper orders", () => {
  it("says what the user bought and sold, in the coin of the chain", () => {
    expect(buy).toHaveLength(1);
    const bought = plain(orderNews(buy[0], "th"), "th");
    expect(bought).toContain("คุณซื้อ CAT");
    expect(bought).toContain("0.25000 BNB");
    expect(bought).toContain("https://dexscreener.com/bsc/0xabc");
    expect(sale).toHaveLength(1);
    expect(sale[0].pct).toBeCloseTo(-20, 10); // the price alone: no made-up slippage
    const text = plain(orderNews(sale[0], "th"), "th");
    expect(text).toMatch(/คุณขาย CAT -2\d\.\d%/);
    expect(text).toMatch(/ปิดเอง[^]*-\$2\d\.\d\d/);
  });

  it("names the part that was sold", () => {
    const part = { ...sale[0], kind: "recover", soldPct: 90, pct: 95 } as OrderStep;
    expect(caption(orderNews(part, "th"), "th")).toContain("คุณขาย 90% CAT +95.0%");
  });

  it("is silent when nothing was traded, on a deletion and about old orders", () => {
    expect(newSteps(sold.trades, sold.trades)).toEqual([]);
    expect(newSteps([], sold.trades)).toEqual([]);
    expect(newSteps(bought.trades, [], Date.now() + 3_600_000)).toEqual([]);
  });

  it("sends a step once however many tabs report it, and nothing without a chat", async () => {
    const { alerts, sent } = setup();
    await Promise.all([alerts.order(buy[0]), alerts.order(buy[0]), alerts.order(sale[0])]);
    expect(sent).toHaveLength(2);
    const off = setup({ token: "", chatId: "", topicId: "" });
    await off.alerts.order(buy[0]);
    expect(off.sent).toHaveLength(0);
  });

  it("refuses other websites and anything that is not an order", async () => {
    expect(readStep(null)).toBeNull();
    expect(readStep({ ...buy[0], mint: "x/../y?z" })).toBeNull();
    expect(readStep({ ...buy[0], pct: "1" })).toBeNull();
    const { alerts, sent } = setup();
    const server = createServer((req, res) => void answerOrder(req, res, alerts));
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
    const post = async (body: string, headers: Record<string, string> = {}) =>
      (
        await fetch(url, {
          method: "POST",
          headers: { "content-type": "application/json", ...headers },
          body,
        })
      ).status;
    try {
      expect(await post(JSON.stringify(buy[0]), { origin: "https://evil.example" })).toBe(403);
      expect(await post(JSON.stringify(buy[0]), { "content-type": "text/plain" })).toBe(415);
      expect(await post("{")).toBe(400);
      expect(sent).toHaveLength(0);
      expect(await post(JSON.stringify(buy[0]), { origin: "http://127.0.0.1:8080" })).toBe(204);
    } finally {
      server.close();
    }
  });
});
