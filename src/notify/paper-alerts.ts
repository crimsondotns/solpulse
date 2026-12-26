import { formatPct, formatPrice } from "../lib/solpulse/format.js";
import type { Trade } from "../swap/paper5m.js";
import { STAKE_USD } from "../swap/signals.js";
import { heldFor, orderText, signedUsd, type OrderStep } from "./order-alert.js";

/** "off": no token. "nochat": a token but no chat id. "failed": Telegram refused or did not answer. */
export type AlertState = "off" | "nochat" | "checking" | "ok" | "failed";

type Api = {
  ok: boolean;
  result?: unknown;
  description?: string;
  parameters?: { retry_after?: number };
};

const TRIES = 3;
const WAIT_MS = 5_000;
const MAX_WAIT_MS = 60_000;

const WHY: Partial<Record<Trade["status"], string>> = {
  rsi: "RSI สูง ขายทำกำไร",
  stop: "ถึงจุดตัดขาดทุน",
  time: "ถือครบ 3 วัน",
  rug: "ขายไม่ออก (Rug)",
};

/** The message for a trade that has just been opened or closed. Paper only, and it says so. */
export function alertText(t: Trade): string {
  const link = `https://dexscreener.com/solana/${t.mint}`;
  if (t.status === "open")
    return `🟢 ซื้อ ${t.symbol} (เทรดจำลอง)\nราคา ${formatPrice(t.price)}\nเงินจำลอง $${STAKE_USD}\n${link}`;
  const usd = (t.markPct / 100) * STAKE_USD;
  const held = heldFor((t.closedAt ?? t.loggedAt) - t.loggedAt);
  return `${t.markPct < 0 ? "🔴" : "💰"} ขาย ${t.symbol} (เทรดจำลอง)\nผลหลังหักต้นทุน ${formatPct(t.markPct)} (${signedUsd(usd)})\nเหตุผล: ${WHY[t.status] ?? t.status}\nถือ ${held}\n${link}`;
}

export interface AlertSettings {
  token: string;
  chatId: string;
  topicId: string; // of a group with topics; empty for its main chat
}

/** A chat, or one topic of it, that the bot has seen. */
export interface FoundChat {
  chatId: string;
  topicId: string;
  name: string;
}

type Chat = { id: number; title?: string; username?: string; first_name?: string };
type Message = { chat: Chat; message_thread_id?: number; is_topic_message?: boolean };
type Update = { message?: Message; channel_post?: Message; my_chat_member?: Message };

/** Sends the rule's trades and the user's own orders to one Telegram chat. Trading never waits for it or fails because of it. */
export class PaperAlerts {
  state: AlertState = "off";
  problem: string | null = null; // what Telegram said when it refused
  chats: FoundChat[] = [];
  private queue: Promise<void> = Promise.resolve();
  private readonly told = new Set<string>();

  constructor(
    public settings: AlertSettings,
    private readonly log: (msg: string) => void = console.log,
    private readonly request: typeof fetch = fetch,
    private readonly wait: (ms: number) => Promise<unknown> = (ms) =>
      new Promise((resolve) => setTimeout(resolve, ms)),
  ) {
    this.use(settings);
  }

  use(settings: AlertSettings): void {
    this.settings = settings;
    this.state = !settings.token ? "off" : !settings.chatId ? "nochat" : "checking";
    this.problem = null;
    this.chats = [];
  }

  /** Asks Telegram whether the token and the chat work, without sending anything. */
  check(): Promise<void> {
    if (this.state === "off") return this.queue;
    if (this.state === "nochat") return this.add(() => this.findChats());
    return this.add(() => this.deliver("getChat", { chat_id: this.settings.chatId }));
  }

  /** Sends one message to prove that the token, the chat and the topic all work. */
  test(): Promise<void> {
    if (this.state === "off" || this.state === "nochat") return this.check();
    return this.add(() =>
      this.send("✅ SolPulse เชื่อมต่อแล้ว จะแจ้งเตือนเมื่อบอทหรือคุณซื้อขายในเทรดจำลอง", 1),
    );
  }

  trade(t: Trade): Promise<void> {
    if (t.grp !== "RULE" || !this.settings.token || !this.settings.chatId) return this.queue;
    return this.add(() => this.send(alertText(t)));
  }

  /** Every open tab reports the same step, so only the first report is sent. */
  order(step: OrderStep): Promise<void> {
    const id = `${step.tradeId}/${step.kind}`;
    if (this.told.has(id) || !this.settings.token || !this.settings.chatId) return this.queue;
    this.told.add(id);
    return this.add(() => this.send(orderText(step)));
  }

  private send(text: string, tries = TRIES): Promise<void> {
    const { chatId, topicId } = this.settings;
    return this.deliver(
      "sendMessage",
      {
        chat_id: chatId,
        ...(topicId && { message_thread_id: Number(topicId) }),
        text,
        link_preview_options: { is_disabled: true },
      },
      tries,
    );
  }

  private add(job: () => Promise<void>): Promise<void> {
    this.queue = this.queue.then(job).catch(() => void (this.state = "failed"));
    return this.queue;
  }

  private async deliver(method: string, body: object, tries = TRIES): Promise<void> {
    let answer: Api = { ok: false };
    for (let left = tries; left > 0; left--) {
      answer = await this.call(method, body);
      const code = answer.parameters?.retry_after;
      // Any other refusal, such as a wrong token, would only be refused again.
      if (answer.ok || (answer.description && !code)) break;
      if (left > 1) await this.wait(Math.min(code ? code * 1000 : WAIT_MS, MAX_WAIT_MS));
    }
    this.state = answer.ok ? "ok" : "failed";
    this.problem = answer.description ?? null;
    if (!answer.ok) this.log(`[telegram] ${method} failed: ${answer.description ?? "no answer"}`);
  }

  /** Looks up who has written to the bot, so the owner can pick a chat instead of finding its id. */
  private async findChats(): Promise<void> {
    const { ok, result, description } = await this.call("getUpdates", {});
    if (!ok) {
      this.state = "failed";
      this.problem = description ?? null;
      return this.log(`[telegram] getUpdates failed: ${description ?? "no answer"}`);
    }
    const found = new Map<string, FoundChat>();
    for (const u of result as Update[]) {
      const m = u.message ?? u.channel_post ?? u.my_chat_member;
      if (!m) continue;
      const topicId = m.is_topic_message ? String(m.message_thread_id ?? "") : "";
      const name = m.chat.title ?? m.chat.username ?? m.chat.first_name ?? String(m.chat.id);
      found.set(`${m.chat.id}/${topicId}`, { chatId: String(m.chat.id), topicId, name });
    }
    this.chats = [...found.values()];
  }

  /** Never throws and never logs the error itself: the address holds the token. */
  private async call(method: string, body: object): Promise<Api> {
    try {
      const res = await this.request(
        `https://api.telegram.org/bot${this.settings.token}/${method}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(10_000),
        },
      );
      return (await res.json()) as Api;
    } catch {
      return { ok: false };
    }
  }
}
