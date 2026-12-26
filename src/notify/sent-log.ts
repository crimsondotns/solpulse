import fs from "node:fs";
import path from "node:path";

/** The Telegram message of each step already reported; null while it has none. */
interface Sent {
  chat: string;
  message: number | null;
}

const MAX = 500;

/**
 * What was sent, kept in a file so a restart neither repeats a message nor loses the one a sale has
 * to answer. Without a file it is only remembered.
 */
export class SentLog {
  private readonly sent: Map<string, Sent>;

  constructor(private readonly file?: string) {
    this.sent = new Map(file ? read(file) : []);
  }

  has(step: string): boolean {
    return this.sent.has(step);
  }

  /** The message to answer, if it is in this chat. */
  messageOf(step: string, chat: string): number | null {
    const found = this.sent.get(step);
    return found?.chat === chat ? found.message : null;
  }

  set(step: string, chat: string, message: number | null): void {
    this.sent.set(step, { chat, message });
    for (const old of this.sent.keys()) {
      if (this.sent.size <= MAX) break;
      this.sent.delete(old);
    }
    if (!this.file) return;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify([...this.sent]), { mode: 0o600 });
  }
}

function read(file: string): [string, Sent][] {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return []; // none yet, or cut short while it was written: only costs a reply
  }
}
