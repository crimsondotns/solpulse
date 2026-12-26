import fs from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { answerSettings, loadSettings, readForm } from "../src/notify/alert-settings.js";
import { alertText, PaperAlerts } from "../src/notify/paper-alerts.js";
import type { Trade } from "../src/swap/paper5m.js";

const trade = (more: Partial<Trade> = {}) =>
  ({
    grp: "RULE",
    mint: "MINT",
    symbol: "CAT",
    price: 0.0000395,
    loggedAt: 0,
    markPct: -1,
    status: "open",
    closedAt: null,
    ...more,
  }) as Trade;

/** Answers each request with the next item; null is a network failure. */
const setup = (answers: (object | null)[], token = "SECRET", chatId = "42", topicId = "") => {
  const sent: { url: string; body: Record<string, unknown> }[] = [];
  const logs: string[] = [];
  const waits: number[] = [];
  const request = (async (url: string, init: RequestInit) => {
    sent.push({ url, body: JSON.parse(String(init.body)) });
    const answer = answers.shift();
    if (!answer) throw new Error(`cannot reach ${url}`);
    return { json: async () => answer };
  }) as unknown as typeof fetch;
  const alerts = new PaperAlerts(
    { token, chatId, topicId },
    (m) => logs.push(m),
    request,
    async (ms) => waits.push(ms),
  );
  return { alerts, sent, logs, waits };
};

describe("Telegram alerts of the paper trader", () => {
  it("says what was bought and what a sale brought, always as paper", () => {
    expect(alertText(trade())).toContain("ซื้อ CAT (เทรดจำลอง)\nราคา $0.0₄3950");
    const sold = alertText(trade({ status: "rsi", markPct: 22.9, closedAt: 9000 }));
    expect(sold).toContain("ขาย CAT (เทรดจำลอง)");
    expect(sold).toContain("+22.90% (+$22.90)");
    expect(sold).toContain("2.5 ชม.");
    expect(alertText(trade({ status: "stop", markPct: -31, closedAt: 60 }))).toContain("(-$31.00)");
  });

  it("sends the rule's trades only, and nothing without a token", async () => {
    const { alerts, sent } = setup([{ ok: true }]);
    await alerts.trade(trade({ grp: "RANDOM" }));
    expect(sent).toHaveLength(0);
    await alerts.trade(trade());
    expect(sent[0].body).toMatchObject({ chat_id: "42" });
    expect(alerts.state).toBe("ok");

    const off = setup([], "", "");
    await off.alerts.check();
    await off.alerts.trade(trade());
    expect(off.sent).toHaveLength(0);
    expect(off.alerts.state).toBe("off");
  });

  it("tries again after an outage or a rate limit, but not after a refusal", async () => {
    const slow = { ok: false, description: "Too Many Requests", parameters: { retry_after: 7 } };
    const again = setup([null, slow, { ok: true }]);
    await again.alerts.trade(trade());
    expect(again.waits).toEqual([5000, 7000]);
    expect(again.alerts.state).toBe("ok");

    const refused = setup([{ ok: false, description: "Unauthorized" }]);
    await refused.alerts.check();
    expect(refused.sent).toHaveLength(1);
    expect(refused.alerts.state).toBe("failed");
  });

  it("never throws or logs the token when Telegram cannot be reached", async () => {
    const { alerts, logs } = setup([null, null, null]);
    await alerts.trade(trade());
    expect(alerts.state).toBe("failed");
    expect(logs).toHaveLength(1);
    expect(logs[0]).not.toContain("SECRET");
  });

  it("finds the chats and topics that wrote to the bot while the chat id is missing", async () => {
    const result = [
      { message: { chat: { id: 7, first_name: "Me" } } },
      { message: { chat: { id: 7, first_name: "Me" } } },
      {
        message: {
          chat: { id: -100, title: "Room" },
          message_thread_id: 5,
          is_topic_message: true,
        },
      },
      { my_chat_member: { chat: { id: -100, title: "Room" } } },
    ];
    const { alerts } = setup([{ ok: true, result }], "SECRET", "");
    await alerts.test();
    expect(alerts.state).toBe("nochat");
    expect(alerts.chats).toEqual([
      { chatId: "7", topicId: "", name: "Me" },
      { chatId: "-100", topicId: "5", name: "Room" },
      { chatId: "-100", topicId: "", name: "Room" },
    ]);
  });

  it("sends into the topic when one is set", async () => {
    const { alerts, sent } = setup([{ ok: true }], "SECRET", "-100", "5");
    await alerts.trade(trade());
    expect(sent[0].body).toMatchObject({ chat_id: "-100", message_thread_id: 5 });
  });
});

describe("Telegram settings", () => {
  const token = `123:${"a".repeat(35)}`;
  const saved = { token, chatId: "", topicId: "" };

  it("keeps the saved token when none is typed and names a field that cannot be right", () => {
    expect(readForm({ chat: " 42 " }, saved)).toEqual({ token, chatId: "42", topicId: "" });
    expect(readForm({ token: "123/../x" }, saved)).toBe("token");
    expect(readForm({ chat: "me" }, saved)).toBe("chat");
    expect(readForm({ chat: "-100_x" }, saved)).toBe("chat");
  });

  it("reads a topic after the chat id", () => {
    const both = { token, chatId: "-1001234567890", topicId: "6" };
    expect(readForm({ chat: " -1001234567890_6 " }, saved)).toEqual(both);
    expect(readForm({ chat: "@my_room_6" }, saved)).toMatchObject({ chatId: "@my_room_6" });
  });

  it("saves for this machine's own page only, and never shows the token", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "alerts-"));
    const file = path.join(dir, "telegram.json");
    const { alerts, sent } = setup([{ ok: true }], "", "");
    const server = createServer((req, res) => void answerSettings(req, res, alerts, file));
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
    const post = (headers: Record<string, string>) =>
      fetch(url, { method: "POST", headers, body: JSON.stringify({ token, chat: "-100_6" }) });
    try {
      const json = { "content-type": "application/json" };
      expect((await post({ ...json, origin: "https://evil.example" })).status).toBe(403);
      expect((await post({ "content-type": "text/plain" })).status).toBe(415);
      expect(fs.existsSync(file)).toBe(false);

      const answer = await (await post({ ...json, origin: "http://127.0.0.1:8080" })).text();
      expect(JSON.parse(answer)).toMatchObject({ state: "ok", hasToken: true, chat: "-100_6" });
      expect(answer).not.toContain(token);
      expect(sent).toHaveLength(1);
      expect(loadSettings(file)).toEqual({ token, chatId: "-100", topicId: "6" });
      expect(fs.statSync(file).mode & 0o077).toBe(0);

      await fetch(url, { method: "DELETE" });
      expect(loadSettings(file)?.token).toBe("");
      expect(alerts.state).toBe("off");
    } finally {
      server.close();
      fs.rmSync(dir, { recursive: true });
    }
  });
});
