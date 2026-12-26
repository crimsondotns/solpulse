import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { readStep } from "./order-alert.js";
import { joinChat, splitChat } from "./chat-ids.js";
import type { AlertSettings, AlertState, FoundChat, PaperAlerts } from "./paper-alerts.js";

/** What the settings page may see. The token itself never leaves this machine's file. */
export interface AlertView {
  state: AlertState;
  problem: string | null;
  hasToken: boolean;
  chat: string; // with its topic, as typed
  chats: FoundChat[];
}
export type AlertField = "token" | "chat";

const SHAPE: Record<AlertField, RegExp> = {
  token: /^\d+:[\w-]{20,}$/,
  chat: /^(-?\d+(_\d+)?|@\w+)?$/,
};
const MAX_BODY = 4_096;

/** Null when nothing was ever saved from the settings page. */
export function loadSettings(file: string): AlertSettings | null {
  if (!fs.existsSync(file)) return null;
  const { token = "", chatId = "", topicId = "", lang } = JSON.parse(fs.readFileSync(file, "utf8"));
  return { token, chatId, topicId, ...(lang && { lang }) };
}

function saveSettings(file: string, settings: AlertSettings): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // Readable by this user only.
  fs.writeFileSync(file, JSON.stringify(settings), { mode: 0o600 });
}

/** The settings as typed, or the first field that cannot be right. No token keeps the saved one. */
export function readForm(form: unknown, saved: AlertSettings): AlertSettings | AlertField {
  const typed = (form ?? {}) as Record<string, unknown>;
  const text = (key: AlertField) => String(typed[key] ?? "").trim();
  const token = text("token") || saved.token;
  const chat = text("chat");
  if (!SHAPE.token.test(token)) return "token";
  return SHAPE.chat.test(chat) ? { ...saved, token, ...splitChat(chat) } : "chat";
}

const isLocal = (host: string) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);

/** Only the app's own page on this machine: other websites must not read or change the settings. */
function allowed(req: IncomingMessage): boolean {
  const { host = "", origin } = req.headers;
  return isLocal(host) && (!origin || isLocal(origin.replace(/^https?:\/\//, "")));
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > MAX_BODY) throw new Error("too long");
  }
  return JSON.parse(body);
}

/** A manual paper order, reported by the app's page. Answers at once; Telegram can take longer. */
export async function answerOrder(
  req: IncomingMessage,
  res: ServerResponse,
  alerts: PaperAlerts,
): Promise<void> {
  const reply = (status: number) => void res.writeHead(status).end();
  if (!allowed(req)) return reply(403);
  if (req.method !== "POST") return reply(405);
  if (!req.headers["content-type"]?.startsWith("application/json")) return reply(415);
  const step = readStep(await readJson(req).catch(() => null));
  if (!step) return reply(400);
  void alerts.order(step);
  reply(204);
}

/**
 * GET shows the settings, POST saves them and sends a test message, DELETE forgets them. PUT is the
 * page saying which language the app is in.
 */
export async function answerSettings(
  req: IncomingMessage,
  res: ServerResponse,
  alerts: PaperAlerts,
  file: string,
): Promise<void> {
  const reply = (status: number, body: object) =>
    void res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  if (!allowed(req)) return reply(403, {});
  if (req.method === "POST") {
    if (!req.headers["content-type"]?.startsWith("application/json")) return reply(415, {});
    let next: AlertSettings | AlertField;
    try {
      next = readForm(await readJson(req), alerts.settings);
    } catch {
      return reply(400, {});
    }
    if (typeof next === "string") return reply(422, { field: next });
    saveSettings(file, next);
    alerts.use(next);
    await alerts.test();
  } else if (req.method === "PUT") {
    if (!req.headers["content-type"]?.startsWith("application/json")) return reply(415, {});
    const { lang } = ((await readJson(req).catch(() => null)) ?? {}) as { lang?: unknown };
    if (lang !== "en" && lang !== "th") return reply(400, {});
    if (lang !== alerts.settings.lang) {
      alerts.settings = { ...alerts.settings, lang };
      // Settings that come from the environment are not copied into a file for this.
      if (fs.existsSync(file)) saveSettings(file, alerts.settings);
    }
  } else if (req.method === "DELETE") {
    const none = { ...alerts.settings, token: "", chatId: "", topicId: "" };
    saveSettings(file, none);
    alerts.use(none);
  } else if (req.method !== "GET") return reply(405, {});
  const { settings, state, problem, chats } = alerts;
  const { token, chatId, topicId } = settings;
  const chat = joinChat(chatId, topicId);
  const view: AlertView = { state, problem, hasToken: token !== "", chat, chats };
  reply(200, view);
}
