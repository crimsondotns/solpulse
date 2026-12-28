import type { Trade } from "../swap/paper5m.js";
import { STAKE_USD } from "../swap/signals.js";
import { orderNews, type OrderStep } from "./order-alert.js";
import { SentLog } from "./sent-log.js";
import { caption, drawCard, plain, type AlertLang, type TradeNews } from "./trade-card.js";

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

const WHY: Record<AlertLang, Partial<Record<Trade["status"], string>>> = {
  en: { rsi: "RSI high, took profit", stop: "Stop loss", time: "Held for 3 days", rug: "Rug" },
  th: {
    rsi: "RSI สูง ขายทำกำไร",
    stop: "ถึงจุดตัดขาดทุน",
    time: "ถือครบ 3 วัน",
    rug: "ขายไม่ออก (Rug)",
  },
};

const CONNECTED: Record<AlertLang, string> = {
  en: "✅ SolPulse is connected. You will hear about every paper trade, yours and the bot's.",
  th: "✅ SolPulse เชื่อมต่อแล้ว จะแจ้งเตือนเมื่อบอทหรือคุณซื้อขายในเทรดจำลอง",
};

const BRAKED: Record<AlertLang, string> = {
  en: "🛑 The paper portfolio is {fall}% under its best. The bot has stopped buying. Trades already open are still sold by the rule.",
  th: "🛑 พอร์ตจำลองลดลง {fall}% จากจุดสูงสุด บอทหยุดซื้อไม้ใหม่แล้ว ไม้ที่ถืออยู่ยังขายตามกฎเหมือนเดิม",
};

/** A trade of the rule that has just been opened, or closed at `price`. */
export function botNews(t: Trade, price: number | null, lang: AlertLang): TradeNews {
  return {
    key: `bot-${t.id}-${t.loggedAt}`,
    kind: t.status === "open" ? "buy" : "sell",
    who: "bot",
    mint: t.mint,
    symbol: t.symbol,
    sizeUsd: STAKE_USD,
    entry: t.price,
    price,
    pct: t.markPct,
    soldPct: 100,
    reason: WHY[lang][t.status] ?? t.status,
    heldSec: (t.closedAt ?? t.loggedAt) - t.loggedAt,
  };
}

export interface AlertSettings {
  token: string;
  chatId: string;
  topicId: string; // of a group with topics; empty for its main chat
  lang?: AlertLang; // the app's; English until the page has said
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

const messageId = ({ result }: Api) =>
  (result as { message_id?: number } | undefined)?.message_id ?? null;

/** Sends the rule's trades and the user's own orders to one Telegram chat. Trading never waits for it or fails because of it. */
export class PaperAlerts {
  state: AlertState = "off";
  problem: string | null = null; // what Telegram said when it refused
  chats: FoundChat[] = [];
  private queue: Promise<void> = Promise.resolve();

  constructor(
    public settings: AlertSettings,
    private readonly log: (msg: string) => void = console.log,
    private readonly request: typeof fetch = fetch,
    private readonly wait: (ms: number) => Promise<unknown> = (ms) =>
      new Promise((resolve) => setTimeout(resolve, ms)),
    private readonly sent = new SentLog(),
    private readonly draw: (news: TradeNews, lang: AlertLang) => Promise<Buffer> = drawCard,
  ) {
    this.use(settings);
  }

  private get lang(): AlertLang {
    return this.settings.lang ?? "en";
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
    return this.add(() => this.send(CONNECTED[this.lang], 1));
  }

  /** `price` is what the coin was sold at, null when it was bought or could not be sold. */
  trade(t: Trade, price: number | null = null): Promise<void> {
    return t.grp === "RULE" ? this.tell(botNews(t, price, this.lang)) : this.queue;
  }

  /** The portfolio has stopped buying. Said once: the trader remembers that it stopped. */
  braked(fallPct: number): Promise<void> {
    if (this.state === "off" || this.state === "nochat") return this.queue;
    const text = BRAKED[this.lang].replace("{fall}", Math.abs(fallPct).toFixed(1));
    return this.add(() => this.send(text));
  }

  /** Every open tab reports the same step, so only the first report is sent. */
  order(step: OrderStep): Promise<void> {
    return this.tell(orderNews(step, this.lang));
  }

  private tell(news: TradeNews): Promise<void> {
    const { token, chatId } = this.settings;
    const step = `${news.key}/${news.kind}`;
    if (!token || !chatId || this.sent.has(step)) return this.queue;
    this.sent.set(step, chatId, null);
    return this.add(async () => {
      const answers = this.sent.messageOf(`${news.key}/buy`, chatId);
      const message = await this.sendCard(news, answers);
      if (message !== null) this.sent.set(step, chatId, message);
    });
  }

  /** The picture with its caption, or words alone when it cannot be drawn or is refused. */
  private async sendCard(news: TradeNews, answers: number | null): Promise<number | null> {
    // A buy whose message was deleted is no reason not to report the sale.
    const reply = answers !== null && {
      reply_parameters: { message_id: answers, allow_sending_without_reply: true },
    };
    const card = await this.draw(news, this.lang).catch(() => null);
    if (card) {
      const form = new FormData();
      const fields = {
        ...this.target(),
        ...reply,
        caption: caption(news, this.lang),
        parse_mode: "HTML",
      };
      for (const [name, value] of Object.entries(fields))
        form.set(name, typeof value === "object" ? JSON.stringify(value) : String(value));
      form.set("photo", new Blob([new Uint8Array(card)], { type: "image/png" }), "trade.png");
      const answer = await this.deliver("sendPhoto", form);
      // No answer after every try: words would not get through either, or would come twice.
      if (answer.ok || !answer.description) return messageId(answer);
    }
    return messageId(
      await this.send(plain(news, this.lang), TRIES, { ...reply, parse_mode: "HTML" }),
    );
  }

  private target() {
    const { chatId, topicId } = this.settings;
    return { chat_id: chatId, ...(topicId && { message_thread_id: Number(topicId) }) };
  }

  private send(text: string, tries = TRIES, more: object = {}): Promise<Api> {
    return this.deliver(
      "sendMessage",
      { ...this.target(), text, link_preview_options: { is_disabled: true }, ...more },
      tries,
    );
  }

  private add(job: () => Promise<unknown>): Promise<void> {
    this.queue = this.queue.then(job).then(
      () => undefined,
      () => void (this.state = "failed"),
    );
    return this.queue;
  }

  private async deliver(method: string, body: object, tries = TRIES): Promise<Api> {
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
    return answer;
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
          // A form names its own type, with the mark that separates its parts.
          ...(body instanceof FormData
            ? { body }
            : {
                headers: { "content-type": "application/json" },
                body: JSON.stringify(body),
              }),
          signal: AbortSignal.timeout(10_000),
        },
      );
      return (await res.json()) as Api;
    } catch {
      return { ok: false };
    }
  }
}
